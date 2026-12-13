import { inflateZ, toSup, toSub, blobToDataURL } from './office.js';
/* ============================================================
   读 PDF：有文字层的直接取文字（按位置排成行，认得上下标）；
   扫描版取出每页的图片（JPEG / 黑白传真压缩 / 普通位图），交给 AI 识别
   全部在浏览器里完成
   ============================================================ */
var PDF = (function () {
  function isWS(c) {
    return c === 32 || c === 10 || c === 13 || c === 9 || c === 12 || c === 0;
  }
  function isDel(c) {
    return (
      c === 40 ||
      c === 41 ||
      c === 60 ||
      c === 62 ||
      c === 91 ||
      c === 93 ||
      c === 123 ||
      c === 125 ||
      c === 47 ||
      c === 37
    );
  }
  function Lex(b, i) {
    this.b = b;
    this.i = i || 0;
  }
  Lex.prototype.ws = function () {
    var b = this.b;
    for (;;) {
      while (this.i < b.length && isWS(b[this.i])) this.i++;
      if (b[this.i] === 37) {
        while (this.i < b.length && b[this.i] !== 10 && b[this.i] !== 13) this.i++;
      } else break;
    }
  };
  Lex.prototype.word = function () {
    var b = this.b,
      s = this.i;
    while (this.i < b.length && !isWS(b[this.i]) && !isDel(b[this.i])) this.i++;
    var o = '';
    for (var k = s; k < this.i; k++) o += String.fromCharCode(b[k]);
    return o;
  };
  Lex.prototype.val = function (deep) {
    this.ws();
    var b = this.b,
      c = b[this.i];
    if (this.i >= b.length) return undefined;
    if (c === 47) {
      this.i++;
      var nm = this.word().replace(/#([0-9a-fA-F]{2})/g, function (a, h) {
        return String.fromCharCode(parseInt(h, 16));
      });
      return { n: nm };
    }
    if (c === 40) return this.lit();
    if (c === 60) {
      if (b[this.i + 1] === 60) {
        this.i += 2;
        var d = {};
        for (var g = 0; g < 100000; g++) {
          this.ws();
          if (b[this.i] === 62 && b[this.i + 1] === 62) {
            this.i += 2;
            break;
          }
          if (this.i >= b.length) break;
          var k = this.val();
          if (!k || k.n === undefined) {
            this.i++;
            continue;
          }
          d[k.n] = this.val();
        }
        return d;
      }
      this.i++;
      var hx = [];
      var h = '';
      while (this.i < b.length && b[this.i] !== 62) {
        var ch = b[this.i++];
        if (!isWS(ch)) h += String.fromCharCode(ch);
      }
      this.i++;
      if (h.length % 2) h += '0';
      for (var q = 0; q < h.length; q += 2) hx.push(parseInt(h.substr(q, 2), 16) || 0);
      return { s: hx };
    }
    if (c === 91) {
      this.i++;
      var a = [];
      for (var g2 = 0; g2 < 1000000; g2++) {
        this.ws();
        if (b[this.i] === 93) {
          this.i++;
          break;
        }
        if (this.i >= b.length) break;
        var v = this.val();
        if (v === undefined) break;
        a.push(v);
      }
      return a;
    }
    if (c === 41 || c === 62 || c === 93 || c === 123 || c === 125) {
      this.i++;
      return { op: String.fromCharCode(c) };
    }
    var w = this.word();
    if (!w) {
      this.i++;
      return { op: '' };
    }
    if (/^[+\-]?(\d+\.?\d*|\.\d+)$/.test(w)) {
      var num = parseFloat(w);
      if (/^\d+$/.test(w) && !deep) {
        // 可能是间接引用「12 0 R」
        var save = this.i;
        this.ws();
        var w2 = this.word();
        if (/^\d+$/.test(w2)) {
          this.ws();
          if (b[this.i] === 82 && (this.i + 1 >= b.length || isWS(b[this.i + 1]) || isDel(b[this.i + 1]))) {
            this.i++;
            return { r: num, g: +w2 };
          }
        }
        this.i = save;
      }
      return num;
    }
    if (w === 'true') return true;
    if (w === 'false') return false;
    if (w === 'null') return null;
    return { op: w };
  };
  Lex.prototype.lit = function () {
    var b = this.b,
      out = [],
      depth = 1;
    this.i++;
    while (this.i < b.length) {
      var c = b[this.i++];
      if (c === 92) {
        var n = b[this.i++];
        if (n === 110) out.push(10);
        else if (n === 114) out.push(13);
        else if (n === 116) out.push(9);
        else if (n === 98) out.push(8);
        else if (n === 102) out.push(12);
        else if (n >= 48 && n <= 55) {
          var o = n - 48;
          for (var k = 0; k < 2 && b[this.i] >= 48 && b[this.i] <= 55; k++) o = o * 8 + b[this.i++] - 48;
          out.push(o & 255);
        } else if (n === 13) {
          if (b[this.i] === 10) this.i++;
        } else if (n === 10) {
        } else out.push(n);
      } else if (c === 40) {
        depth++;
        out.push(c);
      } else if (c === 41) {
        if (--depth === 0) break;
        out.push(c);
      } else out.push(c);
    }
    return { s: out };
  };

  /* ---------- 解码各种压缩 ---------- */
  function predict(data, p) {
    var pr = (p && p.Predictor) || 1;
    if (pr < 2) return data;
    var colors = p.Colors || 1,
      bpc = p.BitsPerComponent || 8,
      cols = p.Columns || 1,
      bpp = Math.max(1, Math.ceil((colors * bpc) / 8)),
      rl = Math.ceil((colors * bpc * cols) / 8);
    if (pr === 2) {
      if (bpc !== 8) return data;
      var o2 = new Uint8Array(data);
      for (var r = 0; r < o2.length; r += rl)
        for (var x = bpp; x < rl; x++) o2[r + x] = (o2[r + x] + o2[r + x - bpp]) & 255;
      return o2;
    }
    var rows = Math.floor(data.length / (rl + 1)),
      out = new Uint8Array(rows * rl),
      prev = new Uint8Array(rl);
    for (var y = 0; y < rows; y++) {
      var t = data[y * (rl + 1)],
        src = y * (rl + 1) + 1,
        cur = out.subarray(y * rl, y * rl + rl);
      for (var i = 0; i < rl; i++) {
        var a = i >= bpp ? cur[i - bpp] : 0,
          up = prev[i],
          c = i >= bpp ? prev[i - bpp] : 0,
          v = data[src + i];
        if (t === 1) v += a;
        else if (t === 2) v += up;
        else if (t === 3) v += (a + up) >> 1;
        else if (t === 4) {
          var pp = a + up - c,
            pa = Math.abs(pp - a),
            pb = Math.abs(pp - up),
            pc = Math.abs(pp - c);
          v += pa <= pb && pa <= pc ? a : pb <= pc ? up : c;
        }
        cur[i] = v & 255;
      }
      prev = cur;
    }
    return out;
  }
  function a85(d) {
    var out = [],
      g = [],
      i = 0;
    if (d[0] === 60 && d[1] === 126) i = 2;
    for (; i < d.length; i++) {
      var c = d[i];
      if (c === 126) break;
      if (isWS(c)) continue;
      if (c === 122 && !g.length) {
        out.push(0, 0, 0, 0);
        continue;
      }
      g.push(c - 33);
      if (g.length === 5) {
        var v = (((g[0] * 85 + g[1]) * 85 + g[2]) * 85 + g[3]) * 85 + g[4];
        out.push((v >>> 24) & 255, (v >>> 16) & 255, (v >>> 8) & 255, v & 255);
        g = [];
      }
    }
    if (g.length > 1) {
      var n = g.length;
      while (g.length < 5) g.push(84);
      var v2 = (((g[0] * 85 + g[1]) * 85 + g[2]) * 85 + g[3]) * 85 + g[4];
      for (var k = 0; k < n - 1; k++) out.push((v2 >>> (24 - 8 * k)) & 255);
    }
    return new Uint8Array(out);
  }
  function ahx(d) {
    var out = [],
      h = -1;
    for (var i = 0; i < d.length; i++) {
      var c = d[i],
        v =
          c >= 48 && c <= 57
            ? c - 48
            : c >= 65 && c <= 70
              ? c - 55
              : c >= 97 && c <= 102
                ? c - 87
                : c === 62
                  ? -2
                  : -1;
      if (v === -2) break;
      if (v < 0) continue;
      if (h < 0) h = v;
      else {
        out.push(h * 16 + v);
        h = -1;
      }
    }
    if (h >= 0) out.push(h * 16);
    return new Uint8Array(out);
  }
  function lzw(d, early) {
    var out = [],
      dict = [],
      bits = 9,
      buf = 0,
      nb = 0,
      prev = null,
      i = 0;
    function reset() {
      dict = [];
      for (var k = 0; k < 256; k++) dict.push([k]);
      dict.push(null, null);
      bits = 9;
    }
    reset();
    while (i < d.length || nb >= bits) {
      while (nb < bits && i < d.length) {
        buf = (buf << 8) | d[i++];
        nb += 8;
      }
      if (nb < bits) break;
      var code = (buf >> (nb - bits)) & ((1 << bits) - 1);
      nb -= bits;
      if (code === 256) {
        reset();
        prev = null;
        continue;
      }
      if (code === 257) break;
      var e = code < dict.length && dict[code] ? dict[code] : prev ? prev.concat(prev[0]) : null;
      if (!e) break;
      for (var k = 0; k < e.length; k++) out.push(e[k]);
      if (prev) dict.push(prev.concat(e[0]));
      prev = e;
      var lim = dict.length + (early === 0 ? 0 : 1);
      if (lim >= 512 && bits < 10) bits = 10;
      else if (lim >= 1024 && bits < 11) bits = 11;
      else if (lim >= 2048 && bits < 12) bits = 12;
    }
    return new Uint8Array(out);
  }
  function rle(d) {
    var out = [],
      i = 0;
    while (i < d.length) {
      var n = d[i++];
      if (n === 128) break;
      if (n < 128) {
        for (var k = 0; k <= n; k++) out.push(d[i++]);
      } else {
        var v = d[i++];
        for (var k2 = 0; k2 < 257 - n; k2++) out.push(v);
      }
    }
    return new Uint8Array(out);
  }

  /* ---------- 黑白扫描常用的 CCITT 传真压缩（Group 3 / 4） ---------- */
  var CC = (function () {
    var W =
      '00110101 000111 0111 1000 1011 1100 1110 1111 10011 10100 00111 01000 001000 000011 110100 110101 101010 101011 0100111 0001100 0001000 0010111 0000011 0000100 0101000 0101011 0010011 0100100 0011000 00000010 00000011 00011010 00011011 00010010 00010011 00010100 00010101 00010110 00010111 00101000 00101001 00101010 00101011 00101100 00101101 00000100 00000101 00001010 00001011 01010010 01010011 01010100 01010101 00100100 00100101 01011000 01011001 01011010 01011011 01001010 01001011 00110010 00110011 00110100';
    var WM =
      '11011 10010 010111 0110111 00110110 00110111 01100100 01100101 01101000 01100111 011001100 011001101 011010010 011010011 011010100 011010101 011010110 011010111 011011000 011011001 011011010 011011011 010011000 010011001 010011010 011000 010011011';
    var B =
      '0000110111 010 11 10 011 0011 0010 00011 000101 000100 0000100 0000101 0000111 00000100 00000111 000011000 0000010111 0000011000 0000001000 00001100111 00001101000 00001101100 00000110111 00000101000 00000010111 00000011000 000011001010 000011001011 000011001100 000011001101 000001101000 000001101001 000001101010 000001101011 000011010010 000011010011 000011010100 000011010101 000011010110 000011010111 000001101100 000001101101 000011011010 000011011011 000001010100 000001010101 000001010110 000001010111 000001100100 000001100101 000001010010 000001010011 000000100100 000000110111 000000111000 000000100111 000000101000 000001011000 000001011001 000000101011 000000101100 000001011010 000001100110 000001100111';
    var BM =
      '0000001111 000011001000 000011001001 000001011011 000000110011 000000110100 000000110101 0000001101100 0000001101101 0000001001010 0000001001011 0000001001100 0000001001101 0000001110010 0000001110011 0000001110100 0000001110101 0000001110110 0000001110111 0000001010010 0000001010011 0000001010100 0000001010101 0000001011010 0000001011011 0000001100100 0000001100101';
    var XM =
      '00000001000 00000001100 00000001101 000000010010 000000010011 000000010100 000000010101 000000010110 000000010111 000000011100 000000011101 000000011110 000000011111';
    function tbl(term, mk) {
      var m = {};
      term.split(' ').forEach(function (c, i) {
        m[c.length + ':' + parseInt(c, 2)] = i;
      });
      mk.split(' ').forEach(function (c, i) {
        m[c.length + ':' + parseInt(c, 2)] = (i + 1) * 64;
      });
      XM.split(' ').forEach(function (c, i) {
        m[c.length + ':' + parseInt(c, 2)] = 1792 + i * 64;
      });
      return m;
    }
    return { w: tbl(W, WM), b: tbl(B, BM) };
  })();
  function ccitt(d, p) {
    p = p || {};
    var K = p.K || 0,
      cols = p.Columns || 1728,
      rowsN = p.Rows || 0,
      align = !!p.EncodedByteAlign,
      blackIs1 = !!p.BlackIs1;
    var bi = 0,
      total = d.length * 8;
    function bit() {
      if (bi >= total) return -1;
      var v = (d[bi >> 3] >> (7 - (bi & 7))) & 1;
      bi++;
      return v;
    }
    function peek(n) {
      var v = 0;
      for (var k = 0; k < n; k++) {
        var x = bi + k < total ? (d[(bi + k) >> 3] >> (7 - ((bi + k) & 7))) & 1 : 0;
        v = (v << 1) | x;
      }
      return v;
    }
    function run(white) {
      var t = white ? CC.w : CC.b,
        sum = 0;
      for (var g = 0; g < 40; g++) {
        var code = 0,
          len = 0,
          v;
        do {
          var x = bit();
          if (x < 0) return -1;
          code = (code << 1) | x;
          len++;
          v = t[len + ':' + code];
        } while (v === undefined && len < 14);
        if (v === undefined) return -1;
        sum += v;
        if (v < 64) return sum;
      }
      return sum;
    }
    function skipEOL() {
      var n = 0;
      while (peek(12) === 1) {
        bi += 12;
        n++;
      }
      if (!n) {
        var z = 0;
        while (z < 30 && peek(1) === 0 && bi < total) {
          z++;
          bi++;
        }
        if (z >= 11 && peek(1) === 1) {
          bi++;
          return true;
        }
        bi -= z;
        return false;
      }
      return true;
    }
    var ref = [cols, cols],
      rows = [],
      guard = 0;
    while (bi < total && (!rowsN || rows.length < rowsN) && guard++ < 20000) {
      if (align && bi & 7) bi += 8 - (bi & 7);
      if (K >= 0) skipEOL();
      var two = K < 0;
      if (K > 0) two = bit() === 0;
      var cur = [],
        a0 = -1,
        white = true,
        ok = true;
      if (!two) {
        a0 = 0;
        while (a0 < cols) {
          var r = run(white);
          if (r < 0) {
            ok = false;
            break;
          }
          a0 += r;
          cur.push(Math.min(a0, cols));
          white = !white;
        }
      } else {
        var ri = 0;
        while (a0 < cols) {
          // b1：参考行上 a0 右边第一个和当前颜色相反的变化点
          while (ri > 0 && ref[ri - 1] > a0) ri--;
          while (ref[ri] <= a0 && ri < ref.length - 1) ri++;
          if ((ri & 1) !== (white ? 0 : 1)) ri++;
          if (ri > ref.length - 1) ri = ref.length - 1;
          var b1 = ref[ri],
            b2 = ref[Math.min(ri + 1, ref.length - 1)];
          var m;
          if (bit() === 1) m = 'V0';
          else if (bit() === 1) m = bit() === 1 ? 'VR1' : 'VL1';
          else if (bit() === 1) m = 'H';
          else if (bit() === 1) m = 'P';
          else if (bit() === 1) m = bit() === 1 ? 'VR2' : 'VL2';
          else if (bit() === 1) m = bit() === 1 ? 'VR3' : 'VL3';
          else {
            ok = false;
            break;
          }
          if (m === 'P') {
            a0 = b2;
            continue;
          }
          if (m === 'H') {
            var r1 = run(white),
              r2 = run(!white);
            if (r1 < 0 || r2 < 0) {
              ok = false;
              break;
            }
            var s0 = a0 < 0 ? 0 : a0,
              a1 = s0 + r1,
              a2 = a1 + r2;
            cur.push(Math.min(a1, cols), Math.min(a2, cols));
            a0 = a2;
            continue;
          }
          var dlt = { V0: 0, VR1: 1, VR2: 2, VR3: 3, VL1: -1, VL2: -2, VL3: -3 }[m],
            av = b1 + dlt;
          if (av < 0) av = 0;
          if (av > cols) av = cols;
          cur.push(av);
          a0 = av;
          white = !white;
        }
      }
      if (!ok && !cur.length) break;
      rows.push(cur);
      ref = cur.slice();
      ref.push(cols, cols);
      for (var q = 1; q < ref.length; q++) if (ref[q] < ref[q - 1]) ref[q] = ref[q - 1];
      if (!ok) break;
    }
    return { w: cols, h: rows.length, rows: rows, blackIs1: blackIs1 };
  }

  /* ---------- 文档 ---------- */
  function Doc(u8) {
    this.b = u8;
    this.off = {};
    this.cache = {};
    this.inStm = {};
    var s = '',
      CH = 65536;
    for (var i = 0; i < u8.length; i += CH)
      s += String.fromCharCode.apply(null, u8.subarray(i, Math.min(u8.length, i + CH)));
    this.s = s;
    var re = /(\d+)\s+(\d+)\s+obj\b/g,
      m;
    while ((m = re.exec(s))) this.off[m[1]] = m.index + m[0].length;
    this.enc = /\/Encrypt\s+(\d+\s+\d+\s+R|<<)/.test(s.slice(Math.max(0, s.length - 400000)));
    var self = this;
    Object.keys(this.off).forEach(function (k) {
      // 对象流（PDF 1.5 以后常见）
      var p = self.off[k];
      if (!/\/ObjStm/.test(s.slice(p, p + 300))) return;
      var o = self.get(+k);
      if (!o || (!o.ObjStm && !(o.Type && o.Type.n === 'ObjStm'))) return;
      try {
        var data = self.stream(o),
          lx = new Lex(data, 0),
          n = o.N || 0,
          first = o.First || 0,
          pairs = [];
        for (var j = 0; j < n; j++) {
          var on = lx.val(true),
            of = lx.val(true);
          pairs.push([on, of]);
        }
        pairs.forEach(function (pr) {
          if (self.off[pr[0]] === undefined) self.inStm[pr[0]] = { d: data, at: first + pr[1] };
        });
      } catch (e) {}
    });
    var rm = s.match(/\/Root\s+(\d+)\s+\d+\s+R/g);
    this.root = rm ? +rm[rm.length - 1].match(/(\d+)/)[1] : 0;
    if (!this.root)
      Object.keys(this.off).some(function (k) {
        var p = self.off[k];
        if (/\/Type\s*\/Catalog/.test(s.slice(p, p + 400))) {
          self.root = +k;
          return true;
        }
        return false;
      });
  }
  Doc.prototype.get = function (n) {
    if (n && n.r !== undefined) n = n.r;
    if (this.cache[n] !== undefined) return this.cache[n];
    var v = null;
    if (this.off[n] !== undefined) {
      var lx = new Lex(this.b, this.off[n]);
      v = lx.val();
      if (v && typeof v === 'object' && !Array.isArray(v) && v.s === undefined) {
        lx.ws();
        var save = lx.i,
          w = lx.word();
        if (w === 'stream') {
          if (this.b[lx.i] === 13) lx.i++;
          if (this.b[lx.i] === 10) lx.i++;
          var st = lx.i,
            len = v.Length;
          if (len && len.r !== undefined) {
            this.cache[n] = v;
            len = this.get(len);
          }
          var en = typeof len === 'number' ? st + len : -1;
          if (en < 0 || en > this.b.length || this.s.substr(en, 30).indexOf('endstream') < 0) {
            var k = this.s.indexOf('endstream', st);
            en = k < 0 ? this.b.length : k;
            while (en > st && (this.b[en - 1] === 10 || this.b[en - 1] === 13)) en--;
          }
          v._st = [st, en];
        } else lx.i = save;
      }
    } else if (this.inStm[n]) {
      var lx2 = new Lex(this.inStm[n].d, this.inStm[n].at);
      v = lx2.val();
    }
    this.cache[n] = v;
    return v;
  };
  Doc.prototype.r = function (v) {
    return v && v.r !== undefined ? this.get(v) : v;
  };
  Doc.prototype.raw = function (o) {
    return o && o._st ? this.b.subarray(o._st[0], o._st[1]) : new Uint8Array(0);
  };
  Doc.prototype.filters = function (o) {
    var f = this.r(o.Filter),
      p = this.r(o.DecodeParms || o.DP);
    f = !f ? [] : Array.isArray(f) ? f : [f];
    p = Array.isArray(p) ? p : [p];
    var self = this;
    return f.map(function (x, i) {
      x = self.r(x);
      return { n: x && x.n, p: self.r(p[i]) || null };
    });
  };
  Doc.prototype.stream = function (o, keepImage) {
    var d = this.raw(o),
      fs = this.filters(o);
    for (var i = 0; i < fs.length; i++) {
      var n = fs[i].n,
        p = fs[i].p;
      if (n === 'FlateDecode' || n === 'Fl') d = predict(inflateZ(d), p);
      else if (n === 'ASCII85Decode' || n === 'A85') d = a85(d);
      else if (n === 'ASCIIHexDecode' || n === 'AHx') d = ahx(d);
      else if (n === 'LZWDecode' || n === 'LZW') d = predict(lzw(d, p && p.EarlyChange), p);
      else if (n === 'RunLengthDecode' || n === 'RL') d = rle(d);
      else if (keepImage) return { d: d, f: n, p: p };
      else return d;
    }
    return keepImage ? { d: d, f: null } : d;
  };
  Doc.prototype.pages = function () {
    var out = [],
      self = this,
      seen = {};
    function walk(node, inh, depth) {
      if (!node || depth > 30) return;
      var o = self.r(node);
      if (!o) return;
      if (node.r !== undefined) {
        if (seen[node.r]) return;
        seen[node.r] = 1;
      }
      var res = o.Resources !== undefined ? o.Resources : inh.res,
        mb = o.MediaBox || inh.mb,
        rot = o.Rotate !== undefined ? o.Rotate : inh.rot;
      var kids = self.r(o.Kids);
      if (kids && kids.length)
        kids.forEach(function (k) {
          walk(k, { res: res, mb: mb, rot: rot }, depth + 1);
        });
      else if (o.Contents !== undefined || (o.Type && o.Type.n === 'Page'))
        out.push({
          o: o,
          res: self.r(res) || {},
          mb: self.r(mb) || [0, 0, 595, 842],
          rot: (self.r(rot) || 0) % 360,
        });
    }
    var cat = this.get(this.root);
    if (cat && cat.Pages) walk(cat.Pages, {}, 0);
    if (!out.length) {
      // 目录坏了：直接找所有页面对象
      Object.keys(this.off).forEach(function (k) {
        var p = self.off[k];
        if (/\/Type\s*\/Page\b(?!s)/.test(self.s.slice(p, p + 600))) {
          var o = self.get(+k);
          if (o)
            out.push({
              o: o,
              res: self.r(o.Resources) || {},
              mb: self.r(o.MediaBox) || [0, 0, 595, 842],
              rot: 0,
            });
        }
      });
    }
    return out;
  };
  Doc.prototype.contents = function (pg) {
    var c = this.r(pg.o.Contents),
      self = this;
    var arr = Array.isArray(c) ? c : c ? [pg.o.Contents] : [];
    var parts = arr.map(function (x) {
      var o = self.r(x);
      try {
        return o ? self.stream(o) : new Uint8Array(0);
      } catch (e) {
        return new Uint8Array(0);
      }
    });
    var len = parts.reduce(function (a, p) {
        return a + p.length + 1;
      }, 0),
      out = new Uint8Array(len),
      k = 0;
    parts.forEach(function (p) {
      out.set(p, k);
      k += p.length;
      out[k++] = 10;
    });
    return out;
  };

  /* ---------- 字体：把字节翻译成文字，并知道每个字有多宽 ---------- */
  var AGL = {
    space: ' ',
    exclam: '!',
    quotedbl: '"',
    numbersign: '#',
    dollar: '$',
    percent: '%',
    ampersand: '&',
    quotesingle: "'",
    quoteright: '’',
    quoteleft: '‘',
    parenleft: '(',
    parenright: ')',
    asterisk: '*',
    plus: '+',
    comma: ',',
    hyphen: '-',
    minus: '−',
    period: '.',
    slash: '/',
    zero: '0',
    one: '1',
    two: '2',
    three: '3',
    four: '4',
    five: '5',
    six: '6',
    seven: '7',
    eight: '8',
    nine: '9',
    colon: ':',
    semicolon: ';',
    less: '<',
    equal: '=',
    greater: '>',
    question: '?',
    at: '@',
    bracketleft: '[',
    backslash: '\\',
    bracketright: ']',
    asciicircum: '^',
    underscore: '_',
    grave: '\x60',
    braceleft: '{',
    bar: '|',
    braceright: '}',
    asciitilde: '~',
    bullet: '•',
    endash: '–',
    emdash: '—',
    quotedblleft: '“',
    quotedblright: '”',
    ellipsis: '…',
    multiply: '×',
    divide: '÷',
    plusminus: '±',
    degree: '°',
    periodcentered: '·',
    middot: '·',
    twosuperior: '²',
    threesuperior: '³',
    onesuperior: '¹',
    onehalf: '½',
    onequarter: '¼',
    mu: 'μ',
    pi: 'π',
    alpha: 'α',
    beta: 'β',
    gamma: 'γ',
    delta: 'δ',
    theta: 'θ',
    lambda: 'λ',
    sigma: 'σ',
    omega: 'ω',
    Delta: 'Δ',
    angle: '∠',
    perpendicular: '⊥',
    radical: '√',
    infinity: '∞',
    lessequal: '≤',
    greaterequal: '≥',
    notequal: '≠',
    approxequal: '≈',
    therefore: '∴',
    because: '∵',
    arrowright: '→',
    element: '∈',
    fi: 'fi',
    fl: 'fl',
    nbspace: ' ',
    sfthyphen: '-',
  };
  var WIN = {
    128: '€',
    130: '‚',
    131: 'ƒ',
    132: '„',
    133: '…',
    134: '†',
    135: '‡',
    136: 'ˆ',
    137: '‰',
    138: 'Š',
    139: '‹',
    140: 'Œ',
    142: 'Ž',
    145: '‘',
    146: '’',
    147: '“',
    148: '”',
    149: '•',
    150: '–',
    151: '—',
    152: '˜',
    153: '™',
    154: 'š',
    155: '›',
    156: 'œ',
    158: 'ž',
    159: 'Ÿ',
  };
  function glyphUni(nm) {
    if (AGL[nm]) return AGL[nm];
    var m = nm.match(/^uni([0-9A-Fa-f]{4,})$/);
    if (m) {
      var h = m[1],
        o = '';
      for (var i = 0; i + 4 <= h.length; i += 4) o += String.fromCharCode(parseInt(h.substr(i, 4), 16));
      return o;
    }
    m = nm.match(/^u([0-9A-Fa-f]{4,6})$/);
    if (m) return String.fromCodePoint(parseInt(m[1], 16));
    if (/^[A-Za-z]$/.test(nm)) return nm;
    m = nm.match(/^([A-Za-z])\.\w+$/);
    if (m) return m[1];
    return null;
  }
  function bytesToStr(a) {
    var s = '';
    for (var i = 0; i < a.length; i++) s += String.fromCharCode(a[i]);
    return s;
  }
  function utf16(a) {
    var s = '';
    for (var i = 0; i + 1 < a.length; i += 2) s += String.fromCharCode((a[i] << 8) | a[i + 1]);
    return s;
  }
  /* PDF 里的文字串：FE FF 开头是 UTF-16，否则按单字节 */
  function pdfStr(a) {
    return a && a.length >= 2 && a[0] === 254 && a[1] === 255
      ? utf16(Array.prototype.slice.call(a, 2))
      : bytesToStr(a || []);
  }
  /* 有些 PDF 里的「二、子、方」其实是长得一样的部首字符（⼆ ⼦ ⽅），搜索、对知识点都对不上；连字 ﬁ ﬂ 也拆开 */
  var ODD_RE = /[\u2E80-\u2EF3\u2F00-\u2FD5\uFB00-\uFB06]/g;
  function oddFix(t) {
    return t && ODD_RE.test(t)
      ? ((ODD_RE.lastIndex = 0),
        t.replace(ODD_RE, function (ch) {
          return ch.normalize ? ch.normalize('NFKC') : ch;
        }))
      : t;
  }
  function parseCMap(data) {
    var s = bytesToStr(data),
      cs = [],
      map = {};
    var hexs = function (t) {
      return (t.match(/<([0-9a-fA-F\s]*)>/g) || []).map(function (x) {
        return x.replace(/[<>\s]/g, '');
      });
    };
    var cr = s.match(/begincodespacerange([\s\S]*?)endcodespacerange/g) || [];
    cr.forEach(function (blk) {
      var h = hexs(blk);
      for (var i = 0; i + 1 < h.length; i += 2)
        cs.push({ n: h[i].length / 2, lo: parseInt(h[i], 16), hi: parseInt(h[i + 1], 16) });
    });
    function uni(h) {
      var b = [];
      for (var i = 0; i + 1 < h.length; i += 2) b.push(parseInt(h.substr(i, 2), 16));
      return b.length === 1 ? String.fromCharCode(b[0]) : utf16(b);
    }
    (s.match(/beginbfchar([\s\S]*?)endbfchar/g) || []).forEach(function (blk) {
      var re = /<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]*)>|\/([^\s\/<\[]+))/g,
        m;
      while ((m = re.exec(blk)))
        map[m[1].length / 2 + ':' + parseInt(m[1], 16)] =
          m[2] !== undefined ? uni(m[2]) : glyphUni(m[3]) || '';
    });
    (s.match(/beginbfrange([\s\S]*?)endbfrange/g) || []).forEach(function (blk) {
      var re = /<([0-9a-fA-F]+)>\s*<([0-9a-fA-F]+)>\s*(?:<([0-9a-fA-F]+)>|\[([^\]]*)\])/g,
        m;
      while ((m = re.exec(blk))) {
        var n = m[1].length / 2,
          lo = parseInt(m[1], 16),
          hi = parseInt(m[2], 16);
        if (hi - lo > 65535) continue;
        if (m[3] !== undefined) {
          var base = m[3],
            bl = base.length,
            last = parseInt(base.slice(-4), 16),
            pre = base.slice(0, bl - 4);
          for (var c = lo; c <= hi; c++)
            map[n + ':' + c] = uni(pre + ('0000' + (last + c - lo).toString(16)).slice(-4));
        } else {
          var arr = hexs(
            '<' +
              m[4]
                .split(/[<>\s]+/)
                .filter(Boolean)
                .join('><') +
              '>',
          );
          for (var c2 = lo; c2 <= hi && c2 - lo < arr.length; c2++) map[n + ':' + c2] = uni(arr[c2 - lo]);
        }
      }
    });
    (s.match(/begincidrange([\s\S]*?)endcidrange/g) || []).forEach(function () {});
    return { cs: cs, map: map };
  }
  function Font(doc, o) {
    this.o = o;
    var self = this;
    this.sub = o.Subtype && o.Subtype.n;
    var enc = doc.r(o.Encoding),
      tu = doc.r(o.ToUnicode);
    this.cmap = null;
    if (tu && tu._st) {
      try {
        this.cmap = parseCMap(doc.stream(tu));
      } catch (e) {}
    }
    this.two = this.sub === 'Type0';
    this.gbk = false;
    this.ucs = false;
    if (this.sub === 'Type0') {
      var en = (enc && enc.n) || '';
      if (/UCS2|UTF16/.test(en)) this.ucs = true;
      else if (/^(GBK|GB|GBpc|GBKp|GBK2K|GBT)-/.test(en) || /EUC/.test(en)) {
        this.gbk = true;
        this.two = false;
      }
      var df = doc.r(o.DescendantFonts);
      df = (df && doc.r(df[0])) || {};
      this.dw = df.DW || 1000;
      this.w = {};
      var W = doc.r(df.W) || [];
      for (var i = 0; i < W.length;) {
        var c0 = doc.r(W[i]),
          nx = doc.r(W[i + 1]);
        if (Array.isArray(nx)) {
          nx.forEach(function (w, k) {
            self.w[c0 + k] = doc.r(w);
          });
          i += 2;
        } else {
          var c1 = nx,
            wv = doc.r(W[i + 2]);
          for (var c = c0; c <= c1 && c - c0 < 20000; c++) self.w[c] = wv;
          i += 3;
        }
      }
    } else {
      this.fc = o.FirstChar || 0;
      this.ws = doc.r(o.Widths) || null;
      var fd = doc.r(o.FontDescriptor) || {};
      this.mw = fd.MissingWidth || 500;
      this.diff = {};
      var base = enc && enc.n ? enc.n : enc && enc.BaseEncoding ? enc.BaseEncoding.n : '';
      this.mac = base === 'MacRomanEncoding';
      if (enc && enc.Differences) {
        var cd = 0;
        doc.r(enc.Differences).forEach(function (x) {
          if (typeof x === 'number') cd = x;
          else if (x && x.n) {
            self.diff[cd] = glyphUni(x.n);
            cd++;
          }
        });
      }
      if (this.sub === 'Type3') {
        var fm = doc.r(o.FontMatrix) || [0.001];
        this.t3 = (+doc.r(fm[0]) || 0.001) * 1000;
      }
    }
  }
  Font.prototype.codes = function (a) {
    var out = [],
      cs = this.cmap && this.cmap.cs.length ? this.cmap.cs : null;
    for (var i = 0; i < a.length;) {
      if (cs) {
        var got = false;
        for (var n = 1; n <= 4 && !got; n++) {
          if (i + n > a.length) break;
          var v = 0;
          for (var k = 0; k < n; k++) v = v * 256 + a[i + k];
          for (var j = 0; j < cs.length; j++)
            if (cs[j].n === n && v >= cs[j].lo && v <= cs[j].hi) {
              out.push([n, v]);
              i += n;
              got = true;
              break;
            }
        }
        if (!got) {
          out.push([1, a[i]]);
          i++;
        }
      } else if (this.gbk) {
        if (a[i] >= 0x81 && i + 1 < a.length) {
          out.push([2, a[i] * 256 + a[i + 1]]);
          i += 2;
        } else {
          out.push([1, a[i]]);
          i++;
        }
      } else if (this.two) {
        out.push([2, a[i] * 256 + (a[i + 1] || 0)]);
        i += 2;
      } else {
        out.push([1, a[i]]);
        i++;
      }
    }
    return out;
  };
  Font.prototype.uni = function (c) {
    var n = c[0],
      v = c[1];
    if (this.cmap) {
      var m = this.cmap.map[n + ':' + v];
      if (m !== undefined) return m;
    }
    if (this.ucs) return String.fromCharCode(v);
    if (this.gbk) {
      if (n === 1) return String.fromCharCode(v);
      try {
        return new TextDecoder('gbk').decode(new Uint8Array([v >> 8, v & 255]));
      } catch (e) {
        return '';
      }
    }
    if (this.sub === 'Type0') return null; // 没有对照表的 CID 字体：认不出来
    if (this.diff[v] !== undefined && this.diff[v] !== null) return this.diff[v];
    if (this.diff[v] === null) return null;
    if (v >= 32 && v < 127) return String.fromCharCode(v);
    if (v >= 160) return this.mac ? null : String.fromCharCode(v);
    return WIN[v] || (v === 9 || v === 10 || v === 13 ? ' ' : null);
  };
  Font.prototype.width = function (c) {
    if (this.sub === 'Type0') {
      var w = this.w[c[1]];
      return (w !== undefined ? w : this.gbk && c[0] === 1 ? 500 : this.dw) / 1000;
    }
    if (this.t3) {
      // Type3：字宽是字形坐标，要乘 FontMatrix；没有或者离谱的按半个字算
      var w3 = this.ws ? this.ws[c[1] - this.fc] : null,
        v3 = typeof w3 === 'number' ? Math.abs(w3 * this.t3) / 1000 : 0;
      return v3 > 0 && v3 < 3 ? v3 : 0.5;
    }
    if (this.ws) {
      var w2 = this.ws[c[1] - this.fc];
      if (typeof w2 === 'number') return w2 / 1000;
    }
    return this.mw / 1000;
  };

  /* ---------- 内容流：取文字的位置 ---------- */
  function mul(a, b) {
    return [
      a[0] * b[0] + a[1] * b[2],
      a[0] * b[1] + a[1] * b[3],
      a[2] * b[0] + a[3] * b[2],
      a[2] * b[1] + a[3] * b[3],
      a[4] * b[0] + a[5] * b[2] + b[4],
      a[4] * b[1] + a[5] * b[3] + b[5],
    ];
  }
  function pageText(doc, pg) {
    var items = [],
      fonts = {},
      imgs = [],
      seenX = {};
    function font(res, nm) {
      var fd = doc.r(res.Font) || {},
        ref = fd[nm],
        key = ref && ref.r !== undefined ? 'r' + ref.r : nm;
      if (!fonts[key]) {
        var o = doc.r(ref);
        fonts[key] = o ? new Font(doc, o) : null;
      }
      return fonts[key];
    }
    function run(data, res, ctm0, depth) {
      var lx = new Lex(data, 0),
        st = [],
        ctm = ctm0.slice(),
        stack = [],
        tm = [1, 0, 0, 1, 0, 0],
        tlm = tm.slice(),
        f = null,
        fs = 12,
        tc = 0,
        tw = 0,
        th = 1,
        tl = 0,
        rise = 0,
        g = 0;
      var mc = [],
        act = null; // 标记内容的层次；act：这一段写明了「实际文字」，显示出来的字形不算数
      function show(str) {
        if (!f) return;
        var cs = f.codes(str.s),
          txt = '',
          w = 0,
          unk = 0;
        cs.forEach(function (c) {
          var u = f.uni(c);
          if (u === null || u === undefined) {
            unk++;
            u = '';
          }
          txt += u;
          w += f.width(c) * fs + tc + (c[0] === 1 && c[1] === 32 ? tw : 0);
        });
        var trm = mul([fs * th, 0, 0, fs, 0, rise], mul(tm, ctm)),
          sz = Math.sqrt(trm[2] * trm[2] + trm[3] * trm[3]);
        var end = mul([1, 0, 0, 1, w * th, 0], mul(tm, ctm));
        if (act) {
          // 只在第一段字形的位置放一次「实际文字」，后面的字形只把宽度接上
          if (act.it) {
            if (Math.abs(act.it.y - trm[5]) < act.it.s * 0.5 && end[4] > act.it.x2) act.it.x2 = end[4];
            txt = '';
          } else txt = act.t;
          unk = 0;
        } else txt = oddFix(txt);
        if (txt || unk) {
          var it = { x: trm[4], y: trm[5], x2: end[4], s: sz || 1, t: txt, unk: unk, n: cs.length };
          items.push(it);
          if (act && !act.it) act.it = it;
        } else if (act && !act.it) act.it = { y: trm[5], s: sz || 1, x2: end[4] };
        tm = mul([1, 0, 0, 1, w * th, 0], tm);
      }
      while (lx.i < data.length && g++ < 3000000) {
        var v = lx.val(true);
        if (v === undefined) break;
        if (!v || v.op === undefined) {
          st.push(v);
          continue;
        }
        var op = v.op;
        switch (op) {
          case 'q':
            stack.push(ctm.slice());
            break;
          case 'Q':
            if (stack.length) ctm = stack.pop();
            break;
          case 'cm':
            if (st.length >= 6) ctm = mul(st.slice(-6), ctm);
            break;
          case 'BT':
            tm = [1, 0, 0, 1, 0, 0];
            tlm = tm.slice();
            break;
          case 'Tf':
            f = font(res, st[st.length - 2] && st[st.length - 2].n);
            fs = st[st.length - 1] || 12;
            break;
          case 'Tm':
            if (st.length >= 6) {
              tm = st.slice(-6);
              tlm = tm.slice();
            }
            break;
          case 'Td':
            tlm = mul([1, 0, 0, 1, st[st.length - 2] || 0, st[st.length - 1] || 0], tlm);
            tm = tlm.slice();
            break;
          case 'TD':
            tl = -(st[st.length - 1] || 0);
            tlm = mul([1, 0, 0, 1, st[st.length - 2] || 0, st[st.length - 1] || 0], tlm);
            tm = tlm.slice();
            break;
          case 'T*':
            tlm = mul([1, 0, 0, 1, 0, -tl], tlm);
            tm = tlm.slice();
            break;
          case 'TL':
            tl = st[st.length - 1] || 0;
            break;
          case 'Tc':
            tc = st[st.length - 1] || 0;
            break;
          case 'Tw':
            tw = st[st.length - 1] || 0;
            break;
          case 'Tz':
            th = (st[st.length - 1] || 100) / 100;
            break;
          case 'Ts':
            rise = st[st.length - 1] || 0;
            break;
          case 'Tj':
            if (st.length && st[st.length - 1] && st[st.length - 1].s) show(st[st.length - 1]);
            break;
          case 'BMC':
            mc.push(null);
            break;
          case 'BDC':
            var pr = st[st.length - 1],
              cur = null;
            if (pr && pr.n !== undefined) pr = (doc.r(res.Properties) || {})[pr.n];
            pr = doc.r(pr);
            var at = pr && typeof pr === 'object' ? doc.r(pr.ActualText) : null;
            if (at && at.s && !act) {
              cur = act = { t: oddFix(pdfStr(at.s)), it: null };
            }
            mc.push(cur);
            break;
          case 'EMC':
            var top = mc.pop();
            if (top && top === act) act = null;
            break;
          case "'":
            tlm = mul([1, 0, 0, 1, 0, -tl], tlm);
            tm = tlm.slice();
            if (st.length) show(st[st.length - 1]);
            break;
          case '"':
            tw = st[st.length - 3] || 0;
            tc = st[st.length - 2] || 0;
            tlm = mul([1, 0, 0, 1, 0, -tl], tlm);
            tm = tlm.slice();
            if (st.length) show(st[st.length - 1]);
            break;
          case 'TJ':
            var arr = st[st.length - 1];
            if (Array.isArray(arr))
              arr.forEach(function (x) {
                if (typeof x === 'number') tm = mul([1, 0, 0, 1, (-x / 1000) * fs * th, 0], tm);
                else if (x && x.s) show(x);
              });
            break;
          case 'Do':
            var nm = st[st.length - 1] && st[st.length - 1].n,
              xo = doc.r(res.XObject) || {},
              ref = xo[nm],
              o = doc.r(ref);
            if (o && o.Subtype) {
              if (o.Subtype.n === 'Image') {
                var key = ref && ref.r !== undefined ? ref.r : nm,
                  sx = Math.sqrt(ctm[0] * ctm[0] + ctm[1] * ctm[1]),
                  sy = Math.sqrt(ctm[2] * ctm[2] + ctm[3] * ctm[3]);
                if (!seenX[key]) {
                  seenX[key] = 1;
                  imgs.push({
                    o: o,
                    w: o.Width || 0,
                    h: o.Height || 0,
                    area: sx * sy,
                    rot: Math.round((Math.atan2(ctm[1], ctm[0]) * 180) / Math.PI),
                    flip: ctm[3] < 0,
                  });
                }
              } else if (o.Subtype.n === 'Form' && depth < 6) {
                try {
                  run(
                    doc.stream(o),
                    doc.r(o.Resources) || res,
                    mul(o.Matrix || [1, 0, 0, 1, 0, 0], ctm),
                    depth + 1,
                  );
                } catch (e) {}
              }
            }
            break;
          case 'BI': // 内嵌小图：跳过数据
            var k = lx.i,
              b = data;
            while (k < b.length - 1 && !(b[k] === 73 && b[k + 1] === 68 && isWS(b[k + 2]))) k++;
            k += 3;
            while (
              k < b.length - 2 &&
              !(
                isWS(b[k - 1]) &&
                b[k] === 69 &&
                b[k + 1] === 73 &&
                (k + 2 >= b.length || isWS(b[k + 2]) || isDel(b[k + 2]))
              )
            )
              k++;
            lx.i = k + 2;
            break;
        }
        st = [];
      }
    }
    try {
      run(doc.contents(pg), pg.res, [1, 0, 0, 1, 0, 0], 0);
    } catch (e) {}
    return { items: items, imgs: imgs };
  }
  /* 按位置排成一行一行；A3 横版两栏的先左栏后右栏 */
  function layout(items, mb) {
    var W = Math.abs(mb[2] - mb[0]) || 595,
      H = Math.abs(mb[3] - mb[1]) || 842,
      x0 = Math.min(mb[0], mb[2]);
    items = items.filter(function (it) {
      return it.t.replace(/\s/g, '') || it.t === ' ';
    });
    if (!items.length) return '';
    var cols = [items];
    if (W > H * 1.15) {
      var mid = x0 + W / 2,
        L = [],
        R = [];
      items.forEach(function (it) {
        (it.x < mid ? L : R).push(it);
      });
      if (L.length > 5 && R.length > 5) cols = [L, R];
    }
    var out = [];
    cols.forEach(function (arr) {
      arr.sort(function (a, b) {
        return b.y - a.y || a.x - b.x;
      });
      var lines = [];
      arr.forEach(function (it) {
        var ln = null;
        for (var i = lines.length - 1; i >= 0 && i >= lines.length - 3; i--) {
          var l = lines[i];
          if (Math.abs(l.y - it.y) < Math.max(l.s, it.s) * 0.55) {
            ln = l;
            break;
          }
        }
        if (!ln) {
          ln = { y: it.y, s: it.s, its: [] };
          lines.push(ln);
        }
        ln.its.push(it);
        if (it.s > ln.s) {
          ln.s = it.s;
          ln.y = it.y;
        }
      });
      lines.sort(function (a, b) {
        return b.y - a.y;
      });
      lines.forEach(function (l) {
        l.its.sort(function (a, b) {
          return a.x - b.x;
        });
        var s = '',
          px = null,
          base = l.s;
        l.its.forEach(function (it) {
          var t = it.t;
          /* 上下标：字小一圈、基线抬高 / 压低。Word 的上标约是正文的六成；网页打印出来的只小到 83%，所以字号差得不多时要求位置偏得更明显 */
          if (it.s < base * 0.92 && t.trim()) {
            var dy = it.y - l.y,
              small = it.s < base * 0.8;
            if (dy > base * (small ? 0.18 : 0.25)) t = toSup(t.trim());
            else if (dy < -base * (small ? 0.08 : 0.13)) t = toSub(t.trim());
          }
          if (px !== null) {
            var gap = it.x - px;
            if (gap > base * 1.6) s += '  ';
            else if (gap > base * 0.22 && !/\s$/.test(s) && !/^\s/.test(t)) s += ' ';
          }
          s += t;
          px = Math.max(px === null ? -1e9 : px, it.x2);
        });
        out.push(s.replace(/\s+$/, ''));
      });
    });
    return out.join('\n');
  }
  /* 图片 → dataURL */
  function imgData(doc, im) {
    var o = im.o,
      r;
    try {
      r = doc.stream(o, true);
    } catch (e) {
      return Promise.reject(new Error('图片解压失败'));
    }
    var w = o.Width || 0,
      h = o.Height || 0,
      bpc = o.BitsPerComponent || (o.ImageMask ? 1 : 8),
      cs = doc.r(o.ColorSpace),
      dec = doc.r(o.Decode);
    if (r.f === 'DCTDecode' || r.f === 'DCT') return blobToDataURL(new Blob([r.d], { type: 'image/jpeg' }));
    if (r.f === 'JPXDecode')
      return Promise.reject(new Error('这份 PDF 的图片是 JPEG 2000 格式，浏览器打不开'));
    if (r.f === 'JBIG2Decode')
      return Promise.reject(new Error('这份 PDF 的图片是 JBIG2 黑白压缩格式，浏览器打不开'));
    var px = new Uint8ClampedArray(w * h * 4),
      k;
    if (r.f === 'CCITTFaxDecode' || r.f === 'CCF') {
      var p = r.p || {};
      p = {
        K: p.K || 0,
        Columns: p.Columns || w,
        Rows: p.Rows || h,
        EncodedByteAlign: p.EncodedByteAlign,
        BlackIs1: p.BlackIs1,
      };
      var cc = ccitt(r.d, p),
        d1 = dec && dec[0] === 1;
      w = cc.w;
      h = Math.max(1, cc.h);
      px = new Uint8ClampedArray(w * h * 4);
      for (var y = 0; y < cc.h; y++) {
        var row = cc.rows[y],
          pos = 0,
          black = false,
          base = y * w * 4;
        for (var j = 0; j <= row.length; j++) {
          var e = j < row.length ? row[j] : w,
            bitv = black ? (cc.blackIs1 ? 1 : 0) : cc.blackIs1 ? 0 : 1,
            val;
          if (o.ImageMask) val = bitv === (d1 ? 1 : 0) ? 0 : 255;
          else val = (d1 ? 1 - bitv : bitv) ? 255 : 0;
          for (var x = pos; x < e && x < w; x++) {
            var q = base + x * 4;
            px[q] = px[q + 1] = px[q + 2] = val;
            px[q + 3] = 255;
          }
          pos = e;
          black = !black;
        }
      }
    } else if (r.f) return Promise.reject(new Error('这份 PDF 的图片格式读不了'));
    else {
      var d = r.d,
        ncomp = 1,
        pal = null,
        csn = cs && cs.n;
      if (Array.isArray(cs)) {
        csn = cs[0] && cs[0].n;
        if (csn === 'ICCBased') {
          var icc = doc.r(cs[1]);
          ncomp = (icc && icc.N) || 3;
          csn = ncomp === 1 ? 'DeviceGray' : ncomp === 4 ? 'DeviceCMYK' : 'DeviceRGB';
        } else if (csn === 'Indexed') {
          var bcs = doc.r(cs[1]),
            bn = Array.isArray(bcs)
              ? bcs[0] && bcs[0].n === 'ICCBased'
                ? (doc.r(bcs[1]) || {}).N || 3
                : 3
              : bcs && bcs.n === 'DeviceGray'
                ? 1
                : bcs && bcs.n === 'DeviceCMYK'
                  ? 4
                  : 3,
            lk = doc.r(cs[3]);
          var lb = lk && lk.s ? lk.s : lk && lk._st ? doc.stream(lk) : [];
          pal = { n: bn, b: lb };
        } else if (csn === 'CalRGB') csn = 'DeviceRGB';
        else if (csn === 'CalGray') csn = 'DeviceGray';
      }
      if (!pal) ncomp = csn === 'DeviceRGB' ? 3 : csn === 'DeviceCMYK' ? 4 : 1;
      if (o.ImageMask) {
        ncomp = 1;
        bpc = 1;
      }
      var rowB = Math.ceil((w * (pal ? 1 : ncomp) * bpc) / 8),
        inv2 = !!(dec && dec[0] === 1);
      for (var yy = 0; yy < h; yy++)
        for (var xx = 0; xx < w; xx++) {
          var qq = (yy * w + xx) * 4,
            R,
            G,
            B;
          if (pal) {
            var idx =
                bpc === 8
                  ? d[yy * rowB + xx]
                  : (d[yy * rowB + ((xx * bpc) >> 3)] >> (8 - bpc - ((xx * bpc) & 7))) & ((1 << bpc) - 1),
              pb = idx * pal.n;
            if (pal.n === 1) R = G = B = pal.b[pb];
            else if (pal.n === 4) {
              var C = pal.b[pb],
                M = pal.b[pb + 1],
                Y = pal.b[pb + 2],
                K2 = pal.b[pb + 3];
              R = 255 - Math.min(255, C + K2);
              G = 255 - Math.min(255, M + K2);
              B = 255 - Math.min(255, Y + K2);
            } else {
              R = pal.b[pb];
              G = pal.b[pb + 1];
              B = pal.b[pb + 2];
            }
          } else if (bpc === 8) {
            k = yy * rowB + xx * ncomp;
            if (ncomp === 1) R = G = B = d[k];
            else if (ncomp === 3) {
              R = d[k];
              G = d[k + 1];
              B = d[k + 2];
            } else {
              R = 255 - Math.min(255, d[k] + d[k + 3]);
              G = 255 - Math.min(255, d[k + 1] + d[k + 3]);
              B = 255 - Math.min(255, d[k + 2] + d[k + 3]);
            }
          } else if (bpc === 1) {
            var bt = (d[yy * rowB + (xx >> 3)] >> (7 - (xx & 7))) & 1;
            R = G = B = bt ? 255 : 0;
            if (inv2) R = G = B = 255 - R;
          } else {
            var mx = (1 << bpc) - 1,
              vv = (d[yy * rowB + ((xx * bpc) >> 3)] >> (8 - bpc - ((xx * bpc) & 7))) & mx;
            R = G = B = Math.round((vv * 255) / mx);
          }
          if (bpc === 8 && !pal && dec && dec[0] === 1) {
            R = 255 - R;
            G = 255 - G;
            B = 255 - B;
          }
          px[qq] = R;
          px[qq + 1] = G;
          px[qq + 2] = B;
          px[qq + 3] = 255;
        }
    }
    var cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    cv.getContext('2d').putImageData(new ImageData(px, w, h), 0, 0);
    return Promise.resolve(cv.toDataURL('image/png'));
  }
  /* 转正、压缩：按页面的旋转角度把扫描图转过来 */
  function orient(url, deg, maxSide) {
    return new Promise(function (res) {
      var im = new Image();
      im.onload = function () {
        var w = im.naturalWidth,
          h = im.naturalHeight,
          k = Math.min(1, (maxSide || 1800) / Math.max(w, h)),
          sw = Math.round(w * k),
          sh = Math.round(h * k);
        var rot = ((deg % 360) + 360) % 360,
          cv = document.createElement('canvas');
        cv.width = rot === 90 || rot === 270 ? sh : sw;
        cv.height = rot === 90 || rot === 270 ? sw : sh;
        var c = cv.getContext('2d');
        c.fillStyle = '#fff';
        c.fillRect(0, 0, cv.width, cv.height);
        c.translate(cv.width / 2, cv.height / 2);
        c.rotate((rot * Math.PI) / 180);
        c.drawImage(im, -sw / 2, -sh / 2, sw, sh);
        res(cv.toDataURL('image/jpeg', 0.85));
      };
      im.onerror = function () {
        res(url);
      };
      im.src = url;
    });
  }
  function readable(t) {
    var s = t.replace(/\s/g, '');
    if (s.length < 15) return false;
    var bad = (s.match(/[\u0000-\u001f\uE000-\uF8FF\uFFFD]/g) || []).length;
    return bad / s.length < 0.15;
  }
  /* 主入口：返回 { pages:[{text, ok, img?}], enc } ；扫描页的图片按需再取 */
  function open(u8) {
    var doc = new Doc(u8);
    var pages = doc.pages().map(function (pg, i) {
      var r = pageText(doc, pg),
        unk = r.items.reduce(function (a, it) {
          return a + it.unk;
        }, 0),
        tot = r.items.reduce(function (a, it) {
          return a + it.n;
        }, 0);
      var text = layout(r.items, pg.mb),
        ok = readable(text) && unk < tot * 0.3;
      var big =
        r.imgs
          .filter(function (m) {
            return m.w * m.h > 250000;
          })
          .sort(function (a, b) {
            return b.w * b.h - a.w * a.h;
          })[0] || null;
      return { i: i, text: ok ? text : '', ok: ok, garbled: !ok && tot > 30, img: big, rot: pg.rot };
    });
    return { doc: doc, pages: pages, enc: doc.enc };
  }
  function pageImage(pdf, pg, maxSide) {
    if (!pg.img) return Promise.reject(new Error('这一页没有图片'));
    var deg = (pg.rot || 0) - (pg.img.rot || 0);
    return imgData(pdf.doc, pg.img).then(function (url) {
      return orient(url, deg, maxSide);
    });
  }
  return {
    open: open,
    pageImage: pageImage,
    ccitt: ccitt,
    Doc: Doc,
    layout: layout,
    pageText: pageText,
    parseCMap: parseCMap,
  };
})();

export { PDF };
