import { sampleCalendar } from '../config/calendar.js';
import { rng } from '../utils/groups.js';
import { defaultState } from '../stores/schema.js';
import { pad2, uid, todayStr, clamp, parseDate } from '../utils/common.js';
import { normLayout, deskLayout, seatAssign, addDays } from '../stores/classes.js';
import { lessonsOn } from '../stores/teaching.js';
import { addDemoHomeroom } from './homeroom.js';
import { addDemoQuestions } from './questions.js';
import { addDemoKB } from './knowledge.js';
import { cwDemo } from './courseware.js';
/* ---------- 示例数据：初二数学，任教 3 个班 ---------- */
var DEMO_UNITS = [
  ['11.1 与三角形有关的线段', 3],
  ['11.2 与三角形有关的角', 2],
  ['11.3 多边形及其内角和', 2],
  ['第十一章 复习', 1],
  ['12.1 全等三角形', 1],
  ['12.2 三角形全等的判定', 5],
  ['12.3 角的平分线的性质', 2],
  ['第十二章 复习', 2],
  ['13.1 轴对称', 3],
  ['13.2 画轴对称图形', 2],
  ['13.3 等腰三角形', 4],
  ['13.4 最短路径问题', 1],
  ['第十三章 复习', 2],
  ['期中复习', 3],
  ['14.1 整式的乘法', 5],
  ['14.2 乘法公式', 3],
  ['14.3 因式分解', 4],
  ['第十四章 复习', 2],
  ['15.1 分式', 3],
  ['15.2 分式的运算', 5],
  ['15.3 分式方程', 4],
  ['第十五章 复习', 2],
  ['期末复习', 6],
];
function demoState() {
  var R = rng(20261101);
  function pick(a) {
    return a[Math.floor(R() * a.length)];
  }
  function gauss() {
    var u = 1 - R(),
      v = R();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  var s = defaultState();
  s.demo = true;
  var st = s.settings;
  st.school = '星河实验中学';
  st.stage = '初中';
  st.grade = '初二';
  const { day, ...calendar } = sampleCalendar();
  Object.assign(st, calendar, { term: '示例学期' });
  st.teacher = { name: '李老师', gender: 'F', subject: '数学' };
  st.onboarded = true;

  var SUR =
    '王李张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶'.split(
      '',
    );
  var BOY =
    '浩然 宇轩 子墨 博文 俊熙 泽宇 天佑 皓轩 睿泽 铭轩 嘉豪 思成 宇航 俊杰 明远 景行 晨阳 一帆 明哲 浩宇 子轩 梓睿 煜城 奕辰 嘉树 君浩 文博 思远 承泽 修远'.split(
      ' ',
    );
  var GIRL =
    '子涵 雨桐 可欣 一诺 梓萱 欣怡 语嫣 诗涵 雨萱 若曦 佳怡 雅琪 沐晴 安然 嘉懿 静怡 欣妍 雨彤 诗雨 若彤 晨曦 欣然 思琪 语桐 书瑶 清妍 梦琪 心悦'.split(
      ' ',
    );
  var used = {};
  function mkName(g) {
    for (var i = 0; i < 80; i++) {
      var n = pick(SUR) + pick(g === 'M' ? BOY : GIRL);
      if (!used[n]) {
        used[n] = 1;
        return n;
      }
    }
    return pick(SUR) + pick(BOY) + pick(['', '一', '二']);
  }
  var CL = [
    ['c3', '初二（3）班', '2503', 46, 0.02, '博学楼 203'],
    ['c4', '初二（4）班', '2504', 45, 0, '博学楼 204'],
    ['c7', '初二（7）班', '2507', 43, -0.035, '博学楼 301'],
  ];
  var info = {};
  s.classes = CL.map(function (d, ci) {
    var list = [];
    for (var i = 0; i < d[3]; i++) {
      var g = R() < 0.52 ? 'M' : 'F';
      var id = d[0] + 's' + (100 + i);
      list.push({ id: id, name: mkName(g), gender: g, no: '', tags: [], note: '', comments: [] });
      info[id] = { a: gauss(), t: gauss() * 0.022, off: d[4], chronic: false };
    }
    list.sort(function (x, y) {
      return x.name.localeCompare(y.name, 'zh');
    });
    list.forEach(function (x, i) {
      x.no = d[2] + pad2(i + 1);
    });
    var byA = list.slice().sort(function (x, y) {
      return info[y.id].a - info[x.id].a;
    });
    byA.slice(0, 2).forEach(function (x) {
      x.tags.push('尖子生');
    });
    byA[2 + Math.floor(R() * 4)].tags.push('课代表');
    byA.slice(-3).forEach(function (x) {
      x.tags.push('学困生');
    });
    byA.slice(-6, -3).forEach(function (x) {
      if (R() < 0.6) x.tags.push('需要鼓励');
    });
    for (var k = 0; k < 6; k++) {
      var gx = byA[4 + k * 6];
      if (gx && gx.tags.indexOf('课代表') < 0) gx.tags.push('小组长');
    }
    var ch = byA.slice(-12);
    info[ch[2].id].chronic = true;
    info[ch[7].id].chronic = true;
    var notes = [
      '计算准确率高，几何证明书写需要规范',
      '上课反应快，作业偶尔潦草',
      '基础薄弱，课后需要单独辅导',
      '思路清晰，可以带小组讨论',
    ];
    byA[0].note = notes[0];
    byA[byA.length - 1].note = notes[2];
    byA[5].note = notes[1];
    return {
      id: d[0],
      name: d[1],
      room: d[5],
      color: ci,
      students: list,
      seats: {},
      layout: normLayout(ci === 2 ? { per: 1 } : null),
    };
  });
  (function () {
    var c4 = s.classes[1];
    c4.layout = normLayout({ per: 2, side: { l: 1, r: 1 } });
    var lay = deskLayout(c4.layout, c4.students.length),
      sm = seatAssign(c4, lay);
    c4.seats = {};
    Object.keys(sm.of).forEach(function (sid) {
      c4.seats[sid] = sm.of[sid];
    });
    var low = c4.students
      .filter(function (x) {
        return x.tags.indexOf('学困生') < 0 && x.tags.indexOf('尖子生') < 0;
      })
      .slice(3, 5);
    low[0].note = '上课爱讲话，暂时调到讲台左边';
    low[1].note = '容易走神，暂时调到讲台右边';
    c4.seats[low[0].id] = 'L0';
    c4.seats[low[1].id] = 'R0';
  })();
  // 课表：每班每周 5 节正课 + 课后答疑 + 教研
  [
    [1, 'p1', 'c3'],
    [1, 'p3', 'c4'],
    [1, 'p6', 'c7'],
    [2, 'p2', 'c7'],
    [2, 'p4', 'c3'],
    [2, 'p5', 'c4'],
    [3, 'p1', 'c4'],
    [3, 'p3', 'c7'],
    [3, 'p7', 'c3'],
    [4, 'p2', 'c4'],
    [4, 'p4', 'c7'],
    [4, 'p5', 'c3'],
    [5, 'p1', 'c7'],
    [5, 'p3', 'c3'],
    [5, 'p4', 'c4'],
  ].forEach(function (x) {
    var c = s.classes.filter(function (k) {
      return k.id === x[2];
    })[0];
    s.tt[x[0] + '|' + x[1]] = { cid: x[2], kind: '正课', room: c.room, note: '' };
  });
  s.tt['3|p8'] = { cid: 'c7', kind: '课后服务', room: '博学楼 301', note: '数学答疑' };
  s.tt['4|p6'] = { cid: '', kind: '教研', room: '3 楼会议室', note: '数学组教研' };
  [day(31), day(32), day(35), day(36), day(37)].forEach(function (dt) {
    s.changes.push({ id: uid('chg'), date: dt, pid: '*', act: 'cancel', note: '示例假期' });
  });
  [day(52), day(53)].forEach(function (dt) {
    s.changes.push({ id: uid('chg'), date: dt, pid: '*', act: 'cancel', note: '期中考试' });
  });
  s.changes.push({ id: uid('chg'), date: day(44), pid: 'p7', act: 'cancel', note: '和英语老师调课' });
  s.changes.push({
    id: uid('chg'),
    date: day(45),
    pid: 'p7',
    act: 'set',
    cid: 'c3',
    kind: '正课',
    room: '博学楼 203',
    note: '由前一天第 7 节调来',
  });
  s.changes.push({ id: uid('chg'), date: day(66), pid: '*', act: 'cancel', note: '校运动会' });
  s.changes.push({
    id: uid('chg'),
    date: day(67),
    pid: 'p6',
    act: 'set',
    cid: 'c3',
    kind: '正课',
    room: '博学楼 203',
    note: '补运动会那节',
  });

  // 教学进度：按每个班实际上过的课推出来
  s.units = DEMO_UNITS.map(function (u, i) {
    return { id: 'u' + (i + 1), name: u[0], hours: u[1] };
  });
  var cumEnd = [],
    cum0 = 0;
  s.units.forEach(function (u) {
    cum0 += u.hours;
    cumEnd.push(cum0);
  });
  var today = todayStr(),
    lessonDates = {};
  var gain = { c3: {}, c4: { 6: 2, 14: 2, 22: 2, 30: 2 }, c7: { 9: 0, 19: 0, 29: 0 } };
  s.classes.forEach(function (c) {
    lessonDates[c.id] = [];
  });
  for (var dd = st.termStart; dd < today; dd = addDays(dd, 1)) {
    lessonsOn(dd, s).forEach(function (e) {
      if (e.slot && e.slot.kind === '正课' && lessonDates[e.slot.cid]) lessonDates[e.slot.cid].push(dd);
    });
  }
  s.classes.forEach(function (c) {
    var p = {},
      cum = 0,
      ui = 0,
      g = gain[c.id];
    lessonDates[c.id].forEach(function (ds, li) {
      cum += g[li] !== undefined ? g[li] : 1;
      while (ui < s.units.length && cum >= cumEnd[ui]) {
        p[s.units[ui].id] = ds;
        ui++;
      }
    });
    s.prog[c.id] = p;
  });
  function unitAt(cid, ds) {
    var p = s.prog[cid];
    for (var i = 0; i < s.units.length; i++) {
      var d = p[s.units[i].id];
      if (!d || d >= ds) return s.units[i];
    }
    return s.units[s.units.length - 1];
  }

  // 考试：4 次，最近一次按大题录入
  var EXD = [
    ['初一期中', day(-129), '期中'],
    ['初一期末', day(-62), '期末'],
    ['第一次月考', day(25), '月考'],
    ['期中考试', day(53), '期中'],
  ];
  s.exams = EXD.map(function (ed, ei) {
    var parts =
      ei === 3
        ? [
            { name: '选择题', full: 30 },
            { name: '填空题', full: 18 },
            { name: '解答题', full: 72 },
          ]
        : [{ name: '成绩', full: 120 }];
    var scores = {};
    s.classes.forEach(function (c) {
      c.students.forEach(function (x) {
        var f = info[x.id],
          p = clamp(0.73 + 0.11 * f.a + f.off + f.t * (ei - 1.5) + 0.035 * gauss(), 0.25, 0.985),
          row = {};
        if (parts.length === 1) row['成绩'] = Math.round(p * 120);
        else {
          row['选择题'] = Math.round(clamp(p + 0.09 + 0.06 * gauss(), 0.2, 1) * 10) * 3;
          row['填空题'] =
            Math.round(clamp(p + 0.01 + (c.id === 'c7' ? -0.06 : 0) + 0.08 * gauss(), 0, 1) * 6) * 3;
          row['解答题'] = Math.round(clamp(p - 0.05 + 0.045 * gauss(), 0.1, 1) * 72);
        }
        scores[x.id] = row;
      });
    });
    return {
      id: 'ex' + (ei + 1),
      name: ed[0],
      date: ed[1],
      type: ed[2],
      cids: ['c3', 'c4', 'c7'],
      parts: parts,
      scores: scores,
    };
  });
  var absent = s.classes[2].students[9];
  s.exams[3].scores[absent.id] = { 选择题: null, 填空题: null, 解答题: null };

  // 作业：最近 4 周每次课后都布置
  var since = addDays(today, -26);
  s.classes.forEach(function (c) {
    var ds = lessonDates[c.id].filter(function (x) {
      return x >= since;
    });
    ds.forEach(function (d, k) {
      var u = unitAt(c.id, d),
        code = u.name.split(' ')[0],
        isRev = /复习/.test(u.name);
      var opts = isRev
        ? [
            ['复习小卷（' + u.name.replace(/^第|复习$/g, '') + '）', '试卷'],
            ['错题整理', '订正'],
          ]
        : [
            ['课时作业 ' + code, '书面作业'],
            ['练习册 ' + code + ' 第 ' + (1 + (k % 3)) + ' 课时', '练习册'],
            ['课本习题 ' + code, '书面作业'],
            ['预习 ' + code, '预习'],
          ];
      if (d === day(56)) opts = [['期中试卷订正', '订正']];
      var o = opts[k % opts.length];
      var due = ds[k + 1];
      if (!due) {
        for (var nd = 1; nd < 10 && !due; nd++) {
          var cand = addDays(d, nd);
          if (
            lessonsOn(cand, s).some(function (e) {
              return e.slot && e.slot.cid === c.id && e.slot.kind === '正课';
            })
          )
            due = cand;
        }
      }
      due = due || addDays(d, 1);
      var h = {
        id: uid('hw'),
        cid: c.id,
        title: o[0],
        kind: o[1],
        date: d,
        due: due,
        note: o[1] === '订正' ? '用红笔订正，写清错因' : '',
        st: {},
      };
      var last = k === ds.length - 1;
      c.students.forEach(function (x, si) {
        if (last && c.id === 'c3') return;
        if (last && c.id === 'c4' && si > 21) return;
        var f = info[x.id],
          miss = 0.025 + (f.a < -1 ? 0.07 : 0) + (f.chronic ? 0.28 : 0),
          r = R();
        h.st[x.id] =
          r < miss
            ? 'miss'
            : r < miss + 0.07 + (f.a < -0.8 ? 0.06 : 0)
              ? 'redo'
              : r > 0.86 - (f.a > 1 ? 0.15 : 0)
                ? 'good'
                : 'ok';
      });
      s.hw.push(h);
    });
  });
  // 课堂点评
  var plusR = s.settings.reasons.filter(function (q) {
      return q.d > 0;
    }),
    minusR = s.settings.reasons.filter(function (q) {
      return q.d < 0;
    });
  s.classes.forEach(function (c) {
    var ds = lessonDates[c.id].filter(function (x) {
      return x >= addDays(today, -21);
    });
    for (var pi = 0; pi < 46; pi++) {
      var who = pick(c.students),
        rs = R() < 0.8 ? pick(plusR) : pick(minusR),
        d = parseDate(pick(ds) || addDays(today, -1));
      s.points.push({
        id: uid('p'),
        cid: c.id,
        sid: who.id,
        d: rs.d,
        r: rs.t,
        t: d.getTime() + (8 + Math.floor(R() * 9)) * 3600000 + Math.floor(R() * 50) * 60000,
      });
    }
  });
  s.points.sort(function (a, b) {
    return b.t - a.t;
  });
  s.todos = [
    { id: 't1', text: '周三教研：准备期中数学质量分析发言', done: false },
    { id: 't2', text: '7 班进度慢了，周五课后服务加一节习题课', done: false },
    { id: 't3', text: '出第十四章单元小测', done: false },
    { id: 't4', text: '收齐 4 班期中试卷订正', done: true },
  ];
  addDemoHomeroom(s);
  addDemoQuestions(s);
  addDemoKB(s);
  st.cur = 'c3';
  cwDemo(s);
  return s;
}

export { demoState };
