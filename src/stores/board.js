import { clsById, stuById, addDays, dow7 } from './classes.js';
import {
  isHr,
  hrFullExams,
  hrMulti,
  hrStats,
  hrSubs,
  ownName,
  hrRank,
  hrPrev,
  hrFull,
  classDay,
  dutyOn,
  splitEven,
} from './homeroom.js';
import {
  examsSorted,
  exStats,
  examById,
  multiPart,
  prevExam,
  exFull,
  rankInfo,
  clsRankIn,
  timeMin,
} from './teaching.js';
import { S } from './session.js';
import { avg, parseDate, WEEK, todayStr, esc, fmtMD, pad2 } from '../utils/common.js';
import { CW } from '../courseware/registry.js';
import { kwLogs, KW_VISIT, KW_TALK, KW_WAYS } from './handbook.js';
/* ---------- 从成绩里取数 ---------- */
function hnF(v) {
  if (v === null || v === undefined || !isFinite(v)) return '';
  var r = Math.round(v * 10) / 10;
  return String(r);
}
/* 这个班能用的考试：班主任班先列全科的，再列我教的科目 */
function hnSources(cid) {
  var out = [],
    c = clsById(cid);
  if (!c) return out;
  if (isHr(cid))
    hrFullExams()
      .filter(hrMulti)
      .forEach(function (ex) {
        if (hrStats(ex).n)
          out.push({
            mode: 'hr',
            ex: ex.id,
            cid: cid,
            label: ex.name + '（全科 · ' + hrSubs(ex).length + ' 科）',
            date: ex.date,
          });
      });
  examsSorted(cid).forEach(function (ex) {
    if (exStats(ex, cid).n)
      out.push({ mode: 'own', ex: ex.id, cid: cid, label: ex.name + '（' + ownName() + '）', date: ex.date });
  });
  return out.sort(function (a, b) {
    return a.date < b.date ? 1 : a.date > b.date ? -1 : a.mode === 'hr' ? -1 : 1;
  });
}
function hnClassesWithData() {
  return S.classes.filter(function (c) {
    return hnSources(c.id).length;
  });
}
/* 一次考试 → 各模板要的数 */
function hnData(src) {
  var ex = src && examById(src.ex),
    c = src && clsById(src.cid);
  if (!ex || !c) return null;
  var D = { cid: c.id, cls: hnClsLabel(c), exam: ex.name, date: ex.date, mode: src.mode, own: ownName() },
    hr = src.mode === 'hr',
    thr = S.settings.thr;
  var rows,
    full,
    subs,
    prevEx,
    prevRows = {},
    prevFull = 0,
    hist = [];
  function nm(sid) {
    var s = stuById(sid);
    return s ? s.name : '';
  }
  if (hr) {
    var st = hrStats(ex);
    full = st.full;
    rows = hrRank(ex).rows.map(function (r) {
      return { sid: r.sid, name: nm(r.sid), total: r.total, subs: r.subs };
    });
    subs = st.subs
      .filter(function (s) {
        return s.n;
      })
      .map(function (s) {
        return { name: s.name, full: s.full, avg: s.avg, max: s.max };
      });
    prevEx = hrPrev(ex);
    if (prevEx) {
      prevFull = hrFull(prevEx);
      hrRank(prevEx).rows.forEach(function (r) {
        prevRows[r.sid] = r.total;
      });
    }
    hist = hrFullExams()
      .filter(hrMulti)
      .filter(function (e) {
        return (
          e.date < ex.date ||
          (e.date === ex.date && e !== ex && hrFullExams().indexOf(e) < hrFullExams().indexOf(ex))
        );
      })
      .map(function (e) {
        var m = {};
        hrRank(e).rows.forEach(function (r) {
          m[r.sid] = r.total;
        });
        return { full: hrFull(e), m: m };
      });
  } else {
    var es = exStats(ex, c.id);
    full = es.full;
    rows = es.rows.map(function (r) {
      return { sid: r.sid, name: nm(r.sid), total: r.total, subs: r.subs };
    });
    subs = multiPart(ex)
      ? es.parts
          .filter(function (p) {
            return p.n;
          })
          .map(function (p) {
            return { name: p.name, full: p.full, avg: p.avg, max: p.max, part: 1 };
          })
      : [];
    prevEx = prevExam(ex, c.id);
    if (prevEx) {
      prevFull = exFull(prevEx);
      rankInfo(prevEx).rows.forEach(function (r) {
        if (r.cid === c.id) prevRows[r.sid] = r.total;
      });
    }
    var list = examsSorted(c.id);
    hist = list
      .slice(0, Math.max(0, list.indexOf(ex)))
      .filter(function (e) {
        return exStats(e, c.id).n;
      })
      .map(function (e) {
        var m = {};
        rankInfo(e).rows.forEach(function (r) {
          if (r.cid === c.id) m[r.sid] = r.total;
        });
        return { full: exFull(e), m: m };
      });
    if (ex.cids.length > 1) {
      var rk = clsRankIn(ex, c.id),
        pr = prevEx ? clsRankIn(prevEx, c.id) : null;
      D.grade = {
        rank: rk.r,
        of: rk.n,
        prev: pr ? pr.r : '',
        mine: es.avg,
        all: exStats(ex).avg,
        basis: '以' + ownName() + '平均分排名（我教的 ' + rk.n + ' 个班）',
        bars: ex.cids
          .map(function (cc) {
            var x = exStats(ex, cc),
              cl = clsById(cc);
            return { name: cl ? cl.name : '', v: x.n ? hnF(x.avg) : '', me: cc === c.id };
          })
          .filter(function (b) {
            return b.v;
          }),
      };
    }
  }
  D.full = full;
  D.n = rows.length;
  D.subs = subs;
  var tot = rows.map(function (r) {
    return r.total;
  });
  D.avg = avg(tot);
  D.max = Math.max.apply(null, tot);
  D.min = Math.min.apply(null, tot);
  D.top = rows.filter(function (r) {
    return r.total === D.max;
  });
  D.rows = rows;
  /* 上一次：满分不一样就按比例折算 */
  var k = prevFull && Math.abs(prevFull - full) > 0.01 ? full / prevFull : 1;
  D.scaled = k !== 1;
  if (prevEx) {
    var pv = Object.keys(prevRows).map(function (sid) {
      return prevRows[sid] * k;
    });
    D.prevAvg = pv.length ? avg(pv) : null;
    D.prevName = prevEx.name;
    D.prog = rows
      .filter(function (r) {
        return prevRows[r.sid] !== undefined;
      })
      .map(function (r) {
        return {
          sid: r.sid,
          name: r.name,
          from: prevRows[r.sid] * k,
          to: r.total,
          d: r.total - prevRows[r.sid] * k,
        };
      })
      .filter(function (x) {
        return x.d > 0;
      })
      .sort(function (a, b) {
        return b.d - a.d;
      });
  } else D.prog = [];
  /* 各科第一 */
  D.subTop = subs
    .map(function (s) {
      var best = -1,
        who = [];
      rows.forEach(function (r) {
        var v = r.subs[s.name];
        if (typeof v !== 'number') return;
        if (v > best) {
          best = v;
          who = [r.name];
        } else if (v === best) who.push(r.name);
      });
      return { sub: s.name, score: best, names: who };
    })
    .filter(function (x) {
      return x.score >= 0;
    });
  if (!hr && !subs.length)
    D.subTop = [
      {
        sub: ownName(),
        score: D.max,
        names: D.top.map(function (r) {
          return r.name;
        }),
      },
    ];
  /* 突破之星：首次突破某个整数关口 > 连续进步 > 刷新个人纪录 */
  var step = full >= 250 ? 10 : 5,
    brk = [];
  rows.forEach(function (r) {
    var hs = hist
      .map(function (h) {
        return h.m[r.sid] === undefined ? null : h.m[r.sid] * (h.full ? full / h.full : 1);
      })
      .filter(function (v) {
        return v !== null;
      });
    if (!hs.length) return;
    var best = Math.max.apply(null, hs),
      t = r.total;
    if (!(t > best)) return;
    var T = Math.floor(t / step) * step,
      seq = hs.concat([t]),
      up = 0;
    for (var j = seq.length - 1; j > 0 && seq[j] > seq[j - 1]; j--) up++;
    var badge =
      T > best && T >= full * 0.6
        ? '首次突破 ' + T + ' 分'
        : up >= 3
          ? '连续 ' + '零一二三四五六七八九十'.charAt(Math.min(10, up)) + ' 次进步'
          : '刷新个人纪录';
    brk.push({
      name: r.name,
      score: t,
      badge: badge,
      w: (badge.indexOf('首次') === 0 ? 2 : up >= 3 ? 1.5 : 1) * (t - best),
    });
  });
  D.brk = brk.sort(function (a, b) {
    return b.w - a.w;
  });
  /* 分数段：按满分的 90% / 80% / 70% / 60% 切 */
  var cuts = [0.9, 0.8, 0.7, 0.6].map(function (x) {
    return Math.round(full * x);
  });
  D.bands = [
    { l: cuts[0] + '–' + hnF(full), n: 0 },
    { l: cuts[1] + '–' + (cuts[0] - 1), n: 0 },
    { l: cuts[2] + '–' + (cuts[1] - 1), n: 0 },
    { l: cuts[3] + '–' + (cuts[2] - 1), n: 0 },
    { l: cuts[3] + ' 以下', n: 0 },
  ];
  tot.forEach(function (v) {
    var i = v >= cuts[0] ? 0 : v >= cuts[1] ? 1 : v >= cuts[2] ? 2 : v >= cuts[3] ? 3 : 4;
    D.bands[i].n++;
  });
  D.good =
    tot.filter(function (v) {
      return v >= (full * thr.good) / 100;
    }).length / tot.length;
  D.pass =
    tot.filter(function (v) {
      return v >= (full * thr.pass) / 100;
    }).length / tot.length;
  D.goodLine = hnF((full * thr.good) / 100);
  D.passLine = hnF((full * thr.pass) / 100);
  return D;
}
function hnPct(v) {
  return Math.round(v * 100) + '%';
}
function hnNames(l, max) {
  l = l.slice(0, max || 3);
  return l.join('、');
}
function hnMonth(ds) {
  var d = parseDate(ds);
  return d ? d.getFullYear() + ' 年 ' + (d.getMonth() + 1) + ' 月' : '';
}
/* 每种模板怎么从数据里填：只改名字、分数这些，标题和标语不动 */
var HN_FILL = {
  'hn-cover': function (D, p) {
    p.kicker = D.cls;
    p.title = D.exam + '表彰';
    p.date = hnMonth(D.date);
  },
  'hn-moment': function (D, p) {
    p.stats = [{ l: '班级均分', v: hnF(D.avg), u: '分', ico: 'book' }];
    if (D.grade) p.stats.push({ l: '平行班名次', v: D.grade.rank + ' / ' + D.grade.of, u: '', ico: 'medal' });
    else p.stats.push({ l: '参考人数', v: String(D.n), u: '人', ico: 'people' });
    if (D.prevAvg !== undefined && D.prevAvg !== null) {
      var g = D.avg - D.prevAvg;
      p.stats.push({
        l: g >= 0 ? '平均进步' : '和上次比',
        v: (g >= 0 ? '+' : '') + hnF(g),
        u: '分',
        ico: g >= 0 ? 'up' : 'target',
      });
    } else p.stats.push({ l: '最高分', v: hnF(D.max), u: '分', ico: 'trophy' });
    p.star = D.mode === 'hr' ? '总分第一' : D.own + '第一';
    p.name = hnNames(
      D.top.map(function (r) {
        return r.name;
      }),
      2,
    );
    p.score = hnF(D.max);
  },
  'hn-class': function (D, p) {
    p.title = D.mode === 'hr' ? '班级成绩情况' : D.own + '成绩情况';
    p.avg = hnF(D.avg);
    p.prev = D.prevAvg !== undefined && D.prevAvg !== null ? hnF(D.prevAvg) : '';
    p.gain = '';
    p.n = String(D.n);
    p.max = hnF(D.max);
    p.subs = D.subs.slice(0, 6).map(function (s) {
      return { name: s.name, avg: hnF(s.avg) };
    });
    var fs = D.subs.map(function (s) {
        return s.full;
      }),
      same =
        fs.length &&
        fs.every(function (f) {
          return f === fs[0];
        });
    p.note =
      D.subs.length && !D.subs[0].part
        ? same
          ? D.subs
              .map(function (s) {
                return s.name;
              })
              .join('、') +
            '各 ' +
            fs[0] +
            ' 分 · 总分 ' +
            hnF(D.full) +
            ' 分'
          : D.subs
              .map(function (s) {
                return s.name + ' ' + s.full;
              })
              .join(' · ') +
            ' · 总分 ' +
            hnF(D.full) +
            ' 分'
        : '满分 ' + hnF(D.full) + ' 分' + (D.scaled ? ' · 上次的分数已按满分折算' : '');
  },
  'hn-grade': function (D, p) {
    p.mine = hnF(D.avg);
    if (D.grade) {
      p.title = '平行班对比';
      p.gname = '平行班';
      p.basis = D.grade.basis;
      p.rank = String(D.grade.rank);
      p.of = String(D.grade.of);
      p.prev = D.grade.prev ? String(D.grade.prev) : '';
      p.grade = hnF(D.grade.all);
      p.bars = D.grade.bars;
    } else {
      p.gname = '年级';
      p.basis = '以班级总分均分为排名口径';
      p.bars = [];
      p.rank = '';
      p.of = '';
      p.prev = '';
      p.grade = '';
    }
  },
  'hn-top': function (D, p) {
    var t = D.top[0];
    p.name = hnNames(
      D.top.map(function (r) {
        return r.name;
      }),
      2,
    );
    p.score = hnF(D.max);
    p.full = '满分 ' + hnF(D.full) + ' 分';
    p.subs =
      t && D.subs.length
        ? D.subs
            .slice(0, 6)
            .map(function (s) {
              var v = t.subs[s.name];
              return s.name + ' ' + (typeof v === 'number' ? hnF(v) : '—');
            })
            .join('、')
        : '';
    if (D.mode !== 'hr') p.title = '本次' + D.own + '第一名';
  },
  'hn-subs': function (D, p) {
    p.items = D.subTop.slice(0, 6).map(function (x) {
      return { sub: x.sub, name: hnNames(x.names, 3), score: hnF(x.score) };
    });
    if (D.subTop.length && D.subTop[0].sub !== D.own && D.mode !== 'hr') p.title = '各题型满分 / 最高分';
  },
  'hn-prog': function (D, p) {
    var n = Math.max(3, H_len(p.items));
    p.items = D.prog.slice(0, Math.min(5, n)).map(function (x) {
      return { name: x.name, from: hnF(x.from), to: hnF(x.to), d: '' };
    });
  },
  'hn-break': function (D, p) {
    var n = Math.max(3, H_len(p.items)),
      used = {};
    p.items = D.brk.slice(0, Math.min(4, n)).map(function (x) {
      used[x.name] = 1;
      return { name: x.name, score: hnF(x.score), badge: x.badge };
    });
  },
  'hn-roll': function (D, p) {
    p.items = D.rows.slice(0, 10).map(function (r) {
      return { name: r.name, score: hnF(r.total) };
    });
    p.sub = '本次考试班级前 ' + Math.min(10, D.rows.length) + ' 名';
  },
  'hn-dist': function (D, p) {
    p.bands = D.bands;
    p.avg = hnF(D.avg);
    p.good = hnPct(D.good);
    p.pass = hnPct(D.pass);
    p.note = '优秀：' + D.goodLine + ' 分及以上　及格：' + D.passLine + ' 分及以上　参考 ' + D.n + ' 人';
  },
  'hn-reach': function (D, p) {
    var ico = ['book4', 'sprout', 'star'];
    p.basis =
      (D.mode === 'hr' ? '按总分门槛统计' : '按' + D.own + '分数统计') + ' · 满分 ' + hnF(D.full) + ' 分';
    p.total = String(D.n);
    p.items = [0.6, 0.8, 0.9].map(function (k, i) {
      var t = D.full * k;
      return {
        line: hnF(t) + ' 分及以上',
        n: String(
          D.rows.filter(function (r) {
            return r.total >= t - 1e-9;
          }).length,
        ),
        ico: ico[i],
      };
    });
    p.note = '分数线是满分的 60%、80%、90%，按门槛累计统计';
  },
  'hn-letter': function (D, p) {
    hnLetterFill(D, p);
  },
  'hn-goal': function (D, p) {
    p.now = '当前 ' + hnF(D.avg) + ' 分';
    var t = Math.ceil((D.avg + D.full * 0.02) / 5) * 5;
    if (t > D.full) t = D.full;
    p.target = String(t);
  },
  'hn-model': function (D, p) {
    (p.items || []).forEach(function (x) {
      x.name = '';
    });
  },
  'hn-group': function (D, p) {
    (p.items || []).forEach(function (x) {
      x.members = '';
    });
  },
};
function H_len(v) {
  return Array.isArray(v) ? v.length : 0;
}
/* 成绩寄语卡：一位同学的各科分数 + 按分数写好的几句话（老师再改）。p.sid 记着是哪位同学，换考试重新取数时还是这位 */
/* 落款：「李老师」原样；「李明」写成「李老师」；「欧阳明华」写成「欧阳老师」；「小李」写成「小李老师」 */
function hnSignName(n) {
  n = String(n).trim();
  return /老师$/.test(n) ? n : /^[小老]/.test(n) ? n + '老师' : n.slice(0, n.length >= 4 ? 2 : 1) + '老师';
}
function hnCallName(n) {
  n = String(n || '').trim();
  return n.length >= 3 ? n.slice(-2) : n;
}
function hnLetterRow(D, p) {
  var r =
    p.sid &&
    D.rows.filter(function (x) {
      return x.sid === p.sid;
    })[0];
  if (!r && p.name)
    r = D.rows.filter(function (x) {
      return x.name === p.name;
    })[0];
  return r || D.rows[0] || null;
}
function hnLetterFill(D, p, r) {
  r = r || hnLetterRow(D, p);
  if (!r) return;
  var hr = D.mode === 'hr',
    t = S.settings.teacher || {};
  p.sid = r.sid;
  p.name = r.name;
  p.cls = D.cls || '';
  p.exam = D.exam || '';
  var its = D.subs.map(function (s) {
    var v = r.subs ? r.subs[s.name] : undefined;
    return {
      sub: s.name,
      score: typeof v === 'number' ? hnF(v) : '—',
      full: hnF(s.full),
      r: typeof v === 'number' && s.full ? v / s.full : null,
    };
  });
  p.items = its.map(function (x) {
    return { sub: x.sub, score: x.score, full: x.full };
  });
  p.tl = hr ? '总成绩' : D.own + '成绩';
  p.total = hnF(r.total);
  p.full = hnF(D.full);
  p.hello = hnCallName(r.name) + '同学：';
  var got = its.filter(function (x) {
      return x.r !== null;
    }),
    best = got.slice().sort(function (a, b) {
      return b.r - a.r;
    })[0],
    weak = got.slice().sort(function (a, b) {
      return a.r - b.r;
    })[0];
  var pg = D.prog.filter(function (x) {
    return x.sid === r.sid;
  })[0];
  var l1 =
    '这次' +
    (D.exam || '考试') +
    (hr ? '总成绩 ' : D.own + (got.length ? '一共 ' : ' ')) +
    hnF(r.total) +
    '\u00a0分' +
    (got.length > 1 && best ? '，' + best.sub + ' ' + best.score + '\u00a0分' : '') +
    (pg ? '，比上一次进步了 ' + hnF(pg.d) + '\u00a0分' : '') +
    '，' +
    (pg || r.total >= D.avg ? '表现值得肯定。' : '每一分都是自己认真换来的。');
  var l2 =
    got.length > 1 && best.r - weak.r >= 0.05
      ? '接下来，可以在' + weak.sub + '上多花一点时间：每周整理几道错题，写清原因，隔几天再独立做一遍。'
      : '接下来，每周整理几道错题，写清原因，隔几天再独立做一遍，把会做的题都稳稳拿分。';
  p.body = [l1, l2, '一次成绩是成长的记录。愿你按自己的节奏，认真积累，稳稳向前。'];
  if (t.name && t.name !== '老师') p.sign = hnSignName(t.name);
}
/* 全班每人一张：按名单顺序 */
function hnLetterRows(D) {
  var c = clsById(D.cid),
    order = {};
  (c ? c.students : []).forEach(function (st, i) {
    order[st.id] = i;
  });
  return D.rows.slice().sort(function (a, b) {
    return (
      (order[a.sid] === undefined ? 9999 : order[a.sid]) - (order[b.sid] === undefined ? 9999 : order[b.sid])
    );
  });
}
/* ---------- 班级事务：某一天的课、作业、值日 ---------- */
function hnDayLabel(ds) {
  var d = parseDate(ds);
  return d ? d.getMonth() + 1 + ' 月 ' + d.getDate() + ' 日 星期' + WEEK[d.getDay()] : '';
}
function hnWeek(ds) {
  var d = parseDate(ds),
    a = addDays(ds, 1 - dow7(d));
  return [a, addDays(a, 6)];
}
function hnUniq(l) {
  var o = [];
  l.forEach(function (x) {
    x = String(x || '').trim();
    if (x && o.indexOf(x) < 0) o.push(x);
  });
  return o;
}
/* 这一天有没有课：没有就往后找最近一个有课的日子（周末打开时默认看下周一） */
function hnSchoolDay(cid, ds) {
  for (var i = 0; i < 8; i++) {
    var d = addDays(ds, i);
    if (classDay(cid, d).length) return d;
  }
  return ds;
}
function hnDaily(cid, ds) {
  var c = clsById(cid);
  if (!c || !ds) return null;
  var ls = classDay(cid, ds).map(function (l) {
    return {
      n: l.p.name,
      s: l.sub,
      t: String(l.p.start || '').replace(/^0(\d)/, '$1'),
      m: timeMin(l.p.start),
    };
  });
  var wk = hnWeek(ds),
    mine = S.hw.filter(function (h) {
      return h.cid === cid;
    });
  return {
    cid: cid,
    cls: hnClsLabel(c),
    ds: ds,
    day: hnDayLabel(ds),
    own: ownName(),
    n: ls.length,
    am: ls
      .filter(function (l) {
        return l.m < 720;
      })
      .map(function (l) {
        return { n: l.n, s: l.s, t: l.t };
      }),
    pm: ls
      .filter(function (l) {
        return l.m >= 720;
      })
      .map(function (l) {
        return { n: l.n, s: l.s, t: l.t };
      }),
    hw: hnUniq(
      mine
        .filter(function (h) {
          return h.date === ds;
        })
        .map(function (h) {
          return h.title;
        }),
    ),
    hww: hnUniq(
      mine
        .filter(function (h) {
          return h.date >= wk[0] && h.date <= wk[1];
        })
        .map(function (h) {
          return h.title;
        }),
    ),
    duty: isHr(cid)
      ? dutyOn(cid, ds).map(function (x) {
          return x.name;
        })
      : [],
    cd: hnCountdown(),
  };
}
/* 「设置 → 个人信息」的倒计时里填的考试和日期；日期已经过了就不算 */
function hnCountdown() {
  var c = S.settings.countdown || {},
    d = String(c.date || '');
  return {
    label: String(c.label || '').trim() || '期末考试',
    date: d,
    ok: !!parseDate(d) && d >= todayStr(),
  };
}
var HN_FILL_D = {
  'hn-count': function (X, p) {
    var c = X.cd;
    if (!c.ok) return;
    p.date = c.date;
    p.lead = '距离' + c.label + '还有';
    p.title = /期末/.test(c.label) ? '期末倒计时' : c.label.replace(/考试$/, '') + '倒计时';
  },
  'hn-tt': function (X, p) {
    p.am = X.am;
    p.pm = X.pm;
    p.date = X.day;
  },
  'hn-hw': function (X, p) {
    if (X.hw.length) p.items = [{ s: X.own, a: X.hw[0] || '', b: X.hw[1] || '', c: X.hw[2] || '' }];
  },
  'hn-hwk': function (X, p) {
    if (X.hww.length) p.items = [{ s: X.own, a: X.hww[0] || '', b: X.hww[1] || '' }];
  },
  'hn-duty': function (X, p) {
    if (!X.duty.length) return;
    var base = H_len(p.items) ? p.items : CW.types['hn-duty'].presets[0].p.items,
      n = Math.max(1, Math.min(base.length, X.duty.length)),
      g = splitEven(X.duty, n);
    p.items = base.slice(0, n).map(function (x, i) {
      return { who: g[i].join('、'), job: x.job, pic: x.pic };
    });
  },
};
function hnDailySummary(X) {
  if (!X) return '';
  return (
    '<div class="hn-sum"><div><b>' +
    esc(X.cls) +
    ' · ' +
    esc(X.day) +
    '</b><span>' +
    (X.n ? X.n + ' 节课' : '这一天没有课') +
    '</span></div>' +
    '<div class="hn-sum-l"><em>课程</em>' +
    (X.n
      ? X.am
          .concat(X.pm)
          .map(function (l) {
            return esc(l.s);
          })
          .join('、')
      : '<span class="muted">课程表里这一天没有课；班主任班的全科课表在「课表 → 班级课表」里填</span>') +
    '</div>' +
    '<div class="hn-sum-l"><em>作业</em>' +
    (X.hw.length
      ? esc(X.own) + '：' + X.hw.map(esc).join('；')
      : '<span class="muted">这一天你没有布置' + esc(X.own) + '作业</span>') +
    '</div>' +
    '<div class="hn-sum-l"><em>倒计时</em>' +
    (X.cd.ok
      ? '距离' + esc(X.cd.label) + '还有 ' + CW.hn.daysTo(X.cd.date) + ' 天（' + esc(fmtMD(X.cd.date)) + '）'
      : '<span class="muted">「设置 → 个人信息」的倒计时里没填考试日期，或者日期已经过了</span>') +
    '</div>' +
    '<div class="hn-sum-l"><em>值日</em>' +
    (X.duty.length
      ? X.duty.map(esc).join('、')
      : '<span class="muted">' +
        (isHr(X.cid) ? '值日表里这一天没有排人' : '值日表只有班主任班有') +
        '</span>') +
    '</div>' +
    '<div class="hint">工作台里只有你自己布置的作业，别的科目的作业生成以后自己加。通知、放假、返校这几页要自己填。</div></div>'
  );
}

/* ---------- 工作汇报：某个月的谈话、家访、点评、作业、考勤、值日 ---------- */
function hnMonths(n) {
  var d = new Date(),
    out = [];
  for (var i = 0; i < (n || 6); i++) {
    var x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(x.getFullYear() + '-' + pad2(x.getMonth() + 1));
  }
  return out;
}
function hnYmLabel(ym) {
  return +ym.slice(0, 4) + ' 年 ' + +ym.slice(5) + ' 月';
}
function hnWork(cid, ym) {
  var c = clsById(cid);
  if (!c || !ym) return null;
  var a = ym + '-01',
    b = todayStr(new Date(+ym.slice(0, 4), +ym.slice(5), 1)),
    inM = function (ds) {
      return ds >= a && ds < b;
    };
  var visits = kwLogs(KW_VISIT, { cid: cid }).filter(function (r) {
      return inM(r.date);
    }),
    talks = kwLogs(KW_TALK, { cid: cid }).filter(function (r) {
      return inM(r.date);
    });
  var ways = {};
  KW_WAYS.forEach(function (w) {
    ways[w] = visits.filter(function (r) {
      return r.way === w;
    }).length;
  });
  var stu = {};
  talks.forEach(function (r) {
    stu[r.sid] = 1;
  });
  var pts = S.points.filter(function (x) {
    return x.cid === cid && inM(todayStr(new Date(x.t)));
  });
  var att = 0;
  Object.keys(S.attendance).forEach(function (ds) {
    if (!inM(ds)) return;
    var day = S.attendance[ds];
    c.students.forEach(function (st) {
      if (day[st.id]) att++;
    });
  });
  var duty = 0;
  if (isHr(cid))
    for (var d = a; d < b && d <= todayStr(); d = addDays(d, 1))
      if (classDay(cid, d).length && dutyOn(cid, d).length) duty++;
  var t = S.settings.teacher || {};
  return {
    cid: cid,
    cls: hnClsLabel(c),
    ym: ym,
    label: +ym.slice(5) + ' 月',
    visits: visits.length,
    ways: ways,
    other: visits.filter(function (r) {
      return KW_WAYS.indexOf(r.way) < 0;
    }).length,
    talks: talks.length,
    talkStu: Object.keys(stu).length,
    follow: talks.concat(visits).filter(function (r) {
      return String(r.next || '').trim();
    }).length,
    pts: pts.length,
    praise: pts.filter(function (x) {
      return x.d > 0;
    }).length,
    hw: S.hw.filter(function (h) {
      return h.cid === cid && inM(h.date);
    }).length,
    att: att,
    duty: duty,
    who: t.name && t.name !== '老师' ? '汇报人：' + t.name : '',
  };
}
function hnWItems(l) {
  return l
    .filter(function (x) {
      return +x.v > 0;
    })
    .map(function (x) {
      x.v = String(x.v);
      return x;
    });
}
var HN_FILL_W = {
  'hn-wsum': function (W, p) {
    if (W.who) p.who = W.who;
    p.items = hnWItems([
      { l: '家访沟通', v: W.visits, u: '次', ico: 'phone' },
      { l: '谈心谈话', v: W.talks, u: '次', ico: 'heart' },
      { l: '课堂点评', v: W.pts, u: '次', ico: 'star' },
      { l: '布置作业', v: W.hw, u: '次', ico: 'note' },
    ]);
  },
  'hn-wroutine': function (W, p) {
    p.items = hnWItems([
      { l: '课堂点评', v: W.pts, u: '次', pic: 'remind' },
      { l: '作业布置', v: W.hw, u: '次', pic: 'follow' },
      { l: '考勤登记', v: W.att, u: '人次', pic: 'patrol' },
      { l: '值日安排', v: W.duty, u: '天', pic: 'sweep' },
    ]);
  },
  'hn-whome': function (W, p) {
    var pic = { 电话家访: 'call', 入户家访: 'face', 视频家访: 'online', 家长到校: 'face' };
    p.tl = W.label + '家访';
    p.total = String(W.visits);
    p.unit = '次';
    p.items = hnWItems(
      KW_WAYS.map(function (w) {
        return { l: w, v: W.ways[w], u: '次', pic: pic[w] };
      }).concat([{ l: '其他方式', v: W.other, u: '次', pic: 'face' }]),
    ).slice(0, 4);
  },
  'hn-wcare': function (W, p) {
    p.sub = W.label + '谈心谈话 ' + W.talks + ' 次';
    p.items = hnWItems([
      { l: '谈心谈话', v: W.talks, u: '次', ico: 'heart' },
      { l: '谈过的学生', v: W.talkStu, u: '人', ico: 'chat' },
      { l: '后续跟进', v: W.follow, u: '项', ico: 'calchk' },
    ]);
  },
};
function hnWorkSummary(W) {
  if (!W) return '';
  var wy = KW_WAYS.filter(function (w) {
    return W.ways[w];
  })
    .map(function (w) {
      return w + ' ' + W.ways[w];
    })
    .join('、');
  return (
    '<div class="hn-sum"><div><b>' +
    esc(W.cls) +
    ' · ' +
    esc(hnYmLabel(W.ym)) +
    '</b><span>从工作台的记录里数出来的</span></div>' +
    '<div class="hn-sum-g"><span>家访<b>' +
    W.visits +
    '</b></span><span>谈心谈话<b>' +
    W.talks +
    '</b></span><span>课堂点评<b>' +
    W.pts +
    '</b></span><span>布置作业<b>' +
    W.hw +
    '</b></span></div>' +
    '<div class="hn-sum-l"><em>家访方式</em>' +
    (wy ? esc(wy) : '<span class="muted">这个月没有家访记录</span>') +
    '</div>' +
    '<div class="hn-sum-l"><em>谈心谈话</em>' +
    (W.talks
      ? '谈过 ' + W.talkStu + ' 名学生，' + W.follow + ' 条写了后续跟进'
      : '<span class="muted">这个月没有谈话记录</span>') +
    '</div>' +
    '<div class="hn-sum-l"><em>常规</em>考勤登记 ' +
    W.att +
    ' 人次' +
    (isHr(W.cid) ? '，排了值日的上课日 ' + W.duty + ' 天' : '') +
    '</div>' +
    '<div class="hint">谈话、家访记在「学生」档案和「知识库 → 工作手册」里；安全巡查、班级活动工作台里没有记录，那两页要自己填。</div></div>'
  );
}
function hnKind(t) {
  return HN_FILL_D[t] ? 'daily' : HN_FILL_W[t] ? 'work' : HN_FILL[t] && !HN_MANUAL[t] ? 'exam' : '';
}

/* 数据摘要：生成前让老师看一眼对不对 */
function hnDataSummary(D) {
  if (!D) return '';
  var h =
    '<div class="hn-sum"><div><b>' +
    esc(D.cls) +
    ' · ' +
    esc(D.exam) +
    '</b><span>' +
    (D.mode === 'hr' ? D.subs.length + ' 科 · 满分 ' + hnF(D.full) : esc(D.own) + ' · 满分 ' + hnF(D.full)) +
    ' · 参考 ' +
    D.n +
    ' 人</span></div>' +
    '<div class="hn-sum-g"><span>平均分<b>' +
    hnF(D.avg) +
    '</b></span><span>最高分<b>' +
    hnF(D.max) +
    '</b></span><span>上次平均<b>' +
    (D.prevAvg !== undefined && D.prevAvg !== null ? hnF(D.prevAvg) : '—') +
    '</b></span><span>优秀率<b>' +
    hnPct(D.good) +
    '</b></span></div>' +
    '<div class="hn-sum-l"><em>第一名</em>' +
    esc(
      hnNames(
        D.top.map(function (r) {
          return r.name;
        }),
        3,
      ),
    ) +
    '</div>' +
    (D.subTop.length
      ? '<div class="hn-sum-l"><em>' +
        (D.mode === 'hr' ? '各科第一' : '最高分') +
        '</em>' +
        D.subTop
          .map(function (x) {
            return esc(x.sub) + ' ' + esc(hnNames(x.names, 2)) + ' ' + hnF(x.score);
          })
          .join('　') +
        '</div>'
      : '') +
    '<div class="hn-sum-l"><em>进步之星</em>' +
    (D.prog.length
      ? D.prog
          .slice(0, 3)
          .map(function (x) {
            return esc(x.name) + ' +' + hnF(x.d);
          })
          .join('　')
      : '<span class="muted">没有上一次考试，算不出进步</span>') +
    '</div>' +
    '<div class="hn-sum-l"><em>突破之星</em>' +
    (D.brk.length
      ? D.brk
          .slice(0, 3)
          .map(function (x) {
            return esc(x.name) + '（' + esc(x.badge) + '）';
          })
          .join('　')
      : '<span class="muted">没有找到比以前考得都好的同学</span>') +
    '</div>' +
    (D.mode === 'hr'
      ? '<div class="hint">年级名次、年级均分工作台里没有（只有本班的全科成绩），生成以后在「年级对比」那一页自己填。</div>'
      : '') +
    (D.scaled ? '<div class="hint">上一次考试的满分不一样，进步分已经按满分折算。</div>' : '') +
    '</div>';
  return h;
}

var HN_MANUAL = { 'hn-model': 1, 'hn-group': 1 };

function hnClsLabel(c) {
  if (!c) return '';
  var g = S.settings.grade || '';
  return /班$/.test(c.name)
    ? g && c.name.indexOf(g) < 0 && /^\d|^[（(]/.test(c.name)
      ? g + c.name
      : c.name
    : c.name;
}

export {
  hnClsLabel,
  hnClassesWithData,
  hnSources,
  hnSchoolDay,
  hnMonths,
  hnData,
  hnDataSummary,
  HN_MANUAL,
  hnDaily,
  hnDailySummary,
  hnWork,
  hnYmLabel,
  hnWorkSummary,
  HN_FILL_D,
  HN_FILL_W,
  hnLetterRows,
  hnLetterFill,
  HN_FILL,
  hnKind,
  hnF,
};
