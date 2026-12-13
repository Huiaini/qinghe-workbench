import { toSub, toSup, ommlText, mtChar, MT3_SEL, mtText } from '../services/office.js';
import { deLatex } from '../services/question-parser.js';
import { esc } from './common.js';

/* ============================================================
   公式：题目里的公式存成 $…$ 包起来的 LaTeX，显示时画成真正的公式（浏览器自带的 MathML）
   - Word 自带公式（OMML）、MathType 公式导入时转成 LaTeX；简单的（x²、h₀）仍是普通文字
   - 从 Word、网页复制带公式的内容粘贴进输入框，公式自动转好
   - 「插入公式」面板：点按钮就能输入分数、根号、上下标、方程组等，边打边预览
   - 浏览器不支持 MathML 时，退回成普通文字（a/b、√、x²）
   ============================================================ */
var MX = (function () {
  var OPS = '+-−=<>≤≥≠≈≡×÷·±∓→←↔⇒⇐⇔↑↓∈∉⊂⊃⊆⊇∪∩∥⊥∠△∵∴()[]|,;:!/°%′″‴…⋯∼≌∽⇌⟶∘⊙∝≪≫∑∏∫∮⌒⌢‖⟨⟩{}';
  var SYM = {
    alpha: 'α',
    beta: 'β',
    gamma: 'γ',
    delta: 'δ',
    epsilon: 'ϵ',
    varepsilon: 'ε',
    zeta: 'ζ',
    eta: 'η',
    theta: 'θ',
    vartheta: 'ϑ',
    iota: 'ι',
    kappa: 'κ',
    lambda: 'λ',
    mu: 'μ',
    nu: 'ν',
    xi: 'ξ',
    pi: 'π',
    varpi: 'ϖ',
    rho: 'ρ',
    varrho: 'ϱ',
    sigma: 'σ',
    varsigma: 'ς',
    tau: 'τ',
    upsilon: 'υ',
    phi: 'ϕ',
    varphi: 'φ',
    chi: 'χ',
    psi: 'ψ',
    omega: 'ω',
    Gamma: 'Γ',
    Delta: 'Δ',
    Theta: 'Θ',
    Lambda: 'Λ',
    Xi: 'Ξ',
    Pi: 'Π',
    Sigma: 'Σ',
    Upsilon: 'Υ',
    Phi: 'Φ',
    Psi: 'Ψ',
    Omega: 'Ω',
    infty: '∞',
    partial: '∂',
    nabla: '∇',
    emptyset: '∅',
    varnothing: '∅',
    ell: 'ℓ',
    hbar: 'ℏ',
    triangle: '△',
    angle: '∠',
    square: '□',
    Box: '□',
    bigstar: '★',
    degree: '°',
    prime: '′',
    backslash: '\\',
    imath: 'ı',
    forall: '∀',
    exists: '∃',
    neg: '¬',
    lnot: '¬',
  };
  var OPC = {
    times: '×',
    div: '÷',
    cdot: '·',
    pm: '±',
    mp: '∓',
    ast: '∗',
    star: '⋆',
    circ: '∘',
    bullet: '∙',
    odot: '⊙',
    oplus: '⊕',
    otimes: '⊗',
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
    sim: '∼',
    simeq: '≃',
    cong: '≌',
    propto: '∝',
    ll: '≪',
    gg: '≫',
    lt: '<',
    gt: '>',
    in: '∈',
    notin: '∉',
    ni: '∋',
    subset: '⊂',
    supset: '⊃',
    subseteq: '⊆',
    supseteq: '⊇',
    subsetneqq: '⫋',
    cup: '∪',
    cap: '∩',
    setminus: '∖',
    mid: '∣',
    parallel: '∥',
    perp: '⊥',
    because: '∵',
    therefore: '∴',
    land: '∧',
    lor: '∨',
    wedge: '∧',
    vee: '∨',
    to: '→',
    rightarrow: '→',
    leftarrow: '←',
    leftrightarrow: '↔',
    Rightarrow: '⇒',
    Leftarrow: '⇐',
    Leftrightarrow: '⇔',
    longrightarrow: '⟶',
    longleftarrow: '⟵',
    iff: '⟺',
    implies: '⟹',
    mapsto: '↦',
    uparrow: '↑',
    downarrow: '↓',
    rightleftharpoons: '⇌',
    nearrow: '↗',
    searrow: '↘',
    cdots: '⋯',
    ldots: '…',
    dots: '…',
    vdots: '⋮',
    ddots: '⋱',
    colon: ':',
    vert: '|',
    Vert: '‖',
    lbrace: '{',
    rbrace: '}',
    langle: '⟨',
    rangle: '⟩',
    lfloor: '⌊',
    rfloor: '⌋',
    lceil: '⌈',
    rceil: '⌉',
    frown: '⌢',
    smile: '⌣',
    backsim: '∽',
    S: '§',
  };
  var BIG = {
    sum: '∑',
    prod: '∏',
    coprod: '∐',
    int: '∫',
    iint: '∬',
    iiint: '∭',
    oint: '∮',
    bigcup: '⋃',
    bigcap: '⋂',
  };
  var FN =
    'sin cos tan cot sec csc arcsin arccos arctan sinh cosh tanh log lg ln exp lim max min sup inf det deg dim gcd arg ker'.split(
      ' ',
    );
  var LIMOP = { lim: 1, max: 1, min: 1, sup: 1, inf: 1 };
  var ACC = {
    hat: '^',
    widehat: '^',
    bar: '‾',
    overline: '‾',
    tilde: '~',
    widetilde: '~',
    dot: '˙',
    ddot: '¨',
    vec: '→',
    overrightarrow: '→',
    overleftarrow: '←',
    overleftrightarrow: '↔',
    check: 'ˇ',
    breve: '˘',
    acute: '´',
    grave: '\u0060',
    overarc: '⌒',
    wideparen: '⏜',
  };
  var DEL = {
    '(': '(',
    ')': ')',
    '[': '[',
    ']': ']',
    '\\{': '{',
    '\\}': '}',
    '\\lbrace': '{',
    '\\rbrace': '}',
    '|': '|',
    '\\|': '‖',
    '\\Vert': '‖',
    '\\vert': '|',
    '\\langle': '⟨',
    '\\rangle': '⟩',
    '\\lfloor': '⌊',
    '\\rfloor': '⌋',
    '\\lceil': '⌈',
    '\\rceil': '⌉',
    '.': '',
    '/': '/',
    '<': '⟨',
    '>': '⟩',
    '⟨': '⟨',
    '⟩': '⟩',
    '‖': '‖',
    '{': '{',
    '}': '}',
  };

  function x(s) {
    return String(s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }
  function isCJK(c) {
    return /[\u3000-\u9fff\uff00-\uffef]/.test(c);
  }

  /* ---------- LaTeX → MathML ---------- */
  function Parser(s, o) {
    this.s = s;
    this.i = 0;
    this.o = o || {};
  }
  var P = Parser.prototype;
  P.peek = function () {
    return this.s[this.i];
  };
  P.ws = function () {
    while (this.i < this.s.length && /\s/.test(this.s[this.i])) this.i++;
  };
  P.cmd = function () {
    // 读一个 \命令，返回名字（不含 \）
    var s = this.s,
      j = this.i + 1;
    if (/[a-zA-Z]/.test(s[j] || '')) {
      while (j < s.length && /[a-zA-Z]/.test(s[j])) j++;
      var n = s.slice(this.i + 1, j);
      this.i = j;
      return n;
    }
    this.i = j + 1;
    return s[j] || '';
  };
  P.group = function () {
    // 必选参数：{...} 或单个记号
    this.ws();
    var c = this.peek();
    if (c === '{') {
      this.i++;
      var sv = this.inScript;
      this.inScript = false;
      var r = this.seq('}');
      this.inScript = sv;
      if (this.peek() === '}') this.i++;
      return r.length ? this.row(r) : this.ph();
    }
    if (c === undefined || c === '}' || c === '&') return this.ph();
    if (c === '\\') return this.atom();
    this.i++;
    return this.tok(c);
  };
  P.raw = function () {
    // {文字} 原样取出
    this.ws();
    if (this.peek() !== '{') {
      var c = this.s[this.i++] || '';
      return c;
    }
    var d = 0,
      st = ++this.i;
    for (; this.i < this.s.length; this.i++) {
      var ch = this.s[this.i];
      if (ch === '\\') {
        this.i++;
        continue;
      }
      if (ch === '{') d++;
      else if (ch === '}') {
        if (!d) break;
        d--;
      }
    }
    var out = this.s.slice(st, this.i);
    this.i++;
    return out;
  };
  P.opt = function () {
    // 可选参数 [...]
    this.ws();
    if (this.peek() !== '[') return null;
    this.i++;
    var r = this.seq(']');
    if (this.peek() === ']') this.i++;
    return r;
  };
  P.ph = function () {
    return this.o.ph ? '<mrow class="mx-ph"><mi mathvariant="normal">□</mi></mrow>' : '<mrow></mrow>';
  };
  P.row = function (a) {
    return a.length === 1 ? a[0] : '<mrow>' + a.join('') + '</mrow>';
  };
  P.tok = function (c) {
    if (/[0-9]/.test(c)) {
      var s = this.s,
        j = this.i;
      if (!this.inScript) {
        while (j < s.length && /[0-9.]/.test(s[j]) && !(s[j] === '.' && !/[0-9]/.test(s[j + 1] || ''))) j++;
      }
      var n = c + s.slice(this.i, j);
      this.i = j;
      return '<mn>' + n + '</mn>';
    }
    if (/[a-zA-Z]/.test(c)) return '<mi>' + c + '</mi>';
    if (c === '-') return '<mo>−</mo>';
    if (c === '*') return '<mo>×</mo>';
    if (c === "'") return '<mo>′</mo>';
    if (c === '~') return '<mspace width="0.3em"></mspace>';
    if (c === '<') return '<mo>&lt;</mo>';
    if (c === '>') return '<mo>&gt;</mo>';
    if (c === '&') return '<mo>&amp;</mo>';
    if (/[α-ωΑ-Ωϵϑϕϖϱς∞∂∇∅ℓ□]/.test(c)) return '<mi>' + c + '</mi>';
    if (/[⁰¹²³⁴⁵⁶⁷⁸⁹]/.test(c)) return '<mn>' + c + '</mn>';
    if (isCJK(c)) {
      var s2 = this.s,
        k = this.i;
      while (k < s2.length && isCJK(s2[k])) k++;
      var t = c + s2.slice(this.i, k);
      this.i = k;
      return '<mtext>' + x(t) + '</mtext>';
    }
    if (OPS.indexOf(c) >= 0)
      return (
        '<mo' +
        (c === '(' || c === ')' || c === '[' || c === ']' || c === '|' ? ' stretchy="false"' : '') +
        '>' +
        x(c) +
        '</mo>'
      );
    return '<mi>' + x(c) + '</mi>';
  };
  P.seq = function (stop) {
    var out = [];
    for (var g = 0; g < 5000; g++) {
      this.ws();
      var c = this.peek();
      if (c === undefined) break;
      if (stop && c === stop) break;
      if (c === '}' && stop !== '}') {
        this.i++;
        continue;
      }
      if (c === '&' && this.inTable) break;
      if (c === '\\' && this.s[this.i + 1] === '\\' && this.inTable) break;
      if (c === '\\' && /^\\(right|end)\b/.test(this.s.slice(this.i))) break;
      if (c === ']' && stop === ']') break;
      if (c === '^' || c === '_') {
        out.push(this.scripts('<mrow></mrow>', false));
        continue;
      }
      var a = this.atom();
      if (a === null) continue;
      if (a === '\u0000style') {
        out.push('<mstyle displaystyle="true">' + this.row(this.seq(stop)) + '</mstyle>');
        break;
      }
      out.push(this.scripts(a, this.lastBig));
    }
    return out;
  };
  P.scripts = function (base, big) {
    var sub = null,
      sup = null;
    for (var g = 0; g < 6; g++) {
      this.ws();
      var c = this.peek();
      if (c === '^' && sup === null) {
        this.i++;
        this.inScript = true;
        sup = this.group();
        this.inScript = false;
      } else if (c === '_' && sub === null) {
        this.i++;
        this.inScript = true;
        sub = this.group();
        this.inScript = false;
      } else if (c === "'" && sup === null) {
        var n = 0;
        while (this.peek() === "'") {
          this.i++;
          n++;
        }
        sup = '<mo>' + ['′', '″', '‴'][Math.min(n, 3) - 1] + '</mo>';
      } else break;
    }
    this.lastBig = false;
    if (sub === null && sup === null) return base;
    if (big) {
      if (sub !== null && sup !== null) return '<munderover>' + base + sub + sup + '</munderover>';
      return sub !== null ? '<munder>' + base + sub + '</munder>' : '<mover>' + base + sup + '</mover>';
    }
    if (sub !== null && sup !== null) return '<msubsup>' + base + sub + sup + '</msubsup>';
    return sub !== null ? '<msub>' + base + sub + '</msub>' : '<msup>' + base + sup + '</msup>';
  };
  P.delim = function () {
    this.ws();
    var s = this.s,
      c = s[this.i];
    if (c === '\\') {
      var n = this.cmd();
      return DEL['\\' + n] !== undefined ? DEL['\\' + n] : OPC[n] || '';
    }
    this.i++;
    return DEL[c] !== undefined ? DEL[c] : c;
  };
  P.env = function (name) {
    var ali = name.replace(/\*$/, '');
    if (ali === 'array') this.raw();
    this.inTable = (this.inTable || 0) + 1;
    var rows = [],
      cells = [],
      guard = 0;
    while (this.i < this.s.length && guard++ < 400) {
      cells.push(this.row(this.seq()));
      var c = this.peek();
      if (c === '&') {
        this.i++;
        continue;
      }
      if (c === '\\' && this.s[this.i + 1] === '\\') {
        this.i += 2;
        this.opt();
        rows.push(cells);
        cells = [];
        continue;
      }
      if (/^\\end\b/.test(this.s.slice(this.i))) {
        this.i += 4;
        this.raw();
        break;
      }
      break;
    }
    if (cells.length && !(cells.length === 1 && cells[0] === '<mrow></mrow>')) rows.push(cells);
    this.inTable--;
    var left = /^(cases|aligned|align|gathered|gather|split|eqnarray|alignedat)$/.test(ali)
      ? 'left'
      : 'center';
    var t =
      '<mtable columnspacing="1em" rowspacing="0.25em"' +
      (left === 'left' ? ' columnalign="left"' : '') +
      '>' +
      rows
        .map(function (r) {
          return (
            '<mtr>' +
            r
              .map(function (c2) {
                return '<mtd>' + c2 + '</mtd>';
              })
              .join('') +
            '</mtr>'
          );
        })
        .join('') +
      '</mtable>';
    var f = {
      cases: ['{', ''],
      pmatrix: ['(', ')'],
      bmatrix: ['[', ']'],
      Bmatrix: ['{', '}'],
      vmatrix: ['|', '|'],
      Vmatrix: ['‖', '‖'],
    }[ali];
    if (f)
      return (
        '<mrow>' +
        (f[0] ? '<mo stretchy="true">' + x(f[0]) + '</mo>' : '') +
        t +
        (f[1] ? '<mo stretchy="true">' + x(f[1]) + '</mo>' : '') +
        '</mrow>'
      );
    return t;
  };
  P.atom = function () {
    this.ws();
    var c = this.peek();
    if (c === undefined) return this.ph();
    if (c === '{') {
      this.i++;
      var inner = this.seq('}');
      if (this.peek() === '}') this.i++;
      return inner.length ? this.row(inner) : this.ph();
    }
    if (c !== '\\') {
      this.i++;
      return this.tok(c);
    }
    var n = this.cmd(),
      a,
      b;
    if (n === 'frac' || n === 'dfrac' || n === 'tfrac' || n === 'cfrac') {
      a = this.group();
      b = this.group();
      return '<mfrac' + (n === 'dfrac' ? ' displaystyle="true"' : '') + '>' + a + b + '</mfrac>';
    }
    if (n === 'binom' || n === 'dbinom') {
      a = this.group();
      b = this.group();
      return '<mrow><mo>(</mo><mfrac linethickness="0">' + a + b + '</mfrac><mo>)</mo></mrow>';
    }
    if (n === 'sqrt') {
      var ix = this.opt();
      a = this.group();
      return ix && ix.length ? '<mroot>' + a + this.row(ix) + '</mroot>' : '<msqrt>' + a + '</msqrt>';
    }
    if (n === 'left') {
      var l = this.delim(),
        body = this.seq(),
        r = '';
      if (/^\\right\b/.test(this.s.slice(this.i))) {
        this.i += 6;
        r = this.delim();
      }
      return (
        '<mrow>' +
        (l ? '<mo stretchy="true" lspace="0.05em" rspace="0.05em">' + x(l) + '</mo>' : '') +
        body.join('') +
        (r ? '<mo stretchy="true" lspace="0.05em" rspace="0.05em">' + x(r) + '</mo>' : '') +
        '</mrow>'
      );
    }
    if (n === 'right') {
      this.delim();
      return null;
    }
    if (n === 'begin') {
      var en = this.raw();
      return this.env(en);
    }
    if (n === 'end') {
      this.raw();
      return null;
    }
    if (n === 'text' || n === 'textrm' || n === 'mbox' || n === 'textup' || n === 'hbox')
      return '<mtext>' + x(this.raw().replace(/\\([{}%$#&_])/g, '$1')) + '</mtext>';
    if (n === 'textbf') return '<mtext mathvariant="bold">' + x(this.raw()) + '</mtext>';
    if (n === 'mathrm' || n === 'operatorname' || n === 'rm' || n === 'mathup') {
      var rt = this.raw();
      return '<mi mathvariant="normal">' + x(rt.replace(/\\[a-zA-Z]+/g, '').replace(/[{}]/g, '')) + '</mi>';
    }
    if (n === 'mathbf' || n === 'bf' || n === 'boldsymbol' || n === 'bm') {
      a = this.group();
      return '<mstyle mathvariant="bold">' + a + '</mstyle>';
    }
    if (n === 'mathit' || n === 'mathbb' || n === 'mathcal' || n === 'mathscr' || n === 'mathsf') {
      a = this.group();
      return a;
    }
    if (ACC[n] !== undefined) {
      a = this.group();
      var ch = ACC[n],
        wide =
          n === 'overline' ||
          n === 'overrightarrow' ||
          n === 'overleftarrow' ||
          n === 'overleftrightarrow' ||
          n === 'widehat' ||
          n === 'widetilde' ||
          n === 'wideparen' ||
          n === 'overarc';
      if (n === 'vec' && /<mi>[^<]<\/mi><mi>/.test(a)) wide = true;
      return (
        '<mover accent="true">' +
        a +
        '<mo' +
        (wide ? ' stretchy="true"' : ' stretchy="false"') +
        '>' +
        x(ch) +
        '</mo></mover>'
      );
    }
    if (n === 'underline') {
      a = this.group();
      return '<munder accentunder="true">' + a + '<mo stretchy="true">_</mo></munder>';
    }
    if (n === 'overset' || n === 'stackrel') {
      a = this.group();
      b = this.group();
      return '<mover>' + b + a + '</mover>';
    }
    if (n === 'underset') {
      a = this.group();
      b = this.group();
      return '<munder>' + b + a + '</munder>';
    }
    if (n === 'overbrace') {
      a = this.group();
      return '<mover>' + a + '<mo stretchy="true">⏞</mo></mover>';
    }
    if (n === 'underbrace') {
      a = this.group();
      return '<munder>' + a + '<mo stretchy="true">⏟</mo></munder>';
    }
    if (n === 'xrightarrow' || n === 'xleftarrow' || n === 'xrightleftharpoons') {
      var lo = this.opt();
      a = this.group();
      var ar =
        '<mo stretchy="true" lspace="0.2em" rspace="0.2em">' +
        (n === 'xleftarrow' ? '←' : n === 'xrightarrow' ? '⟶' : '⇌') +
        '</mo>';
      return lo ? '<munderover>' + ar + this.row(lo) + a + '</munderover>' : '<mover>' + ar + a + '</mover>';
    }
    if (n === 'boxed' || n === 'fbox') {
      a = this.group();
      return '<mrow class="mx-box">' + a + '</mrow>';
    }
    if (n === 'phantom') {
      a = this.group();
      return '<mphantom>' + a + '</mphantom>';
    }
    if (n === 'color' || n === 'textcolor') {
      this.raw();
      return n === 'textcolor' ? this.group() : null;
    }
    if (n === 'displaystyle') return '\u0000style';
    if (
      /^(textstyle|scriptstyle|limits|nolimits|big|Big|bigg|Bigg|bigl|bigr|Bigl|Bigr|biggl|biggr|middle|nonumber|notag|centering|mathop|small|large|Large)$/.test(
        n,
      )
    ) {
      if (n === 'middle') {
        var md = this.delim();
        return md ? '<mo stretchy="true">' + x(md) + '</mo>' : null;
      }
      return null;
    }
    if (n === 'not') {
      a = this.atom();
      return a.replace(/<mo>(.*?)<\/mo>/, function (m0, y) {
        return (
          '<mo>' +
          ({ '=': '≠', '∈': '∉', '⊂': '⊄', '≡': '≢', '&lt;': '≮', '&gt;': '≯' }[y] || y + '\u0338') +
          '</mo>'
        );
      });
    }
    if (n === ',' || n === 'thinspace') return '<mspace width="0.17em"></mspace>';
    if (n === ':' || n === '>' || n === 'medspace') return '<mspace width="0.22em"></mspace>';
    if (n === ';' || n === 'thickspace') return '<mspace width="0.28em"></mspace>';
    if (n === ' ' || n === 'space') return '<mspace width="0.3em"></mspace>';
    if (n === 'quad') return '<mspace width="1em"></mspace>';
    if (n === 'qquad') return '<mspace width="2em"></mspace>';
    if (n === '!' || n === 'negthinspace') return null;
    if (n === '\\') return null;
    if (n === '{' || n === '}' || n === '%' || n === '$' || n === '#' || n === '&' || n === '_')
      return '<mo>' + x(n) + '</mo>';
    if (n === '|') return '<mo>‖</mo>';
    if (BIG[n]) {
      this.lastBig = n !== 'int' && n !== 'iint' && n !== 'iiint' && n !== 'oint';
      return '<mo largeop="true"' + (this.lastBig ? ' movablelimits="true"' : '') + '>' + BIG[n] + '</mo>';
    }
    if (FN.indexOf(n) >= 0) {
      if (LIMOP[n]) this.lastBig = true;
      return (
        '<mi' +
        (n.length === 1 ? ' mathvariant="normal"' : '') +
        '>' +
        n +
        '</mi>' +
        (LIMOP[n] ? '' : '<mo>\u2061</mo>')
      );
    }
    if (SYM[n]) return '<mi>' + x(SYM[n]) + '</mi>';
    if (OPC[n]) return '<mo>' + x(OPC[n]) + '</mo>';
    return '<mtext>' + x(n) + '</mtext>';
  };
  function toMathML(tex, o) {
    var p = new Parser(String(tex || ''), o),
      out = [],
      n = p.s.length;
    for (var g = 0; g < 200 && p.i < n; g++) {
      out = out.concat(p.seq());
      if (p.i >= n) break;
      var rest = p.s.slice(p.i); // 多出来的 \right、\end、&、\\ 跳过去接着画
      if (/^\\right\b/.test(rest)) {
        p.i += 6;
        p.delim();
      } else if (/^\\end\b/.test(rest)) {
        p.i += 4;
        p.raw();
      } else if (/^\\\\/.test(rest)) p.i += 2;
      else p.i++;
    }
    // 正负号跟在左括号、等号、逗号、乘除号后面：是「负的」不是「减」，两边不留空（(−a + b)、= −8x）
    var body = (out.length === 1 ? out[0] : '<mrow>' + out.join('') + '</mrow>').replace(
      /(<mo[^>]*>(?:\(|\[|\{|=|,|，|&lt;|&gt;|≤|≥|≠|≈|×|÷|·|→|⇒|∴|∵)<\/mo>)<mo>([−+±∓])<\/mo>/g,
      '$1<mo form="prefix">$2</mo>',
    );
    return (
      '<math' +
      (o && o.block ? ' display="block"' : '') +
      (o && o.small ? '' : ' displaystyle="true"') +
      '>' +
      body +
      '</math>'
    );
  }

  /* ---------- 浏览器能不能画公式 ---------- */
  var okv = null;
  function ok() {
    if (okv !== null) return okv;
    try {
      var d = document.createElement('div');
      d.style.cssText = 'position:absolute;left:-9999px;top:0;visibility:hidden';
      d.innerHTML = '<math><mspace width="77px" height="23px"></mspace></math>';
      document.body.appendChild(d);
      var r = d.firstChild.getBoundingClientRect();
      okv = Math.abs(r.width - 77) < 3 && Math.abs(r.height - 23) < 3;
      d.remove();
    } catch (e) {
      okv = false;
    }
    return okv;
  }

  /* ---------- 文字里找出 $…$ 公式 ---------- */
  function looksMath(t) {
    if (!t || t.length > 600 || /\n\s*\n/.test(t)) return false;
    if (/\\[a-zA-Z]|[\^_{}]/.test(t)) return true;
    if (/[a-zA-Z]{3,}\s+[a-zA-Z]{3,}/.test(t)) return false; // $5 and $10 这种是钱
    return /[a-zA-Z0-9]/.test(t) && !/^\s|\s$/.test(t);
  }
  function split(s) {
    s = String(s == null ? '' : s);
    var out = [],
      i = 0,
      last = 0;
    while (i < s.length) {
      var c = s[i];
      if (c === '\\' && s[i + 1] === '$') {
        i += 2;
        continue;
      }
      if (c === '$') {
        var dbl = s[i + 1] === '$',
          st = i + (dbl ? 2 : 1),
          j = st;
        while (j < s.length && !(s[j] === '$' && s[j - 1] !== '\\')) j++;
        if (j < s.length) {
          var t = s.slice(st, j),
            end = j + (dbl && s[j + 1] === '$' ? 2 : 1);
          if (looksMath(t)) {
            if (i > last) out.push({ m: 0, v: s.slice(last, i) });
            out.push({ m: 1, v: t, b: dbl });
            i = last = end;
            continue;
          }
        }
      }
      i++;
    }
    if (last < s.length) out.push({ m: 0, v: s.slice(last) });
    return out;
  }
  function has(s) {
    return split(s).some(function (p) {
      return p.m;
    });
  }
  /* LaTeX → 普通文字（打印降级、判分比对、搜索、AI 提示词以外的纯文字场合） */
  function texPlain(t) {
    t = String(t || '');
    t = t.replace(/\\begin\{cases\}([\s\S]*?)\\end\{cases\}/g, function (m0, y) {
      return (
        '⦃' +
        y
          .split('\\\\')
          .map(function (z) {
            return z.replace(/&/g, ' ').trim();
          })
          .filter(Boolean)
          .join('，') +
        '⦄'
      );
    });
    t = t.replace(/\\begin\{([a-zA-Z*]+)\}(\{[^}]*\})?([\s\S]*?)\\end\{\1\}/g, function (m0, e, a, y) {
      var r = y
        .split('\\\\')
        .map(function (z) {
          return z
            .split('&')
            .map(function (w) {
              return w.trim();
            })
            .join(' ');
        })
        .filter(Boolean)
        .join('；');
      return /matrix/.test(e) ? '(' + r + ')' : r;
    });
    t = t
      .replace(/\\overset\s*\{\\frown\}\s*\{([^{}]*)\}/g, '⌒$1')
      .replace(/\\(?:overarc|wideparen)\s*\{([^{}]*)\}/g, '⌒$1');
    t = t.replace(/\\xrightarrow\s*\{([^{}]*)\}/g, function (m0, y) {
      return y ? '→(' + y + ')' : '→';
    });
    t = t
      .replace(/\\overset\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, '$2$1')
      .replace(/\\underset\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, function (m0, a, b) {
        return /^lim|max|min$/.test(b) ? b + '(' + a + ')' : b + '_(' + a + ')';
      });
    t = t.replace(/\\(?:overline|bar)\s*\{([^{}]*)\}/g, function (m0, y) {
      return y
        .split('')
        .map(function (c) {
          return c + '\u0305';
        })
        .join('');
    });
    t = t
      .replace(/\\(?:hat|widehat)\s*\{([^{}]*)\}/g, '$1\u0302')
      .replace(/\\(?:tilde|widetilde)\s*\{([^{}]*)\}/g, '$1\u0303')
      .replace(/\\d?dot\s*\{([^{}]*)\}/g, '$1');
    t = t
      .replace(/\\(?:boxed|underline|phantom|mathbf|boldsymbol|bm|mathit)\s*\{([^{}]*)\}/g, '$1')
      .replace(/\\(?:big|Big|bigg|Bigg)[lr]?/g, '');
    t = t
      .replace(/\\lim_\{([^{}]*)\}/g, 'lim($1) ')
      .replace(/\\(sum|prod|int)_\{([^{}]*)\}\^\{([^{}]*)\}/g, function (m0, o, a, b) {
        return { sum: '∑', prod: '∏', int: '∫' }[o] + toSub(a) + toSup(b);
      });
    t = t
      .replace(/\\(?:rightleftharpoons)/g, '⇌')
      .replace(/\\(?:longrightarrow)/g, '⟶')
      .replace(/\\(?:uparrow)/g, '↑')
      .replace(/\\(?:downarrow)/g, '↓')
      .replace(/\\(?:frown)/g, '⌒');
    var r = deLatex('$' + t + '$');
    return r
      .replace(/⦃/g, '{')
      .replace(/⦄/g, '}')
      .replace(/\u2061/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  function plain(s) {
    return split(s)
      .map(function (p) {
        return p.m ? texPlain(p.v) : p.v;
      })
      .join('');
  }
  function one(tex, o) {
    if (!MX.ok()) return '<span class="mx-t">' + x(texPlain(tex)) + '</span>';
    try {
      return (
        '<span class="mx' +
        (o && o.b ? ' mx-b' : '') +
        '">' +
        toMathML(tex, { block: o && o.b, small: o && o.small }) +
        '</span>'
      );
    } catch (e) {
      return '<span class="mx-t">' + x(texPlain(tex)) + '</span>';
    }
  }
  /* 带公式的文字 → HTML。o.blank：把 ____ 换成填空横线的 class；o.br：换行变 <br> */
  function html(s, o) {
    o = o || {};
    return split(s)
      .map(function (p) {
        if (p.m) return one(p.v, p);
        var t = esc(p.v);
        if (o.blank) t = t.replace(/_{2,}|＿{2,}/g, '<span class="' + o.blank + '"></span>');
        if (o.br !== false) t = t.replace(/\n/g, '<br>');
        return t;
      })
      .join('');
  }

  /* ---------- Word 自带公式（OMML）→ LaTeX；docx 的 XML 和剪贴板里的 HTML 都能用 ---------- */
  function nm(e) {
    return String(e.localName || e.nodeName || '')
      .toLowerCase()
      .replace(/^m:/, '');
  }
  function kids(e, name) {
    var o = [];
    for (var c = e.firstElementChild; c; c = c.nextElementSibling) if (nm(c) === name) o.push(c);
    return o;
  }
  function kid(e, name) {
    for (var c = e && e.firstElementChild; c; c = c.nextElementSibling) if (nm(c) === name) return c;
    return null;
  }
  function attr(e, a) {
    if (!e) return null;
    var v = e.getAttribute('m:' + a);
    if (v === null) v = e.getAttribute(a);
    if (v === null && e.attributes)
      for (var k = 0; k < e.attributes.length; k++)
        if (e.attributes[k].name.toLowerCase().replace(/^m:/, '') === a) return e.attributes[k].value;
    return v;
  }
  function val(e, path) {
    var y = e;
    for (var i = 0; i < path.length && y; i++) y = kid(y, path[i]);
    return y ? attr(y, 'val') : null;
  }
  function texEsc(s) {
    return String(s)
      .replace(/[\\{}%#&$_^~]/g, function (c) {
        return {
          '\\': '\\backslash ',
          '{': '\\{',
          '}': '\\}',
          '%': '\\%',
          '#': '\\#',
          '&': '\\&',
          $: '\\$',
          _: '\\_',
          '^': '\\^{}',
          '~': '\\sim ',
        }[c];
      })
      .replace(/\u00a0/g, ' ')
      .replace(/[\u200b\u2061-\u2064]/g, '');
  }
  function textRun(s, plainStyle) {
    if (!s) return '';
    var t = texEsc(s);
    if (/[\u3000-\u9fff\uff00-\uffef]/.test(s))
      return t.replace(
        /[\u3000-\u9fff\uff00-\uffef][\u3000-\u9fff\uff00-\uffef\s，。、；：！？（）]*/g,
        function (m0) {
          return '\\text{' + m0 + '}';
        },
      );
    if (plainStyle && /[a-zA-Z]{2,}/.test(s)) return '\\mathrm{' + t + '}';
    return t.replace(/\b(sin|cos|tan|cot|log|lg|ln|lim|max|min|exp)\b/g, '\\$1 ');
  }
  function rtext(e) {
    var s = '';
    for (var n = e.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3) s += n.nodeValue;
      else if (n.nodeType === 1) {
        var k = nm(n);
        if (k === 'rpr' || k === 'ctrlpr' || k === 'w:rpr') continue;
        if (k === 'br') {
          s += ' ';
          continue;
        }
        s += rtext(n);
      }
    }
    return s;
  }
  var NARY = {
    '∑': '\\sum',
    '∏': '\\prod',
    '∐': '\\coprod',
    '∫': '\\int',
    '∬': '\\iint',
    '∭': '\\iiint',
    '∮': '\\oint',
    '⋃': '\\bigcup',
    '⋂': '\\bigcap',
  };
  var DTEX = {
    '(': '(',
    ')': ')',
    '[': '[',
    ']': ']',
    '{': '\\{',
    '}': '\\}',
    '|': '|',
    '‖': '\\|',
    '⟨': '\\langle',
    '⟩': '\\rangle',
    '〈': '\\langle',
    '〉': '\\rangle',
    '⌊': '\\lfloor',
    '⌋': '\\rfloor',
    '⌈': '\\lceil',
    '⌉': '\\rceil',
    '': '.',
  };
  function dtex(c) {
    return DTEX[c] !== undefined ? DTEX[c] : texEsc(c);
  }
  function grp(t) {
    return '{' + t + '}';
  }
  function ommlTex(el) {
    function T(e) {
      if (!e) return '';
      var n = nm(e),
        a,
        b,
        c;
      if (/pr$/.test(n) || n === 'w:rpr') return '';
      switch (n) {
        case 'r':
          var sty = val(e, ['rpr', 'sty']),
            nor = kid(kid(e, 'rpr') || e, 'nor');
          return textRun(rtext(e), sty === 'p' || !!nor);
        case 'f':
          var ft = val(e, ['fpr', 'type']);
          a = T(kid(e, 'num'));
          b = T(kid(e, 'den'));
          if (ft === 'lin' || ft === 'skw') return a + '/' + b;
          if (ft === 'noBar' || ft === 'nobar') return '\\begin{matrix}' + a + '\\\\' + b + '\\end{matrix}';
          return '\\frac' + grp(a) + grp(b);
        case 'ssup':
          return grp(T(kid(e, 'e'))) + '^' + grp(T(kid(e, 'sup')));
        case 'ssub':
          return grp(T(kid(e, 'e'))) + '_' + grp(T(kid(e, 'sub')));
        case 'ssubsup':
          return grp(T(kid(e, 'e'))) + '_' + grp(T(kid(e, 'sub'))) + '^' + grp(T(kid(e, 'sup')));
        case 'spre':
          return '{}_' + grp(T(kid(e, 'sub'))) + '^' + grp(T(kid(e, 'sup'))) + grp(T(kid(e, 'e')));
        case 'rad':
          var hide = val(e, ['radpr', 'deghide']),
            dg = T(kid(e, 'deg'));
          return (
            (hide === '1' || hide === 'on' || hide === 'true' || !dg.trim() || dg.trim() === '2'
              ? '\\sqrt'
              : '\\sqrt[' + dg + ']') + grp(T(kid(e, 'e')))
          );
        case 'd':
          var bc = val(e, ['dpr', 'begchr']),
            ec = val(e, ['dpr', 'endchr']),
            sp = val(e, ['dpr', 'sepchr']),
            es = kids(e, 'e');
          bc = bc === null ? '(' : bc;
          ec = ec === null ? ')' : ec;
          sp = sp === null ? '|' : sp;
          if (bc === '{' && !ec && es.length === 1) {
            var ea = kid(es[0], 'eqarr');
            if (
              ea &&
              kids(es[0], 'eqarr').length === 1 &&
              !es[0].textContent.replace(ea.textContent, '').trim()
            )
              return '\\begin{cases}' + kids(ea, 'e').map(T).join('\\\\') + '\\end{cases}';
          }
          return (
            '\\left' + dtex(bc) + es.map(T).join(sp === '|' ? '\\middle|' : texEsc(sp)) + '\\right' + dtex(ec)
          );
        case 'nary':
          var ch = val(e, ['narypr', 'chr']),
            loc = val(e, ['narypr', 'limloc']),
            sh = val(e, ['narypr', 'subhide']),
            uh = val(e, ['narypr', 'suphide']);
          ch = ch === null ? '∫' : ch;
          var op = NARY[ch] || texEsc(ch),
            sb = T(kid(e, 'sub')),
            su = T(kid(e, 'sup'));
          return (
            op +
            (loc === 'undOvr' && op === '\\int' ? '\\limits' : '') +
            (sb && sh !== '1' && sh !== 'on' ? '_' + grp(sb) : '') +
            (su && uh !== '1' && uh !== 'on' ? '^' + grp(su) : '') +
            ' ' +
            grp(T(kid(e, 'e')))
          );
        case 'func':
          var fn = T(kid(e, 'fname')).trim(),
            fw = fn.replace(/\\mathrm\{([a-z]+)\}/, '$1').replace(/^\\?([a-z]+)\s*$/, '$1');
          if (FN.indexOf(fw) >= 0) fn = '\\' + fw;
          else if (/^[a-zA-Z]{2,}$/.test(fn)) fn = '\\operatorname{' + fn + '}';
          return fn + ' ' + T(kid(e, 'e'));
        case 'limlow':
          a = T(kid(e, 'e')).trim();
          b = T(kid(e, 'lim'));
          var lw = a.replace(/^\\(mathrm\{)?([a-z]+)\}?\s*$/, '$2');
          if (LIMOP[lw]) return '\\' + lw + '_' + grp(b);
          return '\\underset' + grp(b) + grp(a);
        case 'limupp':
          return '\\overset' + grp(T(kid(e, 'lim'))) + grp(T(kid(e, 'e')));
        case 'acc':
          c = val(e, ['accpr', 'chr']);
          c = c === null ? '\u0302' : c;
          a = T(kid(e, 'e'));
          var many = rtext(kid(e, 'e') || e).replace(/\s/g, '').length > 1;
          if (c === '→' || c === '\u20D7' || c === '⃑') return (many ? '\\overrightarrow' : '\\vec') + grp(a);
          if (c === '←' || c === '\u20D6') return '\\overleftarrow' + grp(a);
          if (c === '⌒' || c === '\u0311' || c === '⌢' || c === '⏜' || c === '\u0361')
            return '\\overset{\\frown}' + grp(a);
          if (c === '\u0303' || c === '~' || c === '˜') return (many ? '\\widetilde' : '\\tilde') + grp(a);
          if (c === '\u0304' || c === '\u0305' || c === '¯' || c === '‾') return '\\overline' + grp(a);
          if (c === '\u0307' || c === '˙') return '\\dot' + grp(a);
          if (c === '\u0308' || c === '¨') return '\\ddot' + grp(a);
          return (many ? '\\widehat' : '\\hat') + grp(a);
        case 'bar':
          return (val(e, ['barpr', 'pos']) === 'bot' ? '\\underline' : '\\overline') + grp(T(kid(e, 'e')));
        case 'groupchr':
          c = val(e, ['groupchrpr', 'chr']);
          var pos = val(e, ['groupchrpr', 'pos']);
          a = T(kid(e, 'e'));
          c = c === null ? '⏟' : c;
          if (c === '⏟') return '\\underbrace' + grp(a);
          if (c === '⏞') return '\\overbrace' + grp(a);
          var cc =
            {
              '→': '\\longrightarrow',
              '←': '\\longleftarrow',
              '⇌': '\\rightleftharpoons',
              '⇋': '\\rightleftharpoons',
              '↔': '\\leftrightarrow',
              '═': '=',
              '=': '=',
            }[c] || texEsc(c);
          if (!a.trim()) return cc;
          return (pos === 'top' ? '\\overset' + grp(cc) : '\\underset' + grp(cc)) + grp(a);
        case 'borderbox':
          return '\\boxed' + grp(T(kid(e, 'e')));
        case 'phant':
          return val(e, ['phantpr', 'show']) === '0' ? '\\phantom' + grp(T(kid(e, 'e'))) : T(kid(e, 'e'));
        case 'eqarr':
          return '\\begin{aligned}' + kids(e, 'e').map(T).join('\\\\') + '\\end{aligned}';
        case 'm':
          return (
            '\\begin{matrix}' +
            kids(e, 'mr')
              .map(function (r) {
                return kids(r, 'e').map(T).join('&');
              })
              .join('\\\\') +
            '\\end{matrix}'
          );
        case 't':
          return textRun(e.textContent, false);
        default:
          var o = '';
          for (var k = e.firstChild; k; k = k.nextSibling) {
            if (k.nodeType === 1) o += T(k);
            else if (
              k.nodeType === 3 &&
              /\S/.test(k.nodeValue) &&
              n !== 'omath' &&
              n !== 'omathpara' &&
              n !== 'e'
            )
              o += textRun(k.nodeValue.trim(), false);
          }
          return o;
      }
    }
    return tidy(T(el));
  }
  function tidy(t) {
    return t
      .replace(/\{\{([^{}]*)\}\}/g, '{$1}')
      .replace(/\{([a-zA-Z0-9]|\\[a-zA-Z]+)\}(?=\^|_)/g, '$1')
      .replace(/\s{2,}/g, ' ')
      .trim();
  }
  /* 一个公式：结构简单的（x²、h₀、a+b）还是普通文字，有分数、根号、方程组等结构的写成 $LaTeX$ */
  var STRUCT =
    /\\(frac|sqrt|left|begin|sum|int|iint|oint|prod|lim|max|min|overline|underline|overset|underset|vec|overrightarrow|overleftarrow|hat|widehat|bar|dot|ddot|tilde|widetilde|underbrace|overbrace|boxed|phantom|bigcup|bigcap|xrightarrow|longrightarrow|rightleftharpoons|operatorname|mathrm)(?![a-zA-Z])/;
  function pick(text, tex) {
    text = String(text || '').trim();
    tex = String(tex || '').trim();
    if (!tex) return text;
    if (!STRUCT.test(tex) && !/\^\(|_\(|\^[^⁰¹²³⁴⁵⁶⁷⁸⁹ⁿⁱ]|_[^₀₁₂₃₄₅₆₇₈₉ₐₑₒₓₕₖₗₘₙₚₛₜᵢⱼᵣᵤᵥ]/.test(text))
      return text;
    return '$' + tex + '$';
  }
  function fromOMML(el) {
    var text = '',
      tex = '';
    try {
      text = ommlText(el);
    } catch (e) {}
    try {
      tex = ommlTex(el);
    } catch (e2) {
      tex = '';
    }
    return pick(text, tex);
  }

  /* ---------- MathType（MTEF）→ LaTeX：和 mtText 一一对应 ---------- */
  var MTCMD = {
    '×': '\\times ',
    '÷': '\\div ',
    '±': '\\pm ',
    '≤': '\\le ',
    '≥': '\\ge ',
    '≠': '\\ne ',
    '≈': '\\approx ',
    '∞': '\\infty ',
    '∠': '\\angle ',
    '⊥': '\\perp ',
    '∥': '\\parallel ',
    '∵': '\\because ',
    '∴': '\\therefore ',
    '∈': '\\in ',
    '∪': '\\cup ',
    '∩': '\\cap ',
    '⊆': '\\subseteq ',
    '→': '\\to ',
  };
  function mtTex(tree) {
    var ver = tree.ver;
    function ch(c) {
      var s = mtChar(c);
      if (!s) return '';
      if (MTCMD[s]) return MTCMD[s];
      return textRun(s, false);
    }
    function seq(arr) {
      var s = '',
        small = false,
        mode = 0,
        buf = '';
      function flush() {
        if (buf) s += (mode > 0 ? '^' : '_') + grp(buf);
        buf = '';
      }
      arr.forEach(function (n) {
        if (n.t === 'size') {
          flush();
          small = n.z === 11 || n.z === 12 || n.z === 14;
          mode = 0;
          return;
        }
        if (small && n.t === 'char') {
          if (n.dy) mode = n.dy < 0 ? 1 : -1;
          if (mode) {
            buf += node(n);
            return;
          }
        }
        flush();
        s += node(n);
      });
      flush();
      return s;
    }
    function node(n) {
      if (n.t === 'line') return seq(n.k);
      if (n.t === 'char') {
        var c = ch(n.c);
        n.e.forEach(function (e) {
          if (e.t !== 'emb') return;
          var m = e.m;
          if (m === 2) c = '\\dot' + grp(c);
          else if (m === 3) c = '\\ddot' + grp(c);
          else if (m === 5) c += "'";
          else if (m === 6) c += "''";
          else if (m === 18) c += "'''";
          else if (m === 8) c = '\\tilde' + grp(c);
          else if (m === 9) c = '\\hat' + grp(c);
          else if (m === 11 || m === 14) c = '\\vec' + grp(c);
          else if (m === 12 || m === 15) c = '\\overleftarrow' + grp(c);
          else if (m === 17) c = '\\bar' + grp(c);
          else if (m === 19 || m === 20) c = '\\overset{\\frown}' + grp(c);
          else if (m === 10) c = '\\not ' + c;
        });
        return c;
      }
      if (n.t === 'pile')
        return (
          '\\begin{aligned}' +
          n.k
            .filter(function (y) {
              return y.t === 'line';
            })
            .map(node)
            .filter(function (y) {
              return y.trim();
            })
            .join('\\\\') +
          '\\end{aligned}'
        );
      if (n.t === 'matrix') {
        var cells = n.k
            .filter(function (y) {
              return y.t === 'line';
            })
            .map(node),
          rows = [];
        for (var r = 0; r < n.r; r++) rows.push(cells.slice(r * n.c, r * n.c + n.c).join('&'));
        return '\\begin{matrix}' + rows.join('\\\\') + '\\end{matrix}';
      }
      if (n.t === 'tmpl') return tmpl(n);
      return '';
    }
    function tmpl(n) {
      var sel = n.s,
        v = n.v;
      if (ver === 3) {
        sel = MT3_SEL[n.s];
        if (sel === 'scr') sel = v === 0 ? 28 : v === 1 ? 27 : 29;
        if (sel === undefined) sel = -1;
      }
      var lines = n.k
          .filter(function (y) {
            return y.t === 'line' || y.t === 'pile' || y.t === 'matrix';
          })
          .map(node),
        chars = n.k
          .filter(function (y) {
            return y.t === 'char';
          })
          .map(function (y) {
            return mtChar(y.c);
          });
      var L = function (i) {
        return lines[i] || '';
      };
      if (sel >= 0 && sel <= 9) {
        var def = [
            ['⟨', '⟩'],
            ['(', ')'],
            ['{', '}'],
            ['[', ']'],
            ['|', '|'],
            ['‖', '‖'],
            ['⌊', '⌋'],
            ['⌈', '⌉'],
            ['⟦', '⟧'],
            ['(', ')'],
          ][sel],
          l = '',
          r = '';
        if (chars.length >= 2) {
          l = chars[0];
          r = chars[1];
        } else if (chars.length === 1) {
          if (/[)\]}⟩⌋⌉]/.test(chars[0])) r = chars[0];
          else l = chars[0];
        } else {
          l = def[0];
          r = def[1];
        }
        var body = L(0);
        if (sel === 2 && l && !r && /^\\begin\{aligned\}/.test(body))
          return body
            .replace(/^\\begin\{aligned\}/, '\\begin{cases}')
            .replace(/\\end\{aligned\}$/, '\\end{cases}');
        return '\\left' + dtex(l) + body + '\\right' + dtex(r);
      }
      switch (sel) {
        case 10:
          return L(1) && L(1) !== '2' ? '\\sqrt[' + L(1) + ']' + grp(L(0)) : '\\sqrt' + grp(L(0));
        case 11:
          return v & 2 ? L(0) + '/' + L(1) : '\\frac' + grp(L(0)) + grp(L(1));
        case 12:
          return '\\underline' + grp(L(0));
        case 13:
          return '\\overline' + grp(L(0));
        case 14:
          return L(0) ? '\\xrightarrow' + grp(L(0)) : '\\longrightarrow ';
        case 15:
        case 16:
        case 17:
        case 18:
        case 19:
        case 20:
        case 21:
        case 22:
          var op = chars[0] || { 15: '∫', 16: '∑', 17: '∏', 18: '∐', 19: '⋃', 20: '⋂' }[sel] || '';
          return (
            (NARY[op] || op) + (L(1) ? '_' + grp(L(1)) : '') + (L(2) ? '^' + grp(L(2)) : '') + ' ' + grp(L(0))
          );
        case 23:
          var lb = L(0).trim().replace(/^\\/, '');
          return LIMOP[lb] ? '\\' + lb + '_' + grp(L(1)) : '\\underset' + grp(L(1)) + grp(L(0));
        case 24:
        case 25:
        case 26:
          return L(0);
        case 27:
        case 28:
        case 29:
          return (L(0) ? '_' + grp(L(0)) : '') + (L(1) ? '^' + grp(L(1)) : '');
        case 30:
          return '\\langle ' + L(0) + '|' + L(1) + '\\rangle ';
        case 31:
          return (L(0).replace(/\\[a-z]+|[{}\s]/g, '').length > 1 ? '\\overrightarrow' : '\\vec') + grp(L(0));
        case 32:
          return '\\widetilde' + grp(L(0));
        case 33:
          return '\\widehat' + grp(L(0));
        case 34:
          return '\\overset{\\frown}' + grp(L(0));
        default:
          return lines.join('') + chars.join('');
      }
    }
    return tidy(seq(tree.k).replace(/\s+/g, ' '));
  }
  function fromMTEF(tree) {
    var text = '',
      tex = '';
    try {
      text = mtText(tree);
    } catch (e) {}
    try {
      tex = mtTex(tree);
    } catch (e2) {
      tex = '';
    }
    return pick(text, tex);
  }

  /* ---------- 网页上的 MathML → LaTeX ---------- */
  function mmlTex(e) {
    var n = nm(e),
      ks = [],
      c;
    for (c = e.firstElementChild; c; c = c.nextElementSibling) ks.push(c);
    var A = function (i) {
      return ks[i] ? mmlTex(ks[i]) : '';
    };
    switch (n) {
      case 'math':
      case 'mrow':
      case 'mstyle':
      case 'mpadded':
      case 'mphantom':
      case 'menclose':
      case 'merror':
      case 'mtd':
        return ks.map(mmlTex).join('');
      case 'semantics':
        var an = ks.filter(function (k) {
          return nm(k) === 'annotation' && /tex/i.test(k.getAttribute('encoding') || '');
        })[0];
        return an ? an.textContent.trim() : A(0);
      case 'annotation':
      case 'annotation-xml':
        return '';
      case 'mi':
      case 'mn':
        return textRun(e.textContent.trim(), false);
      case 'mo':
        var t = e.textContent.trim();
        return MTCMD[t] || (t === '⁡' ? '' : texEsc(t));
      case 'mtext':
        var tt = e.textContent;
        return /[\u3000-\u9fff]/.test(tt)
          ? '\\text{' + tt + '}'
          : tt.trim()
            ? '\\text{' + texEsc(tt) + '}'
            : ' ';
      case 'mspace':
        return ' ';
      case 'mfrac':
        return '\\frac' + grp(A(0)) + grp(A(1));
      case 'msqrt':
        return '\\sqrt' + grp(ks.map(mmlTex).join(''));
      case 'mroot':
        return '\\sqrt[' + A(1) + ']' + grp(A(0));
      case 'msup':
        return grp(A(0)) + '^' + grp(A(1));
      case 'msub':
        return grp(A(0)) + '_' + grp(A(1));
      case 'msubsup':
        return grp(A(0)) + '_' + grp(A(1)) + '^' + grp(A(2));
      case 'munder':
        return /∑|∏|lim|max|min|⋃|⋂/.test(A(0))
          ? A(0) + '_' + grp(A(1))
          : '\\underset' + grp(A(1)) + grp(A(0));
      case 'mover':
        var acc = ((ks[1] && ks[1].textContent) || '').trim();
        if (/^[→⃗]$/.test(acc)) return (A(0).length > 1 ? '\\overrightarrow' : '\\vec') + grp(A(0));
        if (/^[¯‾_―]$/.test(acc)) return '\\overline' + grp(A(0));
        if (/^[\^ˆ]$/.test(acc)) return '\\hat' + grp(A(0));
        if (/^[⌒⏜⌢]$/.test(acc)) return '\\overset{\\frown}' + grp(A(0));
        return /∑|∏|⋃|⋂/.test(A(0)) ? A(0) + '^' + grp(A(1)) : '\\overset' + grp(A(1)) + grp(A(0));
      case 'munderover':
        return /∑|∏|∫|⋃|⋂|lim/.test(A(0))
          ? A(0) + '_' + grp(A(1)) + '^' + grp(A(2))
          : '\\overset' + grp(A(2)) + grp('\\underset' + grp(A(1)) + grp(A(0)));
      case 'mfenced':
        var o = e.getAttribute('open'),
          cl = e.getAttribute('close');
        return (
          '\\left' +
          dtex(o === null ? '(' : o) +
          ks.map(mmlTex).join(e.getAttribute('separators') || ',') +
          '\\right' +
          dtex(cl === null ? ')' : cl)
        );
      case 'mtable':
        return (
          '\\begin{matrix}' +
          ks
            .map(function (r) {
              var cs = [];
              for (var y = r.firstElementChild; y; y = y.nextElementSibling) cs.push(mmlTex(y));
              return cs.join('&');
            })
            .join('\\\\') +
          '\\end{matrix}'
        );
      case 'mtr':
      case 'mlabeledtr':
        return ks.map(mmlTex).join('&');
      default:
        return ks.length ? ks.map(mmlTex).join('') : texEsc(e.textContent || '');
    }
  }

  /* ---------- 剪贴板：Word / 网页的 HTML → 文字（公式转成 $LaTeX$ 或 x² 这样的文字） ---------- */
  var BLOCK = /^(p|div|h[1-6]|li|tr|table|ul|ol|blockquote|pre|section|article|dd|dt|header|footer)$/;
  function fromHTML(h) {
    h = String(h || '');
    if (!/msEquation|<m:oMath|<math[\s>]|application\/x-tex|math\/tex/i.test(h)) return null;
    var eqs = [];
    h = h.replace(/<!--\[if gte msEquation 12\]>([\s\S]*?)<!\[endif\]-->/gi, function (m0, y) {
      eqs.push(y);
      return '<span data-mxeq="' + (eqs.length - 1) + '"></span>';
    });
    h = h
      .replace(/<!\[if !msEquation\]>[\s\S]*?<!\[endif\]>/gi, '')
      .replace(/<!--\[if[\s\S]*?<!\[endif\]-->/gi, '')
      .replace(/<!--[\s\S]*?-->/g, '');
    var doc = new DOMParser().parseFromString(h, 'text/html'),
      out = '';
    function eq(src) {
      src = src.replace(/<([a-zA-Z]+:[a-zA-Z]+)([^<>]*?)\/>/g, '<$1$2></$1>'); // <m:begChr m:val="{"/> 这种自闭合的，HTML 不认
      var d = new DOMParser().parseFromString('<div>' + src + '</div>', 'text/html'),
        all = d.body.getElementsByTagName('*'),
        list = [];
      for (var i = 0; i < all.length; i++)
        if (nm(all[i]) === 'omath' && !(all[i].parentElement && nm(all[i].parentElement) === 'omath'))
          list.push(all[i]);
      return list.map(fromOMML).join(' ');
    }
    function walk(e) {
      for (var n = e.firstChild; n; n = n.nextSibling) {
        if (n.nodeType === 3) {
          var tv = n.nodeValue.replace(/[\r\n\t]+/g, ' ').replace(/\u00a0/g, ' ');
          if (!out || /\n$/.test(out)) tv = tv.replace(/^\s+/, '');
          out += tv;
          continue;
        }
        if (n.nodeType !== 1) continue;
        var k = nm(n);
        if (k === 'script') {
          if (/math\/tex/i.test(n.getAttribute('type') || '')) out += '$' + n.textContent.trim() + '$';
          continue;
        }
        if (k === 'style' || k === 'head' || k === 'title' || k === 'img' || k === 'svg' || k === 'object')
          continue;
        if (n.getAttribute('data-mxeq') !== null) {
          out += eq(eqs[+n.getAttribute('data-mxeq')] || '');
          continue;
        }
        if (k === 'math') {
          var tx = tidy(mmlTex(n));
          out += tx ? '$' + tx + '$' : '';
          continue;
        }
        if (/^(omath|omathpara)$/.test(k)) {
          out += fromOMML(n);
          continue;
        }
        if (/katex-mathml|MathJax_Preview|MJX_Assistive_MathML/.test(n.className || '') && k !== 'math') {
          var mm = n.getElementsByTagName('math')[0];
          if (mm) {
            out += '$' + tidy(mmlTex(mm)) + '$';
          }
          continue;
        }
        if (
          /katex-html|MathJax_SVG|MathJax_CHTML|mjx-container/.test((n.className || '') + ' ' + k) &&
          n.getElementsByTagName('math').length === 0
        )
          continue;
        if (k === 'br') {
          out += '\n';
          continue;
        }
        if (k === 'td' || k === 'th') {
          walk(n);
          out += '  ';
          continue;
        }
        var blk = BLOCK.test(k);
        if (blk && out && !/\n$/.test(out)) out += '\n';
        walk(n);
        if (blk && !/\n$/.test(out)) out += '\n';
      }
    }
    walk(doc.body);
    return out
      .replace(/[ \u00a0]+\n/g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .replace(/^\n+|\s+$/g, '');
  }

  return {
    toMathML: toMathML,
    ok: ok,
    split: split,
    has: has,
    plain: plain,
    texPlain: texPlain,
    html: html,
    one: one,
    fromOMML: fromOMML,
    ommlTex: ommlTex,
    fromMTEF: fromMTEF,
    mtTex: mtTex,
    mmlTex: mmlTex,
    fromHTML: fromHTML,
    esc: x,
  };
})();
function mathHTML(s, o) {
  return MX.html(s, o);
}
function mathPlain(s) {
  return MX.plain(s);
}

export { mathPlain, MX, mathHTML };
