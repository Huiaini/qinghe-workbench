import { mFrac, mRoot, toSup, toSub } from './office.js';
import {
  qtByName,
  normQ,
  diffOf,
  normLetters,
  normJudge,
  splitKp,
  qtOf,
  OPT_L,
  QT_M,
} from '../stores/questions.js';
import { sum } from '../utils/common.js';
/* ---------- AI 返回的 JSON ----------
   AI 常见的「不标准」：包在代码块里、前面有思考过程、数学式写成 LaTeX（\frac、\sqrt 让 JSON 直接报错）、
   中文引号、多余逗号、字符串里有没转义的引号或换行、输出到一半被截断。这里都尽量兼容，截断的只保留完整的部分 */
function looseJSON(s, start) {
  var i = start || 0,
    n = s.length,
    cut = false;
  function ws() {
    for (;;) {
      while (i < n && /[\s　﻿]/.test(s[i])) i++;
      if (s[i] === '/' && s[i + 1] === '/') {
        while (i < n && s[i] !== '\n') i++;
        continue;
      }
      if (s[i] === '/' && s[i + 1] === '*') {
        var e = s.indexOf('*/', i + 2);
        i = e < 0 ? n : e + 2;
        continue;
      }
      break;
    }
  }
  function str(q) {
    var close = q === '“' ? '”' : q === '「' ? '」' : q;
    i++;
    var out = '';
    while (i < n) {
      var c = s[i];
      if (c === '\\') {
        var d = s[i + 1];
        if (d === undefined) {
          i++;
          break;
        }
        if (d === 'u' && /^[0-9a-fA-F]{4}$/.test(s.substr(i + 2, 4))) {
          out += String.fromCharCode(parseInt(s.substr(i + 2, 4), 16));
          i += 6;
          continue;
        }
        if (/[bfnrt]/.test(d) && /[a-zA-Z]/.test(s[i + 2] || '')) {
          out += '\\' + d;
          i += 2;
          continue;
        } // \frac \times \neq：是 LaTeX，不是转义
        var map = { '"': '"', '\\': '\\', '/': '/', b: '', f: '', n: '\n', r: '', t: ' ', "'": "'" };
        if (map[d] !== undefined) {
          out += map[d];
          i += 2;
          continue;
        }
        out += '\\' + d;
        i += 2;
        continue;
      }
      if (c === close || (close !== '"' && c === '"') || (close === '"' && c === '”')) {
        var k = i + 1;
        while (k < n && /[ \t\r\n]/.test(s[k])) k++;
        if (k >= n || /[,}\]:：]/.test(s[k])) {
          i++;
          return out;
        }
        out += c;
        i++;
        continue; // 字符串里没转义的引号，当成内容
      }
      out += c;
      i++;
    }
    cut = true;
    return out;
  }
  function val() {
    ws();
    if (i >= n) {
      cut = true;
      return undefined;
    }
    var c = s[i];
    if (c === '{') return obj();
    if (c === '[') return arr();
    if (c === '"' || c === "'" || c === '“' || c === '「') return str(c);
    var m = /^-?\d+(\.\d+)?([eE][+-]?\d+)?(?=\s*[,}\]\n]|\s*$)/.exec(s.slice(i, i + 40));
    if (m) {
      i += m[0].length;
      return parseFloat(m[0]);
    }
    var w = /^(true|false|null)\b/.exec(s.slice(i, i + 6));
    if (w) {
      i += w[0].length;
      return w[0] === 'true' ? true : w[0] === 'false' ? false : null;
    }
    var st = i;
    while (i < n && !/[,}\]\n]/.test(s[i])) i++;
    return s.slice(st, i).trim();
  }
  function obj() {
    i++;
    var o = {};
    for (var g = 0; g < 100000; g++) {
      ws();
      if (i >= n) {
        cut = true;
        return o;
      }
      var c = s[i];
      if (c === '}') {
        i++;
        return o;
      }
      if (c === ',' || c === '，') {
        i++;
        continue;
      }
      var k;
      if (/["'“「]/.test(c)) k = str(c);
      else {
        var st = i;
        while (i < n && !/[:：\s,}]/.test(s[i])) i++;
        k = s.slice(st, i);
        if (i === st) {
          i++;
          continue;
        }
      }
      if (cut) return o;
      ws();
      if (s[i] === ':' || s[i] === '：') i++;
      var v = val();
      if (cut) {
        if (v !== undefined && typeof v !== 'object') o[k] = v;
        return o;
      }
      o[k] = v;
    }
    return o;
  }
  function arr() {
    i++;
    var a = [];
    for (var g = 0; g < 100000; g++) {
      ws();
      if (i >= n) {
        cut = true;
        return a;
      }
      var c = s[i];
      if (c === ']') {
        i++;
        return a;
      }
      if (c === ',' || c === '，') {
        i++;
        continue;
      }
      var v = val();
      if (cut) return a; // 被截断的最后一个元素不要
      a.push(v);
    }
    return a;
  }
  var r = val();
  return r;
}
/* LaTeX → 普通文字：\frac{a}{b} → a/b、\sqrt{x} → √x、x^{2} → x²、\times → × */
var TEX_SYM = {
  times: '×',
  div: '÷',
  cdot: '·',
  pm: '±',
  mp: '∓',
  le: '≤',
  leq: '≤',
  leqslant: '≤',
  ge: '≥',
  geq: '≥',
  geqslant: '≥',
  ne: '≠',
  neq: '≠',
  approx: '≈',
  equiv: '≡',
  pi: 'π',
  alpha: 'α',
  beta: 'β',
  gamma: 'γ',
  delta: 'δ',
  Delta: 'Δ',
  theta: 'θ',
  lambda: 'λ',
  mu: 'μ',
  sigma: 'σ',
  omega: 'ω',
  varphi: 'φ',
  phi: 'φ',
  rho: 'ρ',
  triangle: '△',
  perp: '⊥',
  parallel: '∥',
  infty: '∞',
  degree: '°',
  circ: '°',
  cdots: '⋯',
  ldots: '…',
  dots: '…',
  because: '∵',
  therefore: '∴',
  in: '∈',
  notin: '∉',
  cup: '∪',
  cap: '∩',
  subset: '⊂',
  subseteq: '⊆',
  emptyset: '∅',
  varnothing: '∅',
  rightarrow: '→',
  to: '→',
  leftarrow: '←',
  Rightarrow: '⇒',
  Leftrightarrow: '⇔',
  sim: '∼',
  cong: '≅',
  odot: '⊙',
  square: '□',
  quad: ' ',
  qquad: '  ',
  ',': '',
  ';': ' ',
  '!': '',
  ' ': ' ',
  '%': '%',
  '{': '{',
  '}': '}',
  '\\': '\n',
  backslash: '\\',
  prime: '′',
  angle: '∠',
  sum: '∑',
  int: '∫',
  log: 'log',
  lg: 'lg',
  ln: 'ln',
  sin: 'sin',
  cos: 'cos',
  tan: 'tan',
  max: 'max',
  min: 'min',
  lim: 'lim',
  overline: '',
  underline: '',
  boxed: '',
};
function deLatex(t) {
  t = String(t == null ? '' : t);
  if (!/\\[a-zA-Z(\[{,;! ]|\$|\^\{|_\{|\^[0-9a-z]|[A-Za-z]_[0-9a-z]/.test(t)) return t;
  t = t.replace(/\$\$?([^$]*)\$\$?/g, '$1').replace(/\\[()\[\]]/g, '');
  function grp(str, k) {
    // 从 str[k] 的 { 开始，取出配对的 {...}
    if (str[k] !== '{') {
      var m = /^\s*(\\[a-zA-Z]+|.)/.exec(str.slice(k));
      return m ? [m[1], k + m[0].length] : ['', k];
    }
    var d = 0;
    for (var j = k; j < str.length; j++) {
      if (str[j] === '{') d++;
      else if (str[j] === '}' && --d === 0) return [str.slice(k + 1, j), j + 1];
    }
    return [str.slice(k + 1), str.length];
  }
  for (var g = 0; g < 50; g++) {
    var m = /\\(d|t)?frac\s*/.exec(t);
    if (!m) break;
    var a = grp(t, m.index + m[0].length),
      b = grp(t, a[1]);
    var fa = deLatex(a[0]),
      fb = deLatex(b[0]),
      mix = /\d$/.test(t.slice(0, m.index)) && /^\d+$/.test(fa) && /^\d+$/.test(fb); // 带分数：6\frac{1}{2} → 6又1/2
    t = t.slice(0, m.index) + (mix ? '又' : '') + mFrac(fa, fb) + t.slice(b[1]);
  }
  for (g = 0; g < 50; g++) {
    m = /\\sqrt\s*(\[([^\]]*)\])?\s*/.exec(t);
    if (!m) break;
    var r = grp(t, m.index + m[0].length);
    t = t.slice(0, m.index) + mRoot(deLatex(r[0]), m[2] || '') + t.slice(r[1]);
  }
  t = t.replace(
    /\\(?:text|mathrm|mathbf|textbf|mathit|operatorname|vec|overrightarrow)\s*\{([^{}]*)\}/g,
    function (a, x) {
      return /vec|overrightarrow/.test(a) ? x + '⃗' : x;
    },
  );
  t = t.replace(/\\left|\\right|\\big|\\Big|\\displaystyle/g, '');
  t = t.replace(/\^\s*\\circ/g, '°');
  t = t.replace(/\\([a-zA-Z]+|[,;! %{}\\])/g, function (a, w) {
    return TEX_SYM[w] !== undefined ? TEX_SYM[w] : w;
  });
  t = t
    .replace(/\^\s*\{([^{}]*)\}/g, function (a, x) {
      return toSup(x);
    })
    .replace(/([A-Za-z0-9)\]′])\^(-?[A-Za-z0-9])/g, function (a, b, x) {
      return b + toSup(x);
    });
  t = t
    .replace(/_\s*\{([^{}]*)\}/g, function (a, x) {
      return toSub(x);
    })
    .replace(/([A-Za-z)])_([0-9a-z])(?![_0-9a-z])/g, function (a, b, x) {
      return b + toSub(x);
    });
  return t.replace(/\{([^{}]*)\}/g, '$1');
}
function deLatexDeep(v) {
  if (typeof v === 'string') return deLatex(v);
  if (Array.isArray(v)) return v.map(deLatexDeep);
  if (v && typeof v === 'object') {
    var o = {};
    Object.keys(v).forEach(function (k) {
      o[k] = deLatexDeep(v[k]);
    });
    return o;
  }
  return v;
}
/* 先把 LaTeX 的反斜杠补成合法的 JSON 转义：\frac → \\frac（不然 \f 会被当成换页符），\sqrt → \\sqrt */
function fixEsc(b) {
  var o = '';
  for (var i = 0; i < b.length; i++) {
    var c = b[i];
    if (c !== '\\') {
      o += c;
      continue;
    }
    var d = b[i + 1];
    if (d === '\\') {
      o += '\\\\';
      i++;
      continue;
    }
    if (d === 'u' && /^[0-9a-fA-F]{4}$/.test(b.substr(i + 2, 4))) {
      o += '\\u';
      i++;
      continue;
    }
    if (d === '"' || d === '/' || (/[bfnrt]/.test(d || '') && !/[a-zA-Z]/.test(b[i + 2] || ''))) {
      o += '\\' + d;
      i++;
      continue;
    }
    o += '\\\\';
  }
  return o;
}
function parseAIJSON(t, keepTex) {
  // keepTex：保留 $…$ 里的 LaTeX（知识库的卡片要画成真正的公式）
  t = String(t || '').replace(/<think>[\s\S]*?<\/think>/g, '');
  if (t.indexOf('</think>') >= 0) t = t.slice(t.lastIndexOf('</think>') + 8);
  var m = t.match(/\x60{3}(?:json|JSON)?\s*([\s\S]*?)(\x60{3}|$)/);
  if (m && /[\[{]/.test(m[1])) t = m[1];
  var i1 = t.search(/[\[{]/);
  if (i1 < 0) return null;
  var close = t.charAt(i1) === '[' ? ']' : '}',
    j = t.lastIndexOf(close),
    r;
  if (j > i1) {
    try {
      r = JSON.parse(fixEsc(t.slice(i1, j + 1)));
    } catch (e) {
      r = undefined;
    }
  }
  if (r === undefined) {
    try {
      r = looseJSON(t, i1);
    } catch (e2) {
      r = null;
    }
  }
  if (r === undefined || r === null || typeof r !== 'object') return null;
  return keepTex ? r : deLatexDeep(r);
}
/* AI 有时把数组包在对象里：{"questions": [...]}、{"data": {...}} —— 找出里面第一个对象数组 */
function aiList(j, keys) {
  if (Array.isArray(j)) return j;
  if (!j || typeof j !== 'object') return [];
  var ks = (keys || []).concat(['questions', 'items', 'list', 'data', 'result', 'results', '题目', '试题']);
  for (var i = 0; i < ks.length; i++) if (Array.isArray(j[ks[i]])) return j[ks[i]];
  var all = Object.keys(j).map(function (k) {
    return j[k];
  });
  for (i = 0; i < all.length; i++)
    if (
      Array.isArray(all[i]) &&
      all[i].some(function (x) {
        return x && typeof x === 'object';
      })
    )
      return all[i];
  return [j];
}
function aiToQ(o, base) {
  if (!o || typeof o !== 'object') return null;
  var g = function () {
    for (var i = 0; i < arguments.length; i++) {
      var v = o[arguments[i]];
      if (v !== undefined && v !== null && v !== '') return v;
    }
    return '';
  };
  var stem = g('stem', '题干', 'question', '题目');
  if (!stem) return null;
  var tp = qtByName(g('type', '题型')) || (base && base.type) || 'answer';
  var q = normQ({
    type: tp,
    stem: stem,
    opts: g('options', '选项', 'opts') || [],
    ans: Array.isArray(g('answer', '答案')) ? g('answer', '答案').join('；') : g('answer', '答案'),
    ana: g('analysis', '解析'),
    kp: g('points', '知识点', 'kp') || (base ? base.kp : []),
    diff: diffOf(g('difficulty', '难度') || (base ? base.diff : 2)),
    score: +g('score', '分值') || (base && base.type === tp ? base.score : 0),
  });
  if (base) {
    q.sub = base.sub;
    if (base.id) q.from = base.qid || base.id;
  }
  if ((q.type === 'choice' || q.type === 'multi') && q.opts.length < 2) q.type = 'blank';
  return q;
}
var Q_JSON_SPEC =
  '只输出一个 JSON 数组，不要任何解释。每道题一个对象，字段：type（题型：选择题/多选题/判断题/填空题/计算题/解答题/简答题/阅读题/写作）、stem（题干，填空用 ____ 表示空）、options（选择题的选项数组，不带 A. 前缀；其他题型给 []）、answer（答案：选择题给字母，判断题给 对 或 错，其他给完整答案；多个空用；隔开）、analysis（简要解析或评分要点）、points（知识点数组）、difficulty（基础/中档/较难）、score（建议分值，数字）。数学式用普通文字和 Unicode 符号书写（如 x²、√、≠、≤、π、分数写成 a/b），不要用 LaTeX。';

/* ---------- 从 Word / 网页复制来的题目：按题号、选项、答案、解析拆开 ---------- */
function splitOpts(ln) {
  if (!/^[A-H]\s*[.．、:：)）]/.test(ln)) return null;
  var re = /(?:^|\s)([A-H])\s*[.．、:：)）]\s*/g,
    m,
    pos = [];
  while ((m = re.exec(ln)))
    pos.push({
      l: m[1],
      s: m.index + (m[0].charAt(0) === ' ' || m[0].charAt(0) === '\t' ? 1 : 0),
      e: re.lastIndex,
    });
  if (!pos.length) return null;
  var out = [];
  pos.forEach(function (p, i) {
    out.push(ln.slice(p.e, i + 1 < pos.length ? pos[i + 1].s : ln.length).trim());
  });
  return out;
}
function collectAnswers(ln, map) {
  var rest = ln.replace(/(\d+)\s*[-~～—至]\s*(\d+)\s*[:：.．、]?\s*([A-H√×对错]+)/g, function (all, a, b, s) {
    a = +a;
    b = +b;
    var arr = s.length === b - a + 1 ? s.split('') : null;
    if (arr) for (var k = a; k <= b; k++) map[k] = arr[k - a];
    return ' ';
  });
  // 题号后面只认「. ． 、 : ：」，不认括号，免得把 (x + 2) 里的「2)」当成题号
  var re = /(?:^|\s)(\d+)\s*[.．、:：]\s*(.+?)(?=\s+\d+\s*[.．、:：]\s*\S|$)/g,
    m;
  while ((m = re.exec(rest))) {
    var v = m[2].trim();
    if (v) map[+m[1]] = v;
  }
}
function guessType(q) {
  if (q.opts.length >= 2) return normLetters(q.ans).length > 1 ? 'multi' : 'choice';
  var a = normJudge(q.ans);
  if ((a === '对' || a === '错') && /[（(]\s*[)）]\s*[。.]?$/.test(q.stem)) return 'judge';
  if (/_{2,}|＿{2,}|（\s{2,}）/.test(q.stem)) return 'blank';
  if (/^(计算|化简|解方程|解不等式|先化简|分解因式)/.test(q.stem)) return 'calc';
  if (/作文|写一篇|书面表达|不少于\s*\d+\s*字/.test(q.stem)) return 'write';
  return 'answer';
}
/* 从 PDF 里复制出来的字，有些其实是长得一模一样的「部首字符」（⼆ ⼦ ⽅），搜索、对知识点都对不上；统一换成正常的字 */
var ODD_CJK = /[\u2E80-\u2EF3\u2F00-\u2FD5]/g;
function plainCJK(s) {
  s = String(s === undefined || s === null ? '' : s);
  if (!ODD_CJK.test(s)) return s;
  ODD_CJK.lastIndex = 0;
  return s.replace(ODD_CJK, function (ch) {
    return ch.normalize ? ch.normalize('NFKC') : ch;
  });
}
function parseQText(text, keepNo) {
  var lines = plainCJK(text).replace(/\r\n?/g, '\n').replace(/　/g, ' ').split('\n');
  var qs = [],
    cur = null,
    secType = '',
    secScore = 0,
    inAns = false,
    ansMap = {},
    field = 'stem',
    pendNo = null;
  function finish() {
    if (cur) {
      qs.push(cur);
      cur = null;
    }
  }
  lines.forEach(function (raw) {
    var ln = raw.trim();
    if (!ln) return;
    // 答案表：「题号 1 2 3 …」下一行「答案 B C A …」
    var th = ln.match(/^题\s*号[\s:：]*(.+)$/);
    if (th) {
      var nos = th[1].trim().split(/\s+/);
      if (
        nos.every(function (x) {
          return /^\d+$/.test(x);
        })
      ) {
        pendNo = nos;
        finish();
        inAns = true;
        return;
      }
    }
    var ta = pendNo && ln.match(/^(答\s*案|选\s*项|正确答案)[\s:：]*(.*)$/);
    if (ta) {
      var vs = ta[2].trim().split(/\s{2,}|\t/);
      if (vs.length !== pendNo.length) vs = ta[2].trim().split(/\s+/);
      pendNo.forEach(function (no, k) {
        if (vs[k] !== undefined && vs[k] !== '') ansMap[+no] = vs[k];
      });
      pendNo = null;
      return;
    }
    pendNo = null;
    var sh = ln.match(/^[一二三四五六七八九十]+\s*[、.．]\s*([^（(，,：:\s]{1,10})(.*)$/);
    if (sh && qtByName(sh[1])) {
      finish();
      secType = qtByName(sh[1]);
      var sm = sh[2].match(/每(?:小)?(?:题|空)\s*(\d+(?:\.\d+)?)\s*分/);
      secScore = sm ? +sm[1] : 0;
      inAns = false;
      return;
    }
    if (/^【?(参考)?答案(与解析|及解析|解析)?】?\s*[:：]?\s*$/.test(ln)) {
      finish();
      inAns = true;
      return;
    }
    if (inAns) {
      collectAnswers(ln, ansMap);
      return;
    }
    var qm = ln.match(/^(\d{1,3})\s*[.．、)）]\s*(.*)$/);
    if (qm && !/^\d+\s*[.．]\d/.test(ln)) {
      finish();
      cur = {
        no: +qm[1],
        stem: qm[2],
        opts: [],
        ans: '',
        ana: '',
        kp: [],
        diff: 2,
        score: secScore,
        type: secType,
      };
      field = 'stem';
      var qsc = cur.stem.match(/^[（(]\s*(?:本(?:小)?题)?(?:满分)?(?:共)?\s*(\d+(?:\.\d+)?)\s*分\s*[)）]\s*/); // 「7.（10 分）解方程……」
      if (qsc) {
        cur.score = +qsc[1];
        cur.stem = cur.stem.slice(qsc[0].length);
      }
      var cut = cur.stem.search(/\s[A]\s*[.．、:：)）]/);
      if (cut > 0) {
        var ops0 = splitOpts(cur.stem.slice(cut + 1));
        if (ops0 && ops0.length >= 2) {
          cur.opts = ops0;
          cur.stem = cur.stem.slice(0, cut).trim();
          field = 'opts';
        }
      }
      return;
    }
    if (!cur) return;
    var am = ln.match(/^【?(答案|正确答案|参考答案)】?\s*[:：]?\s*(.*)$/);
    if (am) {
      cur.ans = am[2];
      field = 'ans';
      return;
    }
    var an = ln.match(/^【?(解析|分析|详解|点拨|评分标准)】?\s*[:：]?\s*(.*)$/);
    if (an) {
      cur.ana = an[2];
      field = 'ana';
      return;
    }
    var kp = ln.match(/^【?(知识点|考点)】?\s*[:：]?\s*(.*)$/);
    if (kp) {
      cur.kp = splitKp(kp[2]);
      field = 'kp';
      return;
    }
    var df = ln.match(/^【?难度】?\s*[:：]?\s*(.*)$/);
    if (df) {
      cur.diff = diffOf(df[1]);
      return;
    }
    var ops = splitOpts(ln);
    if (ops && (field === 'stem' || field === 'opts')) {
      cur.opts = cur.opts.concat(ops);
      field = 'opts';
      return;
    }
    if (field === 'ans') cur.ans += '\n' + ln;
    else if (field === 'ana') cur.ana += '\n' + ln;
    else if (field === 'opts' && cur.opts.length) cur.opts[cur.opts.length - 1] += ' ' + ln;
    else if (field !== 'kp') cur.stem += '\n' + ln;
  });
  finish();
  return qs
    .map(function (q) {
      if (!q.ans && ansMap[q.no] !== undefined) q.ans = ansMap[q.no];
      q.ans = String(q.ans).trim();
      if (!q.type) q.type = guessType(q);
      else if (q.type !== 'judge' && !q.opts.length && guessType(q) === 'judge') q.type = 'judge';
      if ((q.type === 'choice' || q.type === 'multi') && q.opts.length < 2)
        q.type = guessType({ opts: [], ans: q.ans, stem: q.stem });
      var o = normQ(q);
      if (!q.score) o.score = qtOf(o.type).def;
      if (keepNo) o.no = q.no;
      return o;
    })
    .filter(function (q) {
      return q.stem;
    });
}
/* ---------- 参考答案 / 评分标准 → 每题的题型、分值、答案、评分要点 ----------
   认得：大题标题「一、选择题（每小题 3 分）」；「1-5 BCADB」「1．B 2．C」；「题号 / 答案」表；
   「17．（8 分）解：……」；评分步骤「……4 分」「（2 分）」 */
function parseKeyText(text) {
  var lines = String(text || '')
    .replace(/\r\n?/g, '\n')
    .replace(/　/g, ' ')
    .split('\n');
  var items = {},
    secType = '',
    secScore = 0,
    cur = null,
    pendNo = null;
  function put(n, o) {
    if (!(n >= 1 && n <= 200)) return;
    var it = items[n] || (items[n] = { n: n, type: '', score: 0, ans: '', ana: '', marks: [] });
    Object.keys(o).forEach(function (k) {
      if (o[k] !== '' && o[k] !== undefined && o[k] !== 0) it[k] = o[k];
    });
    return it;
  }
  var objT = function (t) {
    return t === 'choice' || t === 'multi' || t === 'judge';
  };
  lines.forEach(function (raw) {
    var ln = raw.trim();
    if (!ln) return;
    var sh =
      ln.match(/^[一二三四五六七八九十]+\s*[、.．]\s*([^（(，,：:\s]{1,12})(.*)$/) ||
      ln.match(/^第[一二三四五六七八九十]+[部分大题]+\s*[、.．:：]?\s*([^（(，,：:\s]{1,12})(.*)$/);
    if (sh && qtByName(sh[1])) {
      secType = qtByName(sh[1]);
      var sm = sh[2].match(/每(?:小)?(?:题|空)\s*(\d+(?:\.\d+)?)\s*分/);
      secScore = sm ? +sm[1] : 0;
      cur = null;
      pendNo = null;
      return;
    }
    var th = ln.match(/^题\s*号[\s:：]*(.+)$/);
    if (th) {
      var nos = th[1].trim().split(/\s+/);
      if (
        nos.every(function (x) {
          return /^\d+$/.test(x);
        })
      ) {
        pendNo = nos;
        cur = null;
        return;
      }
    }
    var ta = pendNo && ln.match(/^(答\s*案|选\s*项|正确答案)[\s:：]*(.*)$/);
    if (ta) {
      var vs = ta[2].trim().split(/\s{2,}|\t/);
      if (vs.length !== pendNo.length) vs = ta[2].trim().split(/\s+/);
      pendNo.forEach(function (no, k) {
        if (vs[k]) put(+no, { ans: vs[k], type: secType, score: secScore });
      });
      pendNo = null;
      return;
    }
    pendNo = null;
    // 一行好几个答案：「1-5 BCADB」「1．B 2．C 3．A」「11．3   12．x≥2」
    var map = {},
      pairs = (ln.match(/(?:^|\s)\d+\s*[.．、:：]\s*\S/g) || []).length,
      rng = /\d+\s*[-~～—至]\s*\d+\s*[:：.．、]?\s*[A-H√×对错]{2,}/.test(ln);
    if (rng || pairs >= 2) {
      collectAnswers(ln, map);
      var ks = Object.keys(map);
      if (ks.length >= 2 || rng) {
        ks.forEach(function (k) {
          put(+k, {
            ans: map[k].replace(/[（(]\s*\d+(\.\d+)?\s*分\s*[)）]\s*$/, '').trim(),
            type: secType,
            score: secScore,
          });
        });
        cur = null;
        return;
      }
    }
    var qm = ln.match(/^(\d{1,3})\s*[.．、]\s*(.*)$/);
    if (qm && !/^\d+\.\d/.test(ln)) {
      // 答案里「13．108」是第 13 题答案 108；半角的「1.5」才当小数
      var n = +qm[1],
        rest = qm[2],
        sc = 0;
      var scm = rest.match(/^[（(]\s*(?:本(?:小)?题)?(?:满分)?(?:共)?\s*(\d+(?:\.\d+)?)\s*分\s*[)）]\s*/);
      if (scm) {
        sc = +scm[1];
        rest = rest.slice(scm[0].length);
      }
      var short = rest.length <= 40 && !/^(解|证|答|略)/.test(rest) && !/[：:]$/.test(rest);
      var tp =
        secType ||
        (objT(guessType({ opts: [], ans: rest, stem: '' })) ? 'choice' : short ? 'blank' : 'answer');
      if (objT(tp) && !/^[A-H]+$|^[对错√×]$/i.test(rest.replace(/\s/g, ''))) {
        if (secType) tp = secType;
      }
      var it = put(n, { type: tp, score: sc || secScore });
      if (it && ((short && !objT(tp)) || objT(tp))) {
        // 答案后面跟着的分值：「13．108（4 分）」「14．x=2 ……3 分」，分值单独记，不混进答案
        var tm = rest.match(
          /\s*(?:[（(]\s*(\d+(?:\.\d+)?)\s*分\s*[)）]|[…．.·]{2,}\s*(\d+(?:\.\d+)?)\s*分)\s*$/,
        );
        if (tm) {
          rest = rest.slice(0, tm.index);
          if (!sc) {
            sc = +(tm[1] || tm[2]);
            it.score = sc;
          }
        }
      }
      if (it) {
        if ((short && !objT(tp)) || objT(tp)) it.ans = rest.trim();
        else {
          it.ana = rest;
          it.ans = '';
        }
        it.exp = !!sc;
      }
      cur = it && !objT(tp) && !short ? it : it && !objT(tp) ? it : null;
      if (cur) {
        var mk0 = rest.match(/(?:[…．.·]{2,}\s*|[（(]\s*)(\d+(?:\.\d+)?)\s*分\s*[)）]?\s*$/);
        if (mk0) cur.marks.push(+mk0[1]);
      }
      return;
    }
    if (cur) {
      cur.ana += (cur.ana ? '\n' : '') + ln;
      var mk = ln.match(/(?:[…．.·]{2,}\s*|[（(]\s*)(\d+(?:\.\d+)?)\s*分\s*[)）]?\s*$/);
      if (mk) cur.marks.push(+mk[1]);
    }
  });
  var ns = Object.keys(items)
    .map(Number)
    .sort(function (a, b) {
      return a - b;
    });
  if (!ns.length) return [];
  var out = [],
    last = null,
    max = ns[ns.length - 1];
  for (var n = 1; n <= max; n++) {
    var it = items[n];
    if (!it) {
      out.push({
        n: n,
        type: last ? last.type : 'answer',
        score: last ? last.score : 0,
        ans: '',
        ana: '',
        miss: true,
      });
      continue;
    }
    if (!it.exp && it.marks.length) {
      // 评分步骤：递增就是累计分，取最后一个；不递增就加起来
      var inc = it.marks.every(function (v, i) {
        return !i || v > it.marks[i - 1];
      });
      var ms = inc ? it.marks[it.marks.length - 1] : sum(it.marks);
      if (!it.score || ms > it.score) it.score = ms;
    }
    if (!it.type)
      it.type =
        it.ans && /^[A-H]$/.test(it.ans.replace(/\s/g, ''))
          ? 'choice'
          : it.ans && /^[A-H]{2,}$/.test(it.ans.replace(/\s/g, ''))
            ? 'multi'
            : it.ana
              ? 'answer'
              : 'blank';
    else if (!objT(it.type) && /^[A-H]$/.test(it.ans.replace(/\s/g, '')) && !it.ana) it.type = 'choice'; // 英语完形、阅读的小题
    if (it.type === 'choice' || it.type === 'multi') {
      var L = normLetters(it.ans);
      if (L) {
        it.ans = L;
        if (L.length > 1) it.type = 'multi';
      }
    }
    if (it.type === 'judge') it.ans = normJudge(it.ans);
    if (!it.score) it.score = qtOf(it.type).def;
    out.push({ n: n, type: it.type, score: it.score, ans: it.ans, ana: (it.ana || '').trim() });
    last = it;
  }
  return out;
}
/* Excel 答案表：一行一题，表头有「题号」「答案」 */
function parseKeyRows(rows) {
  rows = (rows || []).filter(function (r) {
    return (
      r &&
      r.some(function (c) {
        return String(c || '').trim();
      })
    );
  });
  for (var h = 0; h < Math.min(3, rows.length); h++) {
    var hd = rows[h].map(function (x) {
        return String(x || '').replace(/\s/g, '');
      }),
      col = function (re) {
        for (var i = 0; i < hd.length; i++) if (re.test(hd[i])) return i;
        return -1;
      };
    var cN = col(/^题号$/),
      cA = col(/^(答案|标准答案|正确答案|参考答案)$/);
    if (
      cN < 0 ||
      cA < 0 ||
      (cN === 0 && rows[h + 1] && /^答案$/.test(String(rows[h + 1][0] || '').replace(/\s/g, '')))
    )
      continue;
    var cS = col(/^(分值|满分|分数)$/),
      cT = col(/^题型$/),
      cP = col(/^(评分要点|评分标准|解析|解答)$/),
      cK = col(/^(知识点|考点)$/);
    var out = [];
    rows.slice(h + 1).forEach(function (r) {
      var g = function (i) {
          return i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : '';
        },
        n = parseInt(g(cN), 10);
      if (!(n >= 1)) return;
      var ans = g(cA),
        tp =
          (cT >= 0 && qtByName(g(cT))) ||
          (/^[A-H]$/.test(ans)
            ? 'choice'
            : /^[A-H]{2,}$/.test(ans)
              ? 'multi'
              : /^(对|错|√|×|T|F)$/i.test(ans)
                ? 'judge'
                : ans.length <= 20
                  ? 'blank'
                  : 'answer');
      out.push({
        n: n,
        type: tp,
        score: parseFloat(g(cS)) || qtOf(tp).def,
        ans: tp === 'judge' ? normJudge(ans) : ans,
        ana: g(cP),
        kp: g(cK),
      });
    });
    return out.length ? out : null;
  }
  return null;
}
/* 判断一份文字是试卷（有题干）还是只有答案 */
function looksLikePaper(qs) {
  var mk = qs.filter(function (q) {
    return (
      q.stem.length >= 6 &&
      !/^(解|证明|证|答|略|[A-H]\s)/.test(q.stem) &&
      (q.stem.match(/(?:^|\s)\d+\s*[.．、]/g) || []).length < 2 &&
      /（\s*）|\(\s*\)|_{2,}|＿|求|计算|解方程|化简|证明|如图|已知|下列|若|[?？]|填空|判断/.test(q.stem)
    );
  }).length;
  return qs.length >= 2 && mk >= Math.max(2, qs.length * 0.4);
}

/* ---------- 不用 AI 的题型变换 ---------- */
/* 选择 → 填空：去掉选项，答案是正确选项的内容 */
function qToBlank(q) {
  if (q.type !== 'choice' || !q.opts.length) return null;
  var k = OPT_L.indexOf(normLetters(q.ans));
  if (k < 0 || !q.opts[k]) return null;
  var stem = q.stem.replace(/[（(]\s*[)）]\s*([。.？?]?)\s*$/, '____$1');
  if (stem === q.stem) stem = q.stem + '____';
  return normQ({
    sub: q.sub,
    type: 'blank',
    stem: stem,
    ans: q.opts[k],
    ana: q.ana,
    kp: q.kp,
    diff: Math.min(3, q.diff + 1),
    score: QT_M.blank.def,
    from: q.qid || q.id,
    img: q.img,
  });
}
/* 「下列……正确 / 错误的是」的选择题 → 每个选项变成一道判断题 */
function qToJudges(q) {
  // 只有选项本身是完整的判断句（算式、等式，或者「下列说法…」）时才拆，不然单看选项不知道在判断什么
  if (
    q.type !== 'choice' ||
    q.opts.length < 2 ||
    !/(下列|以下|下面)/.test(q.stem) ||
    !/(正确|错误|不正确|成立|不成立)/.test(q.stem)
  )
    return null;
  if (
    !q.opts.every(function (o) {
      return /[=≠<>≤≥]/.test(o);
    }) &&
    !/(说法|叙述|结论|命题)/.test(q.stem)
  )
    return null;
  var neg = /(错误|不正确|不成立)/.test(q.stem),
    key = normLetters(q.ans);
  return q.opts.map(function (o, i) {
    var isKey = key.indexOf(OPT_L[i]) >= 0,
      right = neg ? !isKey : isKey;
    return normQ({
      sub: q.sub,
      type: 'judge',
      stem: o + '（  ）',
      ans: right ? '对' : '错',
      ana: q.ana,
      kp: q.kp,
      diff: q.diff,
      score: QT_M.judge.def,
      from: q.qid || q.id,
    });
  });
}

export {
  plainCJK,
  aiList,
  Q_JSON_SPEC,
  parseAIJSON,
  aiToQ,
  qToBlank,
  qToJudges,
  splitOpts,
  guessType,
  parseQText,
  parseKeyRows,
  looksLikePaper,
  parseKeyText,
  deLatex,
};
