import { createWorkspace, splitNames } from '../stores/onboarding.js';
import { replaceState, S, save } from '../stores/session.js';
import { demoState } from '../data/demo.js';
import { UI } from '../components/shell.js';
export function start({ mode, name, gender, subject, classes, stage, per, homeroom }) {
  const teacher = { name: name.trim() || '老师', gender, subject: subject.trim() };
  if (mode === 'demo') {
    const state = demoState();
    teacher.subject ||= state.settings.teacher.subject;
    state.settings.teacher = teacher;
    replaceState(state);
  } else {
    const names = splitNames(classes);
    if (!names.length) {
      UI.toast('请至少填一个班级');
      return false;
    }
    replaceState(createWorkspace({ teacher, names, stage, per, homeroom }));
  }
  S.settings.onboarded = true;
  save(true);
  UI.shell();
  UI.go('daily');
  return true;
}
