import test from 'node:test';
import assert from 'node:assert/strict';
import { createWorkspace, splitNames } from '../src/stores/onboarding.js';
import { createStorage } from '../src/services/storage.js';
import { load } from '../src/stores/load.js';
import { putStudent, validateStudent, removeStudent, removeClass } from '../src/stores/students.js';
import { replaceState, S } from '../src/stores/session.js';
import { records } from '../src/stores/collections.js';
import { updateUnits } from '../src/stores/progress.js';
import { STORE_KEY } from '../src/config/app.js';

const create = () =>
  createWorkspace({
    names: splitNames('一班、 二班'),
    per: 2,
    stage: '初中',
    teacher: { name: '老师', subject: '数学' },
    homeroom: true,
  });

test('迁移沿用现有存储键，题目学科取自备份，当前会话不变', () => {
  const state = create();
  replaceState(state);
  const other = create();
  other.settings.teacher.subject = '英语';
  other.qb.push({ stem: 'Test' });
  const source = createStorage(() => ({
    getItem(key) {
      assert.equal(key, STORE_KEY);
      return JSON.stringify(other);
    },
  }));
  const migrated = load(source);
  assert.equal(migrated.qb[0].sub, '英语');
  assert.equal(S, state);
  assert.equal(migrated.settings.hr, other.classes[0].id);
});

test('无记录和损坏的备份必须区分', () => {
  assert.equal(load({ read: () => null }), null);
  for (const raw of ['{', '', '{}', 'null']) assert.throws(() => load({ read: () => raw }));
});

test('存储超额仍可读取旧值，失败时返回内存副本，重试可落盘', () => {
  let value = 'old',
    full = true;
  const source = createStorage(() => ({
    getItem: () => value,
    setItem(key, raw) {
      if (full) throw Error('quota');
      value = raw;
    },
  }));
  assert.equal(source.read(), 'old');
  assert.equal(source.write({ a: 1 }), false);
  assert.equal(value, 'old');
  assert.equal(source.read(), '{"a":1}');
  assert.equal(source.ok(), false);
  full = false;
  assert.equal(source.write({ a: 2 }), true);
  assert.equal(value, '{"a":2}');
  assert.equal(source.ok(), true);
});

test('切换会话后列表写入新会话', () => {
  const old = create(),
    next = create();
  replaceState(old);
  records.todos.add({ id: 'first' });
  replaceState(next);
  records.todos.add({ id: 'second' });
  records.todos.removeWhere((row) => row.id === 'first');
  assert.equal(old.todos[0].id, 'first');
  assert.equal(next.todos[0].id, 'second');
});

test('转班、重名检查和跨班删除仅影响指定学生', () => {
  const state = create(),
    [a, b] = state.classes;
  const student = { id: 'u', no: '1', name: '甲' };
  putStudent(a, student, null, { cid: a.id, key: 'A1' });
  assert.ok(validateStudent(a, { id: 'v', no: '1', name: '乙' }));
  assert.ok(validateStudent(a, { id: 'v', no: '', name: '甲' }));
  putStudent(b, student, a);
  assert.equal(a.seats.u, undefined);
  state.marks = [{ cid: a.id, rows: { u: {}, v: {} } }];
  state.exams = [{ scores: { u: 1, v: 2 }, ss: { u: 3 } }];
  state.hw = [{ st: { u: 1, v: 2 } }];
  state.duty[a.id] = { mon: ['u', 'v'] };
  state.attendance.today = { u: 1, v: 2 };
  removeStudent(state, b, student);
  assert.deepEqual(state.marks[0].rows, { v: {} });
  assert.deepEqual(state.exams[0], { scores: { v: 2 }, ss: {} });
  assert.deepEqual(state.hw[0].st, { v: 2 });
  assert.deepEqual(state.duty[a.id].mon, ['v']);
  assert.deepEqual(state.attendance.today, { v: 2 });
});

test('删除班级保留其他班的试卷、成绩和批改', () => {
  const state = create(),
    [a, b] = state.classes;
  a.students.push({ id: 'u' });
  state.marks = [
    { cid: a.id, rows: {} },
    { cid: b.id, rows: { v: {} } },
  ];
  state.exams = [{ cids: [a.id, b.id], scores: { u: 1, v: 2 } }];
  state.papers = [{ cids: [a.id, b.id] }];
  removeClass(state, a);
  assert.equal(state.settings.cur, b.id);
  assert.equal(state.settings.hr, '');
  assert.deepEqual(state.papers[0].cids, [b.id]);
  assert.deepEqual(state.exams[0].scores, { v: 2 });
  assert.equal(state.marks.length, 1);
  assert.equal(state.marks[0].cid, b.id);
});

test('调整课题时保留原进度，清除移除项', () => {
  const state = create();
  state.units = [{ name: '第一课', id: 'u' }];
  state.prog = { a: { u: 1, deleted: 3 } };
  updateUnits(state, [{ name: '第一课', hours: 2 }]);
  assert.equal(state.units[0].id, 'u');
  assert.deepEqual(state.prog.a, { u: 1 });
});
