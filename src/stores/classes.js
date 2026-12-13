import { clamp, esc, parseDate, daysBetween, todayStr, fmtMD, WEEK } from '../utils/common.js';
import { S, CACHE } from './session.js';
var IDX = null;
function resetIndex() {
  IDX = null;
}
/* ---------- 桌椅排列（每个班单独设置） ---------- */
import { DESK_PER } from '../config/shared.js';
var MAX_GROUPS = { 1: 12, 2: 6, 3: 4 };
function normLayout(lo) {
  lo = lo && typeof lo === 'object' ? lo : {};
  var per = [1, 2, 3].indexOf(+lo.per) >= 0 ? +lo.per : 2;
  var sd = lo.side && typeof lo.side === 'object' ? lo.side : {};
  return {
    per: per,
    auto: lo.auto !== false,
    groups: clamp(+lo.groups || (per === 1 ? 8 : per === 3 ? 3 : 4), 1, MAX_GROUPS[per]),
    rows: clamp(+lo.rows || 6, 1, 12),
    order: lo.order === 'col' ? 'col' : 'row',
    side: { l: clamp(+sd.l || 0, 0, 2), r: clamp(+sd.r || 0, 0, 2) },
  };
}
/* 按人数自动算：每组几列、几排，尽量接近常见教室比例 */
function autoLayout(n, per) {
  var g;
  if (per === 1) g = clamp(Math.ceil(Math.sqrt(n * 1.2)), 4, 10);
  else if (per === 3) g = n > 54 ? 4 : n > 24 ? 3 : 2;
  else g = n > 72 ? 5 : n <= 24 ? 3 : 4;
  var rows = clamp(Math.ceil((n + 1) / (g * per)), 4, 10);
  while (rows * g * per < n && g < MAX_GROUPS[per]) g++;
  while (rows * g * per < n) rows++;
  return { groups: g, rows: rows };
}
/* 实际用来画教室的排列：自定义行数不够坐时自动加排，保证每个同学都有座位 */
function deskLayout(lo, n) {
  lo = normLayout(lo);
  var r = {
    per: lo.per,
    order: lo.order,
    auto: lo.auto,
    groups: lo.groups,
    rows: lo.rows,
    added: 0,
    side: lo.side,
  };
  if (lo.auto) {
    var a = autoLayout(n, lo.per);
    r.groups = a.groups;
    r.rows = a.rows;
  } else {
    var need = Math.ceil(n / (r.groups * r.per));
    if (need > r.rows) {
      r.added = need - r.rows;
      r.rows = need;
    }
  }
  r.cols = r.groups * r.per;
  r.cap = r.rows * r.cols;
  return r;
}
/* 入座顺序：row = 按学号从第一排开始横着排；col = 一组一组从前往后竖着排 */
function seatKeys(lay) {
  var keys = [],
    r,
    g,
    s;
  if (lay.order === 'col') {
    for (g = 0; g < lay.groups; g++)
      for (r = 0; r < lay.rows; r++) for (s = 0; s < lay.per; s++) keys.push(r + '-' + (g * lay.per + s));
  } else {
    for (r = 0; r < lay.rows; r++) for (g = 0; g < lay.cols; g++) keys.push(r + '-' + g);
  }
  return keys;
}

function sideKeys(lay) {
  var o = [],
    sd = lay.side || { l: 0, r: 0 },
    i;
  for (i = 0; i < sd.l; i++) o.push('L' + i);
  for (i = 0; i < sd.r; i++) o.push('R' + i);
  return o;
}
/* 谁坐哪：c.seats 里记着拖动调整过的位置；没调整过的按学号依次坐空着的课桌（讲台两边只放拖过去的同学） */
function seatAssign(c, lay) {
  var m = {},
    of = {},
    grid = seatKeys(lay),
    valid = {},
    pins = (c && c.seats) || {},
    rest = [];
  grid.concat(sideKeys(lay)).forEach(function (k) {
    valid[k] = 1;
  });
  (c ? c.students.slice().sort(byNo) : []).forEach(function (s) {
    var k = pins[s.id];
    if (k && valid[k] && !m[k]) {
      m[k] = s;
      of[s.id] = k;
    } else rest.push(s);
  });
  var gi = 0;
  rest.forEach(function (s) {
    while (gi < grid.length && m[grid[gi]]) gi++;
    if (gi < grid.length) {
      m[grid[gi]] = s;
      of[s.id] = grid[gi];
      gi++;
    }
  });
  return { m: m, of: of };
}
function sameGrid(a, b) {
  a = normLayout(a);
  b = normLayout(b);
  return (
    a.per === b.per &&
    a.auto === b.auto &&
    a.order === b.order &&
    (a.auto || (a.groups === b.groups && a.rows === b.rows))
  );
}

/* ---------- 查询：班级与学生 ---------- */
function idx() {
  if (IDX) return IDX;
  var m = {},
    all = [],
    byName = {};
  S.classes.forEach(function (c) {
    c.students.forEach(function (s) {
      m[s.id] = { s: s, c: c };
      all.push(s);
      (byName[s.name] || (byName[s.name] = [])).push(s);
    });
  });
  IDX = { m: m, all: all, dup: dupTags(byName, m) };
  return IDX;
}
/* 重名：同名的同学各自带一个区分标记（学号；学号也撞了就加班级），界面、AI 资料都用它，保证两个人的数据不会被当成一个人 */
function dupTags(byName, m) {
  var dup = {};
  Object.keys(byName).forEach(function (n) {
    var g = byName[n];
    if (g.length < 2) return;
    var byNo = function (s) {
        return s.no ? s.no + '号' : '';
      },
      byCls = function (s) {
        return m[s.id].c.name + (s.no ? ' ' + s.no + '号' : '');
      };
    function uniq(f) {
      var seen = {};
      return g.every(function (s) {
        var k = f(s);
        if (!k || seen[k]) return false;
        seen[k] = 1;
        return true;
      });
    }
    var f = uniq(byNo) ? byNo : uniq(byCls) ? byCls : null;
    g.forEach(function (s, i) {
      dup[s.id] = f ? f(s) : byCls(s) + ' #' + (i + 1);
    });
  });
  return dup;
}
function dupTag(s) {
  return s ? idx().dup[s.id] || '' : '';
}
function stuNm(s) {
  if (!s) return '';
  var t = dupTag(s);
  return t ? s.name + '（' + t + '）' : s.name;
}
function stuNmH(s) {
  if (!s) return '';
  var t = dupTag(s);
  return esc(s.name) + (t ? '<small class="dupno">' + esc(t) + '</small>' : '');
}
/* 课桌上地方小：同一个班里重名时，只标学号最后几位（能区分开为止） */
function deskTag(s, c) {
  if (!dupTag(s)) return '';
  var g = c.students.filter(function (x) {
    return x.name === s.name;
  });
  if (g.length < 2) return '';
  var nos = g.map(function (x) {
    return String(x.no || '');
  });
  if (
    nos.every(function (x) {
      return x;
    })
  ) {
    for (var k = 2; k <= 8; k++) {
      var tails = nos.map(function (x) {
        return x.slice(-k);
      });
      if (
        tails.every(function (t, i) {
          return tails.indexOf(t) === i;
        })
      )
        return String(s.no).slice(-k);
    }
  }
  return '#' + (g.indexOf(s) + 1);
}
function allStudents() {
  return idx().all;
}
function stuById(id) {
  var x = idx().m[id];
  return x ? x.s : null;
}
function clsOfStu(id) {
  var x = idx().m[id];
  return x ? x.c : null;
}
function clsById(id) {
  for (var i = 0; i < S.classes.length; i++) if (S.classes[i].id === id) return S.classes[i];
  return null;
}
function curCls() {
  var c = clsById(S.settings.cur);
  if (!c && S.classes.length) {
    c = S.classes[0];
    S.settings.cur = c.id;
  }
  return c || null;
}
function byNo(a, b) {
  return (
    String(a.no || '').localeCompare(String(b.no || ''), 'zh', { numeric: true }) ||
    a.name.localeCompare(b.name, 'zh')
  );
}
function studentsOf(cid) {
  var c = clsById(cid);
  return c ? c.students.slice().sort(byNo) : [];
}
function studentsByNo() {
  var out = [];
  S.classes.forEach(function (c) {
    out = out.concat(c.students.slice().sort(byNo));
  });
  return out;
}
function stuClsName(sid) {
  var c = clsOfStu(sid);
  return c ? c.name : '';
}
function pointsOf(sid) {
  if (!CACHE.points) {
    const totals = new Map();
    for (const { sid: id, d } of S.points) totals.set(id, (totals.get(id) ?? 0) + d);
    CACHE.points = totals;
  }
  return CACHE.points.get(sid) ?? 0;
}
function weekNo(ds) {
  var st = parseDate(S.settings.termStart);
  if (!st) return null;
  var n = ds ? parseDate(ds) : new Date();
  n = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  var d = daysBetween(st, n);
  if (d < 0) return null;
  return Math.floor(d / 7) + 1;
}
function countdownDays() {
  var d = parseDate(S.settings.countdown.date);
  if (!d) return null;
  var n = new Date();
  n = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  var v = daysBetween(n, d);
  return v < 0 ? null : v;
}
function addDays(ds, n) {
  var d = parseDate(ds);
  d.setDate(d.getDate() + n);
  return todayStr(d);
}
function dow7(d) {
  var x = d.getDay();
  return x === 0 ? 7 : x;
}
function dayLabel(ds) {
  var t = todayStr(),
    d = parseDate(ds);
  if (ds === t) return '今天';
  if (ds === addDays(t, 1)) return '明天';
  if (ds === addDays(t, -1)) return '昨天';
  var diff = daysBetween(parseDate(t), d);
  return (Math.abs(diff) <= 6 ? '' : fmtMD(ds) + ' ') + '周' + WEEK[d.getDay()];
}

export {
  resetIndex,
  clsOfStu,
  normLayout,
  deskLayout,
  seatAssign,
  addDays,
  clsById,
  dow7,
  studentsOf,
  stuById,
  byNo,
  curCls,
  stuNm,
  allStudents,
  stuClsName,
  countdownDays,
  deskTag,
  pointsOf,
  dayLabel,
  stuNmH,
  DESK_PER,
  weekNo,
  seatKeys,
  MAX_GROUPS,
  sameGrid,
  autoLayout,
  studentsByNo,
};
