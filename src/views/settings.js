import { themePicker } from '../themes/index.js';
import { ASSET } from '../services/assets.js';
import { records as collections } from '../stores/collections.js';
import { UI, ICON, brandMark, downloadFile } from '../components/shell.js';
import { $$, esc, $, fmtTime, pad2, uid, todayStr } from '../utils/common.js';
import { S, save, replaceState } from '../stores/session.js';
import { ART } from '../components/art.js';
import { clsColor, CLASS_COLORS, periodsPreset, defaultState } from '../stores/schema.js';
import { isHr, hrCls, ownName, setHr, subjectsPreset } from '../stores/homeroom.js';
import { weeklyCount, timeMin } from '../stores/teaching.js';
import { presetOf, AI_PRESETS, AIC } from '../services/assistant.js';
import { storage } from '../services/storage.js';
import { VERSION } from '../config/app.js';
import { allStudents, clsById, normLayout, deskLayout, DESK_PER } from '../stores/classes.js';
import { setView, Cls } from './classroom.js';
import { createBackup, inspectBackup, restoreBackup } from '../stores/backup.js';
import { demoState } from '../data/demo.js';
import {
  MM_FAMS,
  mmFamKinds,
  MM_KINDS,
  MM,
  MM_USE,
  mmPreset,
  mmFollow,
  mmHost,
  MM_PRESETS,
} from '../services/multimedia.js';
import { SUBJ_ORDER, SUBJ } from '../config/subjects.js';
/* =========================================================
   设置 · 个人信息、我教的班级、班主任、作息时间、成绩线与点评、AI 设置、数据备份、关于
   ========================================================= */
var SetP = { sec: 'profile' };
var DEV_MAIL = 'cyberdaddyleo@outlook.com';
var SET_SECS = [
  ['profile', '个人信息'],
  ['classes', '我教的班级'],
  ['homeroom', '班主任'],
  ['periods', '作息时间'],
  ['view', '教室视角'],
  ['teach', '成绩线与点评'],
  ['ai', 'AI 设置'],
  ['data', '数据与备份'],
  ['secure', '安全与退出'],
  ['about', '关于'],
];

UI.register('settings', {
  render: function (main, opts) {
    if (opts && opts.sec) {
      SetP.sec = opts.sec;
      SetP.mm = opts.mm || '';
    }
    main.innerHTML =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">设置</h1><div class="page-desc">修改后自动保存</div></div></div>' +
      '<div class="set-layout"><nav class="set-nav">' +
      SET_SECS.map(function (s) {
        return (
          '<button class="' +
          (SetP.sec === s[0] ? 'on' : '') +
          '" data-act="set-sec" data-s="' +
          s[0] +
          '">' +
          s[1] +
          '</button>'
        );
      }).join('') +
      '</nav><div id="setBody"></div></div></div>';
    renderSetBody();
  },
});
UI.act['set-sec'] = function (el) {
  SetP.sec = el.getAttribute('data-s');
  SetP.mm = '';
  $$('.set-nav button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
  renderSetBody();
};
function sInp(path, val, ph, type, extra) {
  return (
    '<input class="form-control' +
    (type === 'number' ? ' num' : '') +
    '" ' +
    (type ? 'type="' + type + '" ' : '') +
    'value="' +
    esc(val == null ? '' : val) +
    '" placeholder="' +
    esc(ph || '') +
    '" data-inp="set" data-path="' +
    path +
    '"' +
    (extra || '') +
    '>'
  );
}
function setPath(path, v) {
  var p = path.split('.'),
    o = S.settings;
  for (var i = 0; i < p.length - 1; i++) o = o[p[i]];
  o[p[p.length - 1]] = v;
}
UI.inp['set'] = function (el) {
  var path = el.getAttribute('data-path'),
    v = el.type === 'number' ? parseFloat(el.value) : el.value;
  if (el.type === 'number' && isNaN(v)) return;
  setPath(path, v);
  save();
  if (/teacher\.name|teacher\.subject/.test(path)) UI.refreshSide();
};
UI.inp['lock-mins'] = function (el) {
  S.settings.lockMins = Number(el.value) || 0;
  save();
  UI.toast(S.settings.lockMins ? '闲置 ' + S.settings.lockMins + ' 分钟后自动退出' : '已关闭闲置自动退出');
};
function renderSetBody() {
  var st = S.settings,
    h = '',
    el = $('#setBody');
  if (!el) return;
  if (SetP.sec === 'profile') {
    h += '<div class="card set-sec mb-3">' + themePicker() + '</div>';
    var t = st.teacher;
    h +=
      '<div class="card set-sec mb-3"><div class="card-title" style="margin-bottom:14px">我的形象</div><div class="gender-pick d-flex">' +
      ['F', 'M']
        .map(function (g) {
          return (
            '<button class="' +
            (t.gender === g ? 'on' : '') +
            '" data-act="set-gender" data-g="' +
            g +
            '">' +
            ART.teacherAvatar({ gender: g }, 88) +
            (g === 'F' ? '女老师' : '男老师') +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="row2 mt-3"><div class="field"><label>称呼</label>' +
      sInp('teacher.name', t.name, '如：李老师') +
      '</div><div class="field"><label>任教学科</label>' +
      sInp('teacher.subject', t.subject, '如：数学') +
      '<div class="hint">AI 写教案、试卷分析都会按这个学科来写</div></div></div></div>';
    h +=
      '<div class="card set-sec mb-3"><div class="card-title" style="margin-bottom:14px">学校与学期</div>' +
      '<div class="row3"><div class="field"><label>学校</label>' +
      sInp('school', st.school, '选填') +
      '</div><div class="field"><label>学段</label><select class="form-select" data-chg="set-stage">' +
      ['小学', '初中', '高中']
        .map(function (x) {
          return '<option' + (st.stage === x ? ' selected' : '') + '>' + x + '</option>';
        })
        .join('') +
      '</select></div>' +
      '<div class="field"><label>年级</label>' +
      sInp('grade', st.grade, '如：初二') +
      '</div></div>' +
      '<div class="row3"><div class="field"><label>学期</label>' +
      sInp('term', st.term, '如：本学年第一学期') +
      '</div><div class="field"><label>开学日期</label>' +
      sInp('termStart', st.termStart, '', 'date') +
      '<div class="hint">用来算第几周、已上了多少节课</div></div><div class="field"><label>学期结束</label>' +
      sInp('termEnd', st.termEnd, '', 'date') +
      '<div class="hint">导出日历时，每周的课排到这一天</div></div></div>' +
      '<div class="row2"><div class="field"><label>倒计时名称</label>' +
      sInp('countdown.label', st.countdown.label, '如：期末考试 / 中考') +
      '</div><div class="field"><label>倒计时日期</label>' +
      sInp('countdown.date', st.countdown.date, '', 'date') +
      '<div class="hint">不在上课时间，教室智慧屏显示这个倒计时</div></div></div></div>';
  } else if (SetP.sec === 'classes') {
    h +=
      '<div class="card set-sec mb-3"><div class="d-flex align-items-start" style="gap:12px"><div><div class="card-title">我教的班级</div><div class="panel-sub">点「设置」可以改桌椅排列（单人单列 / 双人同桌 / 三人一排）；你当班主任的班可以在这里设为「班主任班」；圆点换颜色，颜色会用在课表、图表和班级标签上</div></div><span class="grow"></span><button class="btn btn-primary btn-sm" data-act="cls-new">' +
      ICON.plus +
      '新建班级</button></div>' +
      (S.classes.length
        ? '<table class="table table-hover"><thead><tr><th style="width:44px">颜色</th><th>班级名称</th><th>教室</th><th>桌椅</th><th>班主任</th><th class="r">学生</th><th class="r">每周正课</th><th></th></tr></thead><tbody>' +
          S.classes
            .map(function (c, i) {
              return (
                '<tr><td><button class="cdot-btn rounded-circle" data-act="cls-color" data-id="' +
                c.id +
                '" title="换个颜色" style="background:' +
                clsColor(c) +
                '"></button></td>' +
                '<td><input class="form-control" style="height:32px" value="' +
                esc(c.name) +
                '" data-inp="cls-field" data-id="' +
                c.id +
                '" data-k="name" maxlength="20"></td><td><input class="form-control" style="height:32px" value="' +
                esc(c.room || '') +
                '" data-inp="cls-field" data-id="' +
                c.id +
                '" data-k="room" placeholder="选填，排课时自动带上"></td>' +
                '<td class="sub" style="white-space:nowrap">' +
                layoutText(c) +
                '</td><td>' +
                (isHr(c.id)
                  ? '<span class="badge red"><i class="hr-flag fw-bold" style="margin-right:4px">班</i>班主任班</span>'
                  : '<button class="btn btn-xs btn-ghost" data-act="hr-toggle" data-cid="' +
                    c.id +
                    '">设为班主任班</button>') +
                '</td><td class="r num"><a href="#" data-act="go" data-page="students" data-sec="' +
                c.id +
                '">' +
                c.students.length +
                ' 人</a></td><td class="r num">' +
                weeklyCount(c.id, '正课') +
                ' 节</td>' +
                '<td class="r" style="white-space:nowrap"><button class="btn btn-xs btn-light" data-act="cls-edit" data-id="' +
                c.id +
                '">设置</button><button class="btn btn-xs btn-ghost" data-act="cls-move" data-id="' +
                c.id +
                '" data-d="-1"' +
                (i === 0 ? ' disabled' : '') +
                ' aria-label="上移">' +
                ICON.up +
                '</button><button class="btn btn-xs btn-ghost" data-act="cls-move" data-id="' +
                c.id +
                '" data-d="1"' +
                (i === S.classes.length - 1 ? ' disabled' : '') +
                ' aria-label="下移">' +
                ICON.down +
                '</button><button class="btn btn-xs btn-ghost" data-act="cls-del" data-id="' +
                c.id +
                '" style="color:var(--red)">删除</button></td></tr>'
              );
            })
            .join('') +
          '</tbody></table>'
        : '<div class="empty" style="padding:30px 0">还没有班级，点右上角「新建班级」</div>') +
      '</div>';
  } else if (SetP.sec === 'homeroom') {
    var hc = hrCls();
    h +=
      '<div class="card set-sec mb-3"><div class="card-title">班主任班</div><div class="panel-sub">你当班主任的那个班：可以录所有科目的成绩、管学生档案、考勤、班级课表和值日表；其他班只看你教的' +
      esc(ownName()) +
      '</div>' +
      (S.classes.length
        ? '<div class="field" style="max-width:360px"><select class="form-select" data-chg="set-hr"><option value="">我不当班主任</option>' +
          S.classes
            .map(function (c) {
              return (
                '<option value="' +
                c.id +
                '"' +
                (isHr(c.id) ? ' selected' : '') +
                '>' +
                esc(c.name) +
                '</option>'
              );
            })
            .join('') +
          '</select><div class="hint">也可以在课堂页的班级栏点「班主任」切换。换班或取消都不会删除数据</div></div>' +
          (hc
            ? '<div class="d-flex gap-2 flex-wrap"><button class="btn btn-light btn-sm" data-act="ctt-open">' +
              ICON.cal +
              '班级课表</button><button class="btn btn-light btn-sm" data-act="duty-open">' +
              ICON.users +
              '值日表</button><button class="btn btn-light btn-sm" data-act="go" data-page="students" data-sec="' +
              hc.id +
              '">' +
              ICON.doc +
              '学生档案</button></div>'
            : '')
        : '<div class="muted wb-text-sm">先在「我教的班级」里添加班级</div>') +
      '</div>';
    if (hc) {
      h +=
        '<div class="card set-sec mb-3"><div class="card-title">全科科目与满分</div><div class="panel-sub">新建考试时，班主任班可以勾选这些科目一起录。你教的' +
        esc(ownName()) +
        '会自动带上，不用加在这里</div><div class="sub-list d-flex flex-wrap gap-2">' +
        '<span class="sub-item d-inline-flex align-items-center" title="你教的科目，满分在新建考试时填"><b class="fw-semibold">' +
        esc(ownName()) +
        '</b><span class="badge blue me-1" style="height:20px;font-size:11px">我教</span></span>' +
        st.subjects
          .map(function (x, i) {
            if (x.name === ownName()) return '';
            return (
              '<span class="sub-item d-inline-flex align-items-center">' +
              esc(x.name) +
              '<input value="' +
              x.full +
              '" data-inp="set-sub-full" data-i="' +
              i +
              '" aria-label="' +
              esc(x.name) +
              '满分"><button data-act="set-sub-del" data-i="' +
              i +
              '" aria-label="删除' +
              esc(x.name) +
              '">×</button></span>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="d-flex flex-wrap" style="gap:6px;margin-top:12px"><input class="form-control" id="newSub" placeholder="科目名" style="width:140px;height:32px" maxlength="8"><input class="form-control num" id="newSubFull" value="100" style="width:72px;height:32px"><button class="btn btn-light btn-sm" data-act="set-sub-add">添加科目</button><button class="btn btn-ghost btn-sm" data-act="set-sub-preset">按' +
        esc(st.stage) +
        '重置</button></div></div>';
      h +=
        '<div class="card set-sec mb-3"><div class="card-title">黑板 · 今日事项</div><div class="panel-sub">写在课堂黑板右侧，一行一条。今天的值日生和你布置的作业会自动写上去</div>' +
        '<textarea class="form-control" style="max-width:520px;min-height:84px" data-inp="set" data-path="hrNote" placeholder="如：周五前交秋游安全回执">' +
        esc(st.hrNote || '') +
        '</textarea></div>';
    }
  } else if (SetP.sec === 'periods') {
    h +=
      '<div class="card set-sec mb-3"><div class="card-title">作息时间</div><div class="panel-sub">课表里的每一行，以及「上课中 · 还剩几分钟」都按这里算</div>' +
      '<div class="field"><label>每周上课</label><div class="chips">' +
      [
        [5, '周一至周五'],
        [6, '含周六'],
        [7, '含周日'],
      ]
        .map(function (x) {
          return (
            '<button class="' +
            (st.days === x[0] ? 'on' : '') +
            '" data-act="set-days" data-n="' +
            x[0] +
            '">' +
            x[1] +
            '</button>'
          );
        })
        .join('') +
      '</div></div>' +
      '<table class="table table-hover" style="max-width:560px"><thead><tr><th>名称</th><th>开始</th><th>结束</th><th></th></tr></thead><tbody>' +
      st.periods
        .map(function (p, i) {
          return (
            '<tr><td><input class="form-control" style="height:32px;width:130px" value="' +
            esc(p.name) +
            '" data-inp="per-field" data-i="' +
            i +
            '" data-k="name" maxlength="10"></td><td><input class="form-control num" type="time" style="height:32px;width:120px" value="' +
            esc(p.start) +
            '" data-inp="per-field" data-i="' +
            i +
            '" data-k="start"></td><td><input class="form-control num" type="time" style="height:32px;width:120px" value="' +
            esc(p.end) +
            '" data-inp="per-field" data-i="' +
            i +
            '" data-k="end"></td>' +
            '<td class="r"><button class="btn btn-xs btn-ghost" data-act="per-del" data-i="' +
            i +
            '" style="color:var(--red)">删除</button></td></tr>'
          );
        })
        .join('') +
      '</tbody></table>' +
      '<div class="d-flex gap-2 flex-wrap align-items-center" style="margin-top:12px"><button class="btn btn-light btn-sm" data-act="per-add">' +
      ICON.plus +
      '加一节</button><span class="muted ms-2" style="font-size:12px">按学段套用常见作息：</span>' +
      ['小学', '初中', '高中']
        .map(function (x) {
          return (
            '<button class="btn btn-xs btn-ghost" data-act="per-preset" data-s="' + x + '">' + x + '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="muted" style="margin-top:10px;font-size:12px">删除一节后，课表里这一节的安排也会去掉。早读、课后服务、晚自习也可以作为一节加进来。</div></div>';
  } else if (SetP.sec === 'view') {
    var fl = st.view === 'teacher';
    h +=
      '<div class="card set-sec mb-3"><div class="card-title">教室视角</div><div class="panel-sub">课堂页的教室从哪个方向看。换视角不影响座位、小组和任何数据，随时可以换回来；课堂页右上角的「视角」按钮也能一键切换</div><div class="view-pick d-grid">' +
      [
        [
          'student',
          '学生视角',
          '讲台在上方',
          '像坐在教室后排看讲台：前面是黑板和智慧屏，看到的是同学们的背影。',
        ],
        [
          'teacher',
          '老师视角',
          '讲台在下方',
          '像站在讲台上看全班：同学们面朝你，最上面是后黑板（今日课程、倒计时、今日事项都写在后黑板上）。',
        ],
      ]
        .map(function (o) {
          return (
            '<button class="' +
            ((o[0] === 'teacher') === fl ? 'on' : '') +
            '" data-act="set-view" data-v="' +
            o[0] +
            '">' +
            viewPreviewSVG(o[0] === 'teacher') +
            '<b>' +
            o[1] +
            '<span>' +
            o[2] +
            '</span></b><small>' +
            o[3] +
            '</small></button>'
          );
        })
        .join('') +
      '</div></div>';
    h +=
      '<div class="card set-sec mb-3"><div class="card-title">教室小动画</div><label class="chk"><input type="checkbox" data-chg="set-anim"' +
      (st.anim ? ' checked' : '') +
      '> 同学偶尔回头、举手、打瞌睡，老师偶尔抬起教鞭</label></div>';
  } else if (SetP.sec === 'teach') {
    var thr = st.thr;
    h +=
      '<div class="card set-sec mb-3"><div class="card-title">成绩线</div><div class="panel-sub">按满分的百分比计算，各学科、各年级按学校要求调整</div><div class="row3" style="max-width:520px">' +
      [
        ['pass', '及格线'],
        ['good', '优秀线'],
        ['low', '低分线'],
      ]
        .map(function (x) {
          return (
            '<div class="field"><label>' +
            x[1] +
            '（%）</label>' +
            sInp('thr.' + x[0], thr[x[0]], '', 'number', ' min="0" max="100" step="1"') +
            '</div>'
          );
        })
        .join('') +
      '</div><div class="muted wb-text-xs">例如满分 120、及格线 60% 就是 72 分。临界生按满分的 5% 以内计算。</div></div>';
    h +=
      '<div class="card set-sec mb-3"><div class="card-title">课堂点评项目</div><div class="panel-sub">课堂页「课堂点评」模式里可选的加分、扣分理由</div><div class="sub-list d-flex flex-wrap gap-2">' +
      st.reasons
        .map(function (r, i) {
          return (
            '<span class="sub-item d-inline-flex align-items-center" style="background:' +
            (r.d > 0 ? 'var(--green-soft)' : 'var(--red-soft)') +
            '">' +
            esc(r.t) +
            '<input value="' +
            r.d +
            '" data-inp="set-rs-d" data-i="' +
            i +
            '" aria-label="分值"><button data-act="set-rs-del" data-i="' +
            i +
            '" aria-label="删除">×</button></span>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="d-flex" style="gap:6px;margin-top:12px"><input class="form-control" id="newRs" placeholder="理由，如：解题思路新颖" style="width:220px;height:32px"><input class="form-control num" id="newRsD" value="1" style="width:64px;height:32px"><button class="btn btn-light btn-sm" data-act="set-rs-add">添加</button></div></div>';
  } else if (SetP.sec === 'ai') {
    var a = st.ai,
      pr = presetOf(a.provider);
    /* 默认只有一个 API 要填；课件用的图像、语音、视频跟着它走。要给它们另配一家，点「分别配置」再进去 */
    if (SetP.mm) h += mmAdvHTML(SetP.mm);
    else
      h +=
        '<div class="card set-sec mb-3"><div class="card-title">AI 设置</div><div class="panel-sub">填一个 API Key 就能在工作台里直接生成。不配置也能用：生成时会给你一段提示词，复制到豆包、DeepSeek 等网页版即可。</div>' +
        mmHintHTML() +
        '<div class="field"><label>服务商</label><select class="form-select" data-chg="ai-provider">' +
        AI_PRESETS.map(function (p) {
          return (
            '<option value="' +
            p.id +
            '"' +
            (a.provider === p.id ? ' selected' : '') +
            '>' +
            p.name +
            '</option>'
          );
        }).join('') +
        '</select>' +
        (pr.site
          ? '<div class="hint">到 ' +
            esc(pr.site) +
            ' 注册并创建 API Key' +
            (pr.hint ? '；' + esc(pr.hint) : '') +
            '</div>'
          : pr.hint
            ? '<div class="hint">' + esc(pr.hint) + '</div>'
            : '') +
        '</div>' +
        '<div class="field"><label>API Key</label><div class="d-flex" style="gap:6px"><input class="form-control num" type="password" id="aiKey" value="' +
        esc(a.key) +
        '" placeholder="sk-..." data-inp="set" data-path="ai.key" autocomplete="off"><button class="btn btn-light btn-icon" data-act="ai-key-eye" title="显示/隐藏" aria-label="显示或隐藏 Key">' +
        ICON.eye +
        '</button></div></div>' +
        '<div class="row2"><div class="field"><label>接口地址（Base URL）</label>' +
        sInp('ai.base', a.base, 'https://.../v1') +
        '</div><div class="field"><label>模型名称</label>' +
        sInp('ai.model', a.model, '如：deepseek-flash') +
        '</div></div>' +
        '<div class="row2"><div class="field"><label>识图模型（要能看图）</label>' +
        sInp('ai.vmodel', a.vmodel, pr.vmodel ? '不填就用 ' + pr.vmodel : '不填就用上面的模型') +
        '<div class="hint">拍照批改、识别扫描的题目和参考答案，要用能看图的模型' +
        (pr.vmodel
          ? '，这家可以用 ' + esc(pr.vmodel)
          : pr.id === 'deepseek' || pr.id === 'kimi' || pr.id === 'openai' || pr.id === 'claude'
            ? '，这家的默认模型就能看图，可以不填'
            : '，填控制台里带视觉能力的模型') +
        '</div></div><div class="field"><label>&nbsp;</label><div class="d-flex align-items-center" style="gap:10px;height:38px"><button class="btn btn-light" data-act="ai-test-vision">测试识图</button><span id="aiVisRes" class="muted" style="font-size:12.5px"></span></div></div></div>' +
        '<div class="row2"><div class="field"><label>创造性（temperature）</label>' +
        sInp('ai.temp', a.temp, '0.7', 'number', ' step="0.1" min="0" max="1.5"') +
        '<div class="hint">写材料建议 0.6–0.8；出题、分析可以调低到 0.3–0.5</div></div>' +
        '<div class="field"><label>隐私</label><label class="chk" style="height:38px"><input type="checkbox" data-chg="ai-mask"' +
        (a.mask ? ' checked' : '') +
        '>发送前隐去学生姓名</label><div class="hint">姓名替换成【学生07】这样的编号，结果回来后自动换回</div></div></div>' +
        '<div class="d-flex align-items-center" style="gap:10px"><button class="btn btn-primary" data-act="ai-test">测试连接</button><span id="aiTestRes" class="muted" style="font-size:13px"></span></div></div>' +
        mmSummaryHTML() +
        '<div class="card set-sec mb-3"><div class="card-title">连不上？</div><div style="font-size:13px;line-height:1.85;color:var(--ink2)">网页直接调用 AI 时，有些服务商会拦截（跨域限制）。DeepSeek、Kimi、OpenAI、Claude 一般可以直接用；如果提示「连不上」，可以：<br>① 换一家服务商试试；② 用开源包里的 <span class="kbd">ai-proxy.js</span>：电脑装好 Node.js 后运行 <span class="kbd">node ai-proxy.js</span>，再把接口地址改成 <span class="kbd">http://127.0.0.1:8787/</span> 加原地址，例如 <span class="kbd">http://127.0.0.1:8787/https://api.deepseek.com</span>。<br>API Key 只保存在这台电脑的浏览器里，不会上传到任何地方。</div></div>';
  } else if (SetP.sec === 'data') {
    var size = 0;
    try {
      size = new Blob([storage.read() || '']).size;
    } catch (e) {}
    var days = st.lastBackup ? Math.floor((Date.now() - st.lastBackup) / 86400000) : null;
    h +=
      '<div class="upgrade-tip d-flex mb-3"><div class="ut-ico">' +
      ICON.up +
      '</div><div class="ut-body"><b>升级新版本前，请先保存数据</b>' +
      '<ol><li><b>升级前：</b>点下面的「导出备份」，把备份文件（.json）存好，比如存到 U 盘或网盘。</li>' +
      '<li><b>升级后：</b>打开新版本，到「设置 → 数据与备份」点「从备份恢复」，选这个备份文件，数据就都回来了，接着用就行。新版本第一次打开时，欢迎页上也有「从备份恢复」。</li></ol>' +
      '<small>在同一个浏览器里用新文件替换旧文件，一般会自动沿用原来的数据；换了电脑、换了浏览器，或者打开后数据没出现，用备份恢复即可。旧版本导出的备份，新版本都能导入。</small>' +
      '<div class="ut-foot">当前版本 v' +
      VERSION +
      ' · ' +
      (st.lastBackup
        ? '上次备份：' +
          fmtTime(st.lastBackup) +
          (days >= 7 ? '，<span class="dn">已经 ' + days + ' 天没备份了</span>' : '')
        : '<span class="dn">还没有备份过</span>') +
      '<button class="btn btn-primary btn-sm" data-act="backup">' +
      ICON.down +
      '现在导出备份</button></div></div></div>' +
      '<div class="card set-sec mb-3"><div class="card-title">数据与备份</div><div class="panel-sub">' + (storage.sqlite ? '主数据保存在云端（修改后自动保存），图片和媒体保存在当前浏览器。' : '主数据和素材保存在当前浏览器。') + '清理浏览器数据、换电脑、升级新版本前，请先导出备份。</div>' +
      '<div class="info-grid d-grid mb-3"><div class="k">当前数据</div><div>' +
      S.classes.length +
      ' 个班 · ' +
      allStudents().length +
      ' 名学生 · ' +
      Object.keys(S.tt).length +
      ' 格课表 · ' +
      S.exams.length +
      ' 场考试 · ' +
      S.hw.length +
      ' 次作业 · ' +
      S.points.length +
      ' 条点评 · 题库 ' +
      S.qb.length +
      ' 道 · ' +
      S.papers.length +
      ' 份试卷 · 知识库 ' +
      S.kb.nodes.length +
      ' 个节点、' +
      S.kb.cards.length +
      ' 张卡片、工作手册 ' +
      S.kb.work.length +
      ' 条' +
      (hrCls() ? ' · ' + Object.keys(S.attendance).length + ' 天考勤' : '') +
      (hrCls() || S.records.length ? ' · ' + S.records.length + ' 条成长记录' : '') +
      ' · ' +
      S.chats.length +
      ' 个 AI 对话</div>' +
      '<div class="k">主数据快照</div><div class="num">' +
      (size / 1024).toFixed(1) +
      ' KB</div>' +
      '<div class="k">上次备份</div><div>' +
      (st.lastBackup ? fmtTime(st.lastBackup) : '<span class="dn">还没有备份过</span>') +
      '</div>' +
      '<div class="k">存储状态</div><div>' +
      (storage.ok()
        ? (storage.sqlite?'云端 · 自动保存':'浏览器 · 本地存储')
        : '<span class="dn">本机写入失败，请及时导出备份</span>') +
      '</div></div>' +
      '<div class="d-flex gap-2 flex-wrap"><button class="btn btn-primary" data-act="backup">' +
      ICON.down +
      '导出备份</button><label class="btn btn-light wb-clickable">' +
      ICON.up +
      '从备份恢复<input type="file" accept=".json" hidden data-chg="restore"></label></div></div>' +
      '<div class="card set-sec mb-3"><div class="card-title">重新开始</div><div class="panel-sub">以下操作会覆盖当前数据，建议先导出备份</div><div class="d-flex gap-2 flex-wrap"><button class="btn btn-light" data-act="load-demo">载入示例数据</button><button class="btn btn-light" data-act="wipe" style="color:var(--red)">' +
      ICON.trash +
      '清空全部数据</button></div></div>';
  } else if (SetP.sec === 'secure') {
    var lockMins = Number(st.lockMins);
    if (!isFinite(lockMins) || lockMins < 0) lockMins = 30;
    var options = [0, 15, 30, 60, 120]
      .map(function (v) {
        return (
          '<option value="' + v + '"' + (lockMins === v ? ' selected' : '') + '>' +
          (v ? v + ' 分钟没有操作就退出' : '不自动退出') +
          '</option>'
        );
      })
      .join('');
    h +=
      '<div class="card set-sec mb-3"><div class="card-title">安全与退出</div><div class="panel-sub">' +
      (storage.sqlite
        ? '这个工作台用你自己的秘钥打开。默认关闭浏览器就退出，下次打开要重新输秘钥；在登录页勾选「在这台设备上保持登录」才会 30 天免输。在办公室、机房这类共用电脑上用，离开前点下面的「退出并锁定」。'
        : '当前是本地文件版：数据存在这台电脑的浏览器里，没有登录会话可退出。换电脑或清理浏览器数据前请先导出备份。') +
      '</div>' +
      '<div class="info-grid d-grid mb-3"><div class="k">当前状态</div><div>' +
      (storage.sqlite
        ? '已解锁 · 本浏览器'
        : '本地文件模式 · 无秘钥') +
      '</div>' +
      '<div class="k">闲置自动退出</div><div>' +
      (storage.sqlite
        ? '<select class="form-control" style="max-width:230px" data-inp="lock-mins">' + options + '</select>'
        : '<span class="muted">不适用</span>') +
      '</div></div>' +
      (storage.sqlite
        ? '<div style="font-size:13px;line-height:1.8;color:var(--ink2);margin-bottom:14px">' +
          '退出后这台设备需要重新输入秘钥，别人接手电脑只能看到登录页；数据已存在云端，不会丢。' +
          '关闭浏览器等同退出（会话 Cookie 不落地）；闲置退出则是防止忘记关浏览器：到时间没有任何操作（点按、滚动、打字）就自动锁上。</div>' +
          '<div class="d-flex gap-2 flex-wrap"><button class="btn btn-primary" data-act="lock">' +
          ICON.lock +
          '退出并锁定</button></div>'
        : '') +
      '</div>';
  } else if (SetP.sec === 'about') {
    h +=
      '<div class="card set-sec mb-3"><div class="d-flex align-items-center" style="gap:14px">' +
      brandMark().replace('class="brand-mark"', 'class="brand-mark" style="width:52px;height:52px"') +
      '<div><div class="fw-bold" style="font-size:18px">青禾教学台 Plus</div><div class="muted wb-text-sm">本地改编版 · v' +
      VERSION +
      '</div></div></div>' +
      '<div style="font-size:13.5px;line-height:1.9;color:var(--ink2);margin-top:14px">基于赛博老爸的《教师班主任工作台》v6.0.0 改编。本地版新增今日安排、按课程进入班级、作业定位、SQLite 存储与双主题，重新组织了导航与源码。本版本由本地项目维护，不代表原作者。使用在线 AI 时，选定资料会发送给配置的服务商。</div>' +
      '<div style="font-size:13px;line-height:1.8;color:var(--ink2);margin-top:12px;padding:12px 14px;background:var(--fill);border-radius:12px"><b class="text-body">非商业许可</b><br>个人可以免费使用、修改和二次开发，分享时请保留作者署名和协议；禁止任何形式的商业使用。完整条款见随软件附带的 LICENSE 文件。</div>' +
      '<div class="dev-info"><b>原作信息</b><div class="info-grid d-grid"><div class="k">全网渠道</div><div>@赛博老爸</div>' +
      '<div class="k">商用及合作开发</div><div class="dev-mail d-flex align-items-center gap-2"><a href="mailto:' +
      DEV_MAIL +
      '">' +
      DEV_MAIL +
      '</a><button class="btn btn-xs btn-light" data-act="copy-txt" data-t="' +
      DEV_MAIL +
      '">复制</button></div></div></div>' +
      '<div class="sign" style="padding:14px 0 0;font-size:11px">原作 © 2026 赛博老爸 · 青禾本地改编版</div></div>';
  }
  el.innerHTML = h;
}
UI.chg['set-stage'] = function (el) {
  S.settings.stage = el.value;
  save();
};
UI.act['set-view'] = function (el) {
  setView(el.getAttribute('data-v'));
  renderSetBody();
};
/* 视角示意图：讲台、黑板、几排课桌和小人（老师视角的小人有眼睛，表示面朝你） */
function viewPreviewSVG(flip) {
  var s =
    '<svg viewBox="0 0 200 128" width="200" height="128" aria-hidden="true"><rect x="1" y="1" width="198" height="126" rx="10" fill="#f6f6f5" stroke="#e6e6e4"/>';
  var boardY = 10,
    podY = flip ? 104 : 26;
  s += '<rect x="46" y="' + boardY + '" width="108" height="12" rx="2" fill="#2a332f"/>';
  if (!flip) s += '<rect x="83" y="' + (boardY - 1) + '" width="34" height="14" rx="2" fill="#3a8af5"/>';
  else
    s +=
      '<path d="M60 16h18M122 16h18" stroke="#f1f1ec" stroke-opacity=".5" stroke-width="1.4" stroke-dasharray="2 3"/><text x="100" y="19" font-size="7" fill="#ffd76e" text-anchor="middle">后黑板</text>';
  s += '<rect x="70" y="' + podY + '" width="60" height="12" rx="2" fill="#fff" stroke="#dcdcda"/>';
  s += '<circle cx="100" cy="' + (flip ? 121 : 22) + '" r="' + (flip ? 7 : 5.5) + '" fill="#171717"/>';
  for (var r = 0; r < 3; r++)
    for (var c = 0; c < 6; c++) {
      var x = 34 + c * 26 + (c >= 3 ? 6 : 0) - 3,
        y = flip ? 36 + r * 22 : 46 + r * 22;
      if (flip)
        s +=
          '<circle cx="' +
          (x + 9) +
          '" cy="' +
          y +
          '" r="5" fill="#171717"/><circle cx="' +
          (x + 7.3) +
          '" cy="' +
          (y + 0.3) +
          '" r="1.2" fill="#fff"/><circle cx="' +
          (x + 10.7) +
          '" cy="' +
          (y + 0.3) +
          '" r="1.2" fill="#fff"/><rect x="' +
          x +
          '" y="' +
          (y + 5) +
          '" width="18" height="7" rx="1.5" fill="#fff" stroke="#dcdcda"/>';
      else
        s +=
          '<rect x="' +
          x +
          '" y="' +
          y +
          '" width="18" height="7" rx="1.5" fill="#fff" stroke="#dcdcda"/><circle cx="' +
          (x + 9) +
          '" cy="' +
          (y + 12) +
          '" r="5" fill="#171717"/>';
    }
  return s + '</svg>';
}
UI.chg['set-hr'] = function (el) {
  setHr(el.value);
  if (!el.value && Cls.mode === 'att') Cls.mode = 'daily';
  UI.refreshSide();
  renderSetBody();
  UI.toast(el.value ? clsById(el.value).name + ' 已设为班主任班' : '已取消班主任班，数据都保留');
};
UI.inp['set-sub-full'] = function (el) {
  var v = parseFloat(el.value);
  if (v > 0) {
    S.settings.subjects[+el.getAttribute('data-i')].full = v;
    save();
  }
};
UI.act['set-sub-del'] = function (el) {
  S.settings.subjects.splice(+el.getAttribute('data-i'), 1);
  save();
  renderSetBody();
};
UI.act['set-sub-add'] = function () {
  var n = $('#newSub').value.trim(),
    f = parseFloat($('#newSubFull').value) || 100;
  if (!n) {
    $('#newSub').focus();
    return;
  }
  if (n === ownName()) {
    UI.toast(n + ' 是你教的科目，会自动带上');
    return;
  }
  if (
    !S.settings.subjects.some(function (x) {
      return x.name === n;
    })
  )
    S.settings.subjects.push({ name: n, full: f });
  save();
  renderSetBody();
};
UI.act['set-sub-preset'] = function () {
  S.settings.subjects = subjectsPreset(S.settings.stage);
  save();
  renderSetBody();
  UI.toast('已按' + S.settings.stage + '重置科目');
};
UI.act['set-gender'] = function (el) {
  S.settings.teacher.gender = el.getAttribute('data-g');
  save();
  UI.refreshSide();
  renderSetBody();
};
/* 班级 */
UI.inp['cls-field'] = function (el) {
  var c = clsById(el.getAttribute('data-id'));
  if (!c) return;
  var v = el.value.trim();
  if (el.getAttribute('data-k') === 'name' && !v) return;
  c[el.getAttribute('data-k')] = v;
  save();
  UI.refreshSide();
};
UI.act['cls-color'] = function (el) {
  var c = clsById(el.getAttribute('data-id'));
  c.color = ((c.color || 0) + 1) % CLASS_COLORS.length;
  save();
  renderSetBody();
};
UI.act['cls-move'] = function (el) {
  var i = S.classes.indexOf(clsById(el.getAttribute('data-id'))),
    j = i + +el.getAttribute('data-d');
  if (j < 0 || j >= S.classes.length) return;
  var t = S.classes[i];
  S.classes[i] = S.classes[j];
  S.classes[j] = t;
  save();
  renderSetBody();
};
function layoutText(c) {
  var lo = normLayout(c.layout),
    lay = deskLayout(lo, c.students.length);
  return (
    DESK_PER.filter(function (d) {
      return d[0] === lo.per;
    })[0][1] +
    ' · ' +
    lay.rows +
    ' 排 × ' +
    lay.cols +
    ' 座' +
    (lo.auto ? '<span class="muted">（自动）</span>' : '')
  );
}
/* 作息 */
UI.act['set-days'] = function (el) {
  S.settings.days = +el.getAttribute('data-n');
  save();
  renderSetBody();
};
UI.inp['per-field'] = function (el) {
  var p = S.settings.periods[+el.getAttribute('data-i')],
    k = el.getAttribute('data-k'),
    v = el.value.trim();
  if (!v) return;
  p[k] = v;
  save();
};
UI.act['per-del'] = function (el) {
  var i = +el.getAttribute('data-i'),
    p = S.settings.periods[i];
  var used = Object.keys(S.tt).filter(function (k) {
    return k.split('|')[1] === p.id;
  }).length;
  var go = function () {
    S.settings.periods.splice(i, 1);
    Object.keys(S.tt).forEach(function (k) {
      if (k.split('|')[1] === p.id) delete S.tt[k];
    });
    collections.changes.removeWhere((c) => c.pid === p.id);
    save();
    renderSetBody();
  };
  if (used)
    UI.confirm(
      '删除「' + esc(p.name) + '」',
      '课表里有 ' + used + ' 处排在这一节，会一起删除。',
      '删除',
      go,
      true,
    );
  else go();
};
UI.act['per-add'] = function () {
  var ps = S.settings.periods,
    last = ps[ps.length - 1],
    st = last ? timeMin(last.end) + 10 : 8 * 60;
  function hm(m) {
    m = Math.min(m, 23 * 60 + 59);
    return pad2(Math.floor(m / 60)) + ':' + pad2(m % 60);
  }
  ps.push({
    id: uid('p'),
    name:
      '第' +
      (ps.filter(function (p) {
        return /^第\d+节$/.test(p.name);
      }).length +
        1) +
      '节',
    start: hm(st),
    end: hm(st + 45),
  });
  save();
  renderSetBody();
};
UI.act['per-preset'] = function (el) {
  var stg = el.getAttribute('data-s');
  UI.confirm(
    '套用' + stg + '作息',
    '会把节次和时间换成' + stg + '常见作息。课表里和新节次对不上的安排会被去掉。',
    '套用',
    function () {
      S.settings.periods = periodsPreset(stg);
      var ok = {};
      S.settings.periods.forEach(function (p) {
        ok[p.id] = 1;
      });
      Object.keys(S.tt).forEach(function (k) {
        if (!ok[k.split('|')[1]]) delete S.tt[k];
      });
      save();
      renderSetBody();
      UI.toast('已套用' + stg + '作息');
    },
  );
};
/* 点评 */
UI.chg['set-anim'] = function (el) {
  S.settings.anim = el.checked;
  save();
};
UI.inp['set-rs-d'] = function (el) {
  var v = parseInt(el.value, 10);
  if (!isNaN(v) && v !== 0) {
    S.settings.reasons[+el.getAttribute('data-i')].d = v;
    save();
  }
};
UI.act['set-rs-del'] = function (el) {
  S.settings.reasons.splice(+el.getAttribute('data-i'), 1);
  save();
  renderSetBody();
};
UI.act['set-rs-add'] = function () {
  var t = $('#newRs').value.trim(),
    d = parseInt($('#newRsD').value, 10) || 1;
  if (!t) {
    $('#newRs').focus();
    return;
  }
  S.settings.reasons.push({ t: t, d: d });
  save();
  renderSetBody();
};
/* AI */
UI.chg['ai-provider'] = function (el) {
  var p = presetOf(el.value),
    a = S.settings.ai;
  a.provider = p.id;
  if (p.id !== 'custom') {
    a.base = p.base;
    a.model = p.model;
    a.vmodel = p.vmodel || '';
  }
  save();
  renderSetBody();
};
UI.act['ai-key-eye'] = function () {
  var k = $('#aiKey');
  k.type = k.type === 'password' ? 'text' : 'password';
};
UI.act['ai-test'] = function () {
  var r = $('#aiTestRes');
  if (!AIC.ready()) {
    r.innerHTML = '<span class="dn">请先填写接口地址、模型名称和 API Key</span>';
    return;
  }
  r.textContent = '正在连接…';
  var t0 = Date.now();
  AIC.stream([{ role: 'user', content: '请只回复四个字：连接成功' }], function () {}, null, 20)
    .then(function (txt) {
      r.innerHTML =
        '<span class="up">' +
        ICON.check.replace('<svg', '<svg style="display:inline;vertical-align:-3px"') +
        ' 连接成功（' +
        ((Date.now() - t0) / 1000).toFixed(1) +
        ' 秒）</span> <span class="muted">模型回复：' +
        esc(String(txt).slice(0, 30)) +
        '</span>';
    })
    .catch(function (e) {
      r.innerHTML = '<span class="dn" style="white-space:pre-line">' + esc(e.message) + '</span>';
    });
};
/* 测试识图：画一张写着算式的小图，看模型能不能读出来 */
UI.act['ai-test-vision'] = function () {
  var r = $('#aiVisRes');
  if (!AIC.ready()) {
    r.innerHTML = '<span class="dn">请先填写接口地址、模型名称和 API Key</span>';
    return;
  }
  var cv = document.createElement('canvas');
  cv.width = 320;
  cv.height = 110;
  var x = cv.getContext('2d');
  x.fillStyle = '#fff';
  x.fillRect(0, 0, 320, 110);
  x.fillStyle = '#111';
  x.font = 'bold 46px sans-serif';
  x.fillText('27 + 15 = ?', 26, 72);
  r.textContent = '正在识图…';
  var t0 = Date.now();
  AIC.stream(
    AIC.visionMsgs('图片上写着一道算式，请只回复它的计算结果（一个数字），不要别的内容。', [
      cv.toDataURL('image/png'),
    ]),
    function () {},
    null,
    30,
    AIC.vmodel(),
  )
    .then(function (txt) {
      var ok = /42/.test(String(txt));
      r.innerHTML = ok
        ? '<span class="up">' +
          ICON.check.replace('<svg', '<svg style="display:inline;vertical-align:-3px"') +
          ' 能看图（' +
          ((Date.now() - t0) / 1000).toFixed(1) +
          ' 秒）</span>'
        : '<span class="dn">模型回复了「' +
          esc(String(txt).slice(0, 20)) +
          '」，好像没看懂图，换个带视觉能力的模型试试</span>';
    })
    .catch(function (e) {
      r.innerHTML = '<span class="dn" style="white-space:pre-line">' + esc(e.message) + '</span>';
    });
};
/* 数据 */
UI.act['backup'] = function () {
  const d = new Date();
  createBackup().then(({ data, skipped }) => {
    downloadFile(
      '教师班主任工作台备份-' +
        (S.settings.teacher.name || '') +
        '-' +
        todayStr() +
        '-' +
        pad2(d.getHours()) +
        pad2(d.getMinutes()) +
        '.json',
      JSON.stringify(data, null, 1),
      'application/json',
    );
    UI.toast(
      skipped
        ? '备份已下载。课件里有 ' + skipped + ' 段视频太大没有带上，请到「互动课件」里用「导出课件包」单独存'
        : '备份已下载，请妥善保存',
      skipped ? 5200 : 1700,
    );
    if (UI.page === 'settings') renderSetBody();
  });
};
UI.chg['restore'] = function (el) {
  var f = el.files[0];
  if (!f) return;
  var rd = new FileReader();
  rd.onload = function () {
    try {
      const { data: d, v11, classes: nc, students: n } = inspectBackup(rd.result);
      UI.confirm(
        '从备份恢复',
        (v11
          ? '这是班主任工作台 v1.1 的备份，会转换成新版：' +
            esc(d.settings.className || '这个班') +
            '设为班主任班，'
          : '备份里有 ' + nc + ' 个班、') +
          n +
          ' 名学生、' +
          (d.exams || []).length +
          ' 场考试。恢复会覆盖当前全部数据，确定吗？',
        '恢复',
        async function () {
          let persisted;
          try {
            persisted = await restoreBackup(d);
          } catch {
            UI.toast('备份恢复失败，请检查备份文件');
            return;
          }
          Cls.entered = {};
          UI.shell();
          UI.go('daily');
          UI.toast(persisted ? '已恢复，可以接着用了' : '仅在本次会话恢复，请保留原备份并检查存储空间');
        },
      );
    } catch (e) {
      UI.toast('这不是有效的工作台备份文件');
    }
  };
  rd.readAsText(f, 'utf-8');
  el.value = '';
};
UI.act['load-demo'] = function () {
  UI.confirm(
    '载入示例数据',
    '会用示例数据（3 个班，其中 3 班是班主任班；课表、进度、作业、全科成绩、考勤和值日表）覆盖当前数据，保留你的形象和 AI 设置。',
    '载入',
    function () {
      var keep = { teacher: S.settings.teacher, ai: S.settings.ai, mm: S.settings.mm, mmv: S.settings.mmv };
      replaceState(demoState());
      S.settings.teacher = keep.teacher;
      S.settings.ai = keep.ai;
      S.settings.mm = keep.mm;
      S.settings.mmv = keep.mmv;
      save(true);
      Cls.entered = {};
      UI.shell();
      UI.go('daily');
    },
    true,
  );
};
UI.act['wipe'] = function () {
  UI.confirm(
    '清空全部数据',
    '班级、学生、档案、课表、成绩、作业、考勤、值日、点评、题库、试卷、批改记录、知识库（包括工作手册）、AI 对话都会被删除，无法恢复。确定吗？',
    '清空',
    function () {
      var keep = { teacher: S.settings.teacher, ai: S.settings.ai, mm: S.settings.mm, mmv: S.settings.mmv };
      replaceState(defaultState());
      S.settings.teacher = keep.teacher;
      S.settings.ai = keep.ai;
      S.settings.mm = keep.mm;
      S.settings.mmv = keep.mmv;
      S.settings.onboarded = true;
      save(true);
      UI.shell();
      UI.go('settings', { sec: 'classes' });
      UI.toast('已清空，先添加任教班级');
    },
    true,
  );
};

/* ---------- AI 设置里和课件有关的部分：图像、语音合成、语音识别、视频 ----------
   默认都跟着上面那一个 API 走（mm.js 的 MM.eff）；「分别配置」里可以给某一类另配一家 */
function mmHintHTML() {
  var multi = MM_FAMS.map(function (f) {
    return f[1] + '（' + mmFamKinds(f[0]).join('、') + '）';
  }).join('、');
  return (
    '<div class="mm-hint d-flex flex-column"><div><i>1</i><span><b>只用基础功能</b>（出题、批改、写评语、写教案、出课件）：填好下面这一个 API 就行。</span></div>' +
    '<div><i>2</i><span><b>还想给课件配图、配音、做视频</b>：也只要这一个 API，选一家一个 Key 能调多种模型的服务商就行，工作台会自动用它。比如' +
    multi +
    '，或者能调这些模型的中转接口。</span></div>' +
    '<div><i>3</i><span><b>想给不同的功能配不同的 API</b>：点下面「课件的配图、配音、视频」右边的「分别配置」。</span></div></div>'
  );
}
function mmSummaryHTML() {
  return (
    '<div class="card set-sec mb-3"><div class="mm-h d-flex align-items-center mb-1"><div class="card-title">课件的配图、配音、视频</div><span class="grow"></span><button class="btn btn-light btn-sm" data-act="mm-tab" data-k="img">' +
    ICON.gear +
    '分别配置</button></div><div class="panel-sub">默认都用上面这一个 API。它支持不了的，课件照样能用：图片、视频自己上传，朗读和跟读用浏览器自带的。</div><div class="mm-sum d-flex flex-column">' +
    MM_KINDS.map(function (k) {
      var s = MM.state(k[0]);
      return (
        '<div><i class="' +
        (s.ok ? 'ok' : '') +
        '"></i><b>' +
        MM_USE[k[0]] +
        '<small>' +
        k[1] +
        '</small></b><span>' +
        esc(s.text) +
        (s.fb ? '<em>　' + s.fb + '</em>' : '') +
        '</span></div>'
      );
    }).join('') +
    '</div></div>'
  );
}
function mmTabsHTML() {
  return (
    '<div class="mm-tabs">' +
    MM_KINDS.map(function (k) {
      var s = MM.state(k[0]);
      return (
        '<button class="' +
        (SetP.mm === k[0] ? 'on' : '') +
        '" data-act="mm-tab" data-k="' +
        k[0] +
        '"><i class="' +
        (s.ok ? 'ok' : '') +
        '"></i><b>' +
        k[1] +
        '</b><span>' +
        esc(s.mode === 'main' ? (s.ok ? '共用 · ' + MM.eff(k[0]).model : '和「AI 设置」共用') : s.text) +
        '</span></button>'
      );
    }).join('') +
    '</div>'
  );
}
function mmAdvHTML(kind) {
  if (!S.settings.mm[kind]) kind = SetP.mm = 'img';
  return (
    '<div class="mm-back d-flex align-items-center"><button class="btn btn-light btn-sm" data-act="mm-tab" data-k="">' +
    ICON.back +
    'AI 设置</button><b>分别配置</b><span>哪一类想另配一家，就改哪一类；没改的还是和「AI 设置」共用</span></div>' +
    mmTabsHTML() +
    mmSetHTML(kind)
  );
}
UI.act['mm-tab'] = function (el) {
  SetP.mm = el.getAttribute('data-k');
  renderSetBody();
  var pg = $('#main .page');
  if (pg) pg.scrollTop = 0;
};
function mmInp(kind, key, val, ph, type) {
  return (
    '<input class="form-control' +
    (type === 'password' ? ' num' : '') +
    '" ' +
    (type ? 'type="' + type + '" ' : '') +
    'value="' +
    esc(val == null ? '' : val) +
    '" placeholder="' +
    esc(ph || '') +
    '" data-inp="set" data-path="mm.' +
    kind +
    '.' +
    key +
    '" autocomplete="off">'
  );
}
function mmSetHTML(kind) {
  var c = S.settings.mm[kind],
    K = MM_KINDS.filter(function (x) {
      return x[0] === kind;
    })[0],
    main = c.provider === 'main',
    pr = main ? {} : mmPreset(kind, c.provider),
    br = c.provider === 'browser',
    a = S.settings.ai;
  var e = MM.eff(kind),
    st = MM.state(kind),
    fp = main ? mmFollow(kind, e.fam) : null,
    api = esc(presetOf(a.provider).name.replace(/（.*）/, '')),
    same = !main && !c.key && c.base && mmHost(c.base) === mmHost(a.base) && a.key;
  var h =
    '<div class="card set-sec mb-3"><div class="card-title">' +
    K[1] +
    '</div><div class="panel-sub">' +
    K[2] +
    '。不配置也能用课件：' +
    (kind === 'img'
      ? '图片可以自己上传，古诗页没有图时会画一张水墨背景。'
      : kind === 'tts'
        ? '放映时浏览器会直接朗读。'
        : kind === 'asr'
          ? '跟读页会用浏览器自带的识别，或者改成「录下来自己听」。'
          : '视频可以自己上传。') +
    '</div>' +
    '<div class="field"><label>用哪一家</label><select class="form-select" data-chg="mm-provider" data-k="' +
    kind +
    '"><option value="main"' +
    (main ? ' selected' : '') +
    '>和「AI 设置」共用同一个 API（默认）</option>' +
    MM_PRESETS[kind]
      .map(function (p) {
        return (
          '<option value="' +
          p.id +
          '"' +
          (c.provider === p.id ? ' selected' : '') +
          '>' +
          p.name +
          '</option>'
        );
      })
      .join('') +
    '</select>' +
    (pr.site || pr.hint
      ? '<div class="hint">' +
        (pr.site ? '到 ' + esc(pr.site) + ' 注册并创建 API Key' + (pr.hint ? '；' : '') : '') +
        esc(pr.hint || '') +
        '</div>'
      : '') +
    '</div>';
  if (main) {
    h +=
      '<div class="mm-follow">' +
      (st.ok
        ? '现在用的是「AI 设置」里的 <b>' +
          api +
          '</b>，模型 <b>' +
          esc(e.model) +
          '</b>。' +
          (fp && fp.hint ? esc(fp.hint) + '。' : '')
        : st.text === '还没配置 API'
          ? '「AI 设置」里还没有配置 API，先回去填好那一个。'
          : st.relay
            ? '「AI 设置」里填的是自定义接口，工作台不知道它的' + K[1] + '叫什么：把模型名填在下面就能用。'
            : '「AI 设置」里的 <b>' +
              api +
              '</b> 不支持' +
              K[1] +
              '。可以在上面另选一家；如果你的接口其实能调，把模型名填在下面。') +
      '</div>' +
      '<div class="row2"><div class="field"><label>模型名称（选填）</label>' +
      mmInp(kind, 'model', c.model, fp ? '不填就用 ' + fp.model : '这家没有默认的，能调的话填在这里') +
      '<div class="hint">模型更新得快，以服务商控制台里的名字为准</div></div>' +
      (kind === 'tts'
        ? '<div class="field"><label>嗓音（多个用逗号隔开，选填）</label>' +
          mmInp(kind, 'voice', c.voice, fp && fp.voice ? '不填就用 ' + fp.voice : '') +
          '<div class="hint">对话里的第 1、2、3 个角色依次用这几个嗓音</div></div>'
        : '<div></div>') +
      '</div>';
  } else if (!br) {
    h +=
      '<div class="field"><label>API Key</label>' +
      mmInp(kind, 'key', c.key, same ? '不填：用「AI 设置」里的 Key（同一家服务商）' : 'sk-...', 'password') +
      '</div>' +
      '<div class="row2"><div class="field"><label>接口地址（Base URL）</label>' +
      mmInp(kind, 'base', c.base, 'https://.../v1') +
      '</div><div class="field"><label>模型名称</label>' +
      mmInp(kind, 'model', c.model, pr.model || '') +
      '<div class="hint">模型更新得快，以服务商控制台里的名字为准</div></div></div>';
    if (kind === 'tts')
      h +=
        '<div class="row2"><div class="field"><label>嗓音（多个用逗号隔开）</label>' +
        mmInp(kind, 'voice', c.voice, pr.voice || '') +
        '<div class="hint">对话里的第 1、2、3 个角色依次用这几个嗓音</div></div><div class="field"><label>读英语用的嗓音（选填）</label>' +
        mmInp(kind, 'voiceEn', c.voiceEn, pr.voiceEn || '不填就和上面一样') +
        '</div></div>';
  }
  if (kind === 'video' && !br)
    h +=
      '<div class="hint" style="margin:-4px 0 12px">视频按秒计费、生成要等几分钟，所以不做「一键全部生成」：在课件里哪一条需要，点那一条的「AI 生成」。</div>';
  var live = !br && (!main || st.ok || c.model);
  h +=
    '<div class="d-flex align-items-center flex-wrap" style="gap:10px">' +
    (!live
      ? kind === 'tts'
        ? '<button class="btn btn-primary" data-act="mm-test" data-k="tts-b">用浏览器读一句试试</button>'
        : ''
      : kind === 'img'
        ? '<button class="btn btn-primary" data-act="mm-test" data-k="img">画一张试试</button>'
        : kind === 'tts'
          ? '<button class="btn btn-primary" data-act="mm-test" data-k="tts">读一句试试</button>'
          : kind === 'asr'
            ? '<button class="btn btn-primary" data-act="mm-test" data-k="asr">录 4 秒试试</button>'
            : '<span class="muted wb-text-sm">视频不做连接测试（每次都要花钱）：填好以后，到课件里生成一段就知道通不通。</span>') +
    '<span id="mmTestRes" class="muted" style="font-size:13px"></span></div><div id="mmTestOut" style="margin-top:12px"></div>';
  h +=
    '</div><div class="card set-sec mb-3"><div class="card-title">各学科用得上哪些模型</div><div class="mm-need d-flex flex-column">' +
    SUBJ_ORDER.filter(function (s) {
      return s !== '通用';
    })
      .map(function (s) {
        var m = SUBJ[s].models;
        return (
          '<div><b style="color:' +
          SUBJ[s].color +
          '">' +
          s +
          '</b>' +
          [
            ['ai', '推理'],
            ['img', '图像'],
            ['tts', '语音合成'],
            ['asr', '语音识别'],
            ['video', '视频'],
          ]
            .map(function (x) {
              return '<span class="' + (m.indexOf(x[0]) >= 0 ? 'on' : '') + '">' + x[1] + '</span>';
            })
            .join('') +
          '</div>'
        );
      })
      .join('') +
    '</div><div class="hint mt-2">「推理」就是「AI 设置」里填的那个模型。数学、物理、化学、地理的互动页是预先做好的模板（函数图像、仿真实验、分子模型、光照图…），不用图像和视频模型；推理模型只负责往模板里填内容。</div></div>';
  return h;
}
UI.chg['mm-provider'] = function (el) {
  var k = el.getAttribute('data-k'),
    c = S.settings.mm[k],
    was = c.provider;
  if (el.value === 'main') {
    c.provider = 'main';
    c.base = '';
    c.model = '';
    if (k === 'tts') {
      c.voice = '';
      c.voiceEn = '';
    }
  } else {
    var p = mmPreset(k, el.value);
    c.provider = p.id;
    if (p.id !== 'custom' || was === 'main') {
      c.base = p.base || '';
      c.model = p.model || '';
      if (k === 'tts') {
        c.voice = p.voice || '';
        c.voiceEn = p.voiceEn || '';
      }
    }
  }
  save();
  renderSetBody();
};
UI.act['mm-test'] = function (el) {
  var k = el.getAttribute('data-k'),
    r = $('#mmTestRes'),
    out = $('#mmTestOut'),
    t0 = Date.now();
  function ok(msg) {
    r.innerHTML =
      '<span class="up">' +
      ICON.check.replace('<svg', '<svg style="display:inline;vertical-align:-3px"') +
      ' ' +
      msg +
      '（' +
      ((Date.now() - t0) / 1000).toFixed(1) +
      ' 秒）</span>';
  }
  function bad(e) {
    r.innerHTML =
      '<span class="dn" style="white-space:pre-line">' +
      esc((e && e.message) || e) +
      '</span>' +
      (e && e.link ? ' <a href="' + esc(e.link) + '" target="_blank" rel="noopener">打开生成的文件</a>' : '');
  }
  if (k === 'tts-b') {
    if (!window.speechSynthesis) {
      r.textContent = '这个浏览器不支持朗读';
      return;
    }
    try {
      speechSynthesis.cancel();
      var u = new SpeechSynthesisUtterance('同学们好，现在开始上课。');
      u.lang = 'zh-CN';
      speechSynthesis.speak(u);
      r.textContent = '正在朗读…听不到的话，换 Edge 浏览器试试';
    } catch (e) {
      r.textContent = '朗读没成功';
    }
    return;
  }
  if (!MM.ready(k)) {
    r.innerHTML =
      '<span class="dn">' +
      (S.settings.mm[k].provider === 'main'
        ? AIC.ready()
          ? '「AI 设置」里的 API 还用不了这一类：把模型名填上，或者另选一家'
          : '请先到「AI 设置」填好那一个 API'
        : '请先填写接口地址、模型名称和 API Key') +
      '</span>';
    return;
  }
  if (k === 'img') {
    r.textContent = '正在画，一般要 10–40 秒…';
    MM.img({ prompt: '一只红苹果放在木桌上，柔和的自然光，简洁的插画风格', size: '4:3' })
      .then(function (id) {
        ok('能出图');
        out.innerHTML =
          '<img src="' + ASSET.url(id) + '" alt="" style="max-width:320px;border-radius:12px;display:block">';
        setTimeout(function () {
          ASSET.del(id);
        }, 600000);
      })
      .catch(bad);
  } else if (k === 'tts') {
    r.textContent = '正在合成…';
    MM.tts({ text: '同学们好，现在开始上课。', lang: 'zh' })
      .then(function (id) {
        ok('能配音');
        out.innerHTML = '<audio src="' + ASSET.url(id) + '" controls autoplay></audio>';
        setTimeout(function () {
          ASSET.del(id);
        }, 600000);
      })
      .catch(bad);
  } else if (k === 'asr') {
    if (!(navigator.mediaDevices && window.MediaRecorder)) {
      r.textContent = '这个浏览器录不了音';
      return;
    }
    navigator.mediaDevices.getUserMedia({ audio: true }).then(
      function (s) {
        var ch = [],
          mr = new MediaRecorder(s);
        r.textContent = '正在录音，请说一句话（4 秒）…';
        mr.ondataavailable = function (e) {
          if (e.data.size) ch.push(e.data);
        };
        mr.onstop = function () {
          s.getTracks().forEach(function (t) {
            t.stop();
          });
          r.textContent = '正在识别…';
          t0 = Date.now();
          MM.asr(new Blob(ch, { type: mr.mimeType || 'audio/webm' }), 'zh')
            .then(function (t) {
              ok('能识别');
              out.innerHTML = '<div class="hint">听到的是：' + esc(t || '（没有听清）') + '</div>';
            })
            .catch(bad);
        };
        mr.start();
        setTimeout(function () {
          try {
            mr.stop();
          } catch (e) {}
        }, 4000);
      },
      function () {
        r.innerHTML = '<span class="dn">没有麦克风权限</span>';
      },
    );
  }
};

export { renderSetBody };
