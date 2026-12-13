import { S, CACHE } from './session.js';
import { clsById, dow7, addDays, clsOfStu, studentsOf } from './classes.js';
import { parseDate, todayStr, sum, avg } from '../utils/common.js';
/* ---------- 课表 ---------- */
function timeMin(t) {
  var p = String(t || '').split(':');
  return (+p[0] || 0) * 60 + (+p[1] || 0);
}
function nowMin() {
  var d = new Date();
  return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
}
function periodById(pid) {
  var ps = S.settings.periods;
  for (var i = 0; i < ps.length; i++) if (ps[i].id === pid) return ps[i];
  return null;
}
function slotTitle(sl) {
  if (!sl) return '';
  var c = sl.cid ? clsById(sl.cid) : null;
  return c ? c.name : sl.note || sl.kind || '其他';
}
/* 某一天的课：每周固定课表 + 当天的调课 / 停课 */
function lessonsOn(ds, st) {
  st = st || S;
  var d = parseDate(ds);
  if (!d) return [];
  var w = dow7(d),
    out = [];
  var ch = st.changes.filter(function (c) {
    return c.date === ds;
  });
  var off = null;
  ch.forEach(function (c) {
    if (c.pid === '*') off = c;
  });
  st.settings.periods.forEach(function (p) {
    var base = w <= st.settings.days ? st.tt[w + '|' + p.id] || null : null;
    var c = null;
    ch.forEach(function (x) {
      if (x.pid === p.id) c = x;
    });
    var slot = base,
      changed = false,
      cancelled = false;
    if (c) {
      changed = true;
      if (c.act === 'cancel') {
        cancelled = !!base;
        slot = null;
      } else slot = { cid: c.cid || '', kind: c.kind || '正课', room: c.room || '', note: c.note || '' };
    }
    if (off) {
      if (slot) cancelled = true;
      slot = null;
      changed = true;
    }
    if (slot || cancelled)
      out.push({
        p: p,
        pid: p.id,
        ds: ds,
        slot: slot,
        base: base,
        change: c,
        off: off,
        changed: changed,
        cancelled: cancelled,
      });
  });
  return out;
}
function activeOn(ds) {
  return lessonsOn(ds).filter(function (e) {
    return e.slot;
  });
}
function lessonState(e) {
  var t = todayStr();
  if (e.ds < t) return 'past';
  if (e.ds > t) return 'future';
  var n = nowMin();
  if (n >= timeMin(e.p.end)) return 'past';
  if (n >= timeMin(e.p.start)) return 'now';
  return 'future';
}
function currentLesson(cid) {
  var list = activeOn(todayStr());
  for (var i = 0; i < list.length; i++)
    if (lessonState(list[i]) === 'now' && (!cid || list[i].slot.cid === cid)) return list[i];
  return null;
}
function nextLesson(cid, teachOnly) {
  var t = todayStr();
  for (var k = 0; k < 21; k++) {
    var ds = addDays(t, k),
      list = activeOn(ds);
    for (var i = 0; i < list.length; i++) {
      var e = list[i];
      if (cid && e.slot.cid !== cid) continue;
      if (teachOnly && !e.slot.cid) continue;
      if (lessonState(e) === 'future') return e;
    }
  }
  return null;
}
function nextSchoolDay() {
  var t = todayStr();
  for (var k = 1; k < 15; k++) {
    var ds = addDays(t, k);
    if (activeOn(ds).length) return ds;
  }
  return null;
}
function weeklyCount(cid, kind) {
  var n = 0;
  Object.keys(S.tt).forEach(function (k) {
    var d = +k.split('|')[0],
      sl = S.tt[k];
    if (
      d <= S.settings.days &&
      sl &&
      sl.cid === cid &&
      (!kind || sl.kind === kind) &&
      periodById(k.split('|')[1])
    )
      n++;
  });
  return n;
}
function lessonsHeld(cid) {
  var key = 'held' + cid;
  if (CACHE[key] !== undefined) return CACHE[key];
  var n = 0,
    t = todayStr(),
    start = S.settings.termStart;
  if (!parseDate(start)) return 0;
  for (var ds = start; ds <= t; ds = addDays(ds, 1)) {
    lessonsOn(ds).forEach(function (e) {
      if (e.slot && e.slot.cid === cid && e.slot.kind === '正课' && lessonState(e) === 'past') n++;
    });
  }
  CACHE[key] = n;
  return n;
}

/* ---------- 教学进度 ---------- */
function progOf(cid) {
  var p = S.prog[cid] || {},
    r = { done: 0, n: S.units.length, hrs: 0, total: 0, cur: null, next: null, last: null, map: p };
  var lastDate = '';
  S.units.forEach(function (u) {
    r.total += +u.hours || 0;
    if (p[u.id]) {
      r.done++;
      r.hrs += +u.hours || 0;
      if (p[u.id] >= lastDate) {
        lastDate = p[u.id];
        r.last = u;
      }
    } else if (!r.cur) r.cur = u;
    else if (!r.next) r.next = u;
  });
  return r;
}
function paceOf(cid) {
  var held = lessonsHeld(cid),
    pr = progOf(cid);
  if (!pr.n || !held) return { held: held, exp: 0, diff: null, t: '', tone: 'gray' };
  var cum = 0,
    exp = 0;
  S.units.forEach(function (u) {
    cum += +u.hours || 0;
    if (cum <= held) exp++;
  });
  var diff = pr.done - exp;
  return {
    held: held,
    exp: exp,
    diff: diff,
    t: diff > 0 ? '快 ' + diff + ' 个课题' : diff < 0 ? '慢 ' + -diff + ' 个课题' : '进度正常',
    tone: diff > 0 ? 'blue' : diff < 0 ? 'amber' : 'green',
  };
}

/* ---------- 作业 ---------- */
function hwOf(cid) {
  return S.hw
    .filter(function (h) {
      return h.cid === cid;
    })
    .sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ct || 0) - (a.ct || 0);
    });
}
function hwById(id) {
  for (var i = 0; i < S.hw.length; i++) if (S.hw[i].id === id) return S.hw[i];
  return null;
}
function hwCount(h) {
  var c = clsById(h.cid),
    r = { ok: 0, good: 0, redo: 0, miss: 0, none: 0, total: 0 };
  if (!c) return r;
  c.students.forEach(function (s) {
    var v = h.st[s.id];
    r.total++;
    if (v && r[v] !== undefined) r[v]++;
    else r.none++;
  });
  r.sub = r.ok + r.good + r.redo;
  r.checked = r.total - r.none;
  r.rate = r.checked ? r.sub / r.checked : null;
  return r;
}
function hwStatsStu(sid) {
  var c = clsOfStu(sid),
    r = { n: 0, ok: 0, good: 0, redo: 0, miss: 0 };
  if (!c) return r;
  if (!CACHE.homework) {
    const byClass = new Map();
    for (const item of S.hw) {
      if (!byClass.has(item.cid)) byClass.set(item.cid, []);
      byClass.get(item.cid).push(item);
    }
    CACHE.homework = byClass;
  }
  (CACHE.homework.get(c.id) || []).forEach(function (h) {
    var v = h.st[sid];
    if (!v) return;
    r.n++;
    r[v]++;
  });
  r.rate = r.n ? (r.ok + r.good + r.redo) / r.n : null;
  return r;
}

/* ---------- 成绩 ---------- */
function examById(id) {
  for (var i = 0; i < S.exams.length; i++) if (S.exams[i].id === id) return S.exams[i];
  return null;
}
/* 我教的科目的考试（只录其他科目的班主任班考试不算在内） */
function examsSorted(cid) {
  return S.exams
    .filter(function (e) {
      return e.own !== false && (!cid || e.cids.indexOf(cid) >= 0);
    })
    .sort(function (a, b) {
      return a.date < b.date ? -1 : a.date > b.date ? 1 : 0;
    });
}
/* 「最近一次」「上一次」都只算已经录了成绩的考试：提前建好、还没考的考试不会让各处的成绩变成空白 */
function latestExam(cid) {
  var e = examsSorted(cid);
  for (var i = e.length - 1; i >= 0; i--) if (exStats(e[i], cid).n) return e[i];
  return null;
}
function prevExam(ex, cid) {
  var list = examsSorted(cid).filter(function (e) {
    return (
      e === ex ||
      e.cids.some(function (c) {
        return ex.cids.indexOf(c) >= 0;
      })
    );
  });
  for (var i = list.indexOf(ex) - 1; i >= 0; i--) if (exStats(list[i], cid).n) return list[i];
  return null;
}
function exFull(ex) {
  return sum(
    ex.parts.map(function (p) {
      return p.full;
    }),
  );
}
function multiPart(ex) {
  return ex.parts.length > 1;
}
function thrLine(full, k) {
  return (full * S.settings.thr[k]) / 100;
}
function stuTotal(ex, sid) {
  var row = ex.scores[sid];
  if (!row) return null;
  var t = 0,
    n = 0;
  ex.parts.forEach(function (p) {
    var v = row[p.name];
    if (typeof v === 'number') {
      t += v;
      n++;
    }
  });
  return n ? t : null;
}
function stuAbsent(ex, sid) {
  var row = ex.scores[sid];
  if (!row) return false;
  return ex.parts.every(function (p) {
    return row[p.name] === null;
  });
}
/* 一次考试的全部排名：年级（所选班级合并）名次 rank + 班内名次 crank */
function rankInfo(ex) {
  if (!ex) return { rows: [], m: {}, n: 0, cn: {} };
  var key = 'rk' + ex.id;
  if (CACHE[key]) return CACHE[key];
  var rows = [];
  ex.cids.forEach(function (cid) {
    studentsOf(cid).forEach(function (s) {
      var t = stuTotal(ex, s.id);
      if (t !== null) rows.push({ sid: s.id, cid: cid, total: t, subs: ex.scores[s.id] || {} });
    });
  });
  rows.sort(function (a, b) {
    return b.total - a.total;
  });
  var last = null,
    lr = 0,
    m = {},
    cn = {},
    cl = {};
  rows.forEach(function (r, i) {
    if (r.total !== last) {
      lr = i + 1;
      last = r.total;
    }
    r.rank = lr;
    var c = cl[r.cid] || (cl[r.cid] = { last: null, lr: 0, n: 0 });
    if (r.total !== c.last) {
      c.lr = c.n + 1;
      c.last = r.total;
    }
    c.n++;
    r.crank = c.lr;
    m[r.sid] = r;
  });
  Object.keys(cl).forEach(function (k) {
    cn[k] = cl[k].n;
  });
  var res = { rows: rows, m: m, n: rows.length, cn: cn };
  CACHE[key] = res;
  return res;
}
function exStats(ex, cid) {
  var key = 'st' + ex.id + '|' + (cid || '');
  if (CACHE[key]) return CACHE[key];
  var ri = rankInfo(ex),
    full = exFull(ex);
  var rows = ri.rows.filter(function (r) {
    return !cid || r.cid === cid;
  });
  var tot = rows.map(function (r) {
    return r.total;
  });
  var cids = cid ? [cid] : ex.cids,
    absent = 0,
    expected = 0;
  cids.forEach(function (c) {
    studentsOf(c).forEach(function (s) {
      expected++;
      if (stuAbsent(ex, s.id)) absent++;
    });
  });
  var res = { ex: ex, cid: cid, full: full, n: rows.length, rows: rows, absent: absent, expected: expected };
  res.parts = ex.parts.map(function (p) {
    var vals = [];
    rows.forEach(function (r) {
      var v = r.subs[p.name];
      if (typeof v === 'number') vals.push(v);
    });
    var a = vals.length ? avg(vals) : null;
    return {
      name: p.name,
      full: p.full,
      n: vals.length,
      avg: a,
      rate: a === null ? null : a / p.full,
      max: vals.length ? Math.max.apply(null, vals) : null,
      min: vals.length ? Math.min.apply(null, vals) : null,
      zero: vals.filter(function (v) {
        return v === 0;
      }).length,
    };
  });
  if (rows.length) {
    res.avg = avg(tot);
    res.max = Math.max.apply(null, tot);
    res.min = Math.min.apply(null, tot);
    res.rate = res.avg / full;
    res.pass =
      tot.filter(function (v) {
        return v >= thrLine(full, 'pass');
      }).length / rows.length;
    res.good =
      tot.filter(function (v) {
        return v >= thrLine(full, 'good');
      }).length / rows.length;
    res.low =
      tot.filter(function (v) {
        return v < thrLine(full, 'low');
      }).length / rows.length;
    res.sd = Math.sqrt(
      avg(
        tot.map(function (v) {
          return (v - res.avg) * (v - res.avg);
        }),
      ),
    );
    res.top = rows[0];
  }
  CACHE[key] = res;
  return res;
}
function entryProgress(ex, cid) {
  var n = 0,
    total = 0;
  (cid ? [cid] : ex.cids).forEach(function (c) {
    studentsOf(c).forEach(function (st) {
      total++;
      var row = ex.scores[st.id];
      if (
        row &&
        ex.parts.every(function (p) {
          return row[p.name] !== undefined && row[p.name] !== '';
        })
      )
        n++;
    });
  });
  return { n: n, total: total };
}
function stuTrend(sid) {
  var c = clsOfStu(sid);
  if (!c) return [];
  return examsSorted(c.id).map(function (ex) {
    var ri = rankInfo(ex),
      r = ri.m[sid],
      full = exFull(ex),
      cs = exStats(ex, c.id),
      gs = exStats(ex);
    return {
      ex: ex,
      total: r ? r.total : null,
      rate: r ? r.total / full : null,
      rank: r ? r.rank : null,
      n: ri.n,
      crank: r ? r.crank : null,
      cn: ri.cn[c.id] || 0,
      clsRate: cs.rate,
      gradeRate: gs.rate,
      absent: stuAbsent(ex, sid),
    };
  });
}
/* 班级在平行班里的平均分名次 */
function clsRankIn(ex, cid) {
  var list = ex.cids
    .map(function (c) {
      var x = exStats(ex, c);
      return { cid: c, avg: x.n ? x.avg : -1 };
    })
    .sort(function (a, b) {
      return b.avg - a.avg;
    });
  for (var i = 0; i < list.length; i++) if (list[i].cid === cid) return { r: i + 1, n: list.length };
  return null;
}

export {
  lessonsOn,
  exFull,
  stuTotal,
  stuAbsent,
  weeklyCount,
  nowMin,
  timeMin,
  progOf,
  latestExam,
  prevExam,
  rankInfo,
  currentLesson,
  hwOf,
  hwById,
  examsSorted,
  examById,
  nextLesson,
  hwStatsStu,
  activeOn,
  lessonState,
  hwCount,
  slotTitle,
  nextSchoolDay,
  paceOf,
  exStats,
  clsRankIn,
  periodById,
  stuTrend,
  multiPart,
  thrLine,
  entryProgress,
};
