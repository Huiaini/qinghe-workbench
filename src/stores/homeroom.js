import { S, save, reindex, CACHE } from './session.js';
import { clsById, clsOfStu, studentsOf, dow7, stuById } from './classes.js';
import { exFull, stuTotal, stuAbsent, weeklyCount, lessonsOn, nowMin, timeMin } from './teaching.js';
import { sum, avg, parseDate, daysBetween, todayStr } from '../utils/common.js';
/* =========================================================
   班主任 · 班主任班的全科成绩、学生档案、考勤、成长记录、班级课表、值日表；v1.1 数据迁移
   一个老师可以教好几个班，其中最多一个是「班主任班」（settings.hr）：
   - 班主任班：所有科目的成绩、完整学生档案、考勤、成长记录、班级课表、值日表
   - 其他班：只管自己教的科目（任课功能）
   考试只有一份：exam.parts 是我教的科目（各班都录），exam.subs / exam.ss 是只在班主任班录的其他科目
   ========================================================= */
var SUBJECT_PRESETS = {
  小学: [
    ['语文', 100],
    ['数学', 100],
    ['英语', 100],
    ['科学', 100],
    ['道法', 100],
  ],
  初中: [
    ['语文', 120],
    ['数学', 120],
    ['英语', 120],
    ['物理', 100],
    ['化学', 100],
    ['道法', 100],
    ['历史', 100],
    ['地理', 100],
    ['生物', 100],
  ],
  高中: [
    ['语文', 150],
    ['数学', 150],
    ['英语', 150],
    ['物理', 100],
    ['化学', 100],
    ['生物', 100],
    ['政治', 100],
    ['历史', 100],
    ['地理', 100],
  ],
};
var CTT_EXTRA = ['体育', '音乐', '美术', '信息', '班会', '自习', '劳动', '心理', '阅读'];
var FAMILY_TYPES = ['双亲家庭', '单亲家庭', '重组家庭', '隔代抚养', '父母在外务工', '其他'];
var RECORD_TYPES = ['表扬', '谈话', '家访', '获奖', '提醒', '其他'];
var ROLES = [
  '班长',
  '副班长',
  '学习委员',
  '纪律委员',
  '体育委员',
  '文艺委员',
  '劳动委员',
  '宣传委员',
  '心理委员',
  '语文课代表',
  '数学课代表',
  '英语课代表',
  '物理课代表',
  '化学课代表',
  '小组长',
];
var HR_TAGS = ['留守', '单亲', '近视', '过敏', '体育特长', '文艺特长', '心理关注', '困难帮扶'];
var ATT = {
  leave: { t: '请假', tone: 'amber' },
  absent: { t: '缺勤', tone: 'red' },
  late: { t: '迟到', tone: 'blue' },
};
function subjectsPreset(stage) {
  return (SUBJECT_PRESETS[stage] || SUBJECT_PRESETS['初中']).map(function (x) {
    return { name: x[0], full: x[1] };
  });
}

/* ---------- 班主任班 ---------- */
function hrCls() {
  return S.settings.hr ? clsById(S.settings.hr) : null;
}
function isHr(cid) {
  return !!cid && cid === S.settings.hr && !!clsById(cid);
}
function isHrStu(sid) {
  var c = clsOfStu(sid);
  return !!c && isHr(c.id);
}
function ownName() {
  return S.settings.teacher.subject || '本学科';
}
function setHr(cid) {
  S.settings.hr = cid || '';
  save();
  reindex();
}

/* ---------- 全科成绩（只算班主任班） ---------- */
function exOwn(ex) {
  return ex.own !== false;
}
function exHasHr(ex) {
  var h = S.settings.hr;
  return !!h && ex.cids.indexOf(h) >= 0;
}
function isHrFull(ex) {
  return exHasHr(ex) && (ex.subs || []).length > 0;
}
/* 全科科目：我教的科目（分项合计成一科）在前，其他科目在后 */
function hrSubs(ex) {
  var out = [];
  var me = ownName();
  if (exOwn(ex)) out.push({ name: me, full: exFull(ex), own: true });
  (ex.subs || []).forEach(function (s) {
    if (!exOwn(ex) || s.name !== me) out.push({ name: s.name, full: s.full });
  });
  return out;
}
function hrFull(ex) {
  return sum(
    hrSubs(ex).map(function (s) {
      return s.full;
    }),
  );
}
/* 返回分数；null = 缺考；undefined = 还没录 */
function hrVal(ex, sid, sub) {
  if (sub.own) {
    var t = stuTotal(ex, sid);
    if (t !== null) return t;
    return stuAbsent(ex, sid) ? null : undefined;
  }
  var r = ex.ss && ex.ss[sid];
  return r ? r[sub.name] : undefined;
}
function hrRow(ex, sid) {
  var o = {};
  hrSubs(ex).forEach(function (s) {
    o[s.name] = hrVal(ex, sid, s);
  });
  return o;
}
function hrTotalOf(ex, sid) {
  var t = 0,
    n = 0;
  hrSubs(ex).forEach(function (s) {
    var v = hrVal(ex, sid, s);
    if (typeof v === 'number') {
      t += v;
      n++;
    }
  });
  return n ? t : null;
}
function setSub(ex, sid, name, v) {
  if (!ex.ss) ex.ss = {};
  if (!ex.ss[sid]) ex.ss[sid] = {};
  if (v === undefined) delete ex.ss[sid][name];
  else ex.ss[sid][name] = v;
}
function byDate(a, b) {
  return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
}
/* 班主任班参加的全部考试（含只录其他科目的） */
function hrExams() {
  var h = S.settings.hr;
  if (!h) return [];
  return S.exams
    .filter(function (e) {
      return e.cids.indexOf(h) >= 0;
    })
    .sort(byDate);
}
/* 有多个科目的考试（期中、期末、月考），全科趋势和档案用这些 */
function hrFullExams() {
  return hrExams().filter(isHrFull);
}
/* 两科及以上才算「全科」考试：总分、班级名次、全科趋势只用这些；只考一科的（比如历史单元测）只按这一科看 */
function hrMulti(ex) {
  return hrSubs(ex).length >= 2;
}
function hrLatest() {
  var e = hrFullExams().filter(hrMulti);
  for (var i = e.length - 1; i >= 0; i--) if (hrStats(e[i]).n) return e[i];
  return null;
}
function hrPrev(ex) {
  var e = hrFullExams().filter(hrMulti);
  for (var i = e.indexOf(ex) - 1; i >= 0; i--) if (hrStats(e[i]).n) return e[i];
  return null;
}
/* 班主任班全科名次 */
function hrRank(ex) {
  if (!ex) return { rows: [], m: {}, n: 0 };
  var key = 'hr' + ex.id;
  if (CACHE[key]) return CACHE[key];
  var c = hrCls(),
    rows = [];
  if (c)
    studentsOf(c.id).forEach(function (s) {
      var t = hrTotalOf(ex, s.id);
      if (t !== null) rows.push({ sid: s.id, total: t, subs: hrRow(ex, s.id) });
    });
  rows.sort(function (a, b) {
    return b.total - a.total;
  });
  var last = null,
    lr = 0,
    m = {};
  rows.forEach(function (r, i) {
    if (r.total !== last) {
      lr = i + 1;
      last = r.total;
    }
    r.rank = lr;
    m[r.sid] = r;
  });
  var res = { rows: rows, m: m, n: rows.length };
  CACHE[key] = res;
  return res;
}
function hrSubStats(ex, sub) {
  var c = hrCls(),
    vals = [];
  if (c)
    c.students.forEach(function (s) {
      var v = hrVal(ex, s.id, sub);
      if (typeof v === 'number') vals.push(v);
    });
  var full = sub.full,
    thr = S.settings.thr;
  if (!vals.length) return { name: sub.name, full: full, own: sub.own, n: 0 };
  var a = avg(vals);
  return {
    name: sub.name,
    full: full,
    own: sub.own,
    n: vals.length,
    avg: a,
    rate: a / full,
    max: Math.max.apply(null, vals),
    min: Math.min.apply(null, vals),
    pass:
      vals.filter(function (v) {
        return v >= (full * thr.pass) / 100;
      }).length / vals.length,
    good:
      vals.filter(function (v) {
        return v >= (full * thr.good) / 100;
      }).length / vals.length,
    low: vals.filter(function (v) {
      return v < (full * thr.pass) / 100;
    }).length,
  };
}
function hrStats(ex) {
  if (!ex) return { n: 0, subs: [] };
  var key = 'hrs' + ex.id;
  if (CACHE[key]) return CACHE[key];
  var ri = hrRank(ex),
    full = hrFull(ex),
    tot = ri.rows.map(function (r) {
      return r.total;
    }),
    thr = S.settings.thr;
  var res = {
    ex: ex,
    full: full,
    n: ri.n,
    table: ri.rows,
    subs: hrSubs(ex).map(function (s) {
      return hrSubStats(ex, s);
    }),
  };
  if (tot.length) {
    res.avg = avg(tot);
    res.max = Math.max.apply(null, tot);
    res.min = Math.min.apply(null, tot);
    res.rate = res.avg / full;
    res.pass =
      tot.filter(function (v) {
        return v >= (full * thr.pass) / 100;
      }).length / tot.length;
    res.good =
      tot.filter(function (v) {
        return v >= (full * thr.good) / 100;
      }).length / tot.length;
    res.sd = Math.sqrt(
      avg(
        tot.map(function (v) {
          return (v - res.avg) * (v - res.avg);
        }),
      ),
    );
  }
  CACHE[key] = res;
  return res;
}
function hrTrend(sid) {
  return hrFullExams()
    .filter(hrMulti)
    .map(function (ex) {
      var ri = hrRank(ex),
        r = ri.m[sid],
        full = hrFull(ex),
        st = hrStats(ex);
      return {
        ex: ex,
        total: r ? r.total : null,
        rank: r ? r.rank : null,
        n: ri.n,
        rate: r ? r.total / full : null,
        clsRate: st.rate,
      };
    });
}
/* 两科及以上不及格 */
function hrFailCount(ex, sid) {
  var n = 0,
    thr = S.settings.thr.pass / 100;
  hrSubs(ex).forEach(function (s) {
    var v = hrVal(ex, sid, s);
    if (typeof v === 'number' && v < s.full * thr) n++;
  });
  return n;
}
function hrEntryProgress(ex) {
  var c = hrCls(),
    n = 0,
    total = 0;
  if (!c) return { n: 0, total: 0 };
  var subs = hrSubs(ex);
  c.students.forEach(function (s) {
    total++;
    if (
      subs.every(function (sb) {
        return hrVal(ex, s.id, sb) !== undefined;
      })
    )
      n++;
  });
  return { n: n, total: total };
}

/* ---------- 档案：生日、年龄 ---------- */
function age(st) {
  var b = parseDate(st.birthday);
  if (!b) return null;
  var n = new Date();
  var a = n.getFullYear() - b.getFullYear();
  if (n.getMonth() < b.getMonth() || (n.getMonth() === b.getMonth() && n.getDate() < b.getDate())) a--;
  return a;
}
function daysToBirthday(st) {
  var b = parseDate(st.birthday);
  if (!b) return null;
  var n = new Date();
  n = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  var next = new Date(n.getFullYear(), b.getMonth(), b.getDate());
  if (next < n) next = new Date(n.getFullYear() + 1, b.getMonth(), b.getDate());
  return daysBetween(n, next);
}
function monthBirthdays(c) {
  var mo = new Date().getMonth() + 1;
  return (c ? c.students : [])
    .map(function (s) {
      var b = parseDate(s.birthday);
      return b && b.getMonth() + 1 === mo ? { s: s, d: b.getDate() } : null;
    })
    .filter(Boolean)
    .sort(function (a, b) {
      return a.d - b.d;
    })
    .map(function (x) {
      return { name: x.s.name, date: mo + '月' + x.d + '日' };
    });
}

/* ---------- 考勤（班主任班） ---------- */
function attOf(ds) {
  return S.attendance[ds] || {};
}
function attToday(sid) {
  return attOf(todayStr())[sid] || null;
}
function attSum(c, ds) {
  var day = attOf(ds),
    r = { leave: 0, absent: 0, late: 0, total: c ? c.students.length : 0 };
  if (c)
    c.students.forEach(function (s) {
      var v = day[s.id];
      if (v && r[v] !== undefined) r[v]++;
    });
  r.present = r.total - r.leave - r.absent;
  return r;
}
function attStu(sid) {
  var r = { leave: 0, absent: 0, late: 0 };
  Object.keys(S.attendance).forEach(function (k) {
    var v = S.attendance[k][sid];
    if (v && r[v] !== undefined) r[v]++;
  });
  return r;
}

/* ---------- 班级课表（班主任班：每周固定，所有科目） ---------- */
function cttOf(cid) {
  if (!S.ctt[cid]) S.ctt[cid] = {};
  return S.ctt[cid];
}
/* 某个格子上什么课：我自己在这个班的正课自动算进来（标记 mine） */
function cttCell(cid, d, pid) {
  var my = S.tt[d + '|' + pid];
  if (my && my.cid === cid && my.kind === '正课') return { sub: ownName(), mine: true };
  var v = (S.ctt[cid] || {})[d + '|' + pid];
  return v ? { sub: v, mine: false } : null;
}
function cttFilled(cid) {
  return Object.keys(S.ctt[cid] || {}).length > 0 || weeklyCount(cid, '正课') > 0;
}
/* 某一天这个班的课，按作息顺序；全天停课（放假）的日子返回空 */
function classDay(cid, ds) {
  var d = parseDate(ds);
  if (!d) return [];
  var w = dow7(d);
  if (w > S.settings.days) return [];
  if (
    S.changes.some(function (c) {
      return c.date === ds && c.pid === '*';
    })
  )
    return [];
  var mine = {};
  lessonsOn(ds).forEach(function (e) {
    if (e.slot && e.slot.cid === cid && e.slot.kind === '正课') mine[e.pid] = 1;
  });
  var out = [];
  S.settings.periods.forEach(function (p) {
    var c = cttCell(cid, w, p.id);
    if (mine[p.id] && (!c || !c.mine)) c = { sub: ownName(), mine: true }; // 调课调来的我的课
    if (
      c &&
      c.mine &&
      !mine[p.id] &&
      lessonsOn(ds).some(function (e) {
        return e.pid === p.id && e.cancelled;
      })
    )
      c = null; // 我的这节被调走 / 停课
    if (c) out.push({ p: p, pid: p.id, ds: ds, sub: c.sub, mine: c.mine });
  });
  return out;
}
function periodState(p, ds) {
  var t = todayStr();
  if (ds < t) return 'past';
  if (ds > t) return 'future';
  var n = nowMin();
  if (n >= timeMin(p.end)) return 'past';
  if (n >= timeMin(p.start)) return 'now';
  return 'future';
}
function classNow(cid) {
  var l = classDay(cid, todayStr());
  for (var i = 0; i < l.length; i++) if (periodState(l[i].p, l[i].ds) === 'now') return l[i];
  return null;
}
/* 黑板上写的节次简称：第3节 → 3，早读 → 早，课后服务 → 服，晚自习2 → 晚2 */
function periodShort(name) {
  name = String(name || '');
  var m = /^第\s*(\d+)\s*节$/.exec(name);
  if (m) return m[1];
  if (/课后/.test(name)) return '课后';
  var d = /(\d+)$/.exec(name);
  if (/晚/.test(name)) return '晚' + (d ? d[1] : '');
  return name.length <= 2 ? name : name.slice(0, 2);
}

/* ---------- 值日表（班主任班：周一到周五各一组同学） ---------- */
function dutyOf(cid) {
  if (!S.duty[cid] || typeof S.duty[cid] !== 'object') S.duty[cid] = {};
  return S.duty[cid];
}
function dutyDay(cid, w) {
  return ((S.duty[cid] || {})[w] || []).map(stuById).filter(function (s) {
    return s && clsOfStu(s.id) && clsOfStu(s.id).id === cid;
  });
}
function dutyOn(cid, ds) {
  var d = parseDate(ds);
  return d ? dutyDay(cid, dow7(d)) : [];
}
/* 平均分成 n 段：46 人分 5 天 → 10、9、9、9、9 */
function splitEven(list, n) {
  var out = [],
    base = Math.floor(list.length / n),
    extra = list.length % n,
    i = 0;
  for (var k = 0; k < n; k++) {
    var len = base + (k < extra ? 1 : 0);
    out.push(list.slice(i, i + len));
    i += len;
  }
  return out;
}
function dutyHas(cid) {
  var d = S.duty[cid] || {};
  return Object.keys(d).some(function (k) {
    return (d[k] || []).length;
  });
}

export {
  subjectsPreset,
  splitEven,
  ownName,
  hrCls,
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
  isHrStu,
  hrSubs,
  setHr,
  classDay,
  cttFilled,
  periodState,
  periodShort,
  monthBirthdays,
  classNow,
  dutyOf,
  dutyDay,
  attSum,
  attToday,
  daysToBirthday,
  age,
  hrStats,
  hrFullExams,
  hrMulti,
  CTT_EXTRA,
  cttCell,
  cttOf,
  HR_TAGS,
  FAMILY_TYPES,
  ROLES,
  RECORD_TYPES,
  hrTrend,
  hrFull,
  hrVal,
  attStu,
  byDate,
  exOwn,
  hrEntryProgress,
  setSub,
  hrFailCount,
};
