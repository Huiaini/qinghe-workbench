import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 地理：地球运动（公转 + 光照图）、等高线地形、气温曲线和降水柱状图
   这里不画任何地图：地球只画光照示意图，地形是虚构的，气候图只有数据
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el,
    G = CW.G,
    C = CW.COL;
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

  /* ---------- 地球运动 ---------- */
  var ANC = [80, 173, 266, 356, 445],
    MD = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31],
    TERM = ['春分', '夏至', '秋分', '冬至'],
    TILT = 23.44;
  /* 从春分起算，地球在公转轨道上转过的角度（按二分二至的日期分段，这样春分、秋分正好直射赤道） */
  function sunAng(N) {
    if (N < 80) N += 365;
    for (var i = 0; i < 4; i++)
      if (N <= ANC[i + 1]) return ((i + (N - ANC[i]) / (ANC[i + 1] - ANC[i])) * Math.PI) / 2;
    return 0;
  }
  function decl(N) {
    return TILT * Math.sin(sunAng(N));
  }
  function dayLen(lat, d) {
    var x = -Math.tan(CW.rad(CW.clamp(lat, -89.9, 89.9))) * Math.tan(CW.rad(d));
    return x <= -1 ? 24 : x >= 1 ? 0 : (2 * CW.deg(Math.acos(x))) / 15;
  }
  function dateOf(N) {
    N = Math.round(N);
    var m = 0;
    while (N > MD[m]) {
      N -= MD[m];
      m++;
    }
    return [m + 1, N];
  }
  function hm(h) {
    var m = Math.round(h * 60);
    return Math.floor(m / 60) + ' 时 ' + ('0' + (m % 60)).slice(-2) + ' 分';
  }
  function latS(v) {
    return Math.abs(v) < 0.05 ? '0°' : CW.trim0(Math.abs(v), 1) + '°' + (v > 0 ? 'N' : 'S');
  }
  function globe(g, x, y, r, sx, sy, big) {
    var a = Math.atan2(sy - y, sx - x),
      e = CW.rad(TILT),
      nx = Math.sin(e),
      ny = -Math.cos(e);
    g.save();
    g.beginPath();
    g.arc(x, y, r, 0, 6.2832);
    g.fillStyle = '#5aa5ee';
    g.fill();
    g.clip();
    g.translate(x, y);
    g.rotate(a);
    g.fillStyle = 'rgba(18,26,58,.62)';
    g.fillRect(-r * 2, -r * 2, r * 2, r * 4);
    g.restore();
    g.save();
    g.strokeStyle = 'rgba(255,255,255,.85)';
    g.lineWidth = big ? 1.6 : 1;
    g.beginPath();
    g.moveTo(x - ny * r * -1, y + nx * r * -1);
    g.lineTo(x + ny * r * -1, y - nx * r * -1);
    g.stroke();
    g.strokeStyle = '#171717';
    g.lineWidth = big ? 2.2 : 1.5;
    g.beginPath();
    g.moveTo(x - nx * (r + 9), y - ny * (r + 9));
    g.lineTo(x + nx * (r + 9), y + ny * (r + 9));
    g.stroke();
    g.restore();
  }
  CW.def('earth', {
    name: '地球运动',
    sub: ['地理'],
    ico: '球',
    desc: '公转和光照图连着动：拖日期、拖纬度，看直射点、昼长、正午太阳高度',
    ai: '{"day":173,"lat":40,"qs":[{"q":"问题","a":"参考答案"}]}（day 是一年里的第几天：春分 80、夏至 173、秋分 266、冬至 356；lat 是要观察的纬度，北纬为正、南纬为负）',
    fields: [
      {
        k: 'day',
        l: '一开始的日期（一年里的第几天）',
        t: 'num',
        min: 1,
        max: 365,
        step: 1,
        hint: '春分 80、夏至 173、秋分 266、冬至 356',
      },
      { k: 'lat', l: '一开始观察的纬度（北纬为正）', t: 'num', min: -90, max: 90, step: 0.5 },
      QF,
    ],
    presets: [
      {
        name: '昼夜长短和四季',
        desc: '拖日期：直射点移动、昼长变化、正午太阳高度',
        title: '地球的公转：昼夜长短和正午太阳高度的变化',
        p: {
          day: 173,
          lat: 40,
          qs: [
            {
              q: '把日期从春分拖到秋分：太阳直射点怎样移动？北半球各地的昼长怎样变化？',
              a: '春分直射赤道，之后直射点北移，夏至到达北回归线，再南移，秋分回到赤道。这半年北半球昼长夜短，纬度越高白昼越长，夏至日白昼最长。',
            },
            {
              q: '夏至日，北纬 40° 的昼长和正午太阳高度各是多少？和冬至日比一比。',
              a: '夏至日昼长约 14 时 50 分，正午太阳高度约 73.4°；冬至日昼长约 9 时 10 分，正午太阳高度约 26.6°。白昼长、太阳高度大，得到的太阳热量多，所以是夏季。',
            },
            {
              q: '春分和秋分这两天，全球各地的昼夜长短有什么特点？',
              a: '太阳直射赤道，全球各地昼夜等长，都是 12 小时。',
            },
          ],
        },
      },
      {
        name: '极昼和极夜',
        desc: '把纬度拖到极圈以内',
        title: '极昼和极夜',
        p: {
          day: 173,
          lat: 70,
          qs: [
            {
              q: '北极圈以内，什么时候有极昼？极昼的范围什么时候最大？',
              a: '太阳直射点在北半球的时候（春分到秋分），北极附近有极昼；夏至日极昼的范围最大，扩大到整个北极圈以内。',
            },
            {
              q: '这时候南极圈以内是什么现象？为什么？',
              a: '极夜。南北半球的昼夜长短正好相反：北半球昼长夜短时，南半球昼短夜长；北极圈内极昼时，南极圈内极夜。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      return {
        day: Math.round(CW.num(p.day, 173, 1, 365)),
        lat: CW.num(p.lat, 40, -90, 90),
        qs: CW.arr(p.qs).slice(0, 8),
      };
    },
    mount: function (host, p, env) {
      var st = { day: p.day, lat: p.lat, run: false };
      var L = CW.lab(host, { left: 320, right: 400 }),
        pP = CW.panel(L.left, '日期和纬度', 'cw-fill cw-scroll'),
        pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var W = pM.clientWidth || 760,
        H = pM.clientHeight || 640,
        cv = CW.canvas(pM, W, H, env);
      var pR = CW.panel(L.right, '读数'),
        reads = CW.read(pR, [
          { k: 'd', l: '太阳直射点的纬度', c: C.amber, w: 2 },
          { k: 'len', l: '这个纬度的昼长', c: C.blue, w: 2 },
          { k: 'rise', l: '日出（地方时）' },
          { k: 'set', l: '日落（地方时）' },
          { k: 'alt', l: '正午太阳高度', c: C.red, w: 2 },
        ]);
      var pG = CW.panel(L.right, '这个纬度一年里的昼长', 'cw-fill'),
        plot = CW.plot(pG, pG.clientWidth || 356, 214, env);
      var sD = CW.slider(pP, {
        label: '日期',
        min: 1,
        max: 365,
        step: 1,
        val: st.day,
        fmt: function (v) {
          var d = dateOf(v);
          return d[0] + ' 月 ' + d[1] + ' 日';
        },
        on: function (v) {
          st.day = v;
          upd();
        },
      });
      var q1 = el('div', 'cw-geo-q', '', pP);
      [80, 173, 266, 356].forEach(function (d, i) {
        CW.btn(
          q1,
          TERM[i],
          function () {
            st.day = d;
            sD.set(d, true);
            upd();
          },
          'sm',
        );
      });
      var sL = CW.slider(pP, {
        label: '纬度',
        min: -90,
        max: 90,
        step: 0.5,
        val: st.lat,
        fmt: latS,
        on: function (v) {
          st.lat = v;
          upd();
        },
      });
      sL.el.style.marginTop = '18px';
      var q2 = el('div', 'cw-geo-q', '', pP);
      [
        ['北极圈', 66.5],
        ['40°N', 40],
        ['北回归线', 23.5],
        ['赤道', 0],
        ['南回归线', -23.5],
        ['南极圈', -66.5],
      ].forEach(function (x) {
        CW.btn(
          q2,
          x[0],
          function () {
            st.lat = x[1];
            sL.set(x[1], true);
            upd();
          },
          'sm',
        );
      });
      var pb = CW.btn(
        pP,
        CW.ICO.play + '<span>让地球转一年</span>',
        function () {
          st.run = !st.run;
          pb.innerHTML =
            (st.run ? CW.ICO.pause : CW.ICO.play) + '<span>' + (st.run ? '停下' : '让地球转一年') + '</span>';
        },
        'pri',
      );
      pb.style.cssText = 'margin-top:18px;width:100%';
      CW.tip(
        pP,
        '上面是地球绕太阳公转的示意图，下面是这一天的光照图（太阳光从左边来）。两张图是连着的。',
      ).style.marginTop = '14px';
      cv.draw = function (g) {
        var d = decl(st.day),
          dr = CW.rad(d),
          oh = Math.round(H * 0.38),
          i;
        /* 上：公转 */
        var cx = W / 2,
          cy = oh * 0.55,
          rx = Math.min(W * 0.36, 290),
          ry = oh * 0.3,
          a = -Math.PI / 2 - sunAng(st.day);
        g.save();
        g.strokeStyle = '#c9c9c6';
        g.lineWidth = 2;
        g.setLineDash([8, 7]);
        g.beginPath();
        g.ellipse(cx, cy, rx, ry, 0, 0, 6.2832);
        g.stroke();
        g.restore();
        var gl = g.createRadialGradient(cx, cy, 6, cx, cy, 62);
        gl.addColorStop(0, 'rgba(247,180,50,.6)');
        gl.addColorStop(1, 'rgba(247,180,50,0)');
        g.fillStyle = gl;
        g.beginPath();
        g.arc(cx, cy, 62, 0, 6.2832);
        g.fill();
        G.dot(g, cx, cy, 21, '#f6b63c');
        G.text(g, '太阳', cx, cy + 1, { size: 14, bold: 1, c: '#fff', align: 'center', base: 'middle' });
        for (i = 0; i < 4; i++) {
          var aa = -Math.PI / 2 - (i * Math.PI) / 2,
            px = cx + rx * Math.cos(aa),
            py = cy + ry * Math.sin(aa),
            on = Math.abs(st.day - ANC[i]) < 2;
          globe(g, px, py, 11, cx, cy);
          G.text(
            g,
            TERM[i],
            px + (i === 1 ? -22 : i === 3 ? 22 : 0),
            py + (i === 0 ? -24 : i === 2 ? 34 : 5),
            {
              size: 16,
              bold: on ? 1 : 0,
              c: on ? C.red : '#7a7a77',
              align: i === 1 ? 'right' : i === 3 ? 'left' : 'center',
            },
          );
        }
        g.save();
        g.strokeStyle = '#9a9a97';
        g.lineWidth = 2;
        g.beginPath();
        g.ellipse(cx, cy, rx + 16, ry + 13, 0, 2.2, 1.75, true);
        g.stroke();
        var hx = cx + (rx + 16) * Math.cos(1.75),
          hy = cy + (ry + 13) * Math.sin(1.75);
        g.fillStyle = '#9a9a97';
        g.beginPath();
        g.moveTo(hx + 11, hy + 1);
        g.lineTo(hx - 3, hy - 7);
        g.lineTo(hx - 3, hy + 8);
        g.closePath();
        g.fill();
        g.restore();
        G.text(g, '公转方向', cx - rx * 0.62, cy + ry + 34, { size: 14, c: '#9a9a97', align: 'center' });
        var ex0 = cx + rx * Math.cos(a),
          ey0 = cy + ry * Math.sin(a);
        globe(g, ex0, ey0, 21, cx, cy, 1);
        var dt = dateOf(st.day);
        G.text(g, dt[0] + ' 月 ' + dt[1] + ' 日', ex0, ey0 - 36, {
          size: 16,
          bold: 1,
          align: 'center',
          bg: '#fff',
        });
        G.line(g, 16, oh, W - 16, oh, '#ececea', 1.5);
        /* 下：光照图 */
        var R = Math.min((H - oh) / 2 - 64, W * 0.26),
          ex = W * 0.56,
          ey = oh + (H - oh) / 2 + 2,
          nx = -Math.sin(dr),
          ny = -Math.cos(dr),
          tx = Math.cos(dr),
          ty = -Math.sin(dr);
        for (i = -2; i <= 2; i++)
          G.arrow(g, ex - R - 190, ey + i * R * 0.42, ex - R - 44, ey + i * R * 0.42, {
            c: '#f0a82a',
            w: 2.5,
          });
        G.text(g, '太阳光', ex - R - 190, ey - R * 0.84 - 20, { size: 17, c: '#c98510', bold: 1 });
        g.save();
        g.beginPath();
        g.arc(ex, ey, R, 0, 6.2832);
        g.fillStyle = '#d6e9fd';
        g.fill();
        g.clip();
        g.fillStyle = 'rgba(18,26,58,.6)';
        g.fillRect(ex, ey - R, R, R * 2);
        g.restore();
        g.save();
        g.beginPath();
        g.arc(ex, ey, R, 0, 6.2832);
        g.strokeStyle = '#5c7fa8';
        g.lineWidth = 2.5;
        g.stroke();
        g.restore();
        function chord(lat, col, w, dash, label) {
          var s = Math.sin(CW.rad(lat)),
            c = Math.cos(CW.rad(lat)),
            mx = ex + nx * R * s,
            my = ey + ny * R * s;
          G.line(g, mx - tx * R * c, my - ty * R * c, mx + tx * R * c, my + ty * R * c, col, w, dash);
          if (label)
            G.text(g, label, mx + tx * R * c + 9, my + ty * R * c + 5, {
              size: 14,
              c: col === '#fff' ? '#5c5c5a' : col,
            });
        }
        chord(0, '#3f6a9c', 2, null, '赤道');
        chord(23.44, '#d9930f', 1.6, [7, 5], '北回归线');
        chord(-23.44, '#d9930f', 1.6, [7, 5], '南回归线');
        chord(66.56, '#4f8fd6', 1.6, [7, 5], '北极圈');
        chord(-66.56, '#4f8fd6', 1.6, [7, 5], '南极圈');
        G.line(
          g,
          ex - nx * (R + 36),
          ey - ny * (R + 36),
          ex + nx * (R + 36),
          ey + ny * (R + 36),
          '#171717',
          2.4,
        );
        G.text(g, 'N', ex + nx * (R + 52), ey + ny * (R + 52), {
          size: 18,
          bold: 1,
          align: 'center',
          base: 'middle',
        });
        G.text(g, 'S', ex - nx * (R + 52), ey - ny * (R + 52), {
          size: 18,
          bold: 1,
          align: 'center',
          base: 'middle',
        });
        G.line(g, ex, ey - R - 8, ex, ey + R + 8, '#e5483b', 2, [3, 5]);
        G.text(g, '晨昏线', ex + 7, ey + R + 22, { size: 14, c: C.red });
        G.text(g, '昼', ex - R * 0.62, ey + R * 0.3, {
          size: 22,
          bold: 1,
          c: '#c98510',
          align: 'center',
          halo: 1,
        });
        G.text(g, '夜', ex + R * 0.62, ey + R * 0.3, { size: 22, bold: 1, c: '#fff', align: 'center' });
        /* 选中的纬度 */
        var s = Math.sin(CW.rad(st.lat)),
          c = Math.cos(CW.rad(st.lat)),
          mx = ex + nx * R * s,
          my = ey + ny * R * s,
          x1 = mx - tx * R * c,
          y1 = my - ty * R * c,
          x2 = mx + tx * R * c,
          y2 = my + ty * R * c;
        if (c > 0.01) {
          var k = CW.clamp((ex - x1) / (x2 - x1 || 1), 0, 1),
            xm = x1 + (x2 - x1) * k,
            ym = y1 + (y2 - y1) * k;
          G.line(g, x1, y1, xm, ym, C.red, 5.5);
          G.line(g, xm, ym, x2, y2, '#7d2b25', 5.5);
        } else G.dot(g, mx, my, 6, C.red);
        var alt = 90 - Math.abs(st.lat - d),
          len = dayLen(st.lat, d);
        if (alt > 0.5 && len > 0 && c > 0.01) {
          var zx = (x1 - ex) / R,
            zy = (y1 - ey) / R,
            hx2 = -zy,
            hy2 = zx;
          if (hx2 > 0) {
            hx2 = -hx2;
            hy2 = -hy2;
          }
          G.line(g, x1 - hx2 * 54, y1 - hy2 * 54, x1 + hx2 * 54, y1 + hy2 * 54, '#171717', 2);
          G.arrow(g, x1 - 118, y1, x1 - 3, y1, { c: C.red, w: 2.5 });
          var a0 = Math.atan2(hy2, hx2),
            a1 = Math.PI;
          if (a0 < 0) a0 += 6.2832;
          g.save();
          g.beginPath();
          g.arc(x1, y1, 34, Math.min(a0, a1), Math.max(a0, a1));
          g.strokeStyle = C.red;
          g.lineWidth = 2;
          g.stroke();
          g.restore();
          G.text(g, '正午太阳高度 H = ' + CW.fx(alt, 1) + '°', x1 - 44, y1 + (a0 > a1 ? 30 : -14), {
            size: 15,
            bold: 1,
            c: C.red,
            align: 'right',
            halo: 1,
          });
        }
        G.text(g, latS(st.lat), x2 + 10, y2 - 12, { size: 16, bold: 1, c: C.red, halo: 1 });
        G.dot(g, ex - R, ey, 7, '#f0a82a', '#fff');
        G.text(g, '直射点 ' + latS(d), ex - R - 12, ey + 28, {
          size: 15,
          bold: 1,
          c: '#c98510',
          align: 'right',
          halo: 1,
        });
      };
      function upd() {
        var d = decl(st.day),
          len = dayLen(st.lat, d),
          alt = 90 - Math.abs(st.lat - d);
        reads.set({
          d: latS(d) + (Math.abs(d) < 0.05 ? '（赤道）' : ''),
          len: len >= 24 ? '24 时（极昼）' : len <= 0 ? '0 时（极夜）' : hm(len),
          rise:
            len >= 24 || len <= 0
              ? '—'
              : hm(12 - len / 2)
                  .replace(' 时 ', ':')
                  .replace(' 分', ''),
          set:
            len >= 24 || len <= 0
              ? '—'
              : hm(12 + len / 2)
                  .replace(' 时 ', ':')
                  .replace(' 分', ''),
          alt: alt <= 0 ? '太阳在地平线以下' : CW.fx(alt, 1) + '°',
        });
        var pts = [];
        for (var n = 1; n <= 365; n += 2) pts.push([n, dayLen(st.lat, decl(n))]);
        plot.set({
          xr: [1, 365],
          yr: [0, 24],
          xl: '第几天',
          yl: '小时',
          series: [{ pts: pts, c: C.blue }],
          vl: [{ x: st.day, c: '#171717' }],
          hl: [{ y: 12, c: '#c9c9c6' }],
          dots: [{ x: st.day, y: len, c: C.blue }],
        });
        cv.paint();
      }
      CW.loop(
        env,
        function (dt) {
          if (!st.run) return;
          st.day += dt * 42;
          if (st.day > 365) st.day -= 365;
          sD.set(Math.max(1, Math.round(st.day)), true);
          upd();
        },
        true,
      );
      upd();
    },
  });

  /* ---------- 等高线地形 ---------- */
  var TERR = {
    mix: {
      name: '综合地形',
      km: 4,
      base: 120,
      hills: [
        { x: 0.37, y: 0.37, h: 600, rx: 0.17, ry: 0.17, ryn: 0.026 },
        { x: 0.72, y: 0.58, h: 430, rx: 0.13, ry: 0.12 },
        { x: 0.26, y: 0.61, h: 280, rx: 0.07, ry: 0.2, a: 0.48 },
        { x: 0.555, y: 0.67, h: -60, rx: 0.05, ry: 0.12 },
      ],
      river: [
        [0.56, 0.6],
        [0.552, 0.7],
        [0.565, 0.82],
        [0.545, 1],
      ],
      marks: [
        { x: 0.37, y: 0.37, n: '山峰' },
        { x: 0.585, y: 0.495, n: '鞍部' },
        { x: 0.215, y: 0.7, n: '山脊' },
        { x: 0.556, y: 0.69, n: '山谷' },
        { x: 0.5, y: 0.335, n: '陡崖' },
      ],
      A: [0.12, 0.5],
      B: [0.93, 0.66],
    },
    slope: {
      name: '陡坡和缓坡',
      km: 3,
      base: 60,
      hills: [
        { x: 0.4, y: 0.5, h: 430, rx: 0.1, ry: 0.15 },
        { x: 0.56, y: 0.5, h: 300, rx: 0.27, ry: 0.22 },
      ],
      river: [],
      marks: [
        { x: 0.42, y: 0.5, n: '山峰' },
        { x: 0.27, y: 0.5, n: '陡坡' },
        { x: 0.74, y: 0.5, n: '缓坡' },
      ],
      A: [0.12, 0.5],
      B: [0.94, 0.5],
    },
  };
  function hAt(T, x, y) {
    var h = T.base,
      i;
    /* ryn：北面那一半用另一个（很小的）宽度，北坡就成了几乎直上直下的陡崖 */
    for (i = 0; i < T.hills.length; i++) {
      var q = T.hills[i],
        dx = x - q.x,
        dy = y - q.y,
        a = q.a || 0,
        u = dx * Math.cos(a) + dy * Math.sin(a),
        v = -dx * Math.sin(a) + dy * Math.cos(a),
        ry = v < 0 && q.ryn ? q.ryn : q.ry;
      h += q.h * Math.exp(-(u / q.rx) * (u / q.rx) - (v / ry) * (v / ry));
    }
    return Math.max(0, h);
  }
  var TINT = [
    '#b9dca4',
    '#d3e6a6',
    '#ece9a8',
    '#f2d58b',
    '#e6b56f',
    '#d3955c',
    '#bb7a52',
    '#a9694d',
    '#efe9e2',
  ];
  function tint(h) {
    return TINT[Math.min(TINT.length - 1, Math.floor(h / 100))];
  }
  CW.def('contour', {
    name: '等高线地形',
    sub: ['地理'],
    ico: '形',
    desc: '等高线图、立体地形、剖面图三张图连着看，认山峰、山脊、山谷、鞍部、陡崖',
    ai: '{"terrain":"mix（综合地形）或 slope（陡坡和缓坡）","gap":100,"qs":[{"q":"问题","a":"参考答案"}]}（gap 是等高距，50、100 或 200；地形是程序虚构的，用来练判读）',
    fields: [
      {
        k: 'terrain',
        l: '地形',
        t: 'sel',
        opts: Object.keys(TERR).map(function (k) {
          return [k, TERR[k].name];
        }),
      },
      {
        k: 'gap',
        l: '等高距（米）',
        t: 'sel',
        opts: [
          ['50', '50'],
          ['100', '100'],
          ['200', '200'],
        ],
      },
      QF,
    ],
    presets: [
      {
        name: '等高线地形图的判读',
        desc: '山峰、山脊、山谷、鞍部、陡崖都在一张图上',
        title: '等高线地形图的判读',
        p: {
          terrain: 'mix',
          gap: 100,
          qs: [
            {
              q: '山脊和山谷的等高线都是弯曲的，怎么区分？',
              a: '看等高线往哪边凸：向海拔低处凸出的是山脊，向海拔高处凸出的是山谷（「凸高为谷，凸低为脊」）。山谷里常有河流。',
            },
            {
              q: '图上哪里是陡崖？是怎么看出来的？',
              a: '主峰北侧，几条等高线挤在一起、几乎重合的地方。等高线越密，坡度越陡；重合处就是陡崖。',
            },
            {
              q: '拖动 A、B 两点，让剖面线同时穿过两座山峰和鞍部，剖面图是什么形状？',
              a: '两个峰中间夹一个凹下去的部位，像马鞍——这就是「鞍部」名字的由来。',
            },
          ],
        },
      },
      {
        name: '陡坡和缓坡',
        desc: '等高线的疏密和坡度',
        title: '等高线的疏密与坡度',
        p: {
          terrain: 'slope',
          gap: 50,
          qs: [
            {
              q: '从西侧和东侧登山，哪条路更省力？怎么从等高线上看出来？',
              a: '东侧。东侧等高线稀疏，坡度缓；西侧等高线密集，坡度陡。',
            },
            {
              q: '把等高距从 50 米改成 200 米，图上的等高线有什么变化？能说坡度变缓了吗？',
              a: '等高线变少、变稀了，但地形并没有变。比较坡度陡缓，必须在等高距相同的同一幅图里比。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      return {
        terrain: TERR[p.terrain] ? p.terrain : 'mix',
        gap: [50, 100, 200].indexOf(+p.gap) >= 0 ? +p.gap : 100,
        qs: CW.arr(p.qs).slice(0, 8),
      };
    },
    mount: function (host, p, env) {
      var T = TERR[p.terrain],
        st = { gap: p.gap, tint: true, names: false, A: T.A.slice(), B: T.B.slice(), az: 0.55, pick: null },
        GN = 84,
        M = 42,
        grid = [],
        i,
        j,
        hmax = 0;
      for (j = 0; j <= GN; j++) {
        grid[j] = [];
        for (i = 0; i <= GN; i++) {
          grid[j][i] = hAt(T, i / GN, j / GN);
          hmax = Math.max(hmax, grid[j][i]);
        }
      }
      var L = CW.lab(host, { left: 0, right: 540 }),
        pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var bar = el('div', 'cw-row cw-simbar', '', pM.parentNode),
        W = pM.clientWidth || 900,
        H = pM.clientHeight || 600,
        cv = CW.canvas(pM, W, H, env),
        S = Math.min(H - 8, W - 300),
        ox = Math.round((W - S) / 2),
        oy = Math.round((H - S) / 2);
      var p3 = CW.panel(L.right, '立体地形<small>拖着转</small>'),
        c3 = CW.canvas(p3, p3.clientWidth || 496, 268, env),
        pP = CW.panel(L.right, '沿 A → B 的地形剖面图'),
        plot = CW.plot(pP, pP.clientWidth || 496, 184, env),
        pT = CW.panel(L.right, '', 'cw-fill');
      pT.parentNode.style.padding = '12px 18px';
      var info = CW.tip(pT, '');
      var segs = null;
      function contours() {
        segs = [];
        for (var lv = st.gap; lv < hmax; lv += st.gap) {
          var out = [];
          for (var y = 0; y < GN; y++)
            for (var x = 0; x < GN; x++) {
              var a = grid[y][x],
                b = grid[y][x + 1],
                c = grid[y + 1][x + 1],
                d = grid[y + 1][x],
                k = (a > lv ? 8 : 0) | (b > lv ? 4 : 0) | (c > lv ? 2 : 0) | (d > lv ? 1 : 0);
              if (!k || k === 15) continue;
              var tp = [x + (lv - a) / (b - a), y],
                rt = [x + 1, y + (lv - b) / (c - b)],
                bt = [x + (lv - d) / (c - d), y + 1],
                lf = [x, y + (lv - a) / (d - a)];
              if (k === 1 || k === 14) out.push(lf, bt);
              else if (k === 2 || k === 13) out.push(bt, rt);
              else if (k === 3 || k === 12) out.push(lf, rt);
              else if (k === 4 || k === 11) out.push(tp, rt);
              else if (k === 6 || k === 9) out.push(tp, bt);
              else if (k === 7 || k === 8) out.push(lf, tp);
              else if (k === 5) out.push(lf, tp, bt, rt);
              else out.push(lf, bt, tp, rt);
            }
          segs.push({ lv: lv, pts: out });
        }
      }
      cv.draw = function (g) {
        var cs = S / GN,
          x,
          y,
          q;
        g.save();
        g.translate(ox, oy);
        if (st.tint)
          for (y = 0; y < GN; y++)
            for (x = 0; x < GN; x++) {
              g.fillStyle = tint((grid[y][x] + grid[y + 1][x + 1]) / 2);
              g.fillRect(x * cs - 0.3, y * cs - 0.3, cs + 0.6, cs + 0.6);
            }
        else {
          g.fillStyle = '#fbfaf6';
          g.fillRect(0, 0, S, S);
        }
        if (T.river.length) {
          g.strokeStyle = '#3d8fe0';
          g.lineWidth = 3;
          g.lineCap = 'round';
          g.lineJoin = 'round';
          g.beginPath();
          T.river.forEach(function (r, n) {
            if (n) g.lineTo(r[0] * S, r[1] * S);
            else g.moveTo(r[0] * S, r[1] * S);
          });
          g.stroke();
        }
        segs.forEach(function (sg) {
          var bold = sg.lv % (st.gap * (st.gap === 200 ? 1 : st.gap === 100 ? 2 : 4)) === 0;
          g.strokeStyle = '#8a5a34';
          g.lineWidth = bold ? 2.1 : 1.1;
          g.beginPath();
          for (q = 0; q < sg.pts.length; q += 2) {
            g.moveTo(sg.pts[q][0] * cs, sg.pts[q][1] * cs);
            g.lineTo(sg.pts[q + 1][0] * cs, sg.pts[q + 1][1] * cs);
          }
          g.stroke();
        });
        /* 等高线上的数字：沿主峰往右下的一条线找 */
        var pk = T.marks[0],
          last = -1;
        for (q = 2; q < 60; q++) {
          var lx = pk.x + q * 0.011,
            ly = pk.y + q * 0.0045 + (p.terrain === 'mix' ? q * 0.006 : 0);
          if (lx > 0.97 || ly > 0.97) break;
          var hh = hAt(T, lx, ly),
            lvl = Math.round(hh / st.gap) * st.gap;
          if (Math.abs(hh - lvl) < st.gap * 0.07 && lvl !== last && lvl > 0) {
            last = lvl;
            G.text(g, String(lvl), lx * S, ly * S, {
              size: 13,
              c: '#6b4426',
              align: 'center',
              base: 'middle',
              bg: st.tint ? tint(lvl - 1) : '#fbfaf6',
            });
          }
        }
        g.strokeStyle = '#171717';
        g.lineWidth = 2;
        g.strokeRect(0, 0, S, S);
        T.marks.forEach(function (m, n) {
          var mx = m.x * S,
            my = m.y * S;
          if (m.n === '山峰') {
            g.fillStyle = '#171717';
            g.beginPath();
            g.moveTo(mx, my - 9);
            g.lineTo(mx + 8, my + 6);
            g.lineTo(mx - 8, my + 6);
            g.closePath();
            g.fill();
            G.text(g, Math.round(hAt(T, m.x, m.y)) + ' m', mx + 12, my + 5, { size: 14, bold: 1, halo: 1 });
          }
          G.dot(g, mx + (m.n === '山峰' ? -22 : 0), my + (m.n === '山峰' ? -16 : 0), 13, '#171717', '#fff');
          G.text(g, String(n + 1), mx + (m.n === '山峰' ? -22 : 0), my + (m.n === '山峰' ? -15 : 1), {
            size: 15,
            bold: 1,
            c: '#fff',
            align: 'center',
            base: 'middle',
          });
          if (st.names)
            G.text(g, m.n, mx + (m.n === '山峰' ? -22 : 0), my + (m.n === '山峰' ? -40 : -24), {
              size: 16,
              bold: 1,
              c: '#171717',
              align: 'center',
              bg: '#fff',
            });
        });
        var ax = st.A[0] * S,
          ay = st.A[1] * S,
          bx = st.B[0] * S,
          by = st.B[1] * S;
        G.line(g, ax, ay, bx, by, C.red, 2.5, [9, 6]);
        [
          ['A', ax, ay],
          ['B', bx, by],
        ].forEach(function (e) {
          G.dot(g, e[1], e[2], 14, C.red, '#fff');
          G.text(g, e[0], e[1], e[2] + 1, { size: 15, bold: 1, c: '#fff', align: 'center', base: 'middle' });
        });
        if (st.pick) {
          G.dot(g, st.pick[0] * S, st.pick[1] * S, 6, C.blue, '#fff');
          G.text(
            g,
            '海拔约 ' + Math.round(hAt(T, st.pick[0], st.pick[1]) / 10) * 10 + ' m',
            st.pick[0] * S + 12,
            st.pick[1] * S - 10,
            { size: 15, bold: 1, c: '#1f63c7', bg: '#fff' },
          );
        }
        g.restore();
        var km = T.km,
          bl = S / km;
        G.text(g, '比例尺', 14, oy + 22, { size: 15, c: '#7a7a77' });
        G.line(g, 14, oy + 44, 14 + bl, oy + 44, '#171717', 3);
        G.line(g, 14, oy + 36, 14, oy + 48, '#171717', 2);
        G.line(g, 14 + bl, oy + 36, 14 + bl, oy + 48, '#171717', 2);
        G.text(g, '0', 10, oy + 66, { size: 14 });
        G.text(g, '1 km', 14 + bl + 4, oy + 66, { size: 14, align: 'right' });
        G.text(g, '等高距', 14, oy + 108, { size: 15, c: '#7a7a77' });
        G.text(g, st.gap + ' 米', 14, oy + 134, { size: 21, bold: 1 });
        G.text(g, '▲ 山峰', 14, oy + 178, { size: 15 });
        if (T.river.length) {
          G.line(g, 14, oy + 200, 44, oy + 200, '#3d8fe0', 3);
          G.text(g, '河流', 52, oy + 205, { size: 15 });
        }
        G.text(g, '北', ox + S + 34, oy + 22, { size: 16, bold: 1, align: 'center' });
        G.arrow(g, ox + S + 34, oy + 84, ox + S + 34, oy + 32, { c: '#171717', w: 3 });
      };
      c3.draw = function (g, w, h) {
        var ca = Math.cos(st.az),
          sa = Math.sin(st.az),
          sc = w * 0.56,
          zk = 150 / Math.max(500, hmax),
          quads = [],
          x,
          y;
        function pr(u, v, hh) {
          var X = u - 0.5,
            Y = v - 0.5,
            xr = X * ca - Y * sa,
            yr = X * sa + Y * ca;
          return [w / 2 + xr * sc, h * 0.6 + yr * sc * 0.5 - hh * zk, yr];
        }
        for (y = 0; y < M; y++)
          for (x = 0; x < M; x++) {
            var u0 = x / M,
              v0 = y / M,
              u1 = (x + 1) / M,
              v1 = (y + 1) / M,
              h00 = grid[y * 2][x * 2],
              h10 = grid[y * 2][x * 2 + 2],
              h11 = grid[y * 2 + 2][x * 2 + 2],
              h01 = grid[y * 2 + 2][x * 2];
            quads.push([
              pr(u0, v0, h00),
              pr(u1, v0, h10),
              pr(u1, v1, h11),
              pr(u0, v1, h01),
              (h00 + h11) / 2,
              h10 - h00 - (h01 - h00),
            ]);
          }
        quads.sort(function (a, b) {
          return a[0][2] + a[2][2] - (b[0][2] + b[2][2]);
        });
        quads.forEach(function (q) {
          var sh = CW.clamp(0.86 + q[5] / 160, 0.62, 1.08);
          g.beginPath();
          g.moveTo(q[0][0], q[0][1]);
          g.lineTo(q[1][0], q[1][1]);
          g.lineTo(q[2][0], q[2][1]);
          g.lineTo(q[3][0], q[3][1]);
          g.closePath();
          g.fillStyle = tint(q[4]);
          g.fill();
          g.fillStyle =
            sh < 1
              ? 'rgba(40,30,20,' + (1 - sh).toFixed(3) + ')'
              : 'rgba(255,255,255,' + (sh - 1).toFixed(3) + ')';
          g.fill();
          g.strokeStyle = 'rgba(90,60,30,.16)';
          g.lineWidth = 0.6;
          g.stroke();
        });
        g.strokeStyle = C.red;
        g.lineWidth = 3;
        g.lineJoin = 'round';
        g.beginPath();
        for (var n = 0; n <= 60; n++) {
          var u = st.A[0] + ((st.B[0] - st.A[0]) * n) / 60,
            v = st.A[1] + ((st.B[1] - st.A[1]) * n) / 60,
            q2 = pr(u, v, hAt(T, u, v) + 4);
          if (n) g.lineTo(q2[0], q2[1]);
          else g.moveTo(q2[0], q2[1]);
        }
        g.stroke();
        [
          ['A', st.A],
          ['B', st.B],
        ].forEach(function (e) {
          var q3 = pr(e[1][0], e[1][1], hAt(T, e[1][0], e[1][1]) + 4);
          G.dot(g, q3[0], q3[1], 11, C.red, '#fff');
          G.text(g, e[0], q3[0], q3[1] + 1, {
            size: 13,
            bold: 1,
            c: '#fff',
            align: 'center',
            base: 'middle',
          });
        });
      };
      function upd() {
        var pts = [],
          len = Math.hypot(st.B[0] - st.A[0], st.B[1] - st.A[1]) * T.km * 1000,
          hi = 0,
          lo = 1e9;
        for (var n = 0; n <= 120; n++) {
          var u = st.A[0] + ((st.B[0] - st.A[0]) * n) / 120,
            v = st.A[1] + ((st.B[1] - st.A[1]) * n) / 120,
            hh = hAt(T, u, v);
          pts.push([(len * n) / 120, hh]);
          hi = Math.max(hi, hh);
          lo = Math.min(lo, hh);
        }
        plot.set({
          xr: [0, len],
          yr: [0, Math.ceil(hmax / 200) * 200],
          xl: 'A → B 的水平距离（米）',
          yl: '海拔（米）',
          series: [{ pts: pts, c: '#8a5a34', w: 3 }],
        });
        info.innerHTML =
          '拖动地图上的 <b style="color:#e5483b">A</b>、<b style="color:#e5483b">B</b> 两点换一条剖面线；点地图任意位置看海拔。<br>这条剖面线：最高约 <b>' +
          Math.round(hi / 10) * 10 +
          ' m</b>，最低约 <b>' +
          Math.round(lo / 10) * 10 +
          ' m</b>，相对高度约 <b>' +
          Math.round((hi - lo) / 10) * 10 +
          ' m</b>。';
        cv.paint();
        c3.paint();
      }
      cv.drag({
        down: function (q) {
          var x = (q.x - ox) / S,
            y = (q.y - oy) / S;
          if (Math.hypot(x - st.A[0], y - st.A[1]) * S < 26) return 'A';
          if (Math.hypot(x - st.B[0], y - st.B[1]) * S < 26) return 'B';
          if (x >= 0 && x <= 1 && y >= 0 && y <= 1) {
            st.pick = [x, y];
            cv.paint();
          }
          return null;
        },
        move: function (t, q) {
          st[t] = [CW.clamp((q.x - ox) / S, 0.02, 0.98), CW.clamp((q.y - oy) / S, 0.02, 0.98)];
          upd();
        },
      });
      var d0 = null;
      c3.drag({
        down: function (q) {
          d0 = { x: q.x, az: st.az };
          return true;
        },
        move: function (t, q) {
          st.az = d0.az + (q.x - d0.x) * 0.012;
          c3.paint();
        },
      });
      c3.el.style.cursor = 'grab';
      el('span', 'cw-geo-lab', '等高距', bar);
      CW.seg(
        bar,
        [
          ['50', '50 米'],
          ['100', '100 米'],
          ['200', '200 米'],
        ],
        String(st.gap),
        function (v) {
          st.gap = +v;
          contours();
          cv.paint();
        },
      );
      CW.check(bar, '分层设色', st.tint, function (v) {
        st.tint = v;
        cv.paint();
      });
      CW.check(bar, '显示地形部位的名称', st.names, function (v) {
        st.names = v;
        cv.paint();
      });
      contours();
      upd();
    },
  });

  /* ---------- 气温曲线和降水柱状图 ---------- */
  var CLI = [
    {
      n: '新加坡',
      k: '热带雨林气候',
      t: [26.5, 27, 27.5, 28, 28.3, 28.3, 28, 27.9, 27.6, 27.6, 27, 26.6],
      p: [235, 113, 170, 155, 171, 131, 155, 149, 157, 155, 259, 319],
      f: '全年高温多雨',
    },
    {
      n: '孟买',
      k: '热带季风气候',
      t: [24, 24.5, 27, 28.5, 30, 29, 27.5, 27, 27.5, 28.5, 27.5, 25.5],
      p: [1, 1, 0, 2, 15, 500, 820, 560, 320, 80, 20, 3],
      f: '全年高温，分旱、雨两季，雨季降水特别集中',
    },
    {
      n: '巴马科',
      k: '热带草原气候',
      t: [25, 28, 31, 33, 32, 29, 27, 26.5, 27, 28.5, 27, 25],
      p: [0, 0, 3, 15, 60, 140, 230, 300, 200, 60, 5, 0],
      f: '全年高温，分明显的干、湿两季',
    },
    {
      n: '开罗',
      k: '热带沙漠气候',
      t: [14, 15, 17.5, 21.5, 25, 27.5, 28, 28, 26.5, 23.5, 19, 15],
      p: [5, 4, 4, 1, 1, 0, 0, 0, 0, 1, 4, 6],
      f: '全年炎热干燥，降水极少',
    },
    {
      n: '上海',
      k: '亚热带季风气候',
      t: [4.8, 6.6, 10, 15.8, 20.7, 24.5, 28.6, 28.3, 24.9, 19.7, 13.7, 7.6],
      p: [75, 59, 94, 74, 84, 182, 146, 214, 87, 56, 52, 44],
      f: '夏季高温多雨，冬季温和少雨，雨热同期',
    },
    {
      n: '罗马',
      k: '地中海气候',
      t: [7.5, 8.2, 10.2, 12.6, 17.2, 21.1, 24.1, 24.5, 20.8, 16.4, 11.4, 8.4],
      p: [67, 73, 58, 81, 53, 34, 19, 37, 73, 113, 115, 81],
      f: '夏季炎热干燥，冬季温和多雨，雨热不同期',
    },
    {
      n: '北京',
      k: '温带季风气候',
      t: [-3.1, 0.3, 6.7, 14.8, 20.8, 24.9, 26.7, 25.5, 20.8, 13.7, 5, -0.9],
      p: [3, 5, 8, 21, 34, 78, 185, 160, 45, 22, 7, 3],
      f: '夏季高温多雨，冬季寒冷干燥，雨热同期',
    },
    {
      n: '伦敦',
      k: '温带海洋性气候',
      t: [5.2, 5.3, 7.6, 9.9, 13.3, 16.5, 18.7, 18.5, 15.7, 12, 8, 5.5],
      p: [55, 41, 42, 44, 49, 45, 45, 50, 49, 69, 59, 55],
      f: '冬暖夏凉，气温年较差小，全年降水均匀',
    },
    {
      n: '乌鲁木齐',
      k: '温带大陆性气候',
      t: [-12.6, -9.7, -0.2, 11.2, 18.8, 23.5, 25.6, 24, 17.6, 8.2, -1.9, -9.9],
      p: [10, 10, 18, 32, 35, 34, 28, 22, 25, 22, 19, 14],
      f: '冬冷夏热，气温年较差大，全年降水少',
    },
    {
      n: '雅库茨克',
      k: '亚寒带针叶林气候',
      t: [-38.6, -33.8, -20.1, -4.8, 7.5, 16.4, 19.5, 15.2, 6.1, -7.8, -27, -37.6],
      p: [9, 8, 7, 10, 20, 35, 39, 38, 30, 18, 16, 10],
      f: '冬季漫长严寒，夏季短促温暖，降水少、集中在夏季',
    },
    {
      n: '拉萨',
      k: '高原山地气候',
      t: [-0.3, 2.3, 6.1, 9.5, 13.5, 16.8, 16.6, 15.7, 14, 9.3, 3.7, 0.1],
      p: [1, 1, 3, 8, 28, 76, 130, 133, 62, 7, 1, 1],
      f: '海拔高，气温比同纬度的平原低得多，夏季凉爽',
    },
    {
      n: '悉尼',
      k: '亚热带季风性湿润气候（南半球）',
      t: [23, 23, 21.5, 19, 16, 13.5, 12.5, 13.5, 16, 18.5, 20, 22],
      p: [100, 115, 130, 125, 120, 130, 100, 80, 70, 75, 85, 80],
      f: '最热月在 1 月、最冷月在 7 月，说明在南半球',
    },
  ];
  function normSt(x) {
    x = x || {};
    var t = CW.arr(x.t || x.temp).map(Number),
      pp = CW.arr(x.p || x.rain).map(Number);
    if (t.length !== 12 || pp.length !== 12 || t.concat(pp).some(isNaN)) return null;
    return {
      n: CW.str(x.n || x.name, 20),
      k: CW.str(x.k || x.type, 30),
      t: t,
      p: pp.map(function (v) {
        return Math.max(0, v);
      }),
      f: CW.str(x.f || x.note, 120),
    };
  }
  function judge(s) {
    var hi = 0,
      lo = 0,
      sum = 0,
      i;
    for (i = 0; i < 12; i++) {
      if (s.t[i] > s.t[hi]) hi = i;
      if (s.t[i] < s.t[lo]) lo = i;
      sum += s.p[i];
    }
    var range = s.t[hi] - s.t[lo],
      south = hi >= 10 || hi <= 2,
      warm = 0;
    (south ? [9, 10, 11, 0, 1, 2] : [3, 4, 5, 6, 7, 8]).forEach(function (m) {
      warm += s.p[m];
    });
    var share = sum ? warm / sum : 0.5,
      cold = s.t[lo];
    var belt =
      cold >= 15
        ? '最冷月气温在 15 ℃ 以上，属于**热带**'
        : cold >= 0
          ? '最冷月气温在 0 ℃ 到 15 ℃ 之间，属于**亚热带**（或温带海洋性气候）'
          : cold > -25
            ? '最冷月气温在 0 ℃ 以下，属于**温带**'
            : '最冷月气温低于 −25 ℃，冬季严寒，属于**亚寒带**';
    var rain =
      sum < 250
        ? '全年降水很少（**少雨型**）'
        : share > 0.68
          ? '降水集中在夏半年（**夏雨型**，雨热同期）'
          : share < 0.38
            ? '降水集中在冬半年（**冬雨型**，雨热不同期）'
            : '各月降水比较均匀（**年雨型**）';
    return {
      hi: hi,
      lo: lo,
      sum: sum,
      range: range,
      south: south,
      hemi:
        range < 4
          ? '各月气温变化很小，全年都热，在**赤道附近**'
          : south
            ? '最热月是 ' + (hi + 1) + ' 月、最冷月是 ' + (lo + 1) + ' 月，在**南半球**'
            : '最热月是 ' + (hi + 1) + ' 月、最冷月是 ' + (lo + 1) + ' 月，在**北半球**',
      belt: belt,
      rain: rain,
    };
  }
  CW.def('climate', {
    name: '气候图判读',
    sub: ['地理'],
    ico: '候',
    desc: '气温曲线和降水柱状图：三步判读气候类型，还能「猜一猜」',
    ai:
      '{"pick":["北京","上海","罗马"],"qs":[{"q":"问题","a":"参考答案"}]}（pick 从内置站点里选，不写就是全部：' +
      CLI.map(function (x) {
        return x.n + '（' + x.k + '）';
      }).join('、') +
      '。也可以自己加站点 "stations":[{"n":"站名","k":"气候类型","t":[12 个月的平均气温],"p":[12 个月的降水量],"f":"特征"}]，但数据必须来自教材或权威资料，不许编）',
    fields: [
      {
        k: 'pick',
        l: '用哪些内置站点（一行一个，不写就是全部）',
        t: 'lines',
        hint:
          '内置：' +
          CLI.map(function (x) {
            return x.n;
          }).join('、'),
      },
      {
        k: 'stations',
        l: '自己加的站点',
        t: 'list',
        row: 'n',
        add: '加一个站点',
        max: 12,
        of: [
          { k: 'n', l: '站名', t: 'text' },
          { k: 'k', l: '气候类型', t: 'text' },
          { k: 't', l: '12 个月的平均气温（℃，空格隔开）', t: 'text' },
          { k: 'p', l: '12 个月的降水量（毫米，空格隔开）', t: 'text' },
          { k: 'f', l: '气候特征', t: 'text' },
        ],
      },
      QF,
    ],
    presets: [
      {
        name: '世界主要气候类型',
        desc: '12 个典型站点，三步判读',
        title: '气温曲线和降水柱状图的判读',
        p: {
          qs: [
            {
              q: '判读气候类型一般分哪三步？',
              a: '一看气温曲线，判断南北半球；二看最冷月气温，判断温度带；三看降水柱状图，判断降水的季节分配。把三步合起来，就能确定气候类型。',
            },
            {
              q: '上海和罗马都在亚热带，气候类型为什么不同？',
              a: '降水的季节分配不同：上海夏季多雨、冬季少雨（雨热同期），是亚热带季风气候；罗马夏季少雨、冬季多雨（雨热不同期），是地中海气候。',
            },
          ],
        },
      },
      {
        name: '我国的三种气候',
        desc: '北京、上海、乌鲁木齐、拉萨对比',
        title: '我国的气候类型',
        p: {
          pick: ['北京', '上海', '乌鲁木齐', '拉萨'],
          qs: [
            {
              q: '北京和上海都是季风气候，最大的不同在哪里？',
              a: '冬季气温：北京最冷月平均气温在 0 ℃ 以下，是温带季风气候；上海在 0 ℃ 以上，是亚热带季风气候。秦岭—淮河一线大致就是这条 0 ℃ 等温线。',
            },
            {
              q: '乌鲁木齐的降水为什么这么少？',
              a: '深居内陆，距海遥远，又有山脉阻挡，海洋上的湿润气流很难到达。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var pick = CW.lines(p.pick),
        list = (
          pick.length
            ? CLI.filter(function (x) {
                return pick.some(function (n) {
                  return x.n.indexOf(n) >= 0 || n.indexOf(x.n) >= 0;
                });
              })
            : CLI.slice()
        ).concat(
          CW.arr(p.stations)
            .map(function (x) {
              x = x || {};
              var y = {};
              Object.keys(x).forEach(function (k) {
                y[k] = x[k];
              });
              ['t', 'p'].forEach(function (k) {
                if (typeof y[k] === 'string')
                  y[k] = y[k]
                    .trim()
                    .split(/[\s,，、]+/)
                    .map(Number);
              });
              return normSt(y);
            })
            .filter(Boolean),
        );
      if (!list.length) list = CLI.slice();
      return { list: list.slice(0, 16), qs: CW.arr(p.qs).slice(0, 8) };
    },
    mount: function (host, p, env) {
      var st = { i: 0, quiz: false, step: 3, ans: {}, opts: null, hov: -1 };
      var L = CW.lab(host, { left: 250, right: 440 }),
        pL = CW.panel(L.left, '站点', 'cw-fill cw-scroll'),
        pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var W = pM.clientWidth || 760,
        H = pM.clientHeight || 640,
        cv = CW.canvas(pM, W, H, env),
        top = el('div', 'cw-hs-top', '', L.right),
        pR = CW.panel(L.right, '读数'),
        pJ = CW.panel(L.right, '三步判读', 'cw-fill cw-scroll');
      CW.seg(
        top,
        [
          ['0', '学判读'],
          ['1', '猜一猜'],
        ],
        '0',
        function (v) {
          st.quiz = v === '1';
          st.ans = {};
          st.step = st.quiz ? 0 : 3;
          mk();
          draw();
        },
        'dark',
      );
      var reads = CW.read(pR, [
        { k: 'hi', l: '最热月', c: C.red },
        { k: 'lo', l: '最冷月', c: C.blue },
        { k: 'rg', l: '气温年较差' },
        { k: 'sum', l: '年降水量' },
      ]);
      function mk() {
        var cur = p.list[st.i],
          ks = [];
        p.list.concat(CLI).forEach(function (x) {
          if (x.k !== cur.k && ks.indexOf(x.k) < 0) ks.push(x.k);
        });
        ks.sort(function () {
          return Math.random() - 0.5;
        });
        st.opts = ks
          .slice(0, 3)
          .concat([cur.k])
          .sort(function () {
            return Math.random() - 0.5;
          });
      }
      cv.draw = function (g) {
        var s = p.list[st.i],
          m = { l: 74, r: 78, t: 88, b: 66 },
          pw = W - m.l - m.r,
          ph = H - m.t - m.b,
          i,
          tmin = Math.min.apply(null, s.t),
          tmax = Math.max.apply(null, s.t),
          pmax = Math.max.apply(null, s.p);
        var t0 = Math.min(-10, Math.floor(tmin / 10) * 10),
          t1 = Math.max(30, Math.ceil(tmax / 10) * 10),
          pm = pmax <= 300 ? 300 : pmax <= 600 ? 600 : Math.ceil(pmax / 300) * 300,
          bw = pw / 12;
        function Y(t) {
          return m.t + ph - ((t - t0) / (t1 - t0)) * ph;
        }
        function YP(v) {
          return m.t + ph - (v / pm) * ph;
        }
        for (i = t0; i <= t1; i += 10) {
          G.line(g, m.l, Y(i), m.l + pw, Y(i), i === 0 ? '#b9b8b2' : '#eeeeeb', i === 0 ? 1.6 : 1);
          G.text(g, String(i), m.l - 10, Y(i), { size: 16, c: C.red, align: 'right', base: 'middle' });
        }
        for (i = 0; i <= 3; i++)
          G.text(g, String(Math.round((pm * i) / 3)), m.l + pw + 10, YP((pm * i) / 3), {
            size: 16,
            c: C.blue,
            base: 'middle',
          });
        G.text(g, '气温（℃）', m.l - 56, m.t - 16, { size: 15, c: C.red, bold: 1 });
        G.text(g, '降水量（mm）', m.l + pw + 66, m.t - 16, { size: 15, c: C.blue, bold: 1, align: 'right' });
        for (i = 0; i < 12; i++) {
          var x = m.l + i * bw;
          g.fillStyle = i === st.hov ? '#1f63c7' : '#6aa7f3';
          G.rr(g, x + bw * 0.2, YP(s.p[i]), bw * 0.6, Math.max(0.5, m.t + ph - YP(s.p[i])), 5);
          g.fill();
          G.text(g, String(i + 1), x + bw / 2, m.t + ph + 24, {
            size: 16,
            c: i === st.hov ? '#171717' : '#7a7a77',
            bold: i === st.hov,
            align: 'center',
          });
        }
        G.text(g, '月', m.l + pw + 10, m.t + ph + 24, { size: 15, c: '#7a7a77' });
        g.strokeStyle = C.red;
        g.lineWidth = 3.5;
        g.lineJoin = 'round';
        g.beginPath();
        for (i = 0; i < 12; i++) {
          var px = m.l + i * bw + bw / 2,
            py = Y(s.t[i]);
          if (i) g.lineTo(px, py);
          else g.moveTo(px, py);
        }
        g.stroke();
        for (i = 0; i < 12; i++)
          G.dot(g, m.l + i * bw + bw / 2, Y(s.t[i]), i === st.hov ? 7 : 5, C.red, '#fff');
        g.strokeStyle = '#b9b8b2';
        g.lineWidth = 1.5;
        g.strokeRect(m.l, m.t, pw, ph);
        if (st.hov >= 0) {
          var hx = m.l + st.hov * bw + bw / 2,
            tx = hx + (st.hov > 8 ? -168 : 14),
            ty = Math.max(m.t + 8, Y(s.t[st.hov]) - 72);
          g.fillStyle = 'rgba(23,23,23,.9)';
          G.rr(g, tx, ty, 154, 62, 12);
          g.fill();
          G.text(g, st.hov + 1 + ' 月　' + CW.trim0(s.t[st.hov], 1) + ' ℃', tx + 14, ty + 25, {
            size: 16,
            c: '#fff',
            bold: 1,
          });
          G.text(g, '降水 ' + CW.trim0(s.p[st.hov], 1) + ' mm', tx + 14, ty + 48, { size: 15, c: '#cfe0f8' });
        }
        var open = !st.quiz || st.ans[st.i] !== undefined;
        G.text(g, open ? s.n : '站点 ' + (st.i + 1), 20, 36, { size: 26, bold: 1 });
        if (open) {
          g.font = '600 26px ' + CW.FONT;
          G.text(g, s.k, 34 + g.measureText(s.n).width, 36, { size: 19, c: '#2f7ff0', bold: 1 });
        }
        G.text(g, '数据是多年平均的近似值，用来练判读', W - 18, H - 10, {
          size: 14,
          c: '#b0b0ad',
          align: 'right',
        });
      };
      function draw() {
        var s = p.list[st.i],
          J = judge(s),
          done = st.ans[st.i] !== undefined,
          open = !st.quiz || done;
        pR.parentNode.style.display = st.quiz ? 'none' : '';
        pL.innerHTML =
          '<div class="cw-cli-list">' +
          p.list
            .map(function (x, i) {
              var a = st.ans[i];
              return (
                '<button type="button" data-i="' +
                i +
                '" class="' +
                (i === st.i ? 'on' : '') +
                (a === undefined ? '' : a ? ' ok' : ' bad') +
                '"><b>' +
                (st.quiz && a === undefined ? '站点 ' + (i + 1) : E(x.n)) +
                '</b>' +
                (st.quiz && a === undefined ? '' : '<span>' + E(x.k) + '</span>') +
                '</button>'
              );
            })
            .join('') +
          '</div>';
        reads.set({
          hi: J.hi + 1 + ' 月　' + CW.trim0(s.t[J.hi], 1) + ' ℃',
          lo: J.lo + 1 + ' 月　' + CW.trim0(s.t[J.lo], 1) + ' ℃',
          rg: CW.trim0(J.range, 1) + ' ℃',
          sum: Math.round(J.sum) + ' mm',
        });
        var steps = [
          ['看气温曲线，判断半球', J.hemi],
          ['看最冷月气温，判断温度带', J.belt],
          ['看降水柱状图，判断降水类型', J.rain],
        ];
        pJ.innerHTML =
          steps
            .map(function (x, i) {
              var on = i < st.step || (open && !st.quiz);
              return (
                '<button type="button" class="cw-cli-step' +
                (on ? ' on' : '') +
                '" data-s="' +
                i +
                '"><i>' +
                (i + 1) +
                '</i><div><b>' +
                x[0] +
                '</b>' +
                (on ? '<span>' + CW.rich(x[1]) + '</span>' : '<span class="h">点一下看结论</span>') +
                '</div></button>'
              );
            })
            .join('') +
          (st.quiz
            ? '<div class="cw-cli-q">这是哪种气候？</div><div class="cw-cli-opts">' +
              st.opts
                .map(function (k) {
                  var c = !done ? '' : k === s.k ? ' ok' : st.pickK === k ? ' bad' : ' dim';
                  return (
                    '<button type="button" class="cw-opt' +
                    c +
                    '" data-k="' +
                    E(k) +
                    '"><span>' +
                    E(k) +
                    '</span></button>'
                  );
                })
                .join('') +
              '</div>'
            : '') +
          (open
            ? '<div class="cw-tip ok" style="margin-top:10px"><b>' +
              E(s.k) +
              '</b>' +
              (s.f ? '<br>' + E(s.f) : '') +
              '</div>'
            : '');
        cv.paint();
      }
      CW.on(env, pL, 'click', function (e) {
        var b = e.target.closest('button');
        if (!b) return;
        st.i = +b.getAttribute('data-i');
        st.step = st.quiz ? 0 : 3;
        st.pickK = null;
        st.hov = -1;
        mk();
        draw();
      });
      CW.on(env, pJ, 'click', function (e) {
        var o = e.target.closest('[data-k]');
        if (o && st.ans[st.i] === undefined) {
          st.pickK = o.getAttribute('data-k');
          st.ans[st.i] = st.pickK === p.list[st.i].k ? 1 : 0;
          CW.beep(st.ans[st.i] ? 880 : 300, 0.18);
          draw();
          return;
        }
        var b = e.target.closest('[data-s]');
        if (b) {
          st.step = Math.max(st.step, +b.getAttribute('data-s') + 1);
          draw();
        }
      });
      CW.on(env, cv.el, 'pointermove', function (e) {
        var q = cv.pos(e),
          i = Math.floor((q.x - 74) / ((W - 152) / 12));
        i = q.y > 80 && i >= 0 && i < 12 ? i : -1;
        if (i !== st.hov) {
          st.hov = i;
          cv.paint();
        }
      });
      CW.on(env, cv.el, 'pointerleave', function () {
        if (st.hov >= 0) {
          st.hov = -1;
          cv.paint();
        }
      });
      mk();
      draw();
    },
  });

  CW.css = CW.css.concat([
    '.cw-geo-q{display:flex;gap:6px;flex-wrap:wrap;margin-top:8px}.cw-geo-lab{font-size:17px;color:#7a7a77;margin-right:-2px}',
    '.cw-cli-list{display:flex;flex-direction:column;gap:7px}.cw-stage .cw-cli-list button{text-align:left;background:#f6f6f5;border-radius:13px;padding:8px 13px;box-shadow:inset 4px 0 0 transparent}.cw-cli-list b{display:block;font-size:20px}.cw-cli-list span{font-size:14.5px;color:#7a7a77;display:block;line-height:1.35}',
    '.cw-stage .cw-cli-list button.on{background:#171717;color:#fff}.cw-cli-list button.on span{color:#c9c9c6}.cw-stage .cw-cli-list button.ok{box-shadow:inset 4px 0 0 #1d9a57}.cw-stage .cw-cli-list button.bad{box-shadow:inset 4px 0 0 #e5483b}',
    '.cw-stage .cw-cli-step{display:flex;gap:12px;align-items:flex-start;text-align:left;background:#f6f6f5;border-radius:14px;padding:10px 14px;width:100%;margin-bottom:8px}.cw-cli-step>i{flex:none;width:30px;height:30px;border-radius:50%;background:#c9c9c6;color:#fff;font-style:normal;font-weight:700;font-size:15px;display:grid;place-items:center;margin-top:1px}',
    '.cw-cli-step>div>b{display:block;font-size:19px}.cw-cli-step>div>span{display:block;font-size:18px;line-height:1.55;color:#333;margin-top:2px}.cw-cli-step>div>span.h{color:#2f7ff0;font-size:16px}.cw-cli-step.on>i{background:#171717}',
    '.cw-cli-q{font-size:19px;font-weight:700;margin:12px 0 8px}.cw-cli-opts{display:flex;flex-direction:column;gap:7px}.cw-stage .cw-cli-opts .cw-opt{min-height:50px;font-size:19px;padding:8px 16px;font-weight:600}',
  ]);
});
