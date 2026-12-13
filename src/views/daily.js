import { S } from '../stores/session.js';
import { clsById, curCls, allStudents } from '../stores/classes.js';
import { lessonState } from '../stores/teaching.js';
import { teachingWeek, waitingHomework } from '../stores/daily.js';
import { todayStr, parseDate, fmtMD } from '../utils/common.js';
import { UI } from '../components/shell.js';
export { addTask, checkTask } from '../stores/daily.js';
export { switchCls } from './classroom.js';
const dayName = (date) => '周' + '日一二三四五六'[parseDate(date).getDay()];
export function tasks() {
  return S.todos
    .map(({ id, text, done }) => ({ id, text, done }))
    .sort((a, b) => Number(a.done) - Number(b.done));
}
export function daily() {
  const today = todayStr(),
    teacher = S.settings.teacher;
  const days = teachingWeek(today).map(({ date, lessons }) => ({
    date,
    label: dayName(date),
    title: fmtMD(date),
    number: parseDate(date).getDate(),
    lessons: lessons.map((lesson) => {
      const { p, slot, changed } = lesson,
        group = clsById(slot.cid);
      return {
        start: p.start,
        end: p.end,
        group: group?.id,
        title: group?.name || slot.note || slot.kind || '课程',
        active: lessonState(lesson) === 'now',
        detail: [p.name, slot.kind, slot.room || group?.room, changed ? '已调课' : '']
          .filter(Boolean)
          .join(' · '),
      };
    }),
  }));
  const homework = waitingHomework().map(({ item, group, count }) => ({
    id: item.id,
    title: item.title || item.kind,
    group: group.name,
    due: item.due && fmtMD(item.due),
    missing: count.none,
  }));
  return {
    today: today.replaceAll('-', ' / '),
    teacher: teacher.name,
    subject: teacher.subject,
    group: curCls()?.name,
    classes: S.classes.length,
    students: allStudents().length,
    days,
    homework,
  };
}
UI.act['daily-all-work'] = () => UI.go('homework', { all: true });
UI.act['daily-work'] = (el) => UI.go('homework', { assignment: el.dataset.id });
