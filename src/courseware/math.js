import { CW_PARTS } from './runtime.js';
/* =========================================================
   互动课件 · 数学：函数图像（拖参数看变化）、几何动态（拖顶点看不变的关系）
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el,
    G = CW.G;

  /* ---------- 表达式：自己写的解析器，不用 eval。支持 + - * / ^、括号、|x|、省略乘号（2x、ax、3sin x） ---------- */
  var FUNCS = {
    sin: Math.sin,
    cos: Math.cos,
    tan: Math.tan,
    asin: Math.asin,
    acos: Math.acos,
    atan: Math.atan,
    arcsin: Math.asin,
    arccos: Math.acos,
    arctan: Math.atan,
    sqrt: Math.sqrt,
    cbrt: function (x) {
      return x < 0 ? -Math.pow(-x, 1 / 3) : Math.pow(x, 1 / 3);
    },
    abs: Math.abs,
    exp: Math.exp,
    ln: Math.log,
    lg: function (x) {
      return Math.log(x) / Math.LN10;
    },
    log: function (a, b) {
      return b === undefined ? Math.log(a) / Math.LN10 : Math.log(b) / Math.log(a);
    },
  };
  var FNAMES = Object.keys(FUNCS).sort(function (a, b) {
    return b.length - a.length;
  });
  function tokenize(src) {
    var s = String(src || '')
      .replace(/^\s*(?:y|f\s*\(\s*x\s*\))\s*=\s*/i, '')
      .replace(/[×·•]/g, '*')
      .replace(/÷/g, '/')
      .replace(/[−–—]/g, '-')
      .replace(/²/g, '^2')
      .replace(/³/g, '^3')
      .replace(/π/g, 'pi')
      .replace(/√/g, 'sqrt')
      .replace(/（/g, '(')
      .replace(/）/g, ')')
      .replace(/，/g, ',')
      .replace(/\s+/g, ' ')
      .trim();
    var out = [],
      i = 0,
      m;
    while (i < s.length) {
      var c = s.charAt(i);
      if (c === ' ') {
        i++;
        continue;
      }
      if ((m = /^(\d+\.?\d*|\.\d+)/.exec(s.slice(i)))) {
        out.push({ t: 'n', v: parseFloat(m[1]) });
        i += m[1].length;
        continue;
      }
      if (/[A-Za-zͰ-Ͽ]/.test(c)) {
        var rest = s.slice(i).toLowerCase(),
          f = null;
        for (var k = 0; k < FNAMES.length; k++)
          if (rest.indexOf(FNAMES[k]) === 0) {
            f = FNAMES[k];
            break;
          }
        if (f) {
          out.push({ t: 'f', v: f });
          i += f.length;
          continue;
        }
        if (rest.indexOf('pi') === 0) {
          out.push({ t: 'c', v: 'pi' });
          i += 2;
          continue;
        }
        out.push(c === 'e' ? { t: 'c', v: 'e' } : { t: 'v', v: c });
        i++;
        continue;
      }
      if ('+-*/^(),|'.indexOf(c) >= 0) {
        out.push({ t: c });
        i++;
        continue;
      }
      throw new Error('认不出「' + c + '」');
    }
    return out;
  }
  function parse(src) {
    var tk = tokenize(src),
      i = 0,
      absD = 0;
    if (!tk.length) throw new Error('表达式是空的');
    function peek() {
      return tk[i];
    }
    function eat(t) {
      if (tk[i] && tk[i].t === t) {
        i++;
        return true;
      }
      return false;
    }
    function starts() {
      var k = tk[i];
      return (
        k &&
        (k.t === 'n' ||
          k.t === 'v' ||
          k.t === 'c' ||
          k.t === 'f' ||
          k.t === '(' ||
          (k.t === '|' && absD === 0))
      );
    }
    function expr() {
      var a = term();
      while (peek() && (peek().t === '+' || peek().t === '-')) {
        var op = tk[i++].t;
        a = { t: 'b', op: op, a: a, b: term() };
      }
      return a;
    }
    function term() {
      var a = unary();
      for (;;) {
        if (eat('*')) a = { t: 'b', op: '*', a: a, b: unary() };
        else if (eat('/')) a = { t: 'b', op: '/', a: a, b: unary() };
        else if (starts()) a = { t: 'b', op: '*', a: a, b: power(), im: 1 };
        else break;
      }
      return a;
    }
    function implicit() {
      var a = power();
      while (starts()) a = { t: 'b', op: '*', a: a, b: power(), im: 1 };
      return a;
    }
    function unary() {
      if (eat('-')) return { t: 'u', a: unary() };
      if (eat('+')) return unary();
      return power();
    }
    function power() {
      var a = primary();
      if (eat('^')) a = { t: 'b', op: '^', a: a, b: unary() };
      return a;
    }
    function primary() {
      var k = tk[i];
      if (!k) throw new Error('表达式没写完');
      if (k.t === 'n') {
        i++;
        return { t: 'n', v: k.v };
      }
      if (k.t === 'v' || k.t === 'c') {
        i++;
        return { t: k.t, n: k.v };
      }
      if (k.t === 'f') {
        i++;
        var args = [];
        if (eat('(')) {
          args.push(expr());
          while (eat(',')) args.push(expr());
          if (!eat(')')) throw new Error('少了一个右括号');
        } else args.push(implicit());
        return { t: 'f', n: k.v, args: args };
      }
      if (k.t === '(') {
        i++;
        var e = expr();
        if (!eat(')')) throw new Error('少了一个右括号');
        return e;
      }
      if (k.t === '|') {
        i++;
        absD++;
        var x = expr();
        absD--;
        if (!eat('|')) throw new Error('绝对值符号没有成对');
        return { t: 'f', n: 'abs', args: [x] };
      }
      throw new Error('这里不该出现「' + k.t + '」');
    }
    var ast = expr();
    if (i < tk.length)
      throw new Error('「' + (tk[i].v !== undefined ? tk[i].v : tk[i].t) + '」前面少了运算符');
    return ast;
  }
  function vars(a, set) {
    set = set || {};
    if (a.t === 'v') set[a.n] = 1;
    else if (a.t === 'u') vars(a.a, set);
    else if (a.t === 'b') {
      vars(a.a, set);
      vars(a.b, set);
    } else if (a.t === 'f')
      a.args.forEach(function (x) {
        vars(x, set);
      });
    return set;
  }
  function pw(a, b) {
    if (a < 0 && b !== Math.round(b)) {
      var q = 1 / b;
      if (Math.abs(q - Math.round(q)) < 1e-9 && Math.abs(Math.round(q)) % 2 === 1) return -Math.pow(-a, b);
    }
    return Math.pow(a, b);
  }
  function ev(a, sc) {
    switch (a.t) {
      case 'n':
        return a.v;
      case 'c':
        return a.n === 'pi' ? Math.PI : Math.E;
      case 'v':
        var v = sc[a.n];
        return v === undefined ? NaN : v;
      case 'u':
        return -ev(a.a, sc);
      case 'f':
        return FUNCS[a.n].apply(
          null,
          a.args.map(function (x) {
            return ev(x, sc);
          }),
        );
      default:
        var x = ev(a.a, sc),
          y = ev(a.b, sc);
        return a.op === '+'
          ? x + y
          : a.op === '-'
            ? x - y
            : a.op === '*'
              ? x * y
              : a.op === '/'
                ? x / y
                : pw(x, y);
    }
  }
  /* 把除了 x 以外的字母换成数，能算的先算掉 */
  function fold(a, sc) {
    if (a.t === 'v') return sc && sc[a.n] !== undefined && a.n !== 'x' ? { t: 'n', v: sc[a.n] } : a;
    if (a.t === 'n' || a.t === 'c') return a;
    if (a.t === 'u') {
      var x = fold(a.a, sc);
      return x.t === 'n' ? { t: 'n', v: -x.v } : { t: 'u', a: x };
    }
    if (a.t === 'f') {
      var as = a.args.map(function (q) {
        return fold(q, sc);
      });
      return as.every(function (q) {
        return q.t === 'n';
      })
        ? {
            t: 'n',
            v: FUNCS[a.n].apply(
              null,
              as.map(function (q) {
                return q.v;
              }),
            ),
          }
        : { t: 'f', n: a.n, args: as };
    }
    var l = fold(a.a, sc),
      r = fold(a.b, sc);
    if (l.t === 'n' && r.t === 'n') return { t: 'n', v: ev({ t: 'b', op: a.op, a: l, b: r }, {}) };
    return { t: 'b', op: a.op, a: l, b: r };
  }
  var SUP = { 0: '⁰', 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹', '-': '⁻' };
  function nstr(v) {
    var s = CW.trim0(Math.abs(v), 2);
    return (v < 0 ? '−' : '') + s;
  }

  /* 拆成带符号的项、带系数的因子，写成课本上的样子：2x² − 3x + 1 */
  function terms(a, sign, out) {
    if (a.t === 'b' && a.op === '+') {
      terms(a.a, sign, out);
      terms(a.b, sign, out);
    } else if (a.t === 'b' && a.op === '-') {
      terms(a.a, sign, out);
      terms(a.b, -sign, out);
    } else if (a.t === 'u') terms(a.a, -sign, out);
    else out.push({ s: sign, a: a });
    return out;
  }
  function factors(a, out) {
    if (a.t === 'b' && a.op === '*') {
      factors(a.a, out);
      factors(a.b, out);
    } else if (a.t === 'u') {
      out.k *= -1;
      factors(a.a, out);
    } else if (a.t === 'n') out.k *= a.v;
    else out.list.push(a);
    return out;
  }
  function atom(a) {
    return (a.t === 'n' && a.v >= 0) || a.t === 'v' || a.t === 'c' || a.t === 'f';
  }
  function show(a) {
    if (a.t === 'n') return nstr(a.v);
    if (a.t === 'v') return a.n;
    if (a.t === 'c') return a.n === 'pi' ? 'π' : 'e';
    if (a.t === 'f') {
      var as = a.args.map(show);
      return a.n === 'abs'
        ? '|' + as[0] + '|'
        : a.n === 'sqrt'
          ? '√(' + as[0] + ')'
          : a.n + '(' + as.join(', ') + ')';
    }
    if (a.t === 'u' || (a.t === 'b' && (a.op === '+' || a.op === '-'))) {
      var ts = terms(a, 1, [])
        .map(function (t) {
          var f = factors(t.a, { k: 1, list: [] });
          return { k: f.k * t.s, list: f.list };
        })
        .filter(function (t) {
          return Math.abs(t.k) > 1e-9;
        });
      if (!ts.length) return '0';
      return ts
        .map(function (t, i) {
          var body = prod(Math.abs(t.k), t.list);
          return (i ? (t.k < 0 ? ' − ' : ' + ') : t.k < 0 ? '−' : '') + body;
        })
        .join('');
    }
    if (a.op === '*') {
      var f = factors(a, { k: 1, list: [] });
      if (Math.abs(f.k) < 1e-9) return '0';
      return (f.k < 0 ? '−' : '') + prod(Math.abs(f.k), f.list);
    }
    if (a.op === '/') {
      var l = show(a.a),
        r = show(a.b);
      return (
        (atom(a.a) || (a.a.t === 'b' && a.a.op === '^') ? l : '(' + l + ')') +
        '/' +
        (atom(a.b) ? r : '(' + r + ')')
      );
    }
    var b = show(a.a),
      base = atom(a.a) && !(a.a.t === 'f') ? b : '(' + b + ')';
    if (a.b.t === 'n' && a.b.v === Math.round(a.b.v) && Math.abs(a.b.v) < 100)
      return (
        base +
        String(a.b.v)
          .split('')
          .map(function (c) {
            return SUP[c] || c;
          })
          .join('')
      );
    var ex = show(a.b);
    return base + '^' + (atom(a.b) ? ex : '(' + ex + ')');
  }
  function prod(k, list) {
    if (!list.length) return nstr(k);
    var s = list
      .map(function (x, i) {
        var t = show(x),
          sum = x.t === 'u' || (x.t === 'b' && (x.op === '+' || x.op === '-' || x.op === '/'));
        if (sum) return '(' + t + ')';
        if (x.t === 'n') return (i ? '·' : '') + t;
        return t;
      })
      .join('');
    if (Math.abs(k - 1) < 1e-9) return s;
    return nstr(k) + (/^[\d.]/.test(s) ? '·' : '') + s;
  }
  CW.expr = {
    parse: parse,
    ev: ev,
    params: function (ast) {
      var v = vars(ast);
      delete v.x;
      return Object.keys(v).sort();
    },
    text: function (ast, sc) {
      try {
        return show(sc ? fold(ast, sc) : ast);
      } catch (e) {
        return '';
      }
    },
    fn: function (ast, sc) {
      var o = {};
      Object.keys(sc || {}).forEach(function (k) {
        o[k] = sc[k];
      });
      return function (x) {
        o.x = x;
        return ev(ast, o);
      };
    },
  };

  /* ---------- 函数图像 ---------- */
  var DEF_RANGE = {
    a: [-5, 5, 0.1, 1],
    b: [-8, 8, 0.1, 0],
    c: [-8, 8, 0.1, 0],
    k: [-5, 5, 0.1, 1],
    h: [-6, 6, 0.1, 0],
    m: [-5, 5, 0.1, 1],
    n: [-5, 5, 0.1, 1],
  };
  function normParam(q, name) {
    var d = DEF_RANGE[name] || [-5, 5, 0.1, 1];
    q = q || {};
    var min = CW.num(q.min, d[0]),
      max = CW.num(q.max, d[1]);
    if (!(max > min)) {
      min = d[0];
      max = d[1];
    }
    var step = CW.num(q.step, d[2], 0.001);
    return {
      n: name,
      min: min,
      max: max,
      step: step,
      v: CW.clamp(CW.num(q.v !== undefined ? q.v : q.val !== undefined ? q.val : q.value, d[3]), min, max),
    };
  }
  CW.def('func', {
    name: '函数图像',
    sub: ['数学'],
    ico: 'ƒ',
    desc: '拖动参数，看图像怎么跟着变',
    ai: '{"fns":[{"expr":"a*x^2+b*x+c"}],"params":[{"n":"a","min":-3,"max":3,"step":0.1,"v":1},{"n":"b","min":-6,"max":6,"step":0.5,"v":0},{"n":"c","min":-6,"max":6,"step":0.5,"v":0}],"x0":-8,"x1":8,"qs":[{"q":"引导学生观察的问题","a":"参考答案"}]}（expr 用 x 作自变量，其余单个字母都是可拖动的参数；可用 + - * / ^、括号、sin cos tan sqrt abs ln lg exp、pi；fns 最多 3 个，用来对比；x0、x1 是横轴范围；想固定纵轴范围再加 "y0"、"y1"；三角函数加 "pi":true 让横轴按 π 标注；qs 2–3 个）',
    fields: [
      {
        k: 'fns',
        l: '函数',
        t: 'list',
        row: 'expr',
        add: '加一个函数（对比用）',
        max: 3,
        of: [{ k: 'expr', l: '表达式', t: 'text', ph: '如 a*x^2+b*x+c；x 是自变量，其他字母是参数' }],
      },
      {
        k: 'params',
        l: '参数的范围',
        t: 'list',
        row: 'n',
        add: '加一个参数',
        of: [
          { k: 'n', l: '字母', t: 'text' },
          { k: 'min', l: '最小', t: 'num' },
          { k: 'max', l: '最大', t: 'num' },
          { k: 'step', l: '步长', t: 'num' },
          { k: 'v', l: '初始值', t: 'num' },
        ],
      },
      { k: 'x0', l: '横轴从', t: 'num' },
      { k: 'x1', l: '到', t: 'num' },
      { k: 'y0', l: '纵轴从（不填就和横轴同一个单位长度）', t: 'num' },
      { k: 'y1', l: '到', t: 'num' },
      { k: 'pi', l: '横轴按 π 标注', t: 'bool' },
      {
        k: 'qs',
        l: '引导问题',
        t: 'list',
        row: 'q',
        add: '加一个问题',
        of: [
          { k: 'q', l: '问题', t: 'area', rows: 2 },
          { k: 'a', l: '参考答案', t: 'area', rows: 2 },
        ],
      },
    ],
    presets: [
      {
        name: '一次函数 y = kx + b',
        desc: 'k 管倾斜，b 管上下',
        title: '一次函数的图像',
        p: {
          fns: [{ expr: 'k*x+b' }],
          params: [
            { n: 'k', min: -4, max: 4, step: 0.1, v: 1 },
            { n: 'b', min: -6, max: 6, step: 0.5, v: 2 },
          ],
          qs: [
            {
              q: 'k 从正数变成负数，直线怎么变？',
              a: 'k > 0 时直线从左到右上升，y 随 x 增大而增大；k < 0 时下降。|k| 越大直线越陡。',
            },
            { q: '只改 b，直线怎么动？和 y 轴的交点在哪儿？', a: '直线上下平移，和 y 轴交于 (0, b)。' },
          ],
        },
      },
      {
        name: '二次函数 y = ax² + bx + c',
        desc: '开口、对称轴、顶点、和 x 轴的交点',
        title: '二次函数的图像',
        p: {
          fns: [{ expr: 'a*x^2+b*x+c' }],
          params: [
            { n: 'a', min: -3, max: 3, step: 0.1, v: 1 },
            { n: 'b', min: -6, max: 6, step: 0.5, v: -2 },
            { n: 'c', min: -6, max: 6, step: 0.5, v: -3 },
          ],
          qs: [
            {
              q: 'a 的正负和大小，分别决定了抛物线的什么？',
              a: 'a > 0 开口向上，a < 0 开口向下；|a| 越大开口越小。',
            },
            { q: '拖动 c，抛物线怎么动？和 y 轴的交点是多少？', a: '上下平移，和 y 轴交于 (0, c)。' },
            {
              q: '什么时候抛物线和 x 轴只有一个交点？',
              a: '顶点正好落在 x 轴上，也就是 $b^2 - 4ac = 0$ 的时候。',
            },
          ],
        },
      },
      {
        name: '顶点式 y = a(x − h)² + k',
        desc: '看平移：左加右减，上加下减',
        title: '抛物线的平移',
        p: {
          fns: [{ expr: 'a(x-h)^2+k' }],
          params: [
            { n: 'a', min: -3, max: 3, step: 0.1, v: 1 },
            { n: 'h', min: -6, max: 6, step: 0.5, v: 2 },
            { n: 'k', min: -6, max: 6, step: 0.5, v: -1 },
          ],
          qs: [
            {
              q: '把 h 从 0 拖到 3，抛物线往哪边移了几个单位？',
              a: '向右平移 3 个单位。顶点是 (h, k)，对称轴是直线 x = h。',
            },
            {
              q: '灰色虚线是 y = ax²。怎样平移它能得到现在的抛物线？',
              a: '先左右平移 |h| 个单位（h > 0 向右），再上下平移 |k| 个单位（k > 0 向上）。',
            },
          ],
        },
      },
      {
        name: '反比例函数 y = k / x',
        desc: '两支曲线在哪两个象限',
        title: '反比例函数的图像',
        p: {
          fns: [{ expr: 'k/x' }],
          params: [{ n: 'k', min: -8, max: 8, step: 0.5, v: 4 }],
          qs: [
            {
              q: 'k > 0 和 k < 0 时，两支曲线分别在哪些象限？',
              a: 'k > 0 在第一、三象限，每个象限内 y 随 x 增大而减小；k < 0 在第二、四象限，每个象限内 y 随 x 增大而增大。',
            },
            {
              q: '曲线会和坐标轴相交吗？为什么？',
              a: '不会。x ≠ 0，y 也不可能等于 0，曲线只是无限接近坐标轴。',
            },
          ],
        },
      },
      {
        name: '正弦型函数 y = A sin(ωx + φ)',
        desc: '振幅、周期、相位各管什么',
        title: '正弦型函数的图像',
        p: {
          fns: [{ expr: 'A*sin(ω*x+φ)' }],
          params: [
            { n: 'A', min: 0.5, max: 4, step: 0.1, v: 1 },
            { n: 'ω', min: 0.5, max: 4, step: 0.1, v: 1 },
            { n: 'φ', min: -3.14, max: 3.14, step: 0.01, v: 0 },
          ],
          x0: -7,
          x1: 7,
          pi: true,
          qs: [
            {
              q: 'A、ω、φ 分别改变了图像的什么？',
              a: 'A 决定振幅（最高、最低点），ω 决定周期 $T = \\dfrac{2\\pi}{\\omega}$，φ 让图像左右平移。',
            },
            {
              q: 'φ 增大时图像往哪边移？移了多少？',
              a: '向左平移 $\\dfrac{\\varphi}{\\omega}$ 个单位（φ > 0）。',
            },
          ],
        },
      },
      {
        name: '指数函数和对数函数',
        desc: '底数大于 1 和小于 1 的区别；两条曲线关于 y = x 对称',
        title: '指数函数与对数函数',
        p: {
          fns: [{ expr: 'a^x' }, { expr: 'ln(x)/ln(a)' }, { expr: 'x' }],
          params: [{ n: 'a', min: 0.2, max: 4, step: 0.05, v: 2 }],
          x0: -6,
          x1: 6,
          qs: [
            {
              q: 'a > 1 和 0 < a < 1 时，指数函数的增减性有什么不同？',
              a: 'a > 1 时是增函数，0 < a < 1 时是减函数。图像都过定点 (0, 1)。',
            },
            { q: '蓝线和红线有什么位置关系？', a: '关于直线 y = x 对称：它们互为反函数。' },
          ],
        },
      },
    ],
    norm: function (p) {
      var fns = CW.arr(p.fns)
        .map(function (f) {
          return { expr: CW.str(typeof f === 'string' ? f : f && f.expr, 120) };
        })
        .filter(function (f) {
          return f.expr.trim();
        })
        .slice(0, 3);
      if (!fns.length && p.expr) fns = [{ expr: CW.str(p.expr, 120) }];
      if (!fns.length) fns = [{ expr: 'x^2' }];
      var x0 = CW.num(p.x0, -8),
        x1 = CW.num(p.x1, 8);
      if (!(x1 > x0)) {
        x0 = -8;
        x1 = 8;
      }
      var o = {
        fns: fns,
        params: CW.arr(p.params)
          .filter(function (q) {
            return q && (q.n || q.name);
          })
          .map(function (q) {
            return normParam(
              q,
              CW.str(q.n || q.name)
                .trim()
                .charAt(0),
            );
          }),
        x0: x0,
        x1: x1,
        pi: !!p.pi,
        qs: CW.arr(p.qs),
      };
      if (
        p.y0 !== undefined &&
        p.y0 !== '' &&
        p.y1 !== undefined &&
        p.y1 !== '' &&
        CW.num(p.y1, 0) > CW.num(p.y0, 0)
      ) {
        o.y0 = CW.num(p.y0, -6);
        o.y1 = CW.num(p.y1, 6);
      }
      return o;
    },
    mount: function (host, p, env) {
      var L = CW.lab(host, { left: 352, right: 352 }),
        sc = {},
        st = { ghost: true, feat: true, trace: null },
        F = [],
        err = '';
      var pF = CW.panel(L.left, '函数'),
        pP = CW.panel(L.left, '参数'),
        pS = CW.panel(L.left, '显示');
      var pM = CW.panel(L.mid, ''),
        pI = CW.panel(L.right, '读图');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var bw = pM.clientWidth || 760,
        bh = pM.clientHeight || 740,
        cv = CW.canvas(pM, bw, bh, env);
      var view = { x0: p.x0, x1: p.x1 };
      function setY() {
        if (p.y0 !== undefined && !view.free) {
          view.y0 = p.y0;
          view.y1 = p.y1;
        } else {
          var hy = ((view.x1 - view.x0) * bh) / bw / 2,
            cy = view.cy || 0;
          view.y0 = cy - hy;
          view.y1 = cy + hy;
        }
      }
      setY();
      function build() {
        F = [];
        err = '';
        p.fns.forEach(function (f, i) {
          try {
            var ast = parse(f.expr);
            F.push({ ast: ast, c: CW.PAL[i], src: f.expr });
          } catch (e) {
            err = '「' + f.expr + '」' + e.message;
          }
        });
        var need = {};
        F.forEach(function (f) {
          CW.expr.params(f.ast).forEach(function (n) {
            need[n] = 1;
          });
        });
        var ps = p.params.filter(function (q) {
          return need[q.n];
        });
        Object.keys(need).forEach(function (n) {
          if (
            !ps.some(function (q) {
              return q.n === n;
            })
          )
            ps.push(normParam({}, n));
        });
        pP.innerHTML = '';
        ps.forEach(function (q) {
          if (sc[q.n] === undefined) sc[q.n] = q.v;
          CW.slider(pP, {
            label: q.n,
            min: q.min,
            max: q.max,
            step: q.step,
            val: sc[q.n],
            on: function (v) {
              sc[q.n] = v;
              info();
              cv.paint();
            },
          });
        });
        if (!ps.length) pP.innerHTML = '<div class="cw-muted">这个函数没有可调的参数</div>';
        F.forEach(function (f) {
          f.ghost = CW.expr.fn(
            f.ast,
            ps.reduce(function (o, q) {
              o[q.n] = q.v;
              return o;
            }, {}),
          );
        });
        st.ps = ps;
      }
      var X = function (x) {
          return ((x - view.x0) / (view.x1 - view.x0)) * bw;
        },
        Y = function (y) {
          return bh - ((y - view.y0) / (view.y1 - view.y0)) * bh;
        };
      function curve(g, fn, c, w, dash) {
        g.save();
        g.beginPath();
        var pen = false,
          py = 0,
          n = Math.round(bw * 1.5);
        for (var i = 0; i <= n; i++) {
          var x = view.x0 + ((view.x1 - view.x0) * i) / n,
            y = fn(x),
            sy = Y(y);
          if (!isFinite(y) || Math.abs(sy) > 1e5) {
            pen = false;
            continue;
          }
          if (pen && Math.abs(sy - py) > bh * 1.2) pen = false;
          if (pen) g.lineTo(X(x), sy);
          else g.moveTo(X(x), sy);
          pen = true;
          py = sy;
        }
        g.strokeStyle = c;
        g.lineWidth = w;
        g.lineJoin = 'round';
        g.lineCap = 'round';
        if (dash) g.setLineDash(dash);
        g.stroke();
        g.restore();
      }
      /* 找零点、最高最低点：先采样，再二分 / 三分逼近 */
      function feats(fn) {
        var n = 800,
          xs = [],
          ys = [],
          zeros = [],
          ext = [],
          i;
        for (i = 0; i <= n; i++) {
          var x = view.x0 + ((view.x1 - view.x0) * i) / n;
          xs.push(x);
          ys.push(fn(x));
        }
        var span = Math.abs(view.y1 - view.y0);
        for (i = 0; i < n; i++) {
          var a = ys[i],
            b = ys[i + 1];
          if (!isFinite(a) || !isFinite(b)) continue;
          if (a === 0) zeros.push(xs[i]);
          else if (a * b < 0 && Math.abs(a - b) < span * 3) {
            var lo = xs[i],
              hi = xs[i + 1],
              fl = a;
            for (var k = 0; k < 40; k++) {
              var mid = (lo + hi) / 2,
                fm = fn(mid);
              if (fl * fm <= 0) hi = mid;
              else {
                lo = mid;
                fl = fm;
              }
            }
            zeros.push((lo + hi) / 2);
          }
        }
        for (i = 1; i < n; i++) {
          var u = ys[i - 1],
            v = ys[i],
            w = ys[i + 1];
          if (!isFinite(u) || !isFinite(v) || !isFinite(w)) continue;
          var mx = v > u && v >= w,
            mn = v < u && v <= w;
          if (!mx && !mn) continue;
          var l = xs[i - 1],
            r = xs[i + 1];
          for (var q = 0; q < 50; q++) {
            var m1 = l + (r - l) / 3,
              m2 = r - (r - l) / 3;
            if (fn(m1) < fn(m2) === mx) l = m1;
            else r = m2;
          }
          var ex = (l + r) / 2,
            ey = fn(ex);
          if (
            Math.abs(ey) < 1e-6 * Math.max(1, span) &&
            !zeros.some(function (z) {
              return Math.abs(z - ex) < (view.x1 - view.x0) / 300;
            })
          )
            zeros.push(ex);
          ext.push({ x: ex, y: ey, max: mx });
        }
        zeros = zeros
          .filter(function (z, k) {
            return !zeros.slice(0, k).some(function (o) {
              return Math.abs(o - z) < (view.x1 - view.x0) / 400;
            });
          })
          .sort(function (a2, b2) {
            return a2 - b2;
          });
        /* 是不是二次函数、一次函数：看差分 */
        var hh = 1,
          d0 = fn(-hh),
          d1 = fn(0),
          d2 = fn(hh),
          d3 = fn(2 * hh),
          d4 = fn(3 * hh),
          s2 = d0 - 2 * d1 + d2,
          s2b = d2 - 2 * d3 + d4,
          s3 = -d0 + 3 * d1 - 3 * d2 + d3,
          kind = '';
        if ([d0, d1, d2, d3, d4].every(isFinite) && Math.abs(s3) < 1e-7 && Math.abs(s2 - s2b) < 1e-7)
          kind = Math.abs(s2) > 1e-9 ? 'quad' : Math.abs(d2 - d1) > 1e-9 ? 'line' : 'const';
        var o = { zeros: zeros, ext: ext, kind: kind, y0: fn(0) };
        if (kind === 'quad') {
          var qa = s2 / 2,
            qb = (d2 - d0) / 2;
          o.a = qa;
          o.vx = -qb / (2 * qa);
          o.vy = fn(o.vx);
        }
        if (kind === 'line') {
          o.k = d2 - d1;
        }
        return o;
      }
      function tk(v) {
        return CW.trim0(v, Math.abs(v) < 10 ? 2 : 1);
      }
      cv.draw = function (g) {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, bw, bh);
        var tx = p.pi ? null : CW.ticks(view.x0, view.x1, 12),
          ty = CW.ticks(view.y0, view.y1, Math.max(4, Math.round((12 * bh) / bw)));
        if (p.pi) {
          tx = [];
          var stp = Math.PI / 2,
            span = view.x1 - view.x0;
          while (span / stp > 14) stp *= 2;
          for (var v0 = Math.ceil(view.x0 / stp) * stp; v0 <= view.x1; v0 += stp) tx.push(v0);
          tx.step = stp;
        }
        g.lineWidth = 1;
        g.strokeStyle = '#eeeeeb';
        tx.forEach(function (v) {
          g.beginPath();
          g.moveTo(X(v), 0);
          g.lineTo(X(v), bh);
          g.stroke();
        });
        ty.forEach(function (v) {
          g.beginPath();
          g.moveTo(0, Y(v));
          g.lineTo(bw, Y(v));
          g.stroke();
        });
        var ax = CW.clamp(Y(0), 14, bh - 26),
          ay = CW.clamp(X(0), 40, bw - 14);
        G.arrow(g, 0, ax, bw - 4, ax, { c: '#8b8a85', w: 1.8, head: 10 });
        G.arrow(g, ay, bh, ay, 4, { c: '#8b8a85', w: 1.8, head: 10 });
        G.text(g, 'x', bw - 18, ax - 10, { c: '#8b8a85', size: 18, font: 'Georgia,serif' });
        G.text(g, 'y', ay + 10, 22, { c: '#8b8a85', size: 18, font: 'Georgia,serif' });
        tx.forEach(function (v) {
          if (Math.abs(v) < 1e-9) return;
          var s;
          if (p.pi) {
            var r = Math.round(v / (Math.PI / 2));
            s =
              r % 2 === 0
                ? r / 2 === 1
                  ? 'π'
                  : r / 2 === -1
                    ? '−π'
                    : r / 2 + 'π'
                : r === 1
                  ? 'π/2'
                  : r === -1
                    ? '−π/2'
                    : r + 'π/2';
          } else s = tk(v);
          G.text(g, s.replace('-', '−'), X(v), ax + 19, { c: '#8b8a85', size: 14, align: 'center', halo: 1 });
        });
        ty.forEach(function (v) {
          if (Math.abs(v) < 1e-9) return;
          G.text(g, tk(v).replace('-', '−'), ay - 8, Y(v) + 5, {
            c: '#8b8a85',
            size: 14,
            align: 'right',
            halo: 1,
          });
        });
        G.text(g, 'O', ay - 9, ax + 19, { c: '#8b8a85', size: 15, align: 'right', font: 'Georgia,serif' });
        if (err) {
          G.text(g, err, 24, 44, { c: '#e5483b', size: 20, bold: 1 });
          return;
        }
        if (st.ghost)
          F.forEach(function (f) {
            curve(g, f.ghost, '#bdbcb6', 2, [7, 6]);
          });
        F.forEach(function (f, i) {
          var fn = CW.expr.fn(f.ast, sc);
          curve(g, fn, f.c, 3.5);
          if (!st.feat) return;
          var ft = (f.ft = feats(fn));
          if (ft.kind === 'quad' && ft.vx > view.x0 && ft.vx < view.x1)
            G.line(g, X(ft.vx), 0, X(ft.vx), bh, f.c, 1.5, [5, 6]);
          ft.zeros.slice(0, 6).forEach(function (z) {
            G.dot(g, X(z), Y(0), 6, '#fff', f.c);
          });
          ft.ext.slice(0, 6).forEach(function (e) {
            G.dot(g, X(e.x), Y(e.y), 6, f.c, '#fff');
            if (i === 0 && ft.ext.length <= 3)
              G.text(g, '(' + tk(e.x) + ', ' + tk(e.y) + ')', X(e.x) + 10, Y(e.y) + (e.max ? -12 : 24), {
                c: f.c,
                size: 15,
                bold: 1,
                halo: 1,
              });
          });
          if (isFinite(ft.y0) && Math.abs(ft.y0) > 1e-9 && ft.y0 > view.y0 && ft.y0 < view.y1)
            G.dot(g, X(0), Y(ft.y0), 5, '#fff', f.c);
        });
        if (st.trace && F.length) {
          var f0 = F[st.trace.i || 0],
            fx = CW.expr.fn(f0.ast, sc),
            yy = fx(st.trace.x);
          if (isFinite(yy)) {
            G.line(g, X(st.trace.x), Y(yy), X(st.trace.x), Y(0), f0.c, 1.2, [4, 4]);
            G.line(g, X(st.trace.x), Y(yy), X(0), Y(yy), f0.c, 1.2, [4, 4]);
            G.dot(g, X(st.trace.x), Y(yy), 7, f0.c, '#fff');
            var lbl = '(' + tk(st.trace.x) + ', ' + tk(yy) + ')',
              lx = X(st.trace.x) + 12,
              right = lx > bw - 150;
            G.text(g, lbl, right ? lx - 24 : lx, Y(yy) - 14, {
              c: '#171717',
              size: 17,
              bold: 1,
              align: right ? 'right' : 'left',
              bg: 'rgba(255,255,255,.94)',
            });
          }
        }
      };
      function info() {
        pF.innerHTML =
          F.map(function (f, i) {
            return (
              '<div class="cw-fn"><i style="background:' +
              f.c +
              '"></i><div><div class="cw-fn-g">y = ' +
              E(CW.expr.text(f.ast)) +
              '</div>' +
              (CW.expr.params(f.ast).length
                ? '<div class="cw-fn-v" style="color:' +
                  f.c +
                  '">y = ' +
                  E(CW.expr.text(f.ast, sc)) +
                  '</div>'
                : '') +
              '</div></div>'
            );
          }).join('') +
          (err ? '<div class="cw-tip bad">' + E(err) + '</div>' : '') +
          '<div class="cw-fn-in"><span>y =</span><input type="text" spellcheck="false" placeholder="换一个函数试试，回车"></div>';
        var f = F[0];
        if (!f) {
          pI.innerHTML = '';
          return;
        }
        var ft = feats(CW.expr.fn(f.ast, sc)),
          rows = [];
        if (ft.kind === 'quad') {
          rows.push(['开口', ft.a > 0 ? '向上' : '向下']);
          rows.push(['对称轴', '直线 x = ' + tk(ft.vx)]);
          rows.push(['顶点', '(' + tk(ft.vx) + ', ' + tk(ft.vy) + ')']);
        } else if (ft.kind === 'line')
          rows.push(['增减', ft.k > 0 ? 'y 随 x 增大而增大' : 'y 随 x 增大而减小']);
        else
          ft.ext.slice(0, 3).forEach(function (e) {
            rows.push([e.max ? '最高点' : '最低点', '(' + tk(e.x) + ', ' + tk(e.y) + ')']);
          });
        rows.push([
          '和 x 轴的交点',
          ft.zeros.length
            ? ft.zeros
                .slice(0, 4)
                .map(function (z) {
                  return '(' + tk(z) + ', 0)';
                })
                .join('　') + (ft.zeros.length > 4 ? ' …' : '')
            : '画面里没有',
        ]);
        if (isFinite(ft.y0)) rows.push(['和 y 轴的交点', '(0, ' + tk(ft.y0) + ')']);
        pI.innerHTML =
          '<div class="cw-kv">' +
          rows
            .map(function (r) {
              return '<div><span>' + r[0] + '</span><b>' + E(r[1]) + '</b></div>';
            })
            .join('') +
          '</div>' +
          (F.length > 1 ? '<div class="cw-muted" style="margin-top:6px">读的是第一条（蓝色）</div>' : '');
      }
      build();
      info();
      CW.check(pS, '对照线（参数的初始值）', st.ghost, function (v) {
        st.ghost = v;
        cv.paint();
      });
      CW.check(pS, '标出交点、顶点', st.feat, function (v) {
        st.feat = v;
        cv.paint();
      });
      var zr = el('div', 'cw-row', '', pS);
      zr.style.marginTop = '10px';
      function zoom(k) {
        var cx = (view.x0 + view.x1) / 2,
          hw = ((view.x1 - view.x0) / 2) * k;
        if (hw < 0.2 || hw > 500) return;
        view.x0 = cx - hw;
        view.x1 = cx + hw;
        if (p.y0 !== undefined && !view.free) {
          var cy = (view.y0 + view.y1) / 2,
            hy = ((view.y1 - view.y0) / 2) * k;
          view.y0 = cy - hy;
          view.y1 = cy + hy;
          view.free = 2;
        } else if (view.free === 2) {
          var c2 = (view.y0 + view.y1) / 2,
            h2 = ((view.y1 - view.y0) / 2) * k;
          view.y0 = c2 - h2;
          view.y1 = c2 + h2;
        } else setY();
        info();
        cv.paint();
      }
      CW.btn(
        zr,
        '放大',
        function () {
          zoom(0.8);
        },
        'sm',
      );
      CW.btn(
        zr,
        '缩小',
        function () {
          zoom(1.25);
        },
        'sm',
      );
      CW.btn(
        zr,
        '复位',
        function () {
          view = { x0: p.x0, x1: p.x1 };
          setY();
          info();
          cv.paint();
        },
        'sm',
      );
      CW.on(env, pF, 'keydown', function (e) {
        if (e.key !== 'Enter' || e.target.tagName !== 'INPUT') return;
        var v = e.target.value.trim();
        if (!v) return;
        try {
          parse(v);
          p.fns = [{ expr: v }].concat(p.fns.slice(1));
          build();
          info();
          cv.paint();
        } catch (x) {
          err = x.message;
          info();
          err = '';
        }
      });
      var pan = null;
      cv.drag({
        down: function (q) {
          pan = { x: q.x, y: q.y, v: { x0: view.x0, x1: view.x1, y0: view.y0, y1: view.y1 }, moved: false };
          return pan;
        },
        move: function (t, q) {
          var dx = ((q.x - t.x) / bw) * (t.v.x1 - t.v.x0),
            dy = ((q.y - t.y) / bh) * (t.v.y1 - t.v.y0);
          if (Math.abs(q.x - t.x) + Math.abs(q.y - t.y) > 6) t.moved = true;
          if (!t.moved) return;
          view.x0 = t.v.x0 - dx;
          view.x1 = t.v.x1 - dx;
          view.y0 = t.v.y0 + dy;
          view.y1 = t.v.y1 + dy;
          view.cy = (view.y0 + view.y1) / 2;
          if (p.y0 !== undefined) view.free = 2;
          cv.paint();
        },
        up: function (t, q) {
          if (!t.moved) {
            st.trace = { x: view.x0 + (q.x / bw) * (view.x1 - view.x0), i: 0 };
            cv.paint();
          } else info();
        },
        hover: function (q) {
          if (!F.length) return;
          st.trace = { x: view.x0 + (q.x / bw) * (view.x1 - view.x0), i: 0 };
          cv.paint();
        },
      });
      CW.on(
        env,
        cv.el,
        'wheel',
        function (e) {
          e.preventDefault();
          zoom(e.deltaY > 0 ? 1.12 : 0.89);
        },
        { passive: false },
      );
      CW.on(env, cv.el, 'pointerleave', function () {
        st.trace = null;
        cv.paint();
      });
      cv.paint();
    },
  });

  /* ---------- 几何动态 ---------- */

  function dist(a, b) {
    return Math.hypot(a[0] - b[0], a[1] - b[1]);
  }
  function mid(a, b) {
    return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
  }
  function foot(p, a, b) {
    var dx = b[0] - a[0],
      dy = b[1] - a[1],
      t = ((p[0] - a[0]) * dx + (p[1] - a[1]) * dy) / (dx * dx + dy * dy || 1);
    return [a[0] + dx * t, a[1] + dy * t];
  }
  function circum(a, b, c) {
    var d = 2 * (a[0] * (b[1] - c[1]) + b[0] * (c[1] - a[1]) + c[0] * (a[1] - b[1]));
    if (Math.abs(d) < 1e-6) return null;
    var a2 = a[0] * a[0] + a[1] * a[1],
      b2 = b[0] * b[0] + b[1] * b[1],
      c2 = c[0] * c[0] + c[1] * c[1];
    return [
      (a2 * (b[1] - c[1]) + b2 * (c[1] - a[1]) + c2 * (a[1] - b[1])) / d,
      (a2 * (c[0] - b[0]) + b2 * (a[0] - c[0]) + c2 * (b[0] - a[0])) / d,
    ];
  }
  function incenter(a, b, c) {
    var la = dist(b, c),
      lb = dist(a, c),
      lc = dist(a, b),
      s = la + lb + lc;
    return [(la * a[0] + lb * b[0] + lc * c[0]) / s, (la * a[1] + lb * b[1] + lc * c[1]) / s];
  }
  function seg(g, a, b, c, w, dash) {
    G.line(g, a[0], a[1], b[0], b[1], c || '#171717', w || 3, dash);
  }
  function lineThru(g, a, b, c, w, dash, W, H) {
    var dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1,
      k = ((W + H) * 2) / l;
    G.line(g, a[0] - dx * k, a[1] - dy * k, a[0] + dx * k, a[1] + dy * k, c, w, dash);
  }
  function pt(g, p, name, c, o) {
    G.dot(g, p[0], p[1], 8, c || '#171717', '#fff');
    if (name)
      G.text(g, name, p[0] + (o ? o[0] : 12), p[1] + (o ? o[1] : -12), {
        size: 24,
        bold: 1,
        font: 'Georgia,"Times New Roman",serif',
        c: c || '#171717',
        halo: 1,
      });
  }
  /* 在顶点 b 处画角：直角画小方块，其余画弧和度数 */
  function angMark(g, a, b, c, col, r, label) {
    var a0 = Math.atan2(a[1] - b[1], a[0] - b[0]),
      a1 = Math.atan2(c[1] - b[1], c[0] - b[0]),
      d = a1 - a0;
    while (d > Math.PI) d -= 2 * Math.PI;
    while (d < -Math.PI) d += 2 * Math.PI;
    var th = Math.abs(d),
      deg = CW.deg(th);
    r = r || 38;
    g.save();
    g.strokeStyle = col;
    g.fillStyle = col;
    g.lineWidth = 2.5;
    if (Math.abs(deg - 90) < 0.35) {
      var u = [Math.cos(a0) * 18, Math.sin(a0) * 18],
        v = [Math.cos(a1) * 18, Math.sin(a1) * 18];
      g.beginPath();
      g.moveTo(b[0] + u[0], b[1] + u[1]);
      g.lineTo(b[0] + u[0] + v[0], b[1] + u[1] + v[1]);
      g.lineTo(b[0] + v[0], b[1] + v[1]);
      g.stroke();
    } else {
      g.globalAlpha = 0.16;
      g.beginPath();
      g.moveTo(b[0], b[1]);
      g.arc(b[0], b[1], r, a0, a0 + d, d < 0);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(b[0], b[1], r, a0, a0 + d, d < 0);
      g.stroke();
    }
    g.restore();
    if (label !== false) {
      var m = a0 + d / 2,
        rr = r + (deg < 30 ? 34 : 24);
      G.text(g, label || CW.trim0(deg, 1) + '°', b[0] + Math.cos(m) * rr, b[1] + Math.sin(m) * rr, {
        c: col,
        size: 19,
        bold: 1,
        align: 'center',
        base: 'middle',
        halo: 1,
      });
    }
    return deg;
  }
  var GEO = {};
  /* 每一种：init(W, H) → 点；draw(g, S)；info(S) → [[名称, 值]]；opts → 开关；note */
  GEO.anglesum = {
    name: '三角形的内角和',
    opts: [
      ['ext', '外角'],
      ['aux', '辅助线（过 C 作 AB 的平行线）'],
    ],
    note: '拖动三个顶点：三角形怎么变，三个内角的和都是 180°。',
    init: function (W, H) {
      return { A: [W * 0.3, H * 0.2], B: [W * 0.16, H * 0.78], C: [W * 0.76, H * 0.78] };
    },
    draw: function (g, S, W, H) {
      var P = S.P,
        A = P.A,
        B = P.B,
        C = P.C;
      g.save();
      g.beginPath();
      g.moveTo(A[0], A[1]);
      g.lineTo(B[0], B[1]);
      g.lineTo(C[0], C[1]);
      g.closePath();
      g.fillStyle = 'rgba(47,127,240,.06)';
      g.fill();
      g.restore();
      if (S.on.aux) {
        var d = [A[0] - B[0], A[1] - B[1]],
          D1 = [C[0] + d[0], C[1] + d[1]];
        lineThru(g, C, D1, '#7a5af5', 2, [8, 6], W, H);
        var Ex = [C[0] - d[0] * 0.6, C[1] - d[1] * 0.6],
          Fx = [C[0] + d[0] * 0.6, C[1] + d[1] * 0.6];
        angMark(g, A, C, Fx, '#e5483b', 58, '∠A');
        angMark(g, Ex, C, [C[0] + (C[0] - B[0]), C[1] + (C[1] - B[1])], '#1d9a57', 58, '∠B');
      }
      if (S.on.ext) {
        var X2 = [C[0] + (C[0] - B[0]) * 0.5, C[1] + (C[1] - B[1]) * 0.5];
        seg(g, C, X2, '#8b8a85', 3, [8, 6]);
        S.ext = angMark(g, A, C, X2, '#e89a0c', 86);
        pt(g, X2, 'D', '#8b8a85');
      }
      seg(g, A, B);
      seg(g, B, C);
      seg(g, C, A);
      S.a = angMark(g, B, A, C, '#e5483b');
      S.b = angMark(g, A, B, C, '#1d9a57');
      S.c = angMark(g, A, C, B, '#2f7ff0');
      pt(g, A, 'A', '#e5483b', [-8, -18]);
      pt(g, B, 'B', '#1d9a57', [-30, 24]);
      pt(g, C, 'C', '#2f7ff0', [12, 26]);
    },
    info: function (S) {
      var r = [
        ['∠A', CW.fx(S.a, 1) + '°'],
        ['∠B', CW.fx(S.b, 1) + '°'],
        ['∠C', CW.fx(S.c, 1) + '°'],
        ['∠A + ∠B + ∠C', CW.fx(S.a + S.b + S.c, 1) + '°'],
      ];
      if (S.on.ext) {
        r.push(['外角 ∠ACD', CW.fx(S.ext, 1) + '°']);
        r.push(['∠A + ∠B', CW.fx(S.a + S.b, 1) + '°']);
      }
      return r;
    },
  };
  GEO.trilines = {
    name: '三角形的重要线段',
    opts: [
      ['med', '中线 → 重心'],
      ['alt', '高 → 垂心'],
      ['bis', '角平分线 → 内心、内切圆'],
      ['perp', '垂直平分线 → 外心、外接圆'],
      ['midl', '中位线'],
    ],
    on: { med: 1 },
    note: '打开一种线，拖动顶点：三条线总是交于一点。钝角三角形的垂心、外心在三角形外面。',
    init: function (W, H) {
      return { A: [W * 0.42, H * 0.16], B: [W * 0.18, H * 0.76], C: [W * 0.8, H * 0.76] };
    },
    draw: function (g, S, W, H) {
      var P = S.P,
        A = P.A,
        B = P.B,
        C = P.C,
        on = S.on;
      g.save();
      g.beginPath();
      g.moveTo(A[0], A[1]);
      g.lineTo(B[0], B[1]);
      g.lineTo(C[0], C[1]);
      g.closePath();
      g.fillStyle = 'rgba(47,127,240,.05)';
      g.fill();
      g.restore();
      if (on.perp) {
        var O = circum(A, B, C);
        if (O) {
          g.save();
          g.beginPath();
          g.arc(O[0], O[1], dist(O, A), 0, 6.2832);
          g.strokeStyle = '#14b0a6';
          g.lineWidth = 2;
          g.stroke();
          g.restore();
          [
            [A, B],
            [B, C],
            [C, A],
          ].forEach(function (s) {
            var m = mid(s[0], s[1]);
            seg(g, m, O, '#14b0a6', 2, [7, 5]);
            angMark(g, s[0], m, O, '#14b0a6', 0, false);
            G.dot(g, m[0], m[1], 4, '#14b0a6');
          });
          pt(g, O, 'O', '#14b0a6');
        }
      }
      if (on.bis) {
        var I = incenter(A, B, C),
          r = dist(I, foot(I, B, C));
        g.save();
        g.beginPath();
        g.arc(I[0], I[1], r, 0, 6.2832);
        g.strokeStyle = '#e89a0c';
        g.lineWidth = 2;
        g.stroke();
        g.restore();
        [A, B, C].forEach(function (v) {
          seg(g, v, I, '#e89a0c', 2, [7, 5]);
        });
        pt(g, I, 'I', '#e89a0c');
      }
      if (on.alt) {
        var fa = foot(A, B, C),
          fb = foot(B, A, C),
          fc = foot(C, A, B);
        [
          [A, fa, B, C],
          [B, fb, A, C],
          [C, fc, A, B],
        ].forEach(function (s) {
          lineThru(g, s[2], s[3], '#d9d8d3', 1.5, [4, 5], W, H);
          seg(g, s[0], s[1], '#e5483b', 2.2);
          angMark(g, s[0], s[1], dist(s[1], s[2]) > 2 ? s[2] : s[3], '#e5483b', 0, false);
        });
        var dA = [fa[0] - A[0], fa[1] - A[1]],
          dB = [fb[0] - B[0], fb[1] - B[1]],
          den = dA[0] * dB[1] - dA[1] * dB[0];
        if (Math.abs(den) > 1e-6) {
          var t = ((B[0] - A[0]) * dB[1] - (B[1] - A[1]) * dB[0]) / den,
            Hh = [A[0] + dA[0] * t, A[1] + dA[1] * t];
          seg(g, fa, Hh, '#e5483b', 1.5, [5, 5]);
          seg(g, fb, Hh, '#e5483b', 1.5, [5, 5]);
          seg(g, fc, Hh, '#e5483b', 1.5, [5, 5]);
          pt(g, Hh, 'H', '#e5483b');
        }
      }
      if (on.med) {
        var Gc = [(A[0] + B[0] + C[0]) / 3, (A[1] + B[1] + C[1]) / 3];
        [
          [A, mid(B, C)],
          [B, mid(A, C)],
          [C, mid(A, B)],
        ].forEach(function (s) {
          seg(g, s[0], s[1], '#7a5af5', 2.2);
          G.dot(g, s[1][0], s[1][1], 5, '#7a5af5', '#fff');
        });
        pt(g, Gc, 'G', '#7a5af5');
      }
      if (on.midl) {
        var D = mid(A, B),
          Em = mid(A, C);
        seg(g, D, Em, '#1d9a57', 4);
        pt(g, D, 'D', '#1d9a57', [-30, 0]);
        pt(g, Em, 'E', '#1d9a57');
        S.de = dist(D, Em);
      }
      seg(g, A, B);
      seg(g, B, C);
      seg(g, C, A);
      pt(g, A, 'A', null, [-8, -18]);
      pt(g, B, 'B', null, [-30, 24]);
      pt(g, C, 'C', null, [12, 26]);
      S.bc = dist(B, C);
    },
    info: function (S) {
      var r = [],
        on = S.on;
      if (on.med) r.push(['重心 G', '三条中线的交点，把每条中线分成 2 : 1']);
      if (on.alt) r.push(['垂心 H', '三条高所在直线的交点']);
      if (on.bis) r.push(['内心 I', '到三边的距离相等']);
      if (on.perp) r.push(['外心 O', '到三个顶点的距离相等']);
      if (on.midl)
        r.push([
          '中位线 DE',
          'DE ∥ BC，DE = ½ BC（' + CW.fx(S.de / 40, 2) + ' = ½ × ' + CW.fx(S.bc / 40, 2) + '）',
        ]);
      return r;
    },
  };
  GEO.pyth = {
    name: '勾股定理',
    opts: [['sq', '三个正方形']],
    on: { sq: 1 },
    note: '拖动 A 或 B 改变两条直角边：两个小正方形的面积之和，总等于大正方形的面积。',
    init: function (W, H) {
      var c = [W * 0.4, H * 0.6];
      return { C: c, A: [c[0], c[1] - 160], B: [c[0] + 120, c[1]] };
    },
    fix: function (S, k, W, H) {
      var P = S.P,
        c = P.C;
      if (k === 'A') {
        P.A[0] = c[0];
        P.A[1] = CW.clamp(P.A[1], c[1] - 200, c[1] - 40);
      } else if (k === 'B') {
        P.B[1] = c[1];
        P.B[0] = CW.clamp(P.B[0], c[0] + 40, c[0] + 220);
      } else {
        P.C = c;
      }
    },
    lock: { C: 1 },
    draw: function (g, S) {
      var P = S.P,
        A = P.A,
        B = P.B,
        C = P.C,
        a = dist(B, C),
        b = dist(A, C),
        c = dist(A, B),
        u = 40;
      function sq(p, q, col, txt) {
        var dx = q[0] - p[0],
          dy = q[1] - p[1],
          r = [q[0] + dy, q[1] - dx],
          s = [p[0] + dy, p[1] - dx];
        g.save();
        g.beginPath();
        g.moveTo(p[0], p[1]);
        g.lineTo(q[0], q[1]);
        g.lineTo(r[0], r[1]);
        g.lineTo(s[0], s[1]);
        g.closePath();
        g.fillStyle = col + '22';
        g.fill();
        g.strokeStyle = col;
        g.lineWidth = 2;
        g.stroke();
        g.restore();
        G.text(g, txt, (p[0] + r[0]) / 2, (p[1] + r[1]) / 2, {
          c: col,
          size: 22,
          bold: 1,
          align: 'center',
          base: 'middle',
          halo: 1,
        });
      }
      if (S.on.sq) {
        sq(B, C, '#2f7ff0', 'a² = ' + CW.fx((a * a) / u / u, 2));
        sq(C, A, '#1d9a57', 'b² = ' + CW.fx((b * b) / u / u, 2));
        sq(A, B, '#e5483b', 'c² = ' + CW.fx((c * c) / u / u, 2));
      }
      g.save();
      g.beginPath();
      g.moveTo(A[0], A[1]);
      g.lineTo(B[0], B[1]);
      g.lineTo(C[0], C[1]);
      g.closePath();
      g.fillStyle = '#fff';
      g.fill();
      g.restore();
      seg(g, C, B, '#2f7ff0', 4);
      seg(g, A, C, '#1d9a57', 4);
      seg(g, A, B, '#e5483b', 4);
      angMark(g, A, C, B, '#171717', 0, false);
      G.text(g, 'a', (B[0] + C[0]) / 2, C[1] - 12, {
        c: '#2f7ff0',
        size: 22,
        bold: 1,
        font: 'Georgia,serif',
        align: 'center',
        halo: 1,
      });
      G.text(g, 'b', C[0] + 12, (A[1] + C[1]) / 2, {
        c: '#1d9a57',
        size: 22,
        bold: 1,
        font: 'Georgia,serif',
        halo: 1,
      });
      G.text(g, 'c', (A[0] + B[0]) / 2 + 12, (A[1] + B[1]) / 2 - 10, {
        c: '#e5483b',
        size: 22,
        bold: 1,
        font: 'Georgia,serif',
        halo: 1,
      });
      pt(g, A, 'A', '#171717', [-28, -8]);
      pt(g, B, 'B', '#171717', [10, 26]);
      pt(g, C, 'C', '#8b8a85', [-28, 26]);
      S.a = a / u;
      S.b = b / u;
      S.c = c / u;
    },
    info: function (S) {
      return [
        ['a', CW.fx(S.a, 2)],
        ['b', CW.fx(S.b, 2)],
        ['c', CW.fx(S.c, 2)],
        ['a² + b²', CW.fx(S.a * S.a + S.b * S.b, 2)],
        ['c²', CW.fx(S.c * S.c, 2)],
      ];
    },
  };
  GEO.circle = {
    name: '圆周角和圆心角',
    opts: [['more', '再取一个点 Q（同弧所对的圆周角）']],
    note: '拖动 P 在圆上走：同一条弧所对的圆周角不变，等于圆心角的一半。把 AB 拖成直径，圆周角就是直角。',
    init: function (W, H) {
      var o = [W * 0.5, H * 0.5],
        r = Math.min(W, H) * 0.36;
      function on(t) {
        return [o[0] + r * Math.cos(t), o[1] + r * Math.sin(t)];
      }
      return { O: o, A: on(2.5), B: on(0.64), P: on(-1.9), Q: on(-1.0), _r: r };
    },
    lock: { O: 1 },
    fix: function (S, k) {
      var P = S.P,
        o = P.O,
        r = P._r;
      if (!k || k === 'O' || !Array.isArray(P[k])) return;
      var t = Math.atan2(P[k][1] - o[1], P[k][0] - o[0]);
      P[k] = [o[0] + r * Math.cos(t), o[1] + r * Math.sin(t)];
    },
    draw: function (g, S) {
      var P = S.P,
        O = P.O,
        r = P._r,
        A = P.A,
        B = P.B,
        Pp = P.P;
      g.save();
      g.beginPath();
      g.arc(O[0], O[1], r, 0, 6.2832);
      g.strokeStyle = '#171717';
      g.lineWidth = 3;
      g.stroke();
      g.restore();
      seg(g, O, A, '#e5483b', 2.5);
      seg(g, O, B, '#e5483b', 2.5);
      seg(g, Pp, A, '#2f7ff0', 2.5);
      seg(g, Pp, B, '#2f7ff0', 2.5);
      if (S.on.more) {
        seg(g, P.Q, A, '#1d9a57', 2.2);
        seg(g, P.Q, B, '#1d9a57', 2.2);
        S.q = angMark(g, A, P.Q, B, '#1d9a57', 44);
        pt(g, P.Q, 'Q', '#1d9a57');
      }
      S.p = angMark(g, A, Pp, B, '#2f7ff0', 44);
      /* 圆心角：取和 P 不同侧的那条弧 */
      var a0 = Math.atan2(A[1] - O[1], A[0] - O[0]),
        a1 = Math.atan2(B[1] - O[1], B[0] - O[0]),
        ap = Math.atan2(Pp[1] - O[1], Pp[0] - O[0]),
        d = a1 - a0;
      while (d < 0) d += 2 * Math.PI;
      var dp = ap - a0;
      while (dp < 0) dp += 2 * Math.PI;
      var ccw = dp < d; /* P 在 a0→a1 的弧上，圆心角取另一边 */
      var sweep = ccw ? d - 2 * Math.PI : d;
      S.o = Math.abs(CW.deg(sweep));
      g.save();
      g.strokeStyle = '#e5483b';
      g.fillStyle = '#e5483b';
      g.lineWidth = 2.5;
      g.globalAlpha = 0.14;
      g.beginPath();
      g.moveTo(O[0], O[1]);
      g.arc(O[0], O[1], 34, a0, a0 + sweep, sweep < 0);
      g.closePath();
      g.fill();
      g.globalAlpha = 1;
      g.beginPath();
      g.arc(O[0], O[1], 34, a0, a0 + sweep, sweep < 0);
      g.stroke();
      g.restore();
      var mm = a0 + sweep / 2;
      G.text(g, CW.trim0(S.o, 1) + '°', O[0] + Math.cos(mm) * 62, O[1] + Math.sin(mm) * 62, {
        c: '#e5483b',
        size: 19,
        bold: 1,
        align: 'center',
        base: 'middle',
        halo: 1,
      });
      pt(g, O, 'O', '#8b8a85', [-28, 24]);
      pt(g, A, 'A', '#171717', [-30, 10]);
      pt(g, B, 'B', '#171717', [14, 10]);
      pt(g, Pp, 'P', '#2f7ff0', [-6, -18]);
    },
    info: function (S) {
      var r = [
        ['圆周角 ∠APB', CW.fx(S.p, 1) + '°'],
        ['圆心角 ∠AOB', CW.fx(S.o, 1) + '°'],
        ['圆心角 ÷ 圆周角', S.p > 0.5 ? CW.fx(S.o / S.p, 2) : '—'],
      ];
      if (S.on.more) r.push(['圆周角 ∠AQB', CW.fx(S.q, 1) + '°']);
      return r;
    },
  };
  GEO.parallel = {
    name: '平行线被第三条直线所截',
    opts: [['para', '保持 a ∥ b']],
    on: { para: 1 },
    seg: [
      ['tw', '同位角'],
      ['nc', '内错角'],
      ['tp', '同旁内角'],
    ],
    note: '拖动 M、N 改变截线；去掉「保持平行」再拖动 D，看看这几对角还相等吗。',
    init: function (W, H) {
      return {
        A: [W * 0.12, H * 0.32],
        B: [W * 0.88, H * 0.32],
        C: [W * 0.12, H * 0.68],
        D: [W * 0.88, H * 0.68],
        M: [W * 0.56, H * 0.32],
        N: [W * 0.4, H * 0.68],
      };
    },
    lock: { A: 1, B: 1, C: 1 },
    fix: function (S, k) {
      var P = S.P;
      if (S.on.para) {
        P.D[1] = P.C[1] + (P.B[1] - P.A[1]);
        P.D[0] = P.B[0];
      }
      if (k === 'M' || true) P.M = foot(P.M, P.A, P.B);
      P.N = foot(P.N, P.C, P.D);
    },
    draw: function (g, S, W, H) {
      var P = S.P,
        M = P.M,
        N = P.N,
        k = S.pick || 'tw';
      lineThru(g, P.A, P.B, '#171717', 3, null, W, H);
      lineThru(g, P.C, P.D, '#171717', 3, null, W, H);
      lineThru(g, M, N, '#8b8a85', 3, null, W, H);
      var up = [M[0] + (M[0] - N[0]), M[1] + (M[1] - N[1])];
      var aR = [M[0] + (P.B[0] - P.A[0]), M[1] + (P.B[1] - P.A[1])],
        aL = [M[0] - (P.B[0] - P.A[0]), M[1] - (P.B[1] - P.A[1])],
        bR = [N[0] + (P.D[0] - P.C[0]), N[1] + (P.D[1] - P.C[1])];
      if (k === 'tw') {
        S.x = angMark(g, up, M, aR, '#e5483b', 40);
        S.y = angMark(g, M, N, bR, '#2f7ff0', 40);
      } else if (k === 'nc') {
        S.x = angMark(g, aL, M, N, '#e5483b', 40);
        S.y = angMark(g, M, N, bR, '#2f7ff0', 40);
      } else {
        S.x = angMark(g, aR, M, N, '#e5483b', 40);
        S.y = angMark(g, M, N, bR, '#2f7ff0', 40);
      }
      G.text(g, 'a', P.B[0] - 6, P.B[1] - 14, { size: 24, bold: 1, font: 'Georgia,serif', halo: 1 });
      G.text(g, 'b', P.D[0] - 6, P.D[1] - 14, { size: 24, bold: 1, font: 'Georgia,serif', halo: 1 });
      pt(g, M, 'M', '#8b8a85', [-32, -12]);
      pt(g, N, 'N', '#8b8a85', [-32, -12]);
      if (!S.on.para) pt(g, P.D, 'D', '#e89a0c', [8, 28]);
      S.par = Math.abs((P.B[1] - P.A[1]) * (P.D[0] - P.C[0]) - (P.D[1] - P.C[1]) * (P.B[0] - P.A[0])) < 30;
    },
    info: function (S) {
      var k = S.pick || 'tw',
        n = k === 'tw' ? '同位角' : k === 'nc' ? '内错角' : '同旁内角';
      return [
        ['红色的角', CW.fx(S.x, 1) + '°'],
        ['蓝色的角', CW.fx(S.y, 1) + '°'],
        [
          k === 'tp' ? '两角的和' : '两角相等吗',
          k === 'tp' ? CW.fx(S.x + S.y, 1) + '°' : Math.abs(S.x - S.y) < 0.06 ? '相等' : '不相等',
        ],
        ['a 和 b', S.par ? '平行 → ' + (k === 'tp' ? n + '互补' : n + '相等') : '不平行'],
      ];
    },
  };
  GEO.transform = {
    name: '图形的变换',
    seg: [
      ['move', '平移'],
      ['rot', '旋转'],
      ['mir', '轴对称'],
      ['cen', '中心对称'],
    ],
    note: '蓝色是原来的三角形，红色是变换后的。拖动顶点、旋转中心、对称轴上的点试试：对应点的连线有什么规律？',
    slider: function (S) {
      return S.pick === 'rot' ? { label: '旋转角', min: -180, max: 180, step: 1, val: 90, unit: '°' } : null;
    },
    init: function (W, H) {
      return {
        A: [W * 0.26, H * 0.3],
        B: [W * 0.16, H * 0.62],
        C: [W * 0.4, H * 0.56],
        O: [W * 0.52, H * 0.56],
        U: [W * 0.5, H * 0.1],
        V: [W * 0.56, H * 0.9],
        T: [W * 0.62, H * 0.42],
      };
    },
    draw: function (g, S, W, H) {
      var P = S.P,
        k = S.pick || 'move',
        f,
        tri = [P.A, P.B, P.C],
        th = CW.rad(S.val === undefined ? 90 : S.val);
      g.save();
      g.strokeStyle = '#eeeeeb';
      g.lineWidth = 1;
      for (var x = 0; x < W; x += 40) {
        g.beginPath();
        g.moveTo(x, 0);
        g.lineTo(x, H);
        g.stroke();
      }
      for (var y = 0; y < H; y += 40) {
        g.beginPath();
        g.moveTo(0, y);
        g.lineTo(W, y);
        g.stroke();
      }
      g.restore();
      if (k === 'move') {
        var d = [P.T[0] - P.A[0], P.T[1] - P.A[1]];
        f = function (q) {
          return [q[0] + d[0], q[1] + d[1]];
        };
      } else if (k === 'rot' || k === 'cen') {
        if (k === 'cen') th = Math.PI;
        f = function (q) {
          var dx = q[0] - P.O[0],
            dy = q[1] - P.O[1];
          return [
            P.O[0] + dx * Math.cos(th) + dy * Math.sin(th),
            P.O[1] - dx * Math.sin(th) + dy * Math.cos(th),
          ];
        };
      } else {
        f = function (q) {
          var m = foot(q, P.U, P.V);
          return [2 * m[0] - q[0], 2 * m[1] - q[1]];
        };
        lineThru(g, P.U, P.V, '#7a5af5', 2.5, [10, 6], W, H);
      }
      var img = tri.map(f);
      tri.forEach(function (q, i) {
        seg(g, q, img[i], '#b0b0ad', 1.5, [5, 5]);
        if (k === 'mir') {
          var m = mid(q, img[i]);
          angMark(g, q, m, P.U, '#7a5af5', 0, false);
        }
      });
      function poly(ps, col) {
        g.save();
        g.beginPath();
        g.moveTo(ps[0][0], ps[0][1]);
        g.lineTo(ps[1][0], ps[1][1]);
        g.lineTo(ps[2][0], ps[2][1]);
        g.closePath();
        g.fillStyle = col + '22';
        g.fill();
        g.strokeStyle = col;
        g.lineWidth = 3;
        g.lineJoin = 'round';
        g.stroke();
        g.restore();
      }
      poly(tri, '#2f7ff0');
      poly(img, '#e5483b');
      if (k === 'rot' || k === 'cen') {
        seg(g, P.O, P.A, '#b0b0ad', 1.5);
        seg(g, P.O, img[0], '#b0b0ad', 1.5);
        if (k === 'rot' && Math.abs(th) > 0.05) angMark(g, P.A, P.O, img[0], '#e89a0c', 46);
        pt(g, P.O, 'O', '#e89a0c');
      }
      if (k === 'mir') {
        pt(g, P.U, '', '#7a5af5');
        pt(g, P.V, 'l', '#7a5af5');
      }
      pt(g, P.A, 'A', '#2f7ff0', [-28, -10]);
      pt(g, P.B, 'B', '#2f7ff0', [-28, 22]);
      pt(g, P.C, 'C', '#2f7ff0', [8, 26]);
      ['A′', 'B′', 'C′'].forEach(function (n, i) {
        G.dot(g, img[i][0], img[i][1], 6, '#e5483b', '#fff');
        G.text(g, n, img[i][0] + 10, img[i][1] - 10, {
          size: 22,
          bold: 1,
          font: 'Georgia,serif',
          c: '#e5483b',
          halo: 1,
        });
      });
      S.d = [0, 1, 2].map(function (i) {
        return dist(tri[i], img[i]) / 40;
      });
      S.oa = dist(P.O, P.A) / 40;
      S.oa2 = dist(P.O, img[0]) / 40;
      if (k === 'move') {
        G.dot(g, P.T[0], P.T[1], 9, '#e5483b', '#fff');
      }
    },
    hit: function (S) {
      var k = S.pick || 'move';
      return k === 'move'
        ? ['A', 'B', 'C', 'T']
        : k === 'mir'
          ? ['A', 'B', 'C', 'U', 'V']
          : ['A', 'B', 'C', 'O'];
    },
    info: function (S) {
      var k = S.pick || 'move';
      if (k === 'move')
        return [
          ['AA′', CW.fx(S.d[0], 2)],
          ['BB′', CW.fx(S.d[1], 2)],
          ['CC′', CW.fx(S.d[2], 2)],
          ['规律', '对应点的连线平行且相等'],
        ];
      if (k === 'mir') return [['规律', '对称轴垂直平分每一组对应点的连线']];
      return [
        ['OA', CW.fx(S.oa, 2)],
        ['OA′', CW.fx(S.oa2, 2)],
        [
          '规律',
          k === 'cen'
            ? '对应点的连线都经过对称中心，并且被它平分'
            : '对应点到旋转中心的距离相等，每组对应点和旋转中心连线的夹角都等于旋转角',
        ],
      ];
    },
  };
  CW.GEO = GEO;
  CW.def('geo', {
    name: '几何动态',
    sub: ['数学'],
    ico: '△',
    desc: '拖动顶点，看哪些关系一直不变',
    ai: '{"kind":"anglesum","qs":[{"q":"引导学生观察的问题","a":"参考答案"}]}（kind 只能选：anglesum 三角形的内角和与外角 / trilines 中线、高、角平分线、垂直平分线、中位线和四心 / pyth 勾股定理 / circle 圆周角和圆心角 / parallel 平行线被截的同位角、内错角、同旁内角 / transform 平移、旋转、轴对称、中心对称；qs 2–3 个）',
    fields: [
      {
        k: 'kind',
        l: '哪一种',
        t: 'sel',
        opts: Object.keys(GEO).map(function (k) {
          return [k, GEO[k].name];
        }),
      },
      {
        k: 'qs',
        l: '引导问题',
        t: 'list',
        row: 'q',
        add: '加一个问题',
        of: [
          { k: 'q', l: '问题', t: 'area', rows: 2 },
          { k: 'a', l: '参考答案', t: 'area', rows: 2 },
        ],
      },
    ],
    presets: [
      {
        name: '三角形的内角和',
        desc: '拖顶点，三个角加起来总是 180°',
        title: '三角形的内角和',
        p: {
          kind: 'anglesum',
          qs: [
            { q: '把三角形拖成很扁、很尖的样子，三个内角的和变了吗？', a: '没变，始终是 180°。' },
            {
              q: '打开「辅助线」：为什么这样就能说明内角和是 180°？',
              a: '过 C 作 AB 的平行线，∠A、∠B 分别和平行线上的角相等（内错角、同位角），三个角正好拼成一个平角。',
            },
          ],
        },
      },
      {
        name: '三角形的四心',
        desc: '中线、高、角平分线、垂直平分线各交于一点',
        title: '三角形的重要线段',
        p: {
          kind: 'trilines',
          qs: [
            {
              q: '把三角形拖成钝角三角形，垂心和外心跑到哪里去了？',
              a: '都在三角形的外面；直角三角形的垂心是直角顶点，外心是斜边的中点。',
            },
            { q: '重心把中线分成的两段有什么关系？', a: '顶点到重心的距离是重心到对边中点距离的 2 倍。' },
          ],
        },
      },
      {
        name: '勾股定理',
        desc: '直角边上两个正方形的面积和 = 斜边上的',
        title: '勾股定理',
        p: {
          kind: 'pyth',
          qs: [
            {
              q: '改变两条直角边的长，a² + b² 和 c² 始终有什么关系？',
              a: '相等：直角三角形两条直角边的平方和等于斜边的平方。',
            },
          ],
        },
      },
      {
        name: '圆周角定理',
        desc: '同弧所对的圆周角等于圆心角的一半',
        title: '圆周角和圆心角',
        p: {
          kind: 'circle',
          qs: [
            {
              q: 'P 在优弧上移动时，∠APB 变了吗？',
              a: '不变：同弧所对的圆周角相等，都等于这条弧所对圆心角的一半。',
            },
            { q: '把 A、B 拖成一条直径的两端，∠APB 是多少度？', a: '90°：直径所对的圆周角是直角。' },
          ],
        },
      },
      {
        name: '平行线的性质',
        desc: '同位角、内错角、同旁内角',
        title: '平行线被第三条直线所截',
        p: {
          kind: 'parallel',
          qs: [
            {
              q: '两直线平行时，同位角、内错角、同旁内角各有什么关系？',
              a: '同位角相等，内错角相等，同旁内角互补。',
            },
            {
              q: '去掉「保持平行」，拖动 D 让两条直线不平行，这些关系还成立吗？',
              a: '不成立了。反过来，同位角相等（或内错角相等、同旁内角互补）时，两直线平行。',
            },
          ],
        },
      },
      {
        name: '平移、旋转、轴对称',
        desc: '对应点的连线有什么规律',
        title: '图形的变换',
        p: {
          kind: 'transform',
          qs: [
            { q: '平移时，三组对应点的连线有什么关系？', a: '平行（或在同一条直线上）且相等。' },
            { q: '轴对称时，对称轴和对应点的连线有什么关系？', a: '对称轴垂直平分每一组对应点的连线。' },
          ],
        },
      },
    ],
    norm: function (p) {
      return { kind: GEO[p.kind] ? p.kind : 'anglesum', qs: CW.arr(p.qs) };
    },
    mount: function (host, p, env) {
      var K = GEO[p.kind],
        L = CW.lab(host, { left: 0, right: 430 });
      var pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var W = pM.clientWidth || 1080,
        H = pM.clientHeight || 640,
        cv = CW.canvas(pM, W, H, env);
      var S = { P: K.init(W, H), on: {}, pick: K.seg ? K.seg[0][0] : '' };
      Object.keys(K.on || {}).forEach(function (k) {
        S.on[k] = K.on[k];
      });
      var pC = CW.panel(L.right, K.name);
      if (K.seg) {
        var sg = CW.seg(pC, K.seg, S.pick, function (v) {
          S.pick = v;
          slider();
          upd();
        });
        sg.el.style.marginBottom = '10px';
      }
      var sBox = el('div', '', '', pC);
      function slider() {
        sBox.innerHTML = '';
        var o = K.slider && K.slider(S);
        if (!o) return;
        S.val = o.val;
        o.on = function (v) {
          S.val = v;
          upd();
        };
        CW.slider(sBox, o);
      }
      slider();
      (K.opts || []).forEach(function (o) {
        var c = CW.check(pC, o[1], S.on[o[0]], function (v) {
          S.on[o[0]] = v;
          if (K.fix) K.fix(S, '', W, H);
          upd();
        });
        c.el.style.display = 'flex';
        c.el.style.margin = '7px 0';
      });
      if (K.note) {
        var t = CW.tip(pC, K.note);
        t.style.marginTop = '12px';
      }
      var pI = CW.panel(L.right, '量一量', 'cw-fill');
      cv.draw = function (g) {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, W, H);
        K.draw(g, S, W, H);
      };
      function upd() {
        cv.paint();
        var rows = K.info ? K.info(S) : [];
        pI.innerHTML =
          '<div class="cw-kv">' +
          rows
            .map(function (r) {
              return '<div><span>' + r[0] + '</span><b>' + E(r[1]) + '</b></div>';
            })
            .join('') +
          '</div>';
      }
      if (K.fix) K.fix(S, '', W, H);
      cv.drag({
        down: function (q) {
          var names = (K.hit ? K.hit(S) : Object.keys(S.P)).filter(function (k) {
              return k.charAt(0) !== '_' && !(K.lock && K.lock[k]) && Array.isArray(S.P[k]);
            }),
            best = null,
            bd = 44;
          names.forEach(function (k) {
            var d = dist(S.P[k], [q.x, q.y]);
            if (d < bd) {
              bd = d;
              best = k;
            }
          });
          if (p.kind === 'parallel' && best === 'D' && S.on.para) best = null;
          return best;
        },
        move: function (k, q) {
          S.P[k] = [CW.clamp(q.x, 20, W - 20), CW.clamp(q.y, 20, H - 20)];
          if (K.fix) K.fix(S, k, W, H);
          upd();
        },
        hover: function (q) {
          var near = Object.keys(S.P).some(function (k) {
            return Array.isArray(S.P[k]) && !(K.lock && K.lock[k]) && dist(S.P[k], [q.x, q.y]) < 30;
          });
          cv.el.style.cursor = near ? 'grab' : 'default';
        },
      });
      upd();
    },
  });

  CW.css = CW.css.concat([
    '.cw-muted{color:#9a9a97;font-size:16px}',
    '.cw-fn{display:flex;gap:12px;align-items:flex-start;margin-bottom:10px}.cw-fn>i{flex:none;width:16px;height:16px;border-radius:50%;margin-top:10px}',
    '.cw-fn-g{font-size:23px;font-family:Georgia,"Times New Roman",serif;font-style:italic;color:#5c5c5a}.cw-fn-v{font-size:25px;font-family:Georgia,"Times New Roman",serif;font-weight:700;line-height:1.35}',
    '.cw-fn-in{display:flex;align-items:center;gap:8px;margin-top:6px;background:#f3f3f2;border-radius:12px;padding:0 12px;height:44px}.cw-fn-in span{font-family:Georgia,serif;font-style:italic;color:#7a7a77;font-size:20px;white-space:nowrap}',
    '.cw-stage .cw-fn-in input{flex:1;min-width:0;border:0;background:none;outline:none;font-size:18px;font-family:Georgia,"Times New Roman",serif}',
    '.cw-kv{display:flex;flex-direction:column;gap:2px}.cw-kv>div{display:flex;justify-content:space-between;gap:14px;align-items:baseline;padding:6px 0;border-bottom:1px solid #f0f0ee}.cw-kv>div:last-child{border-bottom:0}',
    '.cw-kv span{font-size:17px;color:#7a7a77;white-space:nowrap}.cw-kv b{font-size:19px;font-weight:700;text-align:right;font-variant-numeric:tabular-nums;line-height:1.4}',
  ]);
});
