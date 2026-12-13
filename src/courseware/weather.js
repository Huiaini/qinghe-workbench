import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 地理（二）：锋与天气
   冷锋、暖锋、准静止锋的过境过程：剖面图和俯视图连着动，时间轴拖到哪儿，城镇的气温、气压、风、天气就读到哪儿。
   都是示意图：水平、垂直方向不按比例，观测数据是为了看清变化趋势编的；俯视图只有气团、锋线和风，不是地图
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el;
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
  var BLUE = '#2f6fe0',
    RED = '#e5483b',
    PUR = '#7a5af5',
    XT = 0.62;
  function sm(x) {
    x = CW.clamp(x, 0, 1);
    return x * x * (3 - 2 * x);
  }
  function rng(seed) {
    var s = (seed | 0) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }

  /* 三种锋。几个约定：
     s 是「锋线在地面上的位置 − 城镇的位置」，单位是画面宽度：s < 0 锋还没到，s > 0 已经过去了
     side：冷气团在锋线的哪一侧（-1 左，1 右）；L：锋面的坡有多缓（越大越缓）；rain：雨区相对锋线的范围 [左, 右]
     obs(s, u) 给出城镇的读数：气温 ℃、气压 hPa、风向、风力（级）、天气、雨下得多大（0–1） */
  var KIND = {
    cold: {
      name: '冷锋',
      col: BLUE,
      side: -1,
      L: 0.11,
      Hk: 0.86,
      rain: [-0.17, 0.03],
      move: '冷气团主动向暖气团推进',
      xf: function (u) {
        return XT + (u - 0.5) * 0.9;
      },
      stages: [
        [0, '过境前', '城镇还在**暖气团**里：气温较高，气压较低，天气晴朗。'],
        [0.3, '锋面接近', '冷气团主动向暖气团推进，暖空气被迫**抬升**，云越来越多，气压继续下降。'],
        [
          0.46,
          '冷锋过境',
          '锋面扫过城镇：风向突变、风力加大，出现**阴天、刮风、降温、降水**（雨雪）。冷锋的雨区窄，主要在**锋后**。',
        ],
        [0.7, '过境后', '冷气团占了原来暖气团的位置：气温、湿度骤降，**气压升高**，雨渐渐停了。'],
        [0.86, '转晴', '受单一**冷气团**控制，天气转晴，气温低，气压高。'],
      ],
      obs: function (s) {
        var inr = s > -0.03 && s < 0.17;
        return {
          t: 19 - 12 * sm(s / 0.15),
          p: s < 0 ? 1008 - 5 * Math.exp(-(s / 0.16) * (s / 0.16)) : 1003 + 17 * (1 - Math.exp(-s / 0.13)),
          wd: s < -0.03 ? '西南风' : s < 0.26 ? '西北风' : '偏北风',
          wf: s < -0.2 ? 2 : s < -0.03 ? 3 : s < 0.1 ? 6 : s < 0.2 ? 5 : s < 0.3 ? 4 : 3,
          wx:
            s < -0.3
              ? '晴'
              : s < -0.03
                ? '多云，云越来越厚'
                : s < 0.08
                  ? '雷阵雨，大风，降温'
                  : s < 0.17
                    ? '阴，雨渐渐变小'
                    : s < 0.3
                      ? '多云转晴'
                      : '晴，气温低',
          rain: inr ? (s < 0.1 ? 1 : 0.55) : 0,
        };
      },
    },
    warm: {
      name: '暖锋',
      col: RED,
      side: 1,
      L: 0.42,
      Hk: 0.8,
      rain: [0, 0.32],
      move: '暖气团主动向冷气团推进',
      xf: function (u) {
        return XT + u * 1.1 - 0.6;
      },
      stages: [
        [0, '过境前', '城镇还在**冷气团**里：气温较低，气压较高，天气晴朗，天边出现薄薄的卷云。'],
        [
          0.14,
          '锋面接近',
          '暖气团主动向冷气团推进，沿着锋面**缓缓爬升**：云层越来越厚、越来越低，气压不断下降。',
        ],
        [0.26, '锋前降水', '暖锋的雨区在**锋前**，范围宽：下的多是**连续性降水**，时间比较长。'],
        [0.545, '暖锋过境', '锋面过去了：暖气团占了原来冷气团的位置，**气温上升，气压下降**，雨停了。'],
        [0.72, '转晴', '受单一**暖气团**控制，天气转晴，气温较高，气压较低。'],
      ],
      obs: function (s) {
        var inr = s > -0.32 && s < 0;
        return {
          t: 8 + 9 * sm((s + 0.03) / 0.13),
          p: s < 0 ? 1009 + 10 * (1 - Math.exp(s / 0.25)) : 1009 - 2 * (1 - Math.exp(-s / 0.2)),
          wd: s < 0 ? '东南风' : '西南风',
          wf: s < -0.4 ? 2 : 3,
          wx:
            s < -0.52
              ? '晴，天边有卷云'
              : s < -0.32
                ? '阴，云层变厚变低'
                : s < 0
                  ? '连续性降水'
                  : s < 0.14
                    ? '雨停，多云'
                    : '晴，气温较高',
          rain: inr ? 0.6 : 0,
        };
      },
    },
    still: {
      name: '准静止锋',
      col: PUR,
      side: -1,
      L: 0.5,
      Hk: 0.62,
      rain: [-0.42, -0.03],
      move: '冷暖气团势均力敌',
      xf: function (u) {
        return XT + 0.2 + 0.035 * Math.sin(u * 15.7);
      },
      stages: [
        [
          0,
          '第 1 天',
          '冷暖气团**势均力敌**，锋面来回摆动，几乎停在原地。暖空气沿着平缓的锋面爬升，冷气团一侧阴雨连绵。',
        ],
        [0.2, '第 2 天', '雨区很宽，雨下得不大，但是**一直不停**。锋线另一侧的暖气团里，却是晴朗的好天气。'],
        [0.4, '第 3 天', '锋面只是来回摆动了一点，城镇仍然在雨区里：气温、气压都没有多大变化。'],
        [0.6, '第 4 天', '例子：夏初长江中下游地区的**梅雨**（江淮准静止锋）。'],
        [
          0.8,
          '第 5 天',
          '例子：冬半年贵阳多阴雨冷湿的天气，而锋线另一侧的昆明晴朗温暖（**昆明准静止锋**）。',
        ],
      ],
      obs: function (s, u) {
        var w = Math.sin(u * 15.7);
        return {
          t: 9.6 + 0.9 * w,
          p: 1014 - 1.1 * w,
          wd: '东北风',
          wf: 2,
          wx: w > 0.3 ? '阴，间有小雨' : '小雨',
          rain: w > 0.3 ? 0.22 : 0.4,
        };
      },
    },
  };
  function rich(s) {
    return E(s).replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  }

  CW.def('front', {
    name: '锋与天气',
    sub: ['地理'],
    ico: '锋',
    desc: '冷锋、暖锋、准静止锋的过境过程：剖面和俯视两张图连着动，拖时间轴看城镇的气温、气压、风和天气',
    ai: '{"kind":"cold","town":"城镇","qs":[{"q":"问题","a":"参考答案"}]}（kind 写 cold（冷锋）、warm（暖锋）或者 still（准静止锋）；模拟是内置的，只要选一种，再写 2–3 个引导问题）',
    fields: [
      {
        k: 'kind',
        l: '一开始看哪一种锋',
        t: 'sel',
        opts: [
          ['cold', '冷锋'],
          ['warm', '暖锋'],
          ['still', '准静止锋'],
        ],
      },
      { k: 'town', l: '观测点叫什么', t: 'text', ph: '城镇' },
      QF,
    ],
    presets: [
      {
        name: '冷锋过境',
        desc: '冷锋扫过城镇：阴天、刮风、降温、降水，过后气温降、气压升',
        title: '冷锋与天气',
        p: {
          kind: 'cold',
          qs: [
            {
              q: '冷锋过境前、过境时、过境后，这座城镇的天气各是什么样？',
              a: '过境前：受暖气团控制，气温较高、气压较低，天气晴朗。过境时：阴天、刮风、降温、降雨（雪）。过境后：受冷气团控制，气温下降、气压升高，天气转晴。',
            },
            {
              q: '我国冬季的寒潮、北方夏季的暴雨，和哪一种锋有关？',
              a: '都和冷锋有关。寒潮是强冷空气迅速南下，它的前缘就是一条冷锋；北方夏季的暴雨，也多是冷锋带来的。',
            },
          ],
        },
      },
      {
        name: '暖锋过境',
        desc: '暖空气沿锋面缓缓爬升：锋前连续性降水，过后气温升、气压降',
        title: '暖锋与天气',
        p: {
          kind: 'warm',
          qs: [
            {
              q: '暖锋的雨区在锋前还是锋后？降水有什么特点？',
              a: '在锋前。暖空气沿着锋面缓缓爬升，形成的云层范围宽，多是连续性降水，持续的时间比较长。',
            },
            {
              q: '对比冷锋和暖锋：过境以后，气温和气压各怎么变？',
              a: '冷锋过境后气温下降、气压升高；暖锋过境后气温上升、气压下降。两种锋过境以后，天气都转晴。',
            },
          ],
        },
      },
      {
        name: '准静止锋',
        desc: '冷暖气团势均力敌，锋面来回摆动：阴雨连绵好几天',
        title: '准静止锋与天气',
        p: {
          kind: 'still',
          qs: [
            {
              q: '准静止锋为什么会带来连续多日的阴雨？',
              a: '冷暖气团势均力敌，锋面来回摆动、移动得很慢；暖空气沿着锋面不断爬升，同一个地方就连着下雨。',
            },
            {
              q: '举两个我国受准静止锋影响的例子。',
              a: '夏初长江中下游地区的梅雨（江淮准静止锋）；冬半年贵阳多阴雨冷湿天气，而锋线另一侧的昆明晴朗温暖（昆明准静止锋）。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      return {
        kind: KIND[p.kind] ? p.kind : 'cold',
        town: CW.str(p.town, 8).trim() || '城镇',
        qs: CW.arr(p.qs).slice(0, 8),
      };
    },
    mount: function (host, p, env) {
      var st = { kind: p.kind, u: 0, view: 'side', play: false, flow: true, cloud: true, T: 0, stage: -1 };
      var L = CW.lab(host, { left: 0, right: 430 }),
        pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var W = pM.clientWidth || 1040,
        HH = pM.clientHeight || 640,
        H = HH - 104,
        cv = CW.canvas(pM, W, H, env),
        K = KIND[st.kind];
      cv.el.style.borderRadius = '14px';
      var tl = el(
        'div',
        'cw-fr-tl',
        '<button type="button" class="cw-btn pri cw-fr-play"></button><div class="cw-fr-tr"><div class="cw-slider cw-fr-sl"><input type="range" min="0" max="1000" step="1" value="0" aria-label="时间"></div><div class="cw-fr-st"></div></div>',
        pM,
      );
      var bPlay = tl.querySelector('.cw-fr-play'),
        rg = tl.querySelector('input'),
        stBox = tl.querySelector('.cw-fr-st');
      /* 右边：哪种锋、看哪张图、城镇观测、这一步在发生什么 */
      var top = el('div', 'cw-fr-top', '', L.right);
      CW.seg(
        top,
        [
          ['cold', '冷锋'],
          ['warm', '暖锋'],
          ['still', '准静止锋'],
        ],
        st.kind,
        function (v) {
          st.kind = v;
          K = KIND[v];
          st.u = 0;
          st.stage = -1;
          st.play = false;
          chart();
          stages();
          sync();
        },
        'dark',
      );
      var pO = CW.panel(L.right, E(p.town) + '的观测 <small>示意数据</small>');
      var rd = el(
        'div',
        'cw-fr-rd',
        '<div data-k="t"><span>气温</span><b></b><i></i></div><div data-k="p"><span>气压</span><b></b><i></i></div><div data-k="w"><span>风</span><b></b></div><div data-k="x" class="wide"><span>天气</span><b></b></div>',
        pO,
      );
      var cvC = CW.canvas(pO, 386, 118, env);
      cvC.el.className += ' cw-fr-chart';
      var pS = CW.panel(L.right, '', 'cw-fill'),
        sT = el('div', 'cw-fr-now', '', pS);
      var opt = el('div', 'cw-fr-opt', '', L.right);
      CW.seg(
        opt,
        [
          ['side', '剖面'],
          ['top', '俯视'],
        ],
        'side',
        function (v) {
          st.view = v;
          cv.paint();
        },
      );
      CW.check(opt, '气流', true, function (v) {
        st.flow = v;
        cv.paint();
      });
      CW.check(opt, '云和雨', true, function (v) {
        st.cloud = v;
        cv.paint();
      });

      function xf() {
        return K.xf(st.u) * W;
      }
      function obs(u) {
        return K.obs(K.xf(u) - XT, u);
      }
      function stageAt(u) {
        var k = 0;
        K.stages.forEach(function (s, i) {
          if (u >= s[0] - 0.0005) k = i;
        });
        return k;
      }
      function stages() {
        stBox.innerHTML = K.stages
          .map(function (s, i) {
            return (
              '<button type="button" data-i="' +
              i +
              '" style="left:' +
              s[0] * 100 +
              '%">' +
              E(s[1]) +
              '</button>'
            );
          })
          .join('');
      }
      /* 气温、气压随时间变化的小图：两条线各按自己的高低画，只看趋势 */
      var series = null;
      function chart() {
        var a = [],
          i,
          o,
          t0 = 1e9,
          t1 = -1e9,
          p0 = 1e9,
          p1 = -1e9;
        for (i = 0; i <= 100; i++) {
          o = obs(i / 100);
          a.push(o);
          t0 = Math.min(t0, o.t);
          t1 = Math.max(t1, o.t);
          p0 = Math.min(p0, o.p);
          p1 = Math.max(p1, o.p);
        }
        if (t1 - t0 < 4) {
          var tm = (t0 + t1) / 2;
          t0 = tm - 2;
          t1 = tm + 2;
        }
        if (p1 - p0 < 6) {
          var pm = (p0 + p1) / 2;
          p0 = pm - 3;
          p1 = pm + 3;
        }
        series = { a: a, t0: t0, t1: t1, p0: p0, p1: p1 };
      }
      cvC.draw = function (g, w, h) {
        if (!series) return;
        var x0 = 8,
          x1 = w - 8,
          y0 = 26,
          y1 = h - 10,
          i;
        g.fillStyle = '#fafaf9';
        CW.G.rr(g, 0, 0, w, h, 12);
        g.fill();
        g.font = '600 14px ' + CW.FONT;
        g.textBaseline = 'middle';
        g.textAlign = 'left';
        g.fillStyle = RED;
        g.fillText('— 气温', 12, 14);
        g.fillStyle = BLUE;
        g.fillText('— 气压', 78, 14);
        g.textAlign = 'right';
        g.fillStyle = '#a3a3a0';
        g.fillText('时间 →', w - 12, 14);
        function line(key, lo, hi, col) {
          g.beginPath();
          for (i = 0; i <= 100; i++) {
            var x = x0 + ((x1 - x0) * i) / 100,
              y = y1 - ((y1 - y0) * (series.a[i][key] - lo)) / (hi - lo);
            if (i) g.lineTo(x, y);
            else g.moveTo(x, y);
          }
          g.strokeStyle = col;
          g.lineWidth = 2.6;
          g.lineJoin = 'round';
          g.stroke();
        }
        line('p', series.p0, series.p1, BLUE);
        line('t', series.t0, series.t1, RED);
        var cx = x0 + (x1 - x0) * st.u,
          o = obs(st.u);
        g.strokeStyle = '#171717';
        g.lineWidth = 1.5;
        g.setLineDash([4, 4]);
        g.beginPath();
        g.moveTo(cx, y0 - 4);
        g.lineTo(cx, y1 + 4);
        g.stroke();
        g.setLineDash([]);
        [
          ['t', series.t0, series.t1, RED],
          ['p', series.p0, series.p1, BLUE],
        ].forEach(function (q) {
          var y = y1 - ((y1 - y0) * (o[q[0]] - q[1])) / (q[2] - q[1]);
          g.beginPath();
          g.arc(cx, y, 5, 0, 6.2832);
          g.fillStyle = '#fff';
          g.fill();
          g.strokeStyle = q[3];
          g.lineWidth = 2.6;
          g.stroke();
        });
      };
      function arrow(o) {
        return o > 0.04 ? '<em class="up">↑</em>' : o < -0.04 ? '<em class="dn">↓</em>' : '';
      }
      function sync() {
        var o = obs(st.u),
          o2 = obs(Math.min(1, st.u + 0.02)),
          o1 = obs(Math.max(0, st.u - 0.02)),
          k = stageAt(st.u);
        rd.querySelector('[data-k=t] b').innerHTML = o.t.toFixed(1) + '<small> ℃</small>';
        rd.querySelector('[data-k=t] i').innerHTML = arrow(o2.t - o1.t);
        rd.querySelector('[data-k=p] b').innerHTML = Math.round(o.p) + '<small> hPa</small>';
        rd.querySelector('[data-k=p] i').innerHTML = arrow((o2.p - o1.p) / 4);
        rd.querySelector('[data-k=w] b').innerHTML = E(o.wd) + '<small> ' + o.wf + ' 级</small>';
        rd.querySelector('[data-k=x] b').textContent = o.wx;
        if (k !== st.stage) {
          st.stage = k;
          sT.innerHTML =
            '<div class="cw-fr-n"><i>' +
            (k + 1) +
            '</i><b>' +
            E(K.stages[k][1]) +
            '</b><span>' +
            E(K.name) +
            ' · ' +
            E(K.move) +
            '</span></div><p>' +
            rich(K.stages[k][2]) +
            '</p>';
          Array.prototype.forEach.call(stBox.children, function (b, i) {
            b.classList.toggle('on', i === k);
            b.classList.toggle('done', i < k);
          });
        }
        rg.value = Math.round(st.u * 1000);
        rg.style.setProperty('--k', st.u * 100 + '%');
        bPlay.innerHTML = st.play
          ? CW.ICO.pause + '<span>暂停</span>'
          : CW.ICO.play + '<span>' + (st.u >= 0.999 ? '再放一遍' : '播放') + '</span>';
        cvC.paint();
        cv.paint();
      }

      /* ---------- 画：剖面 ---------- */
      function surf(x, f, gy) {
        var d = (K.side < 0 ? f - x : x - f) / W;
        return d <= 0 ? 0 : (gy - 46) * K.Hk * (1 - Math.exp(-d / K.L));
      }
      function cloud(g, x, y, w, h, dark, seed) {
        var R = rng(seed),
          n = Math.max(4, Math.round(w / 46)),
          i,
          gr = g.createLinearGradient(0, y - h, 0, y);
        gr.addColorStop(0, '#ffffff');
        gr.addColorStop(1, dark > 0.6 ? '#7f8a9d' : dark > 0.3 ? '#aab3c2' : '#dfe5ee');
        g.fillStyle = gr;
        g.beginPath();
        for (i = 0; i < n; i++) {
          var cx = x + (w * (i + 0.5)) / n,
            r = h * (0.42 + 0.3 * R()) * (0.75 + 0.5 * Math.sin(((i + 0.5) / n) * Math.PI));
          g.moveTo(cx + r, y - r * 0.55);
          g.arc(cx, y - r * 0.55, r, 0, 6.2832);
        }
        g.rect(x + h * 0.2, y - h * 0.42, w - h * 0.4, h * 0.42);
        g.fill();
      }
      function rain(g, xa, xb, top, gy, amt, lean) {
        if (xb <= xa || amt <= 0) return;
        var n = Math.round(((xb - xa) / 13) * (0.5 + amt)),
          R = rng(77),
          i;
        g.save();
        g.beginPath();
        g.rect(xa - 30, 0, xb - xa + 60, gy);
        g.clip();
        g.strokeStyle = 'rgba(47,111,224,' + (0.34 + 0.3 * amt) + ')';
        g.lineWidth = 1.6 + amt;
        g.lineCap = 'round';
        g.beginPath();
        for (i = 0; i < n; i++) {
          var x = xa + (xb - xa) * R(),
            t0 = typeof top === 'function' ? top(x) : top,
            len = 13 + 12 * amt,
            span = Math.max(20, gy - t0),
            y = t0 + ((R() * span + st.T * (210 + 150 * amt)) % span);
          g.moveTo(x + lean * (y - t0) * 0.16, y);
          g.lineTo(x + lean * (y - t0 + len) * 0.16, Math.min(gy, y + len));
        }
        g.stroke();
        g.restore();
      }
      function flow(g, pts, col, wide) {
        var i;
        g.save();
        g.strokeStyle = col;
        g.fillStyle = col;
        g.lineWidth = wide || 5;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.setLineDash([16, 12]);
        g.lineDashOffset = -st.T * 46;
        g.globalAlpha = 0.9;
        g.beginPath();
        g.moveTo(pts[0][0], pts[0][1]);
        for (i = 1; i < pts.length - 1; i++) {
          var mx = (pts[i][0] + pts[i + 1][0]) / 2,
            my = (pts[i][1] + pts[i + 1][1]) / 2;
          g.quadraticCurveTo(pts[i][0], pts[i][1], mx, my);
        }
        g.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
        g.stroke();
        g.setLineDash([]);
        var a = pts[pts.length - 2],
          b = pts[pts.length - 1],
          an = Math.atan2(b[1] - a[1], b[0] - a[0]),
          s = (wide || 5) * 2.6;
        g.beginPath();
        g.moveTo(b[0] + Math.cos(an) * s, b[1] + Math.sin(an) * s);
        g.lineTo(b[0] + Math.cos(an + 2.5) * s, b[1] + Math.sin(an + 2.5) * s);
        g.lineTo(b[0] + Math.cos(an - 2.5) * s, b[1] + Math.sin(an - 2.5) * s);
        g.closePath();
        g.fill();
        g.restore();
      }
      function pill(g, text, x, y, col, bg) {
        g.font = '700 17px ' + CW.FONT;
        var w = g.measureText(text).width + 22;
        x = CW.clamp(x, w / 2 + 6, W - w / 2 - 6);
        g.fillStyle = bg || '#fff';
        CW.G.rr(g, x - w / 2, y - 15, w, 30, 15);
        g.fill();
        g.fillStyle = col;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillText(text, x, y + 1);
      }
      function mass(g, text, x, y, col) {
        if (x < 70 || x > W - 70) return;
        g.font = '800 30px ' + CW.FONT;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = col;
        g.globalAlpha = 0.78;
        g.fillText(text, x, y);
        g.globalAlpha = 1;
      }
      function town(g, x, gy) {
        g.fillStyle = '#3f4a5c';
        [
          [-34, 22, 20],
          [-12, 30, 24],
          [14, 20, 18],
          [34, 26, 16],
        ].forEach(function (b) {
          g.fillRect(x + b[0] - b[2] / 2, gy - b[1], b[2], b[1]);
          g.beginPath();
          g.moveTo(x + b[0] - b[2] / 2 - 3, gy - b[1]);
          g.lineTo(x + b[0], gy - b[1] - 11);
          g.lineTo(x + b[0] + b[2] / 2 + 3, gy - b[1]);
          g.closePath();
          g.fill();
        });
        g.fillStyle = '#ffd97a';
        [
          [-36, 14],
          [-14, 20],
          [-8, 12],
          [12, 12],
          [32, 16],
        ].forEach(function (q) {
          g.fillRect(x + q[0], gy - q[1], 5, 5);
        });
        pill(g, p.town, x, gy + 26, '#171717');
      }
      function drawSide(g) {
        var gy = H - 58,
          f = xf(),
          x,
          i,
          cs = K.side,
          sky = g.createLinearGradient(0, 0, 0, gy);
        sky.addColorStop(0, '#d9e9ff');
        sky.addColorStop(1, '#f5f9ff');
        g.fillStyle = sky;
        g.fillRect(0, 0, W, gy);
        /* 暖气团：整片天先铺一层暖色；冷气团：锋面底下那一块盖成冷色 */
        var wm = g.createLinearGradient(0, 0, 0, gy);
        wm.addColorStop(0, 'rgba(255,196,150,.16)');
        wm.addColorStop(1, 'rgba(255,150,110,.36)');
        g.fillStyle = wm;
        g.fillRect(0, 0, W, gy);
        var a = cs < 0 ? -20 : f,
          b = cs < 0 ? f : W + 20,
          cd = g.createLinearGradient(0, 0, 0, gy);
        cd.addColorStop(0, '#e3eeff');
        cd.addColorStop(1, '#c6dcff');
        g.beginPath();
        g.moveTo(a, gy);
        for (x = a; x <= b; x += 8) g.lineTo(x, gy - surf(x, f, gy));
        g.lineTo(b, gy - surf(b, f, gy));
        g.lineTo(b, gy);
        g.closePath();
        g.fillStyle = cd;
        g.fill();
        /* 锋面 */
        g.beginPath();
        for (x = a, i = 0; x <= b; x += 8, i++) {
          var y = gy - surf(x, f, gy);
          if (i) g.lineTo(x, y);
          else g.moveTo(x, y);
        }
        g.lineTo(b, gy - surf(b, f, gy));
        g.lineWidth = 6;
        g.lineJoin = 'round';
        g.strokeStyle = st.kind === 'still' ? RED : K.col;
        g.stroke();
        if (st.kind === 'still') {
          g.setLineDash([22, 22]);
          g.strokeStyle = BLUE;
          g.stroke();
          g.setLineDash([]);
        }
        mass(
          g,
          '冷气团',
          cs < 0 ? Math.min(f - W * 0.26, W * 0.44) : Math.max(f + W * 0.42, W * 0.6),
          gy - 82,
          '#1f55b8',
        );
        mass(
          g,
          '暖气团',
          cs < 0 ? Math.max(f + W * 0.24, W * 0.34) : Math.min(f - W * 0.2, W * 0.46),
          gy - 104,
          '#c4442f',
        );
        if (st.cloud) {
          if (st.kind === 'cold') {
            /* 积雨云：贴着陡峭的锋面往上长，越靠近锋线越高，顶上铺开成云砧 */
            var base = function (xx) {
                return Math.min(gy * 0.6, gy - surf(xx, f, gy) - 6);
              },
              by = base(f - W * 0.085);
            cloud(g, f - W * 0.27, gy * 0.13, W * 0.34, gy * 0.07, 0.1, 17);
            cloud(g, f - W * 0.15, by - gy * 0.3, W * 0.15, gy * 0.16, 0.2, 13);
            cloud(g, f - W * 0.17, by - gy * 0.15, W * 0.19, gy * 0.18, 0.5, 9);
            for (i = 0; i < 4; i++) {
              var kx = f - W * (0.25 - 0.062 * i);
              cloud(g, kx, base(kx + W * 0.045), W * 0.105, gy * (0.12 + 0.025 * i), 0.9, 5 + i);
            }
            cloud(g, f + W * 0.2, gy * 0.24, W * 0.1, gy * 0.05, 0, 21);
            cloud(g, f + W * 0.42, gy * 0.33, W * 0.09, gy * 0.045, 0, 23);
            rain(g, f + K.rain[0] * W, f + K.rain[1] * W, base, gy, 1, -1);
          } else if (st.kind === 'warm') {
            var low = function (xx) {
              return Math.min(gy - 78, gy - surf(xx, f, gy) - 8);
            };
            for (i = 0; i < 4; i++) {
              var cx = f + W * (0.01 + 0.08 * i);
              cloud(g, cx, low(cx + W * 0.04), W * 0.1, gy * (0.2 - 0.02 * i), 0.8 - 0.12 * i, 31 + i);
            }
            for (i = 0; i < 3; i++) {
              var ax = f + W * (0.34 + 0.085 * i);
              cloud(g, ax, gy - surf(ax + W * 0.04, f, gy) - 14, W * 0.1, gy * 0.07, 0.25, 41 + i);
            }
            g.strokeStyle = 'rgba(255,255,255,.95)';
            g.lineWidth = 3.5;
            g.lineCap = 'round';
            for (i = 0; i < 5; i++) {
              var qx = f + W * (0.62 + 0.07 * i),
                qy = gy * (0.13 + 0.03 * (i % 2));
              g.beginPath();
              g.moveTo(qx, qy);
              g.quadraticCurveTo(qx + W * 0.03, qy - 12, qx + W * 0.06, qy - 4);
              g.stroke();
            }
            rain(g, f + K.rain[0] * W, f + K.rain[1] * W, low, gy, 0.6, 0.4);
          } else {
            var lo2 = function (xx) {
              return Math.min(gy - 78, gy - surf(xx, f, gy) - 8);
            };
            for (i = 0; i < 6; i++) {
              var bx = f - W * (0.5 - 0.08 * i);
              cloud(g, bx, lo2(bx + W * 0.04), W * 0.1, gy * 0.11, 0.55, 51 + i);
            }
            cloud(g, f + W * 0.16, gy * 0.26, W * 0.08, gy * 0.04, 0, 61);
            rain(g, f + K.rain[0] * W, f + K.rain[1] * W, lo2, gy, obs(st.u).rain, -0.3);
          }
        }
        if (st.flow) {
          var hs = (gy - 46) * K.Hk;
          if (st.kind === 'cold') {
            flow(
              g,
              [
                [f - W * 0.34, gy - 24],
                [f - W * 0.2, gy - 24],
                [f - W * 0.06, gy - 24],
              ],
              BLUE,
              6,
            );
            flow(
              g,
              [
                [f + W * 0.2, gy - 34],
                [f + W * 0.07, gy - 40],
                [f + W * 0.015, gy - hs * 0.42],
                [f - W * 0.03, gy - hs * 0.9],
              ],
              RED,
              6,
            );
          } else if (st.kind === 'warm') {
            flow(
              g,
              [
                [f - W * 0.3, gy - 30],
                [f - W * 0.1, gy - 34],
                [f + W * 0.12, gy - surf(f + W * 0.12, f, gy) - 24],
                [f + W * 0.36, gy - surf(f + W * 0.36, f, gy) - 26],
              ],
              RED,
              6,
            );
            flow(
              g,
              [
                [f + W * 0.12, gy - 20],
                [f + W * 0.24, gy - 20],
                [f + W * 0.36, gy - 20],
              ],
              BLUE,
              5,
            );
          } else {
            flow(
              g,
              [
                [f + W * 0.22, gy - 30],
                [f + W * 0.06, gy - 34],
                [f - W * 0.14, gy - surf(f - W * 0.14, f, gy) - 22],
                [f - W * 0.36, gy - surf(f - W * 0.36, f, gy) - 24],
              ],
              RED,
              5,
            );
            flow(
              g,
              [
                [f - W * 0.3, gy - 20],
                [f - W * 0.2, gy - 20],
                [f - W * 0.1, gy - 20],
              ],
              BLUE,
              4,
            );
          }
        }
        /* 地面、城镇、锋在地面上的位置 */
        var gd = g.createLinearGradient(0, gy, 0, H);
        gd.addColorStop(0, '#b9d59a');
        gd.addColorStop(1, '#a3c383');
        g.fillStyle = gd;
        g.fillRect(0, gy, W, H - gy);
        g.fillStyle = '#8fb26f';
        g.fillRect(0, gy, W, 4);
        g.fillStyle = '#5f8a4b';
        [0.06, 0.13, 0.27, 0.4, 0.49, 0.78, 0.86, 0.95].forEach(function (q, k) {
          var tx = q * W,
            th = 12 + (k % 3) * 4;
          g.beginPath();
          g.moveTo(tx - 7, gy);
          g.lineTo(tx, gy - th);
          g.lineTo(tx + 7, gy);
          g.closePath();
          g.fill();
        });
        town(g, XT * W, gy);
        if (f > -40 && f < W + 40) {
          g.fillStyle = st.kind === 'still' ? PUR : K.col;
          g.beginPath();
          g.arc(f, gy, 7, 0, 6.2832);
          g.fill();
          var near = Math.abs(f - XT * W) < 96;
          pill(
            g,
            K.name + (st.kind === 'still' ? ' ↔' : ' →'),
            near ? XT * W + (f < XT * W ? -96 : 96) : f,
            gy + 26,
            '#fff',
            st.kind === 'still' ? PUR : K.col,
          );
        }
        g.font = '500 15px ' + CW.FONT;
        g.textAlign = 'right';
        g.textBaseline = 'middle';
        g.fillStyle = '#7d8a9c';
        g.fillText('剖面示意图 · 水平和垂直方向不按比例', W - 14, 18);
      }
      /* ---------- 画：俯视 ---------- */
      function drawTop(g) {
        var f = xf(),
          y,
          i,
          j,
          cs = K.side;
        function fx(yy) {
          return (
            f +
            (st.kind === 'still' ? 0.012 : 0.045) *
              W *
              Math.cos((yy / H - 0.5) * Math.PI) *
              (st.kind === 'still' ? Math.sin(st.u * 15.7) : 1)
          );
        }
        function side(left, col) {
          g.beginPath();
          g.moveTo(left ? 0 : W, 0);
          for (y = 0; y <= H; y += 10) g.lineTo(fx(y), y);
          g.lineTo(fx(H), H);
          g.lineTo(left ? 0 : W, H);
          g.closePath();
          g.fillStyle = col;
          g.fill();
        }
        g.fillStyle = '#f4f6f9';
        g.fillRect(0, 0, W, H);
        side(cs < 0, '#d9e7ff');
        side(cs > 0, '#ffe6d6');
        g.strokeStyle = 'rgba(0,0,0,.05)';
        g.lineWidth = 1;
        g.beginPath();
        for (i = 60; i < W; i += 60) {
          g.moveTo(i, 0);
          g.lineTo(i, H);
        }
        for (j = 60; j < H; j += 60) {
          g.moveTo(0, j);
          g.lineTo(W, j);
        }
        g.stroke();
        if (st.cloud) {
          var ra = K.rain[0] * W,
            rb = K.rain[1] * W,
            R = rng(91);
          g.beginPath();
          for (y = 0; y <= H; y += 10) g.lineTo(fx(y) + ra, y);
          for (y = H; y >= 0; y -= 10) g.lineTo(fx(y) + rb, y);
          g.closePath();
          g.fillStyle = 'rgba(47,111,224,.2)';
          g.fill();
          g.save();
          g.clip();
          g.fillStyle = 'rgba(47,111,224,.5)';
          for (i = 0; i < 150; i++) {
            var px = f + ra - 40 + (rb - ra + 80) * R(),
              py = (R() * H + st.T * 90) % H;
            g.fillRect(px, py, 2.2, 8);
          }
          g.restore();
          var lx = fx(H * 0.16) + (ra + rb) / 2;
          if (lx > 50 && lx < W - 50) pill(g, '雨区', lx, H * 0.16, BLUE);
        }
        if (st.flow) {
          /* 风：冷锋前西南风、锋后西北风；暖锋前东南风、锋后西南风；准静止锋两侧的风差不多顺着锋线、方向相反 */
          var wl =
              st.kind === 'cold'
                ? [0.6, 0.55, BLUE]
                : st.kind === 'warm'
                  ? [0.7, -0.6, RED]
                  : [-0.35, 0.85, BLUE],
            wr =
              st.kind === 'cold'
                ? [0.7, -0.6, RED]
                : st.kind === 'warm'
                  ? [-0.6, -0.6, BLUE]
                  : [0.4, -0.85, RED];
          for (i = 0; i < 9; i++)
            for (j = 0; j < 5; j++) {
              var ax = ((i + 0.5) / 9) * W,
                ay = ((j + 0.5) / 5) * H,
                left = ax < fx(ay),
                q = left ? wl : wr,
                ph = (st.T * 0.5 + i * 0.13 + j * 0.21) % 1,
                len = 34;
              if (Math.abs(ax - fx(ay)) < 26 || (Math.abs(ax - XT * W) < 70 && Math.abs(ay - H * 0.55) < 44))
                continue;
              var sx = ax + q[0] * len * (ph - 0.5),
                sy = ay + q[1] * len * (ph - 0.5),
                an = Math.atan2(q[1], q[0]);
              g.save();
              g.globalAlpha = 0.25 + 0.55 * Math.sin(ph * Math.PI);
              g.strokeStyle = q[2];
              g.fillStyle = q[2];
              g.lineWidth = 3;
              g.lineCap = 'round';
              g.beginPath();
              g.moveTo(sx - Math.cos(an) * 13, sy - Math.sin(an) * 13);
              g.lineTo(sx + Math.cos(an) * 9, sy + Math.sin(an) * 9);
              g.stroke();
              g.beginPath();
              g.moveTo(sx + Math.cos(an) * 17, sy + Math.sin(an) * 17);
              g.lineTo(sx + Math.cos(an + 2.5) * 9, sy + Math.sin(an + 2.5) * 9);
              g.lineTo(sx + Math.cos(an - 2.5) * 9, sy + Math.sin(an - 2.5) * 9);
              g.closePath();
              g.fill();
              g.restore();
            }
        }
        /* 锋线和它的符号：冷锋是蓝线加三角，暖锋是红线加半圆，都画在前进方向那一侧；准静止锋两种交替、分在两侧 */
        g.lineWidth = 5;
        g.lineJoin = 'round';
        g.beginPath();
        for (y = -10; y <= H + 10; y += 10) {
          if (y > -10) g.lineTo(fx(y), y);
          else g.moveTo(fx(y), y);
        }
        g.strokeStyle = st.kind === 'still' ? PUR : K.col;
        g.stroke();
        for (y = 34, i = 0; y < H - 10; y += 62, i++) {
          var x0 = fx(y),
            tri = st.kind === 'cold' || (st.kind === 'still' && i % 2 === 0),
            dir = st.kind === 'still' ? (tri ? 1 : -1) : 1;
          g.fillStyle = tri ? BLUE : RED;
          g.beginPath();
          if (tri) {
            g.moveTo(x0, y - 13);
            g.lineTo(x0 + dir * 21, y);
            g.lineTo(x0, y + 13);
            g.closePath();
          } else g.arc(x0, y, 13, dir > 0 ? -Math.PI / 2 : Math.PI / 2, dir > 0 ? Math.PI / 2 : -Math.PI / 2);
          g.fill();
        }
        mass(
          g,
          '冷气团',
          cs < 0 ? Math.min(f - W * 0.22, W * 0.46) : Math.max(f + W * 0.26, W * 0.6),
          H * 0.86,
          '#1f55b8',
        );
        mass(
          g,
          '暖气团',
          cs < 0 ? Math.max(f + W * 0.2, W * 0.3) : Math.min(f - W * 0.2, W * 0.5),
          H * 0.86,
          '#c4442f',
        );
        /* 城镇，和「沿这条线切开」的剖面线 */
        var ty = H * 0.55,
          tx = XT * W;
        g.setLineDash([10, 8]);
        g.strokeStyle = 'rgba(23,23,23,.45)';
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(18, ty);
        g.lineTo(W - 18, ty);
        g.stroke();
        g.setLineDash([]);
        g.font = '500 15px ' + CW.FONT;
        g.textAlign = 'left';
        g.textBaseline = 'middle';
        g.fillStyle = '#5c6470';
        g.fillText('沿这条线切开，就是「剖面」那张图', 22, ty - 16);
        g.beginPath();
        g.arc(tx, ty, 11, 0, 6.2832);
        g.fillStyle = '#fff';
        g.fill();
        g.lineWidth = 4;
        g.strokeStyle = '#171717';
        g.stroke();
        g.beginPath();
        g.arc(tx, ty, 4, 0, 6.2832);
        g.fillStyle = '#171717';
        g.fill();
        pill(g, p.town, tx, ty + 32, '#171717');
        if (f > 40 && f < W - 40)
          pill(
            g,
            K.name + (st.kind === 'still' ? ' ↔ 来回摆动' : ' → 移动方向'),
            fx(H * 0.3) + (st.kind === 'still' ? 0 : 96),
            H * 0.3,
            '#fff',
            st.kind === 'still' ? PUR : K.col,
          );
        g.font = '700 17px ' + CW.FONT;
        g.textAlign = 'center';
        g.fillStyle = '#5c6470';
        g.fillText('北', W - 34, 22);
        g.beginPath();
        g.moveTo(W - 34, 34);
        g.lineTo(W - 41, 54);
        g.lineTo(W - 34, 49);
        g.lineTo(W - 27, 54);
        g.closePath();
        g.fill();
        g.font = '500 15px ' + CW.FONT;
        g.textAlign = 'left';
        g.fillStyle = '#7d8a9c';
        g.fillText('俯视示意图 · 以北半球中纬度为例，不是地图', 16, 18);
      }
      cv.draw = function (g) {
        g.save();
        CW.G.rr(g, 0, 0, W, H, 14);
        g.clip();
        if (st.view === 'side') drawSide(g);
        else drawTop(g);
        g.restore();
      };

      CW.on(env, rg, 'input', function () {
        st.play = false;
        st.u = +rg.value / 1000;
        sync();
      });
      CW.on(env, tl, 'click', function (e) {
        if (e.target.closest('.cw-fr-play')) {
          if (st.u >= 0.999) st.u = 0;
          st.play = !st.play;
          sync();
          return;
        }
        var b = e.target.closest('.cw-fr-st button');
        if (b) {
          st.play = false;
          st.u = Math.min(1, K.stages[+b.getAttribute('data-i')][0] + 0.02);
          sync();
        }
      });
      chart();
      stages();
      sync();
      if (env.thumb) {
        st.u = st.kind === 'still' ? 0.3 : st.kind === 'warm' ? 0.4 : 0.5;
        sync();
        return;
      }
      CW.loop(
        env,
        function (dt) {
          st.T += dt;
          if (st.play) {
            st.u += dt / (st.kind === 'still' ? 26 : 20);
            if (st.u >= 1) {
              st.u = 1;
              st.play = false;
            }
            sync();
          } else cv.paint();
        },
        true,
      );
    },
  });

  CW.css = CW.css.concat([
    '.cw-fr-tl{display:flex;gap:16px;align-items:flex-start;padding:14px 4px 0;height:104px}.cw-fr-tl .cw-fr-play{flex:none;min-width:132px;justify-content:center;margin-top:2px}.cw-fr-tr{flex:1;min-width:0;position:relative;padding:8px 6px 0}',
    '.cw-fr-sl{padding:0;margin:0}.cw-fr-sl input{width:100%;display:block}',
    '.cw-fr-st{position:relative;height:44px;margin-top:14px}.cw-stage .cw-fr-st button{position:absolute;top:0;transform:translateX(-10px);padding:5px 13px;border-radius:999px;background:#f1f1ef;font-size:16.5px;font-weight:600;color:#7a7a77;white-space:nowrap}',
    '.cw-fr-st button::before{content:"";position:absolute;left:9px;top:-9px;width:2px;height:8px;border-radius:1px;background:#c9c9c6}',
    '.cw-stage .cw-fr-st button.done{color:#171717}.cw-fr-st button.done::before,.cw-fr-st button.on::before{background:#171717}.cw-stage .cw-fr-st button.on{background:#171717;color:#fff}',
    '.cw-fr-top{display:flex}.cw-fr-top .cw-seg{flex:1}.cw-fr-top .cw-seg button{flex:1}',
    '.cw-ptitle small{font-weight:500;color:#a3a3a0;font-size:14px;margin-left:8px}',
    '.cw-fr-rd{display:grid;grid-template-columns:1fr 1fr 1fr;gap:8px}.cw-fr-rd>div{position:relative;background:#f6f6f5;border-radius:14px;padding:9px 12px 10px}.cw-fr-rd>div.wide{grid-column:1/-1;display:flex;align-items:baseline;gap:12px}',
    '.cw-fr-rd span{display:block;font-size:14.5px;color:#7a7a77}.cw-fr-rd b{display:block;font-size:25px;font-weight:800;line-height:1.25;font-variant-numeric:tabular-nums;white-space:nowrap}.cw-fr-rd b small{font-size:14px;font-weight:600;color:#7a7a77}.cw-fr-rd .wide b{font-size:21px;white-space:normal}',
    '.cw-fr-rd i{position:absolute;right:9px;top:7px;font-style:normal}.cw-fr-rd em{font-style:normal;font-weight:800;font-size:18px}.cw-fr-rd em.up{color:#e5483b}.cw-fr-rd em.dn{color:#2f6fe0}',
    '.cw-fr-chart{display:block;margin-top:10px}',
    '.cw-fr-n{display:flex;align-items:center;gap:10px;flex-wrap:wrap}.cw-fr-n i{flex:none;width:30px;height:30px;border-radius:50%;background:#171717;color:#fff;font-style:normal;font-weight:700;font-size:16px;display:grid;place-items:center}.cw-fr-n b{font-size:24px}.cw-fr-n span{font-size:15px;color:#7a7a77;flex-basis:100%;margin-top:-2px}',
    '.cw-fr-now p{margin:8px 0 0;font-size:19.5px;line-height:1.65;color:#333}.cw-fr-now p b{color:#171717;background:linear-gradient(transparent 62%,#ffe9a8 62%)}',
    '.cw-fr-opt{display:flex;align-items:center;gap:14px;flex-wrap:wrap}',
  ]);
});
