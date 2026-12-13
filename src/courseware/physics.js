import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 物理：仿真实验（斜面、抛体、单摆、浮力、电路、凸透镜成像、晾衣绳）
   每个仿真都是「公式 + 画布」：拖参数，画面、图像、读数一起变
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var el = CW.el,
    G = CW.G,
    C = CW.COL,
    sin = Math.sin,
    cos = Math.cos,
    PI = Math.PI;
  var g0 = 10;
  function f1(v) {
    return CW.fx(v, 1);
  }
  function f2(v) {
    return CW.fx(v, 2);
  }
  function vec(g, x, y, dx, dy, c, label, o) {
    o = o || {};
    G.arrow(g, x, y, x + dx, y + dy, {
      c: c,
      w: o.w || 4,
      label: label,
      size: 20,
      dash: o.dash,
      lo: o.lo || 18,
    });
  }
  function box(g, x, y, w, h, c, r) {
    g.save();
    G.rr(g, x, y, w, h, r === undefined ? 8 : r);
    g.fillStyle = c;
    g.fill();
    g.restore();
  }
  var SIM = {};

  /* ---------- 斜面 ---------- */
  function inclineAt(v, t) {
    var th = CW.rad(v.theta),
      s = sin(th),
      c = cos(th),
      mu = v.mu,
      L = 5,
      slide = Math.tan(th) > mu + 1e-9,
      o = { N: v.m * g0 * c, gx: v.m * g0 * s };
    var fk = mu * v.m * g0 * c;
    function rest(pos) {
      o.s = pos;
      o.v = 0;
      o.a = 0;
      o.f = o.gx;
      o.ft = '静摩擦力';
      o.ph = '静止（下滑分力 ≤ 最大静摩擦力）';
    }
    if (v.v0 > 0) {
      var a1 = g0 * (s + mu * c),
        t1 = v.v0 / a1,
        s1 = (v.v0 * v.v0) / (2 * a1);
      if (s1 >= L) {
        var tt = (v.v0 - Math.sqrt(v.v0 * v.v0 - 2 * a1 * L)) / a1;
        o.end = tt;
        t = Math.min(t, tt);
        o.s = v.v0 * t - (a1 * t * t) / 2;
        o.v = v.v0 - a1 * t;
        o.a = -a1;
        o.f = -fk;
        o.ft = '滑动摩擦力';
        o.ph = t >= tt ? '冲到顶端了' : '沿斜面向上减速';
        return o;
      }
      if (!slide) {
        o.end = t1 + 0.6;
        if (t < t1) {
          o.s = v.v0 * t - (a1 * t * t) / 2;
          o.v = v.v0 - a1 * t;
          o.a = -a1;
          o.f = -fk;
          o.ft = '滑动摩擦力';
          o.ph = '沿斜面向上减速';
        } else rest(s1);
        return o;
      }
      var a2 = g0 * (s - mu * c),
        t2 = Math.sqrt((2 * s1) / a2);
      o.end = t1 + t2;
      t = Math.min(t, o.end);
      if (t < t1) {
        o.s = v.v0 * t - (a1 * t * t) / 2;
        o.v = v.v0 - a1 * t;
        o.a = -a1;
        o.f = -fk;
        o.ph = '沿斜面向上减速';
      } else {
        var q = t - t1;
        o.s = s1 - (a2 * q * q) / 2;
        o.v = -a2 * q;
        o.a = -a2;
        o.f = fk;
        o.ph = t >= o.end ? '回到底端' : '沿斜面向下加速';
      }
      o.ft = '滑动摩擦力';
      return o;
    }
    if (!slide) {
      o.end = 0;
      rest(L);
      return o;
    }
    var a = g0 * (s - mu * c);
    o.end = Math.sqrt((2 * L) / a);
    t = Math.min(t, o.end);
    o.s = L - (a * t * t) / 2;
    o.v = -a * t;
    o.a = -a;
    o.f = fk;
    o.ft = '滑动摩擦力';
    o.ph = t >= o.end ? '滑到底端' : '沿斜面向下加速';
    return o;
  }
  SIM.incline = {
    name: '斜面上的物体',
    anim: 'play',
    task: '质量为 m 的物块放在倾角为 θ 的斜面上，物块和斜面间的动摩擦因数为 μ（最大静摩擦力按滑动摩擦力算），斜面长 5 m，g 取 10 m/s²。改变倾角和 μ，看物块会不会滑、滑得多快。',
    params: [
      { k: 'theta', l: '倾角 θ', min: 5, max: 60, step: 1, val: 30, unit: '°' },
      { k: 'mu', l: '动摩擦因数 μ', min: 0, max: 1, step: 0.01, val: 0.2 },
      { k: 'm', l: '质量 m', min: 0.5, max: 5, step: 0.5, val: 1, unit: 'kg' },
      { k: 'v0', l: '沿斜面向上的初速度 v₀', min: 0, max: 8, step: 0.5, val: 0, unit: 'm/s' },
    ],
    opts: [
      ['dec', '把重力分解', 0],
      ['F', '画出受力', 1],
    ],
    at: function (S) {
      S.st = inclineAt(S.v, S.t);
    },
    end: function (S) {
      return inclineAt(S.v, 0).end;
    },
    draw: function (g, S, W, H) {
      var v = S.v,
        th = CW.rad(v.theta),
        st = S.st,
        Lp = Math.min(W - 150, (H - 190) / sin(CW.rad(60))),
        x0 = 66,
        y0 = H - 64,
        bx = x0 + Lp * cos(th),
        by = y0 - Lp * sin(th);
      g.save();
      g.beginPath();
      g.moveTo(x0, y0);
      g.lineTo(bx, y0);
      g.lineTo(bx, by);
      g.closePath();
      g.fillStyle = '#eef1f5';
      g.fill();
      g.strokeStyle = '#8b96a8';
      g.lineWidth = 2.5;
      g.lineJoin = 'round';
      g.stroke();
      g.restore();
      G.ground(g, 20, W - 20, y0);
      G.arc(g, x0, y0, 62, 0, -th, C.amber, 'θ = ' + v.theta + '°');
      var bw = 70,
        bh = 46,
        k = (bw / 2 + (st.s / 5) * (Lp - bw)) / Lp,
        px = x0 + k * Lp * cos(th),
        py = y0 - k * Lp * sin(th);
      g.save();
      g.translate(px, py);
      g.rotate(-th);
      box(g, -bw / 2, -bh, bw, bh, C.blue, 7);
      G.text(g, 'm', 0, -bh / 2, {
        c: '#fff',
        size: 22,
        bold: 1,
        align: 'center',
        base: 'middle',
        font: 'Georgia,serif',
      });
      g.restore();
      var cx = px - (sin(th) * bh) / 2,
        cy = py - (cos(th) * bh) / 2,
        sc = 120 / (v.m * g0),
        ux = cos(th),
        uy = -sin(th),
        nx = -sin(th),
        ny = -cos(th);
      if (S.on.F) {
        if (S.on.dec) {
          vec(g, cx, cy, -ux * st.gx * sc, -uy * st.gx * sc, '#b08900', 'mg sinθ', { dash: [7, 5], w: 3 });
          vec(g, cx, cy, -nx * st.N * sc, -ny * st.N * sc, '#b08900', 'mg cosθ', {
            dash: [7, 5],
            w: 3,
            lo: 34,
          });
        }
        vec(g, cx, cy, 0, v.m * g0 * sc, C.ink, 'G');
        vec(g, cx, cy, nx * st.N * sc, ny * st.N * sc, C.violet, 'N');
        if (Math.abs(st.f) > 0.01) vec(g, cx, cy, ux * st.f * sc, uy * st.f * sc, C.red, 'f');
      }
      if (Math.abs(st.v) > 0.02)
        G.arrow(g, cx + nx * 46, cy + ny * 46, cx + nx * 46 + ux * st.v * 14, cy + ny * 46 + uy * st.v * 14, {
          c: C.green,
          w: 3.5,
          label: 'v',
          size: 20,
        });
      G.text(g, st.ph, 24, 36, { size: 20, bold: 1, c: st.v === 0 && st.a === 0 ? C.amber : C.ink2 });
    },
    reads: [
      { k: 'a', l: '加速度大小', u: 'm/s²' },
      { k: 'v', l: '速度大小', u: 'm/s' },
      { k: 'N', l: '支持力 N', u: 'N' },
      { k: 'f', l: '摩擦力 f', u: 'N' },
      { k: 'gx', l: '下滑分力 mg sinθ', u: 'N' },
      { k: 'fm', l: '最大静摩擦 μN', u: 'N' },
    ],
    read: function (S) {
      var s = S.st;
      return {
        a: f2(Math.abs(s.a)),
        v: f2(Math.abs(s.v)),
        N: f2(s.N),
        f: f2(Math.abs(s.f)),
        gx: f2(s.gx),
        fm: f2(S.v.mu * s.N),
      };
    },
    plotT: 'v – t 图像（沿斜面向上为正）',
    plot: function (S) {
      var end = Math.max(inclineAt(S.v, 0).end, 0.5),
        pts = [],
        n = 80;
      for (var i = 0; i <= n; i++) {
        var t = (end * i) / n;
        pts.push([t, inclineAt(S.v, t).v]);
      }
      return {
        xl: 't / s',
        yl: 'v / m·s⁻¹',
        series: [{ pts: pts, c: C.blue }],
        dots: [{ x: Math.min(S.t, end), y: S.st.v, c: C.red }],
        xr: [0, end],
      };
    },
  };

  /* ---------- 抛体 ---------- */
  function projInfo(v) {
    var th = CW.rad(v.theta),
      vx = v.v0 * cos(th),
      vy = v.v0 * sin(th),
      T = (vy + Math.sqrt(vy * vy + 2 * v.g * v.h)) / v.g;
    return { vx: vx, vy: vy, T: T, R: vx * T, H: v.h + (vy > 0 ? (vy * vy) / (2 * v.g) : 0) };
  }
  SIM.projectile = {
    name: '抛体运动',
    anim: 'play',
    task: '小球从高 h 处以初速度 v₀ 抛出，v₀ 与水平方向的夹角为 θ（θ = 0 就是平抛），不计空气阻力。水平方向和竖直方向分别做什么运动？',
    params: [
      { k: 'v0', l: '初速度 v₀', min: 2, max: 20, step: 0.5, val: 10, unit: 'm/s' },
      { k: 'theta', l: '抛射角 θ', min: 0, max: 80, step: 1, val: 45, unit: '°' },
      { k: 'h', l: '抛出点高度 h', min: 0, max: 10, step: 0.5, val: 0, unit: 'm' },
      { k: 'g', l: '重力加速度 g', min: 1.6, max: 20, step: 0.1, val: 10, unit: 'm/s²' },
    ],
    opts: [
      ['comp', '速度的分解', 1],
      ['strobe', '频闪（每 0.2 s 一个）', 1],
      ['keep', '保留上一次的轨迹', 0],
    ],
    init: function (S) {
      S.trails = S.trails || [];
    },
    onParam: function (S, old) {
      if (S.on.keep && old) {
        var I = projInfo(old),
          pts = [];
        for (var i = 0; i <= 60; i++) {
          var t = (I.T * i) / 60;
          pts.push([I.vx * t, old.h + I.vy * t - (old.g * t * t) / 2]);
        }
        S.trails.push(pts);
        if (S.trails.length > 5) S.trails.shift();
      }
    },
    at: function (S) {
      var I = projInfo(S.v),
        t = Math.min(S.t, I.T);
      S.I = I;
      S.st = { x: I.vx * t, y: S.v.h + I.vy * t - (S.v.g * t * t) / 2, vx: I.vx, vy: I.vy - S.v.g * t, t: t };
    },
    end: function (S) {
      return projInfo(S.v).T;
    },
    draw: function (g, S, W, H) {
      var v = S.v,
        I = S.I,
        st = S.st,
        ww = Math.max(I.R * 1.12, 8),
        wh = Math.max(I.H * 1.22, 4);
      (S.on.keep ? S.trails : []).forEach(function (tr) {
        tr.forEach(function (q) {
          ww = Math.max(ww, q[0] * 1.1);
          wh = Math.max(wh, q[1] * 1.2);
        });
      });
      var k = Math.min((W - 130) / ww, (H - 120) / wh),
        x0 = 80,
        y0 = Math.min(H - 56, (H + wh * k) / 2 + 24),
        X = function (x) {
          return x0 + x * k;
        },
        Y = function (y) {
          return y0 - y * k;
        };
      G.ground(g, 20, W - 20, y0);
      if (v.h > 0) {
        box(g, X(0) - 50, Y(v.h), 50, v.h * k, '#e3e7ee', 4);
        G.text(g, 'h = ' + CW.trim0(v.h, 1) + ' m', X(0) - 56, Y(v.h / 2), {
          c: C.ink2,
          size: 16,
          align: 'right',
          base: 'middle',
        });
      }
      var st2 = CW.ticks(0, ww, 8);
      st2.forEach(function (m) {
        if (m <= 0) return;
        G.line(g, X(m), y0, X(m), y0 + 7, '#8b8a85', 1.5);
        G.text(g, CW.trim0(m, 1), X(m), y0 + 26, { c: '#8b8a85', size: 15, align: 'center' });
      });
      G.text(g, 'x / m', W - 30, y0 + 26, { c: '#8b8a85', size: 15, align: 'right' });
      if (S.on.keep)
        S.trails.forEach(function (tr) {
          g.save();
          g.beginPath();
          tr.forEach(function (q, i) {
            if (i) g.lineTo(X(q[0]), Y(q[1]));
            else g.moveTo(X(q[0]), Y(q[1]));
          });
          g.strokeStyle = '#c9c8c2';
          g.lineWidth = 2.5;
          g.stroke();
          g.restore();
        });
      g.save();
      g.beginPath();
      for (var i = 0; i <= 80; i++) {
        var t = (I.T * i) / 80,
          x = I.vx * t,
          y = v.h + I.vy * t - (v.g * t * t) / 2;
        if (i) g.lineTo(X(x), Y(y));
        else g.moveTo(X(x), Y(y));
      }
      g.strokeStyle = '#c3d8fb';
      g.lineWidth = 3;
      g.setLineDash([8, 7]);
      g.stroke();
      g.restore();
      g.save();
      g.beginPath();
      var n = Math.max(2, Math.round((st.t / I.T) * 80));
      for (i = 0; i <= n; i++) {
        var t3 = (st.t * i) / n;
        if (i) g.lineTo(X(I.vx * t3), Y(v.h + I.vy * t3 - (v.g * t3 * t3) / 2));
        else g.moveTo(X(0), Y(v.h));
      }
      g.strokeStyle = C.blue;
      g.lineWidth = 4;
      g.lineCap = 'round';
      g.stroke();
      g.restore();
      if (S.on.strobe)
        for (var ts = 0; ts <= st.t + 1e-6; ts += 0.2) {
          var sx = I.vx * ts,
            sy = v.h + I.vy * ts - (v.g * ts * ts) / 2;
          G.dot(g, X(sx), Y(sy), 6, '#fff', C.blue);
          G.line(g, X(sx), Y(sy) + 8, X(sx), y0, '#d7e5fb', 1.2, [3, 5]);
        }
      if (I.vy > 0) {
        var tm = I.vy / v.g,
          hx = I.vx * tm;
        G.line(g, X(hx), Y(I.H), X(hx), y0, C.amber, 1.5, [6, 5]);
        G.text(g, '最高点 ' + f2(I.H) + ' m', X(hx), Y(I.H) - 14, {
          c: C.amber,
          size: 17,
          bold: 1,
          align: 'center',
          halo: 1,
        });
      }
      G.text(g, '射程 ' + f2(I.R) + ' m', X(I.R), y0 - 14, {
        c: C.red,
        size: 17,
        bold: 1,
        align: 'center',
        halo: 1,
      });
      G.dot(g, X(I.R), y0, 5, C.red);
      var bx = X(st.x),
        by = Y(st.y),
        vs = 6;
      if (S.on.comp) {
        vec(g, bx, by, st.vx * vs, 0, C.teal, 'vₓ', { w: 3 });
        if (Math.abs(st.vy) > 0.05) vec(g, bx, by, 0, -st.vy * vs, C.red, 'vᵧ', { w: 3 });
      }
      vec(g, bx, by, st.vx * vs, -st.vy * vs, C.ink, 'v', { w: 3.5 });
      G.dot(g, bx, by, 13, C.blue, '#fff');
    },
    reads: [
      { k: 'T', l: '飞行时间', u: 's' },
      { k: 'R', l: '射程', u: 'm' },
      { k: 'H', l: '最大高度', u: 'm' },
      { k: 't', l: '当前时刻', u: 's' },
      { k: 'vx', l: '水平分速度 vₓ', u: 'm/s' },
      { k: 'vy', l: '竖直分速度 vᵧ', u: 'm/s' },
    ],
    read: function (S) {
      var s = S.st,
        I = S.I;
      return { T: f2(I.T), R: f2(I.R), H: f2(I.H), t: f2(s.t), vx: f2(s.vx), vy: f2(s.vy) };
    },
    plotT: '分速度 – 时间图像',
    plot: function (S) {
      var I = S.I;
      return {
        xl: 't / s',
        yl: 'v / m·s⁻¹',
        xr: [0, I.T],
        series: [
          {
            pts: [
              [0, I.vx],
              [I.T, I.vx],
            ],
            c: C.teal,
            name: 'vₓ',
          },
          {
            pts: [
              [0, I.vy],
              [I.T, I.vy - S.v.g * I.T],
            ],
            c: C.red,
            name: 'vᵧ（向上为正）',
          },
        ],
        dots: [
          { x: S.st.t, y: S.st.vx, c: C.teal },
          { x: S.st.t, y: S.st.vy, c: C.red },
        ],
      };
    },
  };

  /* ---------- 单摆 ---------- */
  SIM.pendulum = {
    name: '单摆',
    anim: 'run',
    task: '一根不可伸长的细线下面挂一个小球，拉开一个小角度后放手。改变摆长、摆角、小球质量和重力加速度，看哪些量会改变周期。',
    params: [
      { k: 'L', l: '摆长 L', min: 0.2, max: 2, step: 0.05, val: 1, unit: 'm' },
      { k: 'th', l: '释放时的摆角 θ₀', min: 2, max: 60, step: 1, val: 8, unit: '°' },
      { k: 'm', l: '小球质量 m', min: 0.1, max: 2, step: 0.1, val: 0.5, unit: 'kg' },
      { k: 'g', l: '重力加速度 g', min: 1.6, max: 25, step: 0.1, val: 9.8, unit: 'm/s²' },
    ],
    opts: [['E', '能量条', 1]],
    init: function (S) {
      S.th = CW.rad(S.v.th);
      S.w = 0;
      S.hist = [];
      S.cross = [];
      S.n = 0;
      S.T = 0;
    },
    tick: function (S, dt) {
      var v = S.v,
        k = v.g / v.L,
        n = Math.max(1, Math.round(dt / 0.002)),
        h = dt / n;
      for (var i = 0; i < n; i++) {
        var th = S.th,
          w = S.w,
          k1w = -k * sin(th),
          k2t = w + (h / 2) * k1w,
          k2w = -k * sin(th + (h / 2) * w),
          k3t = w + (h / 2) * k2w,
          k3w = -k * sin(th + (h / 2) * k2t),
          k4t = w + h * k3w,
          k4w = -k * sin(th + h * k3t);
        var nth = th + (h / 6) * (w + 2 * k2t + 2 * k3t + k4t),
          nw = w + (h / 6) * (k1w + 2 * k2w + 2 * k3w + k4w);
        var tt = S.t - dt + (i + 1) * h;
        if (th < 0 && nth >= 0) {
          S.cross.push(tt);
          if (S.cross.length > 1) {
            S.T = S.cross[S.cross.length - 1] - S.cross[S.cross.length - 2];
            S.n = S.cross.length - 1;
          }
        }
        S.th = nth;
        S.w = nw;
      }
      S.hist.push([S.t, CW.deg(S.th)]);
      if (S.hist.length > 900) S.hist.shift();
    },
    draw: function (g, S, W, H) {
      var v = S.v,
        px = W / 2,
        py = 62,
        k = (H - 210) / 2,
        bx = px + v.L * k * sin(S.th),
        by = py + v.L * k * cos(S.th),
        r = 14 + 14 * Math.pow(v.m, 1 / 3),
        t0 = CW.rad(v.th);
      box(g, px - 120, py - 16, 240, 14, '#8b96a8', 4);
      for (var i = -110; i < 120; i += 20) G.line(g, px + i, py - 16, px + i + 12, py - 30, '#b8c0cc', 1.5);
      G.line(g, px, py, px, py + v.L * k + 40, '#c9c8c2', 1.5, [6, 6]);
      g.save();
      g.beginPath();
      g.arc(px, py, v.L * k, PI / 2 - t0, PI / 2 + t0);
      g.strokeStyle = '#d7e5fb';
      g.lineWidth = 3;
      g.setLineDash([4, 7]);
      g.stroke();
      g.restore();
      G.line(g, px, py, bx, by, C.ink, 2.5);
      if (Math.abs(S.th) > 0.02)
        G.arc(g, px, py, 70, PI / 2, PI / 2 - S.th, C.amber, f1(Math.abs(CW.deg(S.th))) + '°');
      var gr = g.createRadialGradient(bx - r * 0.35, by - r * 0.35, r * 0.1, bx, by, r);
      gr.addColorStop(0, '#7fb0f7');
      gr.addColorStop(1, '#1f5fc4');
      g.fillStyle = gr;
      g.beginPath();
      g.arc(bx, by, r, 0, 6.2832);
      g.fill();
      G.dot(g, px, py, 5, C.ink);
      G.text(g, 'L = ' + f2(v.L) + ' m', px + 14, py + (v.L * k) / 2, { c: C.ink2, size: 17, halo: 1 });
      if (S.on.E) {
        var Em = v.m * v.g * v.L * (1 - cos(t0)) || 1e-9,
          Ep = v.m * v.g * v.L * (1 - cos(S.th)),
          Ek = (v.m * Math.pow(v.L * S.w, 2)) / 2,
          x0 = 30,
          y0 = H - 96,
          bw = 230;
        [
          ['动能 Eₖ', Ek, C.red],
          ['重力势能 Eₚ', Ep, C.blue],
          ['机械能', Ek + Ep, C.green],
        ].forEach(function (b, j) {
          var y = y0 + j * 30;
          G.text(g, b[0], x0, y + 15, { size: 16, c: C.ink2 });
          box(g, x0 + 112, y, bw, 18, '#eeeeec', 9);
          box(g, x0 + 112, y, Math.max(2, bw * CW.clamp(b[1] / Em, 0, 1.05)), 18, b[2], 9);
          G.text(g, CW.fx(b[1], 3) + ' J', x0 + 112 + bw + 10, y + 15, { size: 16, c: C.ink2 });
        });
      }
      G.text(g, '已经完成 ' + S.n + ' 次全振动', W - 26, 36, {
        size: 19,
        bold: 1,
        c: C.ink2,
        align: 'right',
      });
    },
    reads: [
      { k: 'T0', l: '公式周期 2π√(L/g)', u: 's' },
      { k: 'T', l: '实测周期', u: 's' },
      { k: 'th', l: '摆角', u: '°' },
      { k: 'v', l: '小球速度', u: 'm/s' },
    ],
    read: function (S) {
      return {
        T0: CW.fx(2 * PI * Math.sqrt(S.v.L / S.v.g), 3),
        T: S.T ? CW.fx(S.T, 3) : '—',
        th: f1(CW.deg(S.th)),
        v: f2(Math.abs(S.v.L * S.w)),
      };
    },
    plotT: '摆角 – 时间图像',
    plot: function (S) {
      var t1 = Math.max(S.t, 6),
        a = S.v.th * 1.15;
      return {
        xl: 't / s',
        yl: 'θ / °',
        xr: [t1 - 6, t1],
        yr: [-a, a],
        series: [
          {
            pts: S.hist.filter(function (q) {
              return q[0] >= t1 - 6;
            }),
            c: C.blue,
          },
        ],
      };
    },
    note: '摆角大于 10° 以后，实测周期会比公式算的略长：公式只在小角度时成立。',
  };

  /* ---------- 浮力 ---------- */
  SIM.buoyancy = {
    name: '浮力',
    modes: [
      ['sink', '浮沉条件'],
      ['weigh', '称重法测浮力'],
    ],
    anim: 'live',
    task: '把物体放进液体里：它是上浮、悬浮还是下沉，由什么决定？用弹簧测力计吊着物体慢慢浸入液体，示数怎么变？',
    params: function (S) {
      var a = [
        {
          k: 'ro',
          l: '物体的密度 ρ物',
          min: 0.2,
          max: 8,
          step: 0.1,
          val: S.mode === 'weigh' ? 2.7 : 0.6,
          unit: 'g/cm³',
        },
        { k: 'rl', l: '液体的密度 ρ液', min: 0.8, max: 1.4, step: 0.01, val: 1, unit: 'g/cm³' },
        { k: 'V', l: '物体的体积 V', min: 100, max: 1000, step: 50, val: 500, unit: 'cm³' },
      ];
      if (S.mode === 'weigh')
        a.push({ k: 'dep', l: '下表面浸入的深度', min: 0, max: 20, step: 0.2, val: 0, unit: 'cm' });
      return a;
    },
    opts: [['F', '画出受力', 1]],
    init: function (S) {
      var a = Math.pow(S.v.V, 1 / 3);
      S.a = a;
      S.yb = a + 7;
      S.vy = 0;
      S.go = false;
      S.w = 0;
    },
    actions: function (S, api) {
      return S.mode === 'sink'
        ? [
            [
              '松手',
              function () {
                S.go = true;
              },
              'pri',
            ],
            [
              '放回水中',
              function () {
                api.reset();
              },
            ],
          ]
        : [];
    },
    tick: function (S, dt) {
      S.w += dt;
      var v = S.v,
        a = (S.a = Math.pow(v.V, 1 / 3)),
        D = S.mode === 'weigh' ? 22 : 34;
      if (S.mode === 'weigh') {
        S.yb = v.dep;
        S.hs = CW.clamp(S.yb, 0, a);
      } else {
        S.hs = CW.clamp(S.yb, 0, a);
        if (S.go) {
          var m = v.ro * v.V,
            Fn = v.ro * v.V - v.rl * a * a * S.hs,
            acc = (Fn / m) * 260 - 3.2 * S.vy;
          S.vy += acc * dt;
          S.yb += S.vy * dt;
          if (S.yb >= D) {
            S.yb = D;
            if (S.vy > 0) S.vy = 0;
          }
          if (S.yb < 0.02) {
            S.yb = 0.02;
            S.vy = 0;
          }
          S.hs = CW.clamp(S.yb, 0, a);
        }
      }
      S.G = (v.ro * v.V) / 100;
      S.Fb = (v.rl * a * a * S.hs) / 100;
      S.bot = S.mode === 'sink' && S.yb >= D - 0.01;
    },
    draw: function (g, S, W, H) {
      var v = S.v,
        a = S.a,
        th = Math.min(500, H - 110),
        sc = th / 38.5,
        tw = Math.round(sc * 34),
        tx = (W - tw) / 2 + (S.mode === 'weigh' ? 40 : 0),
        ty = H - 60 - th,
        D = S.mode === 'weigh' ? 22 : 34,
        rise = (S.hs * a * a) / ((tw / sc) * (tw / sc)),
        wy = ty + th - (D + rise) * sc;
      var liq = v.rl >= 1.08 ? '#bfe0d6' : v.rl <= 0.9 ? '#f3e3c2' : '#cfe4fb';
      box(g, tx, wy, tw, ty + th - wy, liq, 0);
      g.save();
      g.strokeStyle = '#fff';
      g.globalAlpha = 0.7;
      g.lineWidth = 2;
      g.beginPath();
      for (var x = 0; x <= tw; x += 8) {
        var yy = wy + Math.sin(x / 26 + S.w * 2.2) * 2;
        if (x) g.lineTo(tx + x, yy);
        else g.moveTo(tx, yy);
      }
      g.stroke();
      g.restore();
      g.save();
      g.strokeStyle = '#6d7a8c';
      g.lineWidth = 5;
      g.lineJoin = 'round';
      g.beginPath();
      g.moveTo(tx, ty);
      g.lineTo(tx, ty + th);
      g.lineTo(tx + tw, ty + th);
      g.lineTo(tx + tw, ty);
      g.stroke();
      g.restore();
      G.ground(g, 20, W - 20, ty + th + 3);
      G.text(g, v.rl >= 1.08 ? '盐水' : v.rl <= 0.9 ? '酒精' : '水', tx + tw - 14, ty + th - 16, {
        c: '#5c7896',
        size: 18,
        align: 'right',
      });
      var bw = a * sc,
        bx = tx + tw / 2 - bw / 2,
        bBot = wy + S.yb * sc,
        bTop = bBot - bw;
      var col = v.ro < 1 ? '#d7a55a' : v.ro < 3 ? '#9aa5b4' : '#6b7684';
      if (S.mode === 'weigh') {
        var sx = tx + tw / 2,
          sy = 12,
          max = Math.max(5, Math.ceil((v.ro * 1000) / 100 / 5) * 5),
          read = S.G - S.Fb;
        box(g, sx - 34, sy, 68, 110, '#fff', 12);
        g.save();
        G.rr(g, sx - 34, sy, 68, 110, 12);
        g.strokeStyle = '#8b96a8';
        g.lineWidth = 2.5;
        g.stroke();
        g.restore();
        for (var i = 0; i <= 10; i++) {
          var yy2 = sy + 14 + i * 8.2;
          G.line(g, sx - 16, yy2, sx - (i % 5 ? 6 : 0), yy2, '#8b8a85', 1.5);
          if (i % 5 === 0)
            G.text(g, CW.trim0((max * i) / 10, 1), sx + 6, yy2 + 5, { size: 13, c: '#8b8a85' });
        }
        var pyy = sy + 14 + CW.clamp(read / max, 0, 1) * 82;
        g.save();
        g.fillStyle = C.red;
        g.beginPath();
        g.moveTo(sx - 28, pyy);
        g.lineTo(sx - 16, pyy - 6);
        g.lineTo(sx - 16, pyy + 6);
        g.closePath();
        g.fill();
        g.restore();
        G.line(g, sx, sy + 110, sx, bTop, C.ink, 2);
        G.text(g, '示数 ' + f2(read) + ' N', sx + 48, sy + 62, { size: 22, bold: 1, c: C.red });
      }
      box(g, bx, bTop, bw, bw, col, 6);
      G.text(g, 'ρ物 = ' + CW.trim0(v.ro, 1), bx + bw / 2, bTop + bw / 2, {
        c: '#fff',
        size: bw > 90 ? 18 : 14,
        bold: 1,
        align: 'center',
        base: 'middle',
      });
      if (S.on.F) {
        var fs = 70 / Math.max(S.G, 0.5),
          cx = bx + bw / 2,
          cy = bTop + bw / 2;
        vec(g, cx + 14, cy, 0, Math.min(S.G * fs, 150), C.ink, 'G = ' + f2(S.G) + ' N', { lo: 22 });
        if (S.Fb > 0.005)
          vec(g, cx - 14, cy, 0, -Math.min(S.Fb * fs, 150), C.blue, 'F浮 = ' + f2(S.Fb) + ' N', { lo: 22 });
        if (S.bot && S.G > S.Fb)
          vec(g, cx - 44, bBot, 0, -Math.min((S.G - S.Fb) * fs, 120), C.violet, 'N支', { lo: 20 });
      }
      if (S.hs > 0 && S.hs < a)
        G.text(g, '浸入 ' + f1(S.hs) + ' cm', bx + bw + 12, wy + 22, { c: '#5c7896', size: 16 });
      if (S.mode === 'sink') {
        var stt =
          Math.abs(v.ro - v.rl) < 0.005
            ? '悬浮：ρ物 = ρ液，F浮 = G'
            : v.ro < v.rl
              ? S.go && Math.abs(S.vy) < 0.3 && S.yb < a
                ? '漂浮：F浮 = G，露出 ' + Math.round((1 - v.ro / v.rl) * 100) + '% 的体积'
                : '上浮：ρ物 < ρ液，F浮 > G'
              : S.bot
                ? '沉底：F浮 + N支 = G'
                : '下沉：ρ物 > ρ液，F浮 < G';
        G.text(g, S.go ? stt : '松手以后会怎样？先猜一猜', 26, 38, {
          size: 20,
          bold: 1,
          c: S.go ? C.ink : C.ink2,
        });
      }
    },
    reads: [
      { k: 'G', l: '重力 G', u: 'N' },
      { k: 'Fb', l: '浮力 F浮', u: 'N' },
      { k: 'Vp', l: '排开液体的体积', u: 'cm³' },
      { k: 'x', l: 'ρ液 g V排', u: 'N' },
    ],
    read: function (S) {
      return {
        G: f2(S.G),
        Fb: f2(S.Fb),
        Vp: Math.round(S.hs * S.a * S.a),
        x: f2((S.v.rl * S.a * S.a * S.hs) / 100),
      };
    },
    plotT: '测力计示数 – 浸入深度',
    plot: function (S) {
      if (S.mode !== 'weigh') return null;
      var v = S.v,
        a = S.a,
        G0 = S.G,
        f = function (d) {
          return G0 - (v.rl * a * a * CW.clamp(d, 0, a)) / 100;
        };
      return {
        xl: '深度 / cm',
        yl: 'F / N',
        xr: [0, 20],
        series: [
          {
            pts: [
              [0, f(0)],
              [a, f(a)],
              [20, f(20)],
            ],
            c: C.blue,
          },
        ],
        dots: [{ x: v.dep, y: f(v.dep), c: C.red }],
        vl: [{ x: a, c: C.amber, label: '刚好浸没' }],
      };
    },
  };

  /* ---------- 电路 ---------- */
  function resistor(g, x, y, label, val, w) {
    w = w || 112;
    box(g, x - w / 2, y - 20, w, 40, '#fff', 6);
    g.save();
    G.rr(g, x - w / 2, y - 20, w, 40, 6);
    g.strokeStyle = C.ink;
    g.lineWidth = 3;
    g.stroke();
    g.restore();
    G.text(g, label, x, y - 30, { size: 19, bold: 1, align: 'center', font: 'Georgia,serif' });
    G.text(g, val, x, y + 7, { size: 17, align: 'center', c: C.ink2 });
  }
  function meter(g, x, y, ch, val, c) {
    G.dot(g, x, y, 25, '#fff', c || C.ink);
    G.text(g, ch, x, y + 8, { size: 23, bold: 1, align: 'center', c: c || C.ink, font: 'Georgia,serif' });
    if (val)
      G.text(g, val, x, y - 34, {
        size: 18,
        bold: 1,
        align: 'center',
        c: c || C.ink,
        bg: 'rgba(255,255,255,.96)',
      });
  }
  function wire(g, pts, c) {
    g.save();
    g.beginPath();
    pts.forEach(function (p, i) {
      if (i) g.lineTo(p[0], p[1]);
      else g.moveTo(p[0], p[1]);
    });
    g.strokeStyle = c || C.ink;
    g.lineWidth = 3;
    g.lineJoin = 'round';
    g.stroke();
    g.restore();
  }
  function flow(g, pts, off, on) {
    if (!on) return;
    var segs = [],
      tot = 0;
    for (var i = 1; i < pts.length; i++) {
      var l = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      segs.push(l);
      tot += l;
    }
    for (var d = ((off % 44) + 44) % 44; d < tot; d += 44) {
      var r = d,
        j = 0;
      while (j < segs.length - 1 && r > segs[j]) {
        r -= segs[j];
        j++;
      }
      var t = r / (segs[j] || 1);
      G.dot(
        g,
        pts[j][0] + (pts[j + 1][0] - pts[j][0]) * t,
        pts[j][1] + (pts[j + 1][1] - pts[j][1]) * t,
        4.5,
        C.amber,
      );
    }
  }
  function battery(g, x, y, U) {
    box(g, x - 16, y - 26, 32, 52, '#fff', 0);
    G.line(g, x - 9, y - 24, x - 9, y + 24, C.ink, 3);
    G.line(g, x + 9, y - 12, x + 9, y + 12, C.ink, 6);
    G.text(g, '+', x - 26, y - 16, { size: 20, bold: 1, c: C.red });
    G.text(g, '−', x + 20, y - 16, { size: 20, bold: 1, c: C.blue });
    G.text(g, 'U = ' + CW.trim0(U, 1) + ' V', x, y + 50, { size: 19, bold: 1, align: 'center' });
  }
  function swt(g, x, y, on) {
    box(g, x - 32, y - 8, 64, 16, '#fff', 0);
    G.dot(g, x - 30, y, 5, C.ink);
    G.dot(g, x + 30, y, 5, C.ink);
    if (on) G.line(g, x - 30, y, x + 30, y, C.ink, 3);
    else G.line(g, x - 30, y, x + 22, y - 26, C.ink, 3);
    G.text(g, 'S', x, y + 32, { size: 19, bold: 1, align: 'center', font: 'Georgia,serif' });
  }
  SIM.circuit = {
    name: '电路',
    modes: [
      ['series', '串联'],
      ['parallel', '并联'],
      ['rheo', '滑动变阻器'],
    ],
    anim: 'live',
    task: '闭合开关，改变电源电压和电阻的阻值，看电流表、电压表的示数怎么变。串联和并联电路里，电流、电压各有什么规律？',
    params: function (S) {
      var a = [{ k: 'U', l: '电源电压 U', min: 1, max: 12, step: 0.5, val: 6, unit: 'V' }];
      if (S.mode === 'rheo')
        a.push(
          { k: 'R1', l: '定值电阻 R', min: 2, max: 30, step: 1, val: 10, unit: 'Ω' },
          { k: 'Rp', l: '变阻器接入的阻值 R滑', min: 0, max: 20, step: 0.5, val: 10, unit: 'Ω' },
        );
      else
        a.push(
          { k: 'R1', l: '电阻 R₁', min: 1, max: 30, step: 1, val: 10, unit: 'Ω' },
          { k: 'R2', l: '电阻 R₂', min: 1, max: 30, step: 1, val: 20, unit: 'Ω' },
        );
      return a;
    },
    init: function (S) {
      S.sw = true;
      S.off = [0, 0, 0];
      S.pts = S.pts || [];
    },
    actions: function (S, api) {
      var a = [
        [
          S.sw ? '断开开关' : '闭合开关',
          function () {
            S.sw = !S.sw;
            api.rebuild();
          },
          S.sw ? '' : 'pri',
        ],
      ];
      if (S.mode === 'rheo') {
        a.push([
          '记下这组数据',
          function () {
            if (!S.sw) return;
            S.pts.push([S.c.I, S.c.U1]);
            if (S.pts.length > 8) S.pts.shift();
            api.update();
          },
        ]);
        a.push([
          '清空数据',
          function () {
            S.pts = [];
            api.update();
          },
        ]);
      }
      return a;
    },
    tick: function (S, dt) {
      var v = S.v,
        c = {},
        on = S.sw ? 1 : 0;
      if (S.mode === 'series') {
        c.I = (on * v.U) / (v.R1 + v.R2);
        c.I1 = c.I2 = c.I;
        c.U1 = c.I * v.R1;
        c.U2 = c.I * v.R2;
        c.R = v.R1 + v.R2;
      } else if (S.mode === 'parallel') {
        c.I1 = (on * v.U) / v.R1;
        c.I2 = (on * v.U) / v.R2;
        c.I = c.I1 + c.I2;
        c.U1 = c.U2 = on * v.U;
        c.R = (v.R1 * v.R2) / (v.R1 + v.R2);
      } else {
        c.I = (on * v.U) / (v.R1 + v.Rp);
        c.I1 = c.I2 = c.I;
        c.U1 = c.I * v.R1;
        c.U2 = c.I * v.Rp;
        c.R = v.R1 + v.Rp;
      }
      c.P = v.U * c.I;
      S.c = c;
      var sp = function (i) {
        return Math.min(520, 240 * i);
      };
      S.off[0] += sp(c.I) * dt;
      S.off[1] += sp(c.I1) * dt;
      S.off[2] += sp(c.I2) * dt;
    },
    draw: function (g, S, W, H) {
      var v = S.v,
        c = S.c,
        l = 90,
        r = W - 90,
        t = 170,
        b = H - 150,
        on = S.sw && c.I > 1e-6,
        A = function (x) {
          return f2(x) + ' A';
        },
        V = function (x) {
          return f2(x) + ' V';
        };
      if (S.mode === 'parallel') {
        var n1 = W * 0.36,
          n2 = W * 0.86,
          y1 = 130,
          y2 = 300,
          ym = (y1 + y2) / 2;
        var main = [
            [n2, ym],
            [r, ym],
            [r, b],
            [l, b],
            [l, ym],
            [n1, ym],
          ],
          b1 = [
            [n1, ym],
            [n1, y1],
            [n2, y1],
            [n2, ym],
          ],
          b2 = [
            [n1, ym],
            [n1, y2],
            [n2, y2],
            [n2, ym],
          ];
        wire(g, main);
        wire(g, b1);
        wire(g, b2);
        flow(g, main, S.off[0], on);
        flow(g, b1, S.off[1], on);
        flow(g, b2, S.off[2], on);
        resistor(g, W * 0.68, y1, 'R₁', CW.trim0(v.R1, 1) + ' Ω');
        resistor(g, W * 0.68, y2, 'R₂', CW.trim0(v.R2, 1) + ' Ω');
        meter(g, W * 0.48, y1, 'A', 'I₁ = ' + A(c.I1), C.red);
        meter(g, W * 0.48, y2, 'A', 'I₂ = ' + A(c.I2), C.blue);
        meter(g, W * 0.22, ym, 'A', 'I = ' + A(c.I), C.ink);
        G.dot(g, n1, ym, 6, C.ink);
        G.dot(g, n2, ym, 6, C.ink);
        battery(g, W * 0.56, b, v.U);
        swt(g, W * 0.3, b, S.sw);
        G.text(g, '各支路两端的电压 U₁ = U₂ = ' + V(c.U1), W / 2, H - 28, {
          size: 19,
          c: C.ink2,
          align: 'center',
        });
        return;
      }
      var loop = [
        [W * 0.56 - 16, b],
        [l, b],
        [l, t],
        [r, t],
        [r, b],
        [W * 0.56 + 16, b],
      ];
      wire(g, loop);
      flow(g, loop, S.off[0], on);
      var x1 = W * 0.44,
        x2 = W * 0.76,
        rp = S.mode === 'rheo';
      resistor(g, x1, t, rp ? 'R' : 'R₁', CW.trim0(v.R1, 1) + ' Ω');
      resistor(g, x2, t, rp ? 'R滑' : 'R₂', CW.trim0(rp ? v.Rp : v.R2, 1) + ' Ω', rp ? 150 : 112);
      if (rp) {
        var sx = x2 - 75 + 150 * (v.Rp / 20);
        G.arrow(g, sx, t - 62, sx, t - 22, { c: C.red, w: 3.5 });
        G.text(g, '滑片 P', sx, t - 70, { size: 16, c: C.red, align: 'center' });
      }
      meter(g, W * 0.22, t, 'A', 'I = ' + A(c.I), C.ink);
      function vm(x, w, val, lab) {
        wire(
          g,
          [
            [x - w / 2 - 12, t],
            [x - w / 2 - 12, t + 84],
            [x - 25, t + 84],
          ],
          C.violet,
        );
        wire(
          g,
          [
            [x + 25, t + 84],
            [x + w / 2 + 12, t + 84],
            [x + w / 2 + 12, t],
          ],
          C.violet,
        );
        G.dot(g, x - w / 2 - 12, t, 5, C.violet);
        G.dot(g, x + w / 2 + 12, t, 5, C.violet);
        G.dot(g, x, t + 84, 25, '#fff', C.violet);
        G.text(g, 'V', x, t + 92, { size: 23, bold: 1, align: 'center', c: C.violet, font: 'Georgia,serif' });
        G.text(g, lab + ' = ' + val, x, t + 132, { size: 18, bold: 1, align: 'center', c: C.violet });
      }
      vm(x1, 112, V(c.U1), rp ? 'U' : 'U₁');
      if (!rp) vm(x2, 112, V(c.U2), 'U₂');
      battery(g, W * 0.56, b, v.U);
      swt(g, W * 0.3, b, S.sw);
      G.text(
        g,
        on ? '黄点表示电流的方向和大小：电流越大，跑得越快' : '开关断开，电路里没有电流',
        W / 2,
        H - 28,
        { size: 18, c: C.ink3, align: 'center' },
      );
    },
    reads: function (S) {
      return S.mode === 'rheo'
        ? [
            { k: 'I', l: '电流 I', u: 'A' },
            { k: 'U1', l: 'R 两端电压 U', u: 'V' },
            { k: 'UI', l: 'U ÷ I', u: 'Ω' },
            { k: 'U2', l: '变阻器两端电压', u: 'V' },
          ]
        : [
            { k: 'I', l: S.mode === 'parallel' ? '干路电流 I' : '电流 I', u: 'A' },
            { k: 'R', l: '总电阻', u: 'Ω' },
            { k: 'x1', l: S.mode === 'parallel' ? 'I₁ : I₂' : 'U₁ : U₂' },
            { k: 'x2', l: S.mode === 'parallel' ? 'R₂ : R₁' : 'R₁ : R₂' },
            { k: 'P', l: '总功率', u: 'W' },
            {
              k: 'sum',
              l: S.mode === 'parallel' ? 'I₁ + I₂' : 'U₁ + U₂',
              u: S.mode === 'parallel' ? 'A' : 'V',
            },
          ];
    },
    read: function (S) {
      var c = S.c,
        v = S.v,
        rat = function (a, b) {
          return b > 1e-9 ? CW.fx(a / b, 2) + ' : 1' : '—';
        };
      if (S.mode === 'rheo')
        return { I: f2(c.I), U1: f2(c.U1), UI: c.I > 1e-9 ? f2(c.U1 / c.I) : '—', U2: f2(c.U2) };
      return S.mode === 'parallel'
        ? {
            I: f2(c.I),
            R: f2(c.R),
            x1: rat(c.I1, c.I2),
            x2: rat(v.R2, v.R1),
            P: f2(c.P),
            sum: f2(c.I1 + c.I2),
          }
        : {
            I: f2(c.I),
            R: f2(c.R),
            x1: rat(c.U1, c.U2),
            x2: rat(v.R1, v.R2),
            P: f2(c.P),
            sum: f2(c.U1 + c.U2),
          };
    },
    plotT: 'U – I 图像（定值电阻 R）',
    plot: function (S) {
      if (S.mode !== 'rheo') return null;
      var v = S.v,
        Im = v.U / v.R1;
      return {
        xl: 'I / A',
        yl: 'U / V',
        xr: [0, Math.max(0.5, Im * 1.1)],
        yr: [0, Math.max(2, v.U * 1.1)],
        series: [
          {
            pts: [
              [0, 0],
              [Im * 1.1, Im * 1.1 * v.R1],
            ],
            c: '#c3d8fb',
            dash: [6, 5],
          },
        ],
        dots: S.pts
          .map(function (q) {
            return { x: q[0], y: q[1], c: C.ink, r: 4 };
          })
          .concat([{ x: S.c.I, y: S.c.U1, c: C.red }]),
      };
    },
    note: function (S) {
      return S.mode === 'series'
        ? '串联：电流处处相等；U = U₁ + U₂；电压按电阻的比例分配。'
        : S.mode === 'parallel'
          ? '并联：各支路电压相等；I = I₁ + I₂；电流和电阻成反比。'
          : '移动滑片，多记几组数据：电阻一定时，电流和电压成正比，U ÷ I 不变。';
    },
  };

  /* ---------- 凸透镜成像 ---------- */
  SIM.lens = {
    name: '凸透镜成像',
    task: '蜡烛放在凸透镜的主光轴上。改变物距 u（可以直接拖蜡烛），看像的大小、正倒、虚实怎么变，像距 v 又怎么变。',
    params: [
      { k: 'f', l: '焦距 f', min: 5, max: 20, step: 1, val: 10, unit: 'cm' },
      { k: 'u', l: '物距 u', min: 2, max: 48, step: 0.5, val: 30, unit: 'cm' },
      { k: 'h', l: '蜡烛的高度', min: 1, max: 6, step: 0.5, val: 3, unit: 'cm' },
    ],
    opts: [['rays', '三条特殊光线', 1]],
    actions: function (S, api) {
      var f = S.v.f;
      return [
        [
          '照相机',
          function () {
            api.set('u', Math.min(48, f * 3));
          },
        ],
        [
          '投影仪',
          function () {
            api.set('u', f * 1.5);
          },
        ],
        [
          '放大镜',
          function () {
            api.set('u', f * 0.6);
          },
        ],
      ];
    },
    tick: function (S) {
      var v = S.v,
        c = {};
      c.none = Math.abs(v.u - v.f) < 0.26;
      c.v = c.none ? Infinity : (v.u * v.f) / (v.u - v.f);
      c.m = c.none ? Infinity : -c.v / v.u;
      S.c = c;
    },
    draw: function (g, S, W, H) {
      var v = S.v,
        c = S.c,
        cx = W / 2,
        cy = H * 0.5,
        k = (W / 2 - 34) / 50,
        f = v.f * k,
        ox = cx - v.u * k,
        oy = cy - v.h * k * 4;
      G.line(g, 10, cy, W - 10, cy, '#8b8a85', 1.5, [10, 6]);
      [
        [-2, '2F'],
        [-1, 'F'],
        [1, 'F′'],
        [2, '2F′'],
      ].forEach(function (q) {
        var x = cx + q[0] * f;
        if (x < 20 || x > W - 20) return;
        G.dot(g, x, cy, 5, C.ink2);
        G.text(g, q[1], x, cy + 30, { size: 19, bold: 1, align: 'center', font: 'Georgia,serif', c: C.ink2 });
      });
      g.save();
      g.beginPath();
      g.ellipse(cx, cy, 16, H * 0.36, 0, 0, 6.2832);
      g.fillStyle = 'rgba(47,127,240,.14)';
      g.fill();
      g.strokeStyle = C.blue;
      g.lineWidth = 2.5;
      g.stroke();
      g.restore();
      G.text(g, 'O', cx + 8, cy + 26, { size: 18, font: 'Georgia,serif', c: C.ink2 });
      /* 蜡烛 */
      box(g, ox - 7, oy + 14, 14, cy - oy - 14, '#f2c94c', 3);
      g.save();
      g.fillStyle = C.red;
      g.beginPath();
      g.ellipse(ox, oy + 4, 7, 14, 0, 0, 6.2832);
      g.fill();
      g.restore();
      G.text(g, '物', ox, cy + 30, { size: 17, align: 'center', c: C.ink2 });
      var ix = c.none ? 0 : cx + c.v * k,
        iy = c.none ? 0 : cy - c.m * (cy - oy),
        far = !c.none && (ix > W + 400 || ix < -400);
      if (S.on.rays) {
        g.save();
        g.beginPath();
        g.rect(0, 0, W, H);
        g.clip();
        function ray(p1, p2, col) {
          G.line(g, p1[0], p1[1], p2[0], p2[1], col, 2.5);
        }
        function out(from, slope, col) {
          var x2 = W + 10;
          ray(from, [x2, from[1] + slope * (x2 - from[0])], col);
          if (!c.none && c.v < 0) G.line(g, from[0], from[1], ix, iy, col, 1.8, [6, 6]);
        }
        ray([ox, oy], [cx, oy], C.red);
        out([cx, oy], (cy - oy) / f, C.red); /* 平行于主光轴 → 过焦点 */
        ray([ox, oy], [cx, cy], C.green);
        out([cx, cy], (cy - oy) / (cx - ox), C.green); /* 过光心 → 方向不变 */
        if (Math.abs(v.u - v.f) > 0.6) {
          var yl = oy + ((cy - oy) * (cx - ox)) / (cx - f - ox);
          if (Math.abs(yl - cy) < H * 0.36) {
            ray([ox, oy], [cx, yl], C.violet);
            out([cx, yl], 0, C.violet);
          }
        } /* 过焦点 → 平行于主光轴 */
        g.restore();
      }
      if (!c.none && !far) {
        var real = c.v > 0;
        g.save();
        g.globalAlpha = real ? 1 : 0.55;
        box(
          g,
          ix - 7,
          Math.min(iy + (real ? -14 : 14), cy),
          14,
          Math.max(0, Math.abs(cy - iy) - 14),
          '#f2c94c',
          3,
        );
        g.fillStyle = C.red;
        g.beginPath();
        g.ellipse(ix, iy + (real ? -4 : 4), 7, 14, 0, 0, 6.2832);
        g.fill();
        g.restore();
        G.text(g, real ? '实像' : '虚像', ix, real ? cy - 16 : cy + 30, {
          size: 17,
          bold: 1,
          align: 'center',
          c: real ? C.red : C.ink3,
          halo: 1,
        });
      } else
        G.text(g, c.none ? 'u = f：折射光线互相平行，不成像' : '像在很远的地方，画不下了', W / 2, 40, {
          size: 20,
          bold: 1,
          align: 'center',
          c: C.amber,
        });
    },
    drag: {
      down: function (S, q, W, H) {
        var k = (W / 2 - 34) / 50,
          ox = W / 2 - S.v.u * k;
        return Math.abs(q.x - ox) < 50 ? 1 : null;
      },
      move: function (S, q, W, H, api) {
        var k = (W / 2 - 34) / 50;
        api.set('u', Math.round(CW.clamp((W / 2 - q.x) / k, 2, 48) * 2) / 2);
      },
    },
    reads: [
      { k: 'u', l: '物距 u', u: 'cm' },
      { k: 'v', l: '像距 v', u: 'cm' },
      { k: 'kind', l: '像的性质', w: 2 },
      { k: 'm', l: '像的大小是物的', u: '倍', w: 2 },
    ],
    read: function (S) {
      var c = S.c;
      return {
        u: f1(S.v.u),
        v: c.none ? '—' : f1(Math.abs(c.v)),
        m: c.none ? '—' : f2(Math.abs(c.m)),
        kind: c.none
          ? '不成像'
          : c.v > 0
            ? '倒立、' + (Math.abs(c.m) > 1.02 ? '放大' : Math.abs(c.m) < 0.98 ? '缩小' : '等大') + '的实像'
            : '正立、放大的虚像',
      };
    },
    extra: function (host, S) {
      var u = S.v.u,
        f = S.v.f,
        i = S.c.none ? 3 : u > 2 * f + 0.3 ? 0 : Math.abs(u - 2 * f) <= 0.3 ? 1 : u > f ? 2 : 4;
      host.innerHTML =
        '<table class="cw-rule"><tr><th>物距</th><th>像</th><th>像距</th><th>应用</th></tr>' +
        [
          ['u > 2f', '倒立、缩小、实像', 'f < v < 2f', '照相机'],
          ['u = 2f', '倒立、等大、实像', 'v = 2f', '测焦距'],
          ['f < u < 2f', '倒立、放大、实像', 'v > 2f', '投影仪'],
          ['u = f', '不成像', '—', '平行光'],
          ['u < f', '正立、放大、虚像', '同侧', '放大镜'],
        ]
          .map(function (r, j) {
            return '<tr' + (j === i ? ' class="on"' : '') + '><td>' + r.join('</td><td>') + '</td></tr>';
          })
          .join('') +
        '</table>';
    },
    extraT: '成像规律',
  };

  /* ---------- 晾衣绳（动态平衡） ---------- */
  function ropeCalc(v) {
    var d = Math.min(v.d, v.L - 0.12),
      sa = d / v.L,
      ca = Math.sqrt(1 - sa * sa),
      l1 = (v.L + v.dl / ca) / 2;
    l1 = CW.clamp(l1, 0.02, v.L - 0.02);
    return { d: d, sa: sa, ca: ca, al: Math.asin(sa), l1: l1, T: (v.m * g0) / (2 * ca) };
  }
  SIM.clothesline = {
    name: '晾衣绳模型',
    task: '一根不可伸长的轻绳，两端固定在两根竖直杆上，绳上有一个光滑的轻挂钩，下面挂着质量为 m 的重物。把绳的一端上下移动、把两根杆拉开或靠近，绳中的张力 T 怎么变？',
    params: [
      { k: 'L', l: '绳长 L', min: 1.5, max: 3, step: 0.05, val: 2, unit: 'm' },
      { k: 'd', l: '两杆的水平距离 d', min: 0.4, max: 2.6, step: 0.02, val: 1.2, unit: 'm' },
      { k: 'dl', l: '左端比右端高 δ', min: -0.6, max: 0.6, step: 0.01, val: 0, unit: 'm' },
      { k: 'm', l: '重物质量 m', min: 0.5, max: 5, step: 0.5, val: 1, unit: 'kg' },
    ],
    opts: [
      ['F', '画出受力', 1],
      ['ghost', '对照（两端等高时）', 1],
    ],
    tick: function (S) {
      S.c = ropeCalc(S.v);
    },
    geo: function (S, W, H) {
      var v = S.v,
        c = S.c,
        k = Math.min((W - 200) / 2.8, (H - 150) / 2.75),
        cx = W / 2,
        gy = H - 54,
        yr = 2.05,
        xl = cx - (c.d * k) / 2,
        xr = cx + (c.d * k) / 2,
        yL = gy - (yr + v.dl) * k,
        yR = gy - yr * k,
        hx = xl + c.l1 * c.sa * k,
        hy = yL + c.l1 * c.ca * k;
      return { k: k, cx: cx, gy: gy, xl: xl, xr: xr, yL: yL, yR: yR, hx: hx, hy: hy };
    },
    draw: function (g, S, W, H) {
      var v = S.v,
        c = S.c,
        q = SIM.clothesline.geo(S, W, H),
        top = q.gy - 2.75 * q.k;
      G.ground(g, 20, W - 20, q.gy);
      [q.xl, q.xr].forEach(function (x) {
        box(g, x - 5, top, 10, q.gy - top, '#9aa5b4', 3);
      });
      if (S.on.ghost && Math.abs(v.dl) > 0.005) {
        var c0 = ropeCalc({ L: v.L, d: v.d, dl: 0, m: v.m }),
          hx0 = q.xl + c0.l1 * c0.sa * q.k,
          hy0 = q.yR + c0.l1 * c0.ca * q.k;
        G.line(g, q.xl, q.yR, hx0, hy0, '#c9c8c2', 2, [7, 6]);
        G.line(g, hx0, hy0, q.xr, q.yR, '#c9c8c2', 2, [7, 6]);
        G.dot(g, hx0, hy0, 5, '#c9c8c2');
      }
      G.line(g, q.xl, q.yL, q.hx, q.hy, C.ink, 3);
      G.line(g, q.hx, q.hy, q.xr, q.yR, C.ink, 3);
      G.dot(g, q.xl, q.yL, 9, C.blue, '#fff');
      G.dot(g, q.xr, q.yR, 9, C.ink2, '#fff');
      G.text(g, '左端（可上下拖）', q.xl - 16, q.yL + 6, { size: 16, c: C.blue, align: 'right' });
      G.text(g, '右杆（可左右拖）', q.xr + 16, q.yR + 6, { size: 16, c: C.ink2 });
      G.line(g, q.hx, q.hy - 110, q.hx, q.hy, '#b0b0ad', 1.5, [5, 5]);
      G.arc(g, q.hx, q.hy, 56, -PI / 2, -PI / 2 - c.al, C.amber, 'α');
      G.arc(g, q.hx, q.hy, 56, -PI / 2, -PI / 2 + c.al, C.amber, 'α');
      var wy = q.hy + 46;
      G.line(g, q.hx, q.hy, q.hx, wy, C.ink, 2.5);
      box(g, q.hx - 30, wy, 60, 46, C.red, 8);
      G.text(g, 'm', q.hx, wy + 23, {
        c: '#fff',
        size: 21,
        bold: 1,
        align: 'center',
        base: 'middle',
        font: 'Georgia,serif',
      });
      if (S.on.F) {
        var fs = 140 / (v.m * g0),
          tl = Math.min(c.T * fs, 300);
        vec(g, q.hx, q.hy, -c.sa * tl, -c.ca * tl, C.blue, 'T', { w: 4 });
        vec(g, q.hx, q.hy, c.sa * tl, -c.ca * tl, C.blue, 'T', { w: 4 });
        G.line(g, q.hx - c.sa * tl, q.hy - c.ca * tl, q.hx, q.hy - 2 * c.ca * tl, '#a9c9f6', 1.5, [5, 5]);
        G.line(g, q.hx + c.sa * tl, q.hy - c.ca * tl, q.hx, q.hy - 2 * c.ca * tl, '#a9c9f6', 1.5, [5, 5]);
        vec(g, q.hx + 44, wy + 23, 0, v.m * g0 * fs, C.ink, 'G', { w: 4 });
      }
      G.dot(g, q.hx, q.hy, 7, '#fff', C.ink);
      G.line(g, q.xl, q.gy + 26, q.xr, q.gy + 26, C.ink3, 1.5);
      G.text(g, 'd = ' + f2(c.d) + ' m', q.cx, q.gy + 46, { size: 17, c: C.ink2, align: 'center' });
      G.text(g, 'sin α = d / L = ' + f2(c.sa) + '　　2T cos α = mg', 24, 36, {
        size: 20,
        bold: 1,
        c: C.ink2,
      });
    },
    drag: {
      down: function (S, p, W, H) {
        var q = SIM.clothesline.geo(S, W, H);
        if (Math.hypot(p.x - q.xl, p.y - q.yL) < 46) return 'L';
        if (Math.abs(p.x - q.xr) < 40 && p.y > q.gy - 2.8 * q.k) return 'R';
        return null;
      },
      move: function (S, p, W, H, api, t) {
        var q = SIM.clothesline.geo(S, W, H);
        if (t === 'L') api.set('dl', Math.round(CW.clamp((q.gy - p.y) / q.k - 2.05, -0.6, 0.6) * 100) / 100);
        else
          api.set(
            'd',
            Math.round(CW.clamp(((p.x - q.cx) * 2) / q.k, 0.4, Math.min(2.6, S.v.L - 0.12)) * 50) / 50,
          );
      },
    },
    reads: [
      { k: 'T', l: '绳中张力 T', u: 'N', c: C.blue },
      { k: 'al', l: '绳和竖直方向夹角 α', u: '°' },
      { k: 'G', l: '重力 G', u: 'N' },
      { k: 'dy', l: '挂钩离地高度', u: 'm' },
    ],
    read: function (S) {
      var c = S.c,
        v = S.v;
      return { T: f2(c.T), al: f1(CW.deg(c.al)), G: f1(v.m * g0), dy: f2(2.05 + v.dl - c.l1 * c.ca) };
    },
    plotT: '张力 T 随两杆距离 d 的变化',
    plot: function (S) {
      var v = S.v,
        pts = [];
      for (var d = 0.3; d <= v.L - 0.1; d += 0.02)
        pts.push([d, (v.m * g0) / (2 * Math.sqrt(1 - (d * d) / v.L / v.L))]);
      return {
        xl: 'd / m',
        yl: 'T / N',
        xr: [0, v.L],
        yr: [0, v.m * g0 * 2.2],
        series: [{ pts: pts, c: C.blue }],
        dots: [{ x: S.c.d, y: Math.min(S.c.T, v.m * g0 * 2.2), c: C.red }],
        hl: [{ y: (v.m * g0) / 2, c: C.amber, label: 'mg / 2' }],
      };
    },
    note: '只上下移动绳端，α 不变，张力不变；把两根杆拉开，α 变大，张力变大。',
  };
  CW.SIM = SIM;

  var KIND_AI =
    'incline 斜面上的物体（参数 theta 倾角°、mu 动摩擦因数、m 质量 kg、v0 沿斜面向上的初速度 m/s）/ projectile 抛体运动（v0、theta 抛射角°、h 抛出点高度 m、g）/ pendulum 单摆（L 摆长 m、th 摆角°、m、g）/ buoyancy 浮力（ro 物体密度 g/cm³、rl 液体密度、V 体积 cm³；mode 可选 sink 浮沉条件、weigh 称重法）/ circuit 电路（U 电压 V、R1、R2 电阻 Ω；mode 可选 series 串联、parallel 并联、rheo 滑动变阻器）/ lens 凸透镜成像（f 焦距 cm、u 物距 cm、h 物高 cm）/ clothesline 晾衣绳模型（L 绳长 m、d 两杆距离 m、dl 两端高度差 m、m 质量 kg）';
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
  CW.def('sim', {
    name: '仿真实验',
    sub: ['物理'],
    ico: '仿',
    desc: '拖动参数，动画、图像、读数一起变',
    ai:
      '{"kind":"incline","mode":"","set":{"theta":30,"mu":0.2},"task":"这一页的题面或探究任务","qs":[{"q":"引导问题","a":"参考答案"}]}（kind 只能选：' +
      KIND_AI +
      '；set 里写参数的初始值，不写就用默认值；qs 2–3 个，要能通过拖参数找到答案）',
    fields: [
      {
        k: 'kind',
        l: '哪一个实验',
        t: 'sel',
        opts: Object.keys(SIM).map(function (k) {
          return [k, SIM[k].name];
        }),
      },
      { k: 'mode', l: '模式（浮力：sink / weigh；电路：series / parallel / rheo）', t: 'text' },
      { k: 'task', l: '题面 / 探究任务（不填用默认的）', t: 'area', rows: 4 },
      { k: 'set', l: '参数的初始值', t: 'kv', hint: '一行一个，如 theta=30' },
      QF,
    ],
    presets: [
      {
        name: '斜面',
        desc: '受力分析、会不会滑、v–t 图像',
        title: '斜面上的物体',
        p: {
          kind: 'incline',
          qs: [
            {
              q: '保持 μ = 0.2，把倾角从 5° 慢慢加大，物块从多少度开始下滑？这时 tanθ 和 μ 有什么关系？',
              a: '大约 11.3°，这时 tanθ = μ。tanθ > μ 物块下滑，tanθ ≤ μ 物块静止。',
            },
            { q: '只改变质量 m，加速度变了吗？为什么？', a: '不变。a = g(sinθ − μcosθ)，和质量无关。' },
            {
              q: '给物块一个沿斜面向上的初速度，上滑和下滑的加速度一样大吗？',
              a: '不一样。上滑时摩擦力沿斜面向下，a₁ = g(sinθ + μcosθ)；下滑时摩擦力向上，a₂ = g(sinθ − μcosθ)。',
            },
          ],
        },
      },
      {
        name: '抛体运动',
        desc: '平抛、斜抛：轨迹、射程、分速度',
        title: '抛体运动',
        p: {
          kind: 'projectile',
          qs: [
            {
              q: '初速度不变，抛射角是多少度时射程最大（h = 0）？',
              a: '45°。而且 30° 和 60° 这样互余的两个角，射程相等。',
            },
            {
              q: '看频闪的小球：相邻两个小球之间，水平距离有什么特点？说明了什么？',
              a: '水平距离相等，说明水平方向是匀速直线运动；竖直方向的间隔越来越不一样，是匀变速运动。',
            },
          ],
        },
      },
      {
        name: '平抛运动',
        desc: '从高处水平抛出',
        title: '平抛运动',
        p: {
          kind: 'projectile',
          set: { theta: 0, h: 5, v0: 6 },
          qs: [
            {
              q: '只增大初速度 v₀，飞行时间变了吗？射程呢？',
              a: '飞行时间不变（只由高度决定，$t = \\sqrt{2h/g}$），射程变大。',
            },
          ],
        },
      },
      {
        name: '单摆',
        desc: '周期和什么有关',
        title: '单摆的周期',
        p: {
          kind: 'pendulum',
          qs: [
            {
              q: '分别只改变小球质量、摆角（小于 10°）、摆长，哪个会改变周期？',
              a: '只有摆长（和 g）。质量和小摆角都不影响周期：$T = 2\\pi\\sqrt{L/g}$。',
            },
            {
              q: '把 g 调到 1.6 m/s²（月球表面），周期变成了原来的多少倍？',
              a: '约 2.5 倍，因为周期和 $\\sqrt{g}$ 成反比。',
            },
          ],
        },
      },
      {
        name: '浮力 · 浮沉条件',
        desc: '比较物体和液体的密度',
        title: '物体的浮沉条件',
        p: {
          kind: 'buoyancy',
          mode: 'sink',
          qs: [
            {
              q: '把物体的密度从 0.6 慢慢调到 1.5，分别松手，物体的状态怎么变？',
              a: 'ρ物 < ρ液 上浮，最后漂浮；ρ物 = ρ液 悬浮；ρ物 > ρ液 下沉。',
            },
            {
              q: '漂浮时，浮力和重力什么关系？露出水面的体积由什么决定？',
              a: '漂浮时 F浮 = G。浸入的体积占 ρ物 / ρ液，其余露出水面。',
            },
          ],
        },
      },
      {
        name: '浮力 · 称重法',
        desc: '测力计示数随浸入深度的变化',
        title: '用称重法测浮力',
        p: {
          kind: 'buoyancy',
          mode: 'weigh',
          qs: [
            {
              q: '物体浸没以后继续往下放，测力计的示数还变吗？说明了什么？',
              a: '不变。浮力只和排开液体的体积、液体的密度有关，和浸没的深度无关。',
            },
            {
              q: '把水换成盐水（增大 ρ液），浸没时的示数怎么变？',
              a: '示数变小：排开液体的体积相同，液体密度越大，浮力越大。',
            },
          ],
        },
      },
      {
        name: '串联电路',
        desc: '电流、电压的规律',
        title: '串联电路',
        p: {
          kind: 'circuit',
          mode: 'series',
          qs: [
            {
              q: '改变 R₁、R₂，U₁ : U₂ 和 R₁ : R₂ 有什么关系？',
              a: '相等：串联电路中，电压的分配和电阻成正比。',
            },
          ],
        },
      },
      {
        name: '并联电路',
        desc: '干路和支路的电流',
        title: '并联电路',
        p: {
          kind: 'circuit',
          mode: 'parallel',
          qs: [
            {
              q: '把 R₂ 调小，干路电流怎么变？R₁ 所在支路的电流变了吗？',
              a: '干路电流变大；R₁ 支路的电流不变，各支路互不影响。',
            },
          ],
        },
      },
      {
        name: '滑动变阻器',
        desc: '电阻一定时，电流和电压的关系',
        title: '探究电流和电压的关系',
        p: {
          kind: 'circuit',
          mode: 'rheo',
          qs: [
            {
              q: '移动滑片记下几组数据，图像上的点有什么规律？',
              a: '都落在一条过原点的直线上：电阻一定时，通过导体的电流和它两端的电压成正比。',
            },
          ],
        },
      },
      {
        name: '凸透镜成像',
        desc: '拖动蜡烛，看像怎么变',
        title: '凸透镜成像的规律',
        p: {
          kind: 'lens',
          qs: [
            {
              q: '把蜡烛从远处一直拖到焦点以内，像的大小和位置怎么变？',
              a: '物近像远像变大；过了焦点以后成正立、放大的虚像，和蜡烛在同一侧。',
            },
            { q: '一倍焦距和二倍焦距分别是什么的分界点？', a: '一倍焦距分虚实，二倍焦距分大小。' },
          ],
        },
      },
      {
        name: '晾衣绳模型',
        desc: '动态平衡：绳端移动时张力怎么变',
        title: '晾衣绳模型',
        p: {
          kind: 'clothesline',
          qs: [
            {
              q: '只把左端上下拖动，绳中的张力变了吗？为什么？',
              a: '不变。挂钩光滑，两段绳的拉力相等、与竖直方向的夹角 α 相等，sin α = d / L，d 和 L 都没变，所以 α 不变，$T = \\dfrac{mg}{2\\cos\\alpha}$ 也不变。',
            },
            { q: '把右杆往外拉，张力怎么变？', a: 'd 增大，α 增大，cos α 减小，张力变大。' },
          ],
        },
      },
    ],
    norm: function (p) {
      var K = SIM[p.kind] ? p.kind : 'incline',
        set = {},
        src = p.set || {};
      if (typeof src === 'string') {
        var o = {};
        src.split(/[\n,;，；]+/).forEach(function (ln) {
          var m = ln.split(/[=:：]/);
          if (m.length === 2) o[m[0].trim()] = m[1].trim();
        });
        src = o;
      }
      Object.keys(src).forEach(function (k) {
        var x = parseFloat(src[k]);
        if (!isNaN(x)) set[k] = x;
      });
      return { kind: K, mode: CW.str(p.mode), set: set, task: CW.str(p.task, 600), qs: CW.arr(p.qs) };
    },
    mount: function (host, p, env) {
      var K = SIM[p.kind],
        L = CW.lab(host, { left: 344, right: 384 });
      var S = {
          v: {},
          t: 0,
          on: {},
          mode: K.modes
            ? K.modes.some(function (m) {
                return m[0] === p.mode;
              })
              ? p.mode
              : K.modes[0][0]
            : '',
        },
        sl = {},
        running = false,
        speed = 1;
      (K.opts || []).forEach(function (o) {
        S.on[o[0]] = !!o[2];
      });
      var pT = CW.panel(L.left, '题面');
      pT.innerHTML = CW.rich(p.task || K.task);
      pT.style.fontSize = '17px';
      var pP = CW.panel(L.left, '参数', 'cw-fill cw-scroll'),
        pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var bar = el('div', 'cw-row cw-simbar', '', pM.parentNode);
      if (!(K.anim === 'play' || K.anim === 'run' || K.actions)) bar.style.display = 'none';
      var W = pM.clientWidth || 760,
        H = pM.clientHeight || 700,
        cv = CW.canvas(pM, W, H, env);
      var pG = K.plot ? CW.panel(L.right, K.plotT || '图像') : null,
        plot = pG ? CW.plot(pG, 340, 236, env) : null;
      var pX = K.extra ? CW.panel(L.right, K.extraT || '') : null;
      var pR = CW.panel(L.right, '读数', 'cw-fill'),
        reads = null,
        noteEl = null;
      function plist() {
        return typeof K.params === 'function' ? K.params(S) : K.params;
      }
      var api = {
        update: function () {
          if (K.at) K.at(S);
          else if (K.tick && !K.anim) K.tick(S, 0);
          cv.paint();
          if (reads) reads.set(K.read(S));
          if (plot) {
            var d = K.plot(S);
            pG.parentNode.style.display = d ? '' : 'none';
            if (d) plot.set(d);
          }
          if (pX) K.extra(pX, S);
          if (noteEl) noteEl.innerHTML = typeof K.note === 'function' ? K.note(S) : K.note;
        },
        set: function (k, val) {
          if (sl[k]) sl[k].set(val, true);
          S.v[k] = val;
          if (K.anim === 'play') {
            S.t = 0;
            stop();
          }
          api.update();
        },
        reset: function () {
          S.t = 0;
          if (K.init) K.init(S);
          if (K.tick && K.anim !== 'run') K.tick(S, 0);
          stop();
          api.update();
        },
        rebuild: function () {
          build(true);
        },
      };
      function stop() {
        running = false;
        if (tr) tr.state(false);
      }
      var tr = null;
      function build(keep) {
        pP.innerHTML = '';
        sl = {};
        if (K.modes) {
          var sg = CW.seg(pP, K.modes, S.mode, function (m) {
            S.mode = m;
            S.v = {};
            build();
          });
          sg.el.style.marginBottom = '12px';
        }
        plist().forEach(function (q) {
          if (S.v[q.k] === undefined)
            S.v[q.k] = p.set[q.k] !== undefined && !keep ? CW.clamp(p.set[q.k], q.min, q.max) : q.val;
          sl[q.k] = CW.slider(pP, {
            label: q.l,
            min: q.min,
            max: q.max,
            step: q.step,
            val: S.v[q.k],
            unit: q.unit,
            on: function (x) {
              var old = K.onParam ? JSON.parse(JSON.stringify(S.v)) : null;
              S.v[q.k] = x;
              if (K.onParam) K.onParam(S, old);
              if (K.anim === 'play') {
                S.t = 0;
                stop();
              }
              if (K.anim === 'run' && K.init) {
                S.t = 0;
                K.init(S);
              }
              api.update();
            },
          });
        });
        (K.opts || []).forEach(function (o) {
          var c = CW.check(pP, o[1], S.on[o[0]], function (x) {
            S.on[o[0]] = x;
            api.update();
          });
          c.el.style.display = 'flex';
          c.el.style.margin = '8px 0 0';
        });
        pR.innerHTML = '';
        reads = CW.read(pR, typeof K.reads === 'function' ? K.reads(S) : K.reads);
        if (K.note) {
          noteEl = CW.tip(pR, '');
          noteEl.style.marginTop = '10px';
        } else noteEl = null;
        if (!keep) {
          S.t = 0;
          if (K.init) K.init(S);
        }
        bar.innerHTML = '';
        tr = null;
        if (K.anim === 'play' || K.anim === 'run') {
          tr = CW.transport(bar, {
            toggle: function () {
              if (K.anim === 'play' && S.t >= K.end(S) - 1e-6) S.t = 0;
              running = !running;
              tr.state(running);
            },
            reset: function () {
              api.reset();
            },
            playText: K.anim === 'run' ? '继续' : '播放',
          });
          CW.seg(
            bar,
            [
              ['0.25', '慢放'],
              ['1', '正常'],
              ['2', '2 倍'],
            ],
            String(speed),
            function (x) {
              speed = +x;
            },
          ).el.style.marginLeft = 'auto';
        }
        if (K.actions)
          K.actions(S, api).forEach(function (a) {
            CW.btn(bar, a[0], a[1], a[2] || '');
          });
        bar.style.display = bar.children.length ? '' : 'none';
        if (K.tick && K.anim !== 'run') K.tick(S, 0);
        if (K.anim === 'run') {
          running = true;
          if (tr) tr.state(true);
        }
        api.update();
      }
      cv.draw = function (g) {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, W, H);
        K.draw(g, S, W, H);
      };
      if (K.drag)
        cv.drag({
          down: function (q) {
            return K.drag.down(S, q, W, H);
          },
          move: function (t, q) {
            K.drag.move(S, q, W, H, api, t);
          },
          hover: function (q) {
            cv.el.style.cursor = K.drag.down(S, q, W, H) ? 'grab' : 'default';
          },
        });
      build();
      if (K.anim)
        CW.loop(
          env,
          function (dt) {
            if (K.anim === 'live') {
              K.tick(S, dt);
              api.update();
              return;
            }
            if (!running) return;
            var d = dt * speed;
            S.t += d;
            if (K.anim === 'play') {
              var end = K.end(S);
              if (S.t >= end) {
                S.t = end;
                stop();
              }
            }
            if (K.tick) K.tick(S, d);
            api.update();
          },
          true,
        );
    },
  });

  CW.css = CW.css.concat([
    '.cw-simbar{padding:10px 4px 0;flex:none;min-height:56px}',
    '.cw-rule{width:100%;border-collapse:collapse;font-size:15.5px}.cw-rule th{font-weight:500;color:#9a9a97;text-align:left;padding:3px 6px;font-size:14px}.cw-rule td{padding:5px 6px;border-top:1px solid #f0f0ee;white-space:nowrap}.cw-rule tr.on td{background:#e8f1fe;color:#1f63c7;font-weight:700}.cw-rule tr.on td:first-child{border-radius:8px 0 0 8px}.cw-rule tr.on td:last-child{border-radius:0 8px 8px 0}',
  ]);
});
