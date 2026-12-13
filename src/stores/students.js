export function validateStudent(group, student) {
  const others = group.students.filter((s) => s.id !== student.id);
  if (student.no) {
    const owner = others.find((s) => String(s.no) === student.no);
    if (owner) return '学号 ' + student.no + ' 已经是 ' + owner.name + ' 的了，换一个学号';
  } else if (others.some((s) => s.name === student.name)) {
    return '班里已经有一位 ' + student.name + '，填个学号把两个人区分开';
  }
  return '';
}

export function putStudent(group, student, previous, seat) {
  if (previous) {
    const index = previous.students.findIndex((s) => s.id === student.id);
    if (index < 0) throw new Error('原班级中没有该学生');
    if (previous === group) {
      group.students[index] = student;
      return;
    }
    previous.students.splice(index, 1);
    if (previous.seats) delete previous.seats[student.id];
  }
  group.students.push(student);
  if (seat?.cid === group.id) {
    group.seats ??= {};
    group.seats[student.id] = seat.key;
  }
}

// 转班后，旧班的考勤、作业和答卷也可能引用同一学号。删除时按内部 ID 统一清理。
function clearReferences(state, ids) {
  const clear = (map) => {
    if (map) for (const id of ids) delete map[id];
  };
  for (const group of state.classes) clear(group.seats);
  for (const exam of state.exams) {
    clear(exam.scores);
    clear(exam.ss);
  }
  for (const homework of state.hw) clear(homework.st);
  for (const mark of state.marks) clear(mark.rows);
  for (const chat of state.chats) if (ids.has(chat.sid)) chat.sid = null;
  state.points = state.points.filter((p) => !ids.has(p.sid));
  state.records = state.records.filter((r) => !ids.has(r.sid));
  for (const [day, entries] of Object.entries(state.attendance)) {
    clear(entries);
    if (!Object.keys(entries).length) delete state.attendance[day];
  }
  for (const duty of Object.values(state.duty)) {
    for (const day of Object.keys(duty || {})) {
      duty[day] = (duty[day] || []).filter((id) => !ids.has(id));
    }
  }
}

export function removeStudent(state, group, student) {
  group.students = group.students.filter((s) => s.id !== student.id);
  clearReferences(state, new Set([student.id]));
}

export function removeClass(state, group) {
  const { id } = group;
  clearReferences(state, new Set(group.students.map((s) => s.id)));
  state.classes = state.classes.filter((c) => c.id !== id);
  for (const [slot, lesson] of Object.entries(state.tt)) {
    if (lesson.cid === id) delete state.tt[slot];
  }
  for (const key of ['changes', 'hw', 'marks']) {
    state[key] = state[key].filter((row) => row.cid !== id);
  }
  for (const key of ['prog', 'ctt', 'duty']) delete state[key][id];
  for (const item of [...state.exams, ...state.papers]) {
    item.cids = item.cids.filter((cid) => cid !== id);
  }
  state.exams = state.exams.filter((exam) => exam.cids.length);
  if (state.settings.hr === id) state.settings.hr = '';
  if (state.settings.cur === id) state.settings.cur = state.classes[0]?.id || '';
}
