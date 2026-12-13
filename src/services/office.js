import { MX } from '../utils/math.js';
import { round1 } from '../utils/common.js';
import { shrinkImage } from './images.js';
/* ============================================================
   读文件：Word(.docx) / Excel(.xlsx) / 文本，全部在浏览器里完成，不上传到任何地方
   - Word 里的 MathType 公式、Word 自带公式都转成文字（x²、√、a/b）
   - Word 自动编号（1. 2. 3. / A. B. C. / 一、二、）会补回来
   - 题目里的图片按位置挂到对应的题上
   ============================================================ */

/* ---------- 解压：DEFLATE（RFC 1951） ---------- */
var INFL = (function () {
  function Tree() {
    this.t = new Uint16Array(16);
    this.s = new Uint16Array(288);
  }
  var sLT = new Tree(),
    sDT = new Tree(),
    lBits = new Uint8Array(30),
    lBase = new Uint16Array(30),
    dBits = new Uint8Array(30),
    dBase = new Uint16Array(30);
  var CLC = [16, 17, 18, 0, 8, 7, 9, 6, 10, 5, 11, 4, 12, 3, 13, 2, 14, 1, 15];
  function bb(bits, base, delta, first) {
    var i, s;
    for (i = 0; i < delta; i++) bits[i] = 0;
    for (i = 0; i < 30 - delta; i++) bits[i + delta] = (i / delta) | 0;
    for (s = first, i = 0; i < 30; i++) {
      base[i] = s;
      s += 1 << bits[i];
    }
  }
  bb(lBits, lBase, 4, 3);
  bb(dBits, dBase, 2, 1);
  lBits[28] = 0;
  lBase[28] = 258;
  (function () {
    var i;
    sLT.t[7] = 24;
    sLT.t[8] = 152;
    sLT.t[9] = 112;
    for (i = 0; i < 24; i++) sLT.s[i] = 256 + i;
    for (i = 0; i < 144; i++) sLT.s[24 + i] = i;
    for (i = 0; i < 8; i++) sLT.s[168 + i] = 280 + i;
    for (i = 0; i < 112; i++) sLT.s[176 + i] = 144 + i;
    sDT.t[5] = 32;
    for (i = 0; i < 32; i++) sDT.s[i] = i;
  })();
  function build(t, lens, off, num) {
    var i,
      sum,
      offs = new Uint16Array(16);
    for (i = 0; i < 16; i++) t.t[i] = 0;
    for (i = 0; i < num; i++) t.t[lens[off + i]]++;
    t.t[0] = 0;
    for (sum = 0, i = 0; i < 16; i++) {
      offs[i] = sum;
      sum += t.t[i];
    }
    for (i = 0; i < num; i++) if (lens[off + i]) t.s[offs[lens[off + i]]++] = i;
  }
  function bit(d) {
    if (!d.bc--) {
      d.tag = d.src[d.i++] | 0;
      d.bc = 7;
    }
    var b = d.tag & 1;
    d.tag >>>= 1;
    return b;
  }
  function bits(d, num, base) {
    if (!num) return base;
    while (d.bc < 24) {
      d.tag |= (d.src[d.i++] | 0) << d.bc;
      d.bc += 8;
    }
    var v = d.tag & (0xffff >>> (16 - num));
    d.tag >>>= num;
    d.bc -= num;
    return v + base;
  }
  function sym(d, t) {
    while (d.bc < 24) {
      d.tag |= (d.src[d.i++] | 0) << d.bc;
      d.bc += 8;
    }
    var sum = 0,
      cur = 0,
      len = 0,
      tag = d.tag;
    do {
      cur = 2 * cur + (tag & 1);
      tag >>>= 1;
      ++len;
      sum += t.t[len];
      cur -= t.t[len];
    } while (cur >= 0 && len < 16);
    d.tag = tag;
    d.bc -= len;
    return t.s[sum + cur];
  }
  function grow(d, n) {
    if (d.n + n <= d.out.length) return;
    var o = new Uint8Array(Math.max(d.out.length * 2, d.n + n + 1024));
    o.set(d.out.subarray(0, d.n));
    d.out = o;
  }
  function trees(d, lt, dt) {
    var hlit = bits(d, 5, 257),
      hdist = bits(d, 5, 1),
      hclen = bits(d, 4, 4),
      i,
      num,
      len,
      lens = new Uint8Array(320),
      ct = new Tree();
    for (i = 0; i < hclen; i++) lens[CLC[i]] = bits(d, 3, 0);
    build(ct, lens, 0, 19);
    var ll = new Uint8Array(320);
    for (num = 0; num < hlit + hdist;) {
      var s = sym(d, ct);
      if (s === 16) {
        var prev = ll[num - 1];
        for (len = bits(d, 2, 3); len; --len) ll[num++] = prev;
      } else if (s === 17) {
        for (len = bits(d, 3, 3); len; --len) ll[num++] = 0;
      } else if (s === 18) {
        for (len = bits(d, 7, 11); len; --len) ll[num++] = 0;
      } else ll[num++] = s;
      if (d.i > d.src.length + 4) throw new Error('inflate');
    }
    build(lt, ll, 0, hlit);
    build(dt, ll, hlit, hdist);
  }
  function block(d, lt, dt) {
    for (;;) {
      var s = sym(d, lt);
      if (s === 256) return;
      if (d.i > d.src.length + 4) throw new Error('inflate');
      if (s < 256) {
        grow(d, 1);
        d.out[d.n++] = s;
      } else {
        s -= 257;
        var len = bits(d, lBits[s], lBase[s]),
          ds = sym(d, dt),
          off = d.n - bits(d, dBits[ds], dBase[ds]);
        if (off < 0) throw new Error('inflate');
        grow(d, len);
        for (var k = 0; k < len; k++) d.out[d.n++] = d.out[off + k];
      }
    }
  }
  function stored(d) {
    while (d.bc >= 8) {
      d.i--;
      d.bc -= 8;
    }
    var len = d.src[d.i] | (d.src[d.i + 1] << 8);
    d.i += 4;
    grow(d, len);
    d.out.set(d.src.subarray(d.i, d.i + len), d.n);
    d.n += len;
    d.i += len;
    d.bc = 0;
    d.tag = 0;
  }
  return function inflateRaw(src, hint) {
    var d = { src: src, i: 0, tag: 0, bc: 0, out: new Uint8Array(hint || src.length * 4 + 1024), n: 0 },
      fin;
    try {
      do {
        fin = bit(d);
        var tp = bits(d, 2, 0);
        if (tp === 0) stored(d);
        else if (tp === 1) block(d, sLT, sDT);
        else if (tp === 2) {
          var lt = new Tree(),
            dt = new Tree();
          trees(d, lt, dt);
          block(d, lt, dt);
        } else throw new Error('inflate');
      } while (!fin && d.i < src.length);
    } catch (e) {
      if (!d.n) throw e;
    } // 数据尾巴坏了：已经解出来的部分照样用
    return d.out.subarray(0, d.n);
  };
})();
function inflateZ(src) {
  // zlib 格式（PDF 里的 FlateDecode）：跳过 2 字节头
  if (src.length > 2 && (src[0] & 0x0f) === 8 && ((src[0] << 8) | src[1]) % 31 === 0)
    return INFL(src.subarray(2));
  return INFL(src);
}

/* ---------- ZIP（.docx / .xlsx 本质上都是 zip） ---------- */
function u8str(u8, enc) {
  try {
    return new TextDecoder(enc || 'utf-8').decode(u8);
  } catch (e) {
    var s = '';
    for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    return s;
  }
}
function unzip(u8) {
  var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength),
    e = -1,
    i;
  for (i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--)
    if (dv.getUint32(i, true) === 0x06054b50) {
      e = i;
      break;
    }
  if (e < 0) throw new Error('zip');
  var n = dv.getUint16(e + 10, true),
    p = dv.getUint32(e + 16, true),
    files = {};
  for (var k = 0; k < n && p + 46 <= u8.length; k++) {
    if (dv.getUint32(p, true) !== 0x02014b50) break;
    var nl = dv.getUint16(p + 28, true),
      name = u8str(u8.subarray(p + 46, p + 46 + nl));
    files[name] = {
      m: dv.getUint16(p + 10, true),
      cs: dv.getUint32(p + 20, true),
      us: dv.getUint32(p + 24, true),
      lo: dv.getUint32(p + 42, true),
    };
    p += 46 + nl + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
  }
  return {
    files: files,
    has: function (nm) {
      return !!files[nm];
    },
    get: function (nm) {
      var f = files[nm];
      if (!f) return null;
      var d = f.lo + 30 + dv.getUint16(f.lo + 26, true) + dv.getUint16(f.lo + 28, true),
        raw = u8.subarray(d, d + f.cs);
      return f.m === 0 ? raw : f.m === 8 ? INFL(raw, f.us || 0) : null;
    },
    text: function (nm) {
      var b = this.get(nm);
      return b ? u8str(b) : '';
    },
  };
}

/* ---------- OLE 复合文档（MathType 公式对象 oleObject.bin 就是这种格式） ---------- */
function cfbStream(u8, want) {
  if (!(u8[0] === 0xd0 && u8[1] === 0xcf && u8[2] === 0x11 && u8[3] === 0xe0)) return null;
  var dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength),
    ss = 1 << dv.getUint16(0x1e, true),
    mss = 1 << dv.getUint16(0x20, true);
  var nFat = dv.getUint32(0x2c, true),
    dir0 = dv.getUint32(0x30, true),
    cut = dv.getUint32(0x38, true),
    mf0 = dv.getUint32(0x3c, true),
    dif0 = dv.getUint32(0x44, true);
  var off = function (s) {
      return (s + 1) * ss;
    },
    difat = [],
    i,
    s;
  for (i = 0; i < 109 && difat.length < nFat; i++) difat.push(dv.getUint32(0x4c + i * 4, true));
  for (s = dif0, i = 0; s < 0xfffffffa && difat.length < nFat && i < 1000; i++) {
    for (var k = 0; k < ss / 4 - 1 && difat.length < nFat; k++)
      difat.push(dv.getUint32(off(s) + k * 4, true));
    s = dv.getUint32(off(s) + ss - 4, true);
  }
  var fat = [];
  difat.forEach(function (fs) {
    if (off(fs) + ss > u8.length) return;
    for (var k = 0; k < ss / 4; k++) fat.push(dv.getUint32(off(fs) + k * 4, true));
  });
  function chain(st, tbl) {
    var out = [],
      seen = 0;
    while (st < 0xfffffffa && seen++ < 200000) {
      out.push(st);
      st = tbl[st];
      if (st === undefined) break;
    }
    return out;
  }
  function read(st, size) {
    var cs = chain(st, fat),
      b = new Uint8Array(cs.length * ss);
    cs.forEach(function (c, j) {
      if (off(c) + ss <= u8.length) b.set(u8.subarray(off(c), off(c) + ss), j * ss);
    });
    return size >= 0 ? b.subarray(0, size) : b;
  }
  var dir = read(dir0, -1),
    ents = [];
  for (i = 0; i + 128 <= dir.length; i += 128) {
    var nl = dir[i + 0x40] | (dir[i + 0x41] << 8),
      nm = '';
    for (var c = 0; c + 1 < nl - 2 && c < 64; c += 2)
      nm += String.fromCharCode(dir[i + c] | (dir[i + c + 1] << 8));
    ents.push({
      name: nm,
      type: dir[i + 0x42],
      st: dir[i + 0x74] | (dir[i + 0x75] << 8) | (dir[i + 0x76] << 16) | ((dir[i + 0x77] << 24) >>> 0),
      size: (dir[i + 0x78] | (dir[i + 0x79] << 8) | (dir[i + 0x7a] << 16) | (dir[i + 0x7b] << 24)) >>> 0,
    });
  }
  var e = null;
  ents.forEach(function (x) {
    if (!e && x.type === 2 && x.name === want) e = x;
  });
  if (!e) return null;
  if (e.size >= cut) return read(e.st, e.size);
  var root = ents[0],
    ms = read(root.st, root.size),
    mfat = [],
    mcs = chain(mf0, fat);
  mcs.forEach(function (fs) {
    for (var k = 0; k < ss / 4; k++) mfat.push(dv.getUint32(off(fs) + k * 4, true));
  });
  var mc = chain(e.st, mfat),
    out = new Uint8Array(mc.length * mss);
  mc.forEach(function (c, j) {
    out.set(ms.subarray(c * mss, c * mss + mss), j * mss);
  });
  return out.subarray(0, e.size);
}

/* ---------- 上标 / 下标转成 Unicode：x²、a₁ ---------- */
var SUP_M = {
  0: '⁰',
  1: '¹',
  2: '²',
  3: '³',
  4: '⁴',
  5: '⁵',
  6: '⁶',
  7: '⁷',
  8: '⁸',
  9: '⁹',
  '+': '⁺',
  '-': '⁻',
  '−': '⁻',
  '=': '⁼',
  '(': '⁽',
  ')': '⁾',
  n: 'ⁿ',
  i: 'ⁱ',
  a: 'ᵃ',
  b: 'ᵇ',
  c: 'ᶜ',
  d: 'ᵈ',
  e: 'ᵉ',
  f: 'ᶠ',
  g: 'ᵍ',
  h: 'ʰ',
  j: 'ʲ',
  k: 'ᵏ',
  l: 'ˡ',
  m: 'ᵐ',
  o: 'ᵒ',
  p: 'ᵖ',
  r: 'ʳ',
  s: 'ˢ',
  t: 'ᵗ',
  u: 'ᵘ',
  v: 'ᵛ',
  w: 'ʷ',
  x: 'ˣ',
  y: 'ʸ',
  z: 'ᶻ',
  ' ': '',
};
var SUB_M = {
  0: '₀',
  1: '₁',
  2: '₂',
  3: '₃',
  4: '₄',
  5: '₅',
  6: '₆',
  7: '₇',
  8: '₈',
  9: '₉',
  '+': '₊',
  '-': '₋',
  '−': '₋',
  '=': '₌',
  '(': '₍',
  ')': '₎',
  a: 'ₐ',
  e: 'ₑ',
  o: 'ₒ',
  x: 'ₓ',
  h: 'ₕ',
  k: 'ₖ',
  l: 'ₗ',
  m: 'ₘ',
  n: 'ₙ',
  p: 'ₚ',
  s: 'ₛ',
  t: 'ₜ',
  i: 'ᵢ',
  j: 'ⱼ',
  r: 'ᵣ',
  u: 'ᵤ',
  v: 'ᵥ',
  ' ': '',
};
function toSup(s) {
  s = String(s || '');
  if (!s.trim()) return '';
  if (/^[o∘○°]$/.test(s.trim())) return '°';
  if (/^[′″']+$/.test(s)) return s.replace(/'/g, '′');
  var o = '';
  for (var i = 0; i < s.length; i++) {
    var m = SUP_M[s[i]];
    if (m === undefined) return s.length === 1 ? '^' + s : '^(' + s + ')';
    o += m;
  }
  return o;
}
function toSub(s) {
  s = String(s || '');
  if (!s.trim()) return '';
  var o = '';
  for (var i = 0; i < s.length; i++) {
    var m = SUB_M[s[i]];
    if (m === undefined) return s.length === 1 ? '_' + s : '_(' + s + ')';
    o += m;
  }
  return o;
}
/* 分数：a/b，分子分母不是单个数或字母就加括号 */
function mFrac(a, b) {
  a = String(a).trim();
  b = String(b).trim();
  var simple = function (x) {
    return (
      /^[0-9.]+$/.test(x) ||
      /^[A-Za-zα-ωπ][⁰¹²³⁴⁵⁶⁷⁸⁹ⁿ₀₁₂₃₄₅₆₇₈₉]*$/.test(x) ||
      /^√[0-9A-Za-z]+$/.test(x) ||
      (/^\(.*\)$/.test(x) && x.indexOf(')') === x.length - 1)
    );
  };
  var num = /[+\-−±=<>≤≥,，×÷ ]/.test(a) ? '(' + a + ')' : a,
    den = simple(b) ? b : '(' + b + ')';
  return num + '/' + den;
}
function mRoot(r, idx) {
  r = String(r).trim();
  idx = String(idx || '').trim();
  var body = /^[0-9A-Za-z.]+$/.test(r) || /^\(.*\)$/.test(r) ? r : '(' + r + ')';
  var pre = !idx || idx === '2' ? '√' : idx === '3' ? '∛' : idx === '4' ? '∜' : toSup(idx) + '√';
  return pre + body;
}
/* Word 里 Symbol 字体插入的符号 */
var SYM_F = {
  0xf0b4: '×',
  0xf0b8: '÷',
  0xf02d: '−',
  0xf0b1: '±',
  0xf0a3: '≤',
  0xf0b3: '≥',
  0xf0b9: '≠',
  0xf0d6: '√',
  0xf070: 'π',
  0xf0b0: '°',
  0xf05e: '⊥',
  0xf0d0: '∠',
  0xf044: '△',
  0xf0de: '⇒',
  0xf0ae: '→',
  0xf0bb: '≈',
  0xf0a5: '∞',
  0xf0ce: '∈',
  0xf0c7: '∩',
  0xf0c8: '∪',
  0xf0cc: '⊂',
  0xf0c6: '∅',
  0xf0d7: '·',
  0xf06d: 'μ',
  0xf061: 'α',
  0xf062: 'β',
  0xf071: 'θ',
  0xf0a2: '′',
  0xf0f0: '∵',
  0xf05c: '∴',
};
var MT_EMB = {
  2: '\u0307',
  3: '\u0308',
  5: '′',
  6: '″',
  8: '\u0303',
  9: '\u0302',
  10: '\u0338',
  11: '\u20D7',
  12: '\u20D6',
  13: '\u20E1',
  14: '\u20D7',
  15: '\u20D6',
  17: '\u0305',
  18: '‴',
  25: '\u0323',
  29: '\u0332',
};

/* ---------- MathType 公式（MTEF v3 / v5）→ 文字 ---------- */
function mtefParse(b) {
  var ver = b[0],
    p = 0;
  if (ver !== 3 && ver !== 5) return null;
  p = 5;
  if (ver === 5) {
    while (p < b.length && b[p]) p++;
    p += 2;
  }
  function u16() {
    var v = b[p] | (b[p + 1] << 8);
    p += 2;
    return v;
  }
  function mtu() {
    var v = b[p++];
    if (v === 0xff) {
      v = b[p] | (b[p + 1] << 8);
      p += 2;
    }
    return v;
  }
  function cstr() {
    while (p < b.length && b[p]) p++;
    p++;
  }
  function nudge() {
    var dx = b[p],
      dy = b[p + 1] - 128;
    p += 2;
    if (dx === 128 && dy === 0) {
      dy = ((b[p + 2] | (b[p + 3] << 8)) << 16) >> 16;
      p += 4;
    }
    return dy;
  }
  function ruler() {
    var n = b[p++];
    p += 3 * n;
  }
  function nib(n) {
    var half = 0,
      cnt = 0;
    function nx() {
      var v = half ? b[p++] & 15 : b[p] >> 4;
      half ^= 1;
      return v;
    }
    while (cnt < n && p < b.length) {
      nx();
      var g = 0;
      while (nx() !== 15 && g++ < 40);
      cnt++;
    }
    if (half) p++;
  }
  function list() {
    var out = [],
      r,
      g = 0;
    while (p < b.length && g++ < 20000) {
      r = rec();
      if (r === 0) break;
      if (r) out.push(r);
    }
    return out;
  }
  function rec() {
    var tag = b[p++],
      tp = tag,
      op = 0,
      o,
      n;
    if (ver === 3) {
      tp = tag & 15;
      op = tag >> 4;
    }
    switch (tp) {
      case 0:
        return 0;
      case 1:
        o = ver === 3 ? op : b[p++];
        if (o & 8) nudge();
        if (o & 4) p += 2;
        if (o & 2) ruler();
        return { t: 'line', k: o & 1 ? [] : list() };
      case 2:
        o = ver === 3 ? op : b[p++];
        var dy = o & 8 ? nudge() : 0;
        var tf = ((b[p++] << 24) >> 24) + 128,
          code = 0;
        if (ver === 3) code = u16();
        else {
          if (!(o & 0x20)) code = u16();
          if (o & 4) p++;
          else if (o & 0x10) p += 2;
        }
        var emb = (ver === 3 ? o & 2 : o & 1) ? list() : [];
        return { t: 'char', c: code, tf: tf, e: emb, dy: dy };
      case 3:
        o = ver === 3 ? op : b[p++];
        if (o & 8) nudge();
        var sel = b[p++],
          v = b[p++];
        if (ver === 5 && v & 0x80) v = (v & 0x7f) | (b[p++] << 8);
        p++;
        return { t: 'tmpl', s: sel, v: v, k: list() };
      case 4:
        o = ver === 3 ? op : b[p++];
        if (o & 8) nudge();
        p += 2;
        if (o & 2) ruler();
        return { t: 'pile', k: list() };
      case 5:
        o = ver === 3 ? op : b[p++];
        if (o & 8) nudge();
        p += 3;
        var rows = b[p++],
          cols = b[p++];
        p += (rows + 4) >> 2;
        p += (cols + 4) >> 2;
        return { t: 'matrix', r: rows, c: cols, k: list() };
      case 6:
        o = ver === 3 ? op : b[p++];
        if (o & 8) nudge();
        n = b[p++];
        if (ver === 3) p++;
        return { t: 'emb', m: n };
      case 7:
        ruler();
        return null;
      case 8:
        if (ver === 3) {
          p += 2;
          cstr();
        } else {
          mtu();
          p++;
        }
        return null;
      case 9:
        n = b[p++];
        if (n === 101) p += 2;
        else if (n === 100) p += 3;
        else p += 1;
        return null;
      case 10:
      case 11:
      case 12:
      case 13:
      case 14:
        return { t: 'size', z: tp };
      case 15:
        mtu();
        return null;
      case 16:
        o = b[p++];
        p += o & 1 ? 8 : 6;
        if (o & 4) cstr();
        return null;
      case 17:
        mtu();
        cstr();
        return null;
      case 18:
        p++;
        n = b[p++];
        nib(n);
        n = b[p++];
        nib(n);
        n = b[p++];
        for (var i = 0; i < n; i++) {
          if (b[p++]) p++;
        }
        return null;
      case 19:
        cstr();
        return null;
      default:
        if (tp >= 100) {
          n = mtu();
          p += n;
          return null;
        }
        throw new Error('mtef ' + tp);
    }
  }
  return { ver: ver, k: list() };
}
/* v3 的模板编号换成 v5 的 */
var MT3_SEL = {
  0: 0,
  1: 1,
  2: 2,
  3: 3,
  4: 4,
  5: 5,
  6: 6,
  7: 7,
  8: 9,
  9: 9,
  10: 9,
  11: 9,
  12: 9,
  13: 10,
  14: 11,
  15: 'scr',
  16: 12,
  17: 13,
  18: 14,
  19: 14,
  20: 14,
  21: 15,
  22: 15,
  23: 15,
  24: 15,
  25: 15,
  26: 15,
  27: 24,
  28: 24,
  29: 16,
  30: 16,
  31: 17,
  32: 17,
  33: 18,
  34: 18,
  35: 19,
  36: 19,
  37: 20,
  38: 20,
  39: 23,
  40: 26,
  41: 11,
  42: 21,
  43: 22,
  44: 'scr',
  45: 30,
  46: 31,
  47: 31,
  48: 37,
};
function mtChar(c) {
  if (!c || (c >= 0xef00 && c <= 0xef0f) || (c >= 0xeb00 && c <= 0xeb0f)) return '';
  if (c >= 0xe000 && c <= 0xf8ff)
    return { 0xeb1a: '⋯', 0xec0c: '∵', 0xec0d: '∴', 0xeb05: '∥', 0xec04: '⊥' }[c] || '';
  if (c === 0x2d) return '−';
  return String.fromCharCode(c);
}
function mtText(tree) {
  var ver = tree.ver;
  // 老公式编辑器（3.0）的上下标有时不用模板，而是「缩小字号 + 上移 / 下移」
  function seq(arr) {
    var s = '',
      small = false,
      mode = 0,
      buf = '';
    function flush() {
      if (buf) s += mode > 0 ? toSup(buf) : toSub(buf);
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
      var ch = mtChar(n.c);
      n.e.forEach(function (e) {
        if (e.t !== 'emb') return;
        var m = MT_EMB[e.m];
        if (e.m === 7) ch = '‵' + ch;
        else if (e.m === 19 || e.m === 20) ch = '⌒' + ch;
        else if (m) ch += m;
      });
      return ch;
    }
    if (n.t === 'pile')
      return n.k
        .filter(function (x) {
          return x.t === 'line';
        })
        .map(node)
        .filter(function (x) {
          return x.trim();
        })
        .join('，');
    if (n.t === 'matrix') {
      var cells = n.k
          .filter(function (x) {
            return x.t === 'line';
          })
          .map(node),
        rows = [];
      for (var r = 0; r < n.r; r++) rows.push(cells.slice(r * n.c, r * n.c + n.c).join('  '));
      return rows.join('；');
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
        .filter(function (x) {
          return x.t === 'line' || x.t === 'pile' || x.t === 'matrix';
        })
        .map(node),
      chars = n.k
        .filter(function (x) {
          return x.t === 'char';
        })
        .map(node);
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
      if (
        sel === 2 &&
        l &&
        !r &&
        n.k.some(function (x) {
          return (
            x.t === 'line' &&
            x.k.filter(function (y) {
              return y.t !== 'size';
            }).length === 1 &&
            x.k.some(function (y) {
              return y.t === 'pile' || y.t === 'matrix';
            })
          );
        })
      )
        r = '}';
      return l + L(0) + r;
    }
    switch (sel) {
      case 10:
        return mRoot(L(0), L(1));
      case 11:
        return v & 2 ? L(0) + '/' + L(1) : mFrac(L(0), L(1));
      case 12:
        return L(0)
          .split('')
          .map(function (c) {
            return c + '\u0332';
          })
          .join('');
      case 13:
        return L(0)
          .split('')
          .map(function (c) {
            return c + '\u0305';
          })
          .join('');
      case 14:
        return '→' + (L(0) ? '（' + L(0) + '）' : '');
      case 15:
      case 16:
      case 17:
      case 18:
      case 19:
      case 20:
      case 21:
      case 22:
        var op =
          chars[0] ||
          (lines.length > 3 ? lines[3] : '') ||
          { 15: '∫', 16: '∑', 17: '∏', 18: '∐', 19: '⋃', 20: '⋂' }[sel] ||
          '';
        return op + toSub(L(1)) + toSup(L(2)) + L(0);
      case 23:
        return L(0) + (L(1) ? '_(' + L(1) + ')' : '');
      case 24:
      case 25:
        return L(0);
      case 26:
        return L(0);
      case 27:
        return toSub(L(0)) + toSup(L(1));
      case 28:
        return toSub(L(0)) + toSup(L(1));
      case 29:
        return toSub(L(0)) + toSup(L(1));
      case 30:
        return '⟨' + L(0) + '|' + L(1) + '⟩';
      case 31:
        return L(0) + '\u20D7';
      case 32:
        return L(0) + '\u0303';
      case 33:
        return L(0) + '\u0302';
      case 34:
        return '⌒' + L(0);
      default:
        return lines.join('') + chars.join('');
    }
  }
  return seq(tree.k).replace(/\s+/g, ' ').trim();
}
/* 从 OLE 对象 / WMF / EMF 里找 MathType 的公式数据 */
function mtFromBytes(u8) {
  try {
    var eq = cfbStream(u8, 'Equation Native');
    if (eq && eq.length > 28) {
      var hl = eq[0] | (eq[1] << 8);
      return mtefDecode(eq.subarray(hl > 0 && hl < 64 ? hl : 28));
    }
    var s = '';
    for (var i = 0; i < u8.length; i++) s += String.fromCharCode(u8[i]);
    var k = s.indexOf('MathTypeUU');
    if (k >= 0) {
      var len = (u8[k + 10] << 8) | u8[k + 11];
      return mtefDecode(u8.subarray(k + 12, k + 12 + len));
    }
    k = s.indexOf('AppsMFCC');
    if (k >= 0) {
      var dl = u8[k + 14] | (u8[k + 15] << 8) | (u8[k + 16] << 16),
        q = k + 18;
      while (q < u8.length && u8[q]) q++;
      return mtefDecode(u8.subarray(q + 1, q + 1 + dl));
    }
  } catch (e) {}
  return null;
}
function mtefDecode(b) {
  try {
    var t = mtefParse(b);
    return t ? MX.fromMTEF(t) : null;
  } catch (e) {
    return null;
  }
}

/* ---------- Word 自带公式（OMML）→ 文字 ---------- */
function ommlText(el) {
  function kids(e, name) {
    var o = [];
    for (var c = e.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) o.push(c);
    return o;
  }
  function kid(e, name) {
    for (var c = e.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) return c;
    return null;
  }
  function val(e, path) {
    var x = e;
    for (var i = 0; i < path.length && x; i++) x = kid(x, path[i]);
    return x ? (x.getAttribute('m:val') !== null ? x.getAttribute('m:val') : x.getAttribute('val')) : null;
  }
  function T(e) {
    if (!e) return '';
    var n = e.localName;
    switch (n) {
      case 'r':
        var s = '';
        for (var c = e.firstElementChild; c; c = c.nextElementSibling)
          if (c.localName === 't') s += c.textContent;
        return s.replace(/-/g, '−');
      case 'f':
        return mFrac(T(kid(e, 'num')), T(kid(e, 'den')));
      case 'sSup':
        return T(kid(e, 'e')) + toSup(T(kid(e, 'sup')));
      case 'sSub':
        return T(kid(e, 'e')) + toSub(T(kid(e, 'sub')));
      case 'sSubSup':
        return T(kid(e, 'e')) + toSub(T(kid(e, 'sub'))) + toSup(T(kid(e, 'sup')));
      case 'sPre':
        return toSub(T(kid(e, 'sub'))) + toSup(T(kid(e, 'sup'))) + T(kid(e, 'e'));
      case 'rad':
        return mRoot(
          T(kid(e, 'e')),
          val(e, ['radPr', 'degHide']) === '1' || val(e, ['radPr', 'degHide']) === 'on'
            ? ''
            : T(kid(e, 'deg')),
        );
      case 'd':
        var b = val(e, ['dPr', 'begChr']),
          en = val(e, ['dPr', 'endChr']),
          sp = val(e, ['dPr', 'sepChr']);
        return (
          (b === null ? '(' : b) +
          kids(e, 'e')
            .map(T)
            .join(sp === null ? '|' : sp) +
          (en === null ? ')' : en)
        );
      case 'nary':
        var ch = val(e, ['naryPr', 'chr']);
        return (ch === null ? '∫' : ch) + toSub(T(kid(e, 'sub'))) + toSup(T(kid(e, 'sup'))) + T(kid(e, 'e'));
      case 'func':
        return T(kid(e, 'fName')) + T(kid(e, 'e'));
      case 'acc':
        var ac = val(e, ['accPr', 'chr']);
        ac = ac === null ? '\u0302' : ac;
        if (ac === '→' || ac === '\u20D7') return T(kid(e, 'e')) + '\u20D7';
        if (ac === '⌒' || ac === '\u0311' || ac === '⌢') return '⌒' + T(kid(e, 'e'));
        return T(kid(e, 'e')) + ac;
      case 'bar':
        return T(kid(e, 'e'))
          .split('')
          .map(function (c) {
            return c + (val(e, ['barPr', 'pos']) === 'top' ? '\u0305' : '\u0332');
          })
          .join('');
      case 'limLow':
        return T(kid(e, 'e')) + '_(' + T(kid(e, 'lim')) + ')';
      case 'limUpp':
        return T(kid(e, 'e')) + '^(' + T(kid(e, 'lim')) + ')';
      case 'eqArr':
        return kids(e, 'e').map(T).join('，');
      case 'm':
        return kids(e, 'mr')
          .map(function (r) {
            return kids(r, 'e').map(T).join('  ');
          })
          .join('；');
      case 'groupChr':
      case 'box':
      case 'borderBox':
      case 'phant':
        return T(kid(e, 'e'));
      case 'rPr':
      case 'ctrlPr':
      case 'fPr':
      case 'dPr':
      case 'naryPr':
      case 'radPr':
      case 'accPr':
      case 'barPr':
      case 'sSupPr':
      case 'sSubPr':
      case 'sSubSupPr':
      case 'funcPr':
      case 'oMathParaPr':
      case 'eqArrPr':
      case 'mPr':
      case 'limLowPr':
      case 'limUppPr':
      case 'groupChrPr':
      case 'boxPr':
      case 'borderBoxPr':
      case 'phantPr':
      case 'sPrePr':
        return '';
      default:
        var o = '';
        for (var c2 = e.firstElementChild; c2; c2 = c2.nextElementSibling) o += T(c2);
        return o;
    }
  }
  return T(el);
}

/* ---------- Word：段落、表格、自动编号、上下标、公式、图片 ---------- */
function chineseNum(n) {
  var d = '零一二三四五六七八九';
  if (n <= 10) return n === 10 ? '十' : d[n];
  if (n < 20) return '十' + d[n - 10];
  if (n < 100) return d[Math.floor(n / 10)] + '十' + (n % 10 ? d[n % 10] : '');
  return String(n);
}
function numFmt(n, f) {
  switch (f) {
    case 'upperLetter':
      return 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'[(n - 1) % 26];
    case 'lowerLetter':
      return 'abcdefghijklmnopqrstuvwxyz'[(n - 1) % 26];
    case 'upperRoman':
    case 'lowerRoman':
      var r = '',
        v = [1000, 900, 500, 400, 100, 90, 50, 40, 10, 9, 5, 4, 1],
        s = ['M', 'CM', 'D', 'CD', 'C', 'XC', 'L', 'XL', 'X', 'IX', 'V', 'IV', 'I'],
        x = n;
      for (var i = 0; i < v.length; i++)
        while (x >= v[i]) {
          r += s[i];
          x -= v[i];
        }
      return f === 'lowerRoman' ? r.toLowerCase() : r;
    case 'chineseCounting':
    case 'chineseCountingThousand':
    case 'ideographDigital':
    case 'japaneseCounting':
    case 'taiwaneseCounting':
    case 'taiwaneseCountingThousand':
    case 'chineseLegalSimplified':
      return chineseNum(n);
    case 'ideographTraditional':
      return '甲乙丙丁戊己庚辛壬癸'[(n - 1) % 10];
    case 'decimalEnclosedCircle':
    case 'decimalEnclosedCircleChinese':
      return n <= 20 ? String.fromCharCode(0x245f + n) : '(' + n + ')';
    case 'decimalEnclosedParen':
      return '(' + n + ')';
    case 'decimalZero':
      return (n < 10 ? '0' : '') + n;
    case 'bullet':
    case 'none':
      return '';
    default:
      return String(n);
  }
}
function xmlDoc(s) {
  return new DOMParser().parseFromString(s, 'application/xml');
}
function xKids(e, name) {
  var o = [];
  if (!e) return o;
  for (var c = e.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) o.push(c);
  return o;
}
function xKid(e, name) {
  if (!e) return null;
  for (var c = e.firstElementChild; c; c = c.nextElementSibling) if (c.localName === name) return c;
  return null;
}
function xAttr(e, name) {
  if (!e) return null;
  var v = e.getAttribute('w:' + name);
  if (v === null) v = e.getAttribute(name);
  return v;
}
function xFind(e, name) {
  if (!e) return null;
  var all = e.getElementsByTagName('*');
  for (var i = 0; i < all.length; i++) if (all[i].localName === name) return all[i];
  return null;
}
function relsOf(z, path) {
  var dir = path.replace(/[^\/]*$/, ''),
    rp = dir + '_rels/' + path.slice(dir.length) + '.rels',
    m = {};
  var t = z.text(rp);
  if (!t) return m;
  xKids(xmlDoc(t).documentElement, 'Relationship').forEach(function (r) {
    if (r.getAttribute('TargetMode') === 'External') return;
    var tg = r.getAttribute('Target') || '',
      full = tg.charAt(0) === '/' ? tg.slice(1) : dir + tg;
    while (/[^\/]+\/\.\.\//.test(full)) full = full.replace(/[^\/]+\/\.\.\//, '');
    m[r.getAttribute('Id')] = full;
  });
  return m;
}
function docxExtract(u8) {
  var z = unzip(u8);
  if (!z.has('word/document.xml')) throw new Error('nodoc');
  var doc = xmlDoc(z.text('word/document.xml')),
    body = xFind(doc, 'body'),
    rels = relsOf(z, 'word/document.xml');
  /* 自动编号 */
  var abs = {},
    nums = {},
    styleNum = {},
    cnt = {},
    seenNum = {};
  var nx = z.text('word/numbering.xml');
  if (nx) {
    var nd = xmlDoc(nx).documentElement;
    xKids(nd, 'abstractNum').forEach(function (a) {
      var lv = {};
      xKids(a, 'lvl').forEach(function (l) {
        lv[xAttr(l, 'ilvl')] = {
          st: +(xAttr(xKid(l, 'start'), 'val') || 1),
          f: xAttr(xKid(l, 'numFmt'), 'val') || 'decimal',
          t: xAttr(xKid(l, 'lvlText'), 'val') || '',
        };
      });
      abs[xAttr(a, 'abstractNumId')] = lv;
    });
    xKids(nd, 'num').forEach(function (n) {
      var ov = {};
      xKids(n, 'lvlOverride').forEach(function (o) {
        var so = xKid(o, 'startOverride');
        if (so) ov[xAttr(o, 'ilvl')] = +xAttr(so, 'val');
      });
      nums[xAttr(n, 'numId')] = { a: xAttr(xKid(n, 'abstractNumId'), 'val'), ov: ov };
    });
  }
  var sx = z.text('word/styles.xml');
  if (sx) {
    var based = {};
    xKids(xmlDoc(sx).documentElement, 'style').forEach(function (s) {
      var id = xAttr(s, 'styleId'),
        np = xKid(xKid(s, 'pPr'), 'numPr');
      based[id] = xAttr(xKid(s, 'basedOn'), 'val');
      if (np)
        styleNum[id] = { id: xAttr(xKid(np, 'numId'), 'val'), lv: xAttr(xKid(np, 'ilvl'), 'val') || '0' };
    });
    Object.keys(based).forEach(function (id) {
      var x = id,
        g = 0;
      while (!styleNum[id] && based[x] && g++ < 6) {
        x = based[x];
        if (styleNum[x]) styleNum[id] = styleNum[x];
      }
    });
  }
  function numPrefix(pPr) {
    var np = xKid(pPr, 'numPr'),
      id,
      lv;
    if (np) {
      id = xAttr(xKid(np, 'numId'), 'val');
      lv = xAttr(xKid(np, 'ilvl'), 'val') || '0';
    } else {
      var ps = xAttr(xKid(pPr, 'pStyle'), 'val');
      if (ps && styleNum[ps]) {
        id = styleNum[ps].id;
        lv = styleNum[ps].lv;
      }
    }
    if (!id || id === '0' || !nums[id]) return '';
    var nm = nums[id],
      lvls = abs[nm.a];
    if (!lvls || !lvls[lv]) return '';
    var key = nm.a,
      c = cnt[key] || (cnt[key] = {}),
      L = +lv;
    if (!seenNum[id]) {
      seenNum[id] = 1;
      Object.keys(nm.ov).forEach(function (k) {
        c[k] = nm.ov[k] - 1;
      });
    }
    c[L] = (c[L] === undefined ? lvls[lv].st - 1 : c[L]) + 1;
    for (var d = L + 1; d < 9; d++) delete c[d];
    var t = lvls[lv].t.replace(/%(\d)/g, function (a, k) {
      var j = +k - 1,
        lj = lvls[j] || lvls[lv];
      return numFmt(c[j] === undefined ? lj.st : c[j], lj.f);
    });
    return t ? t + ' ' : '';
  }
  /* 图片 / 公式对象 */
  var imgs = [],
    warn = { mathImg: 0, wmf: 0, eq: 0, eqFail: 0 };
  function addImg(rid, wEmu, hEmu) {
    var path = rels[rid];
    if (!path) return '';
    var ext = (path.match(/\.(\w+)$/) || [])[1] || '';
    ext = ext.toLowerCase();
    var small = hEmu > 0 && hEmu < 400000 && wEmu < 2600000; // 不到 1.1 厘米高：多半是公式图片
    if (/^(wmf|emf)$/.test(ext)) {
      var raw = z.get(path),
        t = raw ? mtFromBytes(raw) : null;
      if (t) {
        warn.eq++;
        return t;
      }
      warn.wmf++;
      return small ? '〔公式〕' : '〔图〕';
    }
    if (small) {
      warn.mathImg++;
      return '〔公式〕';
    }
    var k = imgs.length;
    imgs.push({ path: path, ext: ext, w: wEmu, h: hEmu });
    return '〔图' + (k + 1) + '〕';
  }
  function emuOf(e) {
    var ex = xFind(e, 'extent');
    return ex ? [+ex.getAttribute('cx') || 0, +ex.getAttribute('cy') || 0] : [0, 0];
  }
  function vmlSize(e) {
    var sh = xFind(e, 'shape'),
      st = sh ? sh.getAttribute('style') || '' : '',
      w = st.match(/width:\s*([\d.]+)(pt|in|cm|mm|px)?/),
      h = st.match(/height:\s*([\d.]+)(pt|in|cm|mm|px)?/);
    var cv = function (m) {
      if (!m) return 0;
      var v = +m[1],
        u = m[2] || 'pt';
      return Math.round(v * { pt: 12700, in: 914400, cm: 360000, mm: 36000, px: 9525 }[u]);
    };
    return [cv(w), cv(h)];
  }
  function objText(o) {
    var ole = xFind(o, 'OLEObject');
    if (ole) {
      var rid = ole.getAttribute('r:id'),
        path = rels[rid],
        raw = path ? z.get(path) : null,
        t = raw ? mtFromBytes(raw) : null;
      if (t) {
        warn.eq++;
        return t;
      }
      var im = xFind(o, 'imagedata');
      if (im) {
        var p2 = rels[im.getAttribute('r:id')],
          r2 = p2 ? z.get(p2) : null,
          t2 = r2 ? mtFromBytes(r2) : null;
        if (t2) {
          warn.eq++;
          return t2;
        }
      }
      if (/Equation|DSMT|AxMath|KSEE/i.test(ole.getAttribute('ProgID') || '')) {
        warn.eqFail++;
        return '〔公式〕';
      }
    }
    var id = xFind(o, 'imagedata');
    if (id) {
      var sz = vmlSize(o);
      return addImg(id.getAttribute('r:id'), sz[0], sz[1]);
    }
    return '';
  }
  function runKids(par) {
    var s = '';
    for (var c = par.firstElementChild; c; c = c.nextElementSibling) {
      var n = c.localName;
      if (n === 't') s += c.textContent;
      else if (n === 'tab' || n === 'ptab') s += '  ';
      else if (n === 'br' || n === 'cr') s += '\n';
      else if (n === 'noBreakHyphen') s += '-';
      else if (n === 'sym') {
        var ch = parseInt(xAttr(c, 'char') || '', 16);
        if (ch) s += ch >= 0xf000 ? SYM_F[ch] || '' : String.fromCharCode(ch);
      } else if (n === 'drawing') {
        var e = emuOf(c),
          bl = xFind(c, 'blip');
        if (bl) s += addImg(bl.getAttribute('r:embed') || bl.getAttribute('r:link'), e[0], e[1]);
        else {
          var tb = xFind(c, 'txbxContent');
          if (tb) s += ' ' + blockText(tb).join(' ') + ' ';
        }
      } else if (n === 'pict') {
        var tb2 = xFind(c, 'txbxContent');
        if (tb2) s += ' ' + blockText(tb2).join(' ') + ' ';
        else {
          var im = xFind(c, 'imagedata');
          if (im) {
            var sz = vmlSize(c);
            s += addImg(im.getAttribute('r:id'), sz[0], sz[1]);
          }
        }
      } else if (n === 'object') s += objText(c);
      else if (n === 'AlternateContent') {
        var alt = xKid(c, 'Choice') || xKid(c, 'Fallback');
        if (alt) s += runKids(alt);
      }
    }
    return s;
  }
  function runText(r) {
    var rPr = xKid(r, 'rPr'),
      va = xAttr(xKid(rPr, 'vertAlign'), 'val');
    if (rPr && xKid(rPr, 'vanish')) return '';
    var s = runKids(r);
    if (va === 'superscript') return toSup(s);
    if (va === 'subscript') return toSub(s);
    return s;
  }
  function inline(e) {
    var s = '';
    for (var c = e.firstElementChild; c; c = c.nextElementSibling) {
      var n = c.localName;
      if (n === 'r') s += runText(c);
      else if (n === 'oMath') {
        s += MX.fromOMML(c);
        warn.eq++;
      } else if (n === 'oMathPara') {
        s += xKids(c, 'oMath')
          .map(function (m) {
            warn.eq++;
            return MX.fromOMML(m);
          })
          .join('  ');
      } else if (
        n === 'hyperlink' ||
        n === 'ins' ||
        n === 'smartTag' ||
        n === 'fldSimple' ||
        n === 'customXml' ||
        n === 'moveTo' ||
        n === 'bdo' ||
        n === 'dir'
      )
        s += inline(c);
      else if (n === 'sdt') s += inline(xKid(c, 'sdtContent') || c);
      else if (n === 'AlternateContent') {
        var ch = xKid(c, 'Choice') || xKid(c, 'Fallback');
        if (ch) s += inline(ch);
      }
    }
    return s;
  }
  function paraText(p) {
    return numPrefix(xKid(p, 'pPr')) + inline(p);
  }
  var banks = [];
  function cellText(tc) {
    return blockText(tc).join(' ').replace(/\s+/g, ' ').trim();
  }
  function tableLines(tbl) {
    var rows = xKids(tbl, 'tr')
      .map(function (tr) {
        var cells = [];
        xKids(tr, 'tc').forEach(function (tc) {
          var span = +(xAttr(xKid(xKid(tc, 'tcPr'), 'gridSpan'), 'val') || 1);
          cells.push(cellText(tc));
          for (var k = 1; k < span; k++) cells.push('');
        });
        xKids(tr, 'sdt').forEach(function (sd) {
          xKids(xKid(sd, 'sdtContent'), 'tc').forEach(function (tc) {
            cells.push(cellText(tc));
          });
        });
        return cells;
      })
      .filter(function (r) {
        return r.some(function (c) {
          return c;
        });
      });
    if (!rows.length) return [];
    // 整张表就是题库：表头里有「题干 / 题目」
    if (
      rows[0].some(function (c) {
        return /^(题干|题目|试题)$/.test(c.replace(/\s/g, ''));
      })
    ) {
      banks.push(rows);
      return [];
    }
    // 「题号 | 1 | 2 | 3 / 答案 | B | C | A」这种答案表
    var out = [];
    for (var i = 0; i < rows.length; i++) {
      var r0 = rows[i],
        r1 = rows[i + 1];
      if (
        r1 &&
        /^题号$/.test((r0[0] || '').replace(/\s/g, '')) &&
        /^(答案|选项|正确答案)$/.test((r1[0] || '').replace(/\s/g, ''))
      ) {
        out.push(
          '题号\t' +
            r0
              .slice(1)
              .map(function (no) {
                return no.replace(/\s/g, '') || '0';
              })
              .join('\t'),
        );
        out.push(
          '答案\t' +
            r0
              .slice(1)
              .map(function (no, k) {
                return r1[k + 1] || '';
              })
              .join('\t'),
        );
        i++;
        continue;
      }
      out.push(r0.filter(Boolean).join('  '));
    }
    return out;
  }
  function blockText(root) {
    var out = [];
    for (var c = root.firstElementChild; c; c = c.nextElementSibling) {
      var n = c.localName;
      if (n === 'p') out.push(paraText(c));
      else if (n === 'tbl') out = out.concat(tableLines(c));
      else if (n === 'sdt') out = out.concat(blockText(xKid(c, 'sdtContent') || c));
      else if (n === 'customXml' || n === 'ins') out = out.concat(blockText(c));
      else if (n === 'AlternateContent') {
        var ch = xKid(c, 'Choice') || xKid(c, 'Fallback');
        if (ch) out = out.concat(blockText(ch));
      }
    }
    return out;
  }
  var lines = blockText(body)
    .join('\n')
    .split('\n')
    .map(function (l) {
      return l.replace(/[  ]+$/, '');
    });
  return { text: lines.join('\n').replace(/\n{3,}/g, '\n\n'), imgs: imgs, warn: warn, banks: banks, zip: z };
}

/* ---------- Excel：第一个有题目表头的工作表（没有就第一个表） ---------- */
function xlsxRows(u8) {
  var z = unzip(u8),
    ss = [];
  var sst = z.text('xl/sharedStrings.xml');
  if (sst)
    xKids(xmlDoc(sst).documentElement, 'si').forEach(function (si) {
      var s = '';
      for (var c = si.firstElementChild; c; c = c.nextElementSibling) {
        if (c.localName === 't') s += c.textContent;
        else if (c.localName === 'r') {
          var t = xKid(c, 't'),
            va = xAttr(xKid(xKid(c, 'rPr'), 'vertAlign'), 'val'),
            tx = t ? t.textContent : '';
          s += va === 'superscript' ? toSup(tx) : va === 'subscript' ? toSub(tx) : tx;
        }
      }
      ss.push(s);
    });
  var wb = z.text('xl/workbook.xml'),
    rels = relsOf(z, 'xl/workbook.xml'),
    sheets = [];
  if (wb)
    xKids(xKid(xmlDoc(wb).documentElement, 'sheets'), 'sheet').forEach(function (s) {
      var p = rels[s.getAttribute('r:id')];
      if (p) sheets.push({ name: s.getAttribute('name'), path: p });
    });
  if (!sheets.length)
    Object.keys(z.files).forEach(function (f) {
      if (/^xl\/worksheets\/sheet\d+\.xml$/.test(f)) sheets.push({ name: f, path: f });
    });
  function colIdx(ref) {
    var m = String(ref || '').match(/^([A-Z]+)/),
      n = 0;
    if (!m) return -1;
    for (var i = 0; i < m[1].length; i++) n = n * 26 + m[1].charCodeAt(i) - 64;
    return n - 1;
  }
  function read(path) {
    var t = z.text(path);
    if (!t) return [];
    var rows = [];
    xKids(xKid(xmlDoc(t).documentElement, 'sheetData'), 'row').forEach(function (r) {
      var ri = +(r.getAttribute('r') || rows.length + 1) - 1,
        row = [];
      xKids(r, 'c').forEach(function (c, k) {
        var ci = colIdx(c.getAttribute('r'));
        if (ci < 0) ci = k;
        var tp = c.getAttribute('t'),
          v = xKid(c, 'v'),
          val = '';
        if (tp === 's') val = ss[+(v ? v.textContent : -1)] || '';
        else if (tp === 'inlineStr') {
          var is = xKid(c, 'is');
          val = is ? is.textContent : '';
        } else if (tp === 'b') val = v && v.textContent === '1' ? '对' : '错';
        else val = v ? v.textContent : '';
        if (/^-?\d+\.\d{6,}$/.test(val)) val = String(round1(+val * 100) / 100);
        row[ci] = val;
      });
      for (var i = 0; i < row.length; i++) if (row[i] === undefined) row[i] = '';
      rows[ri] = row;
    });
    return rows.filter(function (r) {
      return (
        r &&
        r.some(function (c) {
          return String(c).trim();
        })
      );
    });
  }
  var best = null;
  sheets.forEach(function (s) {
    if (best && best.hd) return;
    var rows = read(s.path);
    if (!rows.length) return;
    var hd = rows.slice(0, 3).some(function (r) {
      return r.some(function (c) {
        return /^(题干|题目|试题|题号)$/.test(String(c).replace(/\s/g, ''));
      });
    });
    if (!best || hd) best = { rows: rows, hd: hd, name: s.name };
  });
  return best ? best.rows : [];
}

/* ---------- 统一入口：读一个文件，返回 { kind, text, rows, imgs, pages, warn } ---------- */
async function readU8(file) {
  return new Uint8Array(await file.arrayBuffer());
}
function fileKind(f) {
  var n = (f.name || '').toLowerCase(),
    t = f.type || '';
  if (/\.docx$/.test(n)) return 'docx';
  if (/\.(doc|wps)$/.test(n)) return 'doc';
  if (/\.(xlsx|xlsm)$/.test(n)) return 'xlsx';
  if (/\.(xls|et)$/.test(n)) return 'xls';
  if (/\.pdf$/.test(n) || t === 'application/pdf') return 'pdf';
  if (/^image\//.test(t) || /\.(jpe?g|png|gif|bmp|webp|heic|heif)$/.test(n)) return 'img';
  if (/\.(txt|md|csv|tsv)$/.test(n) || /^text\//.test(t)) return 'txt';
  if (/\.(pptx?|zip|rar|7z)$/.test(n)) return 'other';
  return 'unknown';
}
var FILE_MSG = {
  doc: '这是老版本的 Word 文件（.doc）。请用 Word 或 WPS 打开，「另存为」选 .docx 格式再上传；或者全选复制，粘贴到下面的文本框里。',
  xls: '这是老版本的 Excel 文件（.xls）。请用 Excel 或 WPS 打开，「另存为」选 .xlsx 格式再上传；或者把表格复制粘贴到下面。',
  other: '这种文件读不了。支持 Word（.docx）、Excel（.xlsx）、PDF、图片和文本文件。',
  enc: '这个文件打不开：可能加了密码，或者其实是老版本的 .doc 文件。请用 Word / WPS 打开，去掉密码或「另存为」.docx 再上传。',
};
function blobToDataURL(blob) {
  return new Promise(function (res, rej) {
    var r = new FileReader();
    r.onload = function () {
      res(r.result);
    };
    r.onerror = rej;
    r.readAsDataURL(blob);
  });
}
/* 文本文件：自动判断 UTF-8 还是 GBK（老的记事本文件） */
function decodeText(u8) {
  if (u8[0] === 0xef && u8[1] === 0xbb && u8[2] === 0xbf) return u8str(u8.subarray(3));
  if (u8[0] === 0xff && u8[1] === 0xfe) return u8str(u8.subarray(2), 'utf-16le');
  var t = u8str(u8);
  if (t.indexOf('\uFFFD') >= 0) {
    try {
      var g = new TextDecoder('gbk').decode(u8);
      if (g.indexOf('\uFFFD') < 0 || g.split('\uFFFD').length < t.split('\uFFFD').length) return g;
    } catch (e) {}
  }
  return t;
}
/* docx 里挂在题上的图片：压缩成 JPEG 的 dataURL */
function docxImgData(z, im) {
  var raw = z.get(im.path);
  if (!raw) return Promise.resolve('');
  var mime = {
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    bmp: 'image/bmp',
    webp: 'image/webp',
    tif: 'image/tiff',
    tiff: 'image/tiff',
  }[im.ext];
  if (!mime || mime === 'image/tiff') return Promise.resolve('');
  return shrinkImage(new Blob([raw], { type: mime }), 900, 0.85).catch(function () {
    return '';
  });
}

export {
  mFrac,
  mRoot,
  toSup,
  toSub,
  inflateZ,
  blobToDataURL,
  fileKind,
  FILE_MSG,
  readU8,
  decodeText,
  xlsxRows,
  docxExtract,
  docxImgData,
  ommlText,
  mtChar,
  MT3_SEL,
  mtText,
};
