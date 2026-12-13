import { S } from '../stores/session.js';
import { allStudents, clsById, curCls, clsOfStu, stuNm, pointsOf, byNo } from '../stores/classes.js';
import { isHr, hrLatest, hrPrev, hrRank, hrFull, attOf, ATT, daysToBirthday } from '../stores/homeroom.js';
import { latestExam, prevExam, rankInfo, exFull, stuAbsent, hwStatsStu } from '../stores/teaching.js';
import { todayStr, fmtMD, fmtNum } from '../utils/common.js';
import { clsColor } from '../stores/schema.js';
import { stuAva } from '../components/shell.js';
import { Stu, shortExam } from './students.js';

function results(cid, hr) {
  const exam = hr ? hrLatest() : latestExam(cid);
  if (!exam) return {};
  const previous = hr ? hrPrev(exam) : prevExam(exam, cid);
  const rank = hr ? hrRank : rankInfo;
  return {
    exam,
    current: rank(exam).m,
    previous: previous && rank(previous).m,
    full: hr ? hrFull(exam) : exFull(exam),
  };
}
export function selectClass(id) {
  if (clsById(id)) Stu.cid = id;
}
function avatarURL(student, size) {
  const svg = stuAva(student, size).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ');
  return 'data:image/svg+xml,' + encodeURIComponent(svg);
}
export function roster(query, size) {
  const group = clsById(Stu.cid) || curCls();
  Stu.cid = group?.id || '';
  const hr = !!group && !query && isHr(group.id);
  const day = hr ? attOf(todayStr()) : {};
  const rankings = new Map();
  function scores(id) {
    if (!rankings.has(id)) rankings.set(id, results(id, hr));
    return rankings.get(id);
  }
  const exam = group && !query ? scores(group.id).exam : null;
  const list = query
    ? allStudents().filter((s) =>
        [s.name, s.no, ...(s.tags || [])].some((v) => String(v ?? '').includes(query)),
      )
    : group?.students || [];
  const rows = list.map((s) => {
    const c = clsOfStu(s.id);
    const { exam, current, previous, full } = scores(c.id);
    const result = current?.[s.id],
      key = hr ? 'rank' : 'crank';
    const rank = result?.[key],
      before = previous?.[s.id]?.[key];
    return {
      id: s.id,
      no: s.no,
      name: s.name,
      label: stuNm(s),
      gender: s.gender,
      avatar: avatarURL(s, size),
      group: c.name,
      color: clsColor(c),
      role: s.role,
      tags: s.tags || [],
      note: s.note,
      score: result ? (hr ? -rank : result.total / full) : null,
      total: result && fmtNum(result.total, 1),
      full,
      absent: !hr && !result && exam && stuAbsent(exam, s.id),
      rank,
      change: before && rank ? before - rank : 0,
      hw: hwStatsStu(s.id).rate,
      pts: pointsOf(s.id),
      attendance: ATT[day[s.id]],
      birthday: hr && s.birthday ? fmtMD(s.birthday) : '',
      remaining: hr ? daysToBirthday(s) : null,
    };
  });
  return {
    rows,
    hr,
    selected: Stu.cid,
    group: group?.name,
    exam: exam && (hr ? shortExam(exam.name) + '总分' : exam.name),
    total: allStudents().length,
    groups: S.classes.map((c) => ({
      id: c.id,
      name: c.name,
      color: clsColor(c),
      count: c.students.length,
      hr: isHr(c.id),
    })),
  };
}
export { byNo };
