import { test } from 'node:test';
import assert from 'node:assert/strict';
import { openDatabase } from '../server/database.js';
import { createWorkspace } from '../src/stores/onboarding.js';
import { removeStudent } from '../src/stores/students.js';

function example() {
  const state = createWorkspace({
    names: ['一班', '二班'],
    stage: '初中',
    per: 2,
    teacher: { name: '老师' },
    homeroom: true,
  });
  state.classes[0].students = [
    { id: 's1', no: '01', name: '张三' },
    { id: 's2', name: '李四' },
  ];
  state.exams = [{ id: 'e1', scores: { s1: { 数学: 98 }, s2: { 数学: null } }, ss: { s1: { 语文: 87 } } }];
  state.attendance = { '2026-01-01': { s1: 'late' } };
  state.hw = [{ id: 'h1', st: { s1: 'ok' } }];
  state.marks = [{ id: 'm1', rows: { s1: { a: [1], g: [2] } } }];
  state.todos = [
    { id: 'b', done: false },
    { id: 'a', done: true },
  ];
  state.extra = { future: true };
  return state;
}
test('关系表无损读回，支持转班及级联删除', (t) => {
  const store = openDatabase(':memory:');
  t.after(store.close);
  const state = example();
  assert.equal(store.read().state, null);
  assert.equal(store.write(state, 0), 1);
  assert.deepEqual(JSON.parse(JSON.stringify(store.read().state)), state);
  const a = state.classes[0],
    b = state.classes[1];
  b.students.push(a.students.shift());
  state.todos.reverse();
  store.write(state, 1);
  removeStudent(state, b, b.students[0]);
  store.write(state, 2);
  assert.deepEqual(JSON.parse(JSON.stringify(store.read().state)), state);
});
test('冲突和中途约束失败不覆盖旧数据', (t) => {
  const store = openDatabase(':memory:');
  t.after(store.close);
  const state = example();
  store.write(state, 0);
  const before = store.read();
  state.settings.school = '未提交';
  assert.throws(() => store.write(state, 0), { status: 409 });
  state.classes[1].students.push(state.classes[0].students[0]);
  assert.throws(() => store.write(state, 1), /UNIQUE/);
  assert.deepEqual(store.read(), before);
});

test('仅更新传入分区，未改班级和成绩保持不变', (t) => {
  const store = openDatabase(':memory:');
  t.after(store.close);
  const state = example();
  store.write(state, 0);
  store.write({ todos: [], settings: { ...state.settings, school: '测试' } }, 1, ['extra']);
  const data = store.read().state;
  assert.equal(data.settings.school, '测试');
  assert.deepEqual(data.todos, []);
  assert.equal(Object.hasOwn(data, 'extra'), false);
  assert.deepEqual(data.exams, state.exams);
  assert.deepEqual(data.classes, state.classes);
  assert.throws(() => store.write({}, 2, ['classes']));
  assert.equal(store.read().revision, 2);
});
