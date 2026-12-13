import { DatabaseSync } from 'node:sqlite';

const groups = {
  classes: { students: 'students' },
  exams: { scores: 'scores', ss: 'subject_scores' },
  homework: { st: 'homework_status' },
  marks: { rows: 'mark_rows' },
};
const stateKey = (table) => (table === 'homework' ? 'hw' : table);
const objectKeys = ['settings', 'attendance', 'tt', 'prog', 'ctt', 'duty', 'kb'];
const json = JSON.stringify;
const parse = JSON.parse;

// SQL identifiers come exclusively from the fixed schema above.
function initialize(db) {
  db.exec(`
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 3000;
    PRAGMA journal_mode = WAL;
    BEGIN IMMEDIATE;
    CREATE TABLE IF NOT EXISTS workspace (
      id INTEGER PRIMARY KEY CHECK(id=1), revision INTEGER NOT NULL
    );
    INSERT OR IGNORE INTO workspace VALUES(1,0);
    CREATE TABLE IF NOT EXISTS fields (
      name TEXT PRIMARY KEY, kind TEXT NOT NULL, value TEXT NOT NULL CHECK(json_valid(value))
    ) STRICT;
    CREATE TABLE IF NOT EXISTS entries (
      field TEXT NOT NULL REFERENCES fields(name) ON DELETE CASCADE,
      item TEXT NOT NULL, position INTEGER NOT NULL, value TEXT NOT NULL CHECK(json_valid(value)),
      PRIMARY KEY(field,item)
    ) STRICT;
    CREATE VIEW IF NOT EXISTS attendance AS
      SELECT e.item AS day,j.key AS student_id,j.value AS status
      FROM entries e,json_each(e.value) j WHERE e.field='attendance';
  `);
  for (const [table, children] of Object.entries(groups)) {
    db.exec(`CREATE TABLE IF NOT EXISTS ${table} (
      id TEXT PRIMARY KEY, position INTEGER NOT NULL,
      data TEXT NOT NULL CHECK(json_valid(data)),
      name TEXT GENERATED ALWAYS AS (json_extract(data,'$.name')) VIRTUAL
    ) STRICT;`);
    for (const child of Object.values(children)) {
      const student = child === 'students';
      db.exec(`CREATE TABLE IF NOT EXISTS ${child} (
        parent_id TEXT NOT NULL REFERENCES ${table}(id) ON DELETE CASCADE,
        student_id TEXT NOT NULL, position INTEGER NOT NULL,
        data TEXT NOT NULL CHECK(json_valid(data)),
        ${
          student
            ? `name TEXT GENERATED ALWAYS AS (json_extract(data,'$.name')) VIRTUAL,
          number TEXT GENERATED ALWAYS AS (json_extract(data,'$.no')) VIRTUAL,`
            : ''
        }
        PRIMARY KEY(parent_id,student_id)
      ) STRICT;
      CREATE ${student ? 'UNIQUE' : ''} INDEX IF NOT EXISTS idx_${child}_student ON ${child}(student_id);`);
    }
  }
  db.exec(`CREATE VIEW IF NOT EXISTS exam_results AS
    SELECT s.parent_id AS exam_id,s.student_id,j.key AS part,j.value AS score
    FROM scores s,json_each(s.data) j;
    PRAGMA user_version=1;
    COMMIT;`);
}

function encode(state, partial) {
  if ((!partial || Object.hasOwn(state, 'settings')) && !state.settings?.onboarded)
    throw Error('Invalid workspace');
  const rows = { fields: [], entries: [] };
  const rest = { ...state };
  for (const [table, children] of Object.entries(groups)) {
    const key = stateKey(table);
    if (partial && !Object.hasOwn(state, key)) continue;
    rows[table] = [];
    for (const child of Object.values(children)) rows[child] = [];
    state[key].forEach((item, pos) => {
      if (!item.id) throw Error('Missing ID');
      const data = { ...item };
      for (const [field, child] of Object.entries(children)) {
        if (item[field] == null) continue;
        const list = child === 'students';
        const pairs = list ? item[field].map((s) => [s.id, s]) : Object.entries(item[field]);
        pairs.forEach(([id, value], i) => rows[child].push([item.id, id, i, json(value)]));
        data[field] = list ? [] : {};
      }
      rows[table].push([item.id, pos, json(data)]);
    });
    delete rest[key];
  }
  for (const [key, value] of Object.entries(rest)) {
    const kind = Array.isArray(value) ? 'list' : objectKeys.includes(key) ? 'map' : 'scalar';
    rows.fields.push([key, kind, kind === 'scalar' ? json(value) : 'null']);
    if (kind === 'scalar') continue;
    Object.entries(value).forEach(([k, v], i) => {
      const id = kind === 'list' && v?.id ? String(v.id) : k;
      rows.entries.push([key, id, i, json(v)]);
    });
  }
  return rows;
}

// Diff primary keys inside the write transaction. Unchanged records never get rewritten.
function synchronizer(db, table, columns, keys) {
  const pk = columns.slice(0, keys);
  const cols = columns.join(',');
  const read = db.prepare('SELECT ' + cols + ' FROM ' + table);
  read.setReturnArrays(true);
  const readChanged = db.prepare(
    'SELECT ' + cols + ' FROM ' + table + ' WHERE ' + pk[0] + ' IN (SELECT value FROM json_each(?))',
  );
  readChanged.setReturnArrays(true);
  const remove = db.prepare('DELETE FROM ' + table + ' WHERE ' + pk.map((k) => k + '=?').join(' AND '));
  const write = db.prepare(`INSERT INTO ${table}(${cols}) VALUES(${columns.map(() => '?')})
    ON CONFLICT(${pk}) DO UPDATE SET ${columns.slice(keys).map((k) => k + '=excluded.' + k)}`);
  const key = (row) => json(row.slice(0, keys));
  return (rows, changed) => {
    const existing = changed ? readChanged.all(json([...changed])) : read.all();
    const prev = new Map(existing.map((row) => [key(row), row]));
    const next = new Map(rows.map((row) => [key(row), row]));
    if (next.size !== rows.length) throw Error('Duplicate ID in ' + table);
    for (const [id, row] of prev) if (!next.has(id)) remove.run(...row.slice(0, keys));
    for (const [id, row] of next) {
      const old = prev.get(id);
      if (!old || row.some((v, i) => v !== old[i])) write.run(...row);
    }
  };
}

export function openDatabase(filename) {
  const db = new DatabaseSync(filename);
  if (db.prepare('PRAGMA user_version').get().user_version > 1) {
    db.close();
    throw Error('数据库版本高于当前程序');
  }
  initialize(db);
  const sync = {
    fields: synchronizer(db, 'fields', ['name', 'kind', 'value'], 1),
    entries: synchronizer(db, 'entries', ['field', 'item', 'position', 'value'], 2),
  };
  for (const [table, children] of Object.entries(groups)) {
    sync[table] = synchronizer(db, table, ['id', 'position', 'data'], 1);
    for (const child of Object.values(children)) {
      sync[child] = synchronizer(db, child, ['parent_id', 'student_id', 'position', 'data'], 2);
    }
  }
  const revision = () => db.prepare('SELECT revision FROM workspace').get().revision;
  function transaction(mode, fn) {
    db.exec('BEGIN ' + mode);
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }
  function read() {
    return transaction('DEFERRED', () => {
      const rev = revision();
      if (!rev) return { revision: 0, state: null };
      const state = Object.fromEntries(
        db
          .prepare('SELECT * FROM fields')
          .all()
          .map((r) => [
            r.name,
            r.kind === 'list' ? [] : r.kind === 'map' ? Object.create(null) : parse(r.value),
          ]),
      );
      for (const row of db.prepare('SELECT * FROM entries ORDER BY position').iterate()) {
        const field = state[row.field];
        if (Array.isArray(field)) field.push(parse(row.value));
        else field[row.item] = parse(row.value);
      }
      for (const [table, children] of Object.entries(groups)) {
        const parents = new Map(
          db
            .prepare('SELECT id,data FROM ' + table + ' ORDER BY position')
            .all()
            .map((r) => [r.id, parse(r.data)]),
        );
        state[stateKey(table)] = [...parents.values()];
        for (const [field, child] of Object.entries(children)) {
          for (const row of db.prepare('SELECT * FROM ' + child + ' ORDER BY position').iterate()) {
            const dest = parents.get(row.parent_id)[field];
            if (child === 'students') dest.push(parse(row.data));
            else
              Object.defineProperty(dest, row.student_id, {
                value: parse(row.data),
                enumerable: true,
                writable: true,
                configurable: true,
              });
          }
        }
      }
      return { revision: rev, state };
    });
  }
  function write(state, expected, removed = null) {
    return transaction('IMMEDIATE', () => {
      if (revision() !== expected) throw Object.assign(Error('Stale revision'), { status: 409 });
      const partial = removed !== null;
      if (
        partial &&
        (!expected ||
          !Array.isArray(removed) ||
          removed.some((k) => ['classes', 'exams', 'hw', 'marks', 'settings'].includes(k)))
      ) {
        throw Error('Invalid patch');
      }
      const rows = encode(state, partial);
      const changed = partial ? new Set([...Object.keys(state), ...removed]) : null;
      for (const [table, apply] of Object.entries(sync)) {
        if (rows[table]) apply(rows[table], table === 'fields' || table === 'entries' ? changed : null);
      }
      db.exec('UPDATE workspace SET revision=revision+1');
      return revision();
    });
  }
  return { read, write, close: () => db.close() };
}
