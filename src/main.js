import { onlineDemo } from './config/app.js';
import { demoState } from './data/demo.js';
import './components/formula.js';
import './views/classroom.js';
import { daily, tasks, addTask, checkTask, switchCls } from './views/daily.js';
import { roster, byNo, selectClass } from './views/roster.js';
import { prepareResources } from './services/resources.js';
import { sidebar, toggleGroup, ICON } from './components/shell.js';
import './views/homeroom.js';
import './views/timetable.js';
import './views/class-schedule.js';
import './views/progress.js';
import './views/homework.js';
import './views/students.js';
import './views/profiles.js';
import './views/classes.js';
import './views/scores.js';
import './views/analysis.js';
import './views/assistant.js';
import './views/questions.js';
import './views/papers.js';
import './views/printing.js';
import './views/grading.js';
import './views/answer-sheet.js';
import './views/mistakes.js';
import './views/knowledge.js';
import './views/knowledge-tools.js';
import './views/handbook.js';
import './views/editor.js';
import './views/board-pages.js';
import './views/preparation.js';
import './views/settings.js';
import { onStorageFailure, flush, replaceState, S, save } from './stores/session.js';
import { UI } from './components/shell.js';
import { load } from './stores/load.js';
import { storage } from './services/storage.js';
import { installIdleLock } from './services/lock.js';
import './views/courseware.js';
import { defaultState } from './stores/schema.js';
import { start } from './views/welcome.js';
import { hrCls } from './stores/homeroom.js';
async function boot(client) {
  UI.client = client;
  onStorageFailure(() =>
    UI.toast(
      storage.sqlite ? '保存失败，请检查网络；离开前先到设置导出备份' : '本机保存失败，请在关闭前到设置导出备份',
    ),
  );
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) flush();
  });
  try {
    const initial = await storage.connect?.();
    const saved = load(storage, initial);
    replaceState(saved ?? (onlineDemo ? demoState() : null));
  } catch {
    client.dismiss();
    document.getElementById('recovery').hidden = false;
    let raw;
    try {
      raw = storage.read();
      if (storage.sqlite && !raw) {
        document.querySelector('#recovery p').textContent = '无法连接云端数据，请检查网络后刷新。';
        document.getElementById('download').hidden = true;
        return;
      }
    } catch {
      document.querySelector('#recovery p').textContent = '浏览器拒绝读取，请检查本地存储权限后重新打开。';
      document.getElementById('download').hidden = true;
      return;
    }
    document.getElementById('download').onclick = () => {
      const url = URL.createObjectURL(new Blob([raw], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url;
      a.download = 'workbench-recovery.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };
    return;
  }
  if (!S || !S.settings.onboarded) {
    replaceState(defaultState());
    client.welcome();
    return;
  }
  UI.shell();
  installIdleLock();
  if (S.from) {
    // 刚从旧版接过来的数据：提示一次，并存成新版
    var msg = {
      'v1.1': '已把班主任工作台 v1.1 的数据升级到新版：原来的班设为班主任班，学生、座位、成绩、考勤都在',
      rk: '已接上任课教师工作台的数据。在班级栏点「班主任」，设置你当班主任的班',
      merge:
        '已把班主任工作台 v1.1 和任课教师工作台的数据合并到一起：' +
        (hrCls() ? hrCls().name : '') +
        ' 设为班主任班',
      demo: '已载入新版示例数据',
    }[S.from];
    delete S.from;
    save(true);
    if (msg)
      setTimeout(function () {
        UI.toast(msg, 6000);
      }, 900);
  }
  if (!storage.ok())
    setTimeout(function () {
      UI.toast('浏览器禁止了本地存储，关闭页面前请到设置里导出备份');
    }, 800);
}

export const engine = {
  boot,
  start,
  restore: (input) => UI.chg.restore(input),
  sidebar,
  toggleGroup,
  icons: ICON,
  prepareResources,
  prepareView: UI.prepareView,
  enter: UI.enter,
  leave: UI.leave,
  toast: (message) => UI.toast(message),
  daily,
  tasks,
  addTask,
  checkTask,
  switchCls,
  roster,
  byNo,
  selectClass,
};
document.currentScript.api = engine;
