import { UI, ICON, stuAva, downloadFile, toCSV } from '../components/shell.js';
import {
  clsById,
  addDays,
  dayLabel,
  countdownDays,
  dow7,
  stuNmH,
  studentsOf,
  deskLayout,
  seatAssign,
  byNo,
  curCls,
  clsOfStu,
  pointsOf,
} from '../stores/classes.js';
import {
  hrCls,
  isHr,
  ownName,
  setHr,
  classDay,
  cttFilled,
  periodState,
  periodShort,
  dutyOn,
  dutyHas,
  monthBirthdays,
  classNow,
  dutyOf,
  dutyDay,
  splitEven,
  attSum,
  ATT,
  attToday,
  hrLatest,
  hrRank,
  hrPrev,
  daysToBirthday,
  attOf,
  age,
  hrStats,
  hrFullExams,
  hrMulti,
} from '../stores/homeroom.js';
import { reindex, S, save } from '../stores/session.js';
import { Cls, renderClsBar, renderDock, drawScene, weekStars } from './classroom.js';
import { esc, todayStr, parseDate, WEEK, pad2, $, fmtMD, fmtNum, pct } from '../utils/common.js';
import { hwOf, timeMin, nowMin, progOf } from '../stores/teaching.js';
import { TT } from './timetable.js';
import { shortExam } from './students.js';
import { CH } from '../components/charts.js';
/* =========================================================
   班主任班 · 课堂页里的班主任功能：设为班主任班、考勤、黑板上的今日课程（按星期自动换、显示进度）、
   今日事项与值日、值日表、学生悬浮卡、右侧栏的出勤 / 生日 / 值日
   ========================================================= */

/* ---------- 设为 / 取消班主任班 ---------- */
UI.act['hr-toggle'] = function (el) {
  var c = clsById(el.getAttribute('data-cid'));
  if (!c) return;
  UI.hideCard();
  UI.closePop();
  var cur = hrCls();
  function done(msg) {
    reindex();
    UI.refreshSide();
    if (UI.page === 'class') {
      if (!isHr(c.id) && Cls.mode === 'att') Cls.mode = 'daily';
      Cls.view.fit = true;
      renderClsBar();
      renderDock();
      drawScene();
      Cls.renderRail();
    } else UI.rerender();
    UI.toast(msg);
  }
  if (isHr(c.id)) {
    UI.confirm(
      '取消班主任班',
      '「' +
        esc(c.name) +
        '」会变回普通任教班级，只显示你教的' +
        esc(ownName()) +
        '。<br>学生档案、考勤、全科成绩、班级课表和值日表都<b>不会删除</b>，再点「班主任」就能恢复。',
      '取消班主任班',
      function () {
        setHr('');
        UI.closeModal();
        done('已取消班主任班');
      },
    );
    return;
  }
  if (cur) {
    UI.confirm(
      '换班主任班',
      '把班主任班从「' +
        esc(cur.name) +
        '」换成「' +
        esc(c.name) +
        '」？<br>' +
        esc(cur.name) +
        ' 的档案、考勤和全科成绩都还在，换回来就能看到。',
      '换成 ' + esc(c.name),
      function () {
        setHr(c.id);
        UI.closeModal();
        done(c.name + ' 已设为班主任班');
      },
    );
    return;
  }
  setHr(c.id);
  done(c.name + ' 已设为班主任班：可以录各科成绩、管考勤、排值日了');
};
function hrBtnHTML(c) {
  var on = isHr(c.id);
  return (
    '<button class="hr-btn d-inline-flex align-items-center text-nowrap' +
    (on ? ' on' : '') +
    '" data-act="hr-toggle" data-cid="' +
    c.id +
    '" title="' +
    (on
      ? '这是你当班主任的班：所有科目的成绩、学生档案、考勤、值日都在这里管。点一下可以取消'
      : '设为你当班主任的班：可以管这个班所有科目的成绩、学生档案、考勤和值日') +
    '">' +
    ICON.flag +
    '<span>' +
    (on ? '班主任班' : '班主任') +
    '</span></button>'
  );
}

/* ---------- 黑板：今日课程（按星期自动换，显示进度）+ 今日事项 ---------- */
function hrLessonsForBoard(c) {
  var t = todayStr(),
    list = classDay(c.id, t),
    day = t;
  if (!list.length) {
    for (var k = 1; k < 10; k++) {
      var ds = addDays(t, k),
        l2 = classDay(c.id, ds);
      if (l2.length) {
        list = l2;
        day = ds;
        break;
      }
    }
  }
  return { day: day, list: list };
}
function hrBoardData(c) {
  var o = hrScreen(c),
    lb = hrLessonsForBoard(c),
    t = todayStr();
  if (cttFilled(c.id) && lb.list.length) {
    var done = lb.list.filter(function (e) {
      return periodState(e.p, e.ds) === 'past';
    }).length;
    var d = parseDate(lb.day);
    o.leftTitle = (lb.day === t ? '今日课程' : dayLabel(lb.day) + '的课') + ' · 周' + WEEK[d.getDay()];
    o.leftProg = lb.day === t ? done + '/' + lb.list.length : '';
    o.leftItems = lb.list.map(function (e) {
      return { t: periodShort(e.p.name) + ' ' + e.sub, st: periodState(e.p, e.ds), mine: e.mine };
    });
  } else if (S.settings.boardLeft) {
    o.leftTitle = '今日课程';
    o.leftLines = String(S.settings.boardLeft).split('\n');
  } else {
    o.leftTitle = '今日课程';
    o.leftLines = ['还没有排班级课表', '点这里，按星期排好', '每天自动换成当天的课'];
  }
  o.leftAct = 'ctt-open';
  var right = [],
    du = dutyOn(c.id, t);
  right.push(du.length ? dutyLine(du) : dutyHas(c.id) ? '今天没有安排值日' : '值日：还没排，点这里排');
  var hw = hwOf(c.id)[0];
  if (hw && hw.due && hw.due >= t) right.push(ownName() + '：' + hw.title);
  String(S.settings.hrNote || '')
    .split('\n')
    .forEach(function (l) {
      if (l.trim()) right.push(l.trim());
    });
  o.rightTitle = '今日事项';
  o.rightLines = right;
  o.rightAct = 'duty-open';
  o.lTitle = '本周之星';
  o.stars = weekStars(c);
  o.rTitle = '本月寿星';
  o.rColor = '#e5483b';
  o.bdays = monthBirthdays(c);
  return o;
}
/* 黑板一行大约 17 个字：名字放不下就写「等 N 人」 */
function dutyLine(du) {
  var t = '值日：',
    shown = 0;
  for (var i = 0; i < du.length; i++) {
    var rest = du.length - i - 1,
      add = (shown ? ' ' : '') + du[i].name,
      tail = rest ? ' 等' + du.length + '人' : '';
    if ((t + add + tail).length > 17 && shown) break;
    t += add;
    shown++;
  }
  return t + (shown < du.length ? ' 等' + du.length + '人' : '');
}
/* 智慧屏：计时 > 我在这个班上课 > 这个班正在上的课 > 倒计时 */
function hrScreen(c) {
  var st = S.settings,
    d = new Date();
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
  var now = classNow(c.id),
    list = classDay(c.id, todayStr());
  var sig = list
    .map(function (e) {
      return periodState(e.p, e.ds).charAt(0);
    })
    .join('');
  if (now) {
    var idx = -1;
    list.forEach(function (e, i) {
      if (e.pid === now.pid) idx = i;
    });
    var mins = Math.max(1, Math.ceil(timeMin(now.p.end) - nowMin())),
      nx = idx >= 0 ? list[idx + 1] : null;
    var pr = now.mine ? progOf(c.id) : null;
    return {
      kind: 'hr-now|' + now.pid + '|' + sig,
      screenTop: c.name + ' · ' + now.p.name + ' ' + now.sub,
      countText: '距下课',
      days: mins,
      unit: '分钟',
      screenBottom:
        pr && pr.cur
          ? '本节：' + pr.cur.name
          : nx
            ? '下节 ' + nx.sub + ' · ' + nx.p.start
            : now.p.start + ' – ' + now.p.end,
    };
  }
  var cd = countdownDays(),
    cdd = parseDate(st.countdown.date),
    nxt = null;
  for (var i = 0; i < list.length; i++)
    if (periodState(list[i].p, list[i].ds) === 'future') {
      nxt = list[i];
      break;
    }
  return {
    kind: 'hr-day|' + sig,
    screenTop: c.name + ' · ' + (d.getMonth() + 1) + '月' + d.getDate() + '日 星期' + WEEK[d.getDay()],
    countLabel: st.countdown.label || '考试',
    days: cd,
    unit: '天',
    screenBottom: nxt
      ? '下一节 ' + nxt.p.name + ' ' + nxt.sub + ' · ' + nxt.p.start
      : cd === null
        ? st.school || ''
        : cdd.getFullYear() + '年' + (cdd.getMonth() + 1) + '月' + cdd.getDate() + '日',
  };
}
UI.act['ctt-open'] = function () {
  TT.view = 'class';
  UI.go('timetable');
};

/* ---------- 值日表 ---------- */
var Duty = { cid: null, add: null };
UI.act['duty-open'] = function () {
  var c = hrCls();
  if (!c) return;
  Duty.cid = c.id;
  Duty.add = null;
  renderDutyModal(true);
};
function dutyBodyHTML() {
  var c = clsById(Duty.cid),
    days = S.settings.days,
    du = dutyOf(c.id),
    tw = dow7(new Date());
  var used = {};
  Object.keys(du).forEach(function (w) {
    (du[w] || []).forEach(function (sid) {
      used[sid] = (used[sid] || 0) + 1;
    });
  });
  var h =
    '<div class="duty-tools d-flex align-items-center flex-wrap"><span class="muted wb-caption">一键排：</span><button class="btn btn-xs btn-light" data-act="duty-auto" data-m="no">按学号分 ' +
    days +
    ' 组</button><button class="btn btn-xs btn-light" data-act="duty-auto" data-m="group">按座位小组</button><button class="btn btn-xs btn-light" data-act="duty-auto" data-m="rotate">整体往后轮一天</button><button class="btn btn-xs btn-ghost" data-act="duty-clear">清空</button><span class="grow"></span><span class="muted wb-text-xs">' +
    Object.keys(used).length +
    ' / ' +
    c.students.length +
    ' 人已安排</span></div>';
  h += '<div class="duty-grid d-grid" style="grid-template-columns:repeat(' + days + ',minmax(0,1fr))">';
  for (var w = 1; w <= days; w++) {
    var list = dutyDay(c.id, w);
    h +=
      '<div class="duty-col d-flex flex-column' +
      (w === tw ? ' today' : '') +
      '"><div class="duty-h d-flex align-items-center fw-bold mb-2">周' +
      WEEK[w % 7] +
      (w === tw
        ? '<span class="badge green" style="height:18px;font-size:11px;margin-left:6px">今天</span>'
        : '') +
      '<span class="muted num ms-auto" style="font-size:11.5px">' +
      list.length +
      ' 人</span></div>' +
      '<div class="duty-list d-flex flex-column">' +
      list
        .map(function (s, i) {
          return (
            '<span class="duty-chip d-flex align-items-center' +
            (i === 0 ? ' lead' : '') +
            '" title="' +
            (i === 0 ? '值日组长' : '') +
            '">' +
            stuAva(s, 20) +
            stuNmH(s) +
            '<button data-act="duty-del" data-w="' +
            w +
            '" data-sid="' +
            s.id +
            '" aria-label="移除">×</button></span>'
          );
        })
        .join('') +
      (Duty.add === w
        ? '<select class="form-select" data-chg="duty-add" data-w="' +
          w +
          '" style="height:30px;font-size:12.5px"><option value="">选一位同学</option>' +
          studentsOf(c.id)
            .filter(function (s) {
              return (du[w] || []).indexOf(s.id) < 0;
            })
            .map(function (s) {
              return (
                '<option value="' +
                s.id +
                '">' +
                esc(s.no + ' ' + s.name) +
                (used[s.id] ? '（已排）' : '') +
                '</option>'
              );
            })
            .join('') +
          '</select>'
        : '<button class="duty-add d-flex align-items-center justify-content-center gap-1" data-act="duty-plus" data-w="' + w + '">' + ICON.plus + '添加</button>') +
      '</div></div>';
  }
  h +=
    '</div><div class="muted" style="font-size:12px;margin-top:10px">每天第一位同学是值日组长。今天的值日名单会写在黑板「今日事项」和教室卫生角的值日牌上。</div>';
  return h;
}
function renderDutyModal(open) {
  var c = clsById(Duty.cid);
  if (!c) return;
  if (open)
    UI.modal({
      title: esc(c.name) + ' · 值日表',
      wide: true,
      body: '<div id="dutyBody">' + dutyBodyHTML() + '</div>',
      noFocus: true,
      onClose: function () {
        if (UI.page === 'class') {
          drawScene();
          Cls.renderRail();
        }
      },
      foot:
        '<button class="btn btn-light" data-act="duty-print">' +
        ICON.print +
        '打印值日表</button><button class="btn btn-primary" data-act="modal-close">好的</button>',
    });
  else {
    var b = $('#dutyBody');
    if (b) b.innerHTML = dutyBodyHTML();
  }
}
UI.act['duty-plus'] = function (el) {
  Duty.add = +el.getAttribute('data-w');
  renderDutyModal();
  var s = $('#dutyBody select');
  if (s) s.focus();
};
UI.chg['duty-add'] = function (el) {
  var w = +el.getAttribute('data-w'),
    sid = el.value;
  if (!sid) return;
  var du = dutyOf(Duty.cid);
  if (!du[w]) du[w] = [];
  if (du[w].indexOf(sid) < 0) du[w].push(sid);
  save();
  renderDutyModal();
  var s = $('#dutyBody select');
  if (s) s.focus();
};
UI.act['duty-del'] = function (el) {
  var w = +el.getAttribute('data-w'),
    sid = el.getAttribute('data-sid'),
    du = dutyOf(Duty.cid);
  du[w] = (du[w] || []).filter(function (x) {
    return x !== sid;
  });
  save();
  renderDutyModal();
};
UI.act['duty-clear'] = function () {
  S.duty[Duty.cid] = {};
  save();
  Duty.add = null;
  renderDutyModal();
};
UI.act['duty-auto'] = function (el) {
  var c = clsById(Duty.cid),
    m = el.getAttribute('data-m'),
    days = S.settings.days,
    du = {},
    w;
  if (m === 'rotate') {
    var old = dutyOf(c.id);
    for (w = 1; w <= days; w++) du[w] = (old[w === 1 ? days : w - 1] || []).slice();
  } else if (m === 'group') {
    var lay = deskLayout(c.layout, c.students.length),
      sm = seatAssign(c, lay),
      groups = {};
    c.students.forEach(function (s) {
      var k = sm.of[s.id];
      var g = !k
        ? 0
        : /^L/.test(k)
          ? 0
          : /^R/.test(k)
            ? lay.groups - 1
            : Math.floor(+k.split('-')[1] / lay.per);
      (groups[g] = groups[g] || []).push(s);
    });
    var keys = Object.keys(groups)
      .map(Number)
      .sort(function (a, b) {
        return a - b;
      });
    function rowOf(s) {
      var k = sm.of[s.id];
      return k && /-/.test(k) ? +k.split('-')[0] : -1;
    }
    keys.forEach(function (g) {
      groups[g].sort(function (a, b) {
        return rowOf(a) - rowOf(b) || byNo(a, b);
      });
    });
    for (w = 1; w <= days; w++) du[w] = [];
    if (keys.length === days)
      keys.forEach(function (g, i) {
        groups[g].forEach(function (s) {
          du[i + 1].push(s.id);
        });
      });
    else {
      // 组数和上课天数对不上：按座位一组一组从前往后排成一列，再平均切成每天一段，坐得近的同学还是同一天
      var order = [];
      keys.forEach(function (g) {
        order = order.concat(groups[g]);
      });
      var pp = splitEven(order, days);
      for (w = 1; w <= days; w++)
        du[w] = pp[w - 1].map(function (s) {
          return s.id;
        });
    }
  } else {
    var pl = splitEven(studentsOf(c.id), days);
    for (w = 1; w <= days; w++)
      du[w] = pl[w - 1].map(function (s) {
        return s.id;
      });
  }
  S.duty[c.id] = du;
  save();
  Duty.add = null;
  renderDutyModal();
  UI.toast(m === 'rotate' ? '已经往后轮了一天' : m === 'group' ? '已按座位小组排好' : '已按学号分好组');
};
UI.act['duty-print'] = function () {
  var c = clsById(Duty.cid),
    days = S.settings.days,
    mx = 0,
    cols = [];
  for (var w = 1; w <= days; w++) {
    var l = dutyDay(c.id, w);
    cols.push(l);
    mx = Math.max(mx, l.length);
  }
  var h =
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
    esc(c.name) +
    ' 值日表</title><style>body{font-family:"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;color:#171717}h1{font-size:20px;text-align:center;margin:0 0 4px}p{text-align:center;color:#777;margin:0 0 16px;font-size:12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cfcfcc;padding:9px 6px;text-align:center;font-size:14px}th{background:#f5f5f4}td.lead{font-weight:700}@media print{body{padding:0}}</style></head><body>';
  h +=
    '<h1>' +
    esc(c.name) +
    ' 值日表</h1><p>' +
    esc([S.settings.school, S.settings.term].filter(Boolean).join(' · ')) +
    ' · 每天第一位是值日组长</p><table><tr>';
  for (var d = 1; d <= days; d++) h += '<th>周' + WEEK[d % 7] + '</th>';
  h += '</tr>';
  for (var r = 0; r < mx; r++) {
    h += '<tr>';
    cols.forEach(function (l) {
      h += '<td' + (r === 0 ? ' class="lead"' : '') + '>' + (l[r] ? esc(l[r].name) : '') + '</td>';
    });
    h += '</tr>';
  }
  h += '</table><script>setTimeout(function(){window.print()},300)<\/script></body></html>';
  var win = window.open('', '_blank');
  if (!win) {
    UI.toast('浏览器拦截了新窗口，请允许弹出窗口');
    return;
  }
  win.document.write(h);
  win.document.close();
};

/* ---------- 考勤模式 ---------- */
function attCycle(sid) {
  var d = Cls.attDate || todayStr();
  if (!S.attendance[d]) S.attendance[d] = {};
  var cur = S.attendance[d][sid] || null,
    order = [null, 'leave', 'absent', 'late'];
  var nx = order[(order.indexOf(cur) + 1) % order.length];
  if (nx) S.attendance[d][sid] = nx;
  else delete S.attendance[d][sid];
  save();
}
function attDockHTML(c) {
  var r = attSum(c, Cls.attDate);
  return (
    '<div class="subbar"><input type="date" class="form-control" value="' +
    Cls.attDate +
    '" data-chg="att-date" aria-label="考勤日期"><span>应到 <b class="num">' +
    r.total +
    '</b> · 实到 <b class="num">' +
    r.present +
    '</b></span>' +
    '<span class="muted">请假 ' +
    r.leave +
    ' · 缺勤 ' +
    r.absent +
    ' · 迟到 ' +
    r.late +
    '</span><span class="muted">点学生切换：出勤 → 请假 → 缺勤 → 迟到</span>' +
    '<button class="btn btn-sm btn-light" data-act="att-clear">全部出勤</button><button class="btn btn-sm btn-light" data-act="att-export">导出本月</button></div>'
  );
}
UI.chg['att-date'] = function (el) {
  Cls.attDate = el.value || todayStr();
  renderDock();
  drawScene();
};
UI.act['att-clear'] = function () {
  var c = curCls();
  if (!c) return;
  var day = (S.attendance[Cls.attDate] = S.attendance[Cls.attDate] || {});
  c.students.forEach(function (s) {
    delete day[s.id];
  });
  save();
  renderDock();
  drawScene();
  Cls.renderRail();
  UI.toast('已标记为全部出勤');
};
UI.act['att-export'] = function () {
  var c = hrCls();
  if (!c) return;
  var d = parseDate(Cls.attDate) || new Date(),
    ym = d.getFullYear() + '-' + pad2(d.getMonth() + 1);
  var days = Object.keys(S.attendance)
    .filter(function (k) {
      return k.indexOf(ym) === 0;
    })
    .sort();
  var rows = [
    ['学号', '姓名']
      .concat(
        days.map(function (k) {
          return k.slice(5);
        }),
      )
      .concat(['请假', '缺勤', '迟到']),
  ];
  studentsOf(c.id).forEach(function (s) {
    var n = { leave: 0, absent: 0, late: 0 };
    var r = [s.no, s.name].concat(
      days.map(function (k) {
        var v = S.attendance[k][s.id];
        if (v) n[v]++;
        return v ? ATT[v].t : '';
      }),
    );
    rows.push(r.concat([n.leave, n.absent, n.late]));
  });
  downloadFile(c.name + '-考勤-' + ym + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
};

/* ---------- 班主任班学生的悬浮卡 ---------- */
function hrStuCardHTML(st) {
  var c = clsOfStu(st.id),
    a = attToday(st.id),
    lat = hrLatest(),
    ri = lat ? hrRank(lat) : null,
    pe = lat ? hrPrev(lat) : null,
    pri = pe ? hrRank(pe) : null;
  var r = ri && ri.m[st.id],
    ch = r && pri && pri.m[st.id] ? pri.m[st.id].rank - r.rank : null;
  var stTxt = a ? ATT[a].t : '在校',
    stColor =
      a === 'leave'
        ? 'var(--amber)'
        : a === 'absent'
          ? 'var(--red)'
          : a === 'late'
            ? 'var(--blue)'
            : 'var(--green)';
  var intro = [st.study, st.personality].filter(Boolean).join('；'),
    bd = parseDate(st.birthday),
    bdd = daysToBirthday(st),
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
    (st.role ? ' · ' + esc(st.role) : '') +
    '</div>' +
    '<div class="hc-status d-flex align-items-center gap-1"><i style="background:' +
    stColor +
    '"></i>' +
    stTxt +
    ' · ' +
    esc(c.name) +
    '</div></div></div>';
  if (intro)
    h += '<div class="hc-sec"><div class="hc-k">简介：</div><div class="hc-v">' + esc(intro) + '</div></div>';
  if (st.family || st.familyNote)
    h +=
      '<div class="hc-sec"><div class="hc-k">家庭：</div><div class="hc-v">' +
      esc([st.family, st.familyNote].filter(Boolean).join(' · ')) +
      '</div></div>';
  if (st.tags && st.tags.length)
    h +=
      '<div class="hc-sec"><div class="hc-k">标签：</div><div class="tags">' +
      st.tags
        .map(function (t) {
          return '<span class="badge">' + esc(t) + '</span>';
        })
        .join('') +
      '</div></div>';
  h +=
    '<div class="hc-stats d-grid text-center"><div><b>' +
    (r ? '#' + r.rank : '—') +
    (ch
      ? '<small class="' +
        (ch > 0 ? 'up' : 'dn') +
        '" style="font-size:11px;margin-left:2px">' +
        (ch > 0 ? '↑' + ch : '↓' + -ch) +
        '</small>'
      : '') +
    '</b><span>' +
    (lat ? esc(shortExam(lat.name)) + '总分' : '全科名次') +
    '</span></div>' +
    '<div><b>' +
    (pts > 0 ? '+' : '') +
    pts +
    '</b><span>积分</span></div>' +
    '<div><b>' +
    (bd ? bd.getMonth() + 1 + '/' + bd.getDate() : '—') +
    '</b><span>' +
    (bdd === 0 ? '今天生日' : '生日') +
    '</span></div></div>';
  h +=
    '<div class="hc-act d-flex"><button class="btn btn-sm btn-light" data-act="pt-quick" data-sid="' +
    st.id +
    '" data-d="1">+1 表扬</button><button class="btn btn-sm btn-primary" data-act="open-stu" data-sid="' +
    st.id +
    '">查看档案</button></div>';
  return h;
}

/* ---------- 右侧栏：出勤、生日、值日 ---------- */
function hrRailAtt(c) {
  var r = attSum(c, todayStr()),
    day = attOf(todayStr());
  var segs = r.total
    ? [
        ['#171717', r.present - r.late],
        ['#2f7ff0', r.late],
        ['#e89a0c', r.leave],
        ['#e5483b', r.absent],
      ]
    : [];
  var h =
    '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">' +
    esc(c.name) +
    ' · 今日出勤<button data-act="cls-mode" data-mode="att">去点名</button></div><div class="rail-big fw-bold">' +
    r.present +
    '<small>/ ' +
    r.total +
    ' 人</small></div>' +
    '<div class="attbar">' +
    segs
      .filter(function (s) {
        return s[1] > 0;
      })
      .map(function (s) {
        return '<i style="background:' + s[0] + ';flex:' + s[1] + '"></i>';
      })
      .join('') +
    '</div>' +
    '<div class="muted wb-text-xs">请假 ' +
    r.leave +
    ' · 缺勤 ' +
    r.absent +
    ' · 迟到 ' +
    r.late +
    '</div>';
  var off = c.students.filter(function (s) {
    return day[s.id];
  });
  if (off.length)
    h +=
      '<div class="mini-list d-flex flex-column">' +
      off
        .slice(0, 4)
        .map(function (s) {
          return (
            '<button class="mini-item d-flex align-items-center w-100 text-start" data-act="open-stu" data-sid="' +
            s.id +
            '">' +
            stuAva(s, 24) +
            '<span class="grow">' +
            stuNmH(s) +
            '</span><span class="badge ' +
            ATT[day[s.id]].tone +
            '">' +
            ATT[day[s.id]].t +
            '</span></button>'
          );
        })
        .join('') +
      '</div>';
  return h + '</div>';
}
function hrRailDuty(c) {
  var du = dutyOn(c.id, todayStr());
  return (
    '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">今日值日<button data-act="duty-open">值日表</button></div>' +
    (du.length
      ? '<div class="duty-mini d-flex flex-wrap">' +
        du
          .map(function (s, i) {
            return '<span' + (i === 0 ? ' class="lead" title="值日组长"' : '') + '>' + stuNmH(s) + '</span>';
          })
          .join('') +
        '</div>'
      : '<div class="muted mt-1" style="font-size:12.5px">' +
        (dutyHas(c.id) ? '今天没有安排值日' : '还没排值日 · <a href="#" data-act="duty-open">现在排</a>') +
        '</div>') +
    '</div>'
  );
}
function hrRailBirth(c) {
  var d = new Date(),
    bds = c.students
      .map(function (s) {
        return { s: s, d: daysToBirthday(s) };
      })
      .filter(function (x) {
        return x.d !== null && x.d <= 7;
      })
      .sort(function (a, b) {
        return a.d - b.d;
      });
  if (!bds.length) return '';
  return (
    '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">近 7 天生日</div><div class="mini-list d-flex flex-column">' +
    bds
      .slice(0, 4)
      .map(function (x) {
        var ag = age(x.s),
          nextAge = x.d === 0 ? ag : ag + 1;
        return (
          '<div class="mini-item d-flex align-items-center w-100 text-start">' +
          stuAva(x.s, 28) +
          '<span class="grow"><b class="fw-semibold">' +
          stuNmH(x.s) +
          '</b><br><span class="muted wb-text-xs">' +
          (x.d === 0
            ? '今天'
            : x.d === 1
              ? '明天'
              : fmtMD(x.s.birthday.replace(/^\d+/, d.getFullYear())) + ' · ' + x.d + ' 天后') +
          (nextAge ? ' · ' + nextAge + ' 岁' : '') +
          '</span></span>' +
          '<button class="btn btn-xs btn-light" data-act="ai-tpl" data-tpl="birthday" data-sid="' +
          x.s.id +
          '" title="让 AI 写一段生日祝福">' +
          ICON.cake +
          '祝福</button></div>'
        );
      })
      .join('') +
    '</div></div>'
  );
}
function hrRailExam(c) {
  var lat = hrLatest();
  if (!lat) return '';
  var es = hrStats(lat);
  if (!es.n) return '';
  var trend = hrFullExams()
    .filter(hrMulti)
    .map(function (e) {
      var x = hrStats(e);
      return x.rate === undefined ? null : x.rate * 100;
    });
  return (
    '<div class="rail-sec"><div class="rail-k mb-1 d-flex align-items-center justify-content-between">全科成绩<button data-act="go-analysis" data-exam="' +
    lat.id +
    '" data-cid="' +
    c.id +
    '" data-scope="hr">全科分析</button></div>' +
    '<div class="d-flex align-items-end justify-content-between gap-2"><div><div class="fw-semibold">' +
    esc(lat.name) +
    '</div><div class="rail-big fw-bold">' +
    fmtNum(es.avg, 1) +
    '<small>/ ' +
    es.full +
    ' 总分均分</small></div>' +
    '<div class="muted wb-text-xs">' +
    es.subs.length +
    ' 科 · 及格率 ' +
    pct(es.pass) +
    ' · 优秀率 ' +
    pct(es.good) +
    '</div></div>' +
    '<div title="历次全科平均得分率">' +
    CH.spark(trend, 92, 40, '#e5483b') +
    '</div></div></div>'
  );
}

export {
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
};
