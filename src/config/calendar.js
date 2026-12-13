import { todayStr } from '../utils/common.js';

// Editable starting values for new workspaces; existing saved dates win on migration.
export function termDefaults(now = new Date()) {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const spring = month >= 2 && month <= 7;
  const base = month === 1 ? year - 1 : year;
  const start = spring ? new Date(year, 1, 1) : new Date(base, 8, 1);
  const end = spring ? new Date(year, 6, 10) : new Date(base + 1, 0, 22);
  const exam = new Date(end);
  exam.setDate(exam.getDate() - 7);
  return {
    termStart: todayStr(start),
    termEnd: todayStr(end),
    countdown: { label: '期末考试', date: todayStr(exam) },
  };
}

// Demo lessons always span 14 full weeks plus this week, irrespective of the build year.
export function sampleCalendar(now = new Date()) {
  const monday = new Date(now);
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7) - 14 * 7);
  const day = (offset) => {
    const date = new Date(monday);
    date.setDate(date.getDate() + offset);
    return todayStr(date);
  };
  return { day, termStart: day(0), termEnd: day(144), countdown: { label: '期末考试', date: day(137) } };
}
