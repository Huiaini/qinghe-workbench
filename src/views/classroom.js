import { addTask, checkTask } from '../stores/daily.js';
import { records as collections } from '../stores/collections.js';
import { createWorkspace, splitNames } from '../stores/onboarding.js';
import {
  isHr,
  hrExams,
  hrLatest,
  isHrFull,
  hrRank,
  hrPrev,
  attOf,
  ATT,
  dutyOn,
  dutyHas,
  hrCls,
  isHrStu,
  hrSubs,
  ownName,
} from '../stores/homeroom.js';
import {
  deskLayout,
  seatAssign,
  stuById,
  countdownDays,
  deskTag,
  pointsOf,
  curCls,
  dayLabel,
  clsById,
  clsOfStu,
  stuNmH,
  studentsOf,
  normLayout,
  DESK_PER,
  weekNo,
} from '../stores/classes.js';
import { S, save, replaceState } from '../stores/session.js';
import {
  latestExam,
  prevExam,
  rankInfo,
  currentLesson,
  timeMin,
  nowMin,
  progOf,
  hwOf,
  hwById,
  examsSorted,
  examById,
  stuAbsent,
  nextLesson,
  weeklyCount,
  hwStatsStu,
  exFull,
  activeOn,
  lessonState,
  hwCount,
  slotTitle,
  lessonsOn,
  nextSchoolDay,
  paceOf,
  exStats,
  clsRankIn,
} from '../stores/teaching.js';
import {
  hrScreen,
  hrBoardData,
  hrBtnHTML,
  hrStuCardHTML,
  attCycle,
  attDockHTML,
  hrRailAtt,
  hrRailDuty,
  hrRailBirth,
  hrRailExam,
} from './homeroom.js';
import {
  pad2,
  parseDate,
  WEEK,
  fmtMD,
  $,
  clamp,
  todayStr,
  $$,
  esc,
  fmtNum,
  uid,
  fmtTime,
  deepClone,
  fmtShort,
  pct,
} from '../utils/common.js';
import { ART } from '../components/art.js';
import { stuColor, HW_ST, HW_SHELF, clsColor, HW_ORDER } from '../stores/schema.js';
import { CH } from '../components/charts.js';
import { ICON, UI, stuAva, downloadFile, toCSV, copyText } from '../components/shell.js';
import { openStudentForm, openStudent } from './students.js';
/* =========================================================
   课堂页 · 多班切换、上课状态、四种模式、随机点名、课堂计时、右侧栏
   ========================================================= */
var Cls = {
  mode: 'daily',
  view: { s: 1, x: 0, y: 0, fit: true },
  L: null,
  lay: null,
  seatOf: {},
  hw: null,
  exam: null,
  idle: null,
  clock: null,
  down: null,
  picking: false,
  recentPicks: [],
  entered: {},
  cardT: null,
  hideT: null,
  timer: null,
  scrKind: '',
};
var MODES = [
  { id: 'daily', t: '上课' },
  { id: 'points', t: '课堂点评' },
  { id: 'hw', t: '作业检查' },
  { id: 'grade', t: '成绩' },
  { id: 'seat', t: '调座位' },
];
function modesFor(c) {
  return c && isHr(c.id) ? [MODES[0], { id: 'att', t: '考勤' }].concat(MODES.slice(1)) : MODES;
}
var REDUCED = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function clsLayout(c) {
  return deskLayout(c && c.layout, c ? c.students.length : 0);
}
/* 教室视角：student = 学生视角（讲台在上方，默认）；teacher = 老师视角（讲台在下方，学生面朝老师，上方是后黑板） */
function viewFlip() {
  return S.settings.view === 'teacher';
}
function seatMapOf(c, lay) {
  return seatAssign(c, lay);
}
function weekStars(c) {
  if (!c) return [];
  var n = new Date(),
    wd = (n.getDay() + 6) % 7,
    since = new Date(n.getFullYear(), n.getMonth(), n.getDate() - wd).getTime();
  var m = {};
  S.points.forEach(function (p) {
    if (p.t >= since && p.cid === c.id) m[p.sid] = (m[p.sid] || 0) + p.d;
  });
  var list = Object.keys(m).filter(function (k) {
    return m[k] > 0 && stuById(k);
  });
  if (!list.length) {
    // 本周还没有点评，就看近 14 天
    since = Date.now() - 14 * 86400000;
    m = {};
    S.points.forEach(function (p) {
      if (p.t >= since && p.cid === c.id) m[p.sid] = (m[p.sid] || 0) + p.d;
    });
    list = Object.keys(m).filter(function (k) {
      return m[k] > 0 && stuById(k);
    });
  }
  return list
    .sort(function (a, b) {
      return m[b] - m[a];
    })
    .slice(0, 3)
    .map(function (k) {
      return { name: stuById(k).name, pts: '+' + m[k] };
    });
}
function riseStars(c) {
  if (!c) return [];
  var ex = latestExam(c.id);
  if (!ex) return [];
  var pe = prevExam(ex, c.id);
  if (!pe) return [];
  var a = rankInfo(ex),
    b = rankInfo(pe),
    out = [];
  c.students.forEach(function (s) {
    var x = a.m[s.id],
      y = b.m[s.id];
    if (x && y && y.crank - x.crank > 0) out.push({ s: s, d: y.crank - x.crank });
  });
  return out
    .sort(function (p, q) {
      return q.d - p.d;
    })
    .slice(0, 3)
    .map(function (x) {
      return { name: x.s.name, date: '↑' + x.d + ' 名' };
    });
}
function screenData(c) {
  if (c && isHr(c.id)) return hrScreen(c);
  var st = S.settings,
    d = new Date(),
    subj = st.teacher.subject || '';
  if (Cls.timer) {
    var left = Math.max(0, Math.ceil((Cls.timer.end - Date.now()) / 1000));
    return {
      kind: 'timer',
      screenTop: '课堂计时' + (Cls.timer.label ? ' · ' + Cls.timer.label : ''),
      countText: '',
      days: pad2(Math.floor(left / 60)) + ':' + pad2(left % 60),
      unit: ' ',
      screenBottom: '时间到会有提示音',
    };
  }
  var cl = c ? currentLesson(c.id) : null;
  if (cl) {
    var mins = Math.max(1, Math.ceil(timeMin(cl.p.end) - nowMin()));
    return {
      kind: 'lesson',
      screenTop: c.name + ' · ' + cl.p.name + ' ' + subj,
      countText: '距下课',
      days: mins,
      unit: '分钟',
      screenBottom: cl.p.start + ' – ' + cl.p.end,
    };
  }
  var cd = countdownDays(),
    cdd = parseDate(st.countdown.date);
  return {
    kind: 'day',
    screenTop:
      (c ? c.name + ' · ' : '') + (d.getMonth() + 1) + '月' + d.getDate() + '日 星期' + WEEK[d.getDay()],
    countLabel: st.countdown.label || '考试',
    days: cd,
    unit: '天',
    screenBottom:
      cd === null
        ? st.school || ''
        : cdd.getFullYear() + '年' + (cdd.getMonth() + 1) + '月' + cdd.getDate() + '日',
  };
}
function boardData(c) {
  if (c && isHr(c.id)) return hrBoardData(c);
  var pr = c ? progOf(c.id) : null,
    left = [],
    right = [];
  if (pr && pr.n) {
    if (pr.last) left.push('上节：' + pr.last.name);
    if (pr.cur) left.push('本节：' + pr.cur.name);
    else left.push('本学期课题已全部完成');
    if (pr.next) left.push('下节：' + pr.next.name);
    left.push('进度 ' + pr.done + ' / ' + pr.n + ' 个课题');
  } else left = ['还没有设置教学进度', '可以到「教学进度」添加课题'];
  var h = c ? hwOf(c.id)[0] : null;
  if (h) {
    right.push(h.title);
    if (h.due) right.push(fmtMD(h.due) + ' 前上交');
    if (h.note) right.push(h.note);
  } else right = ['今天还没布置作业'];
  var o = screenData(c);
  o.leftTitle = '教学进度';
  o.leftLines = left;
  o.rightTitle = '课后作业';
  o.rightLines = right;
  o.lTitle = '课堂之星';
  o.stars = weekStars(c);
  o.rTitle = '进步之星';
  o.rColor = '#1d9a57';
  o.bdays = riseStars(c);
  return o;
}
function curHw(c) {
  if (!c) return null;
  var h = hwById(Cls.hw);
  if (h && h.cid === c.id) return h;
  h = hwOf(c.id)[0] || null;
  Cls.hw = h ? h.id : null;
  return h;
}
function gradeExams(c) {
  return c && isHr(c.id) ? hrExams() : examsSorted(c ? c.id : undefined);
}
function curGradeExam(c) {
  var ex = examById(Cls.exam);
  if (!ex || !c || ex.cids.indexOf(c.id) < 0 || (!isHr(c.id) && ex.own === false)) {
    ex = c ? (isHr(c.id) ? hrLatest() || latestExam(c.id) : latestExam(c.id)) : null;
    Cls.exam = ex ? ex.id : null;
  }
  return ex;
}
/* 成绩模式的名次：班主任班有多个科目时按全科总分，否则按我教的科目 */
function gradeRank(c, ex) {
  if (c && isHr(c.id) && ex && isHrFull(ex)) {
    var r = hrRank(ex),
      pe = hrPrev(ex);
    return { m: r.m, n: r.n, key: 'rank', prev: pe ? hrRank(pe) : null, full: true };
  }
  var ri = rankInfo(ex),
    p = prevExam(ex, c.id);
  return { m: ri.m, n: ri.cn[c.id] || 0, key: 'crank', prev: p ? rankInfo(p) : null, full: false };
}
function sceneExtra() {
  // 按舞台宽高比加宽教室两侧，让教室铺满横向空间
  var st = $('#stage');
  if (!st || !Cls.lay) return 0;
  var base = ART.layout(Cls.lay.rows, Cls.lay.groups, 0, Cls.lay.per, Cls.lay.side, viewFlip());
  var W = st.clientWidth,
    H = st.clientHeight;
  if (!W || !H) return 0;
  var s = clamp(Math.max((H - 48 - 62) / base.H, 0.68), 0.3, 1.2);
  var want = (W - 32) / s - base.W;
  return Math.round(clamp(want, 0, 1000) / 20) * 20;
}
function buildViews(c) {
  var v = {},
    mode = Cls.mode,
    ri = null,
    pri = null,
    h = null,
    cn = 0,
    rk = 'crank',
    hr = isHr(c && c.id);
  if (!c) return v;
  if (mode === 'grade') {
    var ex = curGradeExam(c);
    if (ex) {
      var gr = gradeRank(c, ex);
      ri = gr;
      cn = gr.n;
      rk = gr.key;
      pri = gr.prev;
    }
  }
  var day = hr ? attOf(mode === 'att' ? Cls.attDate : todayStr()) : {};
  if (mode === 'hw') h = curHw(c);
  c.students.forEach(function (st) {
    var o = { color: stuColor(st), tag: deskTag(st, c) },
      cls = [];
    var at = day[st.id];
    if (at) {
      o.chip = ATT[at].t;
      o.chipTone = ATT[at].tone;
      if (at !== 'late') cls.push('ghost');
    }
    if (mode === 'points') {
      var p = pointsOf(st.id);
      o.badge = (p > 0 ? '+' : '') + p;
      o.badgeTone = p >= 6 ? '' : 'light';
      if (PB.on && PB.picked[st.id]) {
        cls.push('picked');
        if (!o.chip) {
          o.chip = '✓';
          o.chipTone = 'blue';
        }
      }
    }
    if (mode === 'hw' && h) {
      var x = h.st[st.id];
      if (x) {
        o.chip = HW_ST[x].s;
        o.chipTone = HW_ST[x].tone;
      }
    }
    if (mode === 'grade' && ri) {
      var r = ri.m[st.id];
      if (r) {
        var q = cn > 1 ? (r[rk] - 1) / (cn - 1) : 0;
        o.tint = CH.SEQ[Math.min(4, Math.floor((1 - q) * 5))];
        var ch = pri && pri.m[st.id] ? pri.m[st.id][rk] - r[rk] : null;
        o.badge = '#' + r[rk] + (ch !== null && Math.abs(ch) >= 5 ? (ch > 0 ? ' ↑' + ch : ' ↓' + -ch) : '');
        o.badgeTone =
          ch !== null && ch >= 5 ? 'up' : ch !== null && ch <= -5 ? 'down' : r[rk] <= 10 ? '' : 'light';
      } else {
        cls.push('dim');
        o.badge = stuAbsent(curGradeExam(c), st.id) ? '缺考' : '无成绩';
        o.badgeTone = 'light';
      }
    }
    if (mode === 'seat' && Cls.sel && Cls.seatOf[st.id] === Cls.sel) cls.push('picked');
    o.cls = cls.join(' ');
    v[st.id] = o;
  });
  return v;
}

function drawScene() {
  var inner = $('#stageInner');
  if (!inner) return;
  var c = curCls(),
    t = S.settings.teacher;
  Cls.lay = clsLayout(c);
  var sm = seatMapOf(c, Cls.lay);
  Cls.seatOf = sm.of;
  Cls.extra = sceneExtra();
  var bd = boardData(c);
  Cls.scrKind = bd.kind;
  var res = ART.scene({
    rows: Cls.lay.rows,
    pairs: Cls.lay.groups,
    per: Cls.lay.per,
    side: Cls.lay.side,
    extra: Cls.extra,
    subjects: HW_SHELF,
    seats: sm.m,
    views: buildViews(c),
    uni: clsColor(c),
    flip: viewFlip(),
    teacher: {
      gender: t.gender,
      label: t.name + ' · ' + (c && isHr(c.id) ? '班主任' : t.subject || '任课老师'),
    },
    board: bd,
    seatNos: Cls.mode === 'seat',
    emptyCls: Cls.mode === 'seat' ? 'show-add' : '',
    duty:
      c && isHr(c.id)
        ? {
            names: dutyOn(c.id, todayStr()).map(function (s) {
              return s.name;
            }),
            set: dutyHas(c.id),
            day: '周' + WEEK[new Date().getDay()],
          }
        : null,
  });
  Cls.L = res.L;
  inner.innerHTML = res.svg;
  var stg = $('#stage');
  if (stg) stg.classList.toggle('seat-mode', Cls.mode === 'seat');
  inner.style.width = res.L.W + 'px';
  inner.style.height = res.L.H + 'px';
  var key = c ? c.id : '_';
  if (!Cls.entered[key] && !REDUCED) {
    Cls.entered[key] = true;
    var svg = inner.firstChild;
    svg.classList.add('enter');
    $$('.seat .stu-in', svg).forEach(function (g, i) {
      g.style.animationDelay = Math.floor(i / 8) * 70 + (i % 8) * 18 + 'ms';
    });
    setTimeout(function () {
      svg.classList.remove('enter');
    }, 1400);
  }
  if (Cls.view.fit) fitView();
  else applyView();
  tickClock();
  var ec = $('#emptyClass');
  if (ec) {
    ec.classList.toggle('hide', !!(c && c.students.length));
    var et = $('#emptyTxt');
    if (et)
      et.innerHTML = !c
        ? '<div class="fw-bold" style="font-size:15px">还没有班级</div><div class="muted" style="font-size:13px;margin:2px 0 10px">先添加你任教的班级，再导入每个班的学生名单</div><div class="d-flex gap-2"><button class="btn btn-sm btn-primary" data-act="cls-new">' +
          ICON.plus +
          '新建班级</button></div>'
        : '<div class="fw-bold" style="font-size:15px">' +
          esc(c.name) +
          ' 还没有学生</div><div class="muted" style="font-size:13px;margin:2px 0 10px">点任意一个座位添加学生，或者从 Excel 一次导入整班名单</div><div class="d-flex gap-2"><button class="btn btn-sm btn-primary" data-act="stu-add">' +
          ICON.userplus +
          '添加学生</button><button class="btn btn-sm btn-light" data-act="stu-import">' +
          ICON.up +
          '批量导入</button><button class="btn btn-sm btn-light" data-act="cls-edit" data-cid="' +
          c.id +
          '">' +
          ICON.gear +
          '桌椅排列</button></div>';
  }
}
function relayout() {
  if (!$('#stage')) return;
  if (sceneExtra() !== Cls.extra) {
    Cls.view.fit = true;
    drawScene();
  } else if (Cls.view.fit) fitView();
}
function fitView() {
  var st = $('#stage');
  if (!st || !Cls.L) return;
  var W = st.clientWidth,
    H = st.clientHeight,
    top = 48,
    bottom = 62;
  // 老师视角：老师站在最下面，教室要停在底部工具栏上方，不然老师会被挡住
  if (Cls.L.flip) {
    var dk = $('#dock');
    bottom = Math.max(bottom, (dk ? dk.offsetHeight : 0) + 30);
  }
  var wFit = (W - 32) / Cls.L.W,
    hFit = (H - top - bottom) / Cls.L.H;
  var s = Math.min(wFit, Math.max(hFit, 0.68));
  s = clamp(s, 0.3, 1.2);
  var room = H - top - bottom - Cls.L.H * s;
  // 老师视角放不下时，优先露出最下面的讲台和老师（往上拖可以看后黑板）
  Cls.view = {
    s: s,
    x: (W - Cls.L.W * s) / 2,
    y: room >= 0 ? top + room / 2 : Cls.L.flip ? top + room : top,
    fit: true,
  };
  applyView();
}
function applyView() {
  var inner = $('#stageInner'),
    st = $('#stage');
  if (!inner) return;
  if (st && Cls.L) {
    var v = Cls.view,
      sw = Cls.L.W * v.s,
      sh = Cls.L.H * v.s,
      W = st.clientWidth,
      H = st.clientHeight,
      m = 140;
    v.x = clamp(v.x, Math.min(m - sw, (W - sw) / 2), Math.max(W - m, (W - sw) / 2));
    v.y = clamp(v.y, Math.min(H - 90 - sh, 52), Math.max(H - m, 52));
  }
  inner.style.transform =
    'translate(' + Math.round(Cls.view.x) + 'px,' + Math.round(Cls.view.y) + 'px) scale(' + Cls.view.s + ')';
}
function zoomAt(f, cx, cy) {
  var v = Cls.view,
    ns = clamp(v.s * f, 0.3, 2.4);
  v.x = cx - (cx - v.x) * (ns / v.s);
  v.y = cy - (cy - v.y) * (ns / v.s);
  v.s = ns;
  v.fit = false;
  applyView();
}
function tickClock() {
  var g = $('.scene-svg .clock');
  if (!g) return;
  var cx = g.getAttribute('data-cx'),
    cy = g.getAttribute('data-cy'),
    d = new Date();
  var m = d.getMinutes() * 6,
    h = (d.getHours() % 12) * 30 + d.getMinutes() / 2;
  g.querySelector('.clock-h').setAttribute('transform', 'rotate(' + h + ' ' + cx + ' ' + cy + ')');
  g.querySelector('.clock-m').setAttribute('transform', 'rotate(' + m + ' ' + cx + ' ' + cy + ')');
}
/* 每秒：时钟、智慧屏上的计时 / 距下课分钟数、顶部上课状态 */
function tickScreen() {
  if (UI.page !== 'class') return;
  if (Cls.timer && Date.now() >= Cls.timer.end) {
    Cls.timer = null;
    beep();
    UI.toast('时间到！');
    var tb = $('#timerBtn');
    if (tb) tb.classList.remove('timer-on');
  }
  var c = curCls(),
    o = screenData(c);
  if (o.kind !== Cls.scrKind) {
    drawScene();
    renderClsBar();
    return;
  }
  var n = $('.scene-svg .scr-num');
  if (n && String(n.textContent) !== String(o.days)) {
    n.textContent = o.days;
    if (o.kind === 'lesson') renderClsBar();
  }
  if (new Date().getSeconds() === 0) tickClock();
}
function beep() {
  try {
    var A = window.AudioContext || window.webkitAudioContext;
    if (!A) return;
    var ctx = new A(),
      t0 = ctx.currentTime;
    [0, 0.28, 0.56].forEach(function (dt) {
      var o = ctx.createOscillator(),
        g = ctx.createGain();
      o.frequency.value = 880;
      o.connect(g);
      g.connect(ctx.destination);
      g.gain.setValueAtTime(0.0001, t0 + dt);
      g.gain.exponentialRampToValueAtTime(0.25, t0 + dt + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dt + 0.22);
      o.start(t0 + dt);
      o.stop(t0 + dt + 0.24);
    });
    setTimeout(function () {
      try {
        ctx.close();
      } catch (e) {}
    }, 1200);
  } catch (e) {}
}
function headPos(sid) {
  var k = Cls.seatOf[sid];
  if (!k || !Cls.L) return null;
  var p = Cls.L.pos(k);
  return { x: p.cx, y: p.cy };
}
function floatAt(sid, text, color) {
  var fx = $('.scene-svg .fx-layer'),
    p = headPos(sid);
  if (!fx || !p) return;
  var ns = 'http://www.w3.org/2000/svg';
  var t = document.createElementNS(ns, 'text');
  t.setAttribute('x', p.x);
  t.setAttribute('y', p.y - 26);
  t.setAttribute('text-anchor', 'middle');
  t.setAttribute('class', 'float-pt');
  t.setAttribute('fill', color);
  t.setAttribute('stroke', '#fff');
  t.setAttribute('stroke-width', '4');
  t.setAttribute('paint-order', 'stroke');
  t.textContent = text;
  fx.appendChild(t);
  setTimeout(function () {
    t.remove();
  }, 1200);
}
function seatElBySid(sid) {
  return $('.scene-svg .seat[data-sid="' + sid + '"]');
}

/* ---------- 顶部：班级切换 + 上课状态 ---------- */
function clsStatusText(c) {
  if (!c) return '';
  var cl = currentLesson(c.id);
  if (cl)
    return (
      '<i class="live"></i>上课中 · ' +
      esc(cl.p.name) +
      ' · 还剩 ' +
      Math.max(1, Math.ceil(timeMin(cl.p.end) - nowMin())) +
      ' 分钟'
    );
  var nx = nextLesson(c.id);
  if (nx)
    return (
      '下次上课：' +
      dayLabel(nx.ds) +
      ' ' +
      esc(nx.p.name) +
      ' ' +
      esc(nx.p.start) +
      (nx.changed ? ' <span class="badge amber" style="height:18px;font-size:11px">调课</span>' : '')
    );
  return weeklyCount(c.id)
    ? '近期没有这个班的课'
    : '课表里还没有这个班的课 · <a href="#/timetable" data-act="go" data-page="timetable">去排课表</a>';
}
function renderClsBar() {
  var el = $('#clsBar');
  if (!el) return;
  var c = curCls();
  el.innerHTML =
    (S.classes.length
      ? '<div class="seg cls-seg">' +
        S.classes
          .map(function (k) {
            var live = currentLesson(k.id);
            return (
              '<button class="' +
              (c && k.id === c.id ? 'on' : '') +
              '" data-act="cls-switch" data-cid="' +
              k.id +
              '" title="' +
              esc(k.name) +
              ' · ' +
              k.students.length +
              ' 人' +
              (isHr(k.id) ? ' · 班主任班' : '') +
              '"><i class="cdot" style="background:' +
              clsColor(k) +
              '"></i>' +
              esc(k.name) +
              (isHr(k.id) ? '<i class="hr-flag fw-bold">班</i>' : '') +
              (live ? '<i class="live" style="margin-left:2px"></i>' : '') +
              '</button>'
            );
          })
          .join('') +
        '<button class="seg-add d-inline-flex align-items-center gap-1" data-act="cls-new" title="新建班级" aria-label="新建班级">' +
        ICON.plus +
        (S.classes.length ? '' : '新建班级') +
        '</button></div>'
      : '<button class="btn btn-primary btn-sm" data-act="cls-new">' + ICON.plus + '新建班级</button>') +
    (c
      ? hrBtnHTML(c) +
        '<button class="cls-gear d-inline-flex align-items-center text-nowrap" data-act="cls-edit" data-cid="' +
        c.id +
        '" title="改名、桌椅排列（单人 / 双人）、学生人数、删除班级">' +
        ICON.gear +
        '班级与桌椅</button>'
      : '') +
    (c ? '<div class="cls-status">' + clsStatusText(c) + '</div>' : '');
  fitClsBar();
}
function scrollActiveTab() {
  var on = $('.cls-seg button.on');
  if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'nearest' });
}
/* 班级栏不能盖住右上角的工具按钮：按工具栏实际位置算可用宽度 */
function fitClsBar() {
  var bar = $('#clsBar'),
    tools = $('.class-page .top-tools'),
    page = $('.class-page');
  if (!bar || !tools || !page) return;
  var w = tools.getBoundingClientRect().left - page.getBoundingClientRect().left - 16 - 14;
  bar.style.maxWidth = Math.max(220, w) + 'px';
  // 班级栏只占一行，免得挡住黑板：班级标签放不下时，先收起「下次上课」（右侧栏里也有），再把按钮缩成图标
  var seg = bar.querySelector('.cls-seg');
  function clipped() {
    return seg && seg.scrollWidth > seg.clientWidth + 2;
  }
  bar.classList.remove('tight', 'nostatus');
  if (clipped()) bar.classList.add('nostatus');
  if (clipped()) bar.classList.add('tight');
}
function switchCls(cid) {
  if (!clsById(cid)) return;
  S.settings.cur = cid;
  save();
  Cls.view.fit = true;
  Cls.hw = null;
  Cls.exam = null;
  pbReset();
  if (Cls.mode === 'att' && !isHr(cid)) Cls.mode = 'daily';
  UI.act['pick-close']();
  UI.hideCard();
  UI.closePop();
  if (UI.page !== 'class') {
    UI.go('class');
    return;
  }
  renderClsBar();
  scrollActiveTab();
  renderDock();
  drawScene();
  Cls.renderRail();
}
UI.act['cls-switch'] = function (el) {
  switchCls(el.getAttribute('data-cid'));
};

/* ---------- 悬浮卡 ---------- */
function stuCardHTML(st) {
  var c = clsOfStu(st.id),
    lat = latestExam(c.id),
    ri = lat ? rankInfo(lat) : null,
    pe = lat ? prevExam(lat, c.id) : null,
    pri = pe ? rankInfo(pe) : null;
  var r = ri && ri.m[st.id],
    ch = r && pri && pri.m[st.id] ? pri.m[st.id].crank - r.crank : null;
  var hs = hwStatsStu(st.id),
    pts = pointsOf(st.id);
  var h =
    '<div class="hc-head d-flex align-items-center">' +
    stuAva(st, 56) +
    '<div class="wb-min-w-0"><div class="hc-name fw-bold">' +
    stuNmH(st) +
    '</div>' +
    '<div class="hc-role">' +
    esc(st.no || '') +
    ' · ' +
    (st.gender === 'F' ? '女生' : '男生') +
    ' · ' +
    esc(c.name) +
    '</div>' +
    '<div class="hc-status d-flex align-items-center gap-1"><i style="background:' +
    clsColor(c) +
    '"></i>' +
    (r ? esc(lat.name) + ' ' + fmtNum(r.total, 1) + ' / ' + exFull(lat) : '暂无成绩') +
    '</div></div></div>';
  if (st.tags && st.tags.length)
    h +=
      '<div class="hc-sec"><div class="hc-k">标签：</div><div class="tags">' +
      st.tags
        .map(function (t) {
          return '<span class="badge">' + esc(t) + '</span>';
        })
        .join('') +
      '</div></div>';
  if (st.note)
    h +=
      '<div class="hc-sec"><div class="hc-k">备注：</div><div class="hc-v">' + esc(st.note) + '</div></div>';
  h +=
    '<div class="hc-stats d-grid text-center"><div><b>' +
    (r ? '#' + r.crank : '—') +
    (ch
      ? '<small class="' +
        (ch > 0 ? 'up' : 'dn') +
        '" style="font-size:11px;margin-left:2px">' +
        (ch > 0 ? '↑' + ch : '↓' + -ch) +
        '</small>'
      : '') +
    '</b><span>班级名次</span></div>' +
    '<div><b>' +
    (hs.rate === null ? '—' : Math.round(hs.rate * 100) + '%') +
    '</b><span>作业完成</span></div>' +
    '<div><b>' +
    (pts > 0 ? '+' : '') +
    pts +
    '</b><span>课堂积分</span></div></div>';
  h +=
    '<div class="hc-act d-flex"><button class="btn btn-sm btn-light" data-act="pt-quick" data-sid="' +
    st.id +
    '" data-d="1">+1 表扬</button><button class="btn btn-sm btn-primary" data-act="open-stu" data-sid="' +
    st.id +
    '">查看详情</button></div>';
  return h;
}
function teacherCardHTML() {
  var t = S.settings.teacher,
    today = activeOn(todayStr()).filter(function (e) {
      return e.slot.cid;
    });
  var left = today.filter(function (e) {
    return lessonState(e) !== 'past';
  }).length;
  var week = 0;
  S.classes.forEach(function (c) {
    week += weeklyCount(c.id, '正课');
  });
  var hc = hrCls();
  return (
    '<div class="hc-head d-flex align-items-center">' +
    ART.teacherAvatar(t, 56) +
    '<div><div class="hc-name fw-bold">' +
    esc(t.name) +
    '</div><div class="hc-role">' +
    (hc ? esc(hc.name) + ' 班主任 · ' : '') +
    esc(t.subject || '任课') +
    '老师 · 任教 ' +
    S.classes.length +
    ' 个班</div>' +
    '<div class="hc-status d-flex align-items-center gap-1"><i></i>今天 ' +
    today.length +
    ' 节课' +
    (today.length ? '，还剩 ' + left + ' 节' : '') +
    '</div></div></div>' +
    '<div class="hc-sec"><div class="hc-k">每周：</div><div class="hc-v">' +
    week +
    ' 节正课 · ' +
    S.classes
      .map(function (c) {
        return esc(c.name) + ' ' + weeklyCount(c.id, '正课') + ' 节';
      })
      .join('，') +
    '</div></div>' +
    '<div class="hc-sec"><div class="hc-k">AI 能帮你：</div><div class="tags"><span class="badge">写教案</span><span class="badge">分层作业</span><span class="badge">试卷分析</span><span class="badge">学科评语</span><span class="badge">教学反思</span></div></div>' +
    '<div class="hc-act d-flex"><button class="btn btn-sm btn-light" data-act="go" data-page="timetable">看课表</button><button class="btn btn-sm btn-primary" data-act="go" data-page="ai">打开 AI 助手</button></div>'
  );
}
function scheduleCard(el) {
  clearTimeout(Cls.cardT);
  clearTimeout(Cls.hideT);
  Cls.cardT = setTimeout(function () {
    if (
      Cls.down ||
      Cls.picking ||
      Cls.mode === 'points' ||
      Cls.mode === 'hw' ||
      Cls.mode === 'seat' ||
      Cls.mode === 'att' ||
      $('#pop')
    )
      return;
    if (el.classList.contains('teacher')) UI.showCard(teacherCardHTML(), el);
    else {
      var st = stuById(el.getAttribute('data-sid'));
      if (st)
        UI.showCard(isHrStu(st.id) ? hrStuCardHTML(st) : stuCardHTML(st), el.querySelector('.stu') || el);
    }
  }, 220);
}
function scheduleHide() {
  clearTimeout(Cls.cardT);
  clearTimeout(Cls.hideT);
  Cls.hideT = setTimeout(function () {
    UI.hideCard();
  }, 180);
}

/* ---------- 点击（按模式分发） ---------- */
function onSeatClick(seatEl, ev) {
  var sid = seatEl.getAttribute('data-sid'),
    st = sid ? stuById(sid) : null;
  clearTimeout(Cls.cardT);
  UI.hideCard();
  var c = curCls(),
    key = seatEl.getAttribute('data-seat');
  if (Cls.mode === 'seat') {
    if (Cls.sel && Cls.sel !== key) {
      var from = Cls.sel;
      Cls.sel = null;
      moveSeat(from, key);
      return;
    }
    if (Cls.sel === key) {
      Cls.sel = null;
      drawScene();
      return;
    }
    if (st) {
      Cls.sel = key;
      drawScene();
      UI.toast('再点一个座位，' + st.name + ' 就换过去');
      return;
    }
  }
  if (!st) {
    if (c) openStudentForm(null, { cid: c.id, seat: key });
    return;
  }
  if (Cls.mode === 'att' && isHr(c.id)) {
    attCycle(sid);
    drawScene();
    renderDock();
    Cls.renderRail();
    return;
  }
  if (Cls.mode === 'points') {
    if (PB.on) {
      pbToggle(st.id);
      return;
    }
    openPointPop(st, ev.clientX, ev.clientY);
    return;
  }
  if (Cls.mode === 'hw') {
    var h = curHw(c);
    if (!h) {
      UI.toast('这个班还没有布置作业，先点下面的「布置作业」');
      return;
    }
    var cur = h.st[sid] || null,
      nx = HW_ORDER[(HW_ORDER.indexOf(cur) + 1) % HW_ORDER.length];
    if (nx) h.st[sid] = nx;
    else delete h.st[sid];
    save();
    drawScene();
    renderDock();
    Cls.renderRail();
    return;
  }
  openStudent(sid, Cls.mode === 'grade' ? 'scores' : 'overview');
}
function openPointPop(st, x, y) {
  var pts = pointsOf(st.id);
  var h =
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">' +
    stuAva(st, 26) +
    stuNmH(st) +
    '<span class="muted fw-normal ms-auto">当前 ' +
    (pts > 0 ? '+' : '') +
    pts +
    '</span></div><div class="chips">' +
    S.settings.reasons
      .map(function (r) {
        return (
          '<button class="' +
          (r.d > 0 ? 'plus' : 'minus') +
          '" data-act="pt-add" data-sid="' +
          st.id +
          '" data-d="' +
          r.d +
          '" data-r="' +
          esc(r.t) +
          '">' +
          esc(r.t) +
          ' ' +
          (r.d > 0 ? '+' : '') +
          r.d +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="d-flex" style="gap:6px;margin-top:10px"><input class="form-control" id="ptCustom" placeholder="自定义理由" style="height:30px;font-size:12.5px"><button class="btn btn-xs btn-primary" data-act="pt-custom" data-sid="' +
    st.id +
    '" data-d="1">+1</button><button class="btn btn-xs btn-light" data-act="pt-custom" data-sid="' +
    st.id +
    '" data-d="-1">-1</button></div>';
  UI.pop(h, x, y);
}
function addPoint(sid, d, r) {
  var st = stuById(sid),
    c = clsOfStu(sid);
  if (!st) return;
  var pid = uid('p');
  collections.points.prepend({ id: pid, cid: c.id, sid: sid, d: d, r: r, t: Date.now() });
  PB.last = { ids: [pid], cid: c.id, n: 1, label: st.name + ' ' + r + ' ' + (d > 0 ? '+' : '') + d };
  save();
  if (UI.page === 'class' && Cls.mode === 'points') renderDock();
  if (UI.page === 'class') {
    drawScene();
    Cls.renderRail();
    floatAt(sid, (d > 0 ? '+' : '') + d, d > 0 ? '#1d9a57' : '#e5483b');
  }
  return st;
}
UI.act['pt-add'] = function (el) {
  addPoint(el.getAttribute('data-sid'), +el.getAttribute('data-d'), el.getAttribute('data-r'));
  UI.closePop();
};
UI.act['pt-custom'] = function (el) {
  var r = ($('#ptCustom') || {}).value;
  r = (r || '').trim() || (+el.getAttribute('data-d') > 0 ? '表现好' : '需改进');
  addPoint(el.getAttribute('data-sid'), +el.getAttribute('data-d'), r);
  UI.closePop();
};
UI.act['pt-quick'] = function (el) {
  var st = addPoint(el.getAttribute('data-sid'), +el.getAttribute('data-d'), '表扬');
  UI.hideCard();
  if (st) UI.toast(st.name + ' +1');
};
UI.act['pt-all'] = function () {
  var c = curCls();
  if (!c) return;
  var now = Date.now(),
    day = isHr(c.id) ? attOf(todayStr()) : {};
  var list = c.students.filter(function (s) {
    return day[s.id] !== 'leave' && day[s.id] !== 'absent';
  });
  var made = [];
  list.forEach(function (s) {
    var pid = uid('p');
    made.push(pid);
    collections.points.prepend({ id: pid, cid: c.id, sid: s.id, d: 1, r: '全班表现好', t: now });
  });
  PB.last = { ids: made, cid: c.id, n: list.length, label: '全班 +1' };
  save();
  drawScene();
  renderDock();
  Cls.renderRail();
  list.forEach(function (s) {
    floatAt(s.id, '+1', '#1d9a57');
  });
  UI.toast(c.name + ' 全班 ' + list.length + ' 人各 +1');
};
UI.act['pt-board'] = function () {
  var c = curCls();
  if (!c) return;
  var list = c.students
    .map(function (s) {
      return { s: s, p: pointsOf(s.id) };
    })
    .sort(function (a, b) {
      return b.p - a.p;
    });
  UI.modal({
    title: esc(c.name) + ' · 课堂积分榜',
    body:
      '<div class="tbl-wrap" style="box-shadow:none;max-height:60vh"><table class="table table-hover"><thead><tr><th>名次</th><th>姓名</th><th class="r">积分</th><th class="r">加分次数</th><th class="r">扣分次数</th></tr></thead><tbody>' +
      list
        .map(function (x, i) {
          var plus = S.points.filter(function (p) {
              return p.sid === x.s.id && p.d > 0;
            }).length,
            minus = S.points.filter(function (p) {
              return p.sid === x.s.id && p.d < 0;
            }).length;
          return (
            '<tr class="click" data-act="open-stu" data-sid="' +
            x.s.id +
            '"><td class="num">' +
            (i + 1) +
            '</td><td><div class="nm">' +
            stuAva(x.s, 24) +
            stuNmH(x.s) +
            '</div></td><td class="r num"><b>' +
            (x.p > 0 ? '+' : '') +
            x.p +
            '</b></td><td class="r num">' +
            plus +
            '</td><td class="r num">' +
            minus +
            '</td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>',
    foot: '<button class="btn btn-light" data-act="pt-export">导出 CSV</button><button class="btn btn-primary" data-act="modal-close">好的</button>',
  });
};
UI.act['pt-export'] = function () {
  var c = curCls();
  if (!c) return;
  var rows = [['时间', '班级', '学号', '姓名', '分值', '理由']];
  S.points.forEach(function (p) {
    if (p.cid !== c.id) return;
    var s = stuById(p.sid);
    if (s) rows.push([fmtTime(p.t), c.name, s.no, s.name, p.d, p.r]);
  });
  downloadFile(c.name + '-课堂点评.csv', toCSV(rows), 'text/csv;charset=utf-8');
};

/* ---------- 作业检查（课堂页里的快捷操作） ---------- */
UI.chg['cls-hw'] = function (el) {
  Cls.hw = el.value;
  renderDock();
  drawScene();
};
UI.act['hw-rest-ok'] = function (el) {
  var h = hwById(el.getAttribute('data-id') || Cls.hw);
  if (!h) return;
  var c = clsById(h.cid),
    n = 0;
  c.students.forEach(function (s) {
    if (!h.st[s.id]) {
      h.st[s.id] = 'ok';
      n++;
    }
  });
  save();
  UI.toast(n ? '已把其余 ' + n + ' 人标为已交' : '全部同学都已登记');
  if (UI.page === 'class') {
    drawScene();
    renderDock();
    Cls.renderRail();
  } else UI.rerender();
};
UI.act['hw-copy-miss'] = function (el) {
  var h = hwById(el.getAttribute('data-id') || Cls.hw);
  if (!h) return;
  copyText(hwMissText(h));
};
function hwMissText(h) {
  var c = clsById(h.cid),
    miss = [],
    redo = [],
    none = [];
  studentsOf(c.id).forEach(function (s) {
    var v = h.st[s.id];
    if (v === 'miss') miss.push(s.name);
    else if (v === 'redo') redo.push(s.name);
    else if (!v) none.push(s.name);
  });
  var t = '【' + c.name + ' · ' + h.title + '】';
  t += miss.length ? '\n未交（' + miss.length + ' 人）：' + miss.join('、') : '\n全部已交';
  if (redo.length) t += '\n需订正（' + redo.length + ' 人）：' + redo.join('、');
  if (none.length) t += '\n还没登记（' + none.length + ' 人）：' + none.join('、');
  return t;
}

/* ---------- 调座位：拖动 / 点选交换、讲台两边加座位、撤销、恢复按学号排 ---------- */
function seatUndo(c) {
  Cls.undo = Cls.undo || {};
  return c ? (Cls.undo[c.id] = Cls.undo[c.id] || []) : [];
}
function pushSeatUndo(c) {
  var u = seatUndo(c);
  u.push(deepClone(c.seats || {}));
  if (u.length > 30) u.shift();
}
function freezeSeats(c, sm) {
  c.seats = {};
  Object.keys(sm.of).forEach(function (sid) {
    c.seats[sid] = sm.of[sid];
  });
}
function moveSeat(from, to) {
  var c = curCls();
  if (!c || !from || !to || from === to) return;
  var sm = seatAssign(c, Cls.lay),
    a = sm.m[from],
    b = sm.m[to];
  if (!a) return;
  pushSeatUndo(c);
  freezeSeats(c, sm); // 第一次调整时把当前座位全部记下来，之后加减学生也不会让别人挪位置
  c.seats[a.id] = to;
  if (b) c.seats[b.id] = from;
  save();
  drawScene();
  renderDock();
  floatAt(a.id, b ? '换' : '到', '#2f7ff0');
  UI.toast(b ? a.name + ' 和 ' + b.name + ' 换了座位' : a.name + ' 换到' + seatName(to));
}
function seatName(k) {
  return /^L/.test(k)
    ? '讲台左边'
    : /^R/.test(k)
      ? '讲台右边'
      : '第 ' + (+k.split('-')[0] + 1) + ' 排第 ' + (+k.split('-')[1] + 1) + ' 个';
}
UI.act['seat-undo'] = function () {
  var c = curCls(),
    u = seatUndo(c);
  if (!u.length) return;
  c.seats = u.pop();
  save();
  drawScene();
  renderDock();
  UI.toast('已撤销');
};
UI.act['seat-reset'] = function () {
  var c = curCls();
  if (!c) return;
  UI.confirm(
    '恢复按学号排',
    '所有同学按学号重新入座，讲台两边的座位会空出来。可以点「撤销」改回来。',
    '恢复',
    function () {
      pushSeatUndo(c);
      c.seats = {};
      save();
      UI.closeModal();
      drawScene();
      renderDock();
      UI.toast('已按学号重新排座');
    },
  );
};
function sidePopHTML() {
  var c = curCls(),
    lo = normLayout(c.layout);
  function row(k, t) {
    var v = lo.side[k];
    return (
      '<div class="side-row-ctl d-flex align-items-center justify-content-between"><span>' +
      t +
      '</span><div class="stepper"><button type="button" data-act="side-step" data-k="' +
      k +
      '" data-d="-1"' +
      (v <= 0 ? ' disabled' : '') +
      ' aria-label="减少">−</button><b class="num">' +
      v +
      '</b><button type="button" data-act="side-step" data-k="' +
      k +
      '" data-d="1"' +
      (v >= 2 ? ' disabled' : '') +
      ' aria-label="增加">+</button></div></div>'
    );
  }
  return (
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">讲台两边的座位<span class="muted fw-normal ms-auto" style="font-size:12px">每边最多 2 张</span></div>' +
    row('l', '讲台左边') +
    row('r', '讲台右边') +
    '<div class="muted mt-2" style="font-size:12px;line-height:1.6">加好后把学生拖过去就行。座位减少时，坐在那里的同学会回到后面的空位。</div>'
  );
}
UI.act['side-pop'] = function (el) {
  var r = el.getBoundingClientRect();
  UI.pop(sidePopHTML(), r.left + r.width / 2, r.top - 4);
};
UI.act['side-step'] = function (el) {
  var c = curCls();
  if (!c) return;
  var lo = normLayout(c.layout),
    k = el.getAttribute('data-k');
  lo.side[k] = clamp(lo.side[k] + +el.getAttribute('data-d'), 0, 2);
  c.layout = lo;
  save();
  Cls.view.fit = true;
  drawScene();
  renderDock();
  var p = $('#pop');
  if (p) {
    p.innerHTML = sidePopHTML();
  }
  var rb = $('[data-act="side-pop"]');
  if (rb && p) {
    var r = rb.getBoundingClientRect();
    p.style.top = r.top - 4 - p.offsetHeight - 14 + 'px';
  }
};

/* ---------- 随机点名 ---------- */
UI.act['pick'] = function () {
  if (Cls.picking) return;
  UI.act['pick-close']();
  var c = curCls(),
    pool = c ? c.students.slice() : [];
  if (c && isHr(c.id)) {
    var dayA = attOf(todayStr());
    pool = pool.filter(function (s) {
      return dayA[s.id] !== 'leave' && dayA[s.id] !== 'absent';
    });
  }
  if (!pool.length) {
    UI.toast('教室里还没有同学');
    return;
  }
  var fresh = pool.filter(function (s) {
    return Cls.recentPicks.indexOf(s.id) < 0;
  });
  if (!fresh.length) {
    Cls.recentPicks = [];
    fresh = pool;
  }
  var final = fresh[Math.floor(Math.random() * fresh.length)];
  Cls.recentPicks.push(final.id);
  if (Cls.recentPicks.length > Math.min(10, pool.length - 1)) Cls.recentPicks.shift();
  Cls.picking = true;
  UI.hideCard();
  var stage = $('#stage');
  stage.classList.add('picking');
  var steps = REDUCED ? 1 : 16,
    i = 0,
    delay = 55,
    last = null,
    token = (Cls.pickToken = (Cls.pickToken || 0) + 1);
  function alive() {
    return Cls.pickToken === token && UI.page === 'class' && $('#pickCard');
  }
  function step() {
    if (!alive()) {
      if (Cls.pickToken === token) Cls.picking = false;
      return;
    }
    var cand = i < steps - 1 ? pool[Math.floor(Math.random() * pool.length)] : final;
    if (last) last.classList.remove('picked');
    last = seatElBySid(cand.id);
    if (last) last.classList.add('picked');
    i++;
    if (i < steps) {
      delay *= 1.16;
      setTimeout(step, delay);
    } else
      setTimeout(function () {
        done();
      }, 120);
  }
  function done() {
    if (!alive()) {
      if (Cls.pickToken === token) Cls.picking = false;
      return;
    }
    Cls.picking = false;
    var el = seatElBySid(final.id);
    if (el) el.classList.add('turn', 'hand', 'picked');
    var tch = $('.scene-svg .teacher');
    if (tch) tch.classList.add('point');
    $('#pickCard').innerHTML =
      '<div class="pick-card d-flex align-items-center">' +
      stuAva(final, 60) +
      '<div><div class="muted wb-text-xs">请回答问题</div><div class="nm">' +
      esc(final.name) +
      '</div><div class="muted wb-text-xs">' +
      esc(final.no || '') +
      (final.tags.length ? ' · ' + esc(final.tags[0]) : '') +
      '</div></div>' +
      '<div class="d-flex flex-column" style="gap:6px;margin-left:10px"><button class="btn btn-sm btn-primary" data-act="pick-good" data-sid="' +
      final.id +
      '">回答得好 +1</button><button class="btn btn-sm btn-light" data-act="pick">' +
      ICON.dice +
      '再抽一个</button></div>' +
      '<button class="modal-x ms-auto d-grid" data-act="pick-close" style="align-self:flex-start" aria-label="关闭">' +
      ICON.x +
      '</button></div>';
  }
  step();
};
UI.act['pick-close'] = function () {
  if (Cls.picking) {
    Cls.pickToken = (Cls.pickToken || 0) + 1;
    Cls.picking = false;
  }
  var pc = $('#pickCard');
  if (pc) pc.innerHTML = '';
  var st = $('#stage');
  if (st) st.classList.remove('picking');
  $$('.scene-svg .seat.picked').forEach(function (e) {
    e.classList.remove('picked', 'turn', 'hand');
  });
  var t = $('.scene-svg .teacher');
  if (t) t.classList.remove('point');
};
UI.act['pick-good'] = function (el) {
  var sid = el.getAttribute('data-sid');
  UI.act['pick-close']();
  addPoint(sid, 1, '回答问题');
};

/* ---------- 课堂计时 ---------- */
UI.act['timer'] = function (el) {
  var r = el.getBoundingClientRect();
  var on = !!Cls.timer;
  var h =
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">' +
    ICON.timer +
    '课堂计时<span class="muted fw-normal ms-auto" style="font-size:12px">显示在智慧屏上</span></div>';
  if (on) {
    var left = Math.max(0, Math.ceil((Cls.timer.end - Date.now()) / 1000));
    h +=
      '<div style="font-size:13px;color:var(--ink2);margin-bottom:10px">还剩 <b class="num">' +
      pad2(Math.floor(left / 60)) +
      ':' +
      pad2(left % 60) +
      '</b>' +
      (Cls.timer.label ? ' · ' + esc(Cls.timer.label) : '') +
      '</div>' +
      '<div class="d-flex" style="gap:6px"><button class="btn btn-sm btn-light" data-act="timer-add" data-m="1">+1 分钟</button><button class="btn btn-sm btn-danger" data-act="timer-stop">结束计时</button></div>';
  } else {
    h +=
      '<div class="chips mb-2">' +
      [1, 2, 3, 5, 8, 10, 15]
        .map(function (m) {
          return '<button data-act="timer-go" data-m="' + m + '">' + m + ' 分钟</button>';
        })
        .join('') +
      '</div>' +
      '<div class="d-flex" style="gap:6px"><input class="form-control num" id="timerMin" placeholder="分钟" style="width:70px;height:30px;font-size:12.5px" inputmode="numeric"><input class="form-control" id="timerLabel" placeholder="用途，如：小组讨论" style="height:30px;font-size:12.5px"><button class="btn btn-xs btn-primary" data-act="timer-go">开始</button></div>';
  }
  UI.pop(h, r.left + r.width / 2, r.bottom - 6);
};
UI.act['timer-go'] = function (el) {
  var m = +el.getAttribute('data-m') || parseFloat(($('#timerMin') || {}).value);
  if (!(m > 0) || m > 120) {
    UI.toast('请输入 1–120 之间的分钟数');
    return;
  }
  var lb = (($('#timerLabel') || {}).value || '').trim();
  Cls.timer = { end: Date.now() + m * 60000, label: lb };
  UI.closePop();
  drawScene();
  var tb = $('#timerBtn');
  if (tb) tb.classList.add('timer-on');
  UI.toast('开始计时 ' + m + ' 分钟');
};
UI.act['timer-add'] = function () {
  if (Cls.timer) Cls.timer.end += 60000;
  UI.closePop();
  tickScreen();
};
UI.act['timer-stop'] = function () {
  Cls.timer = null;
  UI.closePop();
  drawScene();
  var tb = $('#timerBtn');
  if (tb) tb.classList.remove('timer-on');
};

/* ---------- 空闲小动画 ---------- */
function idleTick() {
  if (!S.settings.anim || REDUCED || document.hidden || UI.page !== 'class' || Cls.picking || Cls.down)
    return;
  if ($('#pickCard') && $('#pickCard').innerHTML) return;
  var seats = $$('.scene-svg .seat.has:not(.ghost):not(.dim)');
  if (!seats.length) return;
  var el = seats[Math.floor(Math.random() * seats.length)];
  if (
    el.matches(':hover') ||
    el.classList.contains('turn') ||
    el.classList.contains('hand') ||
    el.classList.contains('sleep')
  )
    return;
  var acts = ['turn', 'turn', 'turn', 'hand', 'hand', 'sleep'],
    a = acts[Math.floor(Math.random() * acts.length)];
  el.classList.add(a);
  setTimeout(
    function () {
      el.classList.remove(a);
    },
    a === 'sleep' ? 4200 : a === 'hand' ? 2400 : 1900,
  );
  var t = $('.scene-svg .teacher');
  if (t) {
    var pu = t.querySelector('.t-pupil');
    if (pu) pu.style.transform = 'translateX(' + (Math.random() * 3 - 1.5).toFixed(1) + 'px)';
    if (Math.random() < 0.14 && !t.classList.contains('point')) {
      t.classList.add('point');
      setTimeout(function () {
        if (!($('#pickCard') && $('#pickCard').innerHTML)) t.classList.remove('point');
      }, 2600);
    }
  }
}

/* ---------- 底部模式栏 ---------- */
function renderDock() {
  var d = $('#dock');
  if (!d) return;
  var c = curCls(),
    sub = '';
  if (!c) {
    d.innerHTML = '';
    return;
  }
  if (Cls.mode === 'att' && !isHr(c.id)) Cls.mode = 'daily';
  if (!Cls.attDate) Cls.attDate = todayStr();
  if (Cls.mode === 'att') sub = attDockHTML(c);
  else if (Cls.mode === 'daily') {
    var pr = progOf(c.id);
    if (pr.n)
      sub =
        '<div class="subbar"><span class="muted">本节</span><b>' +
        esc(pr.cur ? pr.cur.name : '课题已全部完成') +
        '</b>' +
        (pr.next ? '<span class="muted">下节：' + esc(pr.next.name) + '</span>' : '') +
        (pr.cur
          ? '<button class="btn btn-sm btn-light" data-act="pg-done-cur">' +
            ICON.check +
            '这个课题讲完了</button>'
          : '') +
        '<button class="btn btn-sm btn-primary" data-act="hw-new" data-cid="' +
        c.id +
        '">' +
        ICON.plus +
        '布置作业</button></div>';
    else
      sub =
        '<div class="subbar"><span class="muted">设置好课题后，这里会显示本节讲什么</span><button class="btn btn-sm btn-light" data-act="go" data-page="progress">设置教学进度</button><button class="btn btn-sm btn-primary" data-act="hw-new" data-cid="' +
        c.id +
        '">' +
        ICON.plus +
        '布置作业</button></div>';
  } else if (Cls.mode === 'points') {
    sub = ptSubbar(c);
  } else if (Cls.mode === 'hw') {
    var h = curHw(c),
      list = hwOf(c.id);
    if (!h)
      sub =
        '<div class="subbar"><span class="muted">这个班还没有布置作业</span><button class="btn btn-sm btn-primary" data-act="hw-new" data-cid="' +
        c.id +
        '">' +
        ICON.plus +
        '布置作业</button></div>';
    else {
      var k = hwCount(h);
      sub =
        '<div class="subbar"><select class="form-select" data-chg="cls-hw" aria-label="选择作业" style="max-width:240px">' +
        list
          .slice(0, 30)
          .map(function (x) {
            return (
              '<option value="' +
              x.id +
              '"' +
              (x.id === h.id ? ' selected' : '') +
              '>' +
              fmtShort(x.date) +
              ' ' +
              esc(x.title) +
              '</option>'
            );
          })
          .join('') +
        '</select>' +
        '<span>已交 <b class="num">' +
        k.sub +
        '</b> · 未交 <b class="num dn">' +
        k.miss +
        '</b>' +
        (k.none ? ' · <span class="muted">未登记 ' + k.none + '</span>' : '') +
        '</span><span class="muted">点学生切换：已交 → 优秀 → 订正 → 未交</span>' +
        (k.none
          ? '<button class="btn btn-sm btn-light" data-act="hw-rest-ok" data-id="' +
            h.id +
            '">其余都已交</button>'
          : '') +
        '<button class="btn btn-sm btn-light" data-act="hw-copy-miss" data-id="' +
        h.id +
        '">' +
        ICON.copy +
        '复制未交名单</button><button class="btn btn-sm btn-primary" data-act="hw-new" data-cid="' +
        c.id +
        '">' +
        ICON.plus +
        '布置</button></div>';
    }
  } else if (Cls.mode === 'seat') {
    var lo = normLayout(c.layout),
      pinned = Object.keys(c.seats || {}).length,
      sn = lo.side.l + lo.side.r;
    sub =
      '<div class="subbar"><span class="muted">拖动学生换座位；也可以先点学生，再点要去的座位</span>' +
      '<button class="btn btn-sm btn-light" data-act="side-pop">' +
      ICON.plus +
      '讲台两边加座位' +
      (sn ? ' <b class="num">' + sn + '</b>' : '') +
      '</button>' +
      '<button class="btn btn-sm btn-ghost" data-act="seat-undo"' +
      (seatUndo(c).length ? '' : ' disabled') +
      '>撤销</button>' +
      (pinned ? '<button class="btn btn-sm btn-light" data-act="seat-reset">恢复按学号排</button>' : '') +
      '<button class="btn btn-sm btn-primary" data-act="cls-edit" data-cid="' +
      c.id +
      '">' +
      ICON.gear +
      '桌椅排列</button></div>';
  } else if (Cls.mode === 'grade') {
    var exs = gradeExams(c).slice().reverse();
    if (!exs.length)
      sub =
        '<div class="subbar"><span class="muted">这个班还没有考试成绩</span><button class="btn btn-sm btn-primary" data-act="go" data-page="scores">去录入成绩</button></div>';
    else {
      var cur = curGradeExam(c);
      sub =
        '<div class="subbar"><select class="form-select" data-chg="grade-exam" aria-label="选择考试">' +
        exs
          .map(function (e) {
            return (
              '<option value="' +
              e.id +
              '"' +
              (e.id === cur.id ? ' selected' : '') +
              '>' +
              esc(e.name) +
              '</option>'
            );
          })
          .join('') +
        '</select>' +
        '<span class="legend-ramp d-inline-flex align-items-center">后' +
        CH.SEQ.map(function (x) {
          return '<i style="background:' + x + '"></i>';
        }).join('') +
        '前</span><span class="muted">' +
        (isHr(c.id) && isHrFull(cur) ? '按 ' + hrSubs(cur).length + ' 科总分，' : '') +
        '桌面越深班内名次越靠前；↑↓ 表示进退 5 名以上</span>' +
        '<button class="btn btn-sm btn-light" data-act="go-analysis" data-exam="' +
        cur.id +
        '" data-cid="' +
        c.id +
        '">完整分析</button></div>';
    }
  }
  d.innerHTML =
    sub +
    '<div class="seg">' +
    modesFor(c)
      .map(function (m) {
        return (
          '<button class="' +
          (m.id === Cls.mode ? 'on' : '') +
          '" data-act="cls-mode" data-mode="' +
          m.id +
          '">' +
          m.t +
          '</button>'
        );
      })
      .join('') +
    '</div>';
}
UI.act['cls-mode'] = function (el) {
  Cls.mode = el.getAttribute('data-mode');
  Cls.sel = null;
  pbReset();
  if (Cls.mode === 'att') {
    if (!isHr((curCls() || {}).id)) Cls.mode = 'daily';
    Cls.attDate = Cls.attDate || todayStr();
  }
  UI.act['pick-close']();
  UI.hideCard();
  UI.closePop();
  renderDock();
  drawScene();
};
UI.chg['grade-exam'] = function (el) {
  Cls.exam = el.value;
  drawScene();
  renderDock();
};
UI.act['pg-done-cur'] = function () {
  var c = curCls();
  if (!c) return;
  var pr = progOf(c.id);
  if (!pr.cur) return;
  if (!S.prog[c.id]) S.prog[c.id] = {};
  S.prog[c.id][pr.cur.id] = todayStr();
  save();
  UI.toast(c.name + ' 完成「' + pr.cur.name + '」');
  drawScene();
  renderDock();
  Cls.renderRail();
};
UI.act['zoom-in'] = function () {
  var s = $('#stage');
  zoomAt(1.2, s.clientWidth / 2, s.clientHeight / 2);
};
UI.act['zoom-out'] = function () {
  var s = $('#stage');
  zoomAt(1 / 1.2, s.clientWidth / 2, s.clientHeight / 2);
};
UI.act['zoom-fit'] = function () {
  fitView();
};
UI.act['view-flip'] = function () {
  setView(viewFlip() ? 'student' : 'teacher');
};
function setView(v) {
  S.settings.view = v === 'teacher' ? 'teacher' : 'student';
  save();
  Cls.view.fit = true;
  Cls.entered = {};
  if (UI.page === 'class') UI.go('class');
  UI.toast(
    viewFlip()
      ? '老师视角：讲台在下方，同学们面朝你，上方是后黑板'
      : '学生视角：讲台在上方，从教室后排看向讲台',
    2600,
  );
}
UI.act['demo-clear'] = function () {
  UI.modal({
    title: '开始使用我的班级',
    body:
      '<p style="margin:0 0 14px;color:var(--ink2);line-height:1.7">会清空示例的班级、课表、成绩和作业记录，保留你的形象和 AI 设置。</p>' +
      '<div class="field"><label>我教的班级<span class="req">*</span></label><input class="form-control" id="dcNames" placeholder="多个班用顿号或逗号隔开，如：初二（3）班、初二（5）班"></div>' +
      '<div class="row2"><div class="field"><label>任教学科</label><input class="form-control" id="dcSub" value="' +
      esc(S.settings.teacher.subject || '') +
      '"></div>' +
      '<div class="field"><label>学段</label><select class="form-select" id="dcStage"><option>小学</option><option selected>初中</option><option>高中</option></select></div></div>' +
      '<label class="chk" style="margin:-4px 0 14px"><input type="checkbox" id="dcHr" checked> 我是第一个班的班主任（以后可以在课堂页点「班主任」改）</label>' +
      '<div class="row2"><div class="field"><label>学校</label><input class="form-control" id="dcSchool" placeholder="选填"></div><div class="field"><label>课桌</label><div class="seg light" id="dcPer">' +
      DESK_PER.slice(0, 2)
        .map(function (d, i) {
          return (
            '<button type="button" class="' +
            (i === 1 ? 'on' : '') +
            '" data-act="dc-per" data-v="' +
            d[0] +
            '">' +
            d[1] +
            '</button>'
          );
        })
        .join('') +
      '</div><div class="hint">以后每个班还可以单独改</div></div></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="demo-clear-ok">清空并开始</button>',
  });
};
UI.act['dc-per'] = function (el) {
  $$('#dcPer button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['demo-clear-ok'] = function () {
  var names = splitNames($('#dcNames').value);
  if (!names.length) {
    $('#dcNames').focus();
    UI.toast('请至少填一个班级');
    return;
  }
  var keep = { teacher: S.settings.teacher, ai: S.settings.ai };
  var stage = $('#dcStage').value,
    school = $('#dcSchool').value.trim(),
    sub = $('#dcSub').value.trim(),
    pon = $('#dcPer .on'),
    per = pon ? +pon.getAttribute('data-v') : 2;
  replaceState(
    createWorkspace({
      names,
      stage,
      school,
      per,
      teacher: { ...keep.teacher, subject: sub || keep.teacher.subject },
      ai: keep.ai,
      homeroom: $('#dcHr')?.checked,
    }),
  );
  Cls.entered = {};
  Cls.mode = 'daily';
  save(true);
  UI.closeModal();
  UI.shell();
  UI.go('class');
  UI.toast('示例数据已清空，可以开始导入学生名单');
};
/* ---------- 页面 ---------- */
UI.register('class', {
  rail: function (el) {
    Cls.renderRail(el);
  },
  render: function (main) {
    main.innerHTML =
      '<div class="class-page">' +
      '<div class="stage" id="stage"><div class="stage-inner" id="stageInner"></div></div>' +
      '<div class="cls-bar" id="clsBar"></div>' +
      '<div class="top-tools"><button class="btn btn-primary" data-act="pick">' +
      ICON.dice +
      '随机点名</button>' +
      '<button class="btn btn-light' +
      (Cls.timer ? ' timer-on' : '') +
      '" id="timerBtn" data-act="timer">' +
      ICON.timer +
      '计时</button>' +
      '<button class="btn btn-light" data-act="view-flip" title="切换教室视角：讲台在上方 / 讲台在下方（设置 → 教室视角）">' +
      ICON.swap +
      (viewFlip() ? '老师视角' : '学生视角') +
      '</button>' +
      '<div class="zoom"><button data-act="zoom-out" title="缩小" aria-label="缩小">' +
      ICON.zout +
      '</button><button class="zoom-fit" data-act="zoom-fit" title="恢复默认大小">适应</button><button data-act="zoom-in" title="放大" aria-label="放大">' +
      ICON.zin +
      '</button></div>' +
      '<button class="btn btn-light btn-icon rail-toggle" data-act="toggle-rail" title="今日概况" aria-label="今日概况">' +
      ICON.side +
      '</button></div>' +
      '<div class="dock" id="dock"></div><div id="pickCard"></div>' +
      '<div class="empty-class d-flex align-items-center hide" id="emptyClass">' +
      ART.teacherAvatar(S.settings.teacher, 64) +
      '<div id="emptyTxt"></div></div></div>';
  },
  mount: function () {
    renderClsBar();
    renderDock();
    drawScene();
    var stage = $('#stage');
    stage.addEventListener(
      'wheel',
      function (e) {
        e.preventDefault();
        var r = stage.getBoundingClientRect();
        if (e.ctrlKey || e.metaKey)
          zoomAt(Math.exp(-e.deltaY * 0.0022), e.clientX - r.left, e.clientY - r.top);
        else {
          Cls.view.x -= e.deltaX;
          Cls.view.y -= e.deltaY;
          Cls.view.fit = false;
          applyView();
        }
      },
      { passive: false },
    );
    stage.addEventListener('pointerdown', function (e) {
      if (e.button !== 0) return;
      var seat = e.target.closest('.seat');
      Cls.down = {
        x: e.clientX,
        y: e.clientY,
        seat: seat,
        tch: e.target.closest('.teacher'),
        sact: e.target.closest('[data-sact]'),
        moved: false,
        vx: Cls.view.x,
        vy: Cls.view.y,
        id: e.pointerId,
        kind: Cls.mode === 'seat' && seat && seat.classList.contains('has') ? 'drag' : 'click',
      };
    });
    stage.addEventListener('pointermove', function (e) {
      var d = Cls.down;
      if (!d) return;
      var dx = e.clientX - d.x,
        dy = e.clientY - d.y;
      if (!d.moved && Math.abs(dx) + Math.abs(dy) > 5) {
        d.moved = true;
        UI.hideCard();
        clearTimeout(Cls.cardT);
        try {
          stage.setPointerCapture(d.id);
        } catch (er) {}
        if (d.kind === 'drag') {
          var st = stuById(d.seat.getAttribute('data-sid')),
            g = document.createElement('div');
          g.id = 'dragGhost';
          g.className = 'drag-ghost';
          g.innerHTML = stuAva(st, 54) + '<span>' + stuNmH(st) + '</span>';
          document.body.appendChild(g);
          d.seat.classList.add('dragging');
        } else stage.classList.add('panning');
      }
      if (!d.moved) return;
      if (d.kind === 'drag') {
        var gh = $('#dragGhost');
        if (gh) {
          gh.style.left = e.clientX - 27 + 'px';
          gh.style.top = e.clientY - 27 + 'px';
        }
        var under = document.elementFromPoint(e.clientX, e.clientY),
          tgt = under && under.closest ? under.closest('.seat') : null;
        $$('.scene-svg .seat.drop-on').forEach(function (x) {
          if (x !== tgt) x.classList.remove('drop-on');
        });
        if (tgt && tgt !== d.seat) tgt.classList.add('drop-on');
        // 拖到边缘时自动平移，方便拖到看不见的座位
        var r = stage.getBoundingClientRect(),
          ex = 0,
          ey = 0;
        if (e.clientX < r.left + 40) ex = 12;
        else if (e.clientX > r.right - 40) ex = -12;
        if (e.clientY < r.top + 40) ey = 12;
        else if (e.clientY > r.bottom - 40) ey = -12;
        if (ex || ey) {
          Cls.view.x += ex;
          Cls.view.y += ey;
          Cls.view.fit = false;
          applyView();
        }
        return;
      }
      Cls.view.x = d.vx + dx;
      Cls.view.y = d.vy + dy;
      Cls.view.fit = false;
      applyView();
    });
    function end(e) {
      var d = Cls.down;
      if (!d) return;
      Cls.down = null;
      stage.classList.remove('panning');
      try {
        stage.releasePointerCapture(d.id);
      } catch (er) {}
      if (d.kind === 'drag' && d.moved) {
        var gh = $('#dragGhost');
        if (gh) gh.remove();
        var tgt = $('.scene-svg .seat.drop-on');
        if (d.seat) d.seat.classList.remove('dragging');
        if (tgt && e.type !== 'pointercancel') {
          Cls.sel = null;
          moveSeat(d.seat.getAttribute('data-seat'), tgt.getAttribute('data-seat'));
        }
        return;
      }
      if (d.moved || e.type === 'pointercancel') return;
      if (d.seat) onSeatClick(d.seat, e);
      else if (d.tch) UI.showCard(teacherCardHTML(), d.tch);
      else if (d.sact) {
        var fn = UI.act[d.sact.getAttribute('data-sact')];
        if (fn) fn(d.sact, e);
      }
    }
    stage.addEventListener('pointerup', end);
    stage.addEventListener('pointercancel', end);
    stage.addEventListener('mouseover', function (e) {
      var el = e.target.closest('.seat.has, .teacher');
      if (!el) return;
      if (el === Cls.hoverEl) {
        clearTimeout(Cls.hideT);
        return;
      }
      Cls.hoverEl = el;
      scheduleCard(el);
    });
    stage.addEventListener('mouseout', function (e) {
      var el = e.target.closest('.seat.has, .teacher');
      if (el && !(e.relatedTarget && el.contains(e.relatedTarget))) {
        Cls.hoverEl = null;
        scheduleHide();
      }
    });
    var card = $('#hcard');
    card.onmouseenter = function () {
      clearTimeout(Cls.hideT);
    };
    card.onmouseleave = function () {
      scheduleHide();
    };
    Cls.idle = setInterval(idleTick, 2300);
    Cls.clock = setInterval(tickScreen, 1000);
  },
  unmount: function () {
    clearInterval(Cls.idle);
    clearInterval(Cls.clock);
    Cls.down = null;
    pbReset();
    Cls.picking = false;
    Cls.sel = null;
    Cls.pickToken = (Cls.pickToken || 0) + 1;
    var g = $('#dragGhost');
    if (g) g.remove();
  },
  resize: function () {
    fitClsBar();
    relayout();
  },
});

/* ---------- 右侧栏 ---------- */
function lessonRow(e, curId) {
  var sl = e.slot,
    c = sl ? clsById(sl.cid) : null,
    stt = lessonState(e);
  var col = c ? clsColor(c) : '#c9c9c6';
  var label = e.cancelled ? '<s>' + esc(slotTitle(e.base)) + '</s>' : esc(slotTitle(sl));
  var tag = e.cancelled
    ? '<span class="badge gray">' + esc((e.off || e.change || {}).note || '停课') + '</span>'
    : stt === 'now'
      ? '<span class="badge green">上课中</span>'
      : e.changed
        ? '<span class="badge amber">调课</span>'
        : sl && sl.kind !== '正课'
          ? '<span class="badge gray">' + esc(sl.kind) + '</span>'
          : '';
  return (
    '<button class="lsn ' +
    (stt === 'past' ? 'past ' : '') +
    (stt === 'now' ? 'now ' : '') +
    (c && c.id === curId ? 'cur-cls' : '') +
    '"' +
    (c ? ' data-act="cls-switch" data-cid="' + c.id + '"' : ' data-act="go" data-page="timetable"') +
    '>' +
    '<span class="tm"><b>' +
    esc(e.p.name) +
    '</b>' +
    esc(e.p.start) +
    '</span><i class="bar" style="background:' +
    col +
    '"></i><span class="grow nm">' +
    label +
    (sl && sl.room ? '<br><span class="muted wb-fine">' + esc(sl.room) + '</span>' : '') +
    '</span>' +
    tag +
    '</button>'
  );
}
Cls.renderRail = function (el) {
  el = el || $('#rail');
  if (!el || UI.page !== 'class') return;
  var d = new Date(),
    st = S.settings,
    wk = weekNo(),
    c = curCls();
  var todayL = lessonsOn(todayStr()),
    act = todayL.filter(function (e) {
      return e.slot && e.slot.cid;
    });
  var week = 0;
  S.classes.forEach(function (k) {
    week += weeklyCount(k.id, '正课');
  });
  var h = '';
  h +=
    '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">今天</div><div class="rail-date fw-bold">' +
    (d.getMonth() + 1) +
    '月' +
    d.getDate() +
    '日 星期' +
    WEEK[d.getDay()] +
    '</div>' +
    '<div class="muted" style="font-size:12px;margin-top:2px">' +
    esc(st.term || '') +
    (wk ? (st.term ? ' · ' : '') + '第 ' + wk + ' 周' : '') +
    '</div>' +
    '<div class="trio"><div><b>' +
    act.length +
    '</b><span>今日课时</span></div><div><b>' +
    week +
    '</b><span>每周正课</span></div><div><b>' +
    S.classes.length +
    '</b><span>任教班级</span></div></div></div>';
  // 课程
  var listDay = todayStr(),
    list = todayL,
    title = '今日课程';
  if (!todayL.length) {
    var nd = nextSchoolDay();
    if (nd) {
      listDay = nd;
      list = lessonsOn(nd);
      title = dayLabel(nd) + '的课';
    }
  }
  h +=
    '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">' +
    title +
    '<button data-act="go" data-page="timetable">课表</button></div>';
  if (!todayL.length && listDay === todayStr())
    h += '<div class="muted mt-1" style="font-size:12.5px">接下来两周课表里没有课</div>';
  else {
    if (!todayL.length) h += '<div class="muted" style="font-size:12px;margin:2px 0 4px">今天没有课</div>';
    h +=
      '<div class="mini-list d-flex flex-column">' +
      list
        .map(function (e) {
          return lessonRow(e, c && c.id);
        })
        .join('') +
      '</div>';
  }
  h += '</div>';
  if (c && isHr(c.id)) h += hrRailAtt(c) + hrRailDuty(c) + hrRailBirth(c);
  if (c) {
    // 作业
    var hw = hwOf(c.id)[0];
    h +=
      '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">' +
      esc(c.name) +
      ' · 作业<button data-act="go" data-page="homework" data-sec="' +
      c.id +
      '">全部作业</button></div>';
    if (hw) {
      var k = hwCount(hw);
      h +=
        '<div class="fw-semibold" style="font-size:13.5px">' +
        esc(hw.title) +
        '</div><div class="muted wb-text-xs">' +
        fmtMD(hw.date) +
        ' 布置' +
        (hw.due ? ' · ' + fmtMD(hw.due) + ' 交' : '') +
        '</div>';
      if (k.checked) {
        h +=
          '<div class="attbar"><i style="background:#171717;flex:' +
          (k.ok + k.good) +
          '"></i>' +
          (k.redo ? '<i style="background:#e89a0c;flex:' + k.redo + '"></i>' : '') +
          (k.miss ? '<i style="background:#e5483b;flex:' + k.miss + '"></i>' : '') +
          (k.none ? '<i style="background:#dcdcda;flex:' + k.none + '"></i>' : '') +
          '</div>' +
          '<div class="muted wb-text-xs">已交 ' +
          k.sub +
          ' · 订正 ' +
          k.redo +
          ' · 未交 ' +
          k.miss +
          (k.none ? ' · 未登记 ' + k.none : '') +
          '</div>';
        var miss = studentsOf(c.id).filter(function (s) {
          return hw.st[s.id] === 'miss';
        });
        if (miss.length)
          h +=
            '<div class="mini-list d-flex flex-column">' +
            miss
              .slice(0, 4)
              .map(function (s) {
                return (
                  '<button class="mini-item d-flex align-items-center w-100 text-start" data-act="open-stu" data-sid="' +
                  s.id +
                  '">' +
                  stuAva(s, 24) +
                  '<span class="grow">' +
                  stuNmH(s) +
                  '</span><span class="badge red">未交</span></button>'
                );
              })
              .join('') +
            (miss.length > 4
              ? '<div class="muted" style="font-size:12px;padding:2px 6px">还有 ' +
                (miss.length - 4) +
                ' 人</div>'
              : '') +
            '</div>';
      } else
        h +=
          '<div class="mt-2 d-flex align-items-center" style="gap:6px"><span class="badge amber">还没检查</span><button class="btn btn-xs btn-primary" data-act="cls-mode" data-mode="hw">去检查</button></div>';
    } else
      h +=
        '<div class="muted mt-1" style="font-size:12.5px">还没有布置作业 · <a href="#" data-act="hw-new" data-cid="' +
        c.id +
        '">布置</a></div>';
    h += '</div>';
    // 进度
    if (S.units.length) {
      var pr = progOf(c.id),
        pc = paceOf(c.id);
      h +=
        '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">教学进度<button data-act="go" data-page="progress">查看</button></div>' +
        '<div class="d-flex gap-2" style="align-items:baseline"><div class="rail-big fw-bold">' +
        pr.done +
        '<small>/ ' +
        pr.n +
        ' 课题</small></div>' +
        (pc.diff !== null ? '<span class="badge ' + pc.tone + '">' + pc.t + '</span>' : '') +
        '</div>' +
        '<div class="muted mb-2" style="font-size:12px">当前：' +
        esc(pr.cur ? pr.cur.name : '已全部完成') +
        '</div>' +
        S.classes
          .map(function (k) {
            var p = progOf(k.id);
            return (
              '<div style="display:flex;align-items:center;gap:8px;font-size:12px;margin:5px 0' +
              (k.id === c.id ? ';font-weight:600' : ';color:var(--ink2)') +
              '"><span class="overflow-hidden text-nowrap" style="width:76px;text-overflow:ellipsis">' +
              esc(k.name) +
              '</span><span class="mini-bar"><i style="width:' +
              (p.total ? Math.round((p.hrs / p.total) * 100) : 0) +
              '%;background:' +
              clsColor(k) +
              '"></i></span><span class="num text-end" style="width:34px">' +
              p.done +
              '/' +
              p.n +
              '</span></div>'
            );
          })
          .join('') +
        '</div>';
    }
    if (isHr(c.id)) h += hrRailExam(c);
    // 最近考试
    var lat = latestExam(c.id);
    h +=
      '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">' +
      esc(ownName()) +
      '成绩' +
      (isHr(c.id) ? '（我教）' : '') +
      '<button data-act="go-analysis" data-exam="' +
      (lat ? lat.id : '') +
      '" data-cid="' +
      c.id +
      '" data-scope="own">查看分析</button></div>';
    if (lat) {
      var es = exStats(lat, c.id),
        gs = exStats(lat),
        cr = clsRankIn(lat, c.id);
      var trend = examsSorted(c.id).map(function (e) {
        var x = exStats(e, c.id);
        return x.rate === undefined ? null : x.rate * 100;
      });
      h +=
        '<div class="d-flex align-items-end justify-content-between gap-2"><div><div class="fw-semibold">' +
        esc(lat.name) +
        '</div><div class="rail-big fw-bold">' +
        fmtNum(es.avg, 1) +
        '<small>/ ' +
        es.full +
        ' 班均</small></div>' +
        '<div class="muted wb-text-xs">' +
        (lat.cids.length > 1
          ? '平行班均分 ' + fmtNum(gs.avg, 1) + ' · 第 ' + cr.r + '/' + cr.n
          : '及格率 ' + pct(es.pass)) +
        '</div></div>' +
        '<div title="本班历次平均得分率">' +
        CH.spark(trend, 92, 40, clsColor(c)) +
        '</div></div>';
    } else
      h +=
        '<div class="muted mt-1" style="font-size:12.5px">还没有成绩，<a href="#/scores" data-act="go" data-page="scores">去录入</a></div>';
    h += '</div>';
  }
  // 待办
  h +=
    '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">待办</div>' +
    S.todos
      .map(function (t) {
        return (
          '<label class="todo' +
          (t.done ? ' done' : '') +
          '"><input type="checkbox" data-chg="todo-done" data-id="' +
          t.id +
          '"' +
          (t.done ? ' checked' : '') +
          '><span>' +
          esc(t.text) +
          '</span><button class="x" data-act="todo-del" data-id="' +
          t.id +
          '" aria-label="删除">×</button></label>'
        );
      })
      .join('') +
    '<div class="todo-add d-flex"><input class="form-control" id="todoNew" placeholder="添加一件要做的事" data-key="todo-add"><button class="btn btn-sm btn-primary btn-icon" data-act="todo-add" aria-label="添加" style="width:32px;height:32px">' +
    ICON.plus +
    '</button></div></div>';
  h +=
    '<div class="privacy">' +
    ICON.lock +
    '<span>日常数据保存在本机，请定期备份</span><button data-act="backup">备份</button></div>';
  el.innerHTML = h;
};
UI.chg['todo-done'] = function (el) {
  checkTask(el.dataset.id, el.checked);
  Cls.renderRail();
};
UI.act['todo-del'] = function (el, e) {
  e.preventDefault();
  collections.todos.removeWhere((x) => x.id === el.getAttribute('data-id'));
  save();
  Cls.renderRail();
};
UI.act['todo-add'] = function () {
  var i = $('#todoNew');
  var v = i.value.trim();
  if (!v) {
    i.focus();
    return;
  }
  addTask(v);
  Cls.renderRail();
  setTimeout(function () {
    var n = $('#todoNew');
    if (n) n.focus();
  }, 0);
};
UI.key['todo-add'] = function (el, e) {
  if (e.key === 'Enter' && !e.isComposing) UI.act['todo-add']();
};

/* =========================================================
   课堂点评 · 多选批量加减分
   点「多选加减分」后：点学生选中 / 取消，或者按组、按排、全选；选好后统一选一个理由加减分。
   每次加减分（单人、多人、全班）都可以撤销最近一次。
   ========================================================= */
var PB = { on: false, picked: {}, last: null };
function pbReset() {
  PB.on = false;
  PB.picked = {};
}
/* 按当前座位分好：groups[第几组] / rows[第几排] / side（讲台两边） */
function ptGroupsOf(c) {
  var lay = Cls.lay || clsLayout(c),
    of = Cls.seatOf || seatMapOf(c, lay).of,
    g = [],
    r = [],
    side = [];
  c.students.forEach(function (s) {
    var k = of[s.id];
    if (!k) return;
    if (!/-/.test(k)) {
      side.push(s.id);
      return;
    }
    var p = k.split('-'),
      row = +p[0],
      gi = Math.floor(+p[1] / (lay.per || 1));
    (g[gi] = g[gi] || []).push(s.id);
    (r[row] = r[row] || []).push(s.id);
  });
  return { groups: g, rows: r, side: side };
}
function pbAway(c) {
  return isHr(c.id) ? attOf(todayStr()) : {};
} // 请假、缺勤的同学按组 / 全选时跳过
function pbAllIn(list) {
  return (
    list.length &&
    list.every(function (sid) {
      return PB.picked[sid];
    })
  );
}
function pbCount() {
  return Object.keys(PB.picked).filter(function (sid) {
    return stuById(sid);
  }).length;
}
function pbUndoBtn(c) {
  var L = PB.last;
  if (!L || L.cid !== c.id) return '';
  return (
    '<button class="btn btn-sm btn-ghost pb-undo" data-act="pb-undo" title="撤销最近一次加减分">' +
    ICON.back +
    '撤销「' +
    esc(L.label) +
    (L.n > 1 ? ' × ' + L.n + ' 人' : '') +
    '」</button>'
  );
}
function ptSubbar(c) {
  if (!PB.on)
    return (
      '<div class="subbar"><span class="muted">点学生选择加分或扣分理由</span>' +
      pbUndoBtn(c) +
      '<button class="btn btn-sm btn-light" data-act="pb-on">' +
      ICON.users +
      '多选加减分</button><button class="btn btn-sm btn-light" data-act="pt-all">全班 +1</button><button class="btn btn-sm btn-primary" data-act="pt-board">积分榜</button></div>'
    );
  var n = pbCount(),
    gr = ptGroupsOf(c),
    away = pbAway(c);
  function here(list) {
    return (list || []).filter(function (sid) {
      return away[sid] !== 'leave' && away[sid] !== 'absent';
    });
  }
  var chips =
    gr.groups
      .map(function (list, i) {
        return list
          ? '<button data-act="pb-grp" data-k="g" data-i="' +
              i +
              '" class="' +
              (pbAllIn(here(list)) ? 'on' : '') +
              '">第' +
              (i + 1) +
              '组</button>'
          : '';
      })
      .join('') +
    (gr.side.length
      ? '<button data-act="pb-grp" data-k="s" class="' +
        (pbAllIn(here(gr.side)) ? 'on' : '') +
        '">讲台边</button>'
      : '');
  var rows =
    '<select class="form-select pb-row" data-chg="pb-row" aria-label="按排选"><option value="">按排选</option>' +
    gr.rows
      .map(function (list, i) {
        return list ? '<option value="' + i + '">第 ' + (i + 1) + ' 排</option>' : '';
      })
      .join('') +
    '</select>';
  return (
    '<div class="subbar pb-bar flex-wrap"><span class="pb-n text-nowrap">' +
    (n ? '已选 <b>' + n + '</b> 人' : '点学生选中，或按组选') +
    '</span><div class="chips pb-chips gap-1">' +
    chips +
    '</div>' +
    rows +
    '<button class="btn btn-sm btn-ghost" data-act="pb-all">全选</button>' +
    (n ? '<button class="btn btn-sm btn-ghost" data-act="pb-clear">清空</button>' : '') +
    '<button class="btn btn-sm btn-primary" data-act="pb-give"' +
    (n ? '' : ' disabled') +
    '>' +
    ICON.star +
    '加减分' +
    (n ? ' · ' + n + ' 人' : '') +
    '</button>' +
    pbUndoBtn(c) +
    '<button class="btn btn-sm btn-light" data-act="pb-off">完成</button></div>'
  );
}
function pbRefresh() {
  drawScene();
  renderDock();
}
function pbToggle(sid) {
  if (PB.picked[sid]) delete PB.picked[sid];
  else PB.picked[sid] = 1;
  pbRefresh();
}
function pbSet(list) {
  // 这一组已经全选了就取消，否则全部选上
  var c = curCls(),
    away = pbAway(c);
  list = list.filter(function (sid) {
    return away[sid] !== 'leave' && away[sid] !== 'absent';
  });
  var all = pbAllIn(list);
  list.forEach(function (sid) {
    if (all) delete PB.picked[sid];
    else PB.picked[sid] = 1;
  });
  pbRefresh();
}
UI.act['pb-on'] = function () {
  PB.on = true;
  PB.picked = {};
  pbRefresh();
};
UI.act['pb-off'] = function () {
  pbReset();
  UI.closePop();
  pbRefresh();
};
UI.act['pb-clear'] = function () {
  PB.picked = {};
  UI.closePop();
  pbRefresh();
};
UI.act['pb-all'] = function () {
  var c = curCls();
  pbSet(
    c.students.map(function (s) {
      return s.id;
    }),
  );
};
UI.act['pb-grp'] = function (el) {
  var gr = ptGroupsOf(curCls());
  pbSet(el.getAttribute('data-k') === 's' ? gr.side : gr.groups[+el.getAttribute('data-i')] || []);
};
UI.chg['pb-row'] = function (el) {
  if (el.value === '') return;
  var gr = ptGroupsOf(curCls());
  pbSet(gr.rows[+el.value] || []);
};
UI.act['pb-give'] = function (el) {
  var ids = Object.keys(PB.picked).filter(function (sid) {
    return stuById(sid);
  });
  if (!ids.length) return;
  var bar = el.closest('.subbar') || el,
    r = el.getBoundingClientRect(),
    top = bar.getBoundingClientRect().top; // 弹在整条工具栏上方，不挡住按组选
  var h =
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">已选 ' +
    ids.length +
    ' 人<span class="muted fw-normal ms-auto" style="font-size:12px">每人加减同样的分</span></div>' +
    '<div class="pb-who d-flex flex-wrap">' +
    ids
      .slice(0, 14)
      .map(function (sid) {
        var s = stuById(sid);
        return '<span>' + stuAva(s, 20) + stuNmH(s) + '</span>';
      })
      .join('') +
    (ids.length > 14 ? '<span class="muted">等 ' + ids.length + ' 人</span>' : '') +
    '</div>' +
    '<div class="chips">' +
    S.settings.reasons
      .map(function (x) {
        return (
          '<button class="' +
          (x.d > 0 ? 'plus' : 'minus') +
          '" data-act="pb-add" data-d="' +
          x.d +
          '" data-r="' +
          esc(x.t) +
          '">' +
          esc(x.t) +
          ' ' +
          (x.d > 0 ? '+' : '') +
          x.d +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="d-flex align-items-center" style="gap:6px;margin-top:10px"><input class="form-control" id="pbCustom" placeholder="自定义理由，如：小组展示" style="height:30px;font-size:12.5px"><input class="form-control num" id="pbN" value="1" style="width:46px;height:30px;font-size:12.5px;text-align:center" aria-label="分值" inputmode="numeric">' +
    '<button class="btn btn-xs btn-primary" data-act="pb-custom" data-s="1">加分</button><button class="btn btn-xs btn-light" data-act="pb-custom" data-s="-1">扣分</button></div>';
  UI.pop(h, r.left + r.width / 2, top + 6);
};
function pbApply(d, why) {
  var c = curCls(),
    ids = Object.keys(PB.picked).filter(function (sid) {
      return stuById(sid);
    });
  if (!ids.length || !d) return;
  var now = Date.now(),
    made = [];
  ids.forEach(function (sid) {
    var p = { id: uid('p'), cid: c.id, sid: sid, d: d, r: why, t: now };
    collections.points.prepend(p);
    made.push(p.id);
  });
  PB.last = { ids: made, cid: c.id, n: ids.length, label: why + ' ' + (d > 0 ? '+' : '') + d };
  PB.picked = {};
  save();
  UI.closePop();
  drawScene();
  renderDock();
  Cls.renderRail();
  ids.forEach(function (sid) {
    floatAt(sid, (d > 0 ? '+' : '') + d, d > 0 ? '#1d9a57' : '#e5483b');
  });
  UI.toast('已给 ' + ids.length + ' 人各 ' + (d > 0 ? '+' : '') + d + '（' + why + '）');
}
UI.act['pb-add'] = function (el) {
  pbApply(+el.getAttribute('data-d'), el.getAttribute('data-r'));
};
UI.act['pb-custom'] = function (el) {
  var sign = +el.getAttribute('data-s'),
    n = Math.abs(parseInt(($('#pbN') || {}).value, 10) || 1);
  n = Math.min(n, 20);
  var why = (($('#pbCustom') || {}).value || '').trim() || (sign > 0 ? '表现好' : '需改进');
  pbApply(sign * n, why);
};
UI.act['pb-undo'] = function () {
  var L = PB.last;
  if (!L) return;
  var gone = {};
  L.ids.forEach(function (id) {
    gone[id] = 1;
  });
  collections.points.removeWhere((p) => gone[p.id]);
  PB.last = null;
  save();
  UI.closePop();
  drawScene();
  renderDock();
  Cls.renderRail();
  UI.toast('已撤销：' + L.label + (L.n > 1 ? ' × ' + L.n + ' 人' : ''));
};

UI.isPicking = () => Cls.picking;

export { switchCls, Cls, renderClsBar, renderDock, drawScene, weekStars, seatName, viewFlip, pushSeatUndo, setView };
