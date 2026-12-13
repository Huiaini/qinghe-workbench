import { S, save } from './session.js';
import { records } from './collections.js';
import { activeOn, hwCount, timeMin } from './teaching.js';
import { clsById, addDays } from './classes.js';
import { uid } from '../utils/common.js';

export function teachingWeek(start) {
  return Array.from({ length: 7 }, (_, offset) => {
    const date = addDays(start, offset);
    const lessons = activeOn(date).sort((a, b) => timeMin(a.p.start) - timeMin(b.p.start));
    return { date, lessons };
  });
}

export function waitingHomework() {
  return S.hw
    .map((item) => ({ item, group: clsById(item.cid), count: hwCount(item) }))
    .filter((row) => row.group && row.count.none > 0)
    .sort((a, b) => (a.item.due || a.item.date || '').localeCompare(b.item.due || b.item.date || ''));
}

export function addTask(text) {
  const value = text.trim();
  if (!value) return false;
  records.todos.add({ id: uid('t'), text: value, done: false });
  save();
  return true;
}
export function checkTask(id, done) {
  const task = S.todos.find((t) => t.id === id);
  if (!task) return;
  task.done = done;
  save();
}
