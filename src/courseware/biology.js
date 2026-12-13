import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 生物：结构标注、过程动画（有丝分裂、流程图、分阶段图片）、遗传模拟
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el,
    G = CW.G,
    C = CW.COL,
    each = function (l, f) {
      Array.prototype.forEach.call(l, f);
    };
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
  function rng(seed) {
    var s = (seed | 0) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }
  function ell(g, x, y, rx, ry, rot, fill, stroke, lw) {
    g.save();
    g.translate(x, y);
    g.rotate(rot || 0);
    g.beginPath();
    g.ellipse(0, 0, rx, ry, 0, 0, 6.2832);
    if (fill) {
      g.fillStyle = fill;
      g.fill();
    }
    if (stroke) {
      g.strokeStyle = stroke;
      g.lineWidth = lw || 2;
      g.stroke();
    }
    g.restore();
  }
  function blob(g, x, y, rx, ry, seed, wob) {
    var R = rng(seed),
      p1 = R() * 6.28,
      p2 = R() * 6.28;
    g.beginPath();
    for (var i = 0; i <= 72; i++) {
      var a = (i / 72) * 6.2832,
        k = 1 + (wob || 0.05) * Math.sin(3 * a + p1) + (wob || 0.05) * 0.6 * Math.sin(5 * a + p2);
      if (i) g.lineTo(x + rx * k * Math.cos(a), y + ry * k * Math.sin(a));
      else g.moveTo(x + rx * k * Math.cos(a), y + ry * k * Math.sin(a));
    }
    g.closePath();
  }
  function chloro(g, x, y, rot) {
    ell(g, x, y, 46, 25, rot, '#5fae55', '#3d8a3c', 2.5);
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.strokeStyle = 'rgba(255,255,255,.55)';
    g.lineWidth = 2;
    for (var i = -2; i <= 2; i++) {
      g.beginPath();
      g.moveTo(i * 15, -12 + Math.abs(i) * 3);
      g.lineTo(i * 15, 12 - Math.abs(i) * 3);
      g.stroke();
    }
    g.restore();
  }
  function mito(g, x, y, rot) {
    ell(g, x, y, 32, 15, rot, '#f2b66d', '#d07f2c', 2.5);
    g.save();
    g.translate(x, y);
    g.rotate(rot);
    g.strokeStyle = '#d07f2c';
    g.lineWidth = 1.8;
    g.beginPath();
    for (var i = -22; i <= 22; i += 2) {
      var yy = 7 * Math.sin(i * 0.42);
      if (i === -22) g.moveTo(i, yy);
      else g.lineTo(i, yy);
    }
    g.stroke();
    g.restore();
  }
  function nucleus(g, x, y, r) {
    g.beginPath();
    g.arc(x, y, r, 0, 6.2832);
    g.fillStyle = '#d5c4f0';
    g.fill();
    g.strokeStyle = '#8a63d2';
    g.lineWidth = 3;
    g.setLineDash([14, 5]);
    g.stroke();
    g.setLineDash([]);
    g.beginPath();
    g.arc(x + r * 0.2, y - r * 0.1, r * 0.3, 0, 6.2832);
    g.fillStyle = '#8a63d2';
    g.fill();
  }
  /* 内置的两张细胞模式图，画在 960 × 720 的格子里 */
  var CELL = {
    plant: {
      name: '植物细胞',
      draw: function (g) {
        g.fillStyle = '#86b963';
        G.rr(g, 140, 70, 680, 580, 48);
        g.fill();
        g.fillStyle = '#edf6dc';
        G.rr(g, 158, 88, 644, 544, 34);
        g.fill();
        g.strokeStyle = '#d98a3a';
        g.lineWidth = 3.5;
        g.stroke();
        blob(g, 525, 385, 190, 168, 7, 0.04);
        g.fillStyle = '#cfe6f7';
        g.fill();
        g.strokeStyle = '#8dbbe0';
        g.lineWidth = 3;
        g.stroke();
        nucleus(g, 292, 232, 60);
        [
          [700, 176, 0.3],
          [246, 470, -0.5],
          [338, 572, 0.2],
          [742, 528, -0.3],
          [486, 150, 0],
          [754, 344, 1.3],
        ].forEach(function (c) {
          chloro(g, c[0], c[1], c[2]);
        });
        [
          [606, 590, 0.1],
          [226, 350, 1.2],
          [628, 120, -0.2],
        ].forEach(function (c) {
          mito(g, c[0], c[1], c[2]);
        });
      },
      pins: [
        [149, 430, '细胞壁', '在细胞最外层，保护和支持细胞。'],
        [802, 300, '细胞膜', '紧贴细胞壁内侧，控制物质进出细胞。'],
        [440, 606, '细胞质', '细胞膜以内、细胞核以外的部分，能缓缓流动，加快物质交换。'],
        [292, 232, '细胞核', '里面有遗传物质，是细胞的控制中心。'],
        [525, 385, '液泡', '里面的细胞液溶解着多种物质，比如糖分、色素。'],
        [700, 176, '叶绿体', '光合作用的场所，把光能转变成化学能，储存在有机物里。'],
        [606, 590, '线粒体', '呼吸作用的主要场所，分解有机物，为生命活动提供能量。'],
      ],
    },
    animal: {
      name: '动物细胞',
      draw: function (g) {
        blob(g, 480, 360, 300, 250, 11, 0.035);
        g.fillStyle = '#fbe9dc';
        g.fill();
        g.strokeStyle = '#d98a3a';
        g.lineWidth = 4;
        g.stroke();
        nucleus(g, 452, 344, 72);
        [
          [640, 250, 0.4],
          [300, 470, -0.3],
          [622, 482, 0.1],
          [322, 224, 1.1],
        ].forEach(function (c) {
          mito(g, c[0], c[1], c[2]);
        });
      },
      pins: [
        [196, 282, '细胞膜', '细胞的边界，控制物质进出细胞。动物细胞最外面就是细胞膜，没有细胞壁。'],
        [520, 520, '细胞质', '细胞膜以内、细胞核以外的部分，许多生命活动在这里进行。'],
        [452, 344, '细胞核', '里面有遗传物质，是细胞的控制中心。'],
        [640, 250, '线粒体', '呼吸作用的主要场所，分解有机物，为生命活动提供能量。'],
      ],
    },
  };
  /* 地理用的一张：地球的内部圈层。把地球放大、切开四分之一看里面；球面上只画海和云，不画任何陆地轮廓（不是地图） */
  CELL.earth = {
    name: '地球的内部圈层',
    draw: function (g) {
      var cx = 250,
        cy = 570,
        R = 520,
        a0 = -Math.PI / 2,
        a1 = 0,
        R2 = 6.2832;
      function sector(r, fill) {
        g.beginPath();
        g.moveTo(cx, cy);
        g.arc(cx, cy, r, a0, a1);
        g.closePath();
        g.fillStyle = fill;
        g.fill();
      }
      function arc(r, col, lw, dash) {
        g.beginPath();
        g.arc(cx, cy, r, a0, a1);
        g.strokeStyle = col;
        g.lineWidth = lw;
        g.setLineDash(dash || []);
        g.stroke();
        g.setLineDash([]);
      }
      g.save();
      g.beginPath();
      g.rect(0, 0, 960, 720);
      g.clip();
      var sea = g.createRadialGradient(cx - 150, cy - 260, 40, cx, cy, R);
      sea.addColorStop(0, '#a9d6ff');
      sea.addColorStop(0.55, '#4f97e0');
      sea.addColorStop(1, '#2562ad');
      g.beginPath();
      g.arc(cx, cy, R, 0, R2);
      g.fillStyle = sea;
      g.fill();
      g.save();
      g.beginPath();
      g.arc(cx, cy, R, 0, R2);
      g.clip();
      g.fillStyle = 'rgba(255,255,255,.32)';
      [
        [96, 300, 110, 20, -0.5],
        [150, 470, 130, 22, 0.15],
        [60, 610, 90, 17, 0.35],
        [430, 650, 150, 22, -0.1],
        [650, 640, 80, 15, 0.3],
        [130, 180, 70, 13, -0.7],
      ].forEach(function (c) {
        g.beginPath();
        g.ellipse(c[0], c[1], c[2], c[3], c[4], 0, R2);
        g.fill();
      });
      g.restore();
      sector(R, '#8a6748');
      var man = g.createRadialGradient(cx, cy, R * 0.545, cx, cy, R - 22);
      man.addColorStop(0, '#c4432a');
      man.addColorStop(1, '#ef8a45');
      sector(R - 22, man);
      g.save();
      g.beginPath();
      g.moveTo(cx, cy);
      g.arc(cx, cy, R - 46, a0, a1);
      g.closePath();
      g.clip();
      g.beginPath();
      g.arc(cx, cy, R - 66, 0, R2);
      g.strokeStyle = 'rgba(255,226,150,.6)';
      g.lineWidth = 34;
      g.stroke();
      g.restore();
      var oc = g.createRadialGradient(cx, cy, R * 0.19, cx, cy, R * 0.545);
      oc.addColorStop(0, '#ffd45a');
      oc.addColorStop(1, '#f39a2c');
      sector(R * 0.545, oc);
      var ic = g.createRadialGradient(cx, cy, 0, cx, cy, R * 0.19);
      ic.addColorStop(0, '#fffbe6');
      ic.addColorStop(1, '#ffe58a');
      sector(R * 0.19, ic);
      arc(R - 22, '#fff', 3, [11, 7]);
      arc(R * 0.545, '#7a2a12', 5);
      arc(R * 0.19, 'rgba(180,110,20,.8)', 2.5);
      g.strokeStyle = 'rgba(60,30,10,.55)';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(cx, cy - R);
      g.lineTo(cx, cy);
      g.lineTo(cx + R, cy);
      g.stroke();
      g.beginPath();
      g.arc(cx, cy, R, 0, R2);
      g.strokeStyle = '#1f4f8f';
      g.lineWidth = 3.5;
      g.stroke();
      g.restore();
      g.font = '600 19px ' + CW.FONT;
      g.textAlign = 'right';
      g.textBaseline = 'middle';
      g.fillStyle = '#7a7a77';
      g.fillText('示意图：把地球切开四分之一，各层厚度不按比例', 944, 28);
    },
    pins: [
      [734, 413, '地壳', '地球表面一层薄薄的、由岩石组成的坚硬外壳。大陆部分比较厚，大洋部分比较薄。'],
      [
        668,
        299,
        '莫霍界面',
        '地壳和地幔的分界面，在地面以下平均约 33 千米处（指大陆部分）。地震波经过这里，纵波和横波的传播速度都明显加快。',
      ],
      [
        530,
        212,
        '软流层',
        '在上地幔的上部，一般认为是岩浆的主要发源地。软流层以上的部分（地壳和上地幔的顶部）合起来叫岩石圈。',
      ],
      [383, 204, '地幔', '在莫霍界面和古登堡界面之间，分成上地幔和下地幔。'],
      [
        467,
        388,
        '古登堡界面',
        '地幔和地核的分界面，在地下约 2900 千米处。地震波经过这里，纵波的传播速度突然下降，横波完全消失。',
      ],
      [342, 398, '外核', '横波不能通过，推测这里的物质是液态或者熔融状态。'],
      [290, 537, '内核', '地球的最里面，一般认为是固态，温度很高，压力很大。'],
    ],
  };
  function basePins(k) {
    return CELL[k].pins.map(function (q) {
      return { x: +(q[0] / 9.6).toFixed(1), y: +(q[1] / 7.2).toFixed(1), n: q[2], d: q[3] };
    });
  }

  /* ---------- 结构标注 ---------- */
  CW.def('hotspot', {
    name: '结构标注',
    sub: ['生物', '地理', '通用'],
    ico: '标',
    desc: '在结构图上点一点认结构，还能当堂「找一找」',
    imgStyle: '教科书风格的结构示意图，线条清楚，颜色干净，白色背景，画面里不要出现任何文字和标注线',
    imgSize: '4:3',
    ai: '{"base":"用内置的图时写 plant（植物细胞）、animal（动物细胞）或 earth（地球的内部圈层），否则不写","imgPrompt":"结构图的画面描述（不用内置图时写）","pins":[{"n":"结构名称","d":"功能或特点，一句话"}],"qs":[{"q":"问题","a":"参考答案"}]}（用内置图时 pins 可以不写；AI 生成的图，标注的位置要老师在编辑器里拖到对的地方）',
    fields: [
      {
        k: 'base',
        l: '底图',
        t: 'sel',
        opts: [
          ['', '自己的图（上传或 AI 生成）'],
          ['plant', '内置：植物细胞'],
          ['animal', '内置：动物细胞'],
          ['earth', '内置：地球的内部圈层'],
        ],
      },
      { k: 'img', l: '结构图', t: 'img' },
      { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 2 },
      {
        k: 'pins',
        l: '标注（位置在左边的预览里拖）',
        t: 'list',
        row: 'n',
        add: '加一个标注',
        max: 24,
        of: [
          { k: 'n', l: '名称', t: 'text' },
          { k: 'd', l: '说明', t: 'area', rows: 2 },
          { k: 'x', l: '横向位置（%）', t: 'num', min: 0, max: 100, step: 0.5 },
          { k: 'y', l: '纵向位置（%）', t: 'num', min: 0, max: 100, step: 0.5 },
        ],
      },
      QF,
    ],
    presets: [
      {
        name: '植物细胞的结构',
        sub: ['生物'],
        desc: '点一点认结构，再来一轮「找一找」',
        title: '植物细胞的结构',
        p: {
          base: 'plant',
          qs: [
            {
              q: '和动物细胞相比，植物细胞特有的结构有哪些？',
              a: '细胞壁、液泡；绿色部分的细胞还有叶绿体。',
            },
            { q: '西瓜甘甜的汁水主要来自细胞的哪个结构？', a: '液泡。液泡里的细胞液溶解着糖分等多种物质。' },
          ],
        },
      },
      {
        name: '动物细胞的结构',
        sub: ['生物'],
        desc: '细胞膜、细胞质、细胞核、线粒体',
        title: '动物细胞的结构',
        p: {
          base: 'animal',
          qs: [
            {
              q: '动物细胞没有叶绿体，它的能量从哪里来？',
              a: '从食物里的有机物来：线粒体通过呼吸作用分解有机物，把储存的化学能释放出来。',
            },
          ],
        },
      },
      {
        name: '地球的内部圈层',
        sub: ['地理'],
        desc: '地壳、地幔、地核和两个界面，点一点认，再「找一找」',
        title: '地球的内部圈层',
        p: {
          base: 'earth',
          qs: [
            {
              q: '地震波经过古登堡界面时，横波和纵波各有什么变化？说明了什么？',
              a: '横波完全消失，纵波的传播速度突然下降。横波只能在固体里传播，所以推测外核的物质是液态或者熔融状态。',
            },
            {
              q: '岩石圈包括哪些部分？',
              a: '地壳和上地幔的顶部（软流层以上的部分），它们都由坚硬的岩石组成。',
            },
          ],
        },
      },
      {
        name: '看图认结构（自己的图）',
        sub: ['通用'],
        desc: '上传一张图，或者让 AI 画一张示意图，再在图上点一点加标注',
        title: '看图认结构',
        p: {},
      },
    ],
    norm: function (p) {
      var base = CELL[p.base] ? p.base : '',
        pins = CW.arr(p.pins)
          .map(function (x) {
            x = x || {};
            return {
              x: CW.num(x.x, 50, 0, 100),
              y: CW.num(x.y, 50, 0, 100),
              n: CW.str(x.n || x.name, 30),
              d: CW.str(x.d || x.desc, 300),
            };
          })
          .filter(function (x) {
            return x.n;
          })
          .slice(0, 24);
      if (!pins.length && base) pins = basePins(base);
      return { base: base, img: CW.str(p.img), ai: !!p.ai, pins: pins, qs: CW.arr(p.qs).slice(0, 8) };
    },
    mount: function (host, p, env) {
      var st = { mode: 'learn', sel: -1, names: false, ask: [], k: 0, miss: 0, done: {} },
        N = p.pins.length;
      var L = CW.lab(host, { left: 0, right: 440 }),
        pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var BW = pM.clientWidth || 1000,
        BH = pM.clientHeight || 640,
        u = p.img ? env.asset(p.img) : '',
        box = el('div', 'cw-hs', '', pM),
        cv = null;
      function size(iw, ih) {
        var k = Math.min(BW / iw, BH / ih),
          w = Math.round(iw * k),
          h = Math.round(ih * k);
        box.style.cssText =
          'width:' +
          w +
          'px;height:' +
          h +
          'px;left:' +
          Math.round((BW - w) / 2) +
          'px;top:' +
          Math.round((BH - h) / 2) +
          'px';
        return k;
      }
      if (u) {
        size(4, 3);
        var im = el('img', '', null, box);
        im.draggable = false;
        im.onload = function () {
          if (im.naturalWidth) size(im.naturalWidth, im.naturalHeight);
        };
        im.src = u;
        if (p.ai) el('span', 'cw-ai', '示意图 · AI 生成', box);
      } else if (p.base) {
        var k0 = size(960, 720);
        cv = CW.canvas(box, Math.round(960 * k0), Math.round(720 * k0), env);
        cv.draw = function (g) {
          g.save();
          g.scale(k0, k0);
          CELL[p.base].draw(g);
          g.restore();
        };
        cv.paint();
      } else {
        size(4, 3);
        el('div', 'cw-img-0', '还没有结构图：在编辑器里上传，或者让图像模型生成', box).style.borderRadius =
          '14px';
      }
      var layer = el('div', 'cw-hs-pins', '', box);
      var pT = el('div', 'cw-hs-top', '', L.right),
        pI = CW.panel(L.right, '结构', 'cw-fill cw-scroll');
      CW.seg(
        pT,
        [
          ['learn', '认一认'],
          ['quiz', '找一找'],
        ],
        'learn',
        function (v) {
          st.mode = v;
          st.sel = -1;
          st.done = {};
          st.miss = 0;
          st.k = 0;
          st.ask = p.pins
            .map(function (x, i) {
              return i;
            })
            .sort(function () {
              return Math.random() - 0.5;
            });
          draw();
        },
        'dark',
      );
      var nameC = CW.check(pT, '显示全部名称', false, function (v) {
        st.names = v;
        draw();
      });
      function draw() {
        var quiz = st.mode === 'quiz',
          fin = quiz && st.k >= N;
        nameC.el.style.display = quiz ? 'none' : '';
        layer.innerHTML = p.pins
          .map(function (x, i) {
            var show = quiz ? st.done[i] : st.names || st.sel === i,
              cls =
                (st.sel === i && !quiz ? ' on' : '') +
                (quiz && st.done[i] ? ' ok' : '') +
                (x.x > 62 ? ' lf' : '');
            return (
              '<div class="cw-pin' +
              cls +
              '" data-i="' +
              i +
              '" style="left:' +
              x.x +
              '%;top:' +
              x.y +
              '%"><i>' +
              (quiz && !st.done[i] ? '?' : i + 1) +
              '</i>' +
              (show ? '<b>' + E(x.n) + '</b>' : '') +
              '</div>'
            );
          })
          .join('');
        if (!N) {
          pI.innerHTML =
            '<div class="cw-hs-0">' +
            (env.edit
              ? '在左边的图上点一下，就加一个标注；名称和说明在右边的表单里填。'
              : '这张图还没有标注') +
            '</div>';
          return;
        }
        if (quiz) {
          pI.innerHTML = fin
            ? '<div class="cw-hs-fin"><b>' +
              (st.miss ? '找完了' : '全对！') +
              '</b><span>' +
              N +
              ' 个结构，点错了 ' +
              st.miss +
              ' 次</span><button type="button" class="cw-btn pri" data-a="again">' +
              CW.ICO.reset +
              '<span>再来一轮</span></button></div>'
            : '<div class="cw-hs-ask"><span>第 ' +
              (st.k + 1) +
              ' / ' +
              N +
              ' 个 · 在图上点出</span><b>' +
              E(p.pins[st.ask[st.k]].n) +
              '</b><em>' +
              (st.hint || '') +
              '</em></div><div class="cw-hs-prog">' +
              st.ask
                .map(function (j, q) {
                  return '<i class="' + (q < st.k ? 'ok' : q === st.k ? 'on' : '') + '"></i>';
                })
                .join('') +
              '</div>';
        } else {
          pI.innerHTML =
            '<div class="cw-hs-list">' +
            p.pins
              .map(function (x, i) {
                return (
                  '<button type="button" data-i="' +
                  i +
                  '" class="' +
                  (st.sel === i ? 'on' : '') +
                  '"><i>' +
                  (i + 1) +
                  '</i><div><b>' +
                  E(x.n) +
                  '</b>' +
                  (st.sel === i && x.d ? '<span>' + CW.rich(x.d) + '</span>' : '') +
                  '</div></button>'
                );
              })
              .join('') +
            '</div>' +
            (env.edit
              ? '<div class="cw-hs-0" style="margin-top:10px">编辑中：拖动图上的圆点调整位置，点空白处加一个标注。</div>'
              : '');
        }
      }
      function hit(i) {
        if (st.mode !== 'quiz') {
          st.sel = st.sel === i ? -1 : i;
          draw();
          return;
        }
        if (st.k >= N || st.done[i]) return;
        if (i === st.ask[st.k]) {
          st.done[i] = 1;
          st.k++;
          st.hint = '';
          CW.beep(st.k >= N ? 880 : 660, 0.16);
          draw();
        } else {
          st.miss++;
          st.hint = '不是这里，这是别的结构，再找找';
          draw();
          var pe = layer.querySelector('[data-i="' + i + '"]');
          if (pe) pe.classList.add('bad');
        }
      }
      CW.on(env, L.right, 'click', function (e) {
        var b = e.target.closest('.cw-hs-list button');
        if (b) {
          hit(+b.getAttribute('data-i'));
          return;
        }
        if (e.target.closest('[data-a=again]')) {
          st.done = {};
          st.miss = 0;
          st.k = 0;
          st.ask.sort(function () {
            return Math.random() - 0.5;
          });
          draw();
        }
      });
      function save() {
        env.change({
          pins: p.pins.map(function (x) {
            return { n: x.n, d: x.d, x: +x.x.toFixed(1), y: +x.y.toFixed(1) };
          }),
        });
      }
      var drag = null;
      CW.on(env, box, 'pointerdown', function (e) {
        var pe = e.target.closest('.cw-pin');
        if (env.edit) {
          var r = box.getBoundingClientRect(),
            px = CW.clamp(((e.clientX - r.left) / r.width) * 100, 0, 100),
            py = CW.clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
          if (pe) {
            drag = { i: +pe.getAttribute('data-i'), moved: false };
            try {
              box.setPointerCapture(e.pointerId);
            } catch (x) {}
          } else if (N < 24) {
            p.pins.push({ x: px, y: py, n: '新标注', d: '' });
            N = p.pins.length;
            st.sel = N - 1;
            draw();
            save();
          }
          e.preventDefault();
          return;
        }
        if (pe) hit(+pe.getAttribute('data-i'));
      });
      CW.on(env, box, 'pointermove', function (e) {
        if (!drag) return;
        var r = box.getBoundingClientRect(),
          q = p.pins[drag.i];
        q.x = CW.clamp(((e.clientX - r.left) / r.width) * 100, 0, 100);
        q.y = CW.clamp(((e.clientY - r.top) / r.height) * 100, 0, 100);
        drag.moved = true;
        var pe = layer.querySelector('[data-i="' + drag.i + '"]');
        if (pe) {
          pe.style.left = q.x + '%';
          pe.style.top = q.y + '%';
        }
      });
      CW.on(env, box, 'pointerup', function () {
        if (!drag) return;
        if (drag.moved) save();
        else {
          st.sel = drag.i;
          draw();
        }
        drag = null;
      });
      draw();
    },
  });

  /* ---------- 过程动画 ---------- */
  var MIT = [
    {
      n: '间期',
      k: '复制、合成，为分裂做准备',
      d: '细胞在为分裂做准备：完成 **DNA 分子的复制**和有关**蛋白质的合成**，细胞适度生长。复制以后，每条染色体含有两条姐妹染色单体（这时还是细丝状的染色质，在显微镜下看不出来）。',
    },
    {
      n: '前期',
      k: '膜仁消失现两体',
      d: '染色质丝螺旋缠绕，缩短变粗，成为**染色体**；**核仁**逐渐解体，**核膜**逐渐消失；从细胞的两极发出纺锤丝，形成**纺锤体**。染色体散乱地分布在纺锤体中央。',
    },
    {
      n: '中期',
      k: '形定数晰赤道齐',
      d: '纺锤丝牵引着染色体运动，使每条染色体的**着丝粒排列在赤道板**上。这时染色体形态比较稳定、数目比较清晰，是**观察染色体的最佳时期**。',
    },
    {
      n: '后期',
      k: '点裂数加均两极',
      d: '每个**着丝粒分裂**成两个，姐妹染色单体分开，成为两条染色体，由纺锤丝牵引着分别向细胞的两极移动。这时细胞里的**染色体数目加倍**。',
    },
    {
      n: '末期',
      k: '两消两现重开始',
      d: '染色体到达两极后，逐渐变成细长而盘曲的染色质丝；纺锤丝逐渐消失；出现新的**核膜**和**核仁**。植物细胞在赤道板的位置出现**细胞板**，向四周扩展形成新的细胞壁；动物细胞是细胞膜从中部向内凹陷，把细胞缢裂成两部分。',
    },
  ];
  function ramp(t, a, b) {
    return CW.clamp((t - a) / (b - a), 0, 1);
  }
  function ease(u) {
    return u * u * (3 - 2 * u);
  }
  function mitDNA(t) {
    return t < 4.9 ? 4 + 4 * ramp(t, 0.3, 0.8) : 4;
  }
  function mitChr(t) {
    return t >= 3 && t < 4.9 ? 8 : 4;
  }
  function mitosis(host, p, env) {
    var st = { t: 0, run: false, spd: 1, animal: p.cell === 'animal' };
    var L = CW.lab(host, { left: 0, right: 470 }),
      pM = CW.panel(L.mid, '');
    pM.parentNode.style.padding = '12px';
    CW.qaBar(L.mid, p.qs);
    var bar = el('div', 'cw-row cw-simbar', '', pM.parentNode),
      W = pM.clientWidth || 1000,
      H = (pM.clientHeight || 640) - 58,
      cv = CW.canvas(pM, W, H, env);
    var tabs = el(
      'div',
      'cw-mit-tabs',
      MIT.map(function (m, i) {
        return '<button type="button" data-i="' + i + '"><b>' + m.n + '</b><span>' + m.k + '</span></button>';
      }).join(''),
      L.right,
    );
    var pR = CW.panel(L.right, '一个细胞里的数量<small>以 2n = 4 为例</small>'),
      pD = CW.panel(L.right, '这个时期', 'cw-fill cw-scroll');
    var reads = CW.read(
      pR,
      [
        { k: 'c', l: '染色体', u: '条', c: C.red },
        { k: 's', l: '染色单体', u: '条', c: C.amber },
        { k: 'd', l: '核 DNA', u: '个', c: C.blue },
      ],
      3,
    );
    var plot = CW.plot(pR, pR.clientWidth || 420, 218, env);
    plot.cv.el.style.marginTop = '10px';
    var R = rng(23),
      threads = [],
      scat = [],
      i,
      j,
      COLS = [C.red, C.blue, C.red, C.blue],
      LEN = [64, 44, 44, 64],
      MY = [-97, -29, 29, 97];
    for (i = 0; i < 4; i++) {
      var pts = [],
        a = R() * 6.28,
        r = 20 + R() * 40;
      for (j = 0; j < 26; j++) {
        a += (R() - 0.5) * 1.9;
        r = CW.clamp(r + (R() - 0.5) * 34, 6, 62);
        pts.push([Math.cos(a + j * 0.5) * r, Math.sin(a + j * 0.5) * r]);
      }
      threads.push(pts);
    }
    scat = [
      [-34, -30, 0.5],
      [30, -36, 2.2],
      [-28, 34, 1.4],
      [36, 26, -0.4],
    ];
    function thread(g, pts, x, y, k, col, al, dbl) {
      if (al <= 0) return;
      g.save();
      g.globalAlpha = al;
      g.strokeStyle = col;
      g.lineWidth = 2.6;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      for (var q = 0; q < (dbl > 0 ? 2 : 1); q++) {
        if (q) g.globalAlpha = al * dbl;
        g.beginPath();
        pts.forEach(function (pt, n) {
          var X = x + pt[0] * k + q * 4,
            Y = y + pt[1] * k + q * 4;
          if (n) g.lineTo(X, Y);
          else g.moveTo(X, Y);
        });
        g.stroke();
      }
      g.restore();
    }
    function tid(g, Ln, s, off, e, c) {
      g.beginPath();
      g.moveTo(-Ln / 2, s * (off + e));
      g.quadraticCurveTo(0, s * (off + c), Ln / 2, s * (off + e));
      g.stroke();
    }
    cv.draw = function (g) {
      var t = st.t,
        cx = W / 2,
        cy = H / 2 + 4,
        a = Math.min(W * 0.36, 330),
        b = Math.min(H * 0.38, 215),
        an = st.animal;
      var split = ramp(t, 4.2, 4.95),
        fin = t >= 4.95;
      /* 细胞 */
      g.save();
      if (an) {
        g.beginPath();
        for (i = 0; i <= 120; i++) {
          var th = (i / 120) * 6.2832,
            c0 = Math.cos(th),
            px = cx + a * c0,
            py = cy + b * Math.sin(th) * (1 - ease(split) * 0.985 * Math.exp(-(c0 / 0.3) * (c0 / 0.3)));
          if (i) g.lineTo(px, py);
          else g.moveTo(px, py);
        }
        g.closePath();
        g.fillStyle = '#fbeee3';
        g.fill();
        g.strokeStyle = '#d98a3a';
        g.lineWidth = 4;
        g.stroke();
      } else {
        g.fillStyle = '#86b963';
        G.rr(g, cx - a - 12, cy - b - 12, a * 2 + 24, b * 2 + 24, 34);
        g.fill();
        g.fillStyle = '#f0f7e2';
        G.rr(g, cx - a, cy - b, a * 2, b * 2, 24);
        g.fill();
        g.strokeStyle = '#d98a3a';
        g.lineWidth = 3;
        g.stroke();
        if (split > 0) {
          var hh = b * ease(split);
          g.strokeStyle = fin ? '#86b963' : '#a9cf8c';
          g.lineWidth = fin ? 12 : 7;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(cx, cy - hh - (fin ? 6 : 0));
          g.lineTo(cx, cy + hh + (fin ? 6 : 0));
          g.stroke();
          if (!fin) G.text(g, '细胞板', cx + 12, cy + b - 16, { size: 17, c: '#3d7a2c', halo: 1 });
        }
      }
      g.restore();
      var D = a * 0.56,
        pl = cx - a * 0.8,
        pr = cx + a * 0.8,
        sp = ramp(t, 1.3, 2) * (1 - ramp(t, 4, 4.6));
      /* 纺锤体 */
      if (sp > 0) {
        g.save();
        g.globalAlpha = sp * 0.75;
        g.strokeStyle = '#b9b3a2';
        g.lineWidth = 1.6;
        for (i = -3; i <= 3; i++) {
          g.beginPath();
          g.moveTo(pl, cy);
          g.quadraticCurveTo(cx, cy + i * b * 0.42, pr, cy);
          g.stroke();
        }
        if (an)
          [pl, pr].forEach(function (x) {
            for (var q = 0; q < 10; q++) {
              var aa = (q / 10) * 6.2832;
              g.beginPath();
              g.moveTo(x, cy);
              g.lineTo(x + Math.cos(aa) * 26, cy + Math.sin(aa) * 26);
              g.stroke();
            }
            g.fillStyle = '#7a6f55';
            g.fillRect(x - 7, cy - 2.5, 14, 5);
            g.fillRect(x - 2.5, cy - 7, 5, 14);
          });
        g.restore();
        if (t >= 1.4 && t < 4.2)
          G.text(g, '纺锤体', cx, cy - b + 26, { size: 17, c: '#8b846f', align: 'center', halo: 1 });
      }
      /* 细胞核：核膜、核仁、染色质 */
      var env0 = 1 - ramp(t, 1.15, 1.8),
        nu0 = 1 - ramp(t, 1, 1.5),
        chr = ramp(t, 1.1, 1.75),
        tin = 1 - ramp(t, 1, 1.6),
        env2 = ramp(t, 4.3, 4.9),
        dbl = ramp(t, 0.3, 0.8);
      if (env0 > 0) {
        g.save();
        g.globalAlpha = env0;
        g.beginPath();
        g.arc(cx, cy, 86, 0, 6.2832);
        g.fillStyle = 'rgba(213,196,240,.5)';
        g.fill();
        g.strokeStyle = '#8a63d2';
        g.lineWidth = 3;
        g.setLineDash([14, 5]);
        g.stroke();
        g.restore();
      }
      if (nu0 > 0) {
        g.save();
        g.globalAlpha = nu0;
        g.beginPath();
        g.arc(cx + 34, cy + 40, 17, 0, 6.2832);
        g.fillStyle = '#8a63d2';
        g.fill();
        g.restore();
      }
      threads.forEach(function (pts, q) {
        thread(g, pts, cx, cy, 1.15, COLS[q], tin, dbl);
      });
      if (env2 > 0)
        [-1, 1].forEach(function (sd) {
          var nx = cx + sd * D,
            ny = cy;
          g.save();
          g.globalAlpha = env2;
          g.beginPath();
          g.arc(nx, ny, 66, 0, 6.2832);
          g.fillStyle = 'rgba(213,196,240,.5)';
          g.fill();
          g.strokeStyle = '#8a63d2';
          g.lineWidth = 3;
          g.setLineDash([14, 5]);
          g.stroke();
          g.setLineDash([]);
          g.beginPath();
          g.arc(nx + 24, ny + 28, 12, 0, 6.2832);
          g.fillStyle = '#8a63d2';
          g.fill();
          g.restore();
          threads.forEach(function (pts, q) {
            thread(g, pts, nx, ny, 0.82, COLS[q], env2, 0);
          });
        });
      /* 染色体 */
      var toM = ease(ramp(t, 2, 2.75)),
        sepv = ease(ramp(t, 3, 3.9)),
        out = 1 - ramp(t, 4.25, 4.85);
      if (chr > 0 && out > 0)
        for (i = 0; i < 4; i++) {
          var x = cx + scat[i][0] * (1 - toM),
            y = cy + scat[i][1] * (1 - toM) + MY[i] * toM,
            ang = scat[i][2] + (Math.PI / 2 - scat[i][2]) * toM;
          if (sp > 0 && t < 4.2) {
            g.save();
            g.globalAlpha = sp * 0.8 * Math.min(1, toM + 0.25);
            g.strokeStyle = '#b9b3a2';
            g.lineWidth = 1.5;
            g.beginPath();
            g.moveTo(pl, cy);
            g.lineTo(x - sepv * D, y);
            g.moveTo(pr, cy);
            g.lineTo(x + sepv * D, y);
            g.stroke();
            g.restore();
          }
          g.save();
          g.globalAlpha = chr * out;
          g.translate(x, y);
          g.rotate(ang);
          g.strokeStyle = COLS[i];
          g.lineWidth = 4 + 5 * chr;
          g.lineCap = 'round';
          tid(g, LEN[i], 1, sepv * D, 9 - 9 * sepv, -1.5 + 23.5 * sepv);
          tid(g, LEN[i], -1, sepv * D, 9 - 9 * sepv, -1.5 + 23.5 * sepv);
          if (sepv < 0.05) {
            g.fillStyle = '#fff';
            g.beginPath();
            g.arc(0, 0, 3.2, 0, 6.2832);
            g.fill();
          }
          g.restore();
        }
      if (t >= 2.6 && t < 3.15) {
        g.save();
        g.strokeStyle = 'rgba(232,154,12,.8)';
        g.lineWidth = 2;
        g.setLineDash([8, 7]);
        g.beginPath();
        g.moveTo(cx, cy - b + 8);
        g.lineTo(cx, cy + b - 8);
        g.stroke();
        g.restore();
        G.text(g, '赤道板（假想的平面）', cx + 10, cy + b - 14, { size: 17, c: '#a86c00', halo: 1 });
      }
      var si = Math.min(4, Math.floor(t));
      G.text(g, (an ? '动物细胞' : '植物细胞') + ' · 有丝分裂' + MIT[si].n, 22, 34, { size: 22, bold: 1 });
      G.dot(g, W - 250, 27, 7, C.red);
      G.text(g, '来自父方', W - 236, 34, { size: 16, c: '#5c5c5a' });
      G.dot(g, W - 140, 27, 7, C.blue);
      G.text(g, '来自母方', W - 126, 34, { size: 16, c: '#5c5c5a' });
    };
    var tr = CW.transport(bar, {
      toggle: function () {
        if (st.t >= 5) st.t = 0;
        st.run = !st.run;
        st.stepStop = false;
        tr.state(st.run);
      },
      reset: function () {
        st.run = false;
        st.t = 0;
        tr.state(false);
        upd();
      },
    });
    var sl = CW.slider(bar, {
      label: '进度',
      min: 0,
      max: 5,
      step: 0.01,
      val: 0,
      fmt: function (v) {
        return MIT[Math.min(4, Math.floor(v))].n;
      },
      on: function (v) {
        st.t = v;
        st.run = false;
        tr.state(false);
        upd(true);
      },
    });
    sl.el.classList.add('cw-inl');
    CW.seg(
      bar,
      [
        ['0', '植物'],
        ['1', '动物'],
      ],
      st.animal ? '1' : '0',
      function (v) {
        st.animal = v === '1';
        cv.paint();
      },
    );
    var lastS = -1;
    function upd(fromSl) {
      var t = st.t,
        si = Math.min(4, Math.floor(t)),
        dna = mitDNA(t),
        ch = mitChr(t),
        tids = t < 0.3 ? 0 : t < 3 ? Math.round(ramp(t, 0.3, 0.8) * 8) : 0;
      if (!fromSl) sl.set(t, true);
      if (si !== lastS) {
        lastS = si;
        each(tabs.children, function (bt, q) {
          bt.classList.toggle('on', q === si);
        });
        pD.innerHTML =
          '<div class="cw-mit-k">' +
          MIT[si].k +
          '</div><div class="cw-mit-d">' +
          CW.rich(MIT[si].d) +
          '</div>';
      }
      reads.set({ c: String(ch), s: String(tids), d: CW.trim0(dna, 1) });
      var a1 = [],
        a2 = [];
      for (var q = 0; q <= 500; q++) {
        var tt = q / 100;
        a1.push([tt, mitDNA(tt)]);
        a2.push([tt, mitChr(tt)]);
      }
      plot.set({
        xr: [0, 5],
        yr: [0, 10],
        xl: '间 · 前 · 中 · 后 · 末',
        series: [
          { pts: a1, c: C.blue, name: '核 DNA' },
          { pts: a2, c: C.red, name: '染色体', dash: [7, 4] },
        ],
        vl: [{ x: t, c: '#171717' }],
      });
      cv.paint();
    }
    CW.on(env, tabs, 'click', function (e) {
      var bt = e.target.closest('button');
      if (!bt) return;
      st.t = +bt.getAttribute('data-i') + 0.001;
      st.run = true;
      st.stepStop = true;
      tr.state(true);
      upd();
    });
    CW.loop(
      env,
      function (dt) {
        if (!st.run) return;
        var before = Math.floor(st.t);
        st.t = Math.min(5, st.t + dt * 0.22 * st.spd);
        if (st.stepStop && Math.floor(st.t) > before) st.t = before + 0.999;
        if (st.t >= 5 || (st.stepStop && st.t >= before + 0.999)) {
          st.run = false;
          tr.state(false);
        }
        upd();
      },
      true,
    );
    upd();
  }

  /* 流程图式的过程：节点、连线、分步点亮 */
  var FLOW = {
    photo: {
      name: '光合作用（初中）',
      formula: '二氧化碳 + 水 —（光、叶绿体）→ 有机物（储存着能量）+ 氧气',
      nodes: [
        { id: 'sun', x: 120, y: 80, t: '光', s: '条件', shape: 'sun' },
        { id: 'co2', x: 130, y: 290, t: '二氧化碳', s: '原料 · 从气孔进入', c: '#7a7a77' },
        { id: 'h2o', x: 130, y: 490, t: '水', s: '原料 · 根吸收，导管运输', c: C.blue },
        { id: 'leaf', x: 500, y: 300, w: 290, h: 250, t: '叶绿体', s: '场所', c: C.green, shape: 'leaf' },
        { id: 'org', x: 860, y: 190, t: '有机物（淀粉）', s: '产物 · 储存着能量，筛管运输', c: C.amber },
        { id: 'o2', x: 860, y: 430, t: '氧气', s: '产物 · 从气孔释放', c: C.teal },
      ],
      links: [
        { a: 'sun', b: 'leaf', t: '光能', c: C.amber },
        { a: 'co2', b: 'leaf', c: '#7a7a77' },
        { a: 'h2o', b: 'leaf', c: C.blue },
        { a: 'leaf', b: 'org', c: C.amber },
        { a: 'leaf', b: 'o2', c: C.teal },
      ],
      steps: [
        {
          t: '场所和条件',
          d: '光合作用在叶片细胞的**叶绿体**里进行，必须有**光**。',
          on: ['leaf', 'sun', 'sun>leaf'],
        },
        {
          t: '原料',
          d: '原料是**二氧化碳**和**水**。二氧化碳从叶片的气孔进入，水由根吸收，经导管运到叶片。',
          on: ['co2', 'h2o', 'co2>leaf', 'h2o>leaf'],
        },
        {
          t: '产物',
          d: '产物是**有机物**（主要是淀粉）和**氧气**。有机物经筛管运到植物体各处，氧气从气孔释放到空气里。',
          on: ['org', 'o2', 'leaf>org', 'leaf>o2'],
        },
        {
          t: '实质',
          d: '物质变化：把简单的无机物合成复杂的**有机物**。能量变化：把**光能**转变成储存在有机物里的**化学能**。',
          on: [],
          formula: 1,
        },
      ],
    },
    photo2: {
      name: '光合作用（高中：光反应和暗反应）',
      formula: 'CO₂ + H₂O —（光能、叶绿体）→ (CH₂O) + O₂',
      nodes: [
        { id: 'light', x: 80, y: 110, t: '光能', shape: 'sun' },
        { id: 'h2o', x: 80, y: 330, t: 'H₂O', c: C.blue },
        { id: 'o2', x: 80, y: 520, t: 'O₂', c: C.teal },
        {
          id: 'lr',
          x: 322,
          y: 300,
          w: 236,
          h: 330,
          t: '光反应',
          s: '类囊体薄膜',
          c: C.green,
          lines: ['水的光解：', 'H₂O → O₂ + H⁺', 'H⁺ + NADP⁺ → NADPH', 'ATP 的合成：', 'ADP + Pi → ATP'],
        },
        {
          id: 'dr',
          x: 716,
          y: 300,
          w: 236,
          h: 330,
          t: '暗反应',
          s: '叶绿体基质',
          c: C.amber,
          lines: ['CO₂ 的固定：', 'CO₂ + C₅ → 2C₃', 'C₃ 的还原：', '2C₃ → (CH₂O) + C₅', '消耗 ATP 和 NADPH'],
        },
        { id: 'co2', x: 935, y: 105, t: 'CO₂', c: '#7a7a77' },
        { id: 'sugar', x: 935, y: 515, t: '(CH₂O)', s: '糖类', c: C.amber },
      ],
      links: [
        { a: 'light', b: 'lr', c: C.amber },
        { a: 'h2o', b: 'lr', c: C.blue },
        { a: 'lr', b: 'o2', c: C.teal },
        { a: 'lr', b: 'dr', t: 'ATP、NADPH', c: C.red, dy: -92 },
        { a: 'dr', b: 'lr', t: 'ADP + Pi、NADP⁺', c: C.violet, dy: 92 },
        { a: 'co2', b: 'dr', c: '#7a7a77' },
        { a: 'dr', b: 'sugar', c: C.amber },
      ],
      steps: [
        {
          t: '光反应：场所和条件',
          d: '光反应在叶绿体的**类囊体薄膜**上进行，必须有光，还需要色素和酶。',
          on: ['light', 'lr', 'light>lr'],
        },
        {
          t: '水的光解，ATP 的合成',
          d: '色素吸收的光能有两个用途：一是把水分解成氧和 H⁺，氧直接以 **O₂** 的形式释放，H⁺ 与 NADP⁺ 结合成 **NADPH**；二是促使 ADP 和 Pi 合成 **ATP**。',
          on: ['h2o', 'h2o>lr', 'o2', 'lr>o2'],
        },
        {
          t: '暗反应：CO₂ 的固定',
          d: '暗反应在**叶绿体基质**中进行，有光无光都能进行，需要多种酶。**CO₂ 的固定**：CO₂ 与 C₅ 结合，形成两个 C₃。',
          on: ['dr', 'co2', 'co2>dr'],
        },
        {
          t: 'C₃ 的还原',
          d: 'C₃ 接受 ATP 和 NADPH 释放的能量，并被 NADPH 还原。一部分经过一系列反应转化为**糖类**，另一部分又形成 **C₅**。',
          on: ['lr>dr', 'sugar', 'dr>sugar'],
        },
        {
          t: '两个阶段的联系',
          d: '光反应为暗反应提供 **ATP 和 NADPH**；暗反应为光反应提供 **ADP、Pi 和 NADP⁺**。能量的去向：光能 → ATP 和 NADPH 中活跃的化学能 → 糖类中稳定的化学能。',
          on: ['dr>lr'],
          formula: 1,
        },
      ],
    },
  };
  function normFlow(f) {
    f = f || {};
    var ids = {};
    var nodes = CW.arr(f.nodes)
      .map(function (n, i) {
        n = n || {};
        var id = CW.str(n.id || 'n' + i, 20);
        ids[id] = 1;
        return {
          id: id,
          x: CW.num(n.x, 500, 0, 1000),
          y: CW.num(n.y, 300, 0, 600),
          w: CW.num(n.w, 0, 0, 600),
          h: CW.num(n.h, 0, 0, 500),
          t: CW.str(n.t || n.name, 30),
          s: CW.str(n.s || n.sub, 40),
          c: /^#[0-9a-f]{6}$/i.test(n.c) ? n.c : C[n.c] || '#2f7ff0',
          shape: /^(sun|leaf)$/.test(n.shape) ? n.shape : 'box',
          lines: CW.lines(n.lines).slice(0, 6),
        };
      })
      .slice(0, 14);
    var links = CW.arr(f.links)
      .map(function (l) {
        l = l || {};
        return {
          a: CW.str(l.a || l.from),
          b: CW.str(l.b || l.to),
          t: CW.str(l.t || l.label, 24),
          c: /^#[0-9a-f]{6}$/i.test(l.c) ? l.c : C[l.c] || '#7a7a77',
          dy: CW.num(l.dy, 0, -200, 200),
        };
      })
      .filter(function (l) {
        return ids[l.a] && ids[l.b] && l.a !== l.b;
      })
      .slice(0, 24);
    var steps = CW.arr(f.steps)
      .map(function (s) {
        s = s || {};
        return {
          t: CW.str(s.t || s.title, 40),
          d: CW.str(s.d || s.desc, 600),
          on: CW.arr(s.on).map(function (x) {
            return CW.str(x).replace(/\s*(?:->|→|＞)\s*/, '>');
          }),
          formula: !!s.formula,
        };
      })
      .filter(function (s) {
        return s.t;
      })
      .slice(0, 10);
    return {
      name: CW.str(f.name, 40),
      formula: CW.str(f.formula, 200),
      nodes: nodes,
      links: links,
      steps: steps,
    };
  }
  function flowPage(host, p, env) {
    var F = p.flow,
      st = { i: 0, run: false },
      N = F.steps.length;
    var L = CW.lab(host, { left: 0, right: 470 }),
      pM = CW.panel(L.mid, '');
    pM.parentNode.style.padding = '12px';
    CW.qaBar(L.mid, p.qs);
    var W = pM.clientWidth || 1000,
      H = pM.clientHeight || 640,
      cv = CW.canvas(pM, W, H, env),
      k = Math.min(W / 1000, H / 600),
      ox = (W - 1000 * k) / 2,
      oy = (H - 600 * k) / 2,
      T = 0;
    var side = el(
        'div',
        'cw-panel cw-fill cw-flow-side',
        '<div class="cw-ptitle">一步一步看</div><div class="cw-flow-steps cw-scroll"></div><div class="cw-row cw-flow-ctl"></div>',
        L.right,
      ),
      list = side.querySelector('.cw-flow-steps'),
      ctl = side.querySelector('.cw-flow-ctl'),
      byId = {};
    F.nodes.forEach(function (n) {
      byId[n.id] = n;
    });
    function box(n) {
      var g = cv.g;
      g.font = '600 24px ' + CW.FONT;
      var tw = g.measureText(n.t).width;
      g.font = '16px ' + CW.FONT;
      var sw = n.s ? g.measureText(n.s).width : 0;
      return { w: n.w || Math.max(tw, sw) + 44, h: n.h || (n.s ? 78 : 56) };
    }
    function edge(n, tx, ty) {
      var b = box(n),
        dx = tx - n.x,
        dy = ty - n.y;
      if (n.shape === 'sun') {
        var d = Math.hypot(dx, dy) || 1;
        return [n.x + (dx / d) * 58, n.y + (dy / d) * 58];
      }
      var sx = dx ? (b.w / 2 + 8) / Math.abs(dx) : 1e9,
        sy = dy ? (b.h / 2 + 8) / Math.abs(dy) : 1e9,
        s = Math.min(sx, sy);
      return [n.x + dx * s, n.y + dy * s];
    }
    function state(id) {
      var at = -1;
      F.steps.forEach(function (s, q) {
        if (at < 0 && s.on.indexOf(id) >= 0) at = q;
      });
      return at < 0 ? 2 : at > st.i ? 0 : at === st.i ? 2 : 1;
    }
    cv.draw = function (g) {
      g.save();
      g.translate(ox, oy);
      g.scale(k, k);
      F.links.forEach(function (l) {
        var a = byId[l.a],
          b = byId[l.b],
          s = state(l.a + '>' + l.b),
          A = [a.x, a.y + l.dy],
          B = [b.x, b.y + l.dy],
          p0 = edge(a, B[0], B[1]),
          p1 = edge(b, A[0], A[1]);
        if (l.dy) {
          p0[1] = a.y + l.dy;
          p1[1] = b.y + l.dy;
        }
        g.globalAlpha = s ? 1 : 0.13;
        G.arrow(g, p0[0], p0[1], p1[0], p1[1], { c: s ? l.c : '#9a9a97', w: s === 2 ? 5 : 3.5 });
        if (l.t)
          G.text(g, l.t, (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2 - 16, {
            size: 17,
            bold: 1,
            c: s ? l.c : '#9a9a97',
            align: 'center',
            halo: 1,
          });
        if (s === 2)
          for (var q = 0; q < 3; q++) {
            var u = (T * 0.45 + q / 3) % 1;
            G.dot(g, p0[0] + (p1[0] - p0[0]) * u, p0[1] + (p1[1] - p0[1]) * u, 6.5, l.c, '#fff');
          }
        g.globalAlpha = 1;
      });
      F.nodes.forEach(function (n) {
        var s = state(n.id),
          b = box(n);
        g.globalAlpha = s ? 1 : 0.15;
        if (n.shape === 'sun') {
          var gl = g.createRadialGradient(n.x, n.y, 10, n.x, n.y, 92);
          gl.addColorStop(0, 'rgba(247,190,60,.55)');
          gl.addColorStop(1, 'rgba(247,190,60,0)');
          g.fillStyle = gl;
          g.beginPath();
          g.arc(n.x, n.y, 92, 0, 6.2832);
          g.fill();
          G.dot(g, n.x, n.y, 44, '#f6b63c');
          G.text(g, n.t, n.x, n.y + 1, { size: 22, bold: 1, c: '#fff', align: 'center', base: 'middle' });
          if (n.s) G.text(g, n.s, n.x, n.y + 76, { size: 16, c: '#a86c00', align: 'center' });
        } else {
          var x0 = n.x - b.w / 2,
            y0 = n.y - b.h / 2,
            big = b.h > 120;
          if (s === 2) {
            g.shadowColor = n.c;
            g.shadowBlur = 22;
          }
          g.fillStyle = big ? '#fff' : n.c;
          G.rr(g, x0, y0, b.w, b.h, n.shape === 'leaf' ? 110 : 18);
          g.fill();
          g.shadowBlur = 0;
          if (big) {
            g.strokeStyle = n.c;
            g.lineWidth = 4;
            g.stroke();
            if (n.shape === 'leaf') {
              g.save();
              g.clip();
              g.fillStyle = 'rgba(29,154,87,.1)';
              g.fillRect(x0, y0, b.w, b.h);
              for (var q = 0; q < 5; q++)
                ell(
                  g,
                  x0 + 60 + (q % 3) * 84,
                  y0 + 150 + Math.floor(q / 3) * 52,
                  30,
                  13,
                  0.3 * (q - 2),
                  'rgba(29,154,87,.32)',
                );
              g.restore();
            }
          }
          G.text(g, n.t, n.x, big ? y0 + 42 : n.y - (n.s ? 10 : 0) + 1, {
            size: big ? 28 : 24,
            bold: 1,
            c: big ? n.c : '#fff',
            align: 'center',
            base: 'middle',
          });
          if (n.s)
            G.text(g, n.s, n.x, big ? y0 + 74 : n.y + 20, {
              size: 16,
              c: big ? '#5c5c5a' : 'rgba(255,255,255,.9)',
              align: 'center',
              base: 'middle',
            });
          if (big && n.lines.length && s)
            n.lines.forEach(function (ln, q) {
              var head = /[:：]$/.test(ln);
              G.text(g, ln, x0 + 18, y0 + 122 + q * 34, {
                size: head ? 16 : 17,
                c: head ? '#9a9a97' : '#171717',
                bold: head ? 0 : 1,
              });
            });
        }
        g.globalAlpha = 1;
      });
      var cur = F.steps[st.i];
      if (F.formula && cur && cur.formula)
        G.text(g, F.formula, 500, 578, { size: 23, bold: 1, align: 'center', c: '#171717', bg: '#fdf3df' });
      g.restore();
    };
    function draw() {
      list.innerHTML = F.steps
        .map(function (s, q) {
          return (
            '<button type="button" data-i="' +
            q +
            '" class="' +
            (q === st.i ? 'on' : q < st.i ? 'done' : '') +
            '"><i>' +
            (q + 1) +
            '</i><div><b>' +
            CW.rich(s.t) +
            '</b>' +
            (q === st.i ? '<span>' + CW.rich(s.d) + '</span>' : '') +
            '</div></button>'
          );
        })
        .join('');
      prevB.disabled = st.i <= 0;
      nextB.disabled = st.i >= N - 1;
      cv.paint();
    }
    var prevB = CW.btn(ctl, CW.ICO.prev + '<span>上一步</span>', function () {
        st.i = Math.max(0, st.i - 1);
        draw();
      }),
      nextB = CW.btn(
        ctl,
        '<span>下一步</span>' + CW.ICO.next,
        function () {
          st.i = Math.min(N - 1, st.i + 1);
          draw();
        },
        'pri',
      );
    CW.on(env, list, 'click', function (e) {
      var b = e.target.closest('button');
      if (b) {
        st.i = +b.getAttribute('data-i');
        draw();
      }
    });
    CW.loop(
      env,
      function (dt) {
        T += dt;
        cv.paint();
      },
      true,
    );
    if (env.edit) st.i = N - 1;
    draw();
  }
  /* 分阶段的图片 */
  function stagePage(host, p, env) {
    var S = p.stages,
      N = S.length,
      st = { i: 0, run: false };
    if (!N) {
      host.innerHTML = '<div class="cw-empty">还没有阶段</div>';
      return;
    }
    var w = el(
      'div',
      'cw-stg',
      '<div class="cw-panel cw-stg-main"><div class="cw-stg-pic"></div><div class="cw-stg-cap"></div></div><div class="cw-panel cw-stg-side"><div class="cw-stg-list cw-scroll"></div><div class="cw-row cw-flow-ctl"></div></div>',
      host,
    );
    var pic = w.querySelector('.cw-stg-pic'),
      cap = w.querySelector('.cw-stg-cap'),
      list = w.querySelector('.cw-stg-list'),
      ctl = w.querySelector('.cw-flow-ctl');
    function draw() {
      var x = S[st.i],
        u = x.img ? env.asset(x.img) : '';
      pic.innerHTML = u
        ? '<img src="' +
          E(u) +
          '" alt="" draggable="false">' +
          (x.ai ? '<span class="cw-ai">示意图 · AI 生成</span>' : '')
        : '<div class="cw-stg-0" style="background:' +
          CW.PAL[st.i % CW.PAL.length] +
          '"><b>' +
          (st.i + 1) +
          '</b><span>' +
          E(x.n) +
          '</span></div>';
      cap.innerHTML = '<b>' + (st.i + 1) + ' / ' + N + '　' + E(x.n) + '</b>' + CW.rich(x.d);
      list.innerHTML = S.map(function (s, q) {
        return (
          '<button type="button" data-i="' +
          q +
          '" class="' +
          (q === st.i ? 'on' : q < st.i ? 'done' : '') +
          '"><i>' +
          (q + 1) +
          '</i><div><b>' +
          E(s.n) +
          '</b></div></button>'
        );
      }).join('');
      prevB.disabled = st.i <= 0;
      nextB.disabled = st.i >= N - 1;
    }
    var prevB = CW.btn(ctl, CW.ICO.prev + '<span>上一步</span>', function () {
        st.i = Math.max(0, st.i - 1);
        draw();
      }),
      nextB = CW.btn(
        ctl,
        '<span>下一步</span>' + CW.ICO.next,
        function () {
          st.i = Math.min(N - 1, st.i + 1);
          draw();
        },
        'pri',
      );
    var autoB = CW.btn(ctl, CW.ICO.play + '<span>连着放</span>', function () {
      st.run = !st.run;
      autoB.innerHTML =
        (st.run ? CW.ICO.pause : CW.ICO.play) + '<span>' + (st.run ? '停' : '连着放') + '</span>';
      if (st.run && st.i >= N - 1) {
        st.i = 0;
        draw();
      }
    });
    CW.every(env, 3200, function () {
      if (!st.run) return;
      if (st.i >= N - 1) {
        st.run = false;
        autoB.innerHTML = CW.ICO.play + '<span>连着放</span>';
        return;
      }
      st.i++;
      draw();
    });
    CW.on(env, list, 'click', function (e) {
      var b = e.target.closest('button');
      if (b) {
        st.i = +b.getAttribute('data-i');
        draw();
      }
    });
    draw();
  }
  CW.def('process', {
    name: '过程动画',
    sub: ['生物', '地理', '化学', '通用'],
    ico: '程',
    desc: '有丝分裂、光合作用这类过程，一步一步动起来',
    imgStyle: '教科书风格的科学示意插画，线条清楚，颜色干净，浅色背景，画面里不要出现任何文字',
    imgSize: '4:3',
    ai: '三种写法选一种：① 内置动画 {"kind":"mitosis"}（有丝分裂）、{"kind":"photo"}（光合作用，初中）、{"kind":"photo2"}（光反应和暗反应，高中）；② 分阶段图片 {"kind":"stages","stages":[{"n":"阶段名","d":"这个阶段发生了什么","imgPrompt":"这个阶段的画面描述"}]}（3–6 个阶段）；③ 流程图 {"kind":"flow","flow":{"formula":"总结的式子（选填）","nodes":[{"id":"a","x":120,"y":300,"t":"名称","s":"小字说明","c":"blue"}],"links":[{"a":"a","b":"b","t":"线上的字"}],"steps":[{"t":"这一步的标题","d":"讲解","on":["a","b","a>b"]}]}}（画布 1000×600，x、y 是节点中心；on 里写这一步要点亮的节点 id 和连线「起点>终点」）。都可以加 "qs":[{"q":"问题","a":"参考答案"}]',
    fields: [
      {
        k: 'kind',
        l: '哪一种',
        t: 'sel',
        opts: [
          ['mitosis', '内置：有丝分裂'],
          ['photo', '内置：光合作用（初中）'],
          ['photo2', '内置：光反应和暗反应（高中）'],
          ['stages', '分阶段图片'],
          ['flow', '自己编的流程图'],
        ],
      },
      {
        k: 'stages',
        l: '阶段（选「分阶段图片」时用）',
        t: 'list',
        row: 'n',
        add: '加一个阶段',
        max: 10,
        of: [
          { k: 'n', l: '阶段名', t: 'text' },
          { k: 'd', l: '发生了什么', t: 'area', rows: 2 },
          {
            k: 'img',
            l: '图片',
            t: 'img',
            alt: function (o) {
              return o.n + '：' + o.d;
            },
          },
          { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 2 },
        ],
      },
      { k: 'flow', l: '流程图数据（选「自己编的流程图」时用，一般让 AI 写）', t: 'json' },
      QF,
    ],
    presets: [
      {
        name: '有丝分裂',
        sub: ['生物'],
        desc: '间、前、中、后、末，染色体和 DNA 数量跟着变',
        title: '细胞的有丝分裂',
        p: {
          kind: 'mitosis',
          qs: [
            {
              q: '观察染色体的形态和数目，最好选哪个时期？为什么？',
              a: '中期。这时染色体的着丝粒排列在赤道板上，形态比较稳定、数目比较清晰。',
            },
            {
              q: '染色体数目加倍发生在哪个时期？核 DNA 数目加倍呢？',
              a: '染色体数目在后期加倍（着丝粒分裂）；核 DNA 在间期加倍（DNA 复制）。',
            },
            {
              q: '动物细胞和植物细胞的有丝分裂，主要有哪两点不同？',
              a: '一是前期纺锤体的来源：植物由细胞两极发出纺锤丝，动物由中心粒周围发出星射线；二是末期细胞质的分裂方式：植物形成细胞板，动物是细胞膜向内凹陷缢裂。',
            },
          ],
        },
      },
      {
        name: '光合作用（初中）',
        sub: ['生物'],
        desc: '场所、条件、原料、产物，分步点亮',
        title: '光合作用',
        p: {
          kind: 'photo',
          qs: [
            {
              q: '光合作用的原料、产物、条件、场所分别是什么？',
              a: '原料：二氧化碳和水；产物：有机物（淀粉）和氧气；条件：光；场所：叶绿体。',
            },
            {
              q: '「绿叶在光下制造有机物」的实验里，为什么要先把天竺葵放在黑暗处一昼夜？',
              a: '让叶片里原有的淀粉运走或消耗掉，这样后来检验到的淀粉，只能是实验过程中新制造的。',
            },
          ],
        },
      },
      {
        name: '光反应和暗反应（高中）',
        sub: ['生物'],
        desc: '两个阶段的场所、物质变化和联系',
        title: '光合作用的过程',
        p: {
          kind: 'photo2',
          qs: [
            {
              q: '突然停止光照，短时间内叶绿体里 C₃ 和 C₅ 的含量怎样变化？',
              a: '光反应停止，ATP 和 NADPH 减少，C₃ 的还原受阻而 CO₂ 的固定仍在进行，所以 C₃ 增多、C₅ 减少。',
            },
            {
              q: '光反应和暗反应是什么关系？',
              a: '光反应为暗反应提供 ATP 和 NADPH，暗反应为光反应提供 ADP、Pi 和 NADP⁺，两者紧密联系、缺一不可。',
            },
          ],
        },
      },
      {
        name: '种子的萌发（分阶段图片）',
        sub: ['生物'],
        desc: '配上图片（上传或 AI 生成）就是一组过程图',
        title: '种子萌发的过程',
        p: {
          kind: 'stages',
          stages: [
            {
              n: '吸水膨胀',
              d: '种子吸收水分，体积胀大，种皮变软；子叶或胚乳里的营养物质开始转运给胚。',
              imgPrompt: '一粒菜豆种子在湿润的土壤里吸水膨胀，剖面示意',
            },
            {
              n: '胚根突破种皮',
              d: '**胚根**最先发育，突破种皮，向下生长，形成根。',
              imgPrompt: '菜豆种子的胚根突破种皮向下生长，剖面示意',
            },
            {
              n: '胚轴伸长',
              d: '**胚轴**伸长，把子叶和胚芽顶出土面。',
              imgPrompt: '菜豆幼苗的胚轴弯曲着伸长，把子叶顶出土面',
            },
            {
              n: '长出茎和叶',
              d: '**胚芽**发育成茎和叶，幼苗开始进行光合作用，能够独立生活。',
              imgPrompt: '菜豆幼苗长出两片真叶，根系在土壤里伸展',
            },
          ],
          qs: [{ q: '种子萌发时，最先突破种皮的是什么？它发育成什么？', a: '胚根，发育成根。' }],
        },
      },
      {
        name: '鸟的双重呼吸',
        sub: ['生物'],
        desc: '吸气、呼气各走一遍：每呼吸一次，气体两次经过肺',
        title: '鸟的双重呼吸',
        p: {
          kind: 'flow',
          flow: {
            formula: '每呼吸一次，气体两次经过肺，在肺里进行两次气体交换',
            nodes: [
              { id: 'air', x: 96, y: 300, t: '外界的空气', s: '含氧多', c: 'blue' },
              { id: 'tr', x: 304, y: 300, t: '气管', s: '气体的通道', c: '#7a7a77' },
              { id: 'lung', x: 540, y: 300, w: 210, h: 170, t: '肺', s: '气体交换的场所', c: 'red' },
              { id: 'sac', x: 888, y: 300, w: 180, h: 150, t: '气囊', s: '暂时储存空气', c: 'teal' },
            ],
            links: [
              { a: 'air', b: 'tr', t: '吸气', c: 'blue', dy: -34 },
              { a: 'tr', b: 'lung', c: 'blue', dy: -34 },
              { a: 'lung', b: 'sac', t: '存进气囊', c: 'blue', dy: -34 },
              { a: 'sac', b: 'lung', t: '回到肺里', c: 'amber', dy: 34 },
              { a: 'lung', b: 'tr', c: 'amber', dy: 34 },
              { a: 'tr', b: 'air', t: '呼气', c: 'amber', dy: 34 },
            ],
            steps: [
              {
                t: '吸气',
                d: '空气经过气管进入**肺**，在肺里进行**第一次气体交换**；同时有一部分空气穿过肺，进入**气囊**暂时储存起来。',
                on: ['air', 'tr', 'lung', 'sac', 'air>tr', 'tr>lung', 'lung>sac'],
              },
              {
                t: '呼气',
                d: '气囊里储存的空气又回到**肺**，在肺里进行**第二次气体交换**，然后经过气管排出体外。',
                on: ['sac', 'lung', 'tr', 'air', 'sac>lung', 'lung>tr', 'tr>air'],
              },
              {
                t: '小结',
                d: '鸟每呼吸一次，气体**两次**经过肺，在肺里进行两次气体交换，这种特有的呼吸方式叫**双重呼吸**，它提高了气体交换的效率。气囊本身不能进行气体交换，只是**辅助呼吸**。',
                on: [],
                formula: 1,
              },
            ],
          },
          qs: [
            {
              q: '双重呼吸对鸟的飞行有什么意义？',
              a: '飞行要消耗大量的能量，需要充足的氧气。双重呼吸提高了气体交换的效率，保证飞行时氧气的供应。',
            },
            {
              q: '气囊除了辅助呼吸，还有什么作用？',
              a: '减轻身体的比重；减少飞行时内脏器官之间的摩擦；散发飞行时产生的大量热量。',
            },
          ],
        },
      },
      {
        name: '水循环',
        sub: ['地理'],
        desc: '海陆间循环的六个环节，一步一步点亮',
        title: '水循环的过程',
        p: {
          kind: 'flow',
          flow: {
            formula: '蒸发 → 水汽输送 → 降水 → 地表径流、下渗、地下径流',
            nodes: [
              { id: 'sea', x: 190, y: 470, w: 250, h: 110, t: '海洋', s: '水的大本营', c: 'blue' },
              { id: 'air1', x: 190, y: 120, t: '海洋上空', s: '水汽', c: 'teal' },
              { id: 'air2', x: 790, y: 120, t: '陆地上空', s: '云', c: 'teal' },
              { id: 'land', x: 790, y: 310, w: 250, h: 96, t: '陆地表面', s: '河流、湖泊、植被', c: 'green' },
              { id: 'gw', x: 790, y: 535, t: '地下', s: '地下水', c: 'amber' },
            ],
            links: [
              { a: 'sea', b: 'air1', t: '蒸发', c: 'teal' },
              { a: 'air1', b: 'air2', t: '水汽输送', c: 'teal' },
              { a: 'air2', b: 'land', t: '降水', c: 'blue' },
              { a: 'land', b: 'sea', t: '地表径流', c: 'blue' },
              { a: 'land', b: 'gw', t: '下渗', c: 'amber' },
              { a: 'gw', b: 'sea', t: '地下径流', c: 'amber' },
            ],
            steps: [
              {
                t: '蒸发',
                d: '海洋表面的水在太阳辐射下**蒸发**，变成水汽进入大气。陆地上的水体蒸发、植物蒸腾，也向大气输送水汽。',
                on: ['sea', 'air1', 'sea>air1'],
              },
              {
                t: '水汽输送',
                d: '海洋上空的水汽被气流带到陆地上空，这个环节叫**水汽输送**。',
                on: ['air2', 'air1>air2'],
              },
              {
                t: '降水',
                d: '水汽在一定条件下凝结，以雨、雪等形式落到地面，这就是**降水**。',
                on: ['land', 'air2>land'],
              },
              {
                t: '地表径流和下渗',
                d: '落到地面的水，一部分沿着地表流动，形成**地表径流**；一部分**下渗**到地下，成为地下水。',
                on: ['land>sea', 'gw', 'land>gw'],
              },
              {
                t: '地下径流',
                d: '地下水也在缓慢地流动，形成**地下径流**。地表径流和地下径流最终把水送回海洋。',
                on: ['gw>sea'],
              },
              {
                t: '小结',
                d: '水在海洋和陆地之间循环往复，叫**海陆间循环**，它使陆地上的淡水不断得到补充和更新。水循环还有**陆地内循环**、**海上内循环**两种类型。',
                on: [],
                formula: 1,
              },
            ],
          },
          qs: [
            {
              q: '修水库、跨流域调水，主要改变了水循环的哪个环节？',
              a: '地表径流。人类活动对水循环影响最大的环节就是地表径流。',
            },
            {
              q: '城市的路面硬化以后，下暴雨容易内涝，和哪个环节有关？',
              a: '下渗减少，地表径流增加，雨水来不及排走。铺透水砖、建「海绵城市」，就是为了增加下渗。',
            },
          ],
        },
      },
      {
        name: '粗盐中难溶性杂质的去除',
        sub: ['化学'],
        desc: '溶解、过滤、蒸发、计算产率，每一步玻璃棒起什么作用',
        title: '粗盐中难溶性杂质的去除',
        p: {
          kind: 'flow',
          flow: {
            formula: '溶解 → 过滤 → 蒸发 → 计算产率（玻璃棒：搅拌 · 引流 · 搅拌 · 转移）',
            nodes: [
              { id: 'w', x: 100, y: 290, w: 140, h: 96, t: '称量', s: '托盘天平', c: '#7a7a77' },
              { id: 'd', x: 300, y: 290, w: 140, h: 96, t: '溶解', s: '烧杯、玻璃棒', c: 'blue' },
              { id: 'f', x: 500, y: 290, w: 140, h: 96, t: '过滤', s: '漏斗、滤纸', c: 'teal' },
              { id: 'e', x: 700, y: 290, w: 140, h: 96, t: '蒸发', s: '蒸发皿、酒精灯', c: 'amber' },
              { id: 'c', x: 900, y: 290, w: 140, h: 96, t: '计算产率', s: '称量精盐', c: 'green' },
            ],
            links: [
              { a: 'w', b: 'd' },
              { a: 'd', b: 'f' },
              { a: 'f', b: 'e' },
              { a: 'e', b: 'c' },
            ],
            steps: [
              {
                t: '溶解',
                d: '用托盘天平称取粗盐，放进烧杯里加水溶解。**玻璃棒的作用**：搅拌，加快溶解。',
                on: ['w', 'd', 'w>d'],
              },
              {
                t: '过滤',
                d: '把不溶于水的泥沙等杂质除去，操作要点是「**一贴、二低、三靠**」。**玻璃棒的作用**：引流。',
                on: ['f', 'd>f'],
              },
              {
                t: '蒸发',
                d: '把滤液倒进蒸发皿，用酒精灯加热。**玻璃棒的作用**：搅拌，防止局部温度过高造成液滴飞溅。蒸发皿里出现**较多固体**时停止加热，利用余热把水蒸干。',
                on: ['e', 'f>e'],
              },
              {
                t: '计算产率',
                d: '把精盐转移到纸上称量：产率 = 精盐的质量 ÷ 溶解的粗盐的质量 × 100%。**玻璃棒的作用**：转移固体。',
                on: ['c', 'e>c'],
                formula: 1,
              },
            ],
          },
          qs: [
            {
              q: '过滤以后滤液还是浑浊的，可能是什么原因？',
              a: '滤纸破了；漏斗里的液面高过了滤纸的边缘；接滤液的烧杯不干净。',
            },
            {
              q: '这样得到的精盐是纯净物吗？',
              a: '不是。过滤只能除去难溶性杂质，精盐里还有氯化镁、氯化钙等可溶性杂质。',
            },
          ],
        },
      },
      {
        name: '科学探究的一般过程',
        sub: ['通用'],
        desc: '流程图的例子：六个环节一步一步点亮，内容可以整个换掉',
        title: '科学探究的一般过程',
        p: {
          kind: 'flow',
          flow: {
            formula: '提出问题 → 作出假设 → 制定计划 → 实施计划 → 得出结论 → 表达和交流',
            nodes: [
              { id: 'a', x: 170, y: 170, t: '提出问题', s: '从观察里来', c: 'blue' },
              { id: 'b', x: 500, y: 170, t: '作出假设', s: '有依据的猜想', c: 'violet' },
              { id: 'c', x: 830, y: 170, t: '制定计划', s: '变量、对照、步骤', c: 'teal' },
              { id: 'd', x: 830, y: 430, t: '实施计划', s: '动手做，如实记录', c: 'amber' },
              { id: 'e', x: 500, y: 430, t: '得出结论', s: '分析数据', c: 'green' },
              { id: 'f', x: 170, y: 430, t: '表达和交流', s: '写报告，互相质疑', c: 'red' },
            ],
            links: [
              { a: 'a', b: 'b' },
              { a: 'b', b: 'c' },
              { a: 'c', b: 'd' },
              { a: 'd', b: 'e' },
              { a: 'e', b: 'f' },
            ],
            steps: [
              {
                t: '提出问题',
                d: '从生活、实验的观察里发现问题，把它说清楚：**问的是什么和什么的关系**。',
                on: ['a'],
              },
              {
                t: '作出假设',
                d: '根据已有的知识和经验，对问题的答案作出**有依据的猜想**。',
                on: ['b', 'a>b'],
              },
              {
                t: '制定计划',
                d: '想清楚要改变哪一个量、哪些量保持不变，设置**对照**，写出步骤，准备材料。',
                on: ['c', 'b>c'],
              },
              {
                t: '实施计划',
                d: '按计划去做，**如实记录**看到的现象和数据；一次不够，就多做几次。',
                on: ['d', 'c>d'],
              },
              {
                t: '得出结论',
                d: '整理、分析数据，看结果**支持不支持假设**；不支持也是有价值的发现。',
                on: ['e', 'd>e'],
              },
              {
                t: '表达和交流',
                d: '把探究的过程和结论写出来、讲出来，听听别人的疑问和建议。',
                on: ['f', 'e>f'],
                formula: 1,
              },
            ],
          },
        },
      },
    ],
    norm: function (p) {
      var kind = /^(mitosis|photo|photo2|stages|flow)$/.test(p.kind)
          ? p.kind
          : CW.arr(p.stages).length
            ? 'stages'
            : p.flow
              ? 'flow'
              : 'mitosis',
        flow = null;
      if (kind === 'photo' || kind === 'photo2') flow = normFlow(FLOW[kind]);
      else if (kind === 'flow') {
        var f = p.flow;
        if (typeof f === 'string') {
          try {
            f = JSON.parse(f);
          } catch (e) {
            f = null;
          }
        }
        flow = normFlow(f);
      }
      return {
        kind: kind,
        cell: p.cell === 'animal' ? 'animal' : 'plant',
        flow: flow,
        stages: CW.arr(p.stages)
          .map(function (s) {
            s = s || {};
            return {
              n: CW.str(s.n || s.name, 30),
              d: CW.str(s.d || s.desc, 500),
              img: CW.str(s.img),
              ai: !!s.ai,
            };
          })
          .filter(function (s) {
            return s.n;
          })
          .slice(0, 10),
        qs: CW.arr(p.qs).slice(0, 8),
      };
    },
    mount: function (host, p, env) {
      if (p.kind === 'mitosis') mitosis(host, p, env);
      else if (p.kind === 'stages') stagePage(host, p, env);
      else if (p.flow && p.flow.nodes.length && p.flow.steps.length) flowPage(host, p, env);
      else host.innerHTML = '<div class="cw-empty">流程图还没有内容：在编辑器里让 AI 写这一页的流程</div>';
    },
  });

  /* ---------- 遗传模拟 ---------- */
  function gam(gt) {
    return gt.length === 2
      ? [gt.charAt(0), gt.charAt(1)]
      : [
          gt.charAt(0) + gt.charAt(2),
          gt.charAt(0) + gt.charAt(3),
          gt.charAt(1) + gt.charAt(2),
          gt.charAt(1) + gt.charAt(3),
        ];
  }
  function pair(a, b) {
    return a === 'Y' ? b + a : a <= b ? a + b : b + a;
  }
  function zyg(g1, g2) {
    return g1.length === 1
      ? pair(g1, g2)
      : pair(g1.charAt(0), g2.charAt(0)) + pair(g1.charAt(1), g2.charAt(1));
  }
  CW.def('genetics', {
    name: '遗传模拟',
    sub: ['生物'],
    ico: '遗',
    desc: '棋盘法 + 随机抽样：抽得越多，比例越接近 3 : 1',
    ai: '{"mode":"mono（一对相对性状）/ di（两对相对性状）/ sex（生男生女）","gene":"D","dom":"高茎","rec":"矮茎","gene2":"R","dom2":"圆粒","rec2":"皱粒","p1":"Dd","p2":"Dd","qs":[{"q":"问题","a":"参考答案"}]}（di 时 p1、p2 写成 "YyRr" 这样四个字母；sex 时不用写基因）',
    fields: [
      {
        k: 'mode',
        l: '模拟什么',
        t: 'sel',
        opts: [
          ['mono', '一对相对性状'],
          ['di', '两对相对性状'],
          ['sex', '生男生女'],
        ],
      },
      { k: 'gene', l: '基因字母（大写）', t: 'text' },
      { k: 'dom', l: '显性性状', t: 'text' },
      { k: 'rec', l: '隐性性状', t: 'text' },
      { k: 'gene2', l: '第二对：基因字母', t: 'text' },
      { k: 'dom2', l: '第二对：显性性状', t: 'text' },
      { k: 'rec2', l: '第二对：隐性性状', t: 'text' },
      { k: 'p1', l: '亲本 1 的基因型', t: 'text', ph: '如 Dd；两对写 YyRr' },
      { k: 'p2', l: '亲本 2 的基因型', t: 'text' },
      QF,
    ],
    presets: [
      {
        name: '性状分离比的模拟',
        desc: 'Dd × Dd：两个小桶里抓小球',
        title: '性状分离比的模拟实验',
        p: {
          mode: 'mono',
          gene: 'D',
          dom: '高茎',
          rec: '矮茎',
          p1: 'Dd',
          p2: 'Dd',
          qs: [
            {
              q: '只抓 4 次，一定是 3 个显性、1 个隐性吗？抓的次数多了又怎样？',
              a: '不一定。每一次抓取都是随机的，次数少时偏差可能很大；次数越多，统计出来的比例越接近 3 : 1。孟德尔也是统计了大量后代才发现规律的。',
            },
            {
              q: '两个小桶、桶里的小球，各代表什么？',
              a: '两个小桶代表雌、雄生殖器官，小球代表配子；从两个桶里各抓一个小球放在一起，模拟雌雄配子的随机结合。',
            },
          ],
        },
      },
      {
        name: '测交',
        desc: 'Dd × dd：后代 1 : 1',
        title: '对分离现象解释的验证：测交',
        p: {
          mode: 'mono',
          gene: 'D',
          dom: '高茎',
          rec: '矮茎',
          p1: 'Dd',
          p2: 'dd',
          qs: [
            {
              q: '测交后代高茎和矮茎接近 1 : 1，说明了什么？',
              a: '说明 F₁ 产生了数量相等的两种配子（D 和 d），也就是 F₁ 是杂合子 Dd，成对的遗传因子在形成配子时彼此分离。',
            },
          ],
        },
      },
      {
        name: '两对相对性状',
        desc: 'YyRr × YyRr：9 : 3 : 3 : 1',
        title: '两对相对性状的杂交实验',
        p: {
          mode: 'di',
          gene: 'Y',
          dom: '黄色',
          rec: '绿色',
          gene2: 'R',
          dom2: '圆粒',
          rec2: '皱粒',
          p1: 'YyRr',
          p2: 'YyRr',
          qs: [
            {
              q: 'F₂ 的 4 种表型里，哪些是亲本没有的「重组类型」？各占多少？',
              a: '黄色皱粒和绿色圆粒，各占 3/16，合起来占 6/16（3/8）。',
            },
            { q: 'F₁（YyRr）能产生几种配子？比例是多少？', a: '4 种：YR、Yr、yR、yr，比例 1 : 1 : 1 : 1。' },
          ],
        },
      },
      {
        name: '生男生女',
        desc: '精子带 X 还是带 Y，机会均等',
        title: '生男生女机会均等',
        p: {
          mode: 'sex',
          qs: [
            {
              q: '生男生女取决于什么？',
              a: '取决于和卵细胞结合的精子类型：含 X 染色体的精子和卵细胞结合，受精卵（XX）发育成女孩；含 Y 染色体的精子和卵细胞结合，受精卵（XY）发育成男孩。两种精子数量相等、结合机会均等，所以生男生女的机会各占一半。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var mode = /^(di|sex)$/.test(p.mode) ? p.mode : 'mono',
        A = (
          CW.str(p.gene)
            .replace(/[^A-Za-z]/g, '')
            .charAt(0) || 'D'
        ).toUpperCase(),
        B = (
          CW.str(p.gene2)
            .replace(/[^A-Za-z]/g, '')
            .charAt(0) || 'R'
        ).toUpperCase();
      if (B === A) B = A === 'R' ? 'Y' : 'R';
      function gt(s, d) {
        s = CW.str(s).replace(/[^A-Za-z]/g, '');
        var out = '';
        [A, B].slice(0, mode === 'di' ? 2 : 1).forEach(function (L) {
          var u = 0,
            l = 0;
          s.split('').forEach(function (ch) {
            if (ch === L) u++;
            else if (ch === L.toLowerCase()) l++;
          });
          out +=
            u >= 2
              ? L + L
              : u === 1 && l >= 1
                ? L + L.toLowerCase()
                : l >= 2
                  ? L.toLowerCase() + L.toLowerCase()
                  : d.replace(/D/g, L).replace(/d/g, L.toLowerCase());
        });
        return out;
      }
      if (mode === 'sex')
        return {
          mode: mode,
          A: 'X',
          B: '',
          p1: 'XX',
          p2: 'XY',
          dom: '',
          rec: '',
          dom2: '',
          rec2: '',
          qs: CW.arr(p.qs).slice(0, 8),
        };
      return {
        mode: mode,
        A: A,
        B: B,
        p1: gt(p.p1, 'Dd'),
        p2: gt(p.p2, 'Dd'),
        dom: CW.str(p.dom, 10) || '显性',
        rec: CW.str(p.rec, 10) || '隐性',
        dom2: CW.str(p.dom2, 10) || '显性',
        rec2: CW.str(p.rec2, 10) || '隐性',
        qs: CW.arr(p.qs).slice(0, 8),
      };
    },
    mount: function (host, p, env) {
      var sex = p.mode === 'sex',
        di = p.mode === 'di',
        st = { p1: p.p1, p2: p.p2, cnt: {}, n: 0, hist: [], last: null, anim: 0 };
      var L = CW.lab(host, { left: 330, right: 430 }),
        pP = CW.panel(L.left, sex ? '父母' : '亲本'),
        pB = CW.panel(L.left, '抽样', 'cw-fill'),
        pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var W = pM.clientWidth || 800,
        H = pM.clientHeight || 640,
        cv = CW.canvas(pM, W, H, env),
        pS = CW.panel(L.right, '统计', 'cw-fill cw-scroll'),
        pC = CW.panel(L.right, sex ? '男孩所占的比例' : (di ? '双显性' : '显性') + '性状所占的比例');
      function phen(g) {
        if (sex) return g === 'XY' ? '男孩' : '女孩';
        var a = g.indexOf(p.A) >= 0 ? p.dom : p.rec;
        if (!di) return a;
        return a + (g.indexOf(p.B) >= 0 ? p.dom2 : p.rec2);
      }
      function colG(g) {
        if (sex) return g === 'XY' ? C.blue : C.pink;
        var d1 = g.indexOf(p.A) >= 0;
        if (!di) return d1 ? C.green : C.amber;
        var d2 = g.indexOf(p.B) >= 0;
        return d1 && d2 ? C.green : d1 ? C.teal : d2 ? C.amber : C.red;
      }
      function opts() {
        var o = [p.A + p.A, p.A + p.A.toLowerCase(), p.A.toLowerCase() + p.A.toLowerCase()];
        if (!di) return o;
        var o2 = [p.B + p.B, p.B + p.B.toLowerCase(), p.B.toLowerCase() + p.B.toLowerCase()],
          out = [];
        o.forEach(function (x) {
          o2.forEach(function (y) {
            out.push(x + y);
          });
        });
        return out;
      }
      function expect() {
        var g1 = gam(st.p1),
          g2 = gam(st.p2),
          ex = {},
          tot = g1.length * g2.length;
        g1.forEach(function (x) {
          g2.forEach(function (y) {
            var z = zyg(x, y);
            ex[z] = (ex[z] || 0) + 1 / tot;
          });
        });
        return ex;
      }
      function phenEx() {
        var ex = expect(),
          o = {};
        Object.keys(ex).forEach(function (g) {
          var f = phen(g);
          o[f] = (o[f] || 0) + ex[g];
        });
        return o;
      }
      function colP(k) {
        if (sex) return k === '男孩' ? C.blue : C.pink;
        var ex = expect(),
          hit = Object.keys(ex).filter(function (g) {
            return phen(g) === k;
          })[0];
        return hit ? colG(hit) : C.blue;
      }
      function keyP() {
        return sex ? '男孩' : di ? p.dom + p.dom2 : p.dom;
      }
      function reset() {
        st.cnt = {};
        st.n = 0;
        st.hist = [];
        st.last = null;
        upd();
      }
      function one() {
        var g1 = gam(st.p1),
          g2 = gam(st.p2),
          a = g1[Math.floor(Math.random() * g1.length)],
          b = g2[Math.floor(Math.random() * g2.length)],
          z = zyg(a, b);
        st.cnt[z] = (st.cnt[z] || 0) + 1;
        st.n++;
        st.last = { a: a, b: b, z: z };
      }
      function tally() {
        var o = {};
        Object.keys(st.cnt).forEach(function (g) {
          var f = phen(g);
          o[f] = (o[f] || 0) + st.cnt[g];
        });
        return o;
      }
      function draw(times) {
        var left = times,
          per = Math.max(1, Math.ceil(times / 16));
        (function go() {
          for (var q = 0; q < per && left > 0; q++, left--) one();
          var t = tally();
          st.hist.push([st.n, st.n ? ((t[keyP()] || 0) / st.n) * 100 : 0]);
          st.anim = 1;
          upd();
          if (left > 0) CW.after(env, 40, go);
        })();
      }
      if (!sex) {
        var row = function (lab, k) {
          var r = el('div', 'cw-gen-par', '<span>' + lab + '</span>', pP),
            sel = el(
              'select',
              '',
              opts()
                .map(function (o) {
                  return '<option' + (o === st[k] ? ' selected' : '') + '>' + o + '</option>';
                })
                .join(''),
              r,
            );
          sel.onchange = function () {
            st[k] = sel.value;
            reset();
          };
        };
        row('亲本 1（♀）', 'p1');
        row('亲本 2（♂）', 'p2');
        el(
          'div',
          'cw-gen-tr',
          '<i style="background:' +
            C.green +
            '"></i>' +
            E(p.A) +
            '：' +
            E(p.dom) +
            '　<i style="background:' +
            C.amber +
            '"></i>' +
            E(p.A.toLowerCase()) +
            '：' +
            E(p.rec) +
            (di
              ? '<br><i style="background:#9a9a97"></i>' +
                E(p.B) +
                '：' +
                E(p.dom2) +
                '　<i style="background:#9a9a97"></i>' +
                E(p.B.toLowerCase()) +
                '：' +
                E(p.rec2)
              : ''),
          pP,
        );
      } else
        pP.innerHTML =
          '<div class="cw-gen-par"><span>母亲</span><b>XX</b></div><div class="cw-gen-par"><span>父亲</span><b>XY</b></div><div class="cw-gen-tr">卵细胞只有一种：含 X<br>精子有两种：含 X、含 Y，数量相等</div>';
      var br = el('div', 'cw-gen-btns', '', pB);
      CW.btn(
        br,
        '抽 1 次',
        function () {
          draw(1);
        },
        'pri',
      );
      CW.btn(br, '抽 10 次', function () {
        draw(10);
      });
      CW.btn(br, '抽 100 次', function () {
        draw(100);
      });
      CW.btn(br, '抽 1000 次', function () {
        draw(1000);
      });
      CW.btn(br, CW.ICO.reset + '<span>清零</span>', reset);
      var nEl = el('div', 'cw-gen-n', '', pB),
        tbl = el('div', 'cw-gen-tbl', '', pS);
      var plot = CW.plot(pC, pC.clientWidth || 380, 224, env);
      cv.draw = function (g) {
        var g1 = gam(st.p1),
          g2 = gam(st.p2),
          n1 = g1.length,
          n2 = g2.length,
          topH = Math.min(230, H * 0.36),
          by = 32,
          bw = 150,
          bh = topH - 60,
          x1 = W * 0.2,
          x2 = W * 0.8,
          i,
          j;
        /* 两个小桶 */
        [
          [x1, st.p1, g1, sex ? '母亲 XX' : '亲本 1　' + st.p1, sex ? '卵细胞' : '雌配子'],
          [x2, st.p2, g2, sex ? '父亲 XY' : '亲本 2　' + st.p2, sex ? '精子' : '雄配子'],
        ].forEach(function (b, bi) {
          var x = b[0];
          g.fillStyle = '#f1f1ef';
          g.strokeStyle = '#c9c9c6';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(x - bw / 2, by + 26);
          g.lineTo(x - bw / 2 + 14, by + bh);
          g.quadraticCurveTo(x, by + bh + 16, x + bw / 2 - 14, by + bh);
          g.lineTo(x + bw / 2, by + 26);
          g.closePath();
          g.fill();
          g.stroke();
          ell(g, x, by + 26, bw / 2, 12, 0, '#e4e4e1', '#c9c9c6', 3);
          var R = rng(bi * 31 + 5);
          for (i = 0; i < 14; i++) {
            var gm = b[2][i % b[2].length],
              bx = x + (R() - 0.5) * (bw - 52),
              byy = by + 54 + R() * (bh - 76);
            G.dot(
              g,
              bx,
              byy,
              15,
              sex
                ? gm === 'Y'
                  ? C.blue
                  : C.pink
                : gm === gm.toUpperCase()
                  ? C.green
                  : gm === gm.toLowerCase()
                    ? C.amber
                    : C.teal,
              '#fff',
            );
            G.text(g, gm, bx, byy + 1, {
              size: gm.length > 1 ? 12 : 15,
              bold: 1,
              c: '#fff',
              align: 'center',
              base: 'middle',
            });
          }
          G.text(g, b[3], x, by + 4, { size: 19, bold: 1, align: 'center' });
          G.text(
            g,
            b[4] +
              '：' +
              b[2]
                .filter(function (v, q, l) {
                  return l.indexOf(v) === q;
                })
                .join('、'),
            x,
            by + bh + 38,
            { size: 16, c: '#7a7a77', align: 'center' },
          );
        });
        /* 刚抽到的 */
        if (st.last) {
          var lz = st.last,
            mx = W / 2,
            my = by + bh / 2 + 6;
          G.text(g, '这一次抽到', mx, my - 50, { size: 16, c: '#9a9a97', align: 'center' });
          G.text(g, lz.a + ' + ' + lz.b + ' → ' + lz.z, mx, my - 12, { size: 30, bold: 1, align: 'center' });
          G.text(g, phen(lz.z), mx, my + 30, {
            size: 24,
            bold: 1,
            c: colG(lz.z),
            align: 'center',
            bg: '#f6f6f5',
          });
          G.arrow(g, x1 + bw / 2 + 8, my - 22, mx - 110, my - 22, { c: '#c9c9c6', w: 2.5 });
          G.arrow(g, x2 - bw / 2 - 8, my - 22, mx + 110, my - 22, { c: '#c9c9c6', w: 2.5 });
        } else
          G.text(g, '点左边的「抽 1 次」', W / 2, by + bh / 2, { size: 19, c: '#b0b0ad', align: 'center' });
        /* 棋盘 */
        var gy = topH + 48,
          gh = H - gy - 14,
          cell = Math.min((W - 190) / (n2 + 0.8), gh / (n1 + 0.8), 150),
          gw = cell * n2,
          ghh = cell * n1,
          gx = (W - gw) / 2 + cell * 0.35,
          gy0 = gy + cell * 0.75;
        G.text(g, '棋盘法：所有可能的组合', 22, gy - 4, { size: 18, bold: 1 });
        for (j = 0; j < n2; j++) {
          g.fillStyle = '#e8f1fe';
          G.rr(g, gx + j * cell + 3, gy0 - cell * 0.62, cell - 6, cell * 0.56, 10);
          g.fill();
          G.text(g, g2[j], gx + j * cell + cell / 2, gy0 - cell * 0.33, {
            size: Math.min(26, cell * 0.3),
            bold: 1,
            c: '#1f63c7',
            align: 'center',
            base: 'middle',
          });
        }
        for (i = 0; i < n1; i++) {
          g.fillStyle = '#fdeef5';
          G.rr(g, gx - cell * 0.72, gy0 + i * cell + 3, cell * 0.66, cell - 6, 10);
          g.fill();
          G.text(g, g1[i], gx - cell * 0.39, gy0 + i * cell + cell / 2, {
            size: Math.min(26, cell * 0.3),
            bold: 1,
            c: '#b83a78',
            align: 'center',
            base: 'middle',
          });
          for (j = 0; j < n2; j++) {
            var z = zyg(g1[i], g2[j]),
              hit = st.last && st.last.z === z,
              cc = colG(z);
            g.fillStyle = cc;
            g.globalAlpha = hit ? 0.3 : 0.12;
            G.rr(g, gx + j * cell + 3, gy0 + i * cell + 3, cell - 6, cell - 6, 12);
            g.fill();
            g.globalAlpha = 1;
            if (hit) {
              g.strokeStyle = cc;
              g.lineWidth = 3;
              g.stroke();
            }
            G.text(g, z, gx + j * cell + cell / 2, gy0 + i * cell + cell * (di ? 0.5 : 0.4), {
              size: Math.min(30, cell * (di ? 0.21 : 0.3)),
              bold: 1,
              align: 'center',
              base: 'middle',
            });
            if (!di)
              G.text(g, phen(z), gx + j * cell + cell / 2, gy0 + i * cell + cell * 0.72, {
                size: Math.min(18, cell * 0.16),
                c: cc,
                bold: 1,
                align: 'center',
                base: 'middle',
              });
          }
        }
        G.text(g, sex ? '精子' : '♂ 配子', gx + gw + 12, gy0 - cell * 0.33, {
          size: 16,
          c: '#1f63c7',
          base: 'middle',
        });
        G.text(g, sex ? '卵细胞' : '♀ 配子', gx - cell * 0.39, gy0 + ghh + 20, {
          size: 16,
          c: '#b83a78',
          align: 'center',
        });
      };
      function upd() {
        var ex = phenEx(),
          t = tally(),
          keys = Object.keys(ex).sort(function (a, b) {
            return ex[b] - ex[a];
          }),
          min = 1;
        keys.forEach(function (k) {
          min = Math.min(min, ex[k]);
        });
        nEl.innerHTML = '已经抽了 <b>' + st.n + '</b> 次';
        tbl.innerHTML =
          keys
            .map(function (k) {
              var c = t[k] || 0,
                pc = st.n ? (c / st.n) * 100 : 0;
              return (
                '<div class="cw-gen-row"><div class="cw-gen-h"><b>' +
                E(k) +
                '</b><span>' +
                c +
                ' 个　' +
                (st.n ? CW.fx(pc, 1) + '%' : '—') +
                '</span></div><div class="cw-gen-bar"><i style="width:' +
                pc.toFixed(1) +
                '%;background:' +
                colP(k) +
                '"></i><u style="left:' +
                (ex[k] * 100).toFixed(1) +
                '%"></u></div></div>'
              );
            })
            .join('') +
          '<div class="cw-gen-ratio"><span>理论比例</span><b>' +
          keys
            .map(function (k) {
              return CW.trim0(ex[k] / min, 2);
            })
            .join(' : ') +
          '</b></div><div class="cw-gen-ratio"><span>抽到的比例</span><b>' +
          (st.n &&
          keys.every(function (k) {
            return t[k];
          })
            ? keys
                .map(function (k) {
                  return CW.fx(t[k] / t[keys[keys.length - 1]], 2);
                })
                .join(' : ')
            : '—') +
          '</b></div>';
        var kp = keyP(),
          e0 = (ex[kp] || 0) * 100,
          xm = Math.max(20, st.n);
        plot.set({
          xr: [0, xm],
          yr: [0, 100],
          xl: '抽的次数',
          yl: '%',
          series: [{ pts: st.hist.length ? st.hist : [[0, 0]], c: C.blue, name: kp }],
          hl: [{ y: e0, c: C.amber, label: '理论值 ' + CW.trim0(e0, 2) + '%' }],
        });
        cv.paint();
      }
      upd();
    },
  });

  CW.css = CW.css.concat([
    /* 结构标注 */
    '.cw-hs{position:absolute;border-radius:14px}.cw-hs img{width:100%;height:100%;display:block;border-radius:14px;object-fit:contain;background:#fafaf9}.cw-hs canvas{position:absolute;left:0;top:0}',
    '.cw-hs-pins{position:absolute;inset:0}',
    '.cw-pin{position:absolute;width:0;height:0;cursor:pointer}',
    '.cw-pin i{position:absolute;left:-19px;top:-19px;width:38px;height:38px;border-radius:50%;background:#171717;color:#fff;font-style:normal;font-weight:700;font-size:18px;display:grid;place-items:center;box-shadow:0 0 0 4px rgba(255,255,255,.9),0 4px 14px rgba(0,0,0,.3);transition:transform .15s,background .15s}',
    '.cw-pin:hover i{transform:scale(1.14)}.cw-pin.on i{background:#2f7ff0;transform:scale(1.18)}.cw-pin.ok i{background:#1d9a57}.cw-pin.bad i{background:#e5483b;animation:cwShake .4s}',
    '.cw-pin b{position:absolute;left:28px;top:-19px;height:38px;line-height:38px;padding:0 14px;border-radius:999px;background:#fff;box-shadow:0 0 0 1.5px #d9d9d6,0 4px 14px rgba(0,0,0,.14);font-size:19px;white-space:nowrap;animation:cwPop .25s}.cw-pin.lf b{left:auto;right:28px}',
    '.cw-pin.on b{background:#2f7ff0;color:#fff;box-shadow:0 4px 14px rgba(47,127,240,.4)}.cw-pin.ok b{background:#e6f5ec;color:#167a45;box-shadow:0 0 0 1.5px #9dd3b3}',
    '.cw-hs-top{display:flex;align-items:center;justify-content:space-between;gap:10px}',
    '.cw-hs-list{display:flex;flex-direction:column;gap:8px}.cw-stage .cw-hs-list button{display:flex;gap:12px;align-items:flex-start;text-align:left;background:#f6f6f5;border-radius:14px;padding:10px 14px}',
    '.cw-hs-list i{flex:none;width:30px;height:30px;border-radius:50%;background:#171717;color:#fff;font-style:normal;font-weight:700;font-size:15px;display:grid;place-items:center;margin-top:1px}.cw-hs-list button>div>b{font-size:21px;display:block}.cw-hs-list button>div>span{font-size:18px;color:#5c5c5a;line-height:1.55;display:block;margin-top:2px}',
    '.cw-stage .cw-hs-list button.on{background:#e8f1fe;box-shadow:0 0 0 1.5px #a9c9f6 inset}.cw-hs-list button.on i{background:#2f7ff0}',
    '.cw-hs-0{font-size:17px;color:#9a9a97;line-height:1.7}',
    '.cw-hs-ask{text-align:center;padding:26px 0 8px}.cw-hs-ask span{font-size:18px;color:#9a9a97;display:block}.cw-hs-ask b{font-size:54px;display:block;margin:10px 0;line-height:1.25}.cw-hs-ask em{font-style:normal;font-size:19px;color:#c23a2e;min-height:30px;display:block}',
    '.cw-hs-prog{display:flex;gap:7px;justify-content:center;flex-wrap:wrap;margin-top:8px}.cw-hs-prog i{width:15px;height:15px;border-radius:50%;background:#dcdcd9}.cw-hs-prog i.ok{background:#1d9a57}.cw-hs-prog i.on{background:#171717}',
    '.cw-hs-fin{text-align:center;padding:30px 0;display:flex;flex-direction:column;align-items:center;gap:8px}.cw-hs-fin b{font-size:50px;color:#167a45}.cw-hs-fin span{font-size:21px;color:#5c5c5a;margin-bottom:16px}',
    /* 有丝分裂、流程图、阶段图 */
    '.cw-slider.cw-inl{flex:1;margin:0 6px;min-width:200px}',
    '.cw-mit-tabs{display:grid;grid-template-columns:repeat(5,1fr);gap:6px}.cw-stage .cw-mit-tabs button{background:#fff;border-radius:14px;box-shadow:0 0 0 1px #e6e6e3;padding:9px 2px;text-align:center}.cw-mit-tabs b{display:block;font-size:20px}.cw-mit-tabs span{display:none}',
    '.cw-stage .cw-mit-tabs button.on{background:#171717;color:#fff;box-shadow:none}',
    '.cw-mit-k{font-size:23px;font-weight:700;color:#2f7ff0;margin-bottom:6px}.cw-mit-d{font-size:18.5px;line-height:1.65;color:#333}',
    '.cw-flow-side{display:flex;flex-direction:column;min-height:0}.cw-flow-steps{display:flex;flex-direction:column;gap:8px;flex:1;min-height:0;padding:2px}.cw-stage .cw-flow-steps button,.cw-stage .cw-stg-list button{display:flex;gap:12px;align-items:flex-start;text-align:left;background:#f6f6f5;border-radius:14px;padding:11px 14px;flex:none}',
    '.cw-flow-steps i,.cw-stg-list i{flex:none;width:30px;height:30px;border-radius:50%;background:#c9c9c6;color:#fff;font-style:normal;font-weight:700;font-size:15px;display:grid;place-items:center;margin-top:1px}.cw-flow-steps button>div>b,.cw-stg-list button>div>b{font-size:21px;display:block}.cw-flow-steps button>div>span{font-size:18.5px;color:#333;line-height:1.65;display:block;margin-top:4px}',
    '.cw-stage .cw-flow-steps button.on,.cw-stage .cw-stg-list button.on{background:#e8f1fe;box-shadow:0 0 0 1.5px #a9c9f6 inset}.cw-flow-steps button.on i,.cw-stg-list button.on i{background:#2f7ff0}.cw-flow-steps button.done i,.cw-stg-list button.done i{background:#171717}',
    '.cw-flow-ctl{padding-top:12px;border-top:1px solid #ececea;margin-top:8px}',
    '.cw-stg{display:grid;grid-template-columns:1fr 420px;gap:18px;height:100%}.cw-stg-main{display:flex;flex-direction:column;padding:14px;min-height:0}.cw-stg-pic{flex:1;min-height:0;position:relative;border-radius:14px;overflow:hidden;background:#f1f1ef}.cw-stg-pic img{width:100%;height:100%;object-fit:contain;display:block}',
    '.cw-stg-0{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff}.cw-stg-0 b{font-size:210px;line-height:1;font-weight:800;opacity:.92}.cw-stg-0 span{font-size:40px;font-weight:700;margin-top:6px}',
    '.cw-stg-cap{font-size:23px;line-height:1.6;padding:12px 8px 2px;min-height:98px}.cw-stg-cap>b{display:block;font-size:25px;color:#2f7ff0}',
    '.cw-stg-side{display:flex;flex-direction:column;padding:16px;min-height:0}.cw-stg-list{flex:1;min-height:0;display:flex;flex-direction:column;gap:8px}',
    /* 遗传 */
    '.cw-gen-par{display:flex;align-items:center;justify-content:space-between;gap:10px;margin-bottom:10px;font-size:19px}.cw-gen-par b{font-size:24px}',
    '.cw-stage .cw-gen-par select{height:46px;border-radius:12px;border:1.5px solid #dcdcd9;padding:0 12px;font-size:22px;font-weight:700;background:#fff;min-width:120px}',
    '.cw-gen-tr{font-size:17px;color:#5c5c5a;line-height:1.8;background:#f6f6f5;border-radius:12px;padding:8px 12px}.cw-gen-tr i{display:inline-block;width:12px;height:12px;border-radius:50%;margin-right:6px}',
    '.cw-gen-btns{display:grid;grid-template-columns:1fr 1fr;gap:8px}.cw-gen-btns .cw-btn:first-child{grid-column:1/3}.cw-gen-n{font-size:19px;color:#5c5c5a;margin-top:14px;text-align:center}.cw-gen-n b{font-size:40px;color:#171717;margin:0 6px;font-variant-numeric:tabular-nums}',
    '.cw-gen-row{margin-bottom:10px}.cw-gen-h{display:flex;justify-content:space-between;align-items:baseline;font-size:18px}.cw-gen-h b{font-size:20px}.cw-gen-h span{color:#5c5c5a;font-variant-numeric:tabular-nums}',
    '.cw-gen-bar{position:relative;height:16px;border-radius:8px;background:#eeeeec;margin-top:3px}.cw-gen-bar i{position:absolute;left:0;top:0;bottom:0;border-radius:8px;transition:width .2s}.cw-gen-bar u{position:absolute;top:-4px;bottom:-4px;width:3px;background:#171717;border-radius:2px}',
    '.cw-gen-ratio{display:flex;justify-content:space-between;align-items:baseline;font-size:17px;color:#7a7a77;margin-top:6px}.cw-gen-ratio b{font-size:21px;color:#171717;font-variant-numeric:tabular-nums}',
  ]);
});
