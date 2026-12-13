import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 语文、英语（二）：诗词短片、场景话题
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el,
    each = function (l, f) {
      Array.prototype.forEach.call(l, f);
    };
  function rng(seed) {
    var s = (seed | 0) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }
  function QS(p) {
    return CW.arr(p.qs).slice(0, 8);
  }
  var QOF = [
    { k: 'q', l: '问题', t: 'area', rows: 2 },
    { k: 'a', l: '参考答案', t: 'area', rows: 2 },
  ];
  var PU = /[，。、；：？！,.;:?!「」『』《》·—…\s]/;
  /* 字幕用楷体；机器上没有楷体就退到宋体（比黑体更像片子里的字） */
  var SONG =
    '"Songti SC","STSong","STZhongsong","Noto Serif CJK SC","Source Han Serif SC","SimSun","宋体",serif';
  var KAI = CW.KAI.replace(/,\s*serif$/, '') + ',' + SONG,
    XING = KAI;

  /* ---------- 实景远景：没有配图的时候，按诗句里的意象现画一张（山、江、海、大漠、草原；晨昏昼夜雪） ----------
     o = { tone, kind, seed, low 太阳贴着地平线, fall 瀑布, boat 小船, smoke 孤烟, bird 飞鸟, tower 楼阁城关, stars 银河, herd 牛羊 } */
  var SKY = {
    dawn: {
      s: ['#232e58', '#76679a', '#e79f7c', '#fbdcb0'],
      haze: [250, 216, 184],
      far: [128, 120, 160],
      near: [24, 28, 44],
      sun: '#fff4da',
      glow: [255, 188, 128],
      water: [
        [244, 190, 150],
        [58, 62, 104],
      ],
    },
    day: {
      s: ['#2c69ad', '#78aad8', '#c9deee', '#edf3f7'],
      haze: [224, 235, 243],
      far: [124, 156, 188],
      near: [22, 42, 44],
      sun: '#ffffff',
      glow: [255, 251, 232],
      water: [
        [188, 212, 230],
        [36, 84, 124],
      ],
    },
    dusk: {
      s: ['#272650', '#8f4568', '#e88150', '#f8c676'],
      haze: [244, 178, 126],
      far: [128, 82, 102],
      near: [26, 18, 28],
      sun: '#ffd596',
      glow: [255, 138, 66],
      water: [
        [244, 166, 100],
        [62, 44, 84],
      ],
    },
    night: {
      s: ['#040711', '#0a1230', '#182850', '#2c3e68'],
      haze: [62, 82, 126],
      far: [28, 42, 76],
      near: [4, 7, 14],
      sun: '#f6f2de',
      glow: [186, 206, 255],
      water: [
        [52, 70, 112],
        [6, 10, 24],
      ],
    },
    snow: {
      s: ['#6a7a8f', '#9fadbd', '#cbd4dc', '#e9edf0'],
      haze: [230, 235, 241],
      far: [170, 182, 196],
      near: [58, 68, 82],
      sun: '#ffffff',
      glow: [255, 255, 255],
      water: [
        [198, 208, 218],
        [84, 100, 120],
      ],
    },
  };
  function sense(s) {
    s = CW.str(s);
    var s2 = s.replace(/银河|河汉|星河|天河|山河/g, ''),
      s3 = s.replace(/[一二三四五六七八九十正腊冬]月|岁月|月份|雪山|雪峰|雪白|似雪|如雪/g, '');
    return {
      tone: /夜|月|星|银河|宵|烛/.test(s3)
        ? 'night'
        : /夕|暮|落日|黄昏|傍晚|残阳|斜阳|白日依山|晚霞/.test(s)
          ? 'dusk'
          : /雪|冰封|霜天/.test(s3)
            ? 'snow'
            : /朝辞|朝阳|晓|晨|曙|旭|日出|黎明|彩云|紫烟/.test(s)
              ? 'dawn'
              : '',
      kind: /漠|沙|戈壁|烽|胡天|塞/.test(s)
        ? 'sand'
        : /海|沧|涛|潮|洪波|澹/.test(s)
          ? 'sea'
          : /草原|牛羊|野茫|穹庐|敕勒|牧/.test(s)
            ? 'grass'
            : /江|河|湖|舟|帆|船|渡|浦|溪|水/.test(s2)
              ? 'river'
              : /山|峰|岳|岭|崖|峡|岱/.test(s)
                ? 'peak'
                : '',
      fall: /瀑|飞流|飞泉/.test(s),
      boat: /舟|帆|船/.test(s),
      smoke: /孤烟|烽烟|烟直/.test(s),
      bird: /雁|鸟|鹰|鹭|燕|鸥/.test(s),
      tower: /楼|塔|城|关|阁|烽火台/.test(s),
      low: /落日|夕阳|白日依山|日边|日出|旭日|红日|朝阳/.test(s),
      stars: /星|银河|河汉/.test(s),
      herd: /牛羊|羊群|牛群/.test(s),
    };
  }
  CW.vista = function (g, W, H, o) {
    o = o || {};
    var tone = SKY[o.tone] ? o.tone : 'day',
      T = SKY[tone],
      R = rng(o.seed || 7),
      kind = o.kind || 'peak',
      nt = tone === 'night',
      i,
      x,
      y,
      k;
    var tab = [];
    for (i = 0; i < 256; i++) tab.push(R());
    function n1(v) {
      var a = Math.floor(v),
        f = v - a;
      f = f * f * (3 - 2 * f);
      return tab[a & 255] * (1 - f) + tab[(a + 1) & 255] * f;
    }
    function fbm(v, oct) {
      var s = 0,
        a = 1,
        tot = 0;
      for (var q = 0; q < oct; q++) {
        s += a * n1(v + q * 31.7);
        tot += a;
        a *= 0.5;
        v *= 2.03;
      }
      return s / tot;
    }
    function mix(a, b, t) {
      return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
    }
    function rgb(c, a) {
      return (
        'rgba(' +
        Math.round(c[0]) +
        ',' +
        Math.round(c[1]) +
        ',' +
        Math.round(c[2]) +
        ',' +
        (a === undefined ? 1 : a) +
        ')'
      );
    }
    function blob(cx, cy, rx, ry, c, a) {
      g.save();
      g.translate(cx, cy);
      g.scale(1, ry / rx);
      var gr = g.createRadialGradient(0, 0, 0, 0, 0, rx);
      gr.addColorStop(0, rgb(c, a));
      gr.addColorStop(1, rgb(c, 0));
      g.fillStyle = gr;
      g.beginPath();
      g.arc(0, 0, rx, 0, 6.2832);
      g.fill();
      g.restore();
    }
    var hy =
      H *
      (kind === 'sea'
        ? 0.58
        : kind === 'grass'
          ? 0.62
          : kind === 'sand'
            ? 0.64
            : kind === 'river'
              ? 0.66
              : 0.8);
    /* 天 */
    var sg = g.createLinearGradient(0, 0, 0, hy);
    T.s.forEach(function (c, q) {
      sg.addColorStop(q / (T.s.length - 1), c);
    });
    g.fillStyle = sg;
    g.fillRect(0, 0, W, H);
    if (nt) {
      g.fillStyle = '#fff';
      for (i = 0; i < 260; i++) {
        g.globalAlpha = 0.15 + R() * 0.75;
        var sr0 = 0.5 + R() * 1.4;
        g.beginPath();
        g.arc(R() * W, R() * hy * 0.95, sr0, 0, 6.2832);
        g.fill();
      }
      if (o.stars) {
        for (i = 0; i < 1500; i++) {
          var u0 = R(),
            d0 = (R() + R() + R() - 1.5) * 0.11;
          x = W * (0.08 + u0 * 0.84);
          y = hy * (0.86 - u0 * 0.82) + d0 * H;
          g.globalAlpha = 0.1 + R() * 0.55;
          g.beginPath();
          g.arc(x + d0 * W * 0.5, y, 0.4 + R() * 1.1, 0, 6.2832);
          g.fill();
        }
        g.globalAlpha = 1;
        for (i = 0; i < 9; i++) {
          var u1 = i / 8;
          blob(W * (0.1 + u1 * 0.8), hy * (0.84 - u1 * 0.8), 190, 90, [150, 170, 230], 0.11);
        }
      }
      g.globalAlpha = 1;
    }
    function peaks(fq, ph, valley) {
      return function (u) {
        var e = CW.clamp((fbm(u * fq * 0.45 + ph, 3) - 0.2) / 0.6, 0, 1),
          r = 1 - Math.abs(2 * fbm(u * fq + ph * 1.9, 5) - 1),
          v =
            Math.pow(e, 1.3) * (0.34 + 0.66 * Math.pow(r, 1.2)) +
            0.08 * fbm(u * fq * 4 + ph, 3) +
            0.03 * fbm(u * fq * 13 + ph, 2);
        if (valley) v *= 0.3 + 0.8 * Math.pow(Math.abs(2 * u - 1), valley);
        return v;
      };
    }
    var PK = [
      [0.5, 0.2, 3.6],
      [0.58, 0.26, 3.2],
      [0.68, 0.3, 2.6],
      [0.8, 0.3, 2.2],
      [0.93, 0.26, 1.9],
      [1.04, 0.24, 1.7],
    ];
    var sx0 = R(),
      sx = W * (o.sx != null ? o.sx : 0.24 + sx0 * 0.52),
      sr = H * (o.low ? 0.062 : nt ? 0.036 : 0.04),
      sy = o.low
        ? kind === 'peak'
          ? H * (PK[0][0] - PK[0][1] * peaks(PK[0][2], 1.7)(sx / W)) - sr * 0.25
          : hy - H * (0.02 + R() * 0.05)
        : H * (0.12 + R() * 0.13);
    if (!(nt && o.stars)) {
      var dayL = tone === 'day' || tone === 'snow';
      g.globalCompositeOperation = 'lighter';
      blob(
        sx,
        sy,
        H * (o.low ? 0.9 : dayL ? 0.42 : 0.6),
        H * (o.low ? 0.55 : dayL ? 0.42 : 0.6),
        T.glow,
        nt ? 0.28 : dayL ? 0.2 : 0.5,
      );
      blob(sx, sy, sr * 3.2, sr * 3.2, T.glow, dayL ? 0.3 : 0.55);
      g.globalCompositeOperation = 'source-over';
      if (tone !== 'snow') {
        g.fillStyle = T.sun;
        g.beginPath();
        g.arc(sx, sy, sr * (tone === 'day' && !o.low ? 0.7 : 1), 0, 6.2832);
        g.fill();
      }
    }
    /* 云 */
    var nc = tone === 'snow' ? 9 : nt ? 3 : 7,
      cc = nt ? [70, 86, 130] : tone === 'day' ? [255, 255, 255] : mix(T.haze, [255, 255, 255], 0.35);
    for (i = 0; i < nc; i++) {
      var cx0 = R() * W,
        cy0 = hy * (0.1 + R() * 0.55),
        cw0 = 220 + R() * 420;
      for (k = 0; k < 5; k++)
        blob(
          cx0 + (R() - 0.5) * cw0,
          cy0 + (R() - 0.5) * 30,
          cw0 * (0.3 + R() * 0.4),
          16 + R() * 26,
          cc,
          nt ? 0.2 : kind === 'grass' ? 0.5 : 0.32,
        );
    }
    if (o.bird && !nt) {
      g.strokeStyle = rgb(T.near, 0.8);
      g.lineWidth = 2.2;
      g.lineCap = 'round';
      var bx = W * (0.3 + R() * 0.4),
        by = hy * (0.24 + R() * 0.2);
      for (i = 0; i < 7; i++) {
        var qx = bx + (i - 3) * 34 + (R() - 0.5) * 10,
          qy = by + Math.abs(i - 3) * 15 + (R() - 0.5) * 6,
          s0 = 8 + R() * 4;
        g.beginPath();
        g.moveTo(qx - s0, qy - s0 * 0.25);
        g.quadraticCurveTo(qx - s0 * 0.4, qy - s0 * 0.7, qx, qy);
        g.quadraticCurveTo(qx + s0 * 0.4, qy - s0 * 0.7, qx + s0, qy - s0 * 0.25);
        g.stroke();
      }
    }
    /* 一层山：h(u) 是这一层的高度（0–1），越靠后的越淡，山脚化进雾里 */
    function layer(base, amp, fn, c, trees, fog) {
      var pts = [];
      for (x = 0; x <= W; x += 4) pts.push([x, base - amp * fn(x / W)]);
      g.beginPath();
      g.moveTo(0, H);
      pts.forEach(function (q) {
        g.lineTo(q[0], q[1]);
      });
      g.lineTo(W, H);
      g.closePath();
      var gr = g.createLinearGradient(0, base - amp, 0, base + H * 0.1);
      gr.addColorStop(0, rgb(c));
      gr.addColorStop(1, rgb(mix(c, T.haze, fog)));
      g.fillStyle = gr;
      g.fill();
      if (trees) {
        g.fillStyle = rgb(c);
        g.beginPath();
        for (x = 0; x <= W; x += 5) {
          var q0 = pts[Math.min(pts.length - 1, Math.round(x / 4))],
            th = trees * (0.35 + 0.65 * n1(x * 0.29 + base));
          g.moveTo(x - 3.2, q0[1] + 2);
          g.lineTo(x, q0[1] - th);
          g.lineTo(x + 3.2, q0[1] + 2);
        }
        g.fill();
      }
      return pts;
    }
    function hills(fq, ph) {
      return function (u) {
        return fbm(u * fq + ph, 2);
      };
    }
    function mist(yc, hh, a) {
      var mg = g.createLinearGradient(0, yc - hh * 2.2, 0, yc + hh * 2.2);
      mg.addColorStop(0, rgb(T.haze, 0));
      mg.addColorStop(0.5, rgb(T.haze, a * 0.5));
      mg.addColorStop(1, rgb(T.haze, 0));
      g.fillStyle = mg;
      g.fillRect(0, yc - hh * 2.2, W, hh * 4.4);
      for (var q = 0; q < 7; q++)
        blob(R() * W, yc + (R() - 0.5) * hh * 1.6, 240 + R() * 380, 22 + R() * 34, T.haze, a * 0.8);
    }
    function water(y0) {
      var wg = g.createLinearGradient(0, y0, 0, H);
      wg.addColorStop(0, rgb(mix(T.water[0], T.haze, 0.3)));
      wg.addColorStop(0.35, rgb(mix(T.water[0], T.water[1], 0.45)));
      wg.addColorStop(1, rgb(T.water[1]));
      g.fillStyle = wg;
      g.fillRect(0, y0, W, H - y0);
      g.globalCompositeOperation = 'lighter';
      for (i = 0; i < 150; i++) {
        var d = R(),
          yy = y0 + 3 + d * d * (H - y0),
          ww = (10 + R() * 70) * (0.4 + d * 1.6),
          off = (R() + R() - 1) * (26 + d * 190);
        g.fillStyle = rgb(T.glow, (nt ? 0.16 : 0.3) * (1 - d * 0.6));
        g.fillRect(sx + off - ww / 2, yy, ww, 1.2 + d * 2.4);
      }
      g.globalCompositeOperation = 'source-over';
      for (i = 0; i < 90; i++) {
        var d2 = R(),
          y2 = y0 + 6 + d2 * (H - y0),
          w2 = (30 + R() * 130) * (0.4 + d2 * 1.5);
        g.fillStyle = 'rgba(255,255,255,' + (0.03 + R() * 0.05) + ')';
        g.fillRect(R() * W - w2 / 2, y2, w2, 1 + d2 * 1.6);
      }
    }
    function tower(tx, ty, sc, c) {
      g.fillStyle = rgb(c);
      g.fillRect(tx - 64 * sc, ty - 8 * sc, 128 * sc, 30 * sc);
      for (var q = 0; q < 3; q++) {
        var bw = (46 - q * 9) * sc,
          bh = 30 * sc,
          yb = ty - 8 * sc - q * 40 * sc;
        g.fillRect(tx - bw, yb - bh, bw * 2, bh);
        var rw = bw + 22 * sc,
          yr = yb - bh;
        g.beginPath();
        g.moveTo(tx - rw - 8 * sc, yr - 3 * sc);
        g.quadraticCurveTo(tx - rw * 0.6, yr + 3 * sc, tx - bw * 0.8, yr - 12 * sc);
        g.lineTo(tx + bw * 0.8, yr - 12 * sc);
        g.quadraticCurveTo(tx + rw * 0.6, yr + 3 * sc, tx + rw + 8 * sc, yr - 3 * sc);
        g.lineTo(tx + rw, yr + 6 * sc);
        g.lineTo(tx - rw, yr + 6 * sc);
        g.closePath();
        g.fill();
      }
      g.fillRect(tx - 2 * sc, ty - 8 * sc - 3 * 40 * sc - 24 * sc, 4 * sc, 30 * sc);
    }
    var L, pts, c0;
    if (kind === 'sea') {
      water(hy);
      for (i = 0; i < 3; i++) {
        var ic = 0.14 + R() * 0.72,
          iw = 0.05 + R() * 0.08,
          ih = H * (0.05 + R() * 0.1),
          f0 = peaks(9, i * 7.3 + 2);
        c0 = mix(T.far, T.near, 0.35 + i * 0.18);
        g.fillStyle = rgb(c0);
        g.beginPath();
        g.moveTo((ic - iw * 1.6) * W, hy + 2);
        for (x = (ic - iw * 1.6) * W; x <= (ic + iw * 1.6) * W; x += 4) {
          var uu = (x / W - ic) / iw;
          g.lineTo(x, hy + 2 - ih * Math.exp(-uu * uu) * (0.5 + f0(x / W) * 1.4));
        }
        g.lineTo((ic + iw * 1.6) * W, hy + 2);
        g.closePath();
        g.fill();
      }
      mist(hy, 26, 0.5);
      for (i = 0; i < 46; i++) {
        var d3 = i / 46,
          y3 = hy + 14 + d3 * d3 * (H - hy),
          n3 = 3 + Math.floor(R() * 4);
        for (k = 0; k < n3; k++) {
          var x3 = R() * W,
            w3 = (40 + R() * 150) * (0.3 + d3 * 1.7);
          g.strokeStyle = 'rgba(255,255,255,' + (0.05 + d3 * 0.16) + ')';
          g.lineWidth = 1 + d3 * 2.6;
          g.beginPath();
          g.moveTo(x3 - w3 / 2, y3);
          g.quadraticCurveTo(x3, y3 - 3 - d3 * 9, x3 + w3 / 2, y3);
          g.stroke();
        }
      }
      var fr = peaks(5, 4.4);
      g.fillStyle = rgb(T.near);
      g.beginPath();
      g.moveTo(0, H);
      for (x = 0; x <= W * 0.36; x += 4) {
        var uf = x / (W * 0.36);
        g.lineTo(x, H - H * 0.2 * (1 - uf) * (0.5 + fr(x / W)));
      }
      g.lineTo(W * 0.36, H);
      g.closePath();
      g.fill();
    } else if (kind === 'sand') {
      var sl = nt ? mix(T.haze, [150, 150, 170], 0.3) : mix(T.haze, [232, 184, 124], 0.6),
        sd = nt ? T.near : mix(T.near, [116, 66, 30], 0.6),
        pg0 = g.createLinearGradient(0, hy, 0, H);
      pg0.addColorStop(0, rgb(mix(sl, T.haze, 0.5)));
      pg0.addColorStop(1, rgb(mix(sl, sd, 0.5)));
      g.fillStyle = pg0;
      g.fillRect(0, hy, W, H - hy);
      if (o.smoke) {
        var mx = sx + W * (sx > W / 2 ? -0.3 : 0.3),
          my = hy + 10,
          mc = mix(sd, T.haze, 0.35),
          sm = g.createLinearGradient(0, my - H * 0.34, 0, my);
        sm.addColorStop(0, rgb(mc, 0));
        sm.addColorStop(0.3, rgb(mc, 0.3));
        sm.addColorStop(1, rgb(mc, 0.85));
        g.fillStyle = sm;
        g.beginPath();
        g.moveTo(mx - 2, my);
        g.lineTo(mx - 6, my - H * 0.34);
        g.lineTo(mx + 8, my - H * 0.34);
        g.lineTo(mx + 2, my);
        g.closePath();
        g.fill();
        g.fillStyle = rgb(sd, 0.9);
        g.fillRect(mx - 7, my - 9, 14, 10);
      }
      g.globalCompositeOperation = 'lighter';
      var rv = [];
      for (i = 0; i <= 40; i++) {
        var ru = i / 40;
        rv.push([
          sx + Math.pow(ru, 0.8) * W * (sx > W / 2 ? -0.4 : 0.4) + Math.sin(ru * 6.3) * (20 + 90 * ru),
          hy + 3 + Math.pow(ru, 1.6) * H * 0.2,
          1 + Math.pow(ru, 1.4) * 20,
        ]);
      }
      g.fillStyle = rgb(T.glow, nt ? 0.3 : 0.42);
      g.beginPath();
      rv.forEach(function (q, j) {
        if (j) g.lineTo(q[0], q[1] - q[2] / 2);
        else g.moveTo(q[0], q[1]);
      });
      for (i = rv.length - 1; i >= 0; i--) g.lineTo(rv[i][0], rv[i][1] + rv[i][2] / 2);
      g.closePath();
      g.fill();
      g.globalCompositeOperation = 'source-over';
      for (L = 0; L < 4; L++) {
        var dt = L / 3,
          dc = mix(mix(sl, T.haze, 0.25), sd, Math.pow(dt, 1.15)),
          dbase = hy + H * (0.17 + L * 0.075),
          damp = H * (0.055 + L * 0.03),
          df = hills(1.1 + L * 0.45, L * 11.7 + 3),
          dp = [];
        for (x = 0; x <= W; x += 4) dp.push([x, dbase - damp * df(x / W)]);
        g.save();
        g.beginPath();
        g.moveTo(0, H);
        dp.forEach(function (q) {
          g.lineTo(q[0], q[1]);
        });
        g.lineTo(W, H);
        g.closePath();
        g.clip();
        var dg = g.createLinearGradient(0, dbase - damp, 0, dbase + H * 0.12);
        dg.addColorStop(0, rgb(mix(dc, T.glow, nt ? 0.06 : 0.3)));
        dg.addColorStop(0.5, rgb(dc));
        dg.addColorStop(1, rgb(mix(dc, sd, 0.5)));
        g.fillStyle = dg;
        g.fillRect(0, 0, W, H);
        var sh = g.createLinearGradient(sx, 0, sx > W / 2 ? 0 : W, 0);
        sh.addColorStop(0, 'rgba(0,0,0,0)');
        sh.addColorStop(1, 'rgba(0,0,0,' + (0.16 + dt * 0.14) + ')');
        g.fillStyle = sh;
        g.fillRect(0, 0, W, H);
        g.restore();
      }
    } else if (kind === 'grass') {
      layer(hy + H * 0.012, H * 0.2, peaks(3.4, 5.1), mix(T.far, T.haze, 0.4), 0, 0.75);
      layer(hy + H * 0.02, H * 0.11, peaks(4.6, 8.3), mix(T.far, T.haze, 0.15), 0, 0.7);
      mist(hy + H * 0.01, 22, 0.5);
      var gc = nt
        ? [
            [40, 62, 84],
            [8, 16, 20],
          ]
        : tone === 'dusk'
          ? [
              [176, 158, 78],
              [44, 46, 20],
            ]
          : tone === 'dawn'
            ? [
                [160, 180, 116],
                [34, 60, 36],
              ]
            : tone === 'snow'
              ? [
                  [226, 232, 236],
                  [120, 132, 140],
                ]
              : [
                  [142, 190, 98],
                  [28, 78, 34],
                ];
      for (L = 0; L < 4; L++) {
        pts = layer(
          hy + H * (0.035 + L * L * 0.036),
          H * (0.03 + L * 0.03),
          hills(0.9 + L * 0.5, L * 9.1 + 1),
          mix(mix(gc[0], T.haze, 0.4 - L * 0.1), gc[1], Math.pow(L / 3, 1.5)),
          0,
          0.3 - L * 0.08,
        );
        if (L === 0) {
          for (i = 0; i < 4; i++) {
            var yx = W * (0.12 + R() * 0.76),
              yq = pts[Math.round(yx / 4)][1] + 12;
            g.fillStyle = 'rgba(250,248,240,.96)';
            g.beginPath();
            g.moveTo(yx - 9, yq);
            g.lineTo(yx - 9, yq - 5);
            g.quadraticCurveTo(yx, yq - 14, yx + 9, yq - 5);
            g.lineTo(yx + 9, yq);
            g.closePath();
            g.fill();
          }
        }
        if (L === 1) {
          for (i = 0; i < 5; i++) {
            var hcx = W * (0.1 + R() * 0.8),
              hn = 8 + Math.floor(R() * 16);
            for (k = 0; k < hn; k++) {
              var hx = hcx + (R() + R() - 1) * 90,
                hq = pts[CW.clamp(Math.round(hx / 4), 0, pts.length - 1)][1] + 12 + R() * 34;
              g.fillStyle = R() < 0.65 ? 'rgba(250,250,246,.95)' : 'rgba(70,48,30,.9)';
              g.beginPath();
              g.ellipse(hx, hq, 3.4, 2.2, 0, 0, 6.2832);
              g.fill();
            }
          }
        }
      }
      for (i = 0; i < 900; i++) {
        var gx = R() * W,
          gd = R() * R(),
          gy = H - gd * H * 0.17,
          gh = (10 + R() * 26) * (1 - gd * 0.5);
        g.strokeStyle = R() < 0.5 ? rgb(mix(gc[1], gc[0], 0.55), 0.5) : rgb(gc[1], 0.75);
        g.lineWidth = 1.6;
        g.beginPath();
        g.moveTo(gx, gy);
        g.quadraticCurveTo(gx + 3, gy - gh * 0.6, gx + 9, gy - gh);
        g.stroke();
      }
    } else {
      var NL = kind === 'river' ? 5 : 6;
      for (L = 0; L < NL; L++) {
        var tt = L / (NL - 1),
          nearL = L >= NL - 2,
          lb,
          la;
        c0 = mix(mix(T.far, T.haze, 0.42 - tt * 0.3), T.near, Math.pow(tt, 1.25));
        if (kind === 'river') {
          lb = nearL ? hy + H * 0.3 : hy + (L - 1) * H * 0.012;
          la = nearL ? H * 0.56 : H * (0.36 - L * 0.06);
        } else {
          lb = H * PK[L][0];
          la = H * PK[L][1];
        }
        if (kind === 'river' && L === NL - 2) water(hy);
        pts = layer(
          lb,
          la,
          peaks(
            kind === 'river' ? 1.7 + L * 0.8 : PK[L][2],
            L * 13.3 + 1.7,
            kind === 'river' ? (nearL ? 1.5 : 0) : L === NL - 1 ? 1.6 : 0,
          ),
          c0,
          L >= NL - 3 ? 5 + L * 2.6 : 0,
          0.62 - tt * 0.36,
        );
        if (o.fall && L === NL - 3) {
          var fx = 0,
            fy = H;
          pts.forEach(function (q) {
            if (q[0] > W * 0.3 && q[0] < W * 0.7 && q[1] < fy) {
              fy = q[1];
              fx = q[0];
            }
          });
          fy += 26;
          var fh = H * 0.27;
          g.lineCap = 'round';
          for (k = 0; k < 9; k++) {
            var fo = (k - 4) * 2.1,
              fa = 0.16 + 0.34 * (1 - Math.abs(k - 4) / 5),
              fg = g.createLinearGradient(0, fy, 0, fy + fh);
            fg.addColorStop(0, 'rgba(255,255,255,0)');
            fg.addColorStop(0.1, 'rgba(255,255,255,' + fa + ')');
            fg.addColorStop(0.82, 'rgba(255,255,255,' + fa * 0.9 + ')');
            fg.addColorStop(1, 'rgba(255,255,255,0)');
            g.strokeStyle = fg;
            g.lineWidth = 1.6 + R() * 2;
            g.beginPath();
            g.moveTo(fx + fo * 0.6, fy);
            g.bezierCurveTo(
              fx + fo * 0.8 + (R() - 0.5) * 4,
              fy + fh * 0.35,
              fx + fo * 1.6 + (R() - 0.5) * 6,
              fy + fh * 0.7,
              fx + fo * 2.6,
              fy + fh,
            );
            g.stroke();
          }
          blob(fx, fy + fh, 150, 46, [255, 255, 255], 0.5);
        }
        if (o.tower && L === NL - 2) {
          var tx0 = W * (kind === 'river' ? 0.16 : 0.24),
            tq = pts[Math.round(tx0 / 4)];
          tower(tx0, tq[1] + 6, 1.15, c0);
        }
        if (L < NL - 1)
          mist(
            kind === 'river' ? hy - H * 0.02 : H * (PK[L][0] + 0.03),
            30 + L * 5,
            (kind === 'river' && nearL ? 0.2 : 0.42) - tt * 0.18,
          );
      }
      if (o.boat && kind === 'river') {
        var ox = W * (0.42 + R() * 0.2),
          oy = hy + (H - hy) * 0.42,
          kk = 1.5;
        g.fillStyle = rgb(T.near, 0.92);
        g.beginPath();
        g.moveTo(ox - 34 * kk, oy - 4 * kk);
        g.quadraticCurveTo(ox, oy + 9 * kk, ox + 36 * kk, oy - 5 * kk);
        g.lineTo(ox + 26 * kk, oy + 3 * kk);
        g.lineTo(ox - 26 * kk, oy + 3 * kk);
        g.closePath();
        g.fill();
        g.beginPath();
        g.moveTo(ox - 2 * kk, oy - 4 * kk);
        g.lineTo(ox - 2 * kk, oy - 50 * kk);
        g.quadraticCurveTo(ox + 26 * kk, oy - 30 * kk, ox + 20 * kk, oy - 6 * kk);
        g.closePath();
        g.fill();
        g.fillStyle = rgb(T.near, 0.25);
        g.fillRect(ox - 30 * kk, oy + 5 * kk, 60 * kk, 3 * kk);
      }
    }
    if (tone === 'snow') {
      g.fillStyle = '#fff';
      for (i = 0; i < 520; i++) {
        g.globalAlpha = 0.3 + R() * 0.6;
        g.beginPath();
        g.arc(R() * W, R() * H, 0.8 + R() * 2.6, 0, 6.2832);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    /* 胶片的颗粒和暗角 */
    for (i = 0; i < 2600; i++) {
      g.fillStyle = R() < 0.5 ? 'rgba(255,255,255,.035)' : 'rgba(0,0,0,.045)';
      g.fillRect(R() * W, R() * H, 1.6, 1.6);
    }
    var vg = g.createRadialGradient(W / 2, H / 2, H * 0.5, W / 2, H / 2, H * 1.08);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,' + (nt ? 0.5 : 0.3) + ')');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
  };
  CW.vista.sense = sense;

  /* ---------- 语文：诗词短片 ----------
     整页是一块画布：一句（或一联）一个镜头，有视频放视频，有图就缓缓推拉，都没有就现画一张远景；
     字幕、片头、片尾都画在画布上，所以放映什么样、录成视频文件就是什么样 */
  function normShot(l) {
    l = typeof l === 'string' ? { t: l } : l || {};
    return {
      t: CW.str(l.t || l.text, 60).trim(),
      say: CW.str(l.say, 60).trim(),
      note: CW.str(l.note || l.cn, 400),
      img: CW.str(l.img),
      audio: CW.str(l.audio),
      video: CW.str(l.video),
      imgPrompt: CW.str(l.imgPrompt, 600),
      videoPrompt: CW.str(l.videoPrompt, 600),
      ai: !!l.ai,
    };
  }
  function sayLine(o) {
    return o.say || o.t;
  }
  function sayTitle(p, title) {
    return CW.str(title) + '。' + (p.dynasty ? p.dynasty + '，' : '') + CW.str(p.author);
  }
  CW.def('pfilm', {
    name: '诗词短片',
    sub: ['语文'],
    ico: '影',
    bare: true,
    desc: '把一首诗拍成短片：一句一个实景镜头，字幕、朗诵、配乐自己走，还能录成视频文件',
    imgStyle:
      '写实摄影风格，电影感宽画幅构图，大场景远景，光影层次丰富，色彩自然厚重，纪录片质感；画面里不要出现任何文字、印章和水印，不要出现现代建筑、电线、公路和穿现代衣服的人',
    imgSize: '16:9',
    ai: '{"author":"作者","dynasty":"朝代","lines":[{"t":"一句或一联诗（原文，带标点）","note":"这一句的意思","imgPrompt":"这个镜头的实景画面：景别、景物、光线、天气，写具体","videoPrompt":"画面怎么动：镜头的运动和景物的动态"}],"about":"背景或主旨，一两句话","qs":[{"q":"赏析问题","a":"参考答案"}]}（诗题写在这一页的 title 里；绝句一句一个镜头，律诗和长诗一联一个镜头，一共 4–8 个镜头；原文必须和教材一致，一个字都不能错，拿不准的诗不要写；画面是实景，不要写地图）',
    fields: [
      { k: 'author', l: '作者', t: 'text' },
      { k: 'dynasty', l: '朝代', t: 'text' },
      {
        k: 'lines',
        l: '镜头（一句或一联一个）',
        t: 'list',
        row: 't',
        add: '加一个镜头',
        max: 16,
        of: [
          { k: 't', l: '诗句（字幕）', t: 'text' },
          { k: 'note', l: '这一句的意思', t: 'area', rows: 2 },
          {
            k: 'img',
            l: '画面（不放就沿用上一个镜头的；都不放就现画一张远景）',
            t: 'img',
            alt: function (o) {
              return '古诗「' + o.t + '」描绘的实景画面';
            },
          },
          { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 2 },
          { k: 'video', l: '视频（选填：先有画面再生成，画面就动起来了）', t: 'video', frame: 'img' },
          { k: 'videoPrompt', l: '镜头怎么动（给视频模型）', t: 'area', rows: 2 },
          { k: 'audio', l: '朗诵（不放就用浏览器朗读）', t: 'audio', say: sayLine, lang: 'zh', slow: 1 },
          { k: 'say', l: '朗读时怎么念（有多音字、通假字就写成同音的字；不填照诗句念）', t: 'text' },
        ],
      },
      {
        k: 'taudio',
        l: '片头朗诵：诗题和作者（不放就用浏览器朗读）',
        t: 'audio',
        say: function (o, sc) {
          return sayTitle(o, sc && sc.title);
        },
        lang: 'zh',
        slow: 1,
      },
      { k: 'bgm', l: '配乐（可选，请使用已获授权的音频）', t: 'audio' },
      {
        k: 'tone',
        l: '没有画面时，现画的远景用什么色调',
        t: 'sel',
        opts: [
          ['auto', '跟着诗句走'],
          ['dawn', '清晨'],
          ['day', '白天'],
          ['dusk', '黄昏'],
          ['night', '夜晚'],
          ['snow', '雪天'],
        ],
      },
      { k: 'full', l: '画面铺满整页（不留上下的电影黑边）', t: 'bool' },
      { k: 'about', l: '背景 / 主旨', t: 'area', rows: 3 },
      { k: 'qs', l: '赏析问题', t: 'list', row: 'q', add: '加一个问题', of: QOF },
    ],
    presets: [
      {
        name: '《望庐山瀑布》',
        desc: '瀑布 · 紫烟 · 银河，带一张实景示例画面',
        title: '望庐山瀑布',
        p: {
          author: '李白',
          dynasty: '唐',
          lines: [
            {
              t: '日照香炉生紫烟，',
              note: '太阳照在香炉峰上，山间升起紫色的云烟。',
              img: 'b:lushan-1',
              ai: true,
              imgPrompt:
                '清晨的庐山香炉峰，阳光从侧面照在山峰上，山间升起淡紫色的云雾，近处是苍翠的松林，远处群山层叠',
              videoPrompt: '镜头缓缓向前推进，紫色的云雾在山间慢慢升腾流动，阳光一点点照亮山峰',
            },
            {
              t: '遥看瀑布挂前川。',
              note: '远远望去，瀑布像一匹白练挂在山前。',
              imgPrompt:
                '远景，高耸的青色山崖上一道白色瀑布垂直落下，像白绢挂在山前，山腰云雾缭绕，山下是幽深的山谷和树林',
              videoPrompt: '镜头缓慢横移，远处的瀑布静静垂落，山腰的云雾轻轻飘动',
            },
            {
              t: '飞流直下三千尺，',
              note: '瀑布从高高的山崖上飞泻而下，好像有三千尺长。',
              imgPrompt:
                '仰拍，巨大的瀑布从极高的悬崖顶端飞泻而下，水流湍急，水雾弥漫，阳光下水花闪亮，崖壁陡峭湿润',
              videoPrompt: '镜头自上而下跟着水流缓缓下摇，瀑布奔涌直下，水雾翻腾',
            },
            {
              t: '疑是银河落九天。',
              note: '让人以为是银河从天上落到了人间。',
              imgPrompt:
                '夜色初临，深蓝色的天空中银河横贯，银河的光带与山崖上的瀑布上下相接，仿佛银河从天上倾泻下来，山影深沉',
              videoPrompt: '镜头缓缓向上摇，从瀑布升到天上的银河，星光微微闪烁',
            },
          ],
          about: '李白游庐山时所作。前两句写远望，后两句用夸张和比喻，把瀑布写得雄奇壮丽。',
          qs: [
            {
              q: '「挂」字好在哪里？',
              a: '化动为静：瀑布本来是奔流的，远远看去却像一匹白布静静挂在山前。一个「挂」字写出了「遥看」时的样子。',
            },
            {
              q: '后两句用了哪些修辞手法？写出了瀑布的什么特点？',
              a: '夸张（三千尺）和比喻（把瀑布比作银河）。写出了瀑布又高又急、气势磅礴的特点，也表现了诗人丰富的想象。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var lines = CW.arr(typeof p.lines === 'string' ? p.lines.split(/\n+/) : p.lines)
        .map(normShot)
        .filter(function (l) {
          return l.t;
        })
        .slice(0, 16);
      return {
        author: CW.str(p.author, 20),
        dynasty: CW.str(p.dynasty, 10).replace(/[〔〕\[\]【】（）()代朝]/g, ''),
        tone: SKY[p.tone] ? p.tone : 'auto',
        lines: lines,
        bgm: CW.str(p.bgm),
        taudio: CW.str(p.taudio),
        music: p.music !== false,
        full: !!p.full,
        about: CW.str(p.about, 800),
        qs: QS(p),
      };
    },
    mount: function (host, p, env) {
      var n = p.lines.length;
      if (!n) {
        host.innerHTML = '<div class="cw-empty" style="padding-top:340px">还没有诗句</div>';
        return;
      }
      var W = 1600,
        H = 900,
        BAR = p.full ? 0 : 66,
        LOW = BAR || 58,
        FADE = 1.3,
        title = CW.str(env.title),
        hasNote = p.lines.some(function (l) {
          return l.note;
        });
      var st = {
          mode: 'view',
          phase: 'idle',
          i: 0,
          prev: -1,
          ts: 0,
          tl: 0,
          tp: 0,
          tf: -9,
          dirty: 1,
          play: false,
          music: p.music,
          note: false,
          tok: 0,
          shown: {},
          step: 0.3,
          rec: null,
          rows: [],
          last: 0,
        },
        A = { t: 1, e: 0, s: 0 };
      var w = el(
        'div',
        'cw-film',
        '<div class="cw-film-cv"></div><button type="button" class="cw-film-big">' +
          CW.ICO.play +
          '<span>播放短片</span></button><div class="cw-film-bar"></div><div class="cw-poem-side cw-scroll"></div><div class="cw-film-rec"></div>',
        host,
      );
      var cv = CW.canvas(w.firstChild, W, H, env),
        big = w.querySelector('.cw-film-big'),
        bar = w.querySelector('.cw-film-bar'),
        side = w.querySelector('.cw-poem-side'),
        recEl = w.querySelector('.cw-film-rec'),
        loop = null;
      function T() {
        return performance.now() / 1000;
      }
      function repaint() {
        st.dirty = 1;
        if (!loop || !loop.run) cv.paint();
      }
      side.innerHTML =
        '<div class="cw-ptitle">赏析</div>' +
        (p.about ? '<div class="cw-poem-about">' + CW.rich(p.about) + '</div>' : '');
      CW.qa(side, p.qs);

      /* 每个镜头的素材 */
      var M = p.lines.map(function (ln, i) {
        var m = { ai: ln.ai },
          u = ln.img && !(env.thumb && i) ? env.asset(ln.img) : '',
          v = ln.video && !env.thumb ? env.asset(ln.video) : '';
        if (u) {
          m.im = new Image();
          m.im.onload = repaint;
          m.im.onerror = function () {
            m.im = null;
            repaint();
          };
          m.im.src = u;
        }
        if (v) {
          m.v = document.createElement('video');
          m.v.muted = true;
          m.v.playsInline = true;
          m.v.setAttribute('playsinline', '');
          m.v.preload = 'auto';
          m.v.onloadeddata = repaint;
          m.v.onerror = function () {
            m.v = null;
            repaint();
          };
          m.v.src = v;
        }
        return m;
      });
      CW.own(env, function () {
        M.forEach(function (m) {
          if (m.v)
            try {
              m.v.pause();
              m.v.removeAttribute('src');
              m.v.load();
            } catch (e) {}
        });
      });
      function imgOf(m) {
        return m.im && m.im.complete && m.im.naturalWidth
          ? { el: m.im, w: m.im.naturalWidth, h: m.im.naturalHeight, ai: m.ai }
          : null;
      }
      var feel = [];
      p.lines.forEach(function (ln, i) {
        var o = sense(ln.t + ' ' + ln.imgPrompt),
          pv = feel[i - 1];
        if (!o.tone) o.tone = pv ? pv.tone : 'day';
        if (!o.kind) o.kind = pv ? pv.kind : 'peak';
        if (p.tone !== 'auto') o.tone = p.tone;
        o.seed = (i + 3) * 7919 + n * 131 + title.length * 17;
        feel.push(o);
      });
      function gen(i) {
        var kk = CW.clamp(cv.k || 1, 0.25, 1.25),
          c = document.createElement('canvas');
        c.width = Math.round(W * kk);
        c.height = Math.round(H * kk);
        var g = c.getContext('2d');
        g.scale(kk, kk);
        CW.vista(g, W, H, feel[i]);
        return c;
      }
      function src(i) {
        var m = M[i],
          r,
          j;
        if (m.v && m.v.readyState >= 2 && m.v.videoWidth)
          return { el: m.v, w: m.v.videoWidth, h: m.v.videoHeight, v: 1, ai: m.ai };
        if ((r = imgOf(m))) return r;
        if (
          M.some(function (x) {
            return x.im || x.v;
          })
        ) {
          for (j = i - 1; j >= 0; j--) if ((r = imgOf(M[j]))) return r;
          for (j = i + 1; j < n; j++) if ((r = imgOf(M[j]))) return r;
          return null;
        }
        if (!m.gen) m.gen = gen(i);
        return { el: m.gen, w: m.gen.width, h: m.gen.height };
      }
      function dur(i) {
        return Math.max(5.4, 2.6 + Array.from(p.lines[i].t).length * 0.34);
      }
      function vplay(i) {
        M.forEach(function (m, k) {
          if (!m.v) return;
          try {
            if (k === i) {
              m.v.currentTime = 0;
              var d = m.v.duration;
              m.v.playbackRate = d && isFinite(d) ? CW.clamp(d / dur(i), 0.5, 1) : 1;
              var pr = m.v.play();
              if (pr && pr.catch) pr.catch(function () {});
            } else if (k !== st.prev || i < 0) m.v.pause();
          } catch (e) {}
        });
      }
      function goShot(i, roll) {
        var now = T();
        if (i !== st.i) {
          st.prev = st.i;
          st.tp = st.ts;
          st.tf = now;
        }
        st.i = i;
        st.ts = st.tl = now;
        st.dirty = 1;
        if (roll) vplay(i);
      }

      /* ---- 画一帧 ---- */
      function ease(u) {
        u = CW.clamp(u, 0, 1);
        return u * u * (3 - 2 * u);
      }
      function drawM(g, s, i, t, a) {
        var u = CW.clamp(t / 16, 0, 1),
          k = i % 4,
          z,
          dx = 0,
          dy = 0;
        u = 1 - (1 - u) * (1 - u);
        if (s.v) z = 1 + 0.035 * u;
        else if (k === 0) {
          z = 1.05 + 0.11 * u;
          dx = 0.012 * u;
          dy = -0.008 * u;
        } else if (k === 1) {
          z = 1.13;
          dx = 0.032 - 0.064 * u;
        } else if (k === 2) {
          z = 1.17 - 0.11 * u;
          dx = -0.01 * u;
          dy = 0.006 * u;
        } else {
          z = 1.12;
          dy = -0.03 + 0.06 * u;
        }
        var sc = Math.max(W / s.w, H / s.h) * z,
          dw = s.w * sc,
          dh = s.h * sc;
        g.globalAlpha = a;
        try {
          g.drawImage(s.el, (W - dw) / 2 + dx * W, (H - dh) / 2 + dy * H, dw, dh);
        } catch (e) {}
        g.globalAlpha = 1;
      }
      function shadow(g, size) {
        g.shadowColor = 'rgba(0,0,0,.72)';
        g.shadowBlur = size * 0.3;
        g.shadowOffsetY = 2;
      }
      function noShadow(g) {
        g.shadowColor = 'transparent';
        g.shadowBlur = 0;
        g.shadowOffsetY = 0;
      }
      function spaced(g, s, cx, cy, font, sp) {
        var cs = Array.from(s),
          wd = [],
          tot = 0,
          j,
          x;
        g.font = font;
        g.textBaseline = 'middle';
        g.textAlign = 'left';
        for (j = 0; j < cs.length; j++) {
          wd[j] = g.measureText(cs[j]).width;
          tot += wd[j] + (j ? sp : 0);
        }
        x = cx - tot / 2;
        for (j = 0; j < cs.length; j++) {
          g.fillText(cs[j], x, cy);
          x += wd[j] + sp;
        }
        return tot;
      }
      /* 一行诗：rt 是这一行已经出现了几秒（一个字一个字浮出来），mask 是背诵时只留第一个字 */
      function drawLine(g, s, cx, cy, size, rt, a, mask) {
        if (a <= 0.004) return;
        var cs = Array.from(s),
          sp = size * 0.13,
          wd = [],
          tot = 0,
          j,
          last = cs.length - 1,
          x;
        g.font = size + 'px ' + KAI;
        g.textBaseline = 'middle';
        g.textAlign = 'left';
        for (j = 0; j < cs.length; j++)
          wd[j] = PU.test(cs[j]) ? size * 0.56 : Math.max(size * 0.92, g.measureText(cs[j]).width);
        while (last > 0 && PU.test(cs[last])) last--;
        for (j = 0; j <= last; j++) tot += wd[j] + (j ? sp : 0);
        x = cx - tot / 2;
        shadow(g, size);
        for (j = 0; j < cs.length; j++) {
          var pu = PU.test(cs[j]),
            r = CW.clamp((rt - j * st.step) / 0.45, 0, 1);
          if (r > 0.004) {
            if (mask && j > 0 && !pu) {
              noShadow(g);
              g.fillStyle = 'rgba(255,255,255,' + 0.24 * r * a + ')';
              CW.G.rr(g, x + size * 0.06, cy - size * 0.44, wd[j] - size * 0.12, size * 0.88, size * 0.16);
              g.fill();
              shadow(g, size);
            } else {
              g.fillStyle = 'rgba(255,255,255,' + (pu ? 0.74 : 1) * r * a + ')';
              g.fillText(cs[j], x, cy + (1 - r) * 9);
            }
          }
          x += wd[j] + sp;
        }
        noShadow(g);
      }
      /* 一句太长（古文里常有）就折成两行：在最靠近中间的标点后面断开 */
      function rowsOf(t) {
        var cs = Array.from(t),
          best = -1,
          j;
        if (cs.length <= 24) return [t];
        for (j = 4; j < cs.length - 4; j++)
          if (
            PU.test(cs[j]) &&
            (best < 0 || Math.abs(j + 1 - cs.length / 2) < Math.abs(best + 1 - cs.length / 2))
          )
            best = j;
        if (best < 0) best = Math.floor(cs.length / 2) - 1;
        return [cs.slice(0, best + 1).join(''), cs.slice(best + 1).join('')];
      }
      function wrap(g, s, max) {
        var out = [],
          cur = '';
        Array.from(s).forEach(function (c) {
          if (g.measureText(cur + c).width > max && cur) {
            out.push(cur);
            cur = c;
          } else cur += c;
        });
        if (cur) out.push(cur);
        return out.slice(0, 2);
      }
      function drawTitle(g, a) {
        if (a <= 0.004) return;
        var cs = Array.from(title),
          L = cs.length,
          size = Math.min(
            L <= 3 ? 168 : L <= 5 ? 146 : L <= 7 ? 122 : L <= 10 ? 98 : 78,
            Math.floor(1420 / (L * 1.2)),
          ),
          cy = H * 0.415;
        g.globalAlpha = a;
        shadow(g, size * 0.5);
        g.fillStyle = '#fff';
        spaced(g, title, W / 2, cy, size + 'px ' + XING, size * 0.2);
        noShadow(g);
        g.fillStyle = '#e2c07a';
        g.fillRect(W / 2 - 70 * a, cy + size * 0.5 + 34, 140 * a, 2.5);
        if (p.author) {
          var by = (p.dynasty ? '〔' + p.dynasty + '〕' : '') + p.author,
            yy = cy + size * 0.5 + 86,
            seal = p.dynasty ? 46 : 0;
          shadow(g, 30);
          g.fillStyle = 'rgba(255,255,255,.94)';
          var tw = spaced(g, by, W / 2 - seal / 2 - (seal ? 8 : 0), yy, '34px ' + SONG, 9);
          noShadow(g);
          if (seal) {
            var sx0 = W / 2 - seal / 2 - 8 + tw / 2 + 18;
            g.fillStyle = '#c23a2e';
            CW.G.rr(g, sx0, yy - seal / 2, seal, seal, 9);
            g.fill();
            g.fillStyle = '#fff';
            g.font = '30px ' + KAI;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(Array.from(p.author)[0], sx0 + seal / 2, yy + 1);
          }
        }
        g.globalAlpha = 1;
      }
      function drawEnd(g, a, mask) {
        if (a <= 0.004) {
          st.rows = [];
          return;
        }
        var long = 4;
        p.lines.forEach(function (l) {
          long = Math.max(long, Array.from(l.t).length);
        });
        var headH = 132,
          room = H - 2 * LOW - 36 - headH,
          size = Math.min(
            n <= 4 ? 60 : n <= 6 ? 52 : n <= 8 ? 46 : 40,
            Math.floor(1260 / (long * 1.08)),
            Math.floor(room / n / 1.5),
          ),
          gap = Math.min(size * 1.6, room / n),
          total = headH + n * gap,
          y0 = LOW + (H - 2 * LOW - total) / 2 + 14;
        g.globalAlpha = a;
        shadow(g, 40);
        g.fillStyle = '#fff';
        spaced(g, title, W / 2, y0 + 22, '50px ' + XING, 12);
        g.fillStyle = 'rgba(255,255,255,.82)';
        if (p.author)
          spaced(g, (p.dynasty ? '〔' + p.dynasty + '〕' : '') + p.author, W / 2, y0 + 76, '25px ' + SONG, 7);
        noShadow(g);
        g.globalAlpha = 1;
        st.rows = [];
        p.lines.forEach(function (l, i) {
          var cy = y0 + headH + gap * (i + 0.5);
          st.rows.push([cy - gap / 2, cy + gap / 2]);
          drawLine(g, l.t, W / 2, cy, size, 99, a, mask && !st.shown[i]);
        });
      }
      function tag(g, s) {
        g.font = '15px ' + CW.FONT;
        var tw = g.measureText(s).width;
        g.fillStyle = 'rgba(0,0,0,.4)';
        CW.G.rr(g, 22, BAR + 18, tw + 24, 30, 15);
        g.fill();
        g.fillStyle = 'rgba(255,255,255,.88)';
        g.textBaseline = 'middle';
        g.textAlign = 'left';
        g.fillText(s, 34, BAR + 33.5);
      }
      cv.draw = function (g) {
        var now = T(),
          dt = Math.min(0.1, st.last ? now - st.last : 0),
          i = st.i,
          cur = src(i),
          ft = now - st.tf,
          view = st.mode === 'view',
          kt = view && st.phase === 'idle' ? 0 : now - st.ts;
        st.last = now;
        function to(c, tg, sp) {
          var d = tg - c,
            m = dt * sp;
          return Math.abs(d) <= m ? tg : c + (d > 0 ? m : -m);
        }
        A.t = to(A.t, view && (st.phase === 'idle' || st.phase === 'title') ? 1 : 0, 1.3);
        A.e = to(A.e, st.mode === 'rec' || (view && st.phase === 'end') ? 1 : 0, 1.1);
        A.s = to(A.s, st.mode === 'line' || (view && st.phase === 'shot') ? 1 : 0, 2.6);
        g.fillStyle = '#0b0c0f';
        g.fillRect(0, 0, W, H);
        if (st.prev >= 0 && ft < FADE) {
          var pv = src(st.prev);
          if (pv) drawM(g, pv, st.prev, now - st.tp, 1);
          if (cur) drawM(g, cur, i, kt, ease(ft / FADE));
        } else if (cur) drawM(g, cur, i, kt, 1);
        var lg = g.createLinearGradient(0, H * 0.5, 0, H - BAR);
        lg.addColorStop(0, 'rgba(0,0,0,0)');
        lg.addColorStop(1, 'rgba(0,0,0,.62)');
        g.fillStyle = lg;
        g.fillRect(0, H * 0.5, W, H * 0.5);
        var veil = Math.max(A.t * 0.3, A.e * 0.64);
        if (veil > 0.004) {
          g.fillStyle = 'rgba(6,8,12,' + veil + ')';
          g.fillRect(0, 0, W, H);
        }
        if (A.s > 0.004 && A.e < 0.6) {
          var ln = p.lines[i],
            rows = rowsOf(ln.t),
            long = 1;
          rows.forEach(function (r) {
            long = Math.max(long, Array.from(r).length);
          });
          var size = CW.clamp(Math.floor(1340 / (long * 1.08)), 30, 66),
            note = st.note && ln.note && st.mode !== 'rec',
            sy = H - LOW - (note ? 126 : 84),
            sa = A.s * (1 - A.e),
            rt = st.mode === 'line' ? 99 : now - st.tl - 0.5,
            used = 0;
          rows.forEach(function (r, k) {
            drawLine(
              g,
              r,
              W / 2,
              sy - (rows.length - 1 - k) * size * 1.34,
              size,
              rt - used * st.step,
              sa,
              false,
            );
            used += Array.from(r).length;
          });
          if (note) {
            g.font = '27px ' + CW.FONT;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            shadow(g, 27);
            g.fillStyle =
              'rgba(255,255,255,' +
              0.9 * sa * (st.mode === 'line' ? 1 : CW.clamp(now - st.tl - 0.8, 0, 1)) +
              ')';
            wrap(g, ln.note, 1320).forEach(function (x, k, arr) {
              g.fillText(x, W / 2, sy + size * 0.5 + 38 + k * 36 - (arr.length - 1) * 10);
            });
            noShadow(g);
          }
        }
        drawTitle(g, A.t);
        drawEnd(g, A.e, st.mode === 'rec');
        if (cur && cur.ai) tag(g, cur.v ? 'AI 生成' : '示意图 · AI 生成');
        if (BAR) {
          g.fillStyle = '#000';
          g.fillRect(0, 0, W, BAR);
          g.fillRect(0, H - BAR, W, BAR);
        }
        if (!st.rec && (st.mode === 'line' || (view && st.phase === 'shot'))) {
          var pw = (W - 96 - (n - 1) * 6) / n;
          for (var k = 0; k < n; k++) {
            var px = 48 + k * (pw + 6),
              f = k < i ? 1 : k > i ? 0 : st.mode === 'line' ? 1 : CW.clamp((now - st.tl) / dur(i), 0, 1);
            g.fillStyle = 'rgba(255,255,255,.2)';
            g.fillRect(px, H - BAR - 4, pw, 3);
            if (f) {
              g.fillStyle = 'rgba(255,255,255,.92)';
              g.fillRect(px, H - BAR - 4, pw * f, 3);
            }
          }
        }
      };

      /* ---- 配乐 ---- */
      var bgmA = null;
      function tap(a) {
        if (!CW._tap || !CW._ac || !a) return;
        try {
          if (!a._src) {
            a._src = CW._ac.createMediaElementSource(a);
            a._src.connect(CW._ac.destination);
          }
          a._src.connect(CW._tap);
        } catch (e) {}
      }
      function music(on) {
        var u = p.bgm ? env.asset(p.bgm) : '';
        if (u) {
          if (on) {
            if (!bgmA) {
              bgmA = new Audio(u);
              bgmA.loop = true;
              bgmA.volume = 0.34;
            }
            tap(bgmA);
            var pr = bgmA.play();
            if (pr && pr.catch) pr.catch(function () {});
          } else if (bgmA) bgmA.pause();
        }
      }
      CW.own(env, function () {
        if (bgmA)
          try {
            bgmA.pause();
          } catch (e) {}
      });

      /* ---- 放映 ---- */
      function say(o, next) {
        if (st.rec && !(o.audio && env.asset(o.audio))) {
          CW.after(env, 700 + Array.from(o.text).length * 330, next);
          return;
        }
        CW.sayThen(env, o, next);
        if (st.rec && env.speaking) tap(env.speaking.audio);
      }
      function shot(i, tok) {
        if (tok !== st.tok) return;
        if (i >= n) {
          st.phase = 'end';
          st.play = false;
          st.dirty = 1;
          ui();
          CW.after(env, st.rec ? 5200 : 3800, function () {
            if (tok !== st.tok) return;
            if (st.rec) recStop(true);
            else music(false);
          });
          return;
        }
        var keep = (st.phase === 'title' && i === 0) || (st.phase === 'shot' && i === st.i);
        st.phase = 'shot';
        if (keep) vplay(i);
        else goShot(i, true);
        st.tl = T();
        st.step = 0.3;
        st.dirty = 1;
        var ln = p.lines[i],
          t0 = Date.now();
        say({ text: sayLine(ln), lang: 'zh', audio: ln.audio, rate: 0.78 }, function () {
          if (tok !== st.tok) return;
          CW.after(env, Math.max(1500, dur(i) * 1000 - (Date.now() - t0)), function () {
            shot(i + 1, tok);
          });
        });
        var sp = env.speaking && env.speaking.audio;
        if (sp) {
          var fit = function () {
            if (sp.duration && isFinite(sp.duration))
              st.step = CW.clamp((sp.duration * 0.86) / Math.max(1, Array.from(ln.t).length), 0.12, 0.6);
          };
          fit();
          sp.addEventListener('loadedmetadata', fit);
        }
      }
      function pause() {
        st.tok++;
        st.play = false;
        CW.hush(env);
        vplay(-1);
        music(false);
        ui();
      }
      function play() {
        if (st.play) {
          pause();
          return;
        }
        var tok = ++st.tok;
        st.play = true;
        music(st.music);
        if (st.phase === 'shot') {
          ui();
          shot(st.i, tok);
          return;
        }
        st.phase = 'title';
        goShot(0);
        vplay(-1);
        ui();
        CW.after(env, 900, function () {
          if (tok !== st.tok) return;
          say({ text: sayTitle(p, title), lang: 'zh', audio: p.taudio, rate: 0.8 }, function () {
            if (tok !== st.tok) return;
            CW.after(env, 800, function () {
              shot(0, tok);
            });
          });
        });
      }
      function pick(i) {
        if (i === st.i) {
          st.tl = T();
          st.dirty = 1;
          vplay(i);
        } else goShot(i, true);
        CW.speak(env, { text: sayLine(p.lines[i]), lang: 'zh', audio: p.lines[i].audio, rate: 0.8 });
      }
      function setMode(v) {
        if (st.rec) recStop(false);
        st.tok++;
        st.play = false;
        CW.hush(env);
        vplay(-1);
        music(false);
        st.mode = v;
        st.shown = {};
        if (v === 'view') {
          st.phase = 'idle';
          goShot(0);
        } else if (v === 'line') {
          st.phase = 'shot';
          st.note = true;
          goShot(st.i);
        }
        st.dirty = 1;
        ui();
      }
      function ui() {
        bar.innerHTML = '';
        CW.seg(
          bar,
          [
            ['view', '欣赏'],
            ['line', '逐句'],
            ['rec', '背诵'],
          ],
          st.mode,
          setMode,
        );
        if (st.mode === 'view') {
          CW.btn(
            bar,
            (st.play ? CW.ICO.pause : CW.ICO.play) +
              '<span>' +
              (st.play
                ? '暂停'
                : st.phase === 'shot'
                  ? '接着放'
                  : st.phase === 'end'
                    ? '再放一遍'
                    : '播放短片') +
              '</span>',
            play,
            'pri',
          );
          if (st.phase === 'shot' || st.phase === 'title')
            CW.btn(bar, CW.ICO.reset + '<span>从头</span>', function () {
              setMode('view');
              play();
            });
        }
        if (st.mode === 'line') {
          CW.btn(bar, CW.ICO.prev, function () {
            pick(Math.max(0, st.i - 1));
          });
          CW.btn(bar, CW.ICO.next, function () {
            pick(Math.min(n - 1, st.i + 1));
          });
          CW.btn(bar, CW.ICO.sound + '<span>读这一句</span>', function () {
            pick(st.i);
          });
        }
        if (st.mode === 'rec') {
          CW.btn(bar, '全部显示', function () {
            p.lines.forEach(function (l, k) {
              st.shown[k] = 1;
            });
            repaint();
          });
          CW.btn(bar, CW.ICO.reset + '<span>再来一次</span>', function () {
            st.shown = {};
            repaint();
          });
        }
        if (hasNote && st.mode !== 'rec')
          CW.btn(
            bar,
            '译文',
            function (b) {
              st.note = !st.note;
              b.classList.toggle('on', st.note);
              repaint();
            },
            st.note ? 'on' : '',
          );
        CW.btn(
          bar,
          '配乐',
          function (b) {
            st.music = !st.music;
            b.classList.toggle('on', st.music);
            if (st.play) music(st.music);
          },
          st.music ? 'on' : '',
        );
        if (p.about || p.qs.length)
          CW.btn(
            bar,
            '赏析',
            function (b) {
              b.classList.toggle('on', side.classList.toggle('on'));
            },
            side.classList.contains('on') ? 'on' : '',
          );
        if (st.mode === 'view' && canRec())
          CW.btn(bar, '<i class="cw-film-dot"></i><span>录成视频</span>', function () {
            rec();
          });
        big.style.display = st.mode === 'view' && !st.play && st.phase === 'idle' ? '' : 'none';
        w.classList.toggle('playing', st.play);
      }
      var hotT = 0;
      CW.on(env, w, 'pointermove', function () {
        w.classList.add('hot');
        clearTimeout(hotT);
        hotT = setTimeout(function () {
          w.classList.remove('hot');
        }, 2600);
      });
      CW.own(env, function () {
        clearTimeout(hotT);
      });
      CW.on(env, big, 'click', function () {
        play();
      });
      CW.on(env, cv.el, 'click', function (e) {
        var q = cv.pos(e);
        if (st.mode === 'rec') {
          st.rows.forEach(function (r, k) {
            if (q.y >= r[0] && q.y < r[1]) st.shown[k] = !st.shown[k];
          });
          repaint();
        } else if (st.mode === 'line') {
          if (q.x < W * 0.3) pick(Math.max(0, st.i - 1));
          else if (q.x > W * 0.7) pick(Math.min(n - 1, st.i + 1));
          else pick(st.i);
        } else if (!st.rec) play();
      });

      /* ---- 录成视频文件：把画布和声音一起录下来 ---- */
      function canRec() {
        return !env.thumb && !!(cv.el.captureStream && window.MediaRecorder);
      }
      /* MP4 只认 H.264 + AAC 的（到处都能放）；浏览器录不了这种就录 WebM */
      function recMimes() {
        return [
          'video/mp4;codecs=avc1.640028,mp4a.40.2',
          'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
          'video/webm;codecs=vp9,opus',
          'video/webm;codecs=vp8,opus',
          'video/webm',
        ].filter(function (m) {
          try {
            return MediaRecorder.isTypeSupported(m);
          } catch (e) {
            return false;
          }
        });
      }
      function recUI(msg) {
        recEl.innerHTML = msg || '';
        recEl.style.display = msg ? '' : 'none';
      }
      function recStop(save) {
        var r = st.rec;
        if (!r) return;
        st.rec = null;
        clearInterval(r.tm);
        r.save = save;
        try {
          if (r.mr.state !== 'inactive') r.mr.stop();
        } catch (e) {}
        cv.fit = r.fit;
        cv.fit();
        CW._tap = null;
        w.classList.remove('recording');
        st.dirty = 1;
        if (save) music(false);
        if (!save) {
          st.tok++;
          st.play = false;
          CW.hush(env);
          vplay(-1);
          music(false);
          st.phase = 'idle';
          goShot(0);
          recUI('');
          ui();
        }
      }
      function rec() {
        if (st.rec) {
          recStop(false);
          return;
        }
        setMode('view');
        var AC = window.AudioContext || window.webkitAudioContext,
          mime = '',
          r = { chunks: [], fit: cv.fit, t0: Date.now() },
          stream,
          noVoice = p.lines.some(function (l) {
            return !(l.audio && env.asset(l.audio));
          });
        try {
          cv.fit = function () {
            cv.k = 1.2;
            if (cv.el.width !== 1920 || cv.el.height !== 1080) {
              cv.el.width = 1920;
              cv.el.height = 1080;
            }
          };
          cv.fit();
          M.forEach(function (m) {
            m.gen = null;
          });
          stream = cv.el.captureStream(30);
          if (AC) {
            var ac = CW._ac || (CW._ac = new AC());
            if (ac.state === 'suspended') ac.resume();
            var dest = ac.createMediaStreamDestination();
            CW._tap = ac.createDynamicsCompressor();
            CW._tap.connect(dest);
            dest.stream.getAudioTracks().forEach(function (t) {
              stream.addTrack(t);
            });
          }
          recMimes().some(function (m) {
            try {
              r.mr = new MediaRecorder(stream, {
                mimeType: m,
                videoBitsPerSecond: 6000000,
                audioBitsPerSecond: 128000,
              });
              mime = m;
              return true;
            } catch (e) {
              return false;
            }
          });
          if (!r.mr) r.mr = new MediaRecorder(stream);
        } catch (e) {
          cv.fit = r.fit;
          cv.fit();
          CW._tap = null;
          recUI('<b>录不了</b><span>这个浏览器不支持把画面录成视频，换 Edge 或 Chrome 试试。</span>');
          CW.after(env, 4200, function () {
            recUI('');
          });
          return;
        }
        r.mr.ondataavailable = function (e) {
          if (e.data && e.data.size) r.chunks.push(e.data);
        };
        r.mr.onerror = function () {
          if (st.rec === r) {
            recStop(false);
            recUI('<b>录制出错了</b><span>换新版的 Edge 或 Chrome 再试一次。</span>');
            CW.after(env, 6000, function () {
              if (!st.rec) recUI('');
            });
          }
        };
        r.mr.onstop = function () {
          stream.getTracks().forEach(function (t) {
            try {
              t.stop();
            } catch (e) {}
          });
          if (!r.save || !r.chunks.length) return;
          var type = (r.mr.mimeType || mime || 'video/webm').split(';')[0],
            ext = /mp4/.test(type) ? 'mp4' : 'webm',
            blob = new Blob(r.chunks, { type: type }),
            name = (title || '诗词短片').replace(/[\\\/:*?"<>|]/g, '_') + '.' + ext;
          if (env.saveFile) env.saveFile(blob, name);
          else {
            var u = URL.createObjectURL(blob),
              a = document.createElement('a');
            a.href = u;
            a.download = name;
            document.body.appendChild(a);
            a.click();
            setTimeout(function () {
              a.remove();
              URL.revokeObjectURL(u);
            }, 5000);
          }
          recUI(
            '<b>录好了</b><span>' +
              E(name) +
              '（' +
              (blob.size / 1048576).toFixed(1) +
              ' MB）已经存到浏览器的下载文件夹。' +
              (ext === 'webm'
                ? '这个浏览器录出来的是 WebM 格式，想要 MP4 请用新版的 Edge 或 Chrome 录。'
                : '') +
              '</span>',
          );
          CW.after(env, 9000, function () {
            if (!st.rec) recUI('');
          });
        };
        st.rec = r;
        w.classList.add('recording');
        r.mr.start(1000);
        function tick() {
          var s = Math.floor((Date.now() - r.t0) / 1000);
          recUI(
            '<i></i><b>正在录制 ' +
              ('0' + Math.floor(s / 60)).slice(-2) +
              ':' +
              ('0' + (s % 60)).slice(-2) +
              '</b><span>放完会自动存成视频文件，这期间别切到别的窗口。' +
              (noVoice ? '没有配音素材的句子录不进朗读声。' : '') +
              '</span><button type="button" data-a="stop">不录了</button>',
          );
        }
        tick();
        r.tm = setInterval(tick, 1000);
        play();
      }
      CW.on(env, recEl, 'click', function (e) {
        if (e.target.closest('[data-a=stop]')) recStop(false);
      });
      CW.on(env, document, 'visibilitychange', function () {
        if (document.hidden && st.rec) {
          recStop(false);
          recUI('<b>录制停下了</b><span>录的时候不能切到别的窗口，请重新录一次。</span>');
          CW.after(env, 6000, function () {
            if (!st.rec) recUI('');
          });
        }
      });
      CW.own(env, function () {
        if (st.rec) recStop(false);
      });

      recUI('');
      ui();
      cv.paint();
      st.dirty = 0;
      function moving() {
        var now = T(),
          view = st.mode === 'view';
        if (
          st.play ||
          st.rec ||
          now - st.tf < FADE + 0.2 ||
          (!(view && st.phase === 'idle') && now - st.ts < 16.5)
        )
          return true;
        if (
          A.t !== (view && (st.phase === 'idle' || st.phase === 'title') ? 1 : 0) ||
          A.e !== (st.mode === 'rec' || (view && st.phase === 'end') ? 1 : 0) ||
          A.s !== (st.mode === 'line' || (view && st.phase === 'shot') ? 1 : 0)
        )
          return true;
        return M.some(function (m) {
          return m.v && !m.v.paused && !m.v.ended;
        });
      }
      loop = CW.loop(
        env,
        function () {
          if (st.dirty || moving()) {
            st.dirty = 0;
            cv.paint();
          } else st.last = 0;
        },
        true,
      );
      return {
        refit: function () {
          M.forEach(function (m) {
            m.gen = null;
          });
          st.dirty = 1;
        },
      };
    },
  });

  /* ---------- 英语：场景话题（语文的口语交际也能用） ----------
     一个情景三步走：看图说 → 练句型（句子里能替换的部分点一下就换）→ 做任务（两人一组，抽任务、计时） */
  function normTw(x) {
    x = typeof x === 'string' ? { w: x } : x || {};
    var wd = CW.str(x.w || x.word || x.en, 60).trim(),
      cn = CW.str(x.cn || x.zh, 60).trim();
    if (!cn && /[=＝]/.test(wd)) {
      var q = wd.split(/[=＝]/);
      wd = q[0].trim();
      cn = q.slice(1).join('=').trim();
    }
    return { w: wd, cn: cn, audio: CW.str(x.audio) };
  }
  /* 句型：一行一句，行首可以写「A:」「B:」；{选项1|选项2} 是能替换的部分，{=选项1|选项2} 跟着前一个空一起换（is / are 这类要配套的）。
     返回 [{ who, toks: [{ t } 或 { k 第几个空, opts, tie }] }] */
  function parsePat(s) {
    var k = 0;
    /* AI 有时把换行写成字面上的「\n」，或者把 A、B 两句挤在一行里：先掰开 */
    s = CW.str(s)
      .replace(/\\n/g, '\n')
      .replace(/([。？！.?!])\s*(?=[A-D甲乙丙丁]\s*[:：])/g, '$1\n');
    return s
      .split(/\n+/)
      .map(function (ln) {
        ln = ln.trim();
        if (!ln) return null;
        var who = '',
          m = ln.match(/^([A-Za-z][A-Za-z ]{0,11}|[一-龥]{1,4})\s*[:：]\s*/),
          toks = [];
        if (m) {
          who = m[1].trim();
          ln = ln.slice(m[0].length);
        }
        ln.split(/(\{[^{}]*\})/).forEach(function (seg) {
          if (!seg) return;
          if (seg.charAt(0) !== '{') {
            toks.push({ t: seg });
            return;
          }
          var body = seg.slice(1, -1),
            tie = body.charAt(0) === '=' && k > 0,
            opts = (tie ? body.slice(1) : body).split('|').map(function (x) {
              return x.trim();
            });
          if (!tie)
            opts = opts
              .map(function (x) {
                return x.replace(/^=+\s*/, '');
              })
              .filter(function (x, j, arr) {
                return x && arr.indexOf(x) === j;
              });
          if (opts.length) toks.push(tie ? { k: k - 1, opts: opts, tie: 1 } : { k: k++, opts: opts });
        });
        return { who: who, toks: toks };
      })
      .filter(Boolean);
  }
  function patSlots(L, all) {
    var out = [];
    L.forEach(function (l) {
      l.toks.forEach(function (t) {
        if (t.opts && (all || !t.tie)) out.push(t);
      });
    });
    return out;
  }
  function patText(L, sel) {
    return L.map(function (l) {
      return l.toks
        .map(function (t) {
          return t.t !== undefined ? t.t : t.opts[(sel[t.k] || 0) % t.opts.length];
        })
        .join('');
    });
  }
  var SLOT = ['#2f7ff0', '#e0762b', '#1d9a57', '#7a5af5'],
    DICE =
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="4"/><circle cx="9" cy="9" r="1.3" fill="currentColor"/><circle cx="15" cy="15" r="1.3" fill="currentColor"/><circle cx="15" cy="9" r="1.3" fill="currentColor"/><circle cx="9" cy="15" r="1.3" fill="currentColor"/></svg>';
  CW.def('topic', {
    name: '场景话题',
    sub: ['英语'],
    ico: '景',
    desc: '一张场景图带出一个话题：看图说、句型替换、两人对话任务，一页走完',
    imgStyle:
      '精致的现代插画风格，线条干净，配色明快温暖，有细节有层次，像优质英语教材里的情景插图；画面里不要出现任何文字、招牌字样和水印',
    imgSize: '4:3',
    ai: '{"lang":"en","scene":"情景：在哪里、谁和谁、做什么（中文一句话）","goals":["I can …（2–3 条学完能做到的事）"],"imgPrompt":"场景图的画面描述","qs":[{"q":"看图提问（英文）","a":"参考回答"}],"words":[{"w":"menu","cn":"菜单"}],"pats":[{"use":"这个句型用来做什么（中文）","en":"A: What would you like?\\nB: I\'d like {some noodles|a hamburger|some rice}, please.","cn":"A：你想吃点什么？\\nB：我想要{一些面条|一个汉堡|一些米饭}。"}],"tasks":[{"t":"情景任务的说明","a":"A 同学的角色和要做的事","b":"B 同学的角色和要做的事"}]}（8–12 个词、3–4 个句型、2–3 个任务；句型里能替换的部分写成 {选项1|选项2|选项3}，中文里按同样的顺序也写成 {…|…|…}，同一个句型里各个空的选项要能随意搭配；一问一答分成两行；用学生学过的词和句型自己编写，不要照抄教材课文；语文的口语交际把 lang 写成 "zh"，句子写在 en 里）',
    fields: [
      {
        k: 'lang',
        l: '语言',
        t: 'sel',
        opts: [
          ['en', '英语'],
          ['zh', '中文（口语交际）'],
        ],
      },
      { k: 'scene', l: '情景（在哪里、谁和谁、做什么）', t: 'text' },
      {
        k: 'img',
        l: '场景图',
        t: 'img',
        alt: function (o) {
          return o.scene;
        },
      },
      { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 2 },
      { k: 'video', l: '场景短视频（选填：有了就循环播放，代替场景图）', t: 'video', frame: 'img' },
      { k: 'goals', l: '学完能做到什么（一行一条）', t: 'lines' },
      { k: 'qs', l: '看图说：提问', t: 'list', row: 'q', add: '加一个问题', of: QOF },
      {
        k: 'words',
        l: '词汇',
        t: 'list',
        row: 'w',
        add: '加一个词',
        max: 16,
        of: [
          { k: 'w', l: '单词 / 短语', t: 'text' },
          { k: 'cn', l: '中文意思', t: 'text' },
          { k: 'audio', l: '发音（不放就用浏览器朗读）', t: 'audio', say: 'w' },
        ],
      },
      {
        k: 'pats',
        l: '句型',
        t: 'list',
        row: 'en',
        add: '加一个句型',
        max: 8,
        of: [
          { k: 'use', l: '用来做什么', t: 'text', ph: '如：点餐' },
          {
            k: 'en',
            l: '句子：能替换的部分写成 {选项1|选项2|选项3}；要跟着前一个空一起换的写成 {=选项1|选项2|选项3}；一问一答分两行写，行首写 A: 和 B:',
            t: 'area',
            rows: 3,
          },
          { k: 'cn', l: '中文（能替换的部分按同样的顺序、同样的写法）', t: 'area', rows: 3 },
        ],
      },
      {
        k: 'tasks',
        l: '情景任务（两人一组）',
        t: 'list',
        row: 't',
        add: '加一个任务',
        max: 8,
        of: [
          { k: 't', l: '情景', t: 'area', rows: 2 },
          { k: 'a', l: 'A 同学', t: 'area', rows: 2 },
          { k: 'b', l: 'B 同学', t: 'area', rows: 2 },
        ],
      },
    ],
    presets: [
      {
        name: '餐厅点餐 · At the Restaurant',
        desc: '一套 4 页：话题、对话、跟读、练习',
        title: 'At the Restaurant',
        p: {
          lang: 'en',
          scene: '周末，李华和妈妈来到一家餐厅，服务员过来请他们点餐',
          img: 'b:restaurant',
          ai: true,
          imgPrompt:
            '一家明亮整洁的家常餐厅里，一位系着围裙的年轻服务员拿着点菜本，微笑着站在餐桌旁；桌边坐着一个十三四岁的中学生和他的妈妈，正在看菜单点餐，桌上有茶壶、水杯和餐具',
          goals: [
            'I can name some food and drinks.',
            'I can order food politely with "I\'d like …".',
            'I can ask about the price and ask for the bill.',
          ],
          qs: [
            { q: 'Where are they?', a: 'They are in a restaurant.' },
            {
              q: 'Who is standing by the table? What is he or she doing?',
              a: 'A waiter / waitress. He / She is taking their order.',
            },
            { q: 'What would you like to eat in this restaurant?', a: "I'd like … （说说自己想吃的）" },
          ],
          words: [
            { w: 'menu', cn: '菜单' },
            { w: 'waiter / waitress', cn: '服务员' },
            { w: 'order', cn: '点菜' },
            { w: 'noodles', cn: '面条' },
            { w: 'dumplings', cn: '饺子' },
            { w: 'fried rice', cn: '炒饭' },
            { w: 'beef', cn: '牛肉' },
            { w: 'vegetables', cn: '蔬菜' },
            { w: 'orange juice', cn: '橙汁' },
            { w: 'a bowl of', cn: '一碗' },
            { w: 'delicious', cn: '美味的' },
            { w: 'bill', cn: '账单' },
          ],
          pats: [
            {
              use: '点餐',
              en: "A: What would you like to eat?\nB: I'd like {a bowl of beef noodles|some dumplings|a plate of fried rice}, please.",
              cn: 'A：你想吃点什么？\nB：我想要{一碗牛肉面|一些饺子|一盘炒饭}。',
            },
            {
              use: '点饮料',
              en: "A: Would you like something to drink?\nB: Yes, please. I'd like {a glass of orange juice|a cup of tea|some water}.",
              cn: 'A：你想喝点什么吗？\nB：好的。我想要{一杯橙汁|一杯茶|一些水}。',
            },
            {
              use: '说要多大份',
              en: 'A: What size would you like?\nB: A {small|medium|large} bowl, please.',
              cn: 'A：你要多大碗的？\nB：请给我{小|中|大}碗的。',
            },
            {
              use: '问价钱',
              en: "A: How much is it?\nB: It's {twenty-five|thirty-two|forty} yuan.",
              cn: 'A：一共多少钱？\nB：{二十五|三十二|四十}元。',
            },
          ],
          tasks: [
            {
              t: 'You are in a noodle restaurant.',
              a: 'You are the waiter. Greet the customer, take the order, and ask about the size.',
              b: 'You are the customer. Order a bowl of noodles and a drink.',
            },
            {
              t: "It's your friend's birthday. You are having dinner together.",
              a: 'You are the waiter. Tell the customers what is special today.',
              b: 'You are the customer. Order two dishes and a drink, then ask for the bill.',
            },
            {
              t: 'The food on the table is not what you ordered.',
              a: 'You are the customer. Politely tell the waiter about the problem.',
              b: 'You are the waiter. Say sorry and solve the problem.',
            },
          ],
        },
        more: [
          {
            type: 'dialog',
            title: 'Dialogue · May I take your order?',
            p: {
              scene: '在餐厅，服务员来为李华和妈妈点餐',
              roles: ['Waiter', 'Li Hua', 'Mum'],
              lines: [
                { r: 'Waiter', en: 'Good evening! Here is the menu.', cn: '晚上好！这是菜单。' },
                { r: 'Mum', en: 'Thank you.', cn: '谢谢。' },
                { r: 'Waiter', en: 'May I take your order now?', cn: '现在可以点餐了吗？' },
                {
                  r: 'Li Hua',
                  en: "Yes, please. I'd like a bowl of beef noodles.",
                  cn: '可以。我想要一碗牛肉面。',
                },
                { r: 'Waiter', en: 'What size would you like?', cn: '你要多大碗的？' },
                { r: 'Li Hua', en: "A large bowl, please. I'm really hungry.", cn: '大碗的。我真的很饿。' },
                {
                  r: 'Mum',
                  en: "And I'd like some dumplings and a plate of vegetables.",
                  cn: '我要一些饺子和一盘蔬菜。',
                },
                { r: 'Waiter', en: 'Would you like something to drink?', cn: '需要喝点什么吗？' },
                { r: 'Mum', en: 'Two glasses of orange juice, please.', cn: '请来两杯橙汁。' },
                { r: 'Waiter', en: 'OK. Your food will be ready soon.', cn: '好的，饭菜很快就好。' },
              ],
              img: 'b:restaurant',
              ai: true,
              imgPrompt:
                '一家明亮整洁的家常餐厅里，一位系着围裙的年轻服务员拿着点菜本，微笑着站在餐桌旁；桌边坐着一个十三四岁的中学生和他的妈妈，正在看菜单点餐，桌上有茶壶、水杯和餐具',
            },
          },
          {
            type: 'shadow',
            title: 'Read after me · 点餐用语',
            p: {
              lang: 'en',
              items: [
                { en: 'May I take your order?', cn: '可以点餐了吗？' },
                { en: "I'd like a bowl of beef noodles, please.", cn: '我想要一碗牛肉面。' },
                { en: 'What size would you like?', cn: '你要多大碗的？' },
                { en: 'Would you like something to drink?', cn: '你想喝点什么吗？' },
                { en: 'Could we have the bill, please?', cn: '请给我们账单好吗？' },
              ],
            },
          },
          {
            type: 'quiz',
            title: 'Practice · 当堂练',
            p: {
              qs: [
                {
                  stem: '— What would you like to eat?\n— ________ some dumplings, please.',
                  opts: ['I like', "I'd like", "I'm like", 'I likes'],
                  ans: 'B',
                  ana: "点餐时用 I'd like …（= I would like …）表示「我想要……」，比 I want 更礼貌。I like 是「我喜欢」。",
                },
                {
                  stem: "I'd like a ________ of noodles and a ________ of orange juice.",
                  opts: ['bowl; glass', 'glass; bowl', 'plate; bowl', 'cup; plate'],
                  ans: 'A',
                  ana: '面条用碗装：a bowl of noodles；果汁用玻璃杯装：a glass of orange juice。',
                },
                {
                  stem: "— ________ is the fried rice?\n— It's eighteen yuan.",
                  opts: ['How many', 'How much', 'How old', 'How often'],
                  ans: 'B',
                  ana: '问价钱用 How much。',
                },
                {
                  stem: '在餐厅想请服务员拿账单，下面哪一句最得体？',
                  opts: [
                    'Give me the bill!',
                    'I want money.',
                    'Could we have the bill, please?',
                    'How are you?',
                  ],
                  ans: 'C',
                  ana: '用 Could we …, please? 提出请求，语气礼貌。',
                },
              ],
            },
          },
        ],
      },
    ],
    norm: function (p) {
      return {
        lang: p.lang === 'zh' ? 'zh' : 'en',
        scene: CW.str(p.scene, 200),
        img: CW.str(p.img),
        video: CW.str(p.video),
        ai: !!p.ai,
        goals: CW.lines(p.goals).slice(0, 5),
        qs: QS(p),
        words: CW.arr(p.words)
          .map(normTw)
          .filter(function (x) {
            return x.w;
          })
          .slice(0, 16),
        pats: CW.arr(p.pats || p.patterns)
          .map(function (x) {
            x = typeof x === 'string' ? { en: x } : x || {};
            return {
              use: CW.str(x.use, 40),
              en: CW.str(x.en || x.t, 500).trim(),
              cn: CW.str(x.cn || x.zh, 500).trim(),
            };
          })
          .filter(function (x) {
            return x.en;
          })
          .slice(0, 8),
        tasks: CW.arr(p.tasks)
          .map(function (x) {
            x = typeof x === 'string' ? { t: x } : x || {};
            return { t: CW.str(x.t || x.scene, 300), a: CW.str(x.a, 300), b: CW.str(x.b, 300) };
          })
          .filter(function (x) {
            return x.t || x.a || x.b;
          })
          .slice(0, 8),
      };
    },
    mount: function (host, p, env) {
      var en = p.lang === 'en',
        tabs = [],
        st = {
          tab: '',
          pi: 0,
          sel: {},
          cn: true,
          ti: 0,
          tick: {},
          total: 120,
          left: 120,
          run: false,
          t0: 0,
          l0: 0,
          tok: 0,
          hint: false,
          wi: -1,
        };
      if (p.words.length || p.qs.length) tabs.push(['look', '看图说']);
      if (p.pats.length) tabs.push(['pat', '练句型']);
      if (p.tasks.length) tabs.push(['task', '做任务']);
      if (!tabs.length) {
        host.innerHTML = '<div class="cw-empty">还没有内容：在右边填上词汇、句型或者任务</div>';
        return;
      }
      st.tab = tabs[0][0];
      var w = el(
        'div',
        'cw-tp',
        '<div class="cw-col cw-tp-l"><div class="cw-panel cw-tp-scene"></div><div class="cw-panel cw-fill cw-tp-goal cw-scroll"></div></div><div class="cw-col cw-tp-r"><div class="cw-tp-top"></div><div class="cw-panel cw-fill cw-tp-main"></div></div>',
        host,
      );
      var sc = w.querySelector('.cw-tp-scene'),
        goal = w.querySelector('.cw-tp-goal'),
        top = w.querySelector('.cw-tp-top'),
        main = w.querySelector('.cw-tp-main');
      var v = p.video && !env.thumb ? env.asset(p.video) : '',
        u = p.img ? env.asset(p.img) : '',
        hasCn = p.words.some(function (x) {
          return x.cn;
        });
      sc.innerHTML =
        '<div class="cw-tp-pic">' +
        (v
          ? '<video src="' + E(v) + '" muted loop autoplay playsinline></video>'
          : u
            ? '<img src="' + E(u) + '" alt="" draggable="false">'
            : '<div class="cw-tp-art"><i></i><i></i><b>' + E(env.title || '') + '</b></div>') +
        ((v || u) && p.ai ? '<span class="cw-ai">' + (v ? '' : '示意图 · ') + 'AI 生成</span>' : '') +
        '</div>' +
        (p.scene ? '<div class="cw-tp-sc"><b>情景</b>' + E(p.scene) + '</div>' : '');
      if (p.goals.length)
        goal.innerHTML =
          '<div class="cw-ptitle">' +
          (en ? '学完这一页，我能 · I can…' : '学完这一页，我能……') +
          '</div>' +
          p.goals
            .map(function (s, i) {
              return (
                '<button type="button" class="cw-tp-g" data-g="' +
                i +
                '"><i>' +
                CW.ICO.check +
                '</i><span>' +
                E(s) +
                '</span></button>'
              );
            })
            .join('');
      else {
        goal.style.display = 'none';
        sc.classList.add('tall');
      }
      if (tabs.length > 1)
        CW.seg(
          top,
          tabs.map(function (t, i) {
            return [t[0], '<i>' + (i + 1) + '</i>' + t[1]];
          }),
          st.tab,
          function (x) {
            st.tab = x;
            draw();
          },
          'dark',
        );
      else top.style.display = 'none';
      function mmss(n) {
        return ('0' + Math.floor(n / 60)).slice(-2) + ':' + ('0' + (n % 60)).slice(-2);
      }
      function word(i, next) {
        st.wi = i;
        each(main.querySelectorAll('.cw-tp-w'), function (b, k) {
          b.classList.toggle('cur', k === i);
        });
        var x = p.words[i];
        if (next) CW.sayThen(env, { text: x.w, lang: p.lang, audio: x.audio, rate: en ? 0.82 : 0.9 }, next);
        else CW.speak(env, { text: x.w, lang: p.lang, audio: x.audio, rate: en ? 0.82 : 0.9 });
      }
      function look() {
        main.innerHTML =
          (p.qs.length ? '<div class="cw-tp-qs"></div>' : '') +
          (p.words.length
            ? '<div class="cw-tp-wh"><div class="cw-ptitle">' +
              (en ? '词汇 · Word bank' : '词语库') +
              '<small>点一个词，听一听、读一读</small></div><button type="button" class="cw-btn sm" data-a="all">' +
              CW.ICO.play +
              '<span>连起来读一遍</span></button>' +
              (hasCn
                ? '<button type="button" class="cw-btn sm' +
                  (st.cn ? ' on' : '') +
                  '" data-a="cn">中文</button>'
                : '') +
              '</div><div class="cw-tp-ws cw-scroll' +
              (st.cn ? '' : ' nocn') +
              (p.words.length > 12 ? ' c4' : '') +
              '">' +
              p.words
                .map(function (x, i) {
                  return (
                    '<button type="button" class="cw-tp-w' +
                    (en ? '' : ' zh') +
                    '" data-w="' +
                    i +
                    '"><b>' +
                    E(x.w) +
                    '</b><span>' +
                    E(x.cn) +
                    '</span></button>'
                  );
                })
                .join('') +
              '</div>'
            : '');
        if (p.qs.length)
          CW.qa(main.querySelector('.cw-tp-qs'), p.qs, en ? '看图说一说 · Look and say' : '看图说一说');
      }
      function pat() {
        var P = p.pats[st.pi],
          L = parsePat(P.en),
          C = parsePat(P.cn),
          sel = st.sel[st.pi] || (st.sel[st.pi] = {}),
          slots = patSlots(L),
          as = patSlots(L, 1),
          cs = patSlots(C, 1);
        var cnOK =
            cs.length === as.length &&
            cs.every(function (c, k) {
              return c.k === as[k].k && c.opts.length === as[k].opts.length;
            }),
          len = patText(L, sel).join(' ').length;
        var fs = en
          ? len > 96
            ? 31
            : len > 64
              ? 37
              : len > 38
                ? 44
                : 52
          : len > 44
            ? 32
            : len > 26
              ? 40
              : 50;
        main.innerHTML =
          '<div class="cw-tp-ph"><div class="cw-tp-pn">' +
          p.pats
            .map(function (x, i) {
              return (
                '<button type="button" data-p="' +
                i +
                '"' +
                (i === st.pi ? ' class="on"' : '') +
                '>' +
                (i + 1) +
                '</button>'
              );
            })
            .join('') +
          '</div>' +
          (P.use ? '<span class="cw-tp-use">' + E(P.use) + '</span>' : '') +
          '<span style="flex:1"></span>' +
          (P.cn
            ? '<button type="button" class="cw-btn sm' + (st.cn ? ' on' : '') + '" data-a="cn">中文</button>'
            : '') +
          '</div>' +
          '<div class="cw-tp-sent' +
          (en ? '' : ' zh') +
          '" style="font-size:' +
          fs +
          'px">' +
          L.map(function (l, li) {
            return (
              '<div class="cw-tp-ln" data-l="' +
              li +
              '">' +
              (l.who
                ? '<i style="background:' +
                  CW.PAL[li % 2] +
                  '">' +
                  E(/^[A-Za-z]/.test(l.who) ? l.who.charAt(0).toUpperCase() : l.who.slice(0, 1)) +
                  '</i>'
                : '') +
              '<p>' +
              l.toks
                .map(function (t) {
                  return t.t !== undefined
                    ? E(t.t)
                    : '<button type="button" class="cw-tp-slot" data-k="' +
                        t.k +
                        '" style="' +
                        CW.tones(SLOT[t.k % SLOT.length]) +
                        '">' +
                        E(t.opts[(sel[t.k] || 0) % t.opts.length]) +
                        '</button>';
                })
                .join('') +
              '</p></div>'
            );
          }).join('') +
          '</div>' +
          (P.cn && st.cn
            ? '<div class="cw-tp-cn">' +
              patText(C, cnOK ? sel : {})
                .map(E)
                .join('<br>') +
              '</div>'
            : '') +
          (slots.length
            ? '<div class="cw-tp-bank"><div class="cw-tp-bt">点一点，换一换</div>' +
              slots
                .map(function (t) {
                  return (
                    '<div class="cw-tp-ops" style="' +
                    CW.tones(SLOT[t.k % SLOT.length]) +
                    '">' +
                    t.opts
                      .map(function (o, j) {
                        return (
                          '<button type="button" data-k="' +
                          t.k +
                          '" data-o="' +
                          j +
                          '"' +
                          (j === (sel[t.k] || 0) % t.opts.length ? ' class="on"' : '') +
                          '>' +
                          E(o) +
                          '</button>'
                        );
                      })
                      .join('') +
                    '</div>'
                  );
                })
                .join('') +
              '</div>'
            : '') +
          '<div class="cw-row cw-tp-pc"><button type="button" class="cw-btn pri" data-a="say">' +
          CW.ICO.sound +
          '<span>读一读</span></button>' +
          (slots.length
            ? '<button type="button" class="cw-btn" data-a="mix">' + DICE + '<span>随机换一组</span></button>'
            : '') +
          '<span style="flex:1"></span><button type="button" class="cw-btn sm" data-a="pprev"' +
          (st.pi ? '' : ' disabled') +
          '>上一个句型</button><button type="button" class="cw-btn sm dark" data-a="pnext"' +
          (st.pi < p.pats.length - 1 ? '' : ' disabled') +
          '>下一个句型</button></div>';
      }
      function sayPat() {
        var L = parsePat(p.pats[st.pi].en),
          tx = patText(L, st.sel[st.pi] || {}),
          tok = ++st.tok,
          lns = main.querySelectorAll('.cw-tp-ln');
        (function go(i) {
          each(lns, function (e, k) {
            e.classList.toggle('cur', k === i);
          });
          if (i >= tx.length || tok !== st.tok) return;
          CW.sayThen(env, { text: tx[i], lang: p.lang, role: i % 2, rate: 0.9 }, function () {
            if (tok === st.tok)
              CW.after(env, 260, function () {
                go(i + 1);
              });
          });
        })(0);
      }
      function timer() {
        var t = main.querySelector('.cw-tp-timer');
        if (!t) return;
        t.innerHTML = '';
        CW.seg(
          t,
          [
            ['60', '1 分钟'],
            ['120', '2 分钟'],
            ['180', '3 分钟'],
          ],
          String(st.total),
          function (x) {
            st.total = st.left = +x;
            st.run = false;
            timer();
          },
        );
        el(
          'b',
          'cw-tp-time' + (st.left === 0 ? ' end' : st.run && st.left <= 10 ? ' hot' : ''),
          st.left === 0 ? '时间到' : mmss(st.left),
          t,
        );
        CW.btn(
          t,
          (st.run ? CW.ICO.pause : CW.ICO.play) +
            '<span>' +
            (st.run ? '暂停' : st.left === 0 ? '再来一次' : st.left < st.total ? '继续' : '开始计时') +
            '</span>',
          function () {
            if (st.left === 0) st.left = st.total;
            st.run = !st.run;
            st.t0 = Date.now();
            st.l0 = st.left;
            timer();
          },
          'dark',
        );
      }
      function task() {
        var K = p.tasks[st.ti];
        main.innerHTML =
          '<div class="cw-tp-wh"><div class="cw-ptitle">' +
          (en ? '情景任务 · Speak up' : '情景任务') +
          '<small>两人一组，分角色说一说</small></div></div>' +
          '<div class="cw-tp-card"><div class="cw-tp-tn">任务 ' +
          (st.ti + 1) +
          ' / ' +
          p.tasks.length +
          '</div>' +
          (K.t ? '<div class="cw-tp-tt">' + CW.rich(K.t) + '</div>' : '') +
          '<div class="cw-tp-roles">' +
          (K.a ? '<div class="a"><b>' + (en ? 'A' : '甲') + '</b><p>' + CW.rich(K.a) + '</p></div>' : '') +
          (K.b ? '<div class="b"><b>' + (en ? 'B' : '乙') + '</b><p>' + CW.rich(K.b) + '</p></div>' : '') +
          '</div></div>' +
          (st.hint && p.pats.length
            ? '<div class="cw-tp-hint cw-scroll">' +
              p.pats
                .map(function (x) {
                  return '<span>' + E(patText(parsePat(x.en), {}).join('  ')) + '</span>';
                })
                .join('') +
              '</div>'
            : '<div style="flex:1"></div>') +
          '<div class="cw-row cw-tp-pc">' +
          (p.tasks.length > 1
            ? '<button type="button" class="cw-btn pri" data-a="draw">' +
              DICE +
              '<span>抽一个任务</span></button><button type="button" class="cw-btn sm" data-a="tprev"' +
              (st.ti ? '' : ' disabled') +
              '>上一个</button><button type="button" class="cw-btn sm" data-a="tnext"' +
              (st.ti < p.tasks.length - 1 ? '' : ' disabled') +
              '>下一个</button>'
            : '') +
          (p.pats.length
            ? '<button type="button" class="cw-btn sm' +
              (st.hint ? ' on' : '') +
              '" data-a="hint">提示句型</button>'
            : '') +
          '<span style="flex:1"></span><div class="cw-tp-timer"></div></div>';
        timer();
      }
      function draw() {
        CW.hush(env);
        st.tok++;
        main.className = 'cw-panel cw-fill cw-tp-main t-' + st.tab;
        if (st.tab === 'look') look();
        else if (st.tab === 'pat') pat();
        else task();
      }
      CW.every(env, 250, function () {
        if (!st.run) return;
        var l = Math.max(0, st.l0 - Math.floor((Date.now() - st.t0) / 1000));
        if (l === st.left) return;
        st.left = l;
        if (l === 0) {
          st.run = false;
          if (CW.beep) CW.beep(880, 0.5);
          timer();
          return;
        }
        var e = main.querySelector('.cw-tp-time');
        if (e) {
          e.textContent = mmss(l);
          e.classList.toggle('hot', l <= 10);
        }
      });
      CW.on(env, w, 'click', function (e) {
        var t = e.target,
          b,
          a,
          k;
        if ((b = t.closest('.cw-tp-zoom'))) {
          b.remove();
          return;
        }
        if ((b = t.closest('.cw-tp-pic')) && (u || v)) {
          var z = el('div', 'cw-tp-zoom', '', w),
            src0 = b.querySelector('img, video').cloneNode(true);
          if (src0.tagName === 'VIDEO') {
            src0.muted = true;
            var zp = src0.play();
            if (zp && zp.catch) zp.catch(function () {});
          }
          z.appendChild(src0);
          if (p.ai) el('span', 'cw-ai', (v ? '' : '示意图 · ') + 'AI 生成', z);
          return;
        }
        if ((b = t.closest('[data-g]'))) {
          k = +b.getAttribute('data-g');
          st.tick[k] = !st.tick[k];
          b.classList.toggle('on', !!st.tick[k]);
          return;
        }
        if ((b = t.closest('[data-w]'))) {
          st.tok++;
          word(+b.getAttribute('data-w'));
          return;
        }
        if ((b = t.closest('[data-p]'))) {
          st.pi = +b.getAttribute('data-p');
          draw();
          return;
        }
        if ((b = t.closest('.cw-tp-ops button'))) {
          st.tok++;
          CW.hush(env);
          st.sel[st.pi][b.getAttribute('data-k')] = +b.getAttribute('data-o');
          pat();
          return;
        }
        if ((b = t.closest('.cw-tp-slot'))) {
          st.tok++;
          CW.hush(env);
          k = b.getAttribute('data-k');
          st.sel[st.pi][k] = (st.sel[st.pi][k] || 0) + 1;
          pat();
          return;
        }
        if (!(b = t.closest('[data-a]'))) return;
        a = b.getAttribute('data-a');
        if (a === 'cn') {
          st.cn = !st.cn;
          draw();
        } else if (a === 'all') {
          var tok = ++st.tok;
          (function go(i) {
            if (tok !== st.tok) return;
            if (i >= p.words.length) {
              each(main.querySelectorAll('.cw-tp-w'), function (x) {
                x.classList.remove('cur');
              });
              return;
            }
            word(i, function () {
              if (tok === st.tok)
                CW.after(env, 320, function () {
                  go(i + 1);
                });
            });
          })(0);
        } else if (a === 'say') sayPat();
        else if (a === 'mix') {
          st.tok++;
          CW.hush(env);
          patSlots(parsePat(p.pats[st.pi].en)).forEach(function (s0) {
            var cur = (st.sel[st.pi][s0.k] || 0) % s0.opts.length,
              nx = cur;
            if (s0.opts.length > 1) while (nx === cur) nx = Math.floor(Math.random() * s0.opts.length);
            st.sel[st.pi][s0.k] = nx;
          });
          pat();
        } else if (a === 'pprev' || a === 'pnext') {
          st.pi = CW.clamp(st.pi + (a === 'pnext' ? 1 : -1), 0, p.pats.length - 1);
          draw();
        } else if (a === 'tprev' || a === 'tnext') {
          st.ti = CW.clamp(st.ti + (a === 'tnext' ? 1 : -1), 0, p.tasks.length - 1);
          task();
        } else if (a === 'hint') {
          st.hint = !st.hint;
          task();
        } else if (a === 'draw') {
          var tk = ++st.tok,
            n0 = 0,
            pickT = function () {
              var nx = st.ti;
              while (p.tasks.length > 1 && nx === st.ti) nx = Math.floor(Math.random() * p.tasks.length);
              st.ti = nx;
              task();
              main.querySelector('.cw-tp-card').classList.add('roll');
              if (++n0 < 9 && tk === st.tok) CW.after(env, 70 + n0 * 16, pickT);
              else {
                main.querySelector('.cw-tp-card').classList.remove('roll');
                if (CW.beep) CW.beep(660, 0.12);
              }
            };
          pickT();
        }
      });
      draw();
    },
  });

  CW.css = CW.css.concat([
    /* 诗词短片 */
    '.cw-film{position:absolute;inset:0;overflow:hidden;background:#000}',
    '.cw-film-cv{position:absolute;inset:0}.cw-film-cv canvas{border-radius:0;cursor:pointer}',
    '.cw-stage .cw-film-big{position:absolute;left:50%;top:624px;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;gap:14px;color:#fff;font-size:21px;letter-spacing:.3em;text-indent:.3em;text-shadow:0 2px 10px rgba(0,0,0,.6)}',
    '.cw-film-big svg{width:38px;height:38px;padding:25px 23px 25px 27px;border-radius:50%;background:rgba(255,255,255,.16);box-shadow:0 0 0 2px rgba(255,255,255,.82),0 14px 40px rgba(0,0,0,.35);box-sizing:content-box;transition:transform .2s,background .2s}',
    '.cw-film-big:hover svg{transform:scale(1.07);background:rgba(255,255,255,.28)}',
    '.cw-film-bar{position:absolute;left:50%;bottom:10px;transform:translateX(-50%);display:flex;gap:7px;align-items:center;background:rgba(34,34,36,.88);border-radius:999px;padding:4px 6px;transition:opacity .5s;white-space:nowrap;box-shadow:0 0 0 1px rgba(255,255,255,.08)}',
    '.cw-film.playing .cw-film-bar{opacity:0}.cw-film.playing.hot .cw-film-bar,.cw-film.playing .cw-film-bar:hover{opacity:1}.cw-film.recording .cw-film-bar{display:none}',
    '.cw-stage .cw-film-bar .cw-btn{height:38px;padding:0 15px;font-size:16px;background:rgba(255,255,255,.1);color:#f1f1ef;box-shadow:none}.cw-stage .cw-film-bar .cw-btn:hover{background:rgba(255,255,255,.2)}',
    '.cw-stage .cw-film-bar .cw-btn.pri{background:#f5f5f3;color:#171717}.cw-stage .cw-film-bar .cw-btn.pri:hover{background:#fff}.cw-stage .cw-film-bar .cw-btn.on{background:rgba(255,255,255,.3);color:#fff}',
    '.cw-film-bar .cw-seg{background:rgba(255,255,255,.1);padding:3px}.cw-stage .cw-film-bar .cw-seg button{height:32px;padding:0 14px;font-size:16px;color:#cfcfcc}.cw-stage .cw-film-bar .cw-seg button.on{background:#f5f5f3;color:#171717;box-shadow:none}',
    '.cw-film-dot{width:11px;height:11px;border-radius:50%;background:#ff5a4d;flex:none}',
    '.cw-film .cw-poem-side{top:90px;max-height:600px}',
    '.cw-film-rec{position:absolute;right:22px;top:84px;max-width:560px;background:rgba(24,24,26,.9);color:#fff;border-radius:16px;padding:12px 16px;font-size:16px;line-height:1.5;display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;box-shadow:0 12px 40px rgba(0,0,0,.4)}',
    '.cw-film-rec i{width:12px;height:12px;border-radius:50%;background:#ff5a4d;animation:cwBlink 1.1s ease-in-out infinite}.cw-film-rec b{font-size:17px}.cw-film-rec span{flex-basis:100%;color:#cfcfcc;font-size:15px}',
    '.cw-stage .cw-film-rec button{margin-left:auto;color:#fff;background:rgba(255,255,255,.16);border-radius:999px;padding:3px 14px;font-size:15px}',
    '@keyframes cwBlink{0%,100%{opacity:1}50%{opacity:.25}}',
    /* 场景话题 */
    '.cw-tp{display:grid;grid-template-columns:600px 1fr;gap:18px;height:100%}',
    '.cw-tp-scene{padding:14px}.cw-tp-scene.tall{flex:1;display:flex;flex-direction:column}.cw-tp-scene.tall .cw-tp-pic{flex:1;height:auto}',
    '.cw-tp-pic{position:relative;height:408px;border-radius:14px;overflow:hidden;background:#f1f1ef}.cw-tp-pic img,.cw-tp-pic video{width:100%;height:100%;object-fit:cover;display:block}',
    '.cw-tp-pic img,.cw-tp-pic video{cursor:zoom-in}.cw-tp{position:relative}.cw-tp-zoom{position:absolute;inset:-76px -36px -30px;background:rgba(18,18,20,.9);z-index:6;display:grid;place-items:center;cursor:zoom-out;animation:cwFade .25s}.cw-tp-zoom img,.cw-tp-zoom video{max-width:1480px;max-height:840px;border-radius:18px;box-shadow:0 30px 90px rgba(0,0,0,.5)}.cw-tp-zoom .cw-ai{right:24px;bottom:20px}',
    '.cw-tp-art{position:absolute;inset:0;background:linear-gradient(135deg,#efeaff 0%,#e3efff 60%,#e8f7f1 100%);display:grid;place-items:center;overflow:hidden}',
    '.cw-tp-art b{position:relative;font-size:56px;font-weight:800;color:#2d2466;letter-spacing:-.5px;text-align:center;padding:0 54px;line-height:1.18}',
    '.cw-tp-art i{position:absolute;display:block}.cw-tp-art i:nth-child(1){left:40px;top:36px;width:176px;height:112px;border-radius:44px 44px 44px 10px;background:rgba(255,255,255,.82);box-shadow:0 10px 30px rgba(80,70,160,.1)}.cw-tp-art i:nth-child(2){right:40px;bottom:36px;width:196px;height:122px;border-radius:46px 46px 10px 46px;background:rgba(122,90,245,.14)}',
    '.cw-tp-art i::after{content:"";position:absolute;left:50%;top:50%;width:12px;height:12px;margin:-6px 0 0 -34px;border-radius:50%;background:rgba(122,90,245,.42);box-shadow:28px 0 0 rgba(122,90,245,.42),56px 0 0 rgba(122,90,245,.42)}',
    '.cw-tp-sc{font-size:19px;color:#5c5c5a;padding:11px 6px 1px;line-height:1.5}.cw-tp-sc b{display:inline-block;font-size:15px;color:#fff;background:#171717;border-radius:999px;padding:0 11px;margin-right:10px;line-height:1.7;vertical-align:2px}',
    '.cw-tp-goal{padding:16px 20px}',
    '.cw-stage .cw-tp-g{display:flex;gap:12px;align-items:flex-start;width:100%;text-align:left;padding:7px 8px;border-radius:12px;font-size:21px;line-height:1.45}.cw-stage .cw-tp-g:hover{background:#f6f6f5}',
    '.cw-tp-g i{flex:none;width:28px;height:28px;border-radius:50%;box-shadow:0 0 0 2px #cfcfcc inset;display:grid;place-items:center;color:transparent;margin-top:2px;transition:background .2s}.cw-tp-g i svg{width:18px;height:18px}.cw-tp-g.on i{background:#1d9a57;box-shadow:none;color:#fff}.cw-tp-g.on span{color:#167a45}',
    '.cw-tp-top{display:flex}.cw-tp-top .cw-seg button i{font-style:normal;display:inline-grid;place-items:center;width:22px;height:22px;border-radius:50%;background:#e4e4e1;color:#5c5c5a;font-size:14px;font-weight:700;margin-right:8px;vertical-align:1px}.cw-tp-top .cw-seg button.on i{background:#fff;color:#171717}',
    '.cw-tp-main{display:flex;flex-direction:column;padding:20px 24px 18px;min-height:0;overflow:hidden}',
    '.cw-tp-qs{margin-bottom:16px}.cw-tp-qs .cw-q{padding:8px 14px;align-items:center}.cw-tp-qs .cw-q-b{display:flex;flex-wrap:wrap;align-items:center;gap:2px 16px}.cw-tp-qs .cw-q-q{flex:1;min-width:0;font-size:23px;font-weight:600}.cw-tp-qs .cw-q-a{order:3;flex-basis:100%;font-size:20px}',
    '.cw-tp-wh{display:flex;align-items:center;gap:10px;margin-bottom:12px}.cw-tp-wh .cw-ptitle{margin:0;flex:1}.cw-tp-wh .cw-ptitle small{margin-left:14px}',
    '.cw-tp-ws{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;align-content:start;flex:1;min-height:0;padding:2px}.cw-tp-ws.c4{grid-template-columns:repeat(4,1fr)}',
    '.cw-stage .cw-tp-w{text-align:left;background:#f6f6f5;border-radius:16px;padding:10px 16px 11px;min-width:0;box-shadow:0 0 0 2px transparent inset;transition:background .15s,box-shadow .15s,transform .1s}.cw-stage .cw-tp-w:active{transform:scale(.97)}',
    '.cw-tp-w b{display:block;font-size:25px;font-weight:700;line-height:1.3;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cw-tp-w.zh b{font-size:24px}.cw-tp-w span{display:block;font-size:17px;color:#7a7a77;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;min-height:27px}.cw-tp-ws.nocn .cw-tp-w span{visibility:hidden}',
    '.cw-stage .cw-tp-w.cur{background:#e8f1fe;box-shadow:0 0 0 2px #2f7ff0 inset}.cw-tp-w.cur b{color:#1f63c7}',
    '.cw-tp-ph{display:flex;align-items:center;gap:14px;margin-bottom:6px}.cw-tp-pn{display:flex;gap:6px}',
    '.cw-stage .cw-tp-pn button{width:40px;height:40px;border-radius:50%;background:#f1f1ef;font-size:18px;font-weight:700;color:#5c5c5a}.cw-stage .cw-tp-pn button.on{background:#171717;color:#fff}',
    '.cw-tp-use{font-size:18px;color:#1f63c7;background:#e8f1fe;border-radius:999px;padding:3px 16px;font-weight:600}',
    '.cw-tp-sent{flex:1;min-height:0;display:flex;flex-direction:column;justify-content:center;gap:.36em;font-weight:700;line-height:1.5;letter-spacing:-.2px;padding:8px 0}.cw-tp-sent.zh{font-family:' +
      CW.KAI +
      ';font-weight:400;letter-spacing:.04em}',
    '.cw-tp-ln{display:flex;gap:.4em;align-items:flex-start;border-radius:16px;padding:.08em .3em;margin:0 -.3em;transition:background .2s}.cw-tp-ln.cur{background:#f3f7fe}.cw-tp-ln p{margin:0;min-width:0}',
    '.cw-tp-ln>i{flex:none;width:1.22em;height:1.22em;border-radius:50%;display:grid;place-items:center;color:#fff;font-style:normal;font-size:.56em;font-weight:800;margin-top:.5em;font-family:' +
      CW.FONT +
      '}',
    '.cw-stage .cw-tp-slot{display:inline;font-weight:inherit;color:var(--c);background:linear-gradient(transparent 62%,var(--c4) 62%);border-bottom:3px solid var(--c);padding:0 .12em;margin:0 .06em;border-radius:4px 4px 0 0;line-height:1.25}.cw-stage .cw-tp-slot:hover{background:var(--c4)}',
    '.cw-tp-cn{font-size:23px;color:#7a7a77;line-height:1.6;margin-bottom:12px}',
    '.cw-tp-bank{background:#f8f8f7;border-radius:18px;padding:12px 16px 14px;margin-bottom:14px}.cw-tp-bt{font-size:15px;color:#9a9a97;margin-bottom:8px}',
    '.cw-tp-ops{display:flex;gap:8px;flex-wrap:wrap}.cw-tp-ops+.cw-tp-ops{margin-top:9px}',
    '.cw-stage .cw-tp-ops button{font-size:21px;font-weight:600;padding:5px 16px;border-radius:999px;background:#fff;color:#333;box-shadow:0 0 0 1.5px #dcdcd9 inset}.cw-stage .cw-tp-ops button.on{background:var(--c);color:#fff;box-shadow:none}',
    '.cw-tp-pc{padding-top:14px;border-top:1px solid #ececea}',
    '.cw-tp-card{background:#f8f8f7;border-radius:22px;padding:20px 24px 22px;transition:transform .12s}.cw-tp-card.roll{transform:scale(.985)}.cw-tp-tn{font-size:16px;color:#9a9a97;font-weight:600}',
    '.cw-tp-tt{font-size:27px;font-weight:700;line-height:1.45;margin:4px 0 16px}',
    '.cw-tp-roles{display:grid;grid-template-columns:1fr 1fr;gap:14px}.cw-tp-roles>div{background:#fff;border-radius:16px;padding:14px 18px 16px 62px;position:relative;box-shadow:0 0 0 1px #e6e6e3;min-height:96px}.cw-tp-roles p{margin:0;font-size:22px;line-height:1.5}',
    '.cw-tp-roles b{position:absolute;left:14px;top:14px;width:36px;height:36px;border-radius:50%;display:grid;place-items:center;color:#fff;font-size:18px;background:#2f7ff0}.cw-tp-roles .b b{background:#e5483b}',
    '.cw-tp-hint{flex:1;min-height:0;display:flex;flex-direction:column;gap:6px;margin-top:14px}.cw-tp-hint span{font-size:20px;color:#333;background:#eef4fe;border-radius:12px;padding:6px 14px;border-left:4px solid #2f7ff0}',
    '.cw-tp-timer{display:flex;align-items:center;gap:10px}.cw-tp-time{font-size:34px;font-weight:800;font-variant-numeric:tabular-nums;min-width:104px;text-align:center;letter-spacing:.5px}.cw-tp-time.hot{color:#e5483b}.cw-tp-time.end{color:#e5483b;font-size:24px}',
  ]);
});
