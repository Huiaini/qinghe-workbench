import { uid, round1, sum, todayStr, fmtNum, clamp, avg } from '../utils/common.js';
import { S, CACHE } from './session.js';
import { ownName } from './homeroom.js';
import { clsById } from './classes.js';
import { mathPlain } from '../utils/math.js';
/* =========================================================
   题目管理 · 数据层：题库、试卷（组题）、批改记录、错题统计、题目图片、导入解析、示例题库
   S.qb      题库    [{ id, sub, type, stem, opts[], ans, ana, kp[], diff(1 基础 / 2 中档 / 3 较难), score, img, src, ct, from? }]
   S.papers  试卷    [{ id, title, kind('hw' 作业 | 'quiz' 小测 | 'exam' 考试), sub, cids[], date, note, items[题目副本 + qid], key(只有答案的答案卡), pub{ exam, hw{cid: hwId} }, ct, ut }]
   S.marks   批改    [{ id, pid, cid, rows{ sid: { a[学生答案], g[得分 | null], src('ai'|'hand'|'key'), at } }, imp{ exam, hw, at }, ct, ut }]
   ========================================================= */
var QT = [
  { id: 'choice', t: '选择题', obj: 1, def: 3 },
  { id: 'multi', t: '多选题', obj: 1, def: 4 },
  { id: 'judge', t: '判断题', obj: 1, def: 2 },
  { id: 'blank', t: '填空题', obj: 1, def: 3 },
  { id: 'calc', t: '计算题', def: 8 },
  { id: 'answer', t: '解答题', def: 10 },
  { id: 'short', t: '简答题', def: 6 },
  { id: 'read', t: '阅读题', def: 10 },
  { id: 'write', t: '写作', def: 30 },
  { id: 'other', t: '其他', def: 5 },
];
var QT_M = {};
QT.forEach(function (x, i) {
  x.i = i;
  QT_M[x.id] = x;
});
var QDIFF = ['', '基础', '中档', '较难'];
var PAPER_KINDS = [
  ['hw', '作业'],
  ['quiz', '小测'],
  ['exam', '考试'],
];
var CN_NUM = ['一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
var OPT_L = 'ABCDEFGH';
function qtOf(id) {
  return QT_M[id] || QT_M.other;
}
function qtName(id) {
  return qtOf(id).t;
}
function kindName(k) {
  for (var i = 0; i < PAPER_KINDS.length; i++) if (PAPER_KINDS[i][0] === k) return PAPER_KINDS[i][1];
  return '作业';
}
/* 题型名 → 题型：认得「单选」「不定项」「是非」「化简求值」「书面表达」这些常见叫法 */
function qtByName(t) {
  t = String(t || '');
  if (/多选|不定项|多项选择/.test(t)) return 'multi';
  if (/完形|阅读/.test(t)) return 'read';
  if (/选择|单选|单项填空/.test(t)) return 'choice';
  if (/判断|是非|对错|正误/.test(t)) return 'judge';
  if (/填空/.test(t)) return 'blank';
  if (/计算|化简|解方程|解不等式|求值/.test(t)) return 'calc';
  if (/简答|问答|说明/.test(t)) return 'short';
  if (/阅读|完形|理解/.test(t)) return 'read';
  if (/作文|写作|书面表达|习作/.test(t)) return 'write';
  if (/解答|证明|应用|综合|探究|实验/.test(t)) return 'answer';
  return QT_M[t] ? t : '';
}
function splitKp(s) {
  return String(s || '')
    .split(/[,，、;；\/｜|]+/)
    .map(function (x) {
      return x.trim();
    })
    .filter(Boolean)
    .slice(0, 6);
}
function diffOf(t) {
  t = String(t || '');
  if (/^[123]$/.test(t)) return +t;
  if (/易|基础|简单|低/.test(t)) return 1;
  if (/难|提高|拔高|压轴|高/.test(t)) return 3;
  return 2;
}
function normJudge(a) {
  a = String(a || '').trim();
  if (/^(对|正确|√|✓|✔|T|true|是|Y)$/i.test(a)) return '对';
  if (/^(错|错误|×|✗|✘|X|F|false|否|N)$/i.test(a)) return '错';
  return a;
}
function normLetters(a) {
  var m = String(a || '')
    .toUpperCase()
    .replace(/[^A-H]/g, '');
  return m
    .split('')
    .filter(function (c, i, arr) {
      return arr.indexOf(c) === i;
    })
    .sort()
    .join('');
}

/* ---------- 规范化（迁移、导入、AI 结果都走这里） ---------- */
function normQ(q, subject) {
  q = q && typeof q === 'object' ? q : {};
  var type = QT_M[q.type] ? q.type : qtByName(q.type) || 'other';
  var opts = q.opts;
  if (opts && !Array.isArray(opts) && typeof opts === 'object')
    opts = Object.keys(opts)
      .sort()
      .map(function (k) {
        return opts[k];
      });
  opts = Array.isArray(opts)
    ? opts
        .map(function (x) {
          return String(x == null ? '' : x)
            .replace(/^\s*[A-H]\s*[.．、:：)）]\s*/, '')
            .trim();
        })
        .filter(function (x) {
          return x !== '';
        })
        .slice(0, 8)
    : [];
  var o = {
    id: q.id || uid('q'),
    sub: String(q.sub || subject || (S && S.settings ? ownName() : '')),
    type: type,
    stem: String(q.stem || '').trim(),
    opts: opts,
    ans: String(q.ans == null ? '' : q.ans).trim(),
    ana: String(q.ana || '').trim(),
    kp: Array.isArray(q.kp)
      ? q.kp
          .map(function (x) {
            return String(x).trim();
          })
          .filter(Boolean)
          .slice(0, 6)
      : splitKp(q.kp),
    diff: [1, 2, 3].indexOf(+q.diff) >= 0 ? +q.diff : 2,
    score: +q.score > 0 ? Math.round(+q.score * 10) / 10 : qtOf(type).def,
    img: q.img || '',
    src: String(q.src || ''),
    ct: +q.ct || Date.now(),
  };
  var parts = Array.isArray(q.parts)
    ? q.parts
        .map(Number)
        .filter(function (x) {
          return x > 0;
        })
        .map(round1)
    : [];
  if (parts.length >= 2 && parts.length <= 12 && type !== 'choice' && type !== 'multi' && type !== 'judge') {
    o.parts = parts;
    o.score = round1(sum(parts));
  }
  if (type === 'choice' || type === 'multi') o.ans = normLetters(o.ans) || o.ans;
  if (type === 'choice' && o.ans.length > 1 && /^[A-H]+$/.test(o.ans)) o.type = 'multi';
  if (type === 'judge') o.ans = normJudge(o.ans);
  if (q.from) o.from = q.from;
  if (q.qid !== undefined) o.qid = q.qid || '';
  return o;
}
function normPaper(p, subject) {
  p = p && typeof p === 'object' ? p : {};
  var kinds = PAPER_KINDS.map(function (k) {
    return k[0];
  });
  var o = {
    id: p.id || uid('pp'),
    title: String(p.title || '未命名'),
    kind: kinds.indexOf(p.kind) >= 0 ? p.kind : 'hw',
    sub: String(p.sub || ''),
    cids: Array.isArray(p.cids)
      ? p.cids.filter(function (c) {
          return typeof c === 'string';
        })
      : [],
    date: p.date || todayStr(),
    note: String(p.note || ''),
    items: Array.isArray(p.items)
      ? p.items.map(function (it) {
          var q = normQ(it, subject);
          q.qid = it && it.qid ? it.qid : '';
          return q;
        })
      : [],
    key: !!p.key,
    pub: {
      exam: (p.pub && p.pub.exam) || '',
      hw: p.pub && p.pub.hw && typeof p.pub.hw === 'object' ? p.pub.hw : {},
    },
    ct: +p.ct || Date.now(),
    ut: +p.ut || +p.ct || Date.now(),
  };
  if (p.from) o.from = p.from;
  o.rules = normRules(p.rules);
  if (p.lay && typeof p.lay === 'object') o.lay = p.lay;
  sortItems(o);
  return o;
}
/* 评分规则（每份卷子单独设）：多选题少选怎么给分、填空题按空给分还是全对才给分、AI 给主观题打分的精度 */
var MULTI_RULES = [
  ['half', '少选得一半分'],
  ['fixed', '少选得固定分'],
  ['each', '按选对的个数给分'],
  ['zero', '必须全对才得分'],
];
function normRules(r) {
  r = r && typeof r === 'object' ? r : {};
  return {
    multi: ['half', 'fixed', 'each', 'zero'].indexOf(r.multi) >= 0 ? r.multi : 'half',
    mp: +r.mp > 0 ? round1(+r.mp) : 0,
    blank: r.blank === 'all' ? 'all' : 'each',
    step: +r.step === 1 ? 1 : 0.5,
  };
}
function rulesText(R, p) {
  R = normRules(R);
  var mq = p
    ? p.items.filter(function (q) {
        return q.type === 'multi';
      })
    : [];
  var m =
    {
      half: '多选题选对但不全得一半分',
      fixed: '多选题选对但不全得 ' + fmtNum(R.mp || 0) + ' 分（不超过这题的分值）',
      each: '多选题按选对的个数给分：每选对一个得「这题分值 ÷ 正确选项个数」分',
      zero: '多选题必须全部选对才得分，少选也是 0 分',
    }[R.multi] + '，有错选得 0 分';
  var b =
    R.blank === 'all'
      ? '填空题有几个空的，所有空都对才得分'
      : '填空题有几个空的，按空给分（设了每空分值的按分值，否则平分）';
  return (
    (!p || mq.length ? m + '；' : '') + b + '；主观题给分精确到 ' + (R.step === 1 ? '1 分（整数）' : '0.5 分')
  );
}
/* 分值写法：10 或者 3+3+4（一题分几问，每问几分）。返回 { score, parts }，写错了返回 null */
function scoreSpec(v) {
  var s = String(v == null ? '' : v)
    .trim()
    .replace(/[（(]\s*(\d{1,2}|[ivx]{1,4}|[一二三四五六七八九十])\s*[)）]/gi, ' ')
    .replace(/[①-⑳]/g, ' ')
    .replace(/分/g, ' ');
  var ns = s.split(/[+＋,，、;；\s]+/).filter(Boolean);
  if (!ns.length || ns.length > 12) return null;
  var a = ns.map(function (x) {
    return /^\d+(\.\d+)?$/.test(x) ? round1(+x) : NaN;
  });
  if (
    a.some(function (x) {
      return !(x > 0) || x > 200;
    })
  )
    return null;
  return a.length === 1 ? { score: a[0], parts: null } : { score: round1(sum(a)), parts: a };
}
function scoreText(q) {
  return q.parts && q.parts.length > 1 ? q.parts.map(fmtNum).join('+') : fmtNum(q.score);
}
/* 把分值写法用到题上：一题几问的，总分自动是几问加起来 */
function applyScore(q, v) {
  var sp = scoreSpec(v);
  if (!sp) return false;
  if (sp.parts && (q.type === 'choice' || q.type === 'multi' || q.type === 'judge')) return false;
  q.score = sp.score;
  if (sp.parts) q.parts = sp.parts;
  else delete q.parts;
  return true;
}
function normMark(m) {
  m = m && typeof m === 'object' ? m : {};
  var rows = {};
  if (m.rows && typeof m.rows === 'object')
    Object.keys(m.rows).forEach(function (sid) {
      var r = m.rows[sid];
      if (!r) return;
      rows[sid] = {
        a: Array.isArray(r.a)
          ? r.a.map(function (x) {
              return x == null ? '' : String(x);
            })
          : [],
        g: Array.isArray(r.g)
          ? r.g.map(function (x) {
              return typeof x === 'number' && !isNaN(x) ? x : null;
            })
          : [],
        src: r.src || 'hand',
        at: +r.at || 0,
      };
      if (r.note) rows[sid].note = String(r.note);
      if (r.rv) rows[sid].rv = +r.rv;
      if (r.p && typeof r.p === 'object') {
        var pp = {};
        Object.keys(r.p).forEach(function (k) {
          var a = r.p[k];
          if (Array.isArray(a) && a.length)
            pp[k] = a.map(function (x) {
              return typeof x === 'number' && !isNaN(x) ? x : null;
            });
        });
        if (Object.keys(pp).length) rows[sid].p = pp;
      }
    });
  return {
    id: m.id || uid('mk'),
    pid: m.pid || '',
    cid: m.cid || '',
    rows: rows,
    imp: { exam: (m.imp && m.imp.exam) || '', hw: (m.imp && m.imp.hw) || '', at: (m.imp && +m.imp.at) || 0 },
    ct: +m.ct || Date.now(),
    ut: +m.ut || +m.ct || Date.now(),
  };
}
function qMigrate(s) {
  ['qb', 'papers', 'marks'].forEach(function (k) {
    if (!Array.isArray(s[k])) s[k] = [];
  });
  const subject = s.settings.teacher.subject || '本学科';
  s.qb = s.qb
    .filter(function (q) {
      return q && (q.stem || q.ans || q.img);
    })
    .map((q) => normQ(q, subject));
  s.papers = s.papers
    .filter(function (p) {
      return p && p.id;
    })
    .map((p) => normPaper(p, subject));
  var pids = {};
  s.papers.forEach(function (p) {
    pids[p.id] = 1;
  });
  s.marks = s.marks
    .filter(function (m) {
      return m && pids[m.pid] && m.cid;
    })
    .map(normMark);

  if (!s.settings.ai.vmodel) s.settings.ai.vmodel = '';
  return s;
}

/* ---------- 查询 ---------- */
function qById(id) {
  for (var i = 0; i < S.qb.length; i++) if (S.qb[i].id === id) return S.qb[i];
  return null;
}
function paperById(id) {
  for (var i = 0; i < S.papers.length; i++) if (S.papers[i].id === id) return S.papers[i];
  return null;
}
function markOf(pid, cid) {
  for (var i = 0; i < S.marks.length; i++)
    if (S.marks[i].pid === pid && S.marks[i].cid === cid) return S.marks[i];
  return null;
}
function ensureMark(pid, cid) {
  var m = markOf(pid, cid);
  if (!m) {
    m = normMark({ pid: pid, cid: cid });
    S.marks.push(m);
  }
  return m;
}
function papersSorted() {
  return S.papers.slice().sort(function (a, b) {
    return b.ut - a.ut;
  });
}
/* 试卷里的题按题型排在一起（选择 → 填空 → 解答…），同一题型里保持老师排的顺序 */
function sortItems(p) {
  var idx = p.items.map(function (q, i) {
    return { q: q, i: i };
  });
  idx.sort(function (a, b) {
    return qtOf(a.q.type).i - qtOf(b.q.type).i || a.i - b.i;
  });
  p.items = idx.map(function (x) {
    return x.q;
  });
}
function paperSecs(p) {
  var secs = [],
    cur = null;
  p.items.forEach(function (q, i) {
    if (!cur || cur.type !== q.type) {
      cur = { type: q.type, t: qtName(q.type), items: [], score: 0 };
      secs.push(cur);
    }
    cur.items.push({ q: q, i: i, no: i + 1 });
    cur.score += q.score;
  });
  secs.forEach(function (s, k) {
    s.k = k;
    s.cn = CN_NUM[k] || String(k + 1);
    var same = s.items.every(function (x) {
      return x.q.score === s.items[0].q.score;
    });
    s.desc =
      '共 ' +
      s.items.length +
      ' 题' +
      (same && s.items.length > 1 ? '，每题 ' + fmtNum(s.items[0].q.score) + ' 分' : '') +
      '，共 ' +
      fmtNum(s.score) +
      ' 分';
  });
  return secs;
}
function paperTotal(p) {
  return round1(
    sum(
      p.items.map(function (q) {
        return q.score;
      }),
    ),
  );
}
function paperMins(p) {
  return Math.max(
    5,
    Math.round(
      sum(
        p.items.map(function (q) {
          return (
            {
              choice: 1.5,
              multi: 2,
              judge: 1,
              blank: 2,
              calc: 4,
              answer: 7,
              short: 5,
              read: 10,
              write: 40,
              other: 4,
            }[q.type] || 4
          );
        }),
      ) / 5,
    ) * 5,
  );
}
/* 已经出进试卷、批改过的题，题库里标出来 */
function qUsage() {
  if (CACHE.qUse) return CACHE.qUse;
  var u = {};
  S.papers.forEach(function (p) {
    p.items.forEach(function (q) {
      if (!q.qid) return;
      var x = u[q.qid] || (u[q.qid] = { n: 0, last: '', papers: [] });
      x.n++;
      if (p.date > x.last) x.last = p.date;
      x.papers.push(p.id);
    });
  });
  CACHE.qUse = u;
  return u;
}
function allKps(sub) {
  var m = {};
  S.qb.forEach(function (q) {
    if (sub && q.sub && q.sub !== sub) return;
    q.kp.forEach(function (k) {
      m[k] = (m[k] || 0) + 1;
    });
  });
  return Object.keys(m).sort(function (a, b) {
    return m[b] - m[a] || a.localeCompare(b, 'zh');
  });
}

/* ---------- 判分 ---------- */
function rowTotal(p, r) {
  if (!r) return null;
  var t = 0,
    n = 0;
  p.items.forEach(function (q, i) {
    var g = r.g[i];
    if (typeof g === 'number') {
      t += g;
      n++;
    }
  });
  return n ? round1(t) : null;
}
function rowDone(p, r) {
  return (
    !!r &&
    p.items.every(function (q, i) {
      if (typeof r.g[i] !== 'number') return false;
      var a = rowParts(q, r, i);
      return (
        !a ||
        a.every(function (x) {
          return typeof x === 'number';
        })
      );
    })
  );
}
/* 一题几问（步骤分）：表格里每问一格，这题的得分 = 几问加起来 */
function qParts(q) {
  return q && q.parts && q.parts.length > 1 && !isObj(q) ? q.parts : null;
}
function rowParts(q, r, i) {
  var ps = qParts(q),
    a = r && r.p && r.p[i];
  return ps && Array.isArray(a) && a.length === ps.length ? a : null;
}
function setPartScore(q, r, i, k, v) {
  var ps = qParts(q);
  if (!ps) return;
  if (!r.p) r.p = {};
  var a =
    rowParts(q, r, i) ||
    (r.p[i] = ps.map(function () {
      return null;
    }));
  a[k] = typeof v === 'number' ? clamp(round1(v), 0, ps[k]) : null;
  var got = a.filter(function (x) {
    return typeof x === 'number';
  });
  r.g[i] = got.length ? round1(sum(got)) : null;
  if (!got.length) delete r.p[i];
  if (r.p && !Object.keys(r.p).length) delete r.p;
}
function clearParts(r, i) {
  if (r && r.p) {
    delete r.p[i];
    if (!Object.keys(r.p).length) delete r.p;
  }
}
/* 按这份卷子的评分规则自动判分 */
function scoreA(p, q, a) {
  return autoScore(q, a, p && p.rules);
}
/* 改了评分规则或答案：已经录了学生答案的客观题按新规则重算，返回改了几个分数 */
function rescorePaper(p) {
  var n = 0;
  S.marks.forEach(function (m) {
    if (m.pid !== p.id) return;
    Object.keys(m.rows).forEach(function (sid) {
      var r = m.rows[sid];
      p.items.forEach(function (q, i) {
        if (!isObj(q) || !r.a[i]) return;
        var g = scoreA(p, q, r.a[i]);
        if (g !== null && g !== r.g[i]) {
          r.g[i] = g;
          n++;
        }
      });
    });
    m.ut = Date.now();
  });
  return n;
}
function markStat(p, m, cid) {
  var c = clsById(cid || (m && m.cid)),
    stu = c ? c.students : [],
    done = 0,
    part = 0,
    tots = [];
  stu.forEach(function (s) {
    var r = m && m.rows[s.id];
    if (!r) return;
    if (rowDone(p, r)) {
      done++;
      tots.push(rowTotal(p, r));
    } else if (rowTotal(p, r) !== null) part++;
  });
  var full = paperTotal(p);
  return {
    n: stu.length,
    done: done,
    part: part,
    avg: tots.length ? avg(tots) : null,
    rate: tots.length && full ? avg(tots) / full : null,
    full: full,
  };
}
/* 文字答案比对：去空格、全角转半角、统一乘号减号 */
function normTxt(t) {
  return mathPlain(String(t || ''))
    .replace(/[！-～]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xfee0);
    })
    .replace(/[\s　]+/g, '')
    .replace(/[×·∙⋅*]/g, '×')
    .replace(/[−–—－]/g, '-')
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/[，]/g, ',')
    .replace(/[；]/g, ';')
    .replace(/[。．]$/, '')
    .toLowerCase();
}
/* 客观题按答案自动判分；主观题返回 null（需要老师或 AI 给分） */
function autoScore(q, a, R) {
  var full = q.score;
  a = String(a == null ? '' : a).trim();
  R = R || {};
  if (q.type === 'choice') {
    if (!a) return 0;
    return normLetters(a) === normLetters(q.ans) ? full : 0;
  }
  if (q.type === 'multi') {
    if (!a) return 0;
    var s = normLetters(a),
      k = normLetters(q.ans);
    if (s === k) return full;
    if (!(
      s &&
      s.split('').every(function (c) {
        return k.indexOf(c) >= 0;
      })
    ))
      return 0; // 有错选
    var md = R.multi || 'half';
    if (md === 'zero') return 0;
    if (md === 'fixed') return R.mp > 0 ? Math.min(R.mp, full) : round1(full / 2);
    if (md === 'each') return round1((full * s.length) / k.length);
    return round1(full / 2);
  }
  if (q.type === 'judge') {
    if (!a) return 0;
    return normJudge(a) === normJudge(q.ans) ? full : 0;
  }
  if (q.type === 'blank') {
    if (!a || !q.ans) return a ? null : 0;
    var ks = String(q.ans)
        .split(/[;；]|\s{2,}/)
        .map(normTxt)
        .filter(Boolean),
      as = String(a)
        .split(/[;；]|\s{2,}/)
        .map(normTxt);
    var alt = function (k, v) {
      return (
        k === v ||
        k.split(/或|\/|\|/).some(function (x) {
          return x && x === v;
        })
      );
    }; // 先整体比：答案 1/2 不能拆成 1 或 2
    if (ks.length <= 1) return alt(ks[0] || normTxt(q.ans), normTxt(a)) ? full : null;
    var hit = ks.map(function (k, i) {
        return as[i] !== undefined && alt(k, as[i]);
      }),
      ok = hit.filter(Boolean).length;
    if (ok === ks.length) return full;
    if (R.blank === 'all') return 0;
    if (q.parts && q.parts.length === ks.length)
      return round1(
        sum(
          q.parts.filter(function (x, i) {
            return hit[i];
          }),
        ),
      ); // 每空分值不一样
    return round1((full * ok) / ks.length);
  }
  return null;
}
function isObj(q) {
  return !!qtOf(q.type).obj;
}

/* ---------- 错题统计 ---------- */
/* opt: { cid, since(日期字符串), pid } —— 题型、知识点、每道题、每位同学的得分率 */
/* 算不算「错」：客观题没拿满分就算错；主观题得分低于 60% 才算错（拿了大部分步骤分的不进错题本） */
function qWrong(q, g) {
  return isObj(q) ? g < q.score : g < q.score * 0.6;
}
function qStats(opt) {
  opt = opt || {};
  var key = 'qs' + (opt.cid || '') + '|' + (opt.since || '') + '|' + (opt.pid || '');
  if (CACHE[key]) return CACHE[key];
  var T = {},
    K = {},
    I = {},
    U = {},
    nMarks = 0,
    nRows = 0,
    gotAll = 0,
    fullAll = 0,
    pidsUsed = {};
  function acc(o, k, g, full, w) {
    var x = o[k] || (o[k] = { k: k, got: 0, full: 0, n: 0, wrong: 0 });
    x.got += g;
    x.full += full;
    x.n++;
    if (w) x.wrong++;
    return x;
  }
  S.marks.forEach(function (m) {
    var p = paperById(m.pid);
    if (!p) return;
    if (opt.cid && m.cid !== opt.cid) return;
    if (opt.pid && m.pid !== opt.pid) return;
    if (opt.since && (p.date || '') < opt.since) return;
    var c = clsById(m.cid);
    if (!c) return;
    var any = false;
    c.students.forEach(function (s) {
      var r = m.rows[s.id];
      if (!r) return;
      var rowAny = false;
      p.items.forEach(function (q, i) {
        var g = r.g[i];
        if (typeof g !== 'number') return;
        rowAny = true;
        var full = q.score,
          w = qWrong(q, g);
        gotAll += g;
        fullAll += full;
        acc(T, q.type, g, full, w);
        (q.kp.length ? q.kp : ['未标知识点']).forEach(function (k) {
          acc(K, k, g, full, w);
        });
        var ik = p.id + '#' + i,
          it =
            I[ik] ||
            (I[ik] = {
              k: ik,
              p: p,
              i: i,
              q: q,
              got: 0,
              full: 0,
              n: 0,
              wrong: 0,
              half: 0,
              ok: 0,
              ans: {},
              who: [],
              cids: {},
            });
        it.got += g;
        it.full += full;
        it.n++;
        it.cids[m.cid] = 1;
        if (g >= full) it.ok++;
        if (w) {
          it.wrong++;
          if (g > 0) it.half++;
          it.who.push(s.id);
          var av = String(r.a[i] || '').trim();
          if (av) it.ans[av] = (it.ans[av] || 0) + 1;
        }
        var u = U[s.id] || (U[s.id] = { sid: s.id, got: 0, full: 0, n: 0, wrong: [] });
        u.got += g;
        u.full += full;
        u.n++;
        if (w) u.wrong.push({ p: p, i: i, q: q, g: g, a: r.a[i] || '', m: m });
      });
      if (rowAny) {
        nRows++;
        any = true;
      }
    });
    if (any) {
      nMarks++;
      pidsUsed[p.id] = 1;
    }
  });
  // err：失分率（1 − 得分率）。客观题按对错给分，失分率就是错误率
  function fin(o) {
    return Object.keys(o).map(function (k) {
      var x = o[k];
      x.rate = x.full ? x.got / x.full : null;
      x.err = x.full ? 1 - x.got / x.full : 0;
      return x;
    });
  }
  var res = {
    types: fin(T).sort(function (a, b) {
      return a.rate - b.rate;
    }),
    kps: fin(K).sort(function (a, b) {
      return a.rate - b.rate;
    }),
    items: fin(I).sort(function (a, b) {
      return b.err - a.err || a.rate - b.rate;
    }),
    stus: fin(U).sort(function (a, b) {
      return b.wrong.length - a.wrong.length;
    }),
    nMarks: nMarks,
    nRows: nRows,
    rate: fullAll ? gotAll / fullAll : null,
    papers: Object.keys(pidsUsed),
  };
  CACHE[key] = res;
  return res;
}
/* 每道题（题库 id）的历史错误率，组题时显示在题目上 */
function qErrRate(qid) {
  var st = qStats(),
    n = 0,
    got = 0,
    full = 0;
  st.items.forEach(function (it) {
    if (it.q.qid === qid) {
      n += it.n;
      got += it.got;
      full += it.full;
    }
  });
  return n && full ? { n: n, err: 1 - got / full } : null;
}

export {
  qMigrate,
  qtByName,
  normQ,
  diffOf,
  normLetters,
  normJudge,
  splitKp,
  qtOf,
  OPT_L,
  QT_M,
  normPaper,
  normMark,
  isObj,
  qStats,
  paperById,
  QDIFF,
  qtName,
  papersSorted,
  qById,
  sortItems,
  QT,
  allKps,
  scoreText,
  applyScore,
  qUsage,
  qErrRate,
  PAPER_KINDS,
  kindName,
  paperTotal,
  paperSecs,
  paperMins,
  markOf,
  markStat,
  normRules,
  MULTI_RULES,
  rescorePaper,
  qParts,
  rowTotal,
  rowDone,
  rowParts,
  ensureMark,
  setPartScore,
  scoreA,
  rulesText,
  clearParts,
};
