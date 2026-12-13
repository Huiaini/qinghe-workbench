import test from 'node:test';
import assert from 'node:assert/strict';
import { termDefaults, sampleCalendar } from '../src/config/calendar.js';
import { sqliteStorage } from '../src/services/sqlite.js';
import { S, replaceState, reindex } from '../src/stores/session.js';
import { pointsOf } from '../src/stores/classes.js';
import { hwStatsStu } from '../src/stores/teaching.js';

test('学期跨年，示例学期始终从周一开始且不随运行年份无限增长', () => {
  assert.equal(termDefaults(new Date(2032, 0, 5)).termStart, '2031-09-01');
  assert.equal(termDefaults(new Date(2032, 3, 8)).termEnd, '2032-07-10');
  for (const date of [new Date(2024, 1, 29), new Date(2038, 0, 1)]) {
    const { termStart, day } = sampleCalendar(date);
    assert.equal(new Date(termStart + 'T12:00:00').getDay(), 1);
    assert.equal(new Date(day(98) + 'T12:00:00').getDay(), 1);
  }
});

test('修改积分和转班后清除旧索引', () => {
  replaceState({
    classes: [
      { id: 'a', students: [{ id: 's' }] },
      { id: 'b', students: [] },
    ],
    points: [{ sid: 's', d: 2 }],
    hw: [
      { cid: 'a', st: { s: 'miss' } },
      { cid: 'b', st: { s: 'ok' } },
    ],
  });
  assert.equal(pointsOf('s'), 2);
  assert.equal(hwStatsStu('s').miss, 1);
  S.classes[1].students.push(S.classes[0].students.pop());
  S.points.push({ sid: 's', d: -1 });
  reindex();
  assert.equal(pointsOf('s'), 1);
  assert.equal(hwStatsStu('s').ok, 1);
  assert.equal(hwStatsStu('s').miss, 0);
});

test('连续写入只序列化最终状态，进行中的请求结束后补发最新分区', async (t) => {
  const before = globalThis.fetch;
  t.after(() => {
    globalThis.fetch = before;
    delete globalThis.document;
    delete globalThis.window;
  });
  globalThis.document = { getElementById: () => ({ classList: { toggle() {} } }) };
  globalThis.window = { addEventListener() {} };
  const requests = [];
  const { promise, resolve } = Promise.withResolvers();
  let serializations = 0;
  globalThis.fetch = async (_, opts) => {
    if (!opts.body) return { ok: true, json: async () => ({ revision: 1, state: { a: 0, b: 0 } }) };
    requests.push(JSON.parse(opts.body));
    if (requests.length === 1) await promise;
    return { ok: true, json: async () => ({ revision: requests.length + 1 }) };
  };
  const storage = sqliteStorage();
  await storage.connect();
  for (let a = 1; a <= 100; a++)
    storage.write({
      a: {
        toJSON() {
          serializations++;
          return a;
        },
      },
      b: 0,
    });
  await Promise.resolve();
  assert.equal(serializations, 1);
  assert.equal(requests.length, 1);
  const saved = storage.write({ a: 100, b: 2 });
  resolve();
  assert.equal(await saved, true);
  assert.deepEqual(
    requests.map((x) => x.state),
    [{ a: 100 }, { b: 2 }],
  );
  assert.deepEqual(
    requests.map((x) => x.revision),
    [1, 2],
  );
});
