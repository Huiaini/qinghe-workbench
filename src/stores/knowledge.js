import { uid, clamp, deepClone } from '../utils/common.js';
import { kwMigrate } from './handbook.js';
import { plainCJK, aiList } from '../services/question-parser.js';
import { CACHE, S, reindex } from './session.js';
import { qStats } from './questions.js';
import { curCls } from './classes.js';
import { progOf } from './teaching.js';
import { mathPlain } from '../utils/math.js';
import { IMG } from '../services/images.js';
import { VERSION } from '../config/app.js';
/* =========================================================
   知识库 · 数据层：知识体系（树）、知识卡片、和题库知识点的对应、班级掌握情况、大纲解析、知识包、示例
   S.kb.nodes  知识体系  [{ id, pid(上级；'' 是最上层的一册 / 一个模块), name, ord, lv(学习要求 0–4), key(重点), hard(难点), exam(考点),
                          hrs(建议课时), goal(课标要求 / 学习目标), alias[](题库里别的叫法), pre[](前置知识的 id), sub(学科，最上层用), ed(教材版本，最上层用), ct }]
   S.kb.cards  知识卡片  [{ id, nid(挂在哪个知识点上), type, title, body, more, img, tags[], src, star, qid(对应题库里的题), ct, ut }]
   ========================================================= */
var KB_LV = ['', '了解', '理解', '掌握', '运用'];
var KB_FLAGS = [
  ['key', '重点', 'blue'],
  ['hard', '难点', 'red'],
  ['exam', '考点', 'amber'],
];
/* 卡片类型：a 是正文的叫法，b 是补充内容的叫法；fold：补充内容默认收起（例题的解答） */
var KB_TYPES = [
  { id: 'concept', t: '概念', c: '#2f7ff0', a: '定义 / 内容', b: '理解要点、举例' },
  { id: 'rule', t: '公式定理', c: '#7a5af5', a: '公式 / 定理 / 法则 / 性质', b: '适用条件、推导、常用变形' },
  { id: 'method', t: '方法', c: '#14a096', a: '方法、步骤', b: '适用情形、示例' },
  { id: 'example', t: '例题', c: '#5c5c5a', a: '题目', b: '解答与点拨', fold: 1 },
  { id: 'pitfall', t: '易错', c: '#e5483b', a: '易错点 / 典型错误', b: '正解与辨析' },
  { id: 'memo', t: '口诀', c: '#d98a00', a: '口诀 / 记忆方法', b: '怎么理解、怎么用' },
  { id: 'exam', t: '考法', c: '#d6478c', a: '常见考法', b: '分值、题型、命题方向' },
  { id: 'extend', t: '拓展', c: '#3a9a55', a: '拓展内容 / 素材', b: '出处、用法' },
  { id: 'teach', t: '教学建议', c: '#8a6d3b', a: '教学建议', b: '备注' },
];
var KB_TM = {};
KB_TYPES.forEach(function (x, i) {
  x.i = i;
  KB_TM[x.id] = x;
});
function kbType(id) {
  return KB_TM[id] || KB_TM.concept;
}
/* 类型名 → 类型：认得「易混点」「典例」「顺口溜」「命题规律」这些常见叫法 */
function kbTypeByName(t) {
  t = String(t || '');
  if (KB_TM[t]) return t;
  for (var i = 0; i < KB_TYPES.length; i++) if (KB_TYPES[i].t === t) return KB_TYPES[i].id;
  if (/易错|易混|误区|警示|陷阱|辨析|注意/.test(t)) return 'pitfall';
  if (/例题|^例\s*\d*$|典例|真题|母题|范例/.test(t)) return 'example';
  if (/口诀|顺口溜|记忆|巧记|速记/.test(t)) return 'memo';
  if (/考法|考情|考点|命题|考向|考查/.test(t)) return 'exam';
  if (/教学|教法|建议|活动|导入|板书|学法/.test(t)) return 'teach';
  if (/拓展|延伸|素材|背景|数学史|阅读|链接|应用/.test(t)) return 'extend';
  if (/公式|定理|法则|性质|判定|定律|公理|推论|运算律|原理|规则/.test(t)) return 'rule';
  if (/方法|技巧|步骤|思路|策略|模型|解法|规律/.test(t)) return 'method';
  if (/概念|定义|含义|意义|要点|知识/.test(t)) return 'concept';
  return '';
}
function kbSplit(s) {
  return String(s || '')
    .split(/[,，、;；\/｜|\n]+/)
    .map(function (x) {
      return x.trim();
    })
    .filter(Boolean);
}
function kbLvOf(t) {
  t = String(t || '');
  if (/^[0-4]$/.test(t)) return +t;
  if (/运用|应用|综合/.test(t)) return 4;
  if (/掌握|^会/.test(t)) return 3;
  if (/理解/.test(t)) return 2;
  if (/了解|知道|认识|识记/.test(t)) return 1;
  return 0;
}

/* ---------- 规范化（迁移、导入、AI 结果都走这里） ---------- */
function kbId(x) {
  return String(x == null ? '' : x)
    .replace(/[^\w\-]/g, '')
    .slice(0, 40);
} // id 只留字母、数字、下划线和短横（备份文件是外面来的）
function kbNormNode(n) {
  n = n && typeof n === 'object' ? n : {};
  var o = {
    id: kbId(n.id) || uid('kn'),
    pid: kbId(n.pid),
    name: String(n.name || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80),
    ord: +n.ord || 0,
    lv: clamp(Math.round(+n.lv) || 0, 0, 4),
    hrs: +n.hrs > 0 ? Math.round(+n.hrs * 10) / 10 : 0,
    goal: String(n.goal || '').trim(),
    alias: (Array.isArray(n.alias) ? n.alias : kbSplit(n.alias))
      .map(function (x) {
        return String(x).trim();
      })
      .filter(Boolean)
      .slice(0, 12),
    pre: Array.isArray(n.pre) ? n.pre.map(kbId).filter(Boolean).slice(0, 12) : [],
    ct: +n.ct || Date.now(),
  };
  KB_FLAGS.forEach(function (f) {
    if (n[f[0]]) o[f[0]] = 1;
  });
  if (n.sub) o.sub = String(n.sub).trim().slice(0, 20);
  if (n.ed) o.ed = String(n.ed).trim().slice(0, 30);
  return o;
}
function kbNormCard(c) {
  c = c && typeof c === 'object' ? c : {};
  var o = {
    id: kbId(c.id) || uid('kc'),
    nid: kbId(c.nid),
    type: KB_TM[c.type] ? c.type : kbTypeByName(c.type) || 'concept',
    title: String(c.title || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80),
    body: String(c.body || '').trim(),
    more: String(c.more || '').trim(),
    img: kbId(c.img),
    tags: (Array.isArray(c.tags) ? c.tags : kbSplit(c.tags))
      .map(function (x) {
        return String(x).trim();
      })
      .filter(Boolean)
      .slice(0, 8),
    src: String(c.src || '')
      .trim()
      .slice(0, 60),
    star: c.star ? 1 : 0,
    ct: +c.ct || Date.now(),
    ut: +c.ut || +c.ct || Date.now(),
  };
  if (c.qid && kbId(c.qid)) o.qid = kbId(c.qid);
  if (c.md) o.md = 1; // 正文是 Markdown（从 AI 助手存进来的成篇内容）
  return o;
}
function kbMigrate(s) {
  var k = s.kb && typeof s.kb === 'object' && !Array.isArray(s.kb) ? s.kb : {};
  var nodes = (Array.isArray(k.nodes) ? k.nodes : [])
      .filter(function (n) {
        return n && String(n.name || '').trim();
      })
      .map(kbNormNode),
    m = {};
  nodes.forEach(function (n) {
    m[n.id] = n;
  });
  nodes.forEach(function (n) {
    if (n.pid && (!m[n.pid] || n.pid === n.id)) n.pid = '';
    n.pre = n.pre.filter(function (x) {
      return m[x] && x !== n.id;
    });
  });
  // 上级连成了圈的（不该出现，备份文件被改过才会有）：挂回最上层
  nodes.forEach(function (n) {
    var x = n,
      g = 0;
    while (x && x.pid && g++ <= nodes.length) x = m[x.pid];
    if (g > nodes.length) n.pid = '';
  });
  var top = nodes.filter(function (n) {
    return !n.pid;
  })[0];
  var cards = (Array.isArray(k.cards) ? k.cards : [])
    .filter(function (c) {
      return c && (c.title || c.body || c.img);
    })
    .map(kbNormCard);
  cards.forEach(function (c) {
    if (!m[c.nid]) c.nid = top ? top.id : '';
  });
  var w = kwMigrate(k); // 工作手册的分类和条目
  s.kb = {
    nodes: nodes,
    cards: cards.filter(function (c) {
      return c.nid;
    }),
    wcats: w.wcats,
    work: w.work,
  };
  if (typeof s.settings.kbCur !== 'string') s.settings.kbCur = '';
  return s;
}

/* ---------- 索引：每次改完数据（save）自动重建 ---------- */
/* 知识点名字的比对：去掉章节编号、空格和标点。「14.2 乘法公式」「乘法公式」算同一个 */
var KB_NUM_RE =
  /^(第\s*[一二三四五六七八九十百零〇两\d]+\s*(?:课时|章|节|单元|课|讲|篇|编|部分|模块)|(Unit|Module|Chapter|Lesson|Topic)\s*\d+|(专题|主题|板块|模块|考点|知识点)\s*[一二三四五六七八九十\d]+|\d+(\.\d+)+|\d+[\.、．](?!\d)|[一二三四五六七八九十]+[、．.]|[（(][一二三四五六七八九十\d]+[)）]|[①-⑳])\s*[:：]?\s*/i;
function kbPlain(name) {
  var t = String(name || '')
    .trim()
    .replace(KB_NUM_RE, '')
    .trim();
  return t || String(name || '').trim();
} // 「14.2 乘法公式」→「乘法公式」，给题目标知识点时用
function kbNorm(s) {
  return plainCJK(s)
    .trim()
    .replace(KB_NUM_RE, '')
    .replace(/[\s·・,，、;；:：()（）\[\]【】《》“”"'‘’\-—_.。]/g, '')
    .toLowerCase();
}
function kbNames(n) {
  return [n.name].concat(n.alias || []);
}
function kbIdx() {
  if (CACHE.kb) return CACHE.kb;
  var K = S.kb,
    m = {},
    kids = { '': [] },
    cards = {};
  K.nodes.forEach(function (n) {
    m[n.id] = n;
    kids[n.id] = [];
  });
  K.nodes.forEach(function (n) {
    kids[m[n.pid] ? n.pid : ''].push(n);
  });
  Object.keys(kids).forEach(function (k) {
    kids[k].sort(function (a, b) {
      return a.ord - b.ord || a.ct - b.ct;
    });
  });
  K.cards.forEach(function (c) {
    (cards[c.nid] || (cards[c.nid] = [])).push(c);
  });
  Object.keys(cards).forEach(function (k) {
    cards[k].sort(function (a, b) {
      return kbType(a.type).i - kbType(b.type).i || a.ct - b.ct;
    });
  });
  var depth = {},
    order = [],
    kp = {},
    cn = {},
    leaf = {},
    hrs = {};
  (function walk(pid, d) {
    if (d > 12) return;
    kids[pid].forEach(function (n) {
      depth[n.id] = d;
      order.push(n);
      walk(n.id, d + 1);
    });
  })('', 0);
  // 题库的知识点叫什么 → 对应哪个节点。最上层（册）不参与；重名的归前面（也就是更靠上）的那个
  order.forEach(function (n) {
    if (depth[n.id])
      kbNames(n).forEach(function (x) {
        var k = kbNorm(x);
        if (k && !kp[k]) kp[k] = n.id;
      });
  });
  // 自下而上：每个节点连同下级一共多少张卡片、多少个知识点（没有下级的节点）、多少课时
  for (var i = order.length - 1; i >= 0; i--) {
    var n = order[i],
      c = (cards[n.id] || []).length,
      l = kids[n.id].length ? 0 : depth[n.id] ? 1 : 0,
      h = 0;
    kids[n.id].forEach(function (x) {
      c += cn[x.id];
      l += leaf[x.id];
      h += hrs[x.id];
    });
    cn[n.id] = c;
    leaf[n.id] = l;
    hrs[n.id] = n.hrs || h;
  }
  return (CACHE.kb = {
    m: m,
    kids: kids,
    cards: cards,
    depth: depth,
    order: order,
    kp: kp,
    cn: cn,
    leaf: leaf,
    hrs: hrs,
  });
}
function kbNode(id) {
  return id ? kbIdx().m[id] || null : null;
}
function kbKids(id) {
  return kbIdx().kids[id || ''] || [];
}
function kbCard(id) {
  for (var i = 0; i < S.kb.cards.length; i++) if (S.kb.cards[i].id === id) return S.kb.cards[i];
  return null;
}
function kbPath(id) {
  var I = kbIdx(),
    out = [],
    n = I.m[id],
    g = 0;
  while (n && g++ < 20) {
    out.unshift(n);
    n = I.m[n.pid];
  }
  return out;
}
function kbPathText(id, from) {
  return kbPath(id)
    .slice(from || 0)
    .map(function (n) {
      return n.name;
    })
    .join(' › ');
}
function kbSub(id) {
  // 这个节点和它下面所有节点的 id，按目录顺序
  var I = kbIdx(),
    out = [];
  (function walk(x) {
    if (!I.m[x]) return;
    out.push(x);
    I.kids[x].forEach(function (k) {
      walk(k.id);
    });
  })(id);
  return out;
}
function kbSubSet(id) {
  var o = {};
  kbSub(id).forEach(function (x) {
    o[x] = 1;
  });
  return o;
}
function kbCardsOf(id, deep) {
  var I = kbIdx(),
    out = [];
  (deep ? kbSub(id) : [id]).forEach(function (x) {
    out = out.concat(I.cards[x] || []);
  });
  return out;
}
function kbNodeOfKp(k) {
  return kbIdx().kp[kbNorm(k)] || '';
}
/* 一道题挂在哪些节点上（连同它们的上级） */
function kbUp(ids) {
  var I = kbIdx(),
    seen = {};
  ids.forEach(function (id) {
    for (var x = I.m[id], g = 0; x && g++ < 20; x = I.m[x.pid]) seen[x.id] = 1;
  });
  return seen;
}
/* 题库和知识体系的对应：每个节点（含下级）有多少道题；题库里还没归到体系里的知识点 */
function kbQIdx() {
  if (CACHE.kbq) return CACHE.kbq;
  var I = kbIdx(),
    n = {},
    un = {},
    none = 0;
  S.qb.forEach(function (q) {
    if (!q.kp.length) {
      none++;
      return;
    }
    var hit = [];
    q.kp.forEach(function (k) {
      var id = I.kp[kbNorm(k)];
      if (id) hit.push(id);
      else un[k] = (un[k] || 0) + 1;
    });
    Object.keys(kbUp(hit)).forEach(function (id) {
      n[id] = (n[id] || 0) + 1;
    });
  });
  return (CACHE.kbq = { n: n, un: un, none: none });
}
function kbQsOf(id) {
  var set = kbSubSet(id),
    I = kbIdx();
  return S.qb.filter(function (q) {
    return q.kp.some(function (k) {
      return set[I.kp[kbNorm(k)]];
    });
  });
}
/* 掌握情况：批改过的每道题按知识点归到节点上（下级的算进上级），算得分率 */
function kbStats(opt) {
  opt = opt || {};
  var key = 'kbs' + (opt.cid || '') + '|' + (opt.since || '');
  if (CACHE[key]) return CACHE[key];
  var I = kbIdx(),
    st = qStats(opt),
    by = {},
    own = {},
    un = {};
  function add(o, id, it) {
    var b = o[id] || (o[id] = { got: 0, full: 0, n: 0, wrong: 0, list: [] });
    b.got += it.got;
    b.full += it.full;
    b.n += it.n;
    b.wrong += it.wrong;
    b.list.push(it);
  }
  st.items.forEach(function (it) {
    var hit = [];
    it.q.kp.forEach(function (k) {
      var id = I.kp[kbNorm(k)];
      if (id) {
        hit.push(id);
        return;
      }
      var u = un[k] || (un[k] = { k: k, got: 0, full: 0, n: 0 });
      u.got += it.got;
      u.full += it.full;
      u.n += it.n;
    });
    hit
      .filter(function (id, i) {
        return hit.indexOf(id) === i;
      })
      .forEach(function (id) {
        add(own, id, it);
      }); // own：题目直接标在这个节点上的
    Object.keys(kbUp(hit)).forEach(function (id) {
      add(by, id, it);
    }); // by：连下级的一起算
  });
  [by, own].forEach(function (o) {
    Object.keys(o).forEach(function (id) {
      o[id].rate = o[id].full ? o[id].got / o[id].full : null;
    });
  });
  var unl = Object.keys(un).map(function (k) {
    un[k].rate = un[k].full ? un[k].got / un[k].full : null;
    return un[k];
  });
  return (CACHE[key] = { by: by, own: own, un: unl, nRows: st.nRows, rate: st.rate });
}
/* 现在教到哪儿了：教学进度里当前班的课题 → 知识体系里同名的节点 */
function kbTeaching() {
  var c = curCls(),
    p = c && S.units.length ? progOf(c.id) : null,
    u = p && p.cur;
  if (!u) return '';
  var id = kbNodeOfKp(u.name);
  return id || '';
}

/* ---------- 改知识体系 ---------- */
function kbNextOrd(pid) {
  var k = kbKids(pid);
  return k.length ? k[k.length - 1].ord + 1 : 1;
}
/* 一次加一串：list 是 [{ name, d(相对层级), hrs, lv, key, hard, exam, goal, alias }]，按 d 自动挂到上一条的下面 */
function kbAddList(pid, list) {
  var stack = [pid || ''],
    ordAt = {},
    made = [],
    t = Date.now();
  list.forEach(function (it, i) {
    if (!it || !String(it.name || '').trim()) return;
    var d = clamp(it.d || 0, 0, stack.length - 1),
      par = stack[d];
    if (ordAt[par] === undefined) ordAt[par] = kbNextOrd(par);
    var n = kbNormNode(Object.assign({}, it, { id: it.id || '', pid: par, ord: ordAt[par]++, ct: t + i }));
    S.kb.nodes.push(n);
    made.push(n);
    stack.length = d + 1;
    stack.push(n.id);
  });
  reindex();
  return made;
}
function kbReorder(ids) {
  ids.forEach(function (id, i) {
    var n = kbNode(id);
    if (n) n.ord = i + 1;
  });
  reindex();
}
function kbShift(id, dir) {
  // 上移 -1 / 下移 +1
  var n = kbNode(id);
  if (!n) return false;
  var sib = kbKids(n.pid).map(function (x) {
      return x.id;
    }),
    i = sib.indexOf(id),
    j = i + dir;
  if (j < 0 || j >= sib.length) return false;
  sib.splice(i, 1);
  sib.splice(j, 0, id);
  kbReorder(sib);
  return true;
}
function kbIndent(id) {
  // 降一级：变成上一条的下级
  var n = kbNode(id);
  if (!n) return false;
  var sib = kbKids(n.pid),
    i = sib.indexOf(n);
  if (i <= 0) return false;
  var p = sib[i - 1],
    o = kbNextOrd(p.id);
  n.pid = p.id;
  n.ord = o;
  reindex();
  return true;
}
function kbOutdent(id) {
  // 升一级：排到原来上级的后面
  var n = kbNode(id),
    p = n && kbNode(n.pid);
  if (!p) return false;
  var sib = kbKids(p.pid).map(function (x) {
    return x.id;
  });
  n.pid = p.pid;
  reindex();
  sib.splice(sib.indexOf(p.id) + 1, 0, id);
  kbReorder(sib);
  return true;
}
function kbMoveTo(id, pid) {
  var n = kbNode(id);
  if (!n || (pid && kbSubSet(id)[pid]) || (pid && !kbNode(pid))) return false;
  var o = kbNextOrd(pid || '');
  n.pid = pid || '';
  n.ord = o;
  reindex();
  return true;
}
function kbDel(id) {
  var set = kbSubSet(id);
  S.kb.nodes = S.kb.nodes.filter(function (n) {
    return !set[n.id];
  });
  S.kb.cards = S.kb.cards.filter(function (c) {
    return !set[c.nid];
  });
  S.kb.nodes.forEach(function (n) {
    n.pre = n.pre.filter(function (x) {
      return !set[x];
    });
  });
  reindex();
}

/* ---------- 大纲 → 知识体系：缩进、# 标题、「第 X 章 / 14.1 / 一、/（1）」这些编号都认 ---------- */
function kbMark(t) {
  var m;
  if ((m = /^第\s*[一二三四五六七八九十百零〇两\d]+\s*(章|单元|部分|篇|编|模块|册)/.exec(t)))
    return { c: 'ch', keep: 1 };
  if ((m = /^(Unit|Module|Chapter)\s*\d+/i.exec(t))) return { c: 'ch', keep: 1 };
  if ((m = /^第\s*[一二三四五六七八九十百零〇两\d]+\s*(节|课|讲|框)/.exec(t))) return { c: 'sec', keep: 1 };
  if ((m = /^(Lesson|Section|Topic)\s*\d+/i.exec(t))) return { c: 'sec', keep: 1 };
  if ((m = /^(专题|主题|板块|考点)\s*[一二三四五六七八九十\d]+/.exec(t))) return { c: 'tp', keep: 1 };
  if ((m = /^\d+((?:\.\d+)+)(?!\d)/.exec(t))) return { c: 'd' + (m[1].split('.').length - 1), keep: 1 };
  if ((m = /^[一二三四五六七八九十]+[、．.]\s*/.exec(t))) return { c: 'cn', cut: m[0].length };
  if ((m = /^[（(][一二三四五六七八九十]+[)）]\s*/.exec(t))) return { c: 'pcn', cut: m[0].length };
  if ((m = /^\d+[、．.](?!\d)\s*/.exec(t))) return { c: 'n', cut: m[0].length };
  if ((m = /^[（(]\d+[)）]\s*/.exec(t))) return { c: 'pn', cut: m[0].length };
  if ((m = /^[①-⑳]\s*/.exec(t))) return { c: 'cir', cut: m[0].length };
  return null;
}
function kbParseOutline(text) {
  var lines = plainCJK(text)
    .replace(/\r/g, '')
    .split('\n')
    .filter(function (l) {
      return l.trim();
    });
  if (!lines.length) return [];
  var minH = 9,
    rows = lines
      .map(function (raw) {
        var lead = /^[ \t\u3000\u00a0]*/.exec(raw)[0],
          ind = 0;
        for (var i = 0; i < lead.length; i++) ind += lead[i] === '\t' ? 4 : lead[i] === '\u3000' ? 2 : 1;
        var t = raw.trim(),
          md = /^(#{1,6})\s+/.exec(t),
          hd = md ? md[1].length : 0;
        if (md) {
          t = t.slice(md[0].length);
          minH = Math.min(minH, hd);
        }
        var bul = /^([-*•·●○▪■□◆◇➢➤►▶+])\s+/.exec(t);
        if (bul) t = t.slice(bul[0].length);
        return { ind: ind, hd: hd, t: t.replace(/\*\*/g, '').trim() };
      })
      .filter(function (r) {
        return r.t;
      });
  var useInd = rows.some(function (r) {
      return r.ind > 0 || r.hd;
    }),
    out = [];
  if (useInd) {
    // 缩进 / 标题层级：比上一条靠里就是它的下级
    var lastH = -1,
      st = [];
    rows.forEach(function (r) {
      var v = r.hd ? (r.hd - minH) * 100 : (lastH + 1) * 100 + r.ind;
      if (r.hd) lastH = r.hd - minH;
      while (st.length && st[st.length - 1] >= v) st.pop();
      r.d = st.length;
      st.push(v);
      var mk = kbMark(r.t);
      if (mk && mk.cut) r.t = r.t.slice(mk.cut);
    });
  } else {
    // 没有缩进：看编号。同一种编号是同一级；新出现的编号比上一种低一级；没编号的归到上一条有编号的下面
    var rank = {},
      last = -1,
      any = false,
      head = rows.length > 2 && !kbMark(rows[0].t) && !!kbMark(rows[1].t) ? 1 : 0; // 第一行是书名、后面才是章节：书名当最上层
    rows.forEach(function (r, ri) {
      var mk = kbMark(r.t);
      if (head) {
        if (!ri) {
          r.d = 0;
          return;
        }
        if (last < 0) last = 0;
      }
      if (!mk) {
        r.d = any || head ? last + 1 : 0;
        return;
      }
      any = true;
      if (rank[mk.c] === undefined) rank[mk.c] = mk.c === 'ch' ? head : last + 1;
      r.d = last = rank[mk.c];
      Object.keys(rank).forEach(function (k) {
        if (rank[k] > r.d) delete rank[k];
      }); // 回到上一级后，下面的编号重新算
      if (mk.cut) r.t = r.t.slice(mk.cut);
    });
  }
  var prev = -1;
  rows.forEach(function (r) {
    var o = { name: r.t, d: Math.min(r.d, prev + 1, 7) },
      m;
    prev = o.d;
    if (
      (m = /\s*[（(\[【]?\s*(\d+(?:\.\d+)?)\s*课时\s*[)）\]】]?\s*$/.exec(o.name)) &&
      m.index > 0 &&
      !/第\s*$/.test(o.name.slice(0, m.index))
    ) {
      o.hrs = +m[1];
      o.name = o.name.slice(0, m.index);
    }
    o.name = o.name.replace(
      /\s*[（(\[【]\s*((?:重点|难点|考点|重难点|高频考点|了解|理解|掌握|运用|灵活运用|应用|知道|认识)(?:\s*[、,，\/ ]\s*(?:重点|难点|考点|重难点|高频考点|了解|理解|掌握|运用|灵活运用|应用|知道|认识))*)\s*[)）\]】]/g,
      function (a, g) {
        if (/重点|重难点/.test(g)) o.key = 1;
        if (/难点/.test(g)) o.hard = 1;
        if (/考点/.test(g)) o.exam = 1;
        var lv = kbLvOf(g);
        if (lv) o.lv = lv;
        return '';
      },
    );
    if (/[★☆]+\s*$/.test(o.name)) {
      o.key = 1;
      o.name = o.name.replace(/\s*[★☆]+\s*$/, '');
    }
    o.name = o.name.replace(/[：:]\s*$/, '').trim();
    if (o.name) out.push(o);
  });
  return out;
}
/* 一段文字 → 几张卡片：空行隔开；每段第一行是标题，可以带【概念】【易错】这样的类型；「解析 / 点拨 / 正解」后面算补充内容 */
function kbParseCards(text) {
  return plainCJK(text)
    .replace(/\r/g, '')
    .split(/\n\s*\n+/)
    .map(function (blk) {
      var ls = blk
        .split('\n')
        .map(function (l) {
          return l.replace(/\s+$/, '');
        })
        .filter(function (l) {
          return l.trim();
        });
      if (!ls.length) return null;
      var first = ls[0].trim(),
        type = '',
        m;
      if ((m = /^[【\[［（(]\s*([^】\]］）)]{1,8})\s*[】\]］）)]\s*/.exec(first))) {
        var t1 = kbTypeByName(m[1]);
        if (t1) {
          type = t1;
          first = first.slice(m[0].length);
        }
      }
      var title = '',
        body = ls.slice(1);
      if (ls.length === 1) {
        var k = first.search(/[:：]/);
        if (k > 0 && k <= 18 && k < first.length - 1) {
          title = first.slice(0, k);
          body = [first.slice(k + 1).trim()];
        } else body = [first];
      } else title = first.replace(/[:：]\s*$/, '');
      if (!type) type = kbTypeByName(title) || 'concept';
      var cut = -1;
      for (var i = title ? 0 : 1; i < body.length; i++)
        if (
          /^\s*(解析|解答|解\s*[:：]|答案|点拨|分析|正解|辨析|说明|提示|推导|适用|注意)\s*[:：]?/.test(
            body[i],
          )
        ) {
          cut = i;
          break;
        }
      var more = cut > 0 || (cut === 0 && title) ? body.slice(cut).join('\n') : '';
      if (more) body = body.slice(0, cut);
      return kbNormCard({ type: type, title: title, body: body.join('\n'), more: more });
    })
    .filter(function (c) {
      return c && (c.title || c.body);
    });
}

/* ---------- AI 的回复 → 知识体系 / 卡片 ---------- */
function kbPick1(o, keys) {
  for (var i = 0; i < keys.length; i++) {
    var v = o[keys[i]];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return '';
}
function kbTruthy(v) {
  return v === true || v === 1 || /^(是|true|yes|1|√|重点|难点|考点)$/i.test(String(v || '').trim());
}
function kbTreeFromAI(j) {
  var out = [];
  (function walk(list, d) {
    if (!Array.isArray(list) || d > 6) return;
    list.forEach(function (o) {
      if (typeof o === 'string') {
        if (o.trim()) out.push({ name: o.trim(), d: d });
        return;
      }
      if (!o || typeof o !== 'object') return;
      var name = String(kbPick1(o, ['name', '名称', 'title', '标题', '知识点', 'topic']) || '').trim();
      if (!name) return;
      var it = {
        name: name,
        d: d,
        hrs: +kbPick1(o, ['hours', '课时', 'hrs']) || 0,
        lv: kbLvOf(kbPick1(o, ['level', '要求', '学习要求', '层级', 'lv'])),
        goal: String(kbPick1(o, ['goal', '目标', '学习目标', '课标要求', 'desc', '说明']) || ''),
      };
      if (kbTruthy(kbPick1(o, ['key', '重点']))) it.key = 1;
      if (kbTruthy(kbPick1(o, ['hard', '难点']))) it.hard = 1;
      if (kbTruthy(kbPick1(o, ['exam', '考点', '高频考点']))) it.exam = 1;
      out.push(it);
      walk(kbPick1(o, ['children', '下级', '子节点', 'items', 'sections', 'points', '知识点列表']), d + 1);
    });
  })(aiList(j, ['tree', 'outline', 'chapters', '知识体系', '目录', '章节']), 0);
  return out;
}
function kbCardsFromAI(j) {
  return aiList(j, ['cards', '卡片', '知识卡片'])
    .map(function (o) {
      if (!o || typeof o !== 'object') return null;
      var body = kbPick1(o, ['body', '内容', '正文', 'content', '题目']),
        more = kbPick1(o, ['more', '补充', '解析', '解答', '说明', 'note', 'extra']);
      if (Array.isArray(body)) body = body.join('\n');
      if (Array.isArray(more)) more = more.join('\n');
      var c = kbNormCard({
        type: kbPick1(o, ['type', '类型']),
        title: kbPick1(o, ['title', '标题', 'name']),
        body: body,
        more: more,
        tags: kbPick1(o, ['tags', '标签']) || [],
      });
      c.node = String(kbPick1(o, ['node', '知识点', 'point', '所属知识点']) || '');
      return c.title || c.body ? c : null;
    })
    .filter(Boolean);
}
/* 发给 AI 的资料：这个节点的目录和卡片内容（公式转成普通文字，控制长度） */
function kbContext(id, max) {
  var I = kbIdx(),
    n = I.m[id];
  if (!n) return '';
  max = max || 5000;
  var h = '【知识库：' + kbPathText(id) + '】\n',
    base = I.depth[id];
  kbSub(id).forEach(function (x) {
    if (h.length > max) return;
    var k = I.m[x],
      pad = new Array(I.depth[x] - base + 1).join('  '),
      meta = [];
    if (k.lv) meta.push(KB_LV[k.lv]);
    KB_FLAGS.forEach(function (f) {
      if (k[f[0]]) meta.push(f[1]);
    });
    if (k.hrs) meta.push(k.hrs + ' 课时');
    h +=
      pad +
      '- ' +
      k.name +
      (meta.length ? '（' + meta.join('，') + '）' : '') +
      (k.goal ? '：' + k.goal.replace(/\s+/g, ' ') : '') +
      '\n';
    (I.cards[x] || []).forEach(function (c) {
      if (h.length > max) return;
      h +=
        pad +
        '  · [' +
        kbType(c.type).t +
        '] ' +
        (c.title ? c.title + '：' : '') +
        mathPlain(c.body)
          .replace(/\s*\n\s*/g, '；')
          .slice(0, 260) +
        (c.more && c.type !== 'example'
          ? '（' +
            mathPlain(c.more)
              .replace(/\s*\n\s*/g, '；')
              .slice(0, 160) +
            '）'
          : '') +
        '\n';
    });
  });
  if (h.length > max) h = h.slice(0, max) + '\n……（内容较多，后面的省略了）\n';
  return h;
}

/* ---------- 知识包：把一部分知识体系连同卡片、图片存成一个文件，发给同事导入 ---------- */
function kbPack(id) {
  var set = id ? kbSubSet(id) : null,
    I = kbIdx(),
    imgs = {};
  var nodes = I.order
    .filter(function (n) {
      return !set || set[n.id];
    })
    .map(function (n) {
      var o = deepClone(n);
      if (id && n.id === id) o.pid = '';
      o.pre = o.pre.filter(function (x) {
        return !set || set[x];
      });
      return o;
    });
  var cards = S.kb.cards
    .filter(function (c) {
      return !set || set[c.nid];
    })
    .map(function (c) {
      var o = deepClone(c);
      delete o.qid;
      delete o.star;
      return o;
    });
  cards.forEach(function (c) {
    if (c.img && IMG.url(c.img)) imgs[c.img] = IMG.url(c.img);
  });
  return {
    kbpack: 1,
    app: '教师班主任工作台',
    v: VERSION,
    name: id ? I.m[id].name : '知识库',
    at: Date.now(),
    nodes: nodes,
    cards: cards,
    imgs: imgs,
  };
}
/* 导入知识包：全部换成新的 id，挂到 pid 下面（'' 就是最上层），返回新加的最上层节点 */
function kbUnpack(d, pid) {
  if (!d || !Array.isArray(d.nodes) || !d.nodes.length) return null;
  var idm = {},
    t = Date.now(),
    tops = [],
    n0 = S.kb.nodes.length;
  d.nodes.forEach(function (n) {
    if (n && n.id) idm[n.id] = uid('kn');
  });
  var ord = kbNextOrd(pid || '');
  d.nodes.forEach(function (n, i) {
    if (!n || !idm[n.id] || !String(n.name || '').trim()) return;
    var o = kbNormNode(
      Object.assign({}, n, {
        id: idm[n.id],
        pid: idm[n.pid] || pid || '',
        ct: t + i,
        pre: (n.pre || [])
          .map(function (x) {
            return idm[x];
          })
          .filter(Boolean),
      }),
    );
    if (!idm[n.pid]) {
      o.ord = ord++;
      tops.push(o);
    }
    S.kb.nodes.push(o);
  });
  var nc = 0;
  (d.cards || []).forEach(function (c, i) {
    if (!c || !idm[c.nid]) return;
    var o = kbNormCard(Object.assign({}, c, { id: uid('kc'), nid: idm[c.nid], ct: t + i, ut: t + i }));
    if (o.img) {
      var u = d.imgs && d.imgs[o.img];
      if (typeof u === 'string' && /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/.test(u)) {
        var nid = uid('img');
        IMG.put(nid, u);
        o.img = nid;
      } else o.img = '';
    }
    delete o.qid;
    S.kb.cards.push(o);
    nc++;
  });
  reindex();
  return { tops: tops, nodes: S.kb.nodes.length - n0, cards: nc };
}

export {
  kbMigrate,
  kbNormNode,
  kbNormCard,
  kbId,
  kbSplit,
  kbPick1,
  kbIdx,
  kbNode,
  kbContext,
  kbSubSet,
  kbNorm,
  kbStats,
  kbTeaching,
  kbPath,
  kbType,
  kbNames,
  kbUp,
  KB_FLAGS,
  kbKids,
  KB_LV,
  kbQIdx,
  kbCardsOf,
  KB_TYPES,
  kbCard,
  kbPlain,
  kbPathText,
  kbQsOf,
  kbShift,
  kbIndent,
  kbOutdent,
  kbMoveTo,
  kbSub,
  kbDel,
  kbParseOutline,
  kbAddList,
  kbReorder,
  kbNodeOfKp,
  kbNextOrd,
  kbPack,
  kbUnpack,
  kbParseCards,
  kbTreeFromAI,
  kbCardsFromAI,
};
