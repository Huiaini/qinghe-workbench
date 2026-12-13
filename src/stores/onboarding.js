import { defaultState, periodsPreset, CLASS_COLORS } from './schema.js';
import { normLayout } from './classes.js';
import { subjectsPreset } from './homeroom.js';
import { uid } from '../utils/common.js';
export function splitNames(t) {
  return String(t || '')
    .split(/[、，,;；\n]+/)
    .map(function (x) {
      return x.trim();
    })
    .filter(Boolean)
    .slice(0, 20);
}

export function createWorkspace({ names, per, stage, teacher, school = '', homeroom, ai }) {
  if (!names.length) throw new Error('请至少填一个班级');
  const state = defaultState();
  state.classes = names.map((n, i) => ({
    id: uid('c'),
    name: n.slice(0, 20),
    room: '',
    color: i % CLASS_COLORS.length,
    students: [],
    layout: normLayout({ per }),
  }));
  const cur = state.classes[0].id;
  Object.assign(state.settings, {
    teacher,
    school,
    stage,
    onboarded: true,
    periods: periodsPreset(stage),
    subjects: subjectsPreset(stage),
    cur,
    hr: homeroom ? cur : '',
  });
  if (ai) state.settings.ai = ai;
  return state;
}
