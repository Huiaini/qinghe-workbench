import { termDefaults } from '../config/calendar.js';
import { groupColor, hash } from '../utils/groups.js';
import { clsOfStu, normLayout } from './classes.js';
import { deepClone, clamp, todayStr } from '../utils/common.js';
import { mmDefault } from '../config/multimedia.js';
import { subjectsPreset } from './homeroom.js';
import { looksV11, fromV11 } from './legacy.js';
import { qMigrate } from './questions.js';
import { kbMigrate } from './knowledge.js';
import { cwMigrate, prepMigrate, honorMigrate } from './materials.js';
/* ---------- 常量 ---------- */
var SLOT_KINDS = ['正课', '早读', '辅导', '晚自习', '课后服务', '教研', '值班', '其他'];
var CLASS_KINDS = ['正课', '早读', '辅导', '晚自习', '课后服务'];
var HW_KINDS = ['书面作业', '练习册', '试卷', '背诵 / 口头', '预习', '订正', '实践'];
var HW_ST = {
  ok: { t: '已交', s: '已交', tone: 'green' },
  good: { t: '优秀', s: '优秀', tone: 'blue' },
  redo: { t: '需订正', s: '订正', tone: 'amber' },
  miss: { t: '未交', s: '未交', tone: 'red' },
};
var HW_ORDER = [null, 'ok', 'good', 'redo', 'miss'];
var HW_SHELF = ['作业', '练习', '试卷', '订正', '错题', '预习'];
var STU_TAGS = ['课代表', '小组长', '尖子生', '学困生', '重点关注', '进步明显', '需要鼓励', '偏科'];
var EXAM_TYPES = ['月考', '期中', '期末', '周测', '单元测', '模拟考', '其他'];
var PART_PRESETS = [
  {
    t: '选择 / 填空 / 解答',
    parts: [
      ['选择题', 0.25],
      ['填空题', 0.15],
      ['解答题', 0.6],
    ],
  },
  {
    t: '积累 / 阅读 / 作文',
    parts: [
      ['积累运用', 0.2],
      ['阅读', 0.4],
      ['作文', 0.4],
    ],
  },
  {
    t: '听力 / 笔试 / 写作',
    parts: [
      ['听力', 0.2],
      ['笔试', 0.6],
      ['书面表达', 0.2],
    ],
  },
  {
    t: '选择 / 非选择',
    parts: [
      ['选择题', 0.4],
      ['非选择题', 0.6],
    ],
  },
];
var DEFAULT_REASONS = [
  { t: '积极发言', d: 1 },
  { t: '回答精彩', d: 1 },
  { t: '板演正确', d: 1 },
  { t: '笔记认真', d: 1 },
  { t: '小组合作好', d: 1 },
  { t: '进步明显', d: 2 },
  { t: '上课走神', d: -1 },
  { t: '没带学具', d: -1 },
  { t: '讲话影响课堂', d: -1 },
  { t: '作业未交', d: -1 },
];
var PERIOD_PRESETS = {
  小学: [
    ['早读', '07:50', '08:10'],
    ['第1节', '08:20', '09:00'],
    ['第2节', '09:10', '09:50'],
    ['第3节', '10:20', '11:00'],
    ['第4节', '11:10', '11:50'],
    ['第5节', '14:10', '14:50'],
    ['第6节', '15:00', '15:40'],
    ['课后服务', '16:00', '17:30'],
  ],
  初中: [
    ['早读', '07:20', '07:50'],
    ['第1节', '08:00', '08:45'],
    ['第2节', '08:55', '09:40'],
    ['第3节', '10:05', '10:50'],
    ['第4节', '11:00', '11:45'],
    ['第5节', '14:00', '14:45'],
    ['第6节', '14:55', '15:40'],
    ['第7节', '15:55', '16:40'],
    ['课后服务', '16:50', '18:00'],
  ],
  高中: [
    ['早读', '07:00', '07:40'],
    ['第1节', '07:50', '08:35'],
    ['第2节', '08:45', '09:30'],
    ['第3节', '09:55', '10:40'],
    ['第4节', '10:50', '11:35'],
    ['第5节', '14:00', '14:45'],
    ['第6节', '14:55', '15:40'],
    ['第7节', '15:55', '16:40'],
    ['第8节', '16:50', '17:35'],
    ['晚自习1', '19:00', '19:45'],
    ['晚自习2', '19:55', '20:40'],
  ],
};
function periodsPreset(stage) {
  return (PERIOD_PRESETS[stage] || PERIOD_PRESETS['初中']).map(function (p, i) {
    return { id: 'p' + i, name: p[0], start: p[1], end: p[2] };
  });
}
function defaultFull(stage, subject) {
  if (/语文|数学|英语/.test(subject || '')) return stage === '高中' ? 150 : stage === '初中' ? 120 : 100;
  return 100;
}
var CLASS_COLORS = ['#2f7ff0', '#e5483b', '#14b0a6', '#f2a71b', '#7a5af5', '#3ea35c', '#e2569a', '#8a6d3b'];
function clsColor(c) {
  return CLASS_COLORS[
    ((((c && c.color) || 0) % CLASS_COLORS.length) + CLASS_COLORS.length) % CLASS_COLORS.length
  ];
}
function stuColor(st) {
  return groupColor(hash(st.id) % 6);
} // 发饰的颜色：每人不一样
function uniColor(st) {
  return clsColor(st && st.id ? clsOfStu(st.id) : null);
} // 校服的拼色：跟着班级的颜色走

/* ---------- 默认设置 ---------- */
function defaultState() {
  return {
    v: 1,
    demo: false,
    settings: {
      school: '',
      stage: '初中',
      grade: '',
      term: '',
      ...termDefaults(),
      teacher: { name: '老师', gender: 'F', subject: '数学' },
      periods: periodsPreset('初中'),
      days: 5,
      thr: { pass: 60, good: 85, low: 40 },
      reasons: deepClone(DEFAULT_REASONS),
      anim: true,
      ai: {
        provider: 'deepseek',
        base: 'https://api.deepseek.com',
        key: '',
        model: 'deepseek-flash',
        vmodel: '',
        mask: true,
        temp: 0.7,
      },
      mm: mmDefault(),
      lockMins: 30, // 闲置多少分钟自动退出（0 = 不自动退出）
      lastBackup: 0,
      onboarded: false,
      maskSeq: 0,
      cur: '',
      hr: '',
      subjects: subjectsPreset('初中'),
      hrNote: '',
      boardLeft: '',
      view: 'student',
      kbCur: '',
    },
    classes: [],
    tt: {},
    changes: [],
    units: [],
    prog: {},
    hw: [],
    exams: [],
    points: [],
    todos: [],
    chats: [],
    attendance: {},
    records: [],
    ctt: {},
    duty: {},
    qb: [],
    papers: [],
    marks: [],
    kb: { nodes: [], cards: [], wcats: [], work: [] },
    prep: [],
    cw: [],
    honor: [],
  };
}
function migrate(s) {
  if (looksV11(s)) s = fromV11(s);
  var d = defaultState();
  s.settings = Object.assign({}, d.settings, s.settings || {});
  ['ai', 'teacher', 'countdown', 'thr'].forEach(function (k) {
    s.settings[k] = Object.assign({}, d.settings[k], s.settings[k] || {});
  });
  if (!Array.isArray(s.settings.periods) || !s.settings.periods.length)
    s.settings.periods = periodsPreset(s.settings.stage);
  s.settings.periods = s.settings.periods.filter(function (p) {
    return p && p.id;
  });
  if (!Array.isArray(s.settings.reasons)) s.settings.reasons = deepClone(DEFAULT_REASONS);
  s.settings.days = clamp(+s.settings.days || 5, 5, 7);
  if (s.settings.view !== 'teacher') s.settings.view = 'student';
  ['classes', 'changes', 'units', 'hw', 'exams', 'points', 'todos', 'chats'].forEach(function (k) {
    if (!Array.isArray(s[k])) s[k] = [];
  });
  ['tt', 'prog', 'attendance', 'ctt', 'duty'].forEach(function (k) {
    if (!s[k] || typeof s[k] !== 'object' || Array.isArray(s[k])) s[k] = {};
  });
  if (!Array.isArray(s.records)) s.records = [];
  s.records = s.records.filter(function (r) {
    return r && r.sid;
  });
  Object.keys(s.attendance).forEach(function (k) {
    if (!s.attendance[k] || typeof s.attendance[k] !== 'object') s.attendance[k] = {};
  });
  if (!Array.isArray(s.settings.subjects) || !s.settings.subjects.length)
    s.settings.subjects = subjectsPreset(s.settings.stage);
  s.settings.subjects = s.settings.subjects
    .filter(function (x) {
      return x && x.name;
    })
    .map(function (x) {
      return { name: x.name, full: +x.full > 0 ? +x.full : 100 };
    });
  if (typeof s.settings.hrNote !== 'string') s.settings.hrNote = '';
  s.classes = s.classes.filter(function (c) {
    return c && c.id && c.name;
  });
  s.classes.forEach(function (c, i) {
    if (!Array.isArray(c.students)) c.students = [];
    if (c.color === undefined) c.color = i;
    c.layout = normLayout(c.layout);
    if (!c.seats || typeof c.seats !== 'object' || Array.isArray(c.seats)) c.seats = {};
    c.students = c.students.filter(function (st) {
      return st && st.id && st.name;
    });
    c.students.forEach(function (st) {
      if (!Array.isArray(st.tags)) st.tags = [];
      if (!Array.isArray(st.comments)) st.comments = [];
      if (st.note === undefined) st.note = '';
    });
  });
  s.exams = s.exams
    .filter(function (e) {
      return e && e.id;
    })
    .map(function (e) {
      if (!Array.isArray(e.parts) || !e.parts.length)
        e.parts = [{ name: '成绩', full: +e.full > 0 ? +e.full : 100 }];
      e.parts = e.parts
        .filter(function (x) {
          return x && x.name;
        })
        .map(function (x) {
          return { name: x.name, full: +x.full > 0 ? +x.full : 100 };
        });
      if (!e.parts.length) e.parts = [{ name: '成绩', full: 100 }];
      if (!Array.isArray(e.cids)) e.cids = [];
      if (!e.scores || typeof e.scores !== 'object') e.scores = {};
      if (!e.name) e.name = '未命名考试';
      if (!e.date) e.date = todayStr();
      if (e.own === false) e.own = false;
      else delete e.own;
      if (!Array.isArray(e.subs)) e.subs = [];
      e.subs = e.subs
        .filter(function (x) {
          return x && x.name;
        })
        .map(function (x) {
          return { name: x.name, full: +x.full > 0 ? +x.full : 100 };
        });
      if (!e.ss || typeof e.ss !== 'object') e.ss = {};
      return e;
    });
  if (
    s.settings.hr &&
    !s.classes.some(function (c) {
      return c.id === s.settings.hr;
    })
  )
    s.settings.hr = '';
  s.hw = s.hw.filter(function (h) {
    return h && h.id && h.cid;
  });
  s.hw.forEach(function (h) {
    if (!h.st || typeof h.st !== 'object') h.st = {};
    if (!h.title) h.title = '作业';
    if (!h.date) h.date = todayStr();
  });
  s.points = s.points.filter(function (p) {
    return p && p.sid && typeof p.d === 'number';
  });
  s.changes = s.changes.filter(function (c) {
    return c && c.date && c.pid;
  });
  s.units = s.units.filter(function (u) {
    return u && u.id && u.name;
  });
  // 上次关闭页面时正在生成的回复：标记为中断，允许重试
  s.chats.forEach(function (c) {
    if (!Array.isArray(c.msgs)) c.msgs = [];
    c.msgs.forEach(function (m) {
      if (m.streaming) {
        m.streaming = false;
        if (!m.content) m.err = '上次生成被中断了（页面关闭或刷新），可以点「重试」。';
        else m.content += '\n\n（上次生成被中断，可以点「重新生成」）';
      }
      if (m.batch)
        m.batch.items.forEach(function (it) {
          if (it.st === 'run') it.st = 'wait';
        });
    });
  });
  qMigrate(s);
  kbMigrate(s);
  cwMigrate(s);
  prepMigrate(s);
  honorMigrate(s);
  return s;
}

export {
  migrate,
  defaultState,
  periodsPreset,
  CLASS_COLORS,
  stuColor,
  uniColor,
  HW_ST,
  HW_SHELF,
  clsColor,
  HW_ORDER,
  SLOT_KINDS,
  CLASS_KINDS,
  HW_KINDS,
  STU_TAGS,
  defaultFull,
  EXAM_TYPES,
  PART_PRESETS,
};
