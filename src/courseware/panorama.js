import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 语文（三）：情境漫游
   把一篇写景的课文变成一个可以「走进去」的情境：一幅很宽的画面，按住左右拖着看（水平 360°，首尾相接），
   画面上的观察点对着课文里的句子——点一个，看原文和讲解；「下一处观察」带着全班照课文的顺序走一遍。
   画面可以是内置的（《小石潭记》是程序现画的一幅淡彩长卷），也可以换成自己上传或者图像模型生成的图
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el,
    VW = 1600,
    VH = 900,
    PI2 = 6.2832;
  var QF = {
    k: 'qs',
    l: '引导问题',
    t: 'list',
    row: 'q',
    add: '加一个问题',
    of: [
      { k: 'q', l: '问题', t: 'area', rows: 2 },
      { k: 'a', l: '参考答案', t: 'area', rows: 2 },
    ],
  };
  var KAI = CW.KAI.replace(/,\s*serif$/, '') + ',"Songti SC","STSong","SimSun","Noto Serif CJK SC",serif';
  function rng(seed) {
    var s = (seed | 0) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }
  function mod(a, n) {
    return ((a % n) + n) % n;
  }

  /* ---------- 内置的一幅：小石潭。4800 × 900，左右首尾相接。
     从左到右就是课文的顺序：篁竹 → 伐竹取道 → 小潭（石底、近岸的石头、潭中鱼）→ 青树翠蔓 → 西南望去的小溪 → 四面竹树环合 ---------- */
  var PW = 4800,
    GY = 548;
  function dens(x) {
    x = mod(x, PW);
    return x < 1080 ? 1 : x < 1620 ? 0.42 : x < 3250 ? 0.1 : x < 3950 ? 0.22 : 1;
  }
  function each(x, pad, fn) {
    fn(x);
    if (x < pad) fn(x + PW);
    if (x > PW - pad) fn(x - PW);
  }
  function stalk(g, x, y0, y1, w, c1, c2, lean, R) {
    var gr = g.createLinearGradient(x - w, 0, x + w, 0);
    gr.addColorStop(0, c2);
    gr.addColorStop(0.45, c1);
    gr.addColorStop(1, c2);
    g.strokeStyle = gr;
    g.lineWidth = w;
    g.lineCap = 'butt';
    g.beginPath();
    g.moveTo(x, y0);
    g.quadraticCurveTo(x + lean * 0.3, (y0 + y1) / 2, x + lean, y1);
    g.stroke();
    if (w >= 6) {
      g.strokeStyle = 'rgba(255,255,255,.42)';
      g.lineWidth = Math.max(1, w * 0.16);
      for (var y = y0 - 30 - R() * 40; y > y1; y -= 54 + R() * 34) {
        var k = (y0 - y) / (y0 - y1),
          xx = x + lean * (0.3 * 2 * k * (1 - k) + k * k);
        g.beginPath();
        g.moveTo(xx - w / 2, y);
        g.lineTo(xx + w / 2, y);
        g.stroke();
      }
    }
  }
  function leaf(g, x, y, len, an, col) {
    var c = Math.cos(an),
      s = Math.sin(an),
      w = len * 0.16;
    g.fillStyle = col;
    g.beginPath();
    g.moveTo(x, y);
    g.quadraticCurveTo(x + c * len * 0.5 - s * w, y + s * len * 0.5 + c * w, x + c * len, y + s * len);
    g.quadraticCurveTo(x + c * len * 0.5 + s * w, y + s * len * 0.5 - c * w, x, y);
    g.fill();
  }
  function spray(g, x, y, n, len, col, R) {
    for (var i = 0; i < n; i++)
      leaf(
        g,
        x + (R() - 0.5) * len * 0.5,
        y + (R() - 0.5) * len * 0.3,
        len * (0.7 + 0.6 * R()),
        0.5 + R() * 2.1,
        col,
      );
  }
  function rock(g, x, y, w, h, seed, c1, c2) {
    var R = rng(seed),
      n = 9,
      i,
      pts = [];
    for (i = 0; i < n; i++) {
      var a = Math.PI + (i / (n - 1)) * Math.PI,
        k = 0.82 + 0.3 * R();
      pts.push([x + ((Math.cos(a) * w) / 2) * k, y + Math.sin(a) * h * k]);
    }
    var gr = g.createLinearGradient(0, y - h, 0, y);
    gr.addColorStop(0, c1);
    gr.addColorStop(1, c2);
    g.beginPath();
    g.moveTo(x - w / 2, y);
    pts.forEach(function (q) {
      g.lineTo(q[0], q[1]);
    });
    g.lineTo(x + w / 2, y);
    g.closePath();
    g.fillStyle = gr;
    g.fill();
    g.strokeStyle = 'rgba(60,66,62,.5)';
    g.lineWidth = 2;
    g.lineJoin = 'round';
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.35)';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(pts[2][0], pts[2][1] + 4);
    g.lineTo(pts[4][0], pts[4][1] + 5);
    g.stroke();
  }
  /* 小潭的岸线：中心 (2440, 742)，横向半径 690、纵向 118，加一点不规则 */
  function pondEdge(a) {
    var k = 1 + 0.07 * Math.sin(3 * a + 0.6) + 0.05 * Math.sin(5 * a + 2.1) + 0.03 * Math.sin(9 * a);
    return [2440 + Math.cos(a) * 690 * k, 742 + Math.sin(a) * 118 * k];
  }
  function pondPath(g) {
    g.beginPath();
    for (var i = 0; i <= 90; i++) {
      var q = pondEdge((i / 90) * PI2);
      if (i) g.lineTo(q[0], q[1]);
      else g.moveTo(q[0], q[1]);
    }
    g.closePath();
  }
  /* 往西南去的小溪：像北斗七星那样折来折去，越远越细，中间被岸遮住几段（明灭可见） */
  var BROOK = [
    [3090, 722, 100],
    [3350, 684, 80],
    [3215, 646, 62],
    [3480, 618, 47],
    [3360, 592, 35],
    [3580, 572, 25],
    [3490, 557, 17],
    [3660, 546, 10],
  ];
  function paintPond(g) {
    var R = rng(60722),
      i,
      x,
      H = VH;
    var sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#f1f6ea');
    sky.addColorStop(0.55, '#e3edda');
    sky.addColorStop(1, '#d2dfc2');
    g.fillStyle = sky;
    g.fillRect(0, 0, PW, H);
    /* 远处的小丘，两层 */
    [
      [330, 46, 24, 'rgba(176,200,182,.62)', 1.1],
      [392, 34, 18, 'rgba(160,190,166,.6)', 3.4],
    ].forEach(function (q) {
      g.fillStyle = q[3];
      g.beginPath();
      g.moveTo(0, H);
      for (x = 0; x <= PW; x += 24)
        g.lineTo(
          x,
          q[0] +
            q[1] * Math.sin((x / PW) * PI2 * 2 + q[4]) +
            q[2] * Math.sin((x / PW) * PI2 * 5 + q[4] * 2) +
            9 * Math.sin((x / PW) * PI2 * 13),
        );
      g.lineTo(PW, H);
      g.closePath();
      g.fill();
    });
    /* 远处的竹林：细细的、淡淡的，潭的上空稀一些，天光能透下来 */
    for (i = 0; i < 620; i++) {
      x = R() * PW;
      var d = dens(x);
      if (R() > d * 0.85 + 0.12) continue;
      each(x, 40, function (xx) {
        stalk(
          g,
          xx,
          GY + 14,
          -20,
          2.5 + R() * 4,
          'rgba(158,188,156,.7)',
          'rgba(140,174,142,.7)',
          (R() - 0.5) * 50,
          R,
        );
      });
    }
    for (i = 0; i < 380; i++) {
      x = R() * PW;
      if (R() > dens(x) * 0.8 + 0.16) continue;
      var ly = 30 + R() * 330;
      each(x, 90, function (xx) {
        spray(g, xx, ly, 7, 50, 'rgba(142,178,140,' + (0.3 + R() * 0.22) + ')', R);
      });
    }
    /* 一层薄雾，把远近隔开 */
    var mist = g.createLinearGradient(0, 380, 0, 600);
    mist.addColorStop(0, 'rgba(244,248,240,0)');
    mist.addColorStop(0.55, 'rgba(244,248,240,.62)');
    mist.addColorStop(1, 'rgba(244,248,240,0)');
    g.fillStyle = mist;
    g.fillRect(0, 380, PW, 220);
    /* 地面 */
    var gd = g.createLinearGradient(0, GY - 20, 0, H);
    gd.addColorStop(0, '#cbd8b0');
    gd.addColorStop(0.5, '#b4c796');
    gd.addColorStop(1, '#93ab77');
    g.fillStyle = gd;
    g.beginPath();
    g.moveTo(0, H);
    for (x = 0; x <= PW; x += 20)
      g.lineTo(x, GY + 12 * Math.sin((x / PW) * PI2 * 4 + 1) + 7 * Math.sin((x / PW) * PI2 * 11));
    g.lineTo(PW, H);
    g.closePath();
    g.fill();
    /* 伐竹取道：一条踩出来的土路，从竹林里弯下来通到潭边，路边是砍倒的竹子和竹桩 */
    g.fillStyle = 'rgba(226,214,180,.86)';
    g.beginPath();
    g.moveTo(1180, GY + 6);
    g.bezierCurveTo(1300, 590, 1440, 640, 1700, 720);
    g.lineTo(1820, 790);
    g.bezierCurveTo(1560, 720, 1330, 640, 1090, GY + 22);
    g.closePath();
    g.fill();
    for (i = 0; i < 7; i++) {
      var sx = 1160 + i * 62 + R() * 26,
        sy = GY + 22 + i * 17 + (i % 2 ? 26 : -16);
      g.fillStyle = '#7fa468';
      g.fillRect(sx - 7, sy - 20 - R() * 12, 14, 22 + R() * 10);
      g.fillStyle = '#d9e3ba';
      g.beginPath();
      g.ellipse(sx, sy - 20 - 6, 7, 3.2, 0, 0, PI2);
      g.fill();
    }
    [
      [1250, 676, 190, -0.16],
      [1420, 742, 220, 0.1],
      [1560, 640, 150, -0.3],
    ].forEach(function (q) {
      g.save();
      g.translate(q[0], q[1]);
      g.rotate(q[3]);
      g.strokeStyle = '#86ad70';
      g.lineWidth = 11;
      g.beginPath();
      g.moveTo(0, 0);
      g.lineTo(q[2], 0);
      g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.4)';
      g.lineWidth = 2;
      for (var k = 40; k < q[2]; k += 56) {
        g.beginPath();
        g.moveTo(k, -5.5);
        g.lineTo(k, 5.5);
        g.stroke();
      }
      g.restore();
    });
    /* 小溪：画在潭的后面 */
    g.fillStyle = '#9fd6d6';
    g.beginPath();
    BROOK.forEach(function (q, k) {
      if (k) g.lineTo(q[0], q[1] - q[2] * 0.16);
      else g.moveTo(q[0], q[1] - q[2] * 0.16);
    });
    for (i = BROOK.length - 1; i >= 0; i--)
      g.lineTo(BROOK[i][0] + (i % 2 ? 16 : -10), BROOK[i][1] + BROOK[i][2] * 0.3);
    g.closePath();
    g.fill();
    g.strokeStyle = 'rgba(255,255,255,.75)';
    g.lineWidth = 2.5;
    g.lineCap = 'round';
    for (i = 0; i < BROOK.length - 1; i++) {
      var a0 = BROOK[i],
        a1 = BROOK[i + 1];
      for (var t = 0.2; t < 1; t += 0.3) {
        var bx = a0[0] + (a1[0] - a0[0]) * t,
          by2 = a0[1] + (a1[1] - a0[1]) * t + a0[2] * 0.08;
        g.beginPath();
        g.moveTo(bx - a0[2] * 0.2, by2);
        g.lineTo(bx + a0[2] * 0.2, by2 - 2);
        g.stroke();
      }
    }
    /* 犬牙差互的岸：一块一块压在溪上 */
    BROOK.forEach(function (q, k) {
      if (k > 6) return;
      var nx = BROOK[k + 1];
      rock(
        g,
        (q[0] + nx[0]) / 2 + (k % 2 ? -1 : 1) * q[2] * 0.2,
        (q[1] + nx[1]) / 2 + q[2] * 0.34,
        q[2] * 1.5,
        q[2] * 0.3,
        300 + k,
        '#cbd6b6',
        '#9fb287',
      );
    });
    /* 小潭：水、石底、日光 */
    pondPath(g);
    var wt = g.createLinearGradient(0, 630, 0, 870);
    wt.addColorStop(0, '#c9e9e2');
    wt.addColorStop(0.5, '#a5d9d2');
    wt.addColorStop(1, '#84c6c2');
    g.fillStyle = wt;
    g.fill();
    g.save();
    pondPath(g);
    g.clip();
    for (i = 0; i < 46; i++) {
      var px = 1800 + R() * 1280,
        py = 650 + R() * 190,
        pw = 70 + R() * 130,
        ph = 16 + R() * 22;
      g.fillStyle = 'rgba(236,232,206,' + (0.26 + R() * 0.22) + ')';
      g.beginPath();
      g.ellipse(px, py, pw / 2, ph / 2, (R() - 0.5) * 0.3, 0, PI2);
      g.fill();
      g.strokeStyle = 'rgba(110,150,146,.3)';
      g.lineWidth = 1.5;
      g.stroke();
    }
    g.globalCompositeOperation = 'lighter';
    [
      [2120, 150],
      [2360, 120],
      [2650, 170],
    ].forEach(function (q) {
      var bm = g.createLinearGradient(q[0] - 260, 560, q[0], 860);
      bm.addColorStop(0, 'rgba(255,250,214,0)');
      bm.addColorStop(1, 'rgba(255,250,214,.2)');
      g.fillStyle = bm;
      g.beginPath();
      g.moveTo(q[0] - 330, 560);
      g.lineTo(q[0] - 330 + q[1], 560);
      g.lineTo(q[0] + q[1], 880);
      g.lineTo(q[0], 880);
      g.closePath();
      g.fill();
    });
    g.globalCompositeOperation = 'source-over';
    g.restore();
    pondPath(g);
    g.strokeStyle = 'rgba(96,128,104,.55)';
    g.lineWidth = 3;
    g.stroke();
    /* 天上斜下来的几道日光 */
    g.save();
    g.globalCompositeOperation = 'lighter';
    [
      [1900, 190],
      [2180, 150],
      [2470, 210],
    ].forEach(function (q) {
      var bm = g.createLinearGradient(q[0], 0, q[0] + 180, 640);
      bm.addColorStop(0, 'rgba(255,248,205,.22)');
      bm.addColorStop(1, 'rgba(255,248,205,0)');
      g.fillStyle = bm;
      g.beginPath();
      g.moveTo(q[0], 0);
      g.lineTo(q[0] + q[1], 0);
      g.lineTo(q[0] + q[1] + 220, 700);
      g.lineTo(q[0] + 220, 700);
      g.closePath();
      g.fill();
    });
    g.restore();
    /* 近岸翻卷出水面的石头：坻、屿、嵁、岩 */
    [
      [1905, 772, 150, 34],
      [2030, 818, 190, 44],
      [1830, 716, 110, 26],
      [2230, 850, 150, 30],
      [2950, 806, 170, 46],
      [3060, 744, 130, 34],
      [2790, 846, 140, 30],
      [2470, 706, 90, 20],
      [2560, 716, 56, 14],
    ].forEach(function (q, k) {
      g.fillStyle = 'rgba(60,110,110,.16)';
      g.beginPath();
      g.ellipse(q[0] + 8, q[1] + 5, q[2] * 0.56, 9, 0, 0, PI2);
      g.fill();
      rock(g, q[0], q[1], q[2], q[3], 100 + k, '#d6d8cc', '#9aa39a');
    });
    /* 中景的竹子：粗一些、绿一些，有竹节和竹叶 */
    for (i = 0; i < 300; i++) {
      x = R() * PW;
      if (R() > dens(x)) continue;
      var w = 7 + R() * 9,
        yb = GY + 20 + R() * 70,
        ln = (R() - 0.5) * 80,
        c = R() > 0.5;
      each(x, 120, function (xx) {
        stalk(g, xx, yb, -30, w, c ? '#8fb878' : '#7daa6c', c ? '#5f8e56' : '#4f7f50', ln, R);
        for (var k = 0; k < 3; k++)
          spray(
            g,
            xx + ln * (0.3 + 0.25 * k) + (R() - 0.5) * 70,
            60 + k * 120 + R() * 90,
            8,
            64,
            'rgba(84,138,84,' + (0.62 + R() * 0.3) + ')',
            R,
          );
      });
    }
    /* 潭东边的一棵斜出来的老树，藤蔓缠着垂下来：青树翠蔓，蒙络摇缀 */
    g.strokeStyle = '#6b5a45';
    g.lineCap = 'round';
    g.lineWidth = 34;
    g.beginPath();
    g.moveTo(3190, 800);
    g.bezierCurveTo(3170, 600, 3080, 430, 2900, 330);
    g.stroke();
    g.lineWidth = 16;
    g.beginPath();
    g.moveTo(3105, 470);
    g.bezierCurveTo(3190, 380, 3270, 330, 3370, 318);
    g.stroke();
    g.lineWidth = 12;
    g.beginPath();
    g.moveTo(2990, 372);
    g.bezierCurveTo(2920, 300, 2820, 270, 2720, 276);
    g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.14)';
    g.lineWidth = 6;
    g.beginPath();
    g.moveTo(3180, 780);
    g.bezierCurveTo(3160, 600, 3074, 440, 2912, 344);
    g.stroke();
    for (i = 0; i < 60; i++) {
      var tx = 2700 + R() * 700,
        ty = 190 + R() * 190;
      spray(g, tx, ty, 9, 58, 'rgba(62,128,78,' + (0.6 + R() * 0.35) + ')', R);
    }
    for (i = 0; i < 26; i++) {
      var vx = 2720 + i * 26 + R() * 14,
        vy = 300 + 40 * Math.sin(i * 0.7) + R() * 30,
        vl = 120 + R() * 250;
      g.strokeStyle = 'rgba(70,128,78,.85)';
      g.lineWidth = 2.2;
      g.beginPath();
      g.moveTo(vx, vy);
      g.bezierCurveTo(vx + 14, vy + vl * 0.4, vx - 12, vy + vl * 0.7, vx + 6, vy + vl);
      g.stroke();
      for (var k2 = 0.15; k2 < 1; k2 += 0.11)
        leaf(g, vx + 8 * Math.sin(k2 * 9), vy + vl * k2, 17, (k2 * 13) % 3, 'rgba(78,150,90,.9)');
    }
    /* 岸边的草 */
    for (i = 0; i < 520; i++) {
      x = R() * PW;
      var gy2 = GY + 16 + R() * 330,
        inP = x > 1760 && x < 3130 && gy2 > 640 && gy2 < 850;
      if (inP) continue;
      g.strokeStyle = 'rgba(96,140,84,' + (0.4 + R() * 0.4) + ')';
      g.lineWidth = 1.8;
      for (var b = 0; b < 4; b++) {
        g.beginPath();
        g.moveTo(x + b * 3, gy2);
        g.quadraticCurveTo(
          x + b * 3 + (R() - 0.5) * 14,
          gy2 - 12,
          x + b * 3 + (R() - 0.5) * 22,
          gy2 - 18 - R() * 14,
        );
        g.stroke();
      }
    }
    /* 四面竹树环合的那一段：罩一层冷而暗的色，幽深一些 */
    var fd = g.createLinearGradient(3700, 0, 4150, 0);
    fd.addColorStop(0, 'rgba(38,66,70,0)');
    fd.addColorStop(1, 'rgba(38,66,70,.4)');
    g.fillStyle = fd;
    g.fillRect(3700, 0, 450, H);
    g.fillStyle = 'rgba(38,66,70,.4)';
    g.fillRect(4150, 0, PW - 4150, H);
    g.fillRect(0, 0, 160, H);
    fd = g.createLinearGradient(160, 0, 900, 0);
    fd.addColorStop(0, 'rgba(38,66,70,.4)');
    fd.addColorStop(1, 'rgba(38,66,70,0)');
    g.fillStyle = fd;
    g.fillRect(160, 0, 740, H);
    rock(g, 4380, 812, 260, 54, 777, '#b8beb2', '#7f8a84');
    /* 最前面的几竿竹子和叶子：颜色深，压住画面的两头 */
    [
      [120, 20, 30],
      [640, 16, -40],
      [980, 22, 26],
      [4040, 22, -24],
      [4300, 18, 34],
      [4660, 24, -30],
      [1560, 15, 46],
      [3660, 16, -50],
    ].forEach(function (q) {
      each(q[0], 200, function (xx) {
        stalk(g, xx, H + 10, -40, q[1], '#4f8057', '#2f5b45', q[2], R);
        for (var k = 0; k < 4; k++)
          spray(
            g,
            xx + q[2] * (0.2 + 0.2 * k) + (R() - 0.5) * 120,
            40 + k * 150 + R() * 80,
            9,
            96,
            'rgba(40,92,62,.92)',
            R,
          );
      });
    });
  }
  /* 会动的部分：潭里的鱼。大多数停着不动（佁然不动），隔一阵有一条忽然游远（俶尔远逝） */
  var FISH = (function () {
    var R = rng(4242),
      a = [];
    for (var i = 0; i < 16; i++)
      a.push({
        x: 1980 + R() * 900,
        y: 690 + R() * 120,
        s: 0.75 + R() * 0.6,
        d: R() > 0.5 ? 1 : -1,
        p: R() * 10,
        g: i % 5,
      });
    return a;
  })();
  function livePond(g, T, ox) {
    FISH.forEach(function (f, i) {
      var cyc = (T * 0.16 + f.p) % 5,
        dart = i % 4 === 1 && cyc > 4.3 ? (cyc - 4.3) / 0.7 : 0,
        x = f.x + f.d * (Math.sin(T * 0.25 + f.p) * 16 + dart * dart * 260) - ox,
        y = f.y + Math.sin(T * 0.4 + f.p * 2) * 5 - dart * 18,
        wag = Math.sin(T * (dart ? 22 : 3.2) + f.p) * (dart ? 0.5 : 0.22),
        L = 34 * f.s,
        al = dart ? 1 - dart * 0.7 : 1;
      [mod(x + 300, PW) - 300].forEach(function (sx) {
        if (sx < -80 || sx > VW + 80) return;
        g.save();
        g.globalAlpha = 0.17 * al;
        g.fillStyle = '#2f4f4c';
        g.beginPath();
        g.ellipse(sx + 16, y + 20, L * 0.5, L * 0.15, 0, 0, PI2);
        g.fill();
        g.globalAlpha = 0.85 * al;
        g.translate(sx, y);
        g.scale(f.d, 1);
        g.fillStyle = f.g === 0 ? '#c9643a' : '#48595a';
        g.beginPath();
        g.ellipse(0, 0, L * 0.5, L * 0.16, 0, 0, PI2);
        g.fill();
        g.beginPath();
        g.moveTo(-L * 0.42, 0);
        g.lineTo(-L * 0.78, -L * 0.2 + wag * L * 0.4);
        g.lineTo(-L * 0.78, L * 0.2 + wag * L * 0.4);
        g.closePath();
        g.fill();
        g.restore();
      });
    });
  }
  var SCENES = { pond: { name: '内置：小石潭（淡彩长卷）', w: PW, paint: paintPond, live: livePond } };

  var POND_TEXT =
    '从小丘西行百二十步，隔篁竹，闻水声，如鸣珮环，心乐之。伐竹取道，下见小潭，水尤清冽。全石以为底，近岸，卷石底以出，为坻，为屿，为嵁，为岩。青树翠蔓，蒙络摇缀，参差披拂。\n潭中鱼可百许头，皆若空游无所依，日光下澈，影布石上。佁然不动，俶尔远逝，往来翕忽，似与游者相乐。\n潭西南而望，斗折蛇行，明灭可见。其岸势犬牙差互，不可知其源。\n坐潭上，四面竹树环合，寂寥无人，凄神寒骨，悄怆幽邃。以其境过清，不可久居，乃记之而去。\n同游者：吴武陵，龚古，余弟宗玄。隶而从者，崔氏二小生：曰恕己，曰奉壹。';

  function normSpot(s, i, n) {
    s = s || {};
    return {
      t: CW.str(s.t || s.name || s.n, 24),
      q: CW.str(s.q || s.quote, 300),
      d: CW.str(s.d || s.desc, 600),
      x: CW.num(s.x, ((i + 0.5) / n) * 100, 0, 100),
      y: CW.num(s.y, 56, 4, 96),
    };
  }
  CW.def('pano', {
    name: '情境漫游',
    sub: ['语文'],
    ico: '境',
    bare: true,
    desc: '把写景的课文变成能「走进去」的情境：一幅水平 360° 的画面拖着看，观察点对着原文，一处一处看过去',
    imgStyle:
      '中国山水的写实意境，电影感的宽画幅大场景，空气感和层次感强，光影柔和自然；画面里不要出现任何文字、印章和水印，不要出现现代建筑、电线、公路和穿现代衣服的人',
    imgSize: '16:9',
    ai: '{"scene":"","sub":"小标题，如：循声访潭","text":"课文原文，必须和教材一字不差，拿不准就留空","imgPrompt":"整个情境的全景画面描述","spots":[{"t":"观察点的名字，4–8 个字","q":"对应的原文句子，照抄课文","d":"讲解：这一句写了什么、好在哪里"}],"qs":[{"q":"问题","a":"参考答案"}]}（4–8 个观察点，照课文的顺序排；位置不用写，老师配好图以后在预览里拖到对的地方。《小石潭记》可以直接写 "scene":"pond" 用内置的画面）',
    fields: [
      {
        k: 'scene',
        l: '画面',
        t: 'sel',
        opts: [
          ['', '自己的图（上传或 AI 生成）'],
          ['pond', SCENES.pond.name],
        ],
      },
      { k: 'img', l: '情境画面（横幅的图，越宽越好）', t: 'img' },
      { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 3 },
      {
        k: 'loop',
        l: '画面怎么接',
        t: 'sel',
        opts: [
          ['mirror', '水平 360°：首尾相接，一直能拖'],
          ['once', '长卷：拖到头就停'],
        ],
        hint: '自己的图一般不是真正的环绕画面：选 360° 时会把画面左右翻转着接起来，接缝处看不出断开。',
      },
      { k: 'sub', l: '小标题', t: 'text', ph: '循声访潭' },
      {
        k: 'text',
        l: '课文原文（放映时点「原文」能看）',
        t: 'area',
        rows: 6,
        hint: '原文请对照教材，一个字都不能错。',
      },
      {
        k: 'spots',
        l: '观察点（位置在左边的预览里拖）',
        t: 'list',
        row: 't',
        add: '加一个观察点',
        max: 12,
        of: [
          { k: 't', l: '名字', t: 'text' },
          { k: 'q', l: '对应的原文', t: 'area', rows: 2 },
          { k: 'd', l: '讲解', t: 'area', rows: 3 },
          { k: 'x', l: '横向位置（%）', t: 'num', min: 0, max: 100, step: 0.5 },
          { k: 'y', l: '纵向位置（%）', t: 'num', min: 4, max: 96, step: 0.5 },
        ],
      },
      QF,
    ],
    presets: [
      {
        name: '《小石潭记》循声访潭',
        desc: '内置的一幅淡彩长卷：从隔竹闻声到坐潭上，七处观察对着原文',
        title: '小石潭记',
        p: {
          scene: 'pond',
          sub: '柳宗元 · 循声访潭',
          text: POND_TEXT,
          spots: [
            {
              t: '隔篁竹，闻水声',
              x: 10.5,
              y: 46,
              q: '从小丘西行百二十步，隔篁竹，闻水声，如鸣珮环，心乐之。',
              d: '还没看见潭，先听见水声。「如鸣珮环」：水声像玉佩、玉环相碰那样清脆。「心乐之」点出此时的心情——**乐**。',
            },
            {
              t: '伐竹取道',
              x: 28.5,
              y: 70,
              q: '伐竹取道，下见小潭，水尤清冽。',
              d: '砍倒竹子，开出一条路，往下走才看见小潭。「尤」是格外的意思：潭水格外清凉。这是**正面**写水。',
            },
            {
              t: '全石以为底',
              x: 38.1,
              y: 79,
              q: '全石以为底，近岸，卷石底以出，为坻，为屿，为嵁，为岩。',
              d: '潭底是一整块石头。靠近岸边，石底向上翻卷，露出水面，成为坻、屿、嵁、岩各种不同的形状。',
            },
            {
              t: '潭中鱼',
              x: 51,
              y: 79,
              q: '潭中鱼可百许头，皆若空游无所依，日光下澈，影布石上。佁然不动，俶尔远逝，往来翕忽，似与游者相乐。',
              d: '写鱼，其实是在写水：鱼好像在空中游，什么依托也没有——水清到了极点，这是**侧面**描写。「佁然不动」是静，「俶尔远逝，往来翕忽」是动，一静一动。',
            },
            {
              t: '青树翠蔓',
              x: 62.5,
              y: 42,
              q: '青树翠蔓，蒙络摇缀，参差披拂。',
              d: '青葱的树，翠绿的藤蔓，遮掩缠绕，摇动下垂，参差不齐，随风飘拂。四个短句，写出了藤蔓的姿态。',
            },
            {
              t: '斗折蛇行',
              x: 71.6,
              y: 67,
              q: '潭西南而望，斗折蛇行，明灭可见。其岸势犬牙差互，不可知其源。',
              d: '向西南望去，小溪像北斗星那样曲折，像蛇爬行那样蜿蜒，一段看得见、一段看不见。两岸像狗的牙齿那样互相交错，不知道源头在哪里。',
            },
            {
              t: '四面竹树环合',
              x: 91,
              y: 62,
              q: '坐潭上，四面竹树环合，寂寥无人，凄神寒骨，悄怆幽邃。以其境过清，不可久居，乃记之而去。',
              d: '坐在潭边，四周被竹子和树木围住，寂静冷清，让人心神凄凉、寒气透骨。心情由「乐」转成了「**凄**」：这里太冷清了，不能久留。',
            },
          ],
          qs: [
            {
              q: '作者的心情前后有什么变化？从哪些词句看出来？',
              a: '先「乐」后「凄」。闻水声「心乐之」，观鱼「似与游者相乐」；坐潭上则「凄神寒骨，悄怆幽邃」。',
            },
            {
              q: '写潭水的清，哪一句是正面写的？又是怎样从侧面写的？',
              a: '正面：「水尤清冽」。侧面：写鱼「皆若空游无所依」，写光影「日光下澈，影布石上」——水清得好像不存在。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var sp = CW.arr(p.spots),
        n = Math.max(1, sp.length);
      return {
        scene: SCENES[p.scene] ? p.scene : '',
        img: CW.str(p.img),
        ai: !!p.ai,
        loop: p.loop === 'once' ? 'once' : 'mirror',
        sub: CW.str(p.sub, 40),
        text: CW.str(p.text, 6000),
        spots: sp
          .map(function (s, i) {
            return normSpot(s, i, n);
          })
          .filter(function (s) {
            return s.t;
          })
          .slice(0, 12),
        qs: CW.arr(p.qs).slice(0, 8),
      };
    },
    mount: function (host, p, env) {
      var SC = SCENES[p.scene] || null,
        u = !SC && p.img ? env.asset(p.img) : '',
        N = p.spots.length;
      var W0 = { w: SC ? SC.w : 3200, h: VH, period: SC ? SC.w : 3200, loop: true, mirror: false, ok: !!SC };
      var st = {
        ox: 0,
        oy: 0,
        v: 0,
        sel: -1,
        seen: {},
        hide: false,
        map: false,
        text: false,
        qa: false,
        drag: null,
        anim: null,
        T: 0,
        touched: false,
        moved: true,
      };
      var wrap = el('div', 'cw-pn' + (env.edit ? ' edit' : ''), '', host),
        cv = CW.canvas(wrap, VW, VH, env),
        strip = null,
        im = null;
      var layer = el('div', 'cw-pn-spots', '', wrap);
      el(
        'div',
        'cw-pn-hd',
        '<b>' + E(env.title || '情境漫游') + '</b>' + (p.sub ? '<span>' + E(p.sub) + '</span>' : ''),
        wrap,
      );
      var tag = el('div', 'cw-pn-tag', '', wrap),
        card = el('div', 'cw-pn-card', '', wrap),
        side = el('div', 'cw-pn-side', '', wrap),
        mapBox = el('div', 'cw-pn-map', '', wrap);
      var bar = el('div', 'cw-pn-bar', '', wrap),
        hint = el('div', 'cw-pn-hint', '<span>按住画面左右拖，四处看看</span>', wrap);
      el('button', 'cw-pn-arr l', CW.ICO.prev, wrap).type = 'button';
      el('button', 'cw-pn-arr r', CW.ICO.next, wrap).type = 'button';
      var mcv = null;

      /* 画面：内置的现画一遍存起来；自己的图放大一点（上下也能看），首尾用镜像接上 */
      function build() {
        if (SC) {
          var ks = env.thumb ? 0.34 : CW.clamp(cv.k || 1, 1, 1.5);
          strip = document.createElement('canvas');
          strip.width = Math.round(SC.w * ks);
          strip.height = Math.round(VH * ks);
          var sg = strip.getContext('2d');
          sg.scale(ks, ks);
          SC.paint(sg);
        } else if (u) {
          im = new Image();
          im.onload = function () {
            var ar = im.naturalWidth / Math.max(1, im.naturalHeight),
              z = ar >= 3 ? 1 : 1.5;
            W0.h = VH * z;
            W0.w = W0.h * ar;
            W0.mirror = p.loop === 'mirror';
            W0.loop = W0.mirror;
            W0.period = W0.mirror ? W0.w * 2 : W0.w;
            W0.ok = true;
            strip = im;
            if (W0.w < VW) {
              W0.w = VW;
              W0.h = VW / ar;
              W0.period = W0.mirror ? W0.w * 2 : W0.w;
            }
            st.oy = (W0.h - VH) / 2;
            home(true);
            st.moved = true;
            drawMap();
            if (env.thumb) {
              cv.paint();
              place();
            }
          };
          im.src = u;
        } else if (CW.vista) {
          /* 还没配图：照课文里的字眼现画一幅远景先顶着（和诗词短片用的是同一个画法），左右翻转着接成一圈 */
          var k2 = env.thumb ? 0.34 : CW.clamp(cv.k || 1, 0.5, 1.25),
            o = CW.vista.sense(p.text || env.title || '');
          o.seed = 11 + ((p.text || '').length % 97);
          o.sx = 0.5; /* 太阳放在正中：左右翻转着接起来以后，两个太阳不会同时出现在画面里 */
          strip = document.createElement('canvas');
          strip.width = Math.round(2400 * k2);
          strip.height = Math.round(VH * k2);
          var vg = strip.getContext('2d');
          vg.scale(k2, k2);
          CW.vista(vg, 2400, VH, o);
          W0.w = 2400;
          W0.h = VH;
          W0.mirror = p.loop === 'mirror';
          W0.loop = W0.mirror;
          W0.period = W0.mirror ? 4800 : 2400;
          W0.ok = true;
          W0.demo = true;
        }
      }
      function clampO() {
        if (W0.loop) st.ox = mod(st.ox, W0.period);
        else st.ox = CW.clamp(st.ox, 0, Math.max(0, W0.w - VW));
        st.oy = CW.clamp(st.oy, 0, Math.max(0, W0.h - VH));
      }
      function sxy(s) {
        var wx = (s.x / 100) * W0.w,
          wy = (s.y / 100) * W0.h,
          dx = W0.loop
            ? mod(wx - (st.ox + VW / 2) + W0.period / 2, W0.period) - W0.period / 2
            : wx - (st.ox + VW / 2);
        return [VW / 2 + dx, wy - st.oy];
      }
      function target(i) {
        var s = p.spots[i],
          tx = (s.x / 100) * W0.w - VW / 2,
          ty = (s.y / 100) * W0.h - VH * 0.46;
        return [
          W0.loop ? tx : CW.clamp(tx, 0, Math.max(0, W0.w - VW)),
          CW.clamp(ty, 0, Math.max(0, W0.h - VH)),
        ];
      }
      function glide(tx, ty, done) {
        var dx = W0.loop ? mod(tx - st.ox + W0.period / 2, W0.period) - W0.period / 2 : tx - st.ox;
        st.v = 0;
        st.anim = {
          x0: st.ox,
          y0: st.oy,
          dx: dx,
          dy: ty - st.oy,
          t: 0,
          d: CW.clamp(Math.abs(dx) / 1500, 0.5, 1.5),
          done: done,
        };
      }
      function home(now) {
        var t = N ? target(0) : [0, (W0.h - VH) / 2];
        t[0] = W0.loop ? t[0] - 260 : Math.max(0, t[0] - 260);
        if (now) {
          st.ox = t[0];
          st.oy = t[1];
          clampO();
        } else glide(t[0], t[1]);
      }

      cv.draw = function (g) {
        if (!W0.ok) {
          var pg = g.createLinearGradient(0, 0, 0, VH);
          pg.addColorStop(0, '#f3efe2');
          pg.addColorStop(1, '#e6dfcc');
          g.fillStyle = pg;
          g.fillRect(0, 0, VW, VH);
          g.fillStyle = 'rgba(120,104,70,.07)';
          for (var k = 0; k < 9; k++) g.fillRect(0, 60 + k * 96, VW, 1.5);
          g.font = '600 30px ' + CW.FONT;
          g.textAlign = 'center';
          g.textBaseline = 'middle';
          g.fillStyle = '#9a8f74';
          g.fillText(
            env.edit ? '还没有画面：在右边上传一张横幅的图，或者点「AI 配图」' : '这一页还没有配画面',
            VW / 2,
            VH * 0.36,
          );
          return;
        }
        var x = -mod(st.ox, W0.period),
          w = W0.w,
          h = W0.h;
        if (!W0.loop) g.drawImage(strip, -st.ox, -st.oy, w, h);
        else
          for (; x < VW; x += W0.period) {
            g.drawImage(strip, x, -st.oy, w, h);
            if (W0.mirror) {
              g.save();
              g.translate(x + 2 * w, -st.oy);
              g.scale(-1, 1);
              g.drawImage(strip, 0, 0, w, h);
              g.restore();
            }
          }
        if (SC && SC.live && !env.thumb) SC.live(g, st.T, mod(st.ox, W0.period));
        var vg = g.createRadialGradient(VW / 2, VH / 2, VH * 0.5, VW / 2, VH / 2, VW * 0.74);
        vg.addColorStop(0, 'rgba(0,0,0,0)');
        vg.addColorStop(1, 'rgba(0,0,0,.26)');
        g.fillStyle = vg;
        g.fillRect(0, 0, VW, VH);
      };
      function place() {
        Array.prototype.forEach.call(layer.children, function (b, i) {
          var q = sxy(p.spots[i]),
            on = q[0] > -80 && q[0] < VW + 80;
          b.style.display = on && W0.ok ? '' : 'none';
          if (on) b.style.transform = 'translate(' + q[0].toFixed(1) + 'px,' + q[1].toFixed(1) + 'px)';
        });
        if (mcv && st.map) mcv.paint();
      }
      function spots() {
        layer.innerHTML = p.spots
          .map(function (s, i) {
            return (
              '<button type="button" class="cw-pn-s' +
              (st.sel === i ? ' on' : '') +
              (st.seen[i] ? ' seen' : '') +
              (s.x > 70 && !W0.loop ? ' lf' : '') +
              '" data-i="' +
              i +
              '"><i>' +
              (i + 1) +
              '</i><b>' +
              E(s.t) +
              '</b></button>'
            );
          })
          .join('');
        layer.classList.toggle('hide', st.hide);
        place();
      }
      function seenN() {
        return Object.keys(st.seen).length;
      }
      function ui() {
        var n = seenN(),
          all = N > 0 && n >= N;
        tag.innerHTML =
          '<span>文学情境 · ' +
          (W0.loop ? '水平 360°' : '长卷') +
          '</span>' +
          (N
            ? '<b class="' +
              (all ? 'ok' : '') +
              '">' +
              (all ? N + ' 处都看过了' : '已看 ' + n + ' / ' + N + ' 处') +
              '</b>'
            : '') +
          (p.ai && u
            ? '<em>示意图 · AI 生成</em>'
            : W0.demo
              ? '<em>' +
                (env.edit ? '还没配图：右边上传，或者点「AI 配图」' : '还没配图 · 现画的远景') +
                '</em>'
              : '');
        bar.innerHTML =
          '<button type="button" data-a="map" class="' +
          (st.map ? 'on' : '') +
          '">全景</button><button type="button" data-a="home">复位</button>' +
          (N
            ? '<button type="button" data-a="next" class="pri">' +
              (st.sel < 0 && !n ? '开始观察' : '下一处观察') +
              CW.ICO.next +
              '</button><button type="button" data-a="hide">' +
              (st.hide ? '显示热点' : '隐藏热点') +
              '</button>'
            : '') +
          (p.text
            ? '<button type="button" data-a="text" class="' + (st.text ? 'on' : '') + '">原文</button>'
            : '') +
          (p.qs.length
            ? '<button type="button" data-a="qa" class="' + (st.qa ? 'on' : '') + '">想一想</button>'
            : '');
        var s = p.spots[st.sel];
        card.className = 'cw-pn-card' + (s ? ' on' : '');
        if (s)
          card.innerHTML =
            '<div class="cw-pn-ch"><i>' +
            (st.sel + 1) +
            '</i><b>' +
            E(s.t) +
            '</b><em>' +
            (st.sel + 1) +
            ' / ' +
            N +
            '</em><button type="button" data-a="close" aria-label="收起">' +
            CW.ICO.x +
            '</button></div>' +
            (s.q ? '<blockquote>' + E(s.q) + '</blockquote>' : '') +
            (s.d ? '<p>' + CW.rich(s.d) + '</p>' : '') +
            '<div class="cw-pn-cb">' +
            (s.q
              ? '<button type="button" class="cw-btn sm" data-a="say">' +
                CW.ICO.sound +
                '<span>读原文</span></button>'
              : '') +
            '<span style="flex:1"></span><button type="button" class="cw-btn sm dark" data-a="next"><span>下一处</span>' +
            CW.ICO.next +
            '</button></div>';
        side.className = 'cw-pn-side' + (st.text || st.qa ? ' on' : '');
        if (st.text) {
          var t = E(p.text),
            q = s && s.q ? E(s.q) : '';
          if (q && t.indexOf(q) >= 0) t = t.replace(q, '<mark>' + q + '</mark>');
          side.innerHTML =
            '<div class="cw-pn-sh"><b>原文</b><button type="button" data-a="text" aria-label="关上">' +
            CW.ICO.x +
            '</button></div><div class="cw-pn-tx cw-scroll">' +
            t
              .split(/\n+/)
              .map(function (x) {
                return '<p>' + x + '</p>';
              })
              .join('') +
            '</div>';
          var mk = side.querySelector('mark');
          if (mk && mk.scrollIntoView)
            try {
              mk.scrollIntoView({ block: 'center' });
            } catch (e) {}
        } else if (st.qa) {
          side.innerHTML =
            '<div class="cw-pn-sh"><b>想一想</b><button type="button" data-a="qa" aria-label="关上">' +
            CW.ICO.x +
            '</button></div><div class="cw-pn-qa cw-scroll"></div>';
          CW.qa(side.querySelector('.cw-pn-qa'), p.qs);
        }
        mapBox.className = 'cw-pn-map' + (st.map ? ' on' : '');
        spots();
      }
      function open(i, fly) {
        st.touched = true;
        hint.classList.add('off');
        st.sel = i;
        st.seen[i] = 1;
        CW.hush(env);
        if (fly && W0.ok) {
          var t = target(i);
          glide(t[0], t[1]);
        }
        ui();
      }
      function next() {
        if (!N) return;
        var i = st.sel < 0 ? 0 : (st.sel + 1) % N;
        for (var k = 0; k < N && st.seen[i] && seenN() < N; k++) i = (i + 1) % N;
        open(i, true);
      }
      /* 全景小图：整幅画缩小了放在下面，白框是现在看到的这一段，点哪儿去哪儿 */
      function drawMap() {
        if (!W0.ok) return;
        var mw = 1180,
          mh = Math.round((mw * W0.h) / W0.w);
        if (mh > 300) {
          mh = 300;
          mw = Math.round((mh * W0.w) / W0.h);
        }
        mapBox.innerHTML = '';
        mapBox.style.width = mw + 20 + 'px';
        mcv = CW.canvas(mapBox, mw, mh, env);
        mcv.draw = function (g) {
          g.drawImage(strip, 0, 0, mw, mh);
          var k = mw / W0.w,
            x = mod(st.ox, W0.period) * k,
            vw = VW * k,
            y = st.oy * k,
            vh = VH * k;
          g.fillStyle = 'rgba(0,0,0,.34)';
          g.fillRect(0, 0, mw, mh);
          [x, x - W0.period * k, x + W0.period * k].forEach(function (xx) {
            if (xx > mw || xx + vw < 0) return;
            g.save();
            g.beginPath();
            g.rect(Math.max(0, xx), y, Math.min(mw, xx + vw) - Math.max(0, xx), vh);
            g.clip();
            g.drawImage(strip, 0, 0, mw, mh);
            g.restore();
            g.strokeStyle = '#fff';
            g.lineWidth = 3;
            g.strokeRect(xx + 1.5, y + 1.5, vw - 3, vh - 3);
          });
          p.spots.forEach(function (s, i) {
            var px = (s.x / 100) * mw,
              py = (s.y / 100) * mh;
            g.beginPath();
            g.arc(px, py, 11, 0, PI2);
            g.fillStyle = st.sel === i ? '#ffd23f' : st.seen[i] ? '#22a35a' : '#fff';
            g.fill();
            g.fillStyle = '#171717';
            g.font = '700 13px ' + CW.FONT;
            g.textAlign = 'center';
            g.textBaseline = 'middle';
            g.fillText(i + 1, px, py + 0.5);
          });
        };
        mcv.el.style.borderRadius = '10px';
        mcv.paint();
        CW.on(env, mcv.el, 'click', function (e) {
          var q = mcv.pos(e);
          st.touched = true;
          glide((q.x / mw) * W0.w - VW / 2, (q.y / mh) * W0.h - VH / 2);
        });
      }

      /* 拖动：按住画面左右（自己的图还能上下）拖；编辑的时候，拖观察点是在改它的位置 */
      var cap = null;
      CW.on(env, wrap, 'pointerdown', function (e) {
        if (e.target.closest('.cw-pn-bar,.cw-pn-card,.cw-pn-side,.cw-pn-map,.cw-pn-arr')) return;
        var sp = e.target.closest('.cw-pn-s'),
          q = cv.pos(e);
        st.touched = true;
        hint.classList.add('off');
        st.anim = null;
        st.v = 0;
        st.drag = {
          x: q.x,
          y: q.y,
          ox: st.ox,
          oy: st.oy,
          t: performance.now(),
          lx: q.x,
          lt: performance.now(),
          spot: sp ? +sp.getAttribute('data-i') : -1,
          far: 0,
        };
        cap = e.pointerId;
        try {
          wrap.setPointerCapture(cap);
        } catch (x) {}
      });
      CW.on(env, wrap, 'pointermove', function (e) {
        var d = st.drag;
        if (!d) return;
        var q = cv.pos(e),
          dx = q.x - d.x,
          dy = q.y - d.y,
          now = performance.now();
        d.far = Math.max(d.far, Math.abs(dx) + Math.abs(dy));
        if (d.spot >= 0 && env.edit) {
          if (d.far > 6) {
            var s = p.spots[d.spot];
            s.x = CW.clamp(((W0.loop ? mod(st.ox + q.x, W0.w) : st.ox + q.x) / W0.w) * 100, 0, 100);
            s.y = CW.clamp(((st.oy + q.y) / W0.h) * 100, 4, 96);
            place();
          }
          return;
        }
        st.ox = d.ox - dx;
        st.oy = d.oy - dy;
        clampO();
        st.moved = true;
        if (now - d.lt > 16) {
          st.v = -(q.x - d.lx) / ((now - d.lt) / 1000);
          d.lx = q.x;
          d.lt = now;
        }
      });
      function up(e) {
        var d = st.drag;
        if (!d) return;
        st.drag = null;
        try {
          wrap.releasePointerCapture(cap);
        } catch (x) {}
        if (d.spot >= 0) {
          if (d.far <= 6) open(d.spot, true);
          else if (env.edit && env.change)
            env.change({
              spots: p.spots.map(function (s) {
                return { t: s.t, q: s.q, d: s.d, x: +s.x.toFixed(1), y: +s.y.toFixed(1) };
              }),
            });
          st.v = 0;
          return;
        }
        if (performance.now() - d.lt > 90) st.v = 0;
      }
      CW.on(env, wrap, 'pointerup', up);
      CW.on(env, wrap, 'pointercancel', up);
      CW.on(env, wrap, 'click', function (e) {
        var ar = e.target.closest('.cw-pn-arr');
        if (ar) {
          st.touched = true;
          hint.classList.add('off');
          glide(st.ox + (ar.classList.contains('l') ? -620 : 620), st.oy);
          return;
        }
        var b = e.target.closest('[data-a]');
        if (!b) return;
        var a = b.getAttribute('data-a');
        if (a === 'next') next();
        else if (a === 'home') {
          st.sel = -1;
          home();
          ui();
        } else if (a === 'hide') {
          st.hide = !st.hide;
          ui();
        } else if (a === 'map') {
          st.map = !st.map;
          ui();
        } else if (a === 'text') {
          st.text = !st.text;
          st.qa = false;
          ui();
        } else if (a === 'qa') {
          st.qa = !st.qa;
          st.text = false;
          ui();
        } else if (a === 'close') {
          st.sel = -1;
          CW.hush(env);
          ui();
        } else if (a === 'say') {
          var s = p.spots[st.sel];
          if (s) CW.speak(env, { text: s.q, lang: 'zh', rate: 0.82 });
        }
      });

      build();
      if (W0.ok) {
        home(true);
        drawMap();
      }
      ui();
      cv.paint();
      if (env.thumb) return;
      CW.loop(
        env,
        function (dt) {
          st.T += dt;
          var before = st.ox + st.oy * 7;
          if (st.anim) {
            var A = st.anim;
            A.t = Math.min(1, A.t + dt / A.d);
            var k = A.t < 0.5 ? 2 * A.t * A.t : 1 - Math.pow(-2 * A.t + 2, 2) / 2;
            st.ox = A.x0 + A.dx * k;
            st.oy = A.y0 + A.dy * k;
            clampO();
            if (A.t >= 1) {
              st.anim = null;
              if (A.done) A.done();
            }
          } else if (!st.drag) {
            if (Math.abs(st.v) > 4) {
              st.ox += st.v * dt;
              st.v *= Math.pow(0.04, dt);
              clampO();
            } else if (!st.touched && W0.ok && !env.edit) {
              st.ox += 14 * dt;
              clampO();
            }
          }
          var ch = st.ox + st.oy * 7 !== before || st.moved;
          st.moved = false;
          if (ch) place();
          if (ch || (SC && SC.live)) cv.paint();
        },
        true,
      );
    },
  });

  CW.css = CW.css.concat([
    '.cw-pn{position:absolute;inset:0;overflow:hidden;background:#1c2420;cursor:grab;touch-action:none;user-select:none;-webkit-user-select:none}.cw-pn:active{cursor:grabbing}.cw-pn>canvas{position:absolute;left:0;top:0;display:block}',
    '.cw-pn-hd{position:absolute;left:44px;top:34px;color:#fff;text-shadow:0 2px 14px rgba(0,0,0,.55);pointer-events:none}.cw-pn-hd b{display:block;font-family:' +
      KAI +
      ';font-size:56px;font-weight:700;letter-spacing:6px;line-height:1.15}.cw-pn-hd span{display:block;font-size:21px;letter-spacing:3px;margin-top:6px;opacity:.94}',
    '.cw-pn-tag{position:absolute;right:36px;top:34px;display:flex;gap:10px;align-items:center;pointer-events:none}.cw-pn-tag span,.cw-pn-tag b,.cw-pn-tag em{height:38px;padding:0 16px;border-radius:19px;display:inline-flex;align-items:center;font-size:17px;font-style:normal;font-weight:600;background:rgba(20,26,24,.56);color:#fff;backdrop-filter:blur(6px)}.cw-pn-tag b{background:rgba(255,255,255,.92);color:#171717}.cw-pn-tag b.ok{background:#22a35a;color:#fff}.cw-pn-tag em{font-weight:500;font-size:15px;background:rgba(20,26,24,.4)}',
    '.cw-pn-spots{position:absolute;left:0;top:0;width:0;height:0}.cw-pn-spots.hide{display:none}',
    '.cw-stage .cw-pn-s{position:absolute;left:0;top:0;display:flex;align-items:center;gap:10px;margin:-23px 0 0 -23px;height:46px;white-space:nowrap;cursor:pointer}.cw-pn.edit .cw-pn-s{cursor:move}',
    '.cw-pn-s i{position:relative;flex:none;width:46px;height:46px;border-radius:50%;background:#fff;color:#171717;font-style:normal;font-weight:800;font-size:20px;display:grid;place-items:center;box-shadow:0 4px 16px rgba(0,0,0,.4)}.cw-pn-s i::after{content:"";position:absolute;inset:-9px;border-radius:50%;border:3px solid rgba(255,255,255,.85);animation:cwPnPulse 2.2s ease-out infinite}',
    '@keyframes cwPnPulse{0%{transform:scale(.72);opacity:.95}100%{transform:scale(1.5);opacity:0}}',
    '.cw-pn-s b{height:40px;padding:0 16px;border-radius:20px;background:rgba(20,26,24,.66);color:#fff;font-size:20px;font-weight:700;display:inline-flex;align-items:center;backdrop-filter:blur(6px);letter-spacing:1px}.cw-pn-s.lf{flex-direction:row-reverse;margin-left:0;transform-origin:23px 23px}',
    '.cw-pn-s.seen i{background:#22a35a;color:#fff}.cw-pn-s.seen i::after{display:none}.cw-pn-s.on i{background:#ffd23f;color:#171717;transform:scale(1.14)}.cw-pn-s.on b{background:#ffd23f;color:#171717}',
    '.cw-pn-bar{position:absolute;left:50%;bottom:30px;transform:translateX(-50%);display:flex;gap:8px;padding:8px;border-radius:999px;background:rgba(20,26,24,.6);backdrop-filter:blur(10px);box-shadow:0 10px 30px rgba(0,0,0,.3);cursor:default}',
    '.cw-stage .cw-pn-bar button{height:50px;padding:0 22px;border-radius:25px;color:#fff;font-size:19px;font-weight:600;display:inline-flex;align-items:center;gap:6px;white-space:nowrap}.cw-stage .cw-pn-bar button:hover{background:rgba(255,255,255,.14)}.cw-stage .cw-pn-bar button.on{background:rgba(255,255,255,.24)}.cw-stage .cw-pn-bar button.pri{background:#fff;color:#171717;font-weight:700;padding:0 18px 0 24px}.cw-pn-bar svg{width:20px;height:20px}',
    '.cw-pn-card{position:absolute;left:88px;bottom:112px;width:560px;max-height:560px;padding:22px 24px 18px;border-radius:24px;background:rgba(252,251,246,.96);box-shadow:0 20px 60px rgba(0,0,0,.36);opacity:0;transform:translateY(16px);pointer-events:none;transition:opacity .25s,transform .25s;cursor:default;display:flex;flex-direction:column}.cw-pn-card.on{opacity:1;transform:none;pointer-events:auto}',
    '.cw-pn-ch{display:flex;align-items:center;gap:12px}.cw-pn-ch i{flex:none;width:36px;height:36px;border-radius:50%;background:#ffd23f;color:#171717;font-style:normal;font-weight:800;font-size:18px;display:grid;place-items:center}.cw-pn-ch b{font-size:27px;letter-spacing:1px}.cw-pn-ch em{font-style:normal;font-size:16px;color:#9a9a97;margin-left:auto}.cw-stage .cw-pn-ch button{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#7a7a77}.cw-pn-ch button svg{width:18px;height:18px}',
    '.cw-pn-card blockquote{margin:14px 0 0;padding:12px 16px;border-left:5px solid #c9a34a;background:#f6f1df;border-radius:0 12px 12px 0;font-family:' +
      KAI +
      ';font-size:27px;line-height:1.62;color:#2a2418}.cw-pn-card p{margin:12px 0 0;font-size:20px;line-height:1.68;color:#333;overflow:auto}.cw-pn-card p b{color:#b3541e}',
    '.cw-pn-cb{display:flex;align-items:center;gap:10px;margin-top:14px}',
    '.cw-pn-side{position:absolute;right:88px;top:92px;bottom:112px;width:520px;padding:20px 22px;border-radius:24px;background:rgba(252,251,246,.96);box-shadow:0 20px 60px rgba(0,0,0,.36);display:none;flex-direction:column;cursor:default}.cw-pn-side.on{display:flex}',
    '.cw-pn-sh{display:flex;align-items:center;justify-content:space-between;margin-bottom:8px}.cw-pn-sh b{font-size:24px}.cw-stage .cw-pn-sh button{width:34px;height:34px;border-radius:50%;display:grid;place-items:center;color:#7a7a77}.cw-pn-sh button svg{width:18px;height:18px}',
    '.cw-pn-tx{flex:1;min-height:0;overflow:auto;font-family:' +
      KAI +
      ';font-size:27px;line-height:1.86;color:#2a2418;user-select:text;-webkit-user-select:text}.cw-pn-tx p{margin:0 0 .5em;text-indent:2em}.cw-pn-tx mark{background:#ffe08a;color:inherit;border-radius:4px;padding:1px 0}.cw-pn-qa{flex:1;min-height:0;overflow:auto}',
    '.cw-pn-map{position:absolute;left:50%;bottom:112px;transform:translateX(-50%);padding:10px;border-radius:18px;background:rgba(20,26,24,.7);backdrop-filter:blur(10px);box-shadow:0 14px 40px rgba(0,0,0,.4);display:none;cursor:pointer}.cw-pn-map.on{display:block}.cw-pn-map canvas{display:block}',
    '.cw-stage .cw-pn-arr{position:absolute;top:50%;margin-top:-34px;width:56px;height:68px;border-radius:16px;background:rgba(20,26,24,.42);color:#fff;display:grid;place-items:center;backdrop-filter:blur(6px)}.cw-pn-arr.l{left:14px}.cw-pn-arr.r{right:14px}.cw-pn-arr svg{width:26px;height:26px}.cw-stage .cw-pn-arr:hover{background:rgba(20,26,24,.66)}',
    '.cw-pn-hint{position:absolute;left:0;right:0;top:46%;text-align:center;pointer-events:none;transition:opacity .5s}.cw-pn-hint.off{opacity:0}.cw-pn-hint span{display:inline-block;padding:12px 26px;border-radius:999px;background:rgba(20,26,24,.56);color:#fff;font-size:21px;letter-spacing:2px;backdrop-filter:blur(6px)}',
  ]);
});
