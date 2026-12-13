import { CW_PARTS } from './parts.js';
/* =========================================================
   班级大屏 · 放映内核（第一批：班级荣誉、成绩汇报）：和互动课件共用一个舞台（1600 × 900）和放映器
   规矩同课件内核：会原样写进导出的 HTML，只用 CW.* 和浏览器自带的接口，不能有反引号和 script 的结束标签
   一页 = 一种模板（CW.types 里，名字以 hn- 开头，不进课件的模板馆）；整套共用的信息（班级、考试、画风、背景图）
   放在 p._m 里：{ cls, exam, foot, theme, bg, veil, tone, illus, hide, pg, n }
   ========================================================= */
CW_PARTS.push(function (CW) {
  var H = (CW.hn = { order: [] }),
    E = CW.esc;
  CW.hdef = function (type, d) {
    d.type = type;
    d.bare = true;
    d.honor = true;
    CW.types[type] = d;
    H.order.push(type);
  };

  /* ---------- 画风 ---------- */
  H.THEMES = [
    {
      id: 'water',
      name: '水彩童趣',
      desc: '暖纸色、水彩笔触、小朋友插画，小学最合适',
      illus: 1,
      sw: ['#fbf6ec', '#6aa6e0', '#ec8d7d', '#8cc07a', '#f2c94c'],
    },
    {
      id: 'clean',
      name: '清新简约',
      desc: '白底蓝调，干净利落，初中高中都合适',
      illus: 0,
      sw: ['#f3f6fb', '#2f6fed', '#ef5b7a', '#12a594', '#f59f0b'],
    },
    {
      id: 'red',
      name: '红金喜报',
      desc: '大红配金色，像一张喜报，表彰会用',
      illus: 0,
      sw: ['#b3121b', '#ffd36a', '#fff3d6', '#e2a72b', '#8e0c14'],
    },
    {
      id: 'night',
      name: '深蓝星空',
      desc: '深色底配金色字，投在大屏上最醒目',
      illus: 0,
      sw: ['#0d1b3d', '#ffc94a', '#5ad1ff', '#ff7aa8', '#5be3a0'],
    },
    {
      id: 'ai',
      name: '我的画风',
      desc: '用 AI 生成一张背景，或者上传自己的图',
      illus: 0,
      sw: ['#e9e4f7', '#7a5af5', '#e2569a', '#14b0a6', '#e89a0c'],
    },
  ];
  H.theme = function (id) {
    for (var i = 0; i < H.THEMES.length; i++) if (H.THEMES[i].id === id) return H.THEMES[i];
    return H.THEMES[0];
  };
  H.meta = function (p) {
    var m = p && p._m && typeof p._m === 'object' ? p._m : {};
    var th = H.theme(m.theme),
      o = {
        cls: CW.str(m.cls),
        exam: CW.str(m.exam),
        foot: CW.str(m.foot),
        theme: th.id,
        bg: CW.str(m.bg),
        veil: CW.num(m.veil, 0.25, 0, 0.85),
        tone: m.tone === 'dark' ? 'dark' : 'light',
        hide: !!m.hide,
        pg: +m.pg || 0,
        n: +m.n || 0,
      };
    o.illus = m.illus === undefined ? !!th.illus : !!m.illus;
    return o;
  };

  /* ---------- 小工具 ---------- */
  /* 能数字滚动的数：'258.6' '+9.3' '98%'；'2 / 8' 这种不滚 */
  H.parse = function (v) {
    var s = CW.str(v).trim(),
      m = /^([+\-−]?)(\d+(?:\.\d+)?)(%?)$/.exec(s);
    if (!m) return null;
    return {
      pre: m[1] === '−' ? '-' : m[1],
      v: parseFloat(m[2]),
      dec: (m[2].split('.')[1] || '').length,
      pct: m[3],
    };
  };
  H.num = function (v, unit, cls, d) {
    var s = CW.str(v).trim(),
      x = H.parse(s);
    var b = x
      ? '<b class="hn-cnt" data-to="' +
        x.v +
        '" data-dec="' +
        x.dec +
        '" data-pre="' +
        x.pre +
        '" data-pct="' +
        x.pct +
        '" data-d="' +
        (d || 0) +
        '">' +
        E(s) +
        '</b>'
      : '<b>' + E(s || '—') + '</b>';
    return (
      '<span class="hn-num' +
      (cls ? ' ' + cls : '') +
      '">' +
      b +
      (unit && s ? '<small>' + E(unit) + '</small>' : '') +
      '</span>'
    );
  };
  H.signed = function (v) {
    var x = H.parse(v);
    if (!x) return CW.str(v);
    return (x.pre || (x.v > 0 ? '+' : '')) + CW.str(v).replace(/^[+\-−]/, '');
  };
  H.a = function (i, base) {
    return ' style="--d:' + ((base || 0) + i * 0.12).toFixed(2) + 's"';
  };
  H.k = function (i) {
    return ' hn-k' + (i % 4);
  };
  H.list = function (v, max) {
    return CW.arr(v)
      .filter(function (x) {
        return x && typeof x === 'object';
      })
      .slice(0, max || 20);
  };

  /* ---------- 图标：48 × 48，手绘感的描边 + 两种填色。c = { a 主色, b 辅色, s 描边 } ---------- */
  var IC = {
    trophy:
      '<path d="M14 6.5h20v9.5a10 10 0 0 1-20 0z" fill="A"/><path d="M14 9.5H7.5v2.5a7 7 0 0 0 7.5 7M34 9.5h6.5v2.5a7 7 0 0 1-7.5 7" fill="none"/><path d="M21 26.5h6l1.2 7.5h-8.4z" fill="A"/><rect x="14.5" y="34" width="19" height="7.5" rx="2" fill="B"/><path d="M24 9.6l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" fill="#fff" stroke="none"/>',
    medal:
      '<path d="M16 5l6 13M32 5l-6 13" fill="none"/><path d="M14.5 4.5h6l5 11h-6zM33.5 4.5h-6l-5 11h6z" fill="B"/><circle cx="24" cy="29" r="12" fill="A"/><circle cx="24" cy="29" r="8" fill="none" opacity=".55"/><path d="M24 23.2l1.8 3.6 4 .6-2.9 2.8.7 4-3.6-1.9-3.6 1.9.7-4-2.9-2.8 4-.6z" fill="#fff" stroke="none"/>',
    crown:
      '<path d="M7 17l8.5 8L24 11l8.5 14L41 17l-3.5 19h-27z" fill="A"/><path d="M10.5 36h27v5h-27z" fill="B"/><circle cx="7" cy="16" r="2.6" fill="B"/><circle cx="24" cy="10" r="2.6" fill="B"/><circle cx="41" cy="16" r="2.6" fill="B"/><circle cx="24" cy="28" r="3" fill="#fff" stroke="none"/>',
    book: '<path d="M5 12c7-3 13-2 19 3v26c-6-5-12-6-19-3z" fill="#fff"/><path d="M43 12c-7-3-13-2-19 3v26c6-5 12-6 19-3z" fill="#fff"/><path d="M5 12v26M43 12v26" fill="none"/><path d="M9.5 18c3.5-1 7-.6 10 1.2M9.5 24c3.5-1 7-.6 10 1.2M28.5 19.2c3-1.8 6.5-2.2 10-1.2M28.5 25.2c3-1.8 6.5-2.2 10-1.2" fill="none" stroke="A"/>',
    up: '<rect x="6" y="30" width="8" height="12" rx="1.5" fill="B"/><rect x="18" y="23" width="8" height="19" rx="1.5" fill="B"/><rect x="30" y="15" width="8" height="27" rx="1.5" fill="B"/><path d="M6 22l12-9 7 5 14-12" fill="none" stroke="A" stroke-width="3.2"/><path d="M32 6h7.5v7.5" fill="none" stroke="A" stroke-width="3.2"/>',
    sprout:
      '<path d="M24 40V22" fill="none"/><path d="M24 24c-1-8-7-12-16-11 0 8 6 12 16 11zM24 21c1-9 7-13 17-12 0 9-7 13-17 12z" fill="A"/><path d="M8 41c5-4 27-4 32 0z" fill="B"/>',
    star: '<path d="M24 5l5.6 11.4 12.6 1.8-9.1 8.9 2.1 12.5L24 33.7l-11.2 5.9 2.1-12.5-9.1-8.9 12.6-1.8z" fill="A"/>',
    people:
      '<circle cx="16" cy="16" r="6" fill="B"/><circle cx="32" cy="16" r="6" fill="B"/><path d="M5 38c0-7 5-12 11-12s11 5 11 12z" fill="A"/><path d="M21 38c0-7 5-12 11-12s11 5 11 12z" fill="A"/>',
    pencil:
      '<path d="M31 7l10 10-22 22-11.5 2.5L10 30z" fill="A"/><path d="M31 7l10 10M10 30l8 8" fill="none"/><path d="M8 34.5l-1 6.5 6.5-1z" fill="B"/>',
    target:
      '<circle cx="24" cy="24" r="17" fill="#fff"/><circle cx="24" cy="24" r="11" fill="B"/><circle cx="24" cy="24" r="5" fill="A"/><path d="M24 24l15-15M33 8h6v6" fill="none"/>',
    flag: '<path d="M11 43V6" fill="none"/><path d="M11 8c8-4 14 4 26 0v17c-12 4-18-4-26 0z" fill="A"/>',
    clock:
      '<circle cx="24" cy="25" r="16" fill="#fff"/><path d="M24 15v10l7 4" fill="none" stroke="A" stroke-width="3"/><path d="M12 9l-4 4M36 9l4 4" fill="none"/>',
    bulb: '<path d="M24 6a12 12 0 0 0-7 21.8V33h14v-5.2A12 12 0 0 0 24 6z" fill="A"/><path d="M18 37h12M19.5 41.5h9" fill="none"/><path d="M24 12v4M18 18l2.5 2M30 18l-2.5 2" fill="none" stroke="#fff"/>',
    hand: '<path d="M16 41c-4-3-7-8-7-13v-6a2.5 2.5 0 0 1 5 0v5V11a2.5 2.5 0 0 1 5 0v13V8a2.5 2.5 0 0 1 5 0v16V10a2.5 2.5 0 0 1 5 0v17l3-5a2.5 2.5 0 0 1 4.3 2.5L33 36c-2 4-5 5-9 5z" fill="A"/>',
    heart:
      '<path d="M24 41S7 31 7 18.5A8.5 8.5 0 0 1 24 14a8.5 8.5 0 0 1 17 4.5C41 31 24 41 24 41z" fill="A"/>',
    chat: '<path d="M8 9h32a3 3 0 0 1 3 3v17a3 3 0 0 1-3 3H22l-9 8v-8H8a3 3 0 0 1-3-3V12a3 3 0 0 1 3-3z" fill="A"/><path d="M14 18h20M14 24h13" fill="none" stroke="#fff"/>',
    sun: '<circle cx="24" cy="24" r="9" fill="A"/><path d="M24 5v6M24 37v6M5 24h6M37 24h6M10.5 10.5l4.2 4.2M33.3 33.3l4.2 4.2M10.5 37.5l4.2-4.2M33.3 14.7l4.2-4.2" fill="none" stroke="A" stroke-width="3"/>',
    boat: '<path d="M24 6v26M24 8l13 20H24z" fill="A"/><path d="M23 10L12 28h11z" fill="B"/><path d="M6 33h36l-5 8H11z" fill="B"/>',
    rocket:
      '<path d="M24 4c8 6 10 15 8 25H16c-2-10 0-19 8-25z" fill="A"/><circle cx="24" cy="17" r="4" fill="#fff"/><path d="M16 29l-6 8 7-1M32 29l6 8-7-1" fill="B"/><path d="M20 33l4 10 4-10" fill="B"/>',
    abc: '<rect x="5" y="9" width="38" height="30" rx="4" fill="#fff"/><path d="M10 32l5-15 5 15M11.8 27h6.4" fill="none" stroke="A" stroke-width="3"/><path d="M24 17v15h5a4 4 0 0 0 0-8h-5 4.5a3.5 3.5 0 0 0 0-7z" fill="none" stroke="B" stroke-width="2.6"/><path d="M42 20a5 5 0 1 0 0 8" fill="none" stroke="A" stroke-width="2.6" transform="translate(-4 0)"/>',
    ruler:
      '<path d="M6 41L41 6v35z" fill="A"/><path d="M19 36l17-17v17z" fill="#fff"/><path d="M14 33.5l2.5 2.5M20 27.5l2.5 2.5M26 21.5l2.5 2.5M32 15.5l2.5 2.5" fill="none"/>',
    flask:
      '<path d="M19 5h10M20 5v13L8 38a3 3 0 0 0 2.6 4.5h26.8A3 3 0 0 0 40 38L28 18V5" fill="#fff"/><path d="M13 30h22l4.6 8a3 3 0 0 1-2.6 4.5H11a3 3 0 0 1-2.6-4.5z" fill="A"/><circle cx="21" cy="35" r="2" fill="#fff" stroke="none"/><circle cx="28" cy="38" r="1.5" fill="#fff" stroke="none"/>',
    atom: '<ellipse cx="24" cy="24" rx="19" ry="7.5" fill="none" stroke="A" stroke-width="2.6"/><ellipse cx="24" cy="24" rx="19" ry="7.5" fill="none" stroke="A" stroke-width="2.6" transform="rotate(60 24 24)"/><ellipse cx="24" cy="24" rx="19" ry="7.5" fill="none" stroke="A" stroke-width="2.6" transform="rotate(-60 24 24)"/><circle cx="24" cy="24" r="4.5" fill="B"/>',
    globe:
      '<circle cx="24" cy="24" r="17" fill="A"/><path d="M14 13c4 1 6 4 4 7s1 5 4 4 5 3 3 6-1 7 2 7M30 9c-1 4 2 6 5 5s5 2 5 5" fill="none" stroke="#fff" stroke-width="2.2"/><circle cx="24" cy="24" r="17" fill="none"/>',
    leaf: '<path d="M9 39C8 22 18 9 40 8c1 20-10 31-31 31z" fill="A"/><path d="M9 39C17 29 24 22 33 15" fill="none" stroke="#fff" stroke-width="2.2"/>',
    scroll:
      '<path d="M12 8h24v32H12z" fill="#fff"/><path d="M8 8a4 4 0 0 1 8 0v32a4 4 0 0 1-8 0zM32 8a4 4 0 0 1 8 0v32a4 4 0 0 1-8 0z" fill="A"/><path d="M19 16h10M19 22h10M19 28h7" fill="none"/>',
    scale:
      '<path d="M24 6v34M14 41h20M9 12h30" fill="none"/><path d="M9 12L3 26h12zM39 12l-6 14h12z" fill="A"/><path d="M3 26a6 4 0 0 0 12 0zM33 26a6 4 0 0 0 12 0z" fill="B"/>',
    ball: '<circle cx="24" cy="24" r="17" fill="#fff"/><path d="M24 14l7 5-2.7 8h-8.6L17 19z" fill="A"/><path d="M24 7v7M31 19l9-3M28.3 27l5 7M19.7 27l-5 7M17 19l-9-3" fill="none"/>',
    note: '<path d="M18 36V10l20-4v26" fill="none"/><ellipse cx="13" cy="36" rx="6" ry="4.6" fill="A"/><ellipse cx="33" cy="32" rx="6" ry="4.6" fill="A"/><path d="M18 16l20-4" fill="none"/>',
    palette:
      '<path d="M24 6C13 6 5 13 5 23c0 9 7 15 13 15 4 0 4-3 2-5s-1-5 3-5h7c6 0 13-3 13-10C43 11 34 6 24 6z" fill="#fff"/><circle cx="15" cy="20" r="3" fill="A" stroke="none"/><circle cx="23" cy="13" r="3" fill="B" stroke="none"/><circle cx="32" cy="15" r="3" fill="A" stroke="none"/>',
    screen:
      '<rect x="5" y="8" width="38" height="25" rx="3" fill="A"/><path d="M17 41h14M24 33v8" fill="none"/><path d="M12 16h10M12 22h16" fill="none" stroke="#fff"/>',
    lens: '<circle cx="20" cy="20" r="12" fill="#fff"/><circle cx="20" cy="20" r="7" fill="A" opacity=".5"/><path d="M29 29l12 12" fill="none" stroke-width="4"/>',
    spark: '<path d="M24 4v10M24 34v10M4 24h10M34 24h10" fill="none" stroke="A" stroke-width="3.4"/>',
  };
  H.IC = IC;
  H.ico = function (name, c, size, cls) {
    var body = IC[name] || IC.star;
    c = c || {};
    body = body
      .replace(/fill="A"/g, 'fill="' + (c.a || 'var(--c)') + '"')
      .replace(/fill="B"/g, 'fill="' + (c.b || 'var(--cw)') + '"')
      .replace(/stroke="A"/g, 'stroke="' + (c.a || 'var(--c)') + '"')
      .replace(/stroke="B"/g, 'stroke="' + (c.b || 'var(--cw)') + '"');
    return (
      '<svg class="hn-ico' +
      (cls ? ' ' + cls : '') +
      '" viewBox="0 0 48 48" width="' +
      (size || 48) +
      '" height="' +
      (size || 48) +
      '" fill="none" stroke="' +
      (c.s || 'var(--line)') +
      '" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">' +
      body +
      '</svg>'
    );
  };
  /* 学科 → 图标 */
  H.subIco = function (s) {
    s = CW.str(s);
    var t = [
      [/语文|国学|阅读|写作/, 'book'],
      [/数学|奥数/, 'ruler'],
      [/英语|外语|日语|俄语/, 'abc'],
      [/物理/, 'atom'],
      [/化学/, 'flask'],
      [/生物/, 'leaf'],
      [/地理/, 'globe'],
      [/历史/, 'scroll'],
      [/道法|政治|道德|思品/, 'scale'],
      [/科学/, 'lens'],
      [/体育/, 'ball'],
      [/音乐/, 'note'],
      [/美术/, 'palette'],
      [/信息|科技/, 'screen'],
      [/总分|总成绩/, 'trophy'],
    ];
    for (var i = 0; i < t.length; i++) if (t[i][0].test(s)) return t[i][1];
    return 'star';
  };

  /* 大奖杯（没有插画的画风用它当主角） */
  H.trophy = function (w, cls) {
    return (
      '<svg class="hn-trophy' +
      (cls ? ' ' + cls : '') +
      '" viewBox="0 0 320 360" width="' +
      w +
      '" height="' +
      Math.round(w * 1.125) +
      '"><defs><linearGradient id="hnTg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="var(--g1)"/><stop offset=".55" stop-color="var(--g2)"/><stop offset="1" stop-color="var(--g3)"/></linearGradient></defs>' +
      '<g class="hn-rays">' +
      [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]
        .map(function (i) {
          var a = (i * 30 * Math.PI) / 180,
            r1 = 150,
            r2 = 178;
          return (
            '<path d="M' +
            (160 + Math.cos(a) * r1).toFixed(1) +
            ' ' +
            (150 + Math.sin(a) * r1).toFixed(1) +
            'L' +
            (160 + Math.cos(a) * r2).toFixed(1) +
            ' ' +
            (150 + Math.sin(a) * r2).toFixed(1) +
            '" stroke="var(--g2)" stroke-width="8" stroke-linecap="round" opacity=".55"/>'
          );
        })
        .join('') +
      '</g>' +
      '<path d="M82 62H44v34a56 56 0 0 0 58 56M238 62h38v34a56 56 0 0 1-58 56" fill="none" stroke="url(#hnTg)" stroke-width="16" stroke-linecap="round"/>' +
      '<path d="M78 40h164v86a82 82 0 0 1-164 0z" fill="url(#hnTg)"/><path d="M100 54h22v70a60 60 0 0 0 24 46c-28-6-46-28-46-58z" fill="#fff" opacity=".35"/>' +
      '<path d="M160 70l12 24 27 4-19.5 19 4.6 26.6L160 131l-24.1 12.6 4.6-26.6L121 98l27-4z" fill="#fff" opacity=".92"/>' +
      '<path d="M142 206h36l8 48h-52z" fill="url(#hnTg)"/><rect x="96" y="254" width="128" height="52" rx="10" fill="var(--g3)"/><rect x="116" y="266" width="88" height="26" rx="5" fill="var(--g1)" opacity=".6"/></svg>'
    );
  };
  /* 月桂花环：w × h，bow 底下要不要蝴蝶结，one 只画左边一枝（右边那枝用 CSS 翻过来） */
  H.laurel = function (w, h, bow, one) {
    var cx = w / 2,
      cy = h * 0.5,
      R = Math.min(w, h) * 0.42,
      RX = w * 0.42,
      n = 10,
      out = '';
    (one ? [1] : [1, -1]).forEach(function (sg) {
      var stem = '',
        leaves = '';
      for (var i = 0; i < n; i++) {
        var t = i / (n - 1),
          th = ((112 + t * 140) * Math.PI) / 180,
          x = cx + sg * Math.cos(th) * RX,
          y = cy + Math.sin(th) * R;
        var tx = (-sg * Math.sin(th) * RX) / R,
          ty = Math.cos(th),
          phi = (Math.atan2(ty, tx) * 180) / Math.PI,
          L = R * (0.36 - 0.14 * t),
          W2 = L * 0.21;
        stem += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
        [phi - 42 * sg, phi + 38 * sg].forEach(function (ang, j) {
          var rad = (ang * Math.PI) / 180,
            ox = x + Math.cos(rad) * L * 0.5,
            oy = y + Math.sin(rad) * L * 0.5;
          leaves +=
            '<ellipse cx="' +
            ox.toFixed(1) +
            '" cy="' +
            oy.toFixed(1) +
            '" rx="' +
            (L / 2).toFixed(1) +
            '" ry="' +
            W2.toFixed(1) +
            '" transform="rotate(' +
            ang.toFixed(1) +
            ' ' +
            ox.toFixed(1) +
            ' ' +
            oy.toFixed(1) +
            ')" fill="' +
            (j ? 'var(--lf2)' : 'var(--lf1)') +
            '" stroke="var(--lf3)" stroke-width="' +
            Math.max(1, R * 0.01).toFixed(1) +
            '"/>';
        });
        if (i === n - 1) {
          var ex = x + Math.cos((phi * Math.PI) / 180) * L * 0.45,
            ey = y + Math.sin((phi * Math.PI) / 180) * L * 0.45;
          leaves +=
            '<ellipse cx="' +
            ex.toFixed(1) +
            '" cy="' +
            ey.toFixed(1) +
            '" rx="' +
            (L * 0.45).toFixed(1) +
            '" ry="' +
            W2.toFixed(1) +
            '" transform="rotate(' +
            phi.toFixed(1) +
            ' ' +
            ex.toFixed(1) +
            ' ' +
            ey.toFixed(1) +
            ')" fill="var(--lf1)" stroke="var(--lf3)" stroke-width="' +
            Math.max(1, R * 0.01).toFixed(1) +
            '"/>';
        }
      }
      out +=
        '<path d="' +
        stem +
        '" fill="none" stroke="var(--lf3)" stroke-width="' +
        Math.max(1.5, R * 0.022).toFixed(1) +
        '" stroke-linecap="round"/>' +
        leaves;
    });
    if (bow) {
      var by = cy + R * 0.97,
        s = R * 0.17;
      out +=
        '<path d="M' +
        cx +
        ' ' +
        by +
        'l' +
        (-s * 0.9).toFixed(1) +
        ' ' +
        (s * 1.9).toFixed(1) +
        'l' +
        (s * 0.55).toFixed(1) +
        ' ' +
        (-s * 0.25).toFixed(1) +
        'l' +
        (s * 0.25).toFixed(1) +
        ' ' +
        (s * 0.55).toFixed(1) +
        'zM' +
        cx +
        ' ' +
        by +
        'l' +
        (s * 0.9).toFixed(1) +
        ' ' +
        (s * 1.9).toFixed(1) +
        'l' +
        (-s * 0.55).toFixed(1) +
        ' ' +
        (-s * 0.25).toFixed(1) +
        'l' +
        (-s * 0.25).toFixed(1) +
        ' ' +
        (s * 0.55).toFixed(1) +
        'z" fill="var(--bow)" stroke="var(--bow2)" stroke-width="2"/>' +
        '<ellipse cx="' +
        (cx - s * 1.05).toFixed(1) +
        '" cy="' +
        (by - s * 0.15).toFixed(1) +
        '" rx="' +
        (s * 1.05).toFixed(1) +
        '" ry="' +
        (s * 0.6).toFixed(1) +
        '" transform="rotate(-18 ' +
        (cx - s * 1.05).toFixed(1) +
        ' ' +
        (by - s * 0.15).toFixed(1) +
        ')" fill="var(--bow)" stroke="var(--bow2)" stroke-width="2"/>' +
        '<ellipse cx="' +
        (cx + s * 1.05).toFixed(1) +
        '" cy="' +
        (by - s * 0.15).toFixed(1) +
        '" rx="' +
        (s * 1.05).toFixed(1) +
        '" ry="' +
        (s * 0.6).toFixed(1) +
        '" transform="rotate(18 ' +
        (cx + s * 1.05).toFixed(1) +
        ' ' +
        (by - s * 0.15).toFixed(1) +
        ')" fill="var(--bow)" stroke="var(--bow2)" stroke-width="2"/>' +
        '<circle cx="' +
        cx +
        '" cy="' +
        by.toFixed(1) +
        '" r="' +
        (s * 0.42).toFixed(1) +
        '" fill="var(--bow2)"/>';
    }
    return (
      '<svg class="hn-laurel" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" width="' +
      w +
      '" height="' +
      h +
      '">' +
      out +
      '</svg>'
    );
  };
  /* 波浪边的奖章、盾牌 */
  H.scallop = function (s) {
    var c = s / 2,
      R = s * 0.45,
      d = '';
    for (var i = 0; i <= 240; i++) {
      var a = (i / 240) * Math.PI * 2,
        r = R + s * 0.022 * Math.cos(a * 16);
      d += (i ? 'L' : 'M') + (c + Math.cos(a) * r).toFixed(1) + ' ' + (c + Math.sin(a) * r).toFixed(1);
    }
    return (
      '<svg class="hn-shape" viewBox="0 0 ' +
      s +
      ' ' +
      s +
      '"><path d="' +
      d +
      'Z" fill="var(--cw)" stroke="var(--c)" stroke-width="5"/><circle cx="' +
      c +
      '" cy="' +
      c +
      '" r="' +
      (R * 0.86).toFixed(1) +
      '" fill="var(--card)" stroke="var(--c)" stroke-width="3" stroke-dasharray="10 8" opacity=".9"/></svg>'
    );
  };
  H.shield = function (s) {
    return '<svg class="hn-shape" viewBox="0 0 300 330"><path d="M150 14c40 24 80 30 128 24v118c0 88-58 140-128 162C80 296 22 244 22 156V38c48 6 88 0 128-24z" fill="var(--cw)" stroke="var(--c)" stroke-width="6"/><path d="M150 40c32 18 64 24 102 20v96c0 72-46 116-102 134-56-18-102-62-102-134V60c38 4 70-2 102-20z" fill="var(--card)" stroke="var(--c)" stroke-width="3" stroke-dasharray="10 8"/></svg>';
  };
  H.ring = function (s) {
    return '<svg class="hn-shape" viewBox="0 0 300 300"><circle cx="150" cy="150" r="138" fill="var(--cw)" stroke="var(--c)" stroke-width="12"/><circle cx="150" cy="150" r="118" fill="var(--card)" stroke="var(--c)" stroke-width="3" opacity=".9"/></svg>';
  };

  /* ---------- 版面：底图、装饰、左上角班级 / 考试、页脚 ---------- */
  var NOISE =
    'url("data:image/svg+xml;utf8,<svg xmlns=%27http://www.w3.org/2000/svg%27 width=%27260%27 height=%27260%27><filter id=%27n%27><feTurbulence type=%27fractalNoise%27 baseFrequency=%27.8%27 numOctaves=%273%27 stitchTiles=%27stitch%27/><feColorMatrix values=%270 0 0 0 .42 0 0 0 0 .36 0 0 0 0 .26 0 0 0 .5 0%27/></filter><rect width=%27100%25%27 height=%27100%25%27 filter=%27url(%23n)%27/></svg>")';
  var DEFS =
    '<svg class="hn-defs" width="0" height="0" aria-hidden="true"><filter id="hnRough" x="-5%" y="-5%" width="110%" height="110%"><feTurbulence type="fractalNoise" baseFrequency=".03" numOctaves="2" seed="4"/><feDisplacementMap in="SourceGraphic" scale="5"/></filter>' +
    '<filter id="hnWash" x="-10%" y="-30%" width="120%" height="160%"><feTurbulence type="fractalNoise" baseFrequency=".012 .09" numOctaves="3" seed="9" result="t"/><feDisplacementMap in="SourceGraphic" in2="t" scale="16"/><feGaussianBlur stdDeviation=".8"/></filter></svg>';
  H.art = function (env, m, name, style, cls) {
    if (!m.illus) return '';
    var u = env.asset('hn-' + name);
    if (!u) return '';
    return (
      '<img class="hn-art' +
      (cls ? ' ' + cls : '') +
      '" src="' +
      u +
      '" alt="" draggable="false" style="' +
      (style || '') +
      '">'
    );
  };
  /* 画风自带的装饰 */
  H.deco = function (env, m, spots) {
    spots = spots || {};
    var h = '';
    if (m.theme === 'water') {
      if (m.illus && spots.branch !== false)
        h += H.art(env, m, 'branch', 'right:-4px;top:-2px;width:200px', 'hn-float-s');
      if (spots.stars !== false)
        h +=
          '<svg class="hn-dstar" style="left:' +
          (spots.sx || 1200) +
          'px;top:' +
          (spots.sy || 120) +
          'px" viewBox="0 0 48 48" width="34">' +
          IC.star.replace('fill="A"', 'fill="#f6cf4c" stroke="#e3a92a" stroke-width="2"') +
          '</svg>';
    } else if (m.theme === 'clean') {
      h +=
        '<i class="hn-blob" style="left:-160px;top:-180px;width:560px;height:560px;background:radial-gradient(closest-side,rgba(47,111,237,.13),transparent)"></i><i class="hn-blob" style="right:-200px;bottom:-240px;width:720px;height:720px;background:radial-gradient(closest-side,rgba(18,165,148,.11),transparent)"></i><i class="hn-dots"></i>';
    } else if (m.theme === 'red') {
      h +=
        '<i class="hn-frame"></i>' +
        H.cloud('left:40px;bottom:40px;width:220px') +
        H.cloud('right:40px;top:96px;width:200px;transform:scaleX(-1)') +
        '<i class="hn-glowr"></i>';
    } else if (m.theme === 'night') {
      var st = '',
        r = 7;
      for (var i = 0; i < 70; i++) {
        r = (r * 9301 + 49297) % 233280;
        var x = (r / 233280) * 1600;
        r = (r * 9301 + 49297) % 233280;
        var y = (r / 233280) * 900;
        r = (r * 9301 + 49297) % 233280;
        var z = 1 + (r / 233280) * 2.4;
        st +=
          '<circle cx="' +
          x.toFixed(0) +
          '" cy="' +
          y.toFixed(0) +
          '" r="' +
          z.toFixed(1) +
          '" opacity="' +
          (0.25 + (z - 1) / 3).toFixed(2) +
          '"/>';
      }
      h +=
        '<svg class="hn-stars" viewBox="0 0 1600 900" width="1600" height="900"><g fill="#fff">' +
        st +
        '</g></svg><i class="hn-glow" style="left:500px;top:-260px"></i>';
    }
    return '<div class="hn-deco">' + h + '</div>';
  };
  H.cloud = function (style) {
    return (
      '<svg class="hn-cloud" style="' +
      style +
      '" viewBox="0 0 220 90"><path d="M30 70c-18 0-26-22-8-30 2-16 22-22 34-12 8-18 38-20 46 2 14-10 36 0 32 18 22 0 26 22 8 22z" fill="none" stroke="var(--gold)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/><path d="M52 60c6-8 18-8 22 0M96 56c8-10 24-8 26 4" fill="none" stroke="var(--gold)" stroke-width="4" stroke-linecap="round"/></svg>'
    );
  };
  /* 左上角原来有「班级 · 考试」两个小标签，但它们取的是整套的设置，页面上改不了，6.0 起不再显示（封面用自己的「标题上面的小字」） */
  H.top = function () {
    return '';
  };
  H.foot = function (m) {
    return (
      '<div class="hn-foot">' +
      (m.foot ? '<span>' + E(m.foot) + '</span>' : '') +
      (m.n > 1
        ? '<span class="hn-pg">' + ('0' + m.pg).slice(-2) + ' / ' + ('0' + m.n).slice(-2) + '</span>'
        : '') +
      '</div>'
    );
  };
  /* 标题：大字 + 底下一抹水彩；sub 是下面那条小标语 */
  H.head = function (title, sub, o) {
    o = o || {};
    return (
      '<div class="hn-head' +
      (o.cls ? ' ' + o.cls : '') +
      '"' +
      (o.style ? ' style="' + o.style + '"' : '') +
      '><div class="hn-title hn-a"><i class="hn-ray l"></i><span class="hn-tt" data-fit="' +
      (o.fit || 1180) +
      '">' +
      E(title) +
      '<i class="hn-hl"></i></span><i class="hn-ray r"></i></div>' +
      (sub
        ? '<div class="hn-sub hn-a" style="--d:.15s"><span>' + E(sub) + '<i class="hn-hl s"></i></span></div>'
        : '') +
      '</div>'
    );
  };
  H.banner = function (text, cls) {
    return text
      ? '<div class="hn-banner hn-a' +
          (cls ? ' ' + cls : '') +
          '" style="--d:1s"><i class="hn-ray l"></i><span>' +
          E(text) +
          '<i class="hn-hl s"></i></span><i class="hn-ray r"></i></div>'
      : '';
  };

  H.mount = function (host, p, env, type, inner, o) {
    o = o || {};
    var m = H.meta(p),
      still = !!(env.edit || env.thumb || env.still);
    var root = CW.el(
      'div',
      'hn hn-th-' +
        m.theme +
        (m.theme === 'ai' ? ' hn-tone-' + m.tone : '') +
        ' hn-' +
        type +
        (still ? ' hn-still' : '') +
        (m.illus ? ' hn-ill' : ''),
      '',
      host,
    );
    var bg = '';
    if (m.theme === 'ai') {
      var u = env.asset(m.bg);
      bg = u
        ? '<img src="' +
          u +
          '" alt="" draggable="false"><i class="hn-veil" style="opacity:' +
          m.veil +
          '"></i>'
        : '<i class="hn-veil0"></i>';
    }
    root.innerHTML =
      DEFS +
      '<div class="hn-bg">' +
      bg +
      '</div>' +
      H.deco(env, m, o.deco) +
      H.top(m) +
      inner(m) +
      H.foot(m) +
      (o.confetti && !still ? H.confetti() : '');
    H.after(root, env, still);
    return { destroy: function () {} };
  };
  /* 名字太长就把字缩小，别出框；数字从 0 滚上去 */
  H.tw = function (el) {
    var r = document.createRange();
    r.selectNodeContents(el);
    var b = el.getBoundingClientRect(),
      k = el.offsetWidth ? b.width / el.offsetWidth : 1;
    return r.getBoundingClientRect().width / (k || 1);
  };
  H.fit = function (root) {
    Array.prototype.forEach.call(root.querySelectorAll('[data-fit]'), function (el) {
      var max = +el.getAttribute('data-fit'),
        fs = parseFloat(window.getComputedStyle(el).fontSize) || 40,
        n = 0;
      el.style.whiteSpace = 'nowrap';
      while (H.tw(el) > max && fs > 16 && n++ < 40) {
        fs *= 0.93;
        el.style.fontSize = fs.toFixed(1) + 'px';
      }
    });
    /* 标题太长、会压到左上角的班级和考试：整行往右挪一点 */
    var top = root.querySelector('.hn-top'),
      hd = root.querySelector('.hn-head'),
      ti = hd && hd.querySelector('.hn-title');
    if (top && ti && hd.offsetTop + ti.offsetTop < top.offsetTop + top.offsetHeight + 6) {
      var cr = top.offsetLeft + top.offsetWidth + 28,
        w = ti.offsetWidth,
        l = 800 - w / 2;
      if (l < cr)
        hd.style.paddingLeft = Math.min(2 * (cr - l), Math.max(0, 2 * (1570 - (800 + w / 2)))) + 'px';
    }
  };
  H.after = function (root, env, still) {
    H.fit(root);
    if (still) return;
    var cs = Array.prototype.slice.call(root.querySelectorAll('.hn-cnt'));
    if (!cs.length) return;
    var L = CW.loop(
      env,
      function (dt, t) {
        var live = 0;
        cs.forEach(function (el) {
          var d = +el.getAttribute('data-d') || 0,
            to = +el.getAttribute('data-to'),
            dec = +el.getAttribute('data-dec'),
            u = CW.clamp((t - 0.35 - d) / 1.3, 0, 1),
            e = 1 - Math.pow(1 - u, 3);
          if (u < 1) live++;
          el.textContent = el.getAttribute('data-pre') + (to * e).toFixed(dec) + el.getAttribute('data-pct');
        });
        if (!live) L.stop();
      },
      true,
    );
  };
  H.confetti = function () {
    var cols = ['#f2c94c', '#ec8d7d', '#6aa6e0', '#8cc07a', '#e2569a', '#ffffff'],
      h = '',
      r = 11;
    for (var i = 0; i < 46; i++) {
      r = (r * 9301 + 49297) % 233280;
      var x = r / 233280;
      r = (r * 9301 + 49297) % 233280;
      var y = r / 233280;
      h +=
        '<i style="left:' +
        (x * 100).toFixed(1) +
        '%;background:' +
        cols[i % cols.length] +
        ';--d:' +
        (y * 1.4).toFixed(2) +
        's;--r:' +
        Math.round(x * 720 - 360) +
        'deg;--x:' +
        Math.round((y - 0.5) * 160) +
        'px;width:' +
        (10 + (i % 3) * 5) +
        'px;height:' +
        (16 + (i % 4) * 4) +
        'px"></i>';
    }
    return '<div class="hn-conf">' + h + '</div>';
  };
  /* 只表扬、不显示学生分数时，学生的分数都换成空 */
  H.sc = function (m, v) {
    return m.hide ? '' : CW.str(v);
  };

  /* ---------- 样式 ---------- */
  var F = CW.FONT,
    NUMF = (H.NUMF = '"Arial Rounded MT Bold","Segoe UI Black","Arial Black",' + F);
  CW.css.push(
    '.hn{position:absolute;inset:0;overflow:hidden;font-family:' +
      F +
      ';color:var(--ink);-webkit-font-smoothing:antialiased;line-height:1.25}',
    '.hn *{box-sizing:border-box}.hn-defs{position:absolute;width:0;height:0}',
    '.hn-bg{position:absolute;inset:0;background:var(--bg)}.hn-bg::after{content:"";position:absolute;inset:0;background-image:' +
      NOISE +
      ';opacity:var(--grain,0);mix-blend-mode:multiply;pointer-events:none}',
    '.hn-bg img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.hn-veil{position:absolute;inset:0;background:var(--veilc)}.hn-veil0{position:absolute;inset:0;background:linear-gradient(135deg,#efeafc,#fdf1f6)}',
    '.hn-deco{position:absolute;inset:0;pointer-events:none}.hn-deco>*{position:absolute}',
    '.hn-art{position:absolute;pointer-events:none;user-select:none}',
    '.hn-top{position:absolute;left:40px;top:28px;display:flex;gap:14px;z-index:4}',
    '.hn-chip{height:50px;padding:0 24px;border-radius:26px;font-size:25px;font-weight:800;display:flex;align-items:center;background:var(--chip1);color:var(--chipink);letter-spacing:1px;white-space:nowrap}.hn-chip.c2{background:var(--chip2)}',
    '.hn-foot{position:absolute;left:40px;right:40px;bottom:22px;display:flex;align-items:center;font-size:20px;font-weight:600;color:var(--ink2);z-index:4;pointer-events:none}',
    '.hn-pg{margin-left:auto;font-weight:800;font-size:24px;padding:3px 20px;border-radius:22px;background:var(--chip1);color:var(--chipink);font-family:' +
      NUMF +
      '}',
    /* 标题 */
    '.hn-head{position:absolute;left:0;right:0;top:34px;text-align:center;z-index:3}',
    '.hn-title{display:inline-flex;align-items:center;gap:22px;font-size:94px;font-weight:900;letter-spacing:6px;color:var(--ink);line-height:1.12;-webkit-text-stroke:2.5px currentColor;paint-order:stroke fill}',
    '.hn-tt{position:relative;z-index:0;display:inline-block;padding:0 10px}',
    '.hn-hl{position:absolute;left:-26px;right:-26px;bottom:2px;height:42%;z-index:-1;background:var(--hl);border-radius:40px;filter:url(#hnWash);opacity:var(--hlo,.8);-webkit-text-stroke:0}',
    '.hn-hl.s{height:70%;bottom:6%;left:-30px;right:-30px;background:var(--hl2)}',
    '.hn-sub{margin-top:10px;font-size:34px;font-weight:800;letter-spacing:8px;color:var(--ink);-webkit-text-stroke:.6px currentColor}.hn-sub span{position:relative;z-index:0;display:inline-block;padding:4px 30px}',
    '.hn-ray{width:46px;height:56px;flex:none;background:linear-gradient(var(--ray),var(--ray)) 50% 0/7px 22px no-repeat,linear-gradient(var(--ray),var(--ray)) 0 100%/7px 22px no-repeat,linear-gradient(var(--ray),var(--ray)) 100% 100%/7px 22px no-repeat;border-radius:4px;opacity:.9}',
    '.hn-ray.l{transform:rotate(-38deg)}.hn-ray.r{transform:rotate(38deg) scaleX(-1)}',
    '.hn-banner{position:absolute;left:0;right:0;bottom:44px;text-align:center;font-size:40px;font-weight:800;letter-spacing:6px;display:flex;justify-content:center;align-items:center;gap:20px;z-index:3;color:var(--ink);-webkit-text-stroke:.8px currentColor}.hn-banner span{position:relative;z-index:0;padding:8px 40px}.hn-banner .hn-hl{background:var(--hl3)}',
    /* 数字 */
    '.hn-num{display:inline-flex;align-items:baseline;gap:6px;font-family:' +
      NUMF +
      ';color:var(--num);line-height:1;white-space:nowrap}.hn-num b{font-weight:900;letter-spacing:-1px}.hn-num small{font-family:' +
      F +
      ';font-weight:900;font-size:.36em;letter-spacing:0}',
    '.hn-plus{color:var(--plus)}',
    /* 卡片 */
    '.hn-card{position:absolute;border-radius:30px;background:var(--cardbg);z-index:2}.hn-card::before{content:"";position:absolute;inset:0;border-radius:inherit;border:var(--bw,3px) var(--bs,solid) var(--c);opacity:var(--bo,.75);pointer-events:none}',
    '.hn-k0{--c:var(--k0);--cw:var(--k0w);--cd:var(--k0d)}.hn-k1{--c:var(--k1);--cw:var(--k1w);--cd:var(--k1d)}.hn-k2{--c:var(--k2);--cw:var(--k2w);--cd:var(--k2d)}.hn-k3{--c:var(--k3);--cw:var(--k3w);--cd:var(--k3d)}',
    '.hn-wash{position:relative;z-index:0;display:inline-block;padding:2px 24px}.hn-wash::after{content:"";position:absolute;inset:8% -6px 4%;z-index:-1;border-radius:30px;background:var(--cw);filter:url(#hnWash);opacity:.95}',
    '.hn-lbl{font-size:36px;font-weight:800;letter-spacing:3px;color:var(--cink);white-space:nowrap}',
    /* 动画 */
    '@keyframes hnIn{from{opacity:0;transform:translateY(28px) scale(.96)}to{opacity:1;transform:none}}',
    '@keyframes hnPop{0%{opacity:0;transform:scale(.6)}70%{opacity:1;transform:scale(1.06)}100%{transform:scale(1)}}',
    '@keyframes hnFloat{0%,100%{transform:translateY(0)}50%{transform:translateY(-10px)}}',
    '@keyframes hnFloatS{0%,100%{transform:rotate(0)}50%{transform:rotate(-2deg)}}',
    '@keyframes hnFall{0%{transform:translate(0,-60px) rotate(0);opacity:1}100%{transform:translate(var(--x),980px) rotate(var(--r));opacity:.9}}',
    '@keyframes hnSpin{to{transform:rotate(360deg)}}',
    '@keyframes hnShine{0%,60%{transform:translateX(-120%) skewX(-20deg)}100%{transform:translateX(220%) skewX(-20deg)}}',
    '.hn-a{animation:hnIn .7s cubic-bezier(.2,.8,.3,1.15) both;animation-delay:var(--d,0s)}.hn-pop{animation:hnPop .8s cubic-bezier(.2,.8,.3,1.2) both;animation-delay:var(--d,0s)}',
    '.hn-float{animation:hnFloat 4.5s ease-in-out infinite}.hn-float-s{transform-origin:100% 0;animation:hnFloatS 6s ease-in-out infinite}',
    '.hn-conf{position:absolute;inset:0;pointer-events:none;z-index:6;overflow:hidden}.hn-conf i{position:absolute;top:0;border-radius:3px;animation:hnFall 3.6s cubic-bezier(.3,.5,.5,1) both;animation-delay:var(--d)}',
    '.hn-still *,.hn-still *::before,.hn-still *::after{animation:none!important;transition:none!important}.hn-still .hn-conf{display:none}',
    '.hn-ico{display:block;flex:none}.hn-shape{position:absolute;inset:0;width:100%;height:100%}',
    '.hn-dstar{position:absolute}.hn-blob{border-radius:50%}.hn-dots{position:absolute;inset:0;background-image:radial-gradient(rgba(20,40,90,.10) 1.6px,transparent 1.8px);background-size:34px 34px;-webkit-mask-image:linear-gradient(120deg,#000,transparent 45%,transparent 70%,#000);mask-image:linear-gradient(120deg,#000,transparent 45%,transparent 70%,#000)}',
    '.hn-frame{position:absolute;inset:18px;border:3px solid var(--gold);border-radius:16px;opacity:.7}.hn-frame::after{content:"";position:absolute;inset:8px;border:1.5px solid var(--gold);border-radius:10px;opacity:.6}',
    '.hn-cloud{position:absolute;opacity:.55}.hn-glowr{position:absolute;left:50%;top:-30%;width:1300px;height:900px;margin-left:-650px;background:radial-gradient(closest-side,rgba(255,200,90,.30),transparent);}',
    '.hn-stars{position:absolute;inset:0}.hn-glow{position:absolute;width:700px;height:700px;border-radius:50%;background:radial-gradient(closest-side,rgba(90,209,255,.18),transparent)}',
    /* ===== 画风 ===== */
    '.hn-th-water{--flag:#f6d77a;--bg:#fbf6ec;--grain:.55;--ink:#1d2a52;--ink2:#46506e;--line:#2b3555;--num:#1d2a52;--plus:#e2483b;--cink:#1d2a52;--cnum:#1d2a52;--hl:rgba(118,170,232,.55);--hl2:rgba(140,192,122,.45);--hl3:rgba(242,201,76,.55);--ray:#f2bd35;--chip1:#d6e6f8;--chip2:#fbe8a6;--chipink:#1d2a52;--cardbg:rgba(255,255,255,.42);--card:#fffdf8;--gold:#e7b23a;--g1:#ffe28a;--g2:#f4c13d;--g3:#d99a1c;--lf1:#f3c94b;--lf2:#e7b335;--lf3:#c98f1a;--bow:#ee7c6c;--bow2:#d95c4c;' +
      '--k0:#5e9de0;--k0w:rgba(150,196,240,.45);--k0d:#2c64a8;--k1:#ea8574;--k1w:rgba(246,178,164,.45);--k1d:#c0432f;--k2:#86bb70;--k2w:rgba(170,212,150,.45);--k2d:#457e36;--k3:#efbf3e;--k3w:rgba(248,220,130,.55);--k3d:#9c7408}',
    '.hn-th-water .hn-card::before{filter:url(#hnRough);border-radius:34px 28px 36px 26px/28px 36px 26px 34px}',
    '.hn-th-water .hn-card{background:linear-gradient(to top,var(--cw) 0,transparent 32%),rgba(255,255,255,.4)}',
    '.hn-th-clean{--flag:#fde4a6;--bg:linear-gradient(160deg,#f7f9fd,#eef3fb);--ink:#14213d;--ink2:#5b6680;--line:#14213d;--num:#14213d;--plus:#e5483b;--cink:#14213d;--cnum:#14213d;--hl:rgba(47,111,237,.22);--hl2:rgba(18,165,148,.18);--hl3:rgba(245,159,11,.25);--ray:#2f6fed;--chip1:#e3ecfd;--chip2:#fdf0d5;--chipink:#14213d;--cardbg:#fff;--card:#fff;--gold:#f5a50b;--g1:#ffd45c;--g2:#f5a50b;--g3:#d4820a;--lf1:#f5b301;--lf2:#e59a00;--lf3:#c47f00;--bow:#2f6fed;--bow2:#1d4fbf;' +
      '--k0:#2f6fed;--k0w:#e6eefd;--k0d:#1d4fbf;--k1:#ef5b7a;--k1w:#fde8ed;--k1d:#c73659;--k2:#12a594;--k2w:#e1f5f2;--k2d:#0b7a6d;--k3:#f59f0b;--k3w:#fef3dc;--k3d:#b46d00}',
    '.hn-th-clean .hn-card{box-shadow:0 14px 40px rgba(20,40,90,.08);--bw:0}.hn-th-clean .hn-card::after{content:"";position:absolute;left:28px;right:28px;top:0;height:6px;border-radius:0 0 6px 6px;background:var(--c)}.hn-th-clean .hn-hl{filter:none;border-radius:8px;height:30%}.hn-th-clean .hn-wash::after{filter:none}.hn-th-clean .hn-title{-webkit-text-stroke:1px currentColor}',
    '.hn-th-red{--flag:#fff3d6;--bg:radial-gradient(ellipse at 50% 30%,#d62a2f,#a50f18 60%,#7c0a12);--ink:#ffe7a8;--ink2:rgba(255,231,168,.8);--line:#7a1d10;--num:#ffd36a;--plus:#ffe08a;--cink:#7a1410;--cnum:#c8161d;--hl:rgba(255,196,64,.35);--hl2:rgba(255,196,64,.28);--hl3:rgba(255,196,64,.3);--ray:#ffd36a;--chip1:rgba(255,226,150,.18);--chip2:rgba(255,226,150,.18);--chipink:#ffe7a8;--cardbg:#fff6e2;--card:#fff6e2;--gold:#ffd36a;--g1:#fff0b8;--g2:#ffcc4d;--g3:#e09a1a;--lf1:#ffd36a;--lf2:#f2b636;--lf3:#d48f12;--bow:#ffd36a;--bow2:#e6a72a;' +
      '--k0:#e2a72b;--k0w:#fde7b4;--k0d:#a32a14;--k1:#e2a72b;--k1w:#ffe0c8;--k1d:#b2231b;--k2:#e2a72b;--k2w:#fdeab8;--k2d:#9b2c12;--k3:#e2a72b;--k3w:#ffe6b0;--k3d:#a3281a}',
    '.hn-th-red .hn-card{box-shadow:0 12px 30px rgba(60,0,0,.35);--bo:1;--bw:4px}.hn-th-red .hn-title{text-shadow:0 4px 0 #8a0d14,0 10px 24px rgba(60,0,0,.4)}.hn-th-red .hn-card .hn-num{color:var(--cnum)}.hn-th-red .hn-hl{filter:none;border-radius:10px}.hn-th-red .hn-chip{box-shadow:0 0 0 2px var(--gold) inset}',
    '.hn-th-night{--flag:#ffd25e;--bg:radial-gradient(ellipse at 50% 0,#1d3a78,#0d1b3d 55%,#070f26);--ink:#fff;--ink2:rgba(220,230,255,.75);--line:#0b1532;--num:#ffd25e;--plus:#ffd25e;--cink:#fff;--cnum:#ffd25e;--hl:rgba(90,209,255,.32);--hl2:rgba(255,201,74,.25);--hl3:rgba(255,201,74,.25);--ray:#ffd25e;--chip1:rgba(255,255,255,.12);--chip2:rgba(255,201,74,.2);--chipink:#fff;--cardbg:rgba(255,255,255,.07);--card:#14275a;--gold:#ffd25e;--g1:#fff1b0;--g2:#ffc94a;--g3:#d6931a;--lf1:#ffd25e;--lf2:#f0b533;--lf3:#c99217;--bow:#5ad1ff;--bow2:#2aa5d9;' +
      '--k0:#5ad1ff;--k0w:rgba(90,209,255,.16);--k0d:#9fe6ff;--k1:#ffc94a;--k1w:rgba(255,201,74,.16);--k1d:#ffe08f;--k2:#ff7aa8;--k2w:rgba(255,122,168,.16);--k2d:#ffb3cd;--k3:#5be3a0;--k3w:rgba(91,227,160,.16);--k3d:#a5f2cc}',
    '.hn-th-night .hn-card{box-shadow:0 0 30px var(--cw) inset,0 0 26px var(--cw);--bo:.9}.hn-th-night .hn-title{text-shadow:0 0 30px rgba(90,209,255,.45)}.hn-th-night .hn-hl{filter:none;border-radius:10px}',
    '.hn-th-ai{--flag:rgba(255,236,170,.95);--bg:#efeafc;--veilc:#fff;--ink:#1f1a3a;--ink2:#4b4563;--line:#1f1a3a;--num:#1f1a3a;--plus:#e5483b;--cink:#1f1a3a;--cnum:#1f1a3a;--hl:rgba(122,90,245,.28);--hl2:rgba(226,86,154,.22);--hl3:rgba(232,154,12,.28);--ray:#7a5af5;--chip1:rgba(255,255,255,.82);--chip2:rgba(255,255,255,.82);--chipink:#1f1a3a;--cardbg:rgba(255,255,255,.8);--card:rgba(255,255,255,.86);--gold:#e8a21c;--g1:#ffe28a;--g2:#f4c13d;--g3:#d99a1c;--lf1:#f3c94b;--lf2:#e7b335;--lf3:#c98f1a;--bow:#e2569a;--bow2:#b83b77;' +
      '--k0:#7a5af5;--k0w:rgba(122,90,245,.14);--k0d:#5136c2;--k1:#e2569a;--k1w:rgba(226,86,154,.14);--k1d:#b02e6c;--k2:#14b0a6;--k2w:rgba(20,176,166,.14);--k2d:#0b7d76;--k3:#e89a0c;--k3w:rgba(232,154,12,.16);--k3d:#a86a00}',
    '.hn-th-ai .hn-card{-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:0 10px 30px rgba(0,0,0,.12)}.hn-th-ai .hn-title{text-shadow:0 2px 0 rgba(255,255,255,.6),0 6px 30px rgba(255,255,255,.7)}.hn-th-ai .hn-hl{filter:none;border-radius:10px}',
    '.hn-th-ai.hn-tone-dark{--veilc:#000;--ink:#fff;--ink2:rgba(255,255,255,.8);--num:#ffd25e;--cink:#fff;--cnum:#ffd25e;--chip1:rgba(0,0,0,.42);--chip2:rgba(0,0,0,.42);--chipink:#fff;--cardbg:rgba(12,14,30,.55);--card:rgba(20,22,44,.85);--line:#0c0e1e}',
    '.hn-th-ai.hn-tone-dark .hn-title{text-shadow:0 3px 0 rgba(0,0,0,.35),0 8px 30px rgba(0,0,0,.6)}',
    '.hn-card .hn-num{color:var(--cnum)}.hn-card .hn-num.hn-plus{color:var(--plus)}.hn-th-red .hn-card .hn-num.hn-plus{color:#d4202c}',
  );

  /* ===================== 模板 ===================== */
  var DEMO_M = { cls: '四年级（3）班', exam: '期中考试' };
  function demo(p) {
    p._m = DEMO_M;
    return p;
  }
  var SUB_ICON_ART = { 语文: 'ico-book', 数学: 'ico-geo', 英语: 'ico-abc' };

  /* 1 封面 */
  CW.hdef('hn-cover', {
    name: '表彰封面',
    ico: '🎉',
    desc: '大标题 + 一句话，开场用',
    fields: [
      { k: 'kicker', t: 'text', l: '标题上面的小字', ph: '比如：期中考试' },
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '一句话', slogan: 'cover' },
      { k: 'date', t: 'text', l: '日期 / 落款', ph: '比如：2026 年 11 月' },
    ],
    arts: ['trophy-kids', 'branch'],
    presets: [
      {
        name: '期中考试表彰',
        p: demo({
          kicker: '四年级（3）班',
          title: '期中考试表彰',
          sub: '每一份努力，都闪闪发光',
          date: '2026 年 11 月',
        }),
      },
    ],
    mount: function (host, p, env) {
      return H.mount(
        host,
        p,
        env,
        'cover',
        function (m) {
          return (
            '<div class="hn-cv-l"><div class="hn-cv-k hn-a">' +
            E(p.kicker || '') +
            '</div><div class="hn-cv-t hn-a" style="--d:.1s"><span data-fit="860">' +
            E(p.title || '') +
            '<i class="hn-hl"></i></span></div>' +
            '<div class="hn-cv-s hn-a" style="--d:.3s"><span>' +
            E(p.sub || '') +
            '<i class="hn-hl s"></i></span></div>' +
            (p.date ? '<div class="hn-cv-d hn-a" style="--d:.45s">' + E(p.date) + '</div>' : '') +
            '</div>' +
            '<div class="hn-cv-r hn-pop" style="--d:.2s">' +
            (m.illus
              ? H.art(env, m, 'trophy-kids', 'position:relative;width:640px', 'hn-float')
              : H.trophy(470, 'hn-float')) +
            '</div>'
          );
        },
        { confetti: 1, deco: { branch: false, sx: 860, sy: 150 } },
      );
    },
  });
  CW.css.push(
    '.hn-cover .hn-top{display:none}.hn-cv-l{position:absolute;left:100px;top:0;bottom:0;width:860px;display:flex;flex-direction:column;justify-content:center;gap:26px;z-index:3}',
    '.hn-cv-k{align-self:flex-start;font-size:34px;font-weight:800;padding:8px 30px;border-radius:30px;background:var(--chip1);color:var(--chipink);letter-spacing:3px}',
    '.hn-cv-t{font-size:136px;font-weight:900;letter-spacing:8px;line-height:1.1;-webkit-text-stroke:3px currentColor}.hn-cv-t span{position:relative;z-index:0;display:inline-block}',
    '.hn-cv-s{font-size:46px;font-weight:800;letter-spacing:6px;-webkit-text-stroke:.8px currentColor}.hn-cv-s span{position:relative;z-index:0;display:inline-block;padding:4px 24px 4px 4px}.hn-cv-s .hn-hl{left:-14px}',
    '.hn-cv-d{font-size:32px;font-weight:700;color:var(--ink2);letter-spacing:3px}.hn-cv-r{position:absolute;right:60px;top:60px;bottom:40px;width:640px;display:flex;align-items:center;justify-content:center;z-index:2}',
  );

  /* 2 班级荣誉时刻（总览） */
  CW.hdef('hn-moment', {
    name: '班级荣誉时刻',
    ico: '🏆',
    desc: '一页看全：均分、位次、进步、总分第一',
    fields: [
      { k: 'title', t: 'text', l: '大标题', slogan: 'moment' },
      { k: 'label', t: 'text', l: '小标题' },
      {
        k: 'stats',
        t: 'list',
        l: '三个数',
        row: 'l',
        max: 3,
        add: '加一个数',
        of: [
          { k: 'l', t: 'text', l: '名称' },
          { k: 'v', t: 'text', l: '数' },
          { k: 'u', t: 'text', l: '单位' },
          {
            k: 'ico',
            t: 'sel',
            l: '图标',
            opts: [
              ['book', '书本'],
              ['medal', '奖牌'],
              ['up', '上升'],
              ['star', '星星'],
              ['people', '人'],
              ['trophy', '奖杯'],
              ['target', '目标'],
            ],
          },
        ],
      },
      { k: 'star', t: 'text', l: '横幅：称号', ph: '比如：总分第一' },
      { k: 'name', t: 'text', l: '横幅：名字' },
      { k: 'score', t: 'text', l: '横幅：分数', score: 1 },
      { k: 'tags', t: 'lines', l: '下面的三个标签（一行一个）' },
    ],
    arts: ['trophy-kids', 'branch'],
    presets: [
      {
        name: '班级荣誉时刻',
        p: demo({
          title: '每一份努力，都闪闪发光',
          label: '班级荣誉时刻',
          stats: [
            { l: '班级均分', v: '258.6', u: '分', ico: 'book' },
            { l: '年级位次', v: '2 / 8', u: '', ico: 'medal' },
            { l: '平均进步', v: '+9.3', u: '分', ico: 'up' },
          ],
          star: '总分第一',
          name: '林知夏',
          score: '298',
          tags: ['单科冠军', '进步之星', '学习榜样'],
        }),
      },
    ],
    mount: function (host, p, env) {
      var st = H.list(p.stats, 3),
        tags = CW.lines(p.tags).slice(0, 3);
      return H.mount(
        host,
        p,
        env,
        'moment',
        function (m) {
          var sc = H.sc(m, p.score);
          return (
            '<div class="hn-mo-t hn-a"><span data-fit="920">' +
            E(p.title || '') +
            '<i class="hn-hl s"></i></span></div>' +
            (p.label
              ? '<div class="hn-mo-l hn-a" style="--d:.15s"><i class="hn-ray l"></i>' +
                E(p.label) +
                '<i class="hn-ray r"></i></div>'
              : '') +
            '<div class="hn-mo-st">' +
            st
              .map(function (x, i) {
                return (
                  '<div class="hn-card hn-mo-c' +
                  H.k(i) +
                  ' hn-a"' +
                  H.a(i, 0.3) +
                  '><div class="hn-mo-cl">' +
                  H.ico(x.ico || ['book', 'medal', 'up'][i], null, 58) +
                  '<span>' +
                  E(x.l) +
                  '</span></div><div class="hn-mo-v" data-fit="244">' +
                  H.num(x.v, x.u, /^\+/.test(CW.str(x.v)) ? 'hn-plus' : '', 0.3 + i * 0.15) +
                  '</div></div>'
                );
              })
              .join('') +
            '</div>' +
            (p.name
              ? '<div class="hn-mo-b hn-a" style="--d:.8s">' +
                H.laurel(150, 170, false, true) +
                '<span class="hn-mo-bt" data-fit="660"><b>' +
                E(p.star || '') +
                '</b><b class="nm">' +
                E(p.name) +
                '</b>' +
                (sc ? '<b>' + E(sc) + '<small>分</small></b>' : '') +
                '<i class="hn-hl s"></i></span>' +
                H.laurel(150, 170, false, true) +
                '</div>'
              : '') +
            (tags.length
              ? '<div class="hn-mo-tg">' +
                tags
                  .map(function (t, i) {
                    return (
                      '<span class="hn-card' +
                      H.k([3, 1, 2][i]) +
                      ' hn-a"' +
                      H.a(i, 1.05) +
                      '>' +
                      H.ico(['crown', 'up', 'book'][i], null, 46) +
                      E(t) +
                      '</span>'
                    );
                  })
                  .join('') +
                '</div>'
              : '') +
            '<div class="hn-mo-r hn-pop" style="--d:.3s">' +
            (m.illus
              ? H.art(env, m, 'trophy-kids', 'position:relative;width:600px', 'hn-float')
              : H.trophy(420, 'hn-float')) +
            '</div>'
          );
        },
        { confetti: 1, deco: { sx: 1500, sy: 60 } },
      );
    },
  });
  CW.css.push(
    '.hn-mo-t{position:absolute;left:40px;top:104px;width:960px;font-size:86px;font-weight:900;letter-spacing:3px;-webkit-text-stroke:2.5px currentColor;z-index:3}.hn-mo-t span{position:relative;z-index:0;display:inline-block}.hn-mo-t .hn-hl{height:26%;bottom:-6px;background:var(--hl3)}',
    '.hn-mo-l{position:absolute;left:60px;top:254px;display:flex;align-items:center;gap:18px;font-size:50px;font-weight:900;letter-spacing:4px;-webkit-text-stroke:1px currentColor;z-index:3}.hn-mo-l .hn-ray{width:38px;height:46px}',
    '.hn-mo-st{position:absolute;left:40px;top:350px;width:910px;display:flex;gap:22px;z-index:2}.hn-mo-c{position:relative;flex:1;height:226px;padding:22px 26px}.hn-mo-cl{display:flex;align-items:center;gap:12px;font-size:32px;font-weight:800;color:var(--cink)}.hn-mo-v{position:absolute;left:20px;right:16px;bottom:24px;display:flex;justify-content:center;font-size:96px}.hn-mo-v .hn-num{font-size:1em}',
    '.hn-mo-b{position:absolute;left:40px;top:604px;width:910px;display:flex;align-items:center;justify-content:center;gap:4px;z-index:3}.hn-mo-b .hn-laurel{width:110px;height:124px;flex:none}.hn-mo-b .hn-laurel:last-child{transform:scaleX(-1)}',
    '.hn-mo-bt{position:relative;z-index:0;display:flex;align-items:baseline;gap:30px;white-space:nowrap;padding:10px 40px;font-size:52px;font-weight:900;letter-spacing:3px;-webkit-text-stroke:1px currentColor}.hn-mo-bt small{font-size:.7em}.hn-mo-bt .hn-hl{height:84%;bottom:8%;left:0;right:0;background:var(--hl)}',
    '.hn-mo-tg{position:absolute;left:44px;top:736px;display:flex;gap:22px;z-index:3}.hn-mo-tg span{position:relative;display:flex;align-items:center;gap:12px;height:74px;padding:0 30px 0 22px;font-size:32px;font-weight:800;color:var(--cink);white-space:nowrap}',
    '.hn-mo-r{position:absolute;right:20px;top:90px;bottom:40px;width:620px;display:flex;align-items:center;justify-content:center;z-index:2}',
  );

  /* 3 班级成绩情况 */
  CW.hdef('hn-class', {
    name: '班级成绩情况',
    ico: '📊',
    desc: '班级均分、进步、参考人数、各科均分，汇报用',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'class' },
      { k: 'avg', t: 'text', l: '班级平均分' },
      { k: 'prev', t: 'text', l: '上次平均分' },
      { k: 'gain', t: 'text', l: '平均进步', ph: '空着就按两次平均分自动算' },
      { k: 'n', t: 'text', l: '参考人数' },
      { k: 'max', t: 'text', l: '最高总分' },
      {
        k: 'subs',
        t: 'list',
        l: '各科均分',
        row: 'name',
        max: 6,
        add: '加一科',
        of: [
          { k: 'name', t: 'text', l: '科目' },
          { k: 'avg', t: 'text', l: '均分' },
        ],
      },
      { k: 'note', t: 'text', l: '最下面的说明', ph: '比如：语文、数学、英语各 100 分 · 总分 300 分' },
    ],
    arts: ['kids-read', 'branch'],
    presets: [
      {
        name: '班级成绩情况',
        p: demo({
          title: '班级成绩情况',
          sub: '看见成绩，也看见成长',
          avg: '258.6',
          prev: '249.3',
          gain: '',
          n: '40',
          max: '298',
          subs: [
            { name: '语文', avg: '86.2' },
            { name: '数学', avg: '87.6' },
            { name: '英语', avg: '84.8' },
          ],
          note: '语文、数学、英语各 100 分 · 总分 300 分',
        }),
      },
    ],
    mount: function (host, p, env) {
      var subs = H.list(p.subs, 6),
        gain = CW.str(p.gain).trim();
      if (!gain && H.parse(p.avg) && H.parse(p.prev)) {
        var g = parseFloat(p.avg) - parseFloat(p.prev);
        gain = (g >= 0 ? '+' : '') + Math.round(g * 10) / 10;
      }
      return H.mount(
        host,
        p,
        env,
        'class',
        function (m) {
          var wide = subs.length > 3 || !m.illus,
            sw = wide ? Math.min(380, (1520 - (subs.length - 1) * 22) / Math.max(1, subs.length)) : 360;
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-cl-h', fit: 980 }) +
            '<div class="hn-card hn-k0 hn-cl-big hn-a" style="--d:.2s"><div class="hn-lbl"><span class="hn-wash">班级平均分</span></div>' +
            H.num(p.avg, '分', '', 0.3) +
            (p.prev
              ? '<div class="hn-cl-prev"><span class="hn-wash">上次 ' + E(p.prev) + '分</span></div>'
              : '') +
            (m.illus ? H.art(env, m, 'books', 'left:22px;bottom:18px;width:150px') : '') +
            '</div>' +
            '<div class="hn-card hn-k3 hn-cl-gain hn-a" style="--d:.35s"><span class="hn-lbl"><span class="hn-wash">' +
            (/^-/.test(gain) ? '和上次比' : '平均进步') +
            '</span></span>' +
            H.num(gain, '分', /^-/.test(gain) ? '' : 'hn-plus', 0.5) +
            H.ico(/^-/.test(gain) ? 'target' : 'sprout', { a: 'var(--k2)', b: '#b98a5a' }, 92) +
            '</div>' +
            '<div class="hn-card hn-k2 hn-cl-two hn-a" style="--d:.5s"><div><span class="hn-lbl"><span class="hn-wash">参考人数</span></span>' +
            H.num(p.n, '人', '', 0.6) +
            '</div><i></i><div><span class="hn-lbl"><span class="hn-wash">最高总分</span></span>' +
            H.num(H.sc(m, p.max) || '', '分', '', 0.7) +
            '</div></div>' +
            '<div class="hn-cl-subs' +
            (wide ? ' wide' : '') +
            '">' +
            subs
              .map(function (s, i) {
                return (
                  '<div class="hn-card hn-cl-s' +
                  H.k([1, 0, 2, 3][i % 4]) +
                  ' hn-a" style="width:' +
                  sw +
                  'px;--d:' +
                  (0.7 + i * 0.12) +
                  's">' +
                  (subs.length <= 4
                    ? m.illus && SUB_ICON_ART[s.name]
                      ? H.art(
                          env,
                          m,
                          SUB_ICON_ART[s.name],
                          'position:relative;height:76px;width:auto;max-width:130px',
                          'hn-cl-art',
                        )
                      : H.ico(H.subIco(s.name), null, 70)
                    : '') +
                  '<div><div class="hn-lbl" style="font-size:32px"><span class="hn-wash">' +
                  E(s.name) +
                  '均分</span></div><div class="hn-cl-v" data-fit="' +
                  Math.round(
                    sw - 60 - (subs.length <= 4 ? (m.illus && SUB_ICON_ART[s.name] ? 130 : 84) : 0),
                  ) +
                  '">' +
                  H.num(s.avg, '分', '', 0.8 + i * 0.1) +
                  '</div></div></div>'
                );
              })
              .join('') +
            '</div>' +
            (!wide ? H.art(env, m, 'kids-read', 'right:20px;bottom:30px;width:330px', 'hn-float') : '') +
            (p.note
              ? '<div class="hn-cl-note hn-a" style="--d:1.1s"><span>' +
                E(p.note) +
                '<i class="hn-hl s"></i></span></div>'
              : '')
          );
        },
        { deco: { sx: 1290, sy: 120 } },
      );
    },
  });
  CW.css.push(
    '.hn-cl-h{top:22px}.hn-cl-h .hn-title{font-size:88px}.hn-cl-h .hn-sub{font-size:30px;margin-top:4px}',
    '.hn-cl-big{left:40px;top:196px;width:720px;height:366px;text-align:center;padding-top:26px}.hn-cl-big .hn-num{font-size:176px;margin-top:10px}.hn-cl-prev{font-size:30px;font-weight:800;margin-top:14px;color:var(--cink)}',
    '.hn-cl-gain{left:790px;top:196px;width:770px;height:150px;display:flex;align-items:center;gap:26px;padding:0 34px}.hn-cl-gain .hn-num{font-size:104px;flex:1}',
    '.hn-cl-two{left:790px;top:370px;width:770px;height:192px;display:flex;align-items:center;padding:0 30px}.hn-cl-two>div{flex:1;text-align:center}.hn-cl-two>i{width:3px;height:120px;background:var(--c);opacity:.4;border-radius:2px}.hn-cl-two .hn-num{font-size:96px;margin-top:8px}',
    '.hn-cl-subs{position:absolute;left:40px;top:590px;display:flex;gap:22px}.hn-cl-s{position:relative;height:200px;display:flex;align-items:center;gap:14px;padding:0 22px}.hn-cl-s>div{flex:1;text-align:center}.hn-cl-v{display:flex;justify-content:center;font-size:78px;margin-top:6px}.hn-cl-s .hn-num{font-size:1em;color:var(--cd)}.hn-th-night .hn-cl-s .hn-num,.hn-th-red .hn-cl-s .hn-num,.hn-tone-dark .hn-cl-s .hn-num{color:var(--cnum)}',
    '.hn-cl-note{position:absolute;left:0;right:0;bottom:30px;text-align:center;font-size:27px;font-weight:800;letter-spacing:2px;z-index:3}.hn-cl-note span{position:relative;z-index:0;padding:6px 30px}.hn-cl-note .hn-hl{background:var(--hl3)}.hn-class .hn-foot{bottom:30px}',
  );

  /* 4 年级对比 */
  CW.hdef('hn-grade', {
    name: '年级对比',
    ico: '🥈',
    desc: '班级在年级里排第几、比年级均分高多少',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'basis', t: 'text', l: '排名口径', ph: '比如：以班级总分均分为排名口径' },
      { k: 'gname', t: 'text', l: '和谁比', ph: '年级（也可以写：平行班）' },
      {
        k: 'rank',
        t: 'text',
        l: '第几名',
        hint: '工作台里只有本班的全科成绩，年级名次、年级均分要照学校发的成绩单填',
      },
      { k: 'of', t: 'text', l: '一共几个班' },
      { k: 'prev', t: 'text', l: '上次第几名', ph: '空着就不显示' },
      { k: 'mine', t: 'text', l: '本班均分' },
      { k: 'grade', t: 'text', l: '年级（平行班）均分' },
      {
        k: 'bars',
        t: 'list',
        l: '各班均分（填了会画成条形图，可以不填）',
        row: 'name',
        max: 12,
        add: '加一个班',
        of: [
          { k: 'name', t: 'text', l: '班级' },
          { k: 'v', t: 'text', l: '均分' },
          { k: 'me', t: 'bool', l: '这是我们班' },
        ],
      },
    ],
    arts: ['kid-r', 'bushes'],
    presets: [
      {
        name: '年级对比',
        p: demo({
          title: '年级对比',
          basis: '以班级总分均分为排名口径',
          gname: '年级',
          rank: '2',
          of: '8',
          prev: '4',
          mine: '258.6',
          grade: '249.0',
          bars: [],
        }),
      },
    ],
    mount: function (host, p, env) {
      var gn = CW.str(p.gname).trim() || '年级',
        mine = parseFloat(p.mine),
        grd = parseFloat(p.grade),
        diff = isFinite(mine) && isFinite(grd) ? Math.round((mine - grd) * 10) / 10 : null,
        bars = H.list(p.bars, 12).filter(function (b) {
          return b.name && isFinite(parseFloat(b.v));
        });
      var up =
        p.prev && +p.prev > +p.rank
          ? '上次第 ' + E(p.prev) + ' 名 · 提升 ' + (+p.prev - +p.rank) + ' 名'
          : p.prev && +p.prev === +p.rank
            ? '上次也是第 ' + E(p.prev) + ' 名 · 保持住了'
            : p.prev
              ? '上次第 ' + E(p.prev) + ' 名'
              : '';
      return H.mount(
        host,
        p,
        env,
        'grade',
        function (m) {
          var right = '';
          if (bars.length >= 2) {
            var mx = Math.max.apply(
                null,
                bars.map(function (b) {
                  return parseFloat(b.v);
                }),
              ),
              mn = Math.min.apply(
                null,
                bars.map(function (b) {
                  return parseFloat(b.v);
                }),
              ),
              lo = Math.max(0, mn - (mx - mn) * 0.8 - 1);
            var lw = Math.min(
              250,
              Math.max(
                96,
                Math.max.apply(
                  null,
                  bars.map(function (b) {
                    return CW.str(b.name).length;
                  }),
                ) *
                  25 +
                  6,
              ),
            );
            right =
              '<div class="hn-card hn-k0 hn-gr-bars hn-a" style="--d:.3s;--lw:' +
              lw +
              'px">' +
              bars
                .map(function (b, i) {
                  var w = ((parseFloat(b.v) - lo) / (mx - lo || 1)) * 100;
                  return (
                    '<div class="hn-gr-bar' +
                    (b.me ? ' me' : '') +
                    '"><span>' +
                    E(b.name) +
                    '</span><i><em style="width:' +
                    w.toFixed(1) +
                    '%;--d:' +
                    (0.4 + i * 0.08) +
                    's"></em></i><b>' +
                    E(b.v) +
                    '</b></div>'
                  );
                })
                .join('') +
              '</div>';
          } else
            right =
              '<div class="hn-card hn-k0 hn-gr-c hn-a" style="left:720px;--d:.3s"><div class="hn-lbl"><span class="hn-wash">本班均分</span></div>' +
              H.num(p.mine, '分', '', 0.4) +
              '</div><div class="hn-card hn-k2 hn-gr-c hn-a" style="left:1145px;--d:.42s"><div class="hn-lbl"><span class="hn-wash">' +
              E(gn) +
              '均分</span></div>' +
              (p.grade ? H.num(p.grade, '分', '', 0.5) : '<span class="hn-num hn-ph"><b>?</b></span>') +
              '</div>';
          var bub =
            diff === null
              ? ''
              : '<div class="hn-card hn-k1 hn-gr-bub hn-a" style="--d:.9s">' +
                (diff >= 0 ? '高于' + E(gn) + '均分' : '距' + E(gn) + '均分还差') +
                H.num(String(Math.abs(diff)), '分', 'hn-plus', 0.9) +
                '</div>';
          return (
            H.head(p.title || '', '', { cls: 'hn-gr-h', fit: 760 }) +
            (p.basis
              ? '<div class="hn-gr-basis hn-a" style="--d:.1s"><span>' +
                E(p.basis) +
                '<i class="hn-hl s"></i></span></div>'
              : '') +
            '<div class="hn-gr-rank hn-pop" style="--d:.2s">' +
            H.laurel(500, 470, true) +
            '<div class="hn-gr-rt"><span>' +
            E(gn) +
            '第</span>' +
            (p.rank ? H.num(p.rank, '', '', 0.2) : '<span class="hn-num hn-ph"><b>?</b></span>') +
            '<span class="o">名' +
            (p.of ? ' / 共 ' + E(p.of) + ' 个班' : '') +
            '</span></div></div>' +
            (up
              ? '<div class="hn-gr-up hn-a" style="--d:.7s" data-fit="540"><span>' +
                up +
                '<i class="hn-hl s"></i></span></div>'
              : '') +
            right +
            bub +
            (m.illus
              ? H.art(env, m, 'kid-r', 'left:6px;bottom:44px;width:150px;transform:scaleX(-1)', '') +
                H.art(env, m, 'bushes', 'left:780px;bottom:0;width:470px')
              : '')
          );
        },
        { deco: { branch: false, stars: false } },
      );
    },
  });
  CW.css.push(
    '.hn-gr-h{top:68px}.hn-gr-h .hn-title{font-size:110px;letter-spacing:14px}.hn-gr-basis{position:absolute;left:0;right:0;top:214px;text-align:center;font-size:32px;font-weight:800;letter-spacing:4px;z-index:3}.hn-gr-basis span{position:relative;z-index:0;padding:2px 18px}.hn-gr-basis .hn-hl{height:22%;bottom:-6px;background:var(--hl3)}',
    '.hn-gr-rank{position:absolute;left:170px;top:232px;width:500px;height:470px;z-index:2}.hn-gr-rank .hn-laurel{position:absolute;inset:0}.hn-gr-rt{position:absolute;left:0;right:0;top:84px;text-align:center;display:flex;flex-direction:column;align-items:center}.hn-gr-rt span{font-size:46px;font-weight:900;letter-spacing:4px;-webkit-text-stroke:1px currentColor}.hn-gr-rt .hn-num{font-size:176px;color:var(--num)}.hn-gr-rt .o{font-size:30px;margin-top:6px;-webkit-text-stroke:0;font-weight:800}',
    '.hn-ph{opacity:.35}.hn-gr-up{position:absolute;left:120px;width:600px;top:704px;white-space:nowrap;text-align:center;font-size:36px;font-weight:900;letter-spacing:2px;z-index:3}.hn-gr-up span{position:relative;z-index:0;padding:8px 26px}.hn-gr-up .hn-hl{background:var(--hl2);height:90%;bottom:5%}',
    '.hn-gr-c{top:300px;width:400px;height:280px;text-align:center;padding-top:34px}.hn-gr-c .hn-num{font-size:120px;margin-top:22px}',
    '.hn-gr-bars{left:720px;top:290px;width:825px;height:300px;padding:26px 34px;display:flex;flex-direction:column;justify-content:space-around}.hn-gr-bar{display:flex;align-items:center;gap:16px;font-size:24px;font-weight:800;color:var(--cink)}.hn-gr-bar span{width:var(--lw,96px);flex:none;text-align:right;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.hn-gr-bar i{flex:1;height:60%;min-height:14px;border-radius:10px;background:rgba(127,127,127,.12);overflow:hidden}.hn-gr-bar em{display:block;height:100%;border-radius:10px;background:var(--c);opacity:.55;transform-origin:0 50%;animation:hnGrowX .9s cubic-bezier(.2,.8,.3,1) both;animation-delay:var(--d)}@keyframes hnGrowX{from{transform:scaleX(0)}}.hn-gr-bar.me em{opacity:1;background:var(--plus)}.hn-gr-bar.me{color:var(--plus)}.hn-gr-bar b{width:96px;flex:none;font-family:' +
      NUMF +
      '}',
    '.hn-gr-bub{left:730px;top:628px;width:810px;height:132px;display:flex;align-items:center;justify-content:center;gap:20px;font-size:50px;font-weight:900;color:var(--cink);border-radius:66px;letter-spacing:2px}.hn-gr-bub .hn-num{font-size:96px}.hn-gr-bub::after{content:"";position:absolute;left:50%;top:-18px;width:34px;height:34px;margin-left:-17px;border-left:3px solid var(--c);border-top:3px solid var(--c);background:inherit;transform:rotate(45deg);opacity:.8}',
  );

  /* 5 总成绩第一 */
  CW.hdef('hn-top', {
    name: '总成绩第一',
    ico: '👑',
    desc: '花环里写名字和总分，下面列各科分数',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'name', t: 'text', l: '名字', ph: '并列的话用顿号隔开' },
      { k: 'score', t: 'text', l: '总分', score: 1 },
      { k: 'full', t: 'text', l: '满分说明', ph: '比如：总分 300 分' },
      { k: 'subs', t: 'text', l: '各科分数', ph: '比如：语文 99、数学 100、英语 99', score: 1 },
      { k: 'photo', t: 'img', l: '照片（可以不放）' },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'top' },
    ],
    arts: ['trophy-girl', 'branch'],
    presets: [
      {
        name: '总成绩第一',
        p: demo({
          title: '本次考试总成绩第一',
          name: '林知夏',
          score: '298',
          full: '总分 300 分',
          subs: '语文 99、数学 100、英语 99',
          photo: '',
          slogan: '专注积累，闪耀此刻',
        }),
      },
    ],
    mount: function (host, p, env) {
      var subs = CW.str(p.subs)
        .split(/[、，,;；\n]+/)
        .map(function (x) {
          return x.trim();
        })
        .filter(Boolean)
        .slice(0, 6);
      return H.mount(
        host,
        p,
        env,
        'first',
        function (m) {
          var sc = H.sc(m, p.score),
            ph = env.asset(p.photo);
          var right = ph
            ? '<div class="hn-tp-ph hn-pop" style="--d:.4s"><img src="' + ph + '" alt=""><i></i></div>'
            : m.illus
              ? H.art(env, m, 'trophy-girl', 'right:150px;top:190px;width:380px', 'hn-float')
              : '<div class="hn-tp-tr hn-pop" style="--d:.4s">' + H.trophy(380, 'hn-float') + '</div>';
          return (
            H.head(p.title || '', '', { cls: 'hn-tp-h', fit: 1200 }) +
            '<div class="hn-tp-w hn-pop' +
            (subs.length > 3 && !m.hide ? ' many' : '') +
            '" style="--d:.15s">' +
            H.laurel(840, subs.length > 3 && !m.hide ? 520 : 560, true) +
            '<div class="hn-tp-crown">' +
            H.ico('crown', { a: 'var(--g2)', b: '#e85d5d', s: 'var(--g3)' }, 130) +
            '</div><div class="hn-tp-nm" data-fit="600">' +
            E(p.name || '') +
            '</div>' +
            (sc ? '<div class="hn-tp-sc">' + H.num(sc, '分', '', 0.5) + '</div>' : '') +
            (p.full && sc ? '<div class="hn-tp-full">— ' + E(p.full) + ' —</div>' : '') +
            '</div>' +
            (subs.length && !m.hide
              ? '<div class="hn-tp-subs' +
                (subs.length > 3 ? ' many' : '') +
                '">' +
                subs
                  .map(function (s, i) {
                    var nm = s.replace(/[\d.\s分]+$/, '');
                    return (
                      '<span class="hn-card' +
                      H.k([1, 0, 2, 3][i % 4]) +
                      ' hn-a"' +
                      H.a(i, 0.9) +
                      '>' +
                      H.ico(H.subIco(nm), null, 50) +
                      E(s) +
                      '</span>'
                    );
                  })
                  .join('') +
                '</div>'
              : '') +
            right +
            H.banner(p.slogan)
          );
        },
        { confetti: 1, deco: { sx: 1350, sy: 210 } },
      );
    },
  });
  CW.css.push(
    '.hn-tp-h{top:70px}.hn-tp-h .hn-title{font-size:82px;letter-spacing:6px}',
    '.hn-tp-w{position:absolute;left:130px;top:140px;width:840px;height:560px;z-index:2;text-align:center}.hn-tp-w .hn-laurel{position:absolute;inset:0}.hn-tp-crown{position:absolute;left:0;right:0;top:-4px;display:flex;justify-content:center}',
    '.hn-tp-nm{position:absolute;left:0;right:0;top:112px;font-size:156px;font-weight:900;letter-spacing:10px;line-height:1.1;-webkit-text-stroke:4px currentColor;margin:0 auto;width:max-content;max-width:600px}',
    '.hn-tp-sc{position:absolute;left:0;right:0;top:300px;display:flex;justify-content:center}.hn-tp-sc .hn-num{font-size:128px;padding:0 30px;position:relative;z-index:0}.hn-tp-sc .hn-num small{color:var(--g3)}.hn-tp-sc .hn-num::after{content:"";position:absolute;left:-10px;right:-10px;bottom:4px;height:44%;z-index:-1;background:var(--hl3);border-radius:30px;filter:url(#hnWash)}',
    '.hn-tp-full{position:absolute;left:0;right:0;top:436px;font-size:28px;font-weight:800;color:var(--ink2);letter-spacing:3px}',
    '.hn-tp-subs{position:absolute;left:130px;width:840px;top:690px;display:flex;justify-content:center;gap:22px;z-index:3}.hn-tp-w.many{top:118px;height:520px}.hn-tp-w.many .hn-tp-nm{top:100px;font-size:140px}.hn-tp-w.many .hn-tp-sc{top:272px}.hn-tp-w.many .hn-tp-sc .hn-num{font-size:112px}.hn-tp-w.many .hn-tp-full{top:400px}.hn-tp-subs.many{top:652px;flex-wrap:wrap;gap:10px 12px;left:90px;width:920px}.hn-tp-subs.many span{height:54px;font-size:26px;padding:0 16px 0 10px;gap:6px}.hn-tp-subs.many .hn-ico{width:34px;height:34px}.hn-tp-subs span{position:relative;display:flex;align-items:center;gap:12px;height:76px;padding:0 26px 0 18px;font-size:36px;font-weight:900;color:var(--cink);white-space:nowrap;letter-spacing:1px}',
    '.hn-tp-ph{position:absolute;right:120px;top:200px;width:420px;height:520px;border-radius:40px;overflow:hidden;z-index:2;box-shadow:0 18px 50px rgba(0,0,0,.18)}.hn-tp-ph img{width:100%;height:100%;object-fit:cover}.hn-tp-ph i{position:absolute;inset:0;border:8px solid var(--g2);border-radius:40px}',
    '.hn-tp-tr{position:absolute;right:130px;top:220px;z-index:2}',
  );

  /* 6 各科成绩第一 */
  CW.hdef('hn-subs', {
    name: '各科成绩第一',
    ico: '🥇',
    desc: '每一科的第一名：科目、名字、分数',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'subs' },
      {
        k: 'items',
        t: 'list',
        l: '各科第一',
        row: 'sub',
        max: 6,
        add: '加一科',
        of: [
          { k: 'sub', t: 'text', l: '科目' },
          { k: 'name', t: 'text', l: '名字', ph: '并列用顿号隔开' },
          { k: 'score', t: 'text', l: '分数', score: 1 },
        ],
      },
    ],
    arts: ['ico-book', 'ico-geo', 'ico-abc', 'kids-cheer', 'bunting'],
    presets: [
      {
        name: '各科成绩第一',
        p: demo({
          title: '各科成绩第一',
          sub: '每一份热爱，都有闪光的力量',
          items: [
            { sub: '语文', name: '陈一诺', score: '100' },
            { sub: '数学', name: '林知夏', score: '100' },
            { sub: '英语', name: '许星然', score: '100' },
          ],
        }),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 6),
        n = it.length,
        two = n > 4,
        cols = two ? 3 : Math.max(1, n),
        cw = two ? 460 : Math.min(450, (1460 - (cols - 1) * 40) / cols),
        ch = two ? 300 : 500;
      return H.mount(
        host,
        p,
        env,
        'subs',
        function (m) {
          var x0 = (1600 - (cols * cw + (cols - 1) * 40)) / 2;
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-sb-h' }) +
            it
              .map(function (s, i) {
                var r = two ? Math.floor(i / 3) : 0,
                  c = two ? i % 3 : i,
                  sc = H.sc(m, s.score),
                  art =
                    m.illus && !two && SUB_ICON_ART[s.sub]
                      ? H.art(
                          env,
                          m,
                          SUB_ICON_ART[s.sub],
                          'position:relative;height:120px;width:auto;max-width:300px',
                        )
                      : '';
                return (
                  '<div class="hn-card hn-sb-c' +
                  H.k([1, 0, 2, 3, 1, 0][i]) +
                  (two ? ' sm' : '') +
                  ' hn-a" style="left:' +
                  (x0 + c * (cw + 40)) +
                  'px;top:' +
                  (two ? 230 + r * 330 : 230) +
                  'px;width:' +
                  cw +
                  'px;height:' +
                  ch +
                  'px;--d:' +
                  (0.25 + i * 0.14) +
                  's">' +
                  '<div class="hn-sb-cr">' +
                  H.ico('crown', { a: 'var(--g2)', b: '#e85d5d', s: 'var(--g3)' }, two ? 64 : 88) +
                  '</div>' +
                  (two
                    ? ''
                    : '<div class="hn-sb-art">' + (art || H.ico(H.subIco(s.sub), null, 110)) + '</div>') +
                  '<div class="hn-sb-s"><span class="hn-wash">' +
                  E(s.sub) +
                  '</span></div>' +
                  (function () {
                    var ns = CW.str(s.name)
                      .split(/[、，,\s]+/)
                      .filter(Boolean);
                    return ns.length > 1
                      ? '<div class="hn-sb-n many n' +
                          Math.min(4, ns.length) +
                          '">' +
                          ns.map(E).join('<i>、</i>') +
                          '</div>'
                      : '<div class="hn-sb-n" data-fit="' + (cw - 50) + '">' + E(s.name) + '</div>';
                  })() +
                  (sc
                    ? '<div class="hn-sb-sc"><span class="hn-wash">' +
                      H.num(sc, '分', '', 0.5 + i * 0.12) +
                      '</span>' +
                      H.ico('medal', { a: 'var(--g2)', b: '#e85d5d', s: 'var(--g3)' }, two ? 54 : 76) +
                      '</div>'
                    : '') +
                  '</div>'
                );
              })
              .join('') +
            (!two && n <= 3
              ? H.art(env, m, 'kids-cheer', 'left:50%;bottom:0;width:760px;margin-left:-380px')
              : '') +
            (m.illus ? H.art(env, m, 'bunting', 'right:-10px;top:-6px;width:400px') : '')
          );
        },
        { confetti: 1, deco: { branch: false, stars: false } },
      );
    },
  });
  CW.css.push(
    '.hn-sb-h{top:22px}.hn-sb-h .hn-title{font-size:88px}.hn-sb-h .hn-sub{font-size:32px;margin-top:2px}',
    '.hn-sb-c{display:flex;flex-direction:column;align-items:center;text-align:center;padding-top:18px}.hn-sb-cr{position:absolute;top:-62px;left:0;right:0;display:flex;justify-content:center}.hn-sb-art{height:136px;display:flex;align-items:center;justify-content:center;margin-top:10px}',
    '.hn-sb-s{font-size:56px;font-weight:900;letter-spacing:12px;margin-top:8px;color:var(--cink);-webkit-text-stroke:1px currentColor}.hn-sb-n{font-size:76px;font-weight:900;letter-spacing:6px;margin-top:6px;color:var(--cink);-webkit-text-stroke:2px currentColor;line-height:1.2}',
    '.hn-sb-n.many{white-space:normal;line-height:1.15;padding:0 18px;font-size:54px;-webkit-text-stroke:1.2px currentColor}.hn-sb-n.many i{font-style:normal;opacity:.6}.hn-sb-n.n3,.hn-sb-n.n4{font-size:42px}.hn-sb-c.sm .hn-sb-n.many{font-size:40px}.hn-sb-c.sm .hn-sb-n.n3,.hn-sb-c.sm .hn-sb-n.n4{font-size:30px}.hn-sb-sc{display:flex;align-items:center;gap:6px;margin-top:10px}.hn-sb-sc .hn-num{font-size:84px}.hn-sb-sc .hn-wash{padding:6px 26px}',
    '.hn-sb-c.sm{padding-top:26px}.hn-sb-c.sm .hn-sb-cr{top:-40px}.hn-sb-c.sm .hn-sb-s{font-size:40px}.hn-sb-c.sm .hn-sb-n{font-size:58px}.hn-sb-c.sm .hn-sb-sc .hn-num{font-size:60px}',
  );

  /* 7 进步之星 */
  CW.hdef('hn-prog', {
    name: '进步之星',
    ico: '📈',
    desc: '谁进步了多少：从多少分到多少分',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'prog' },
      { k: 'tag', t: 'text', l: '每人头上的小彩带', ph: '比如：总分进步' },
      {
        k: 'items',
        t: 'list',
        l: '进步之星',
        row: 'name',
        max: 5,
        add: '加一个人',
        of: [
          { k: 'name', t: 'text', l: '名字' },
          { k: 'from', t: 'text', l: '上次', score: 1 },
          { k: 'to', t: 'text', l: '这次', score: 1 },
          { k: 'd', t: 'text', l: '进步', ph: '空着就自动算', score: 1 },
        ],
      },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'prog2' },
    ],
    arts: ['climb-1', 'climb-2', 'climb-3', 'branch'],
    presets: [
      {
        name: '进步之星',
        p: demo({
          title: '进步之星',
          sub: '今天的你，比昨天更进一步',
          tag: '总分进步',
          items: [
            { name: '周奕辰', from: '236', to: '258' },
            { name: '苏念安', from: '263', to: '282' },
            { name: '顾言希', from: '252', to: '269' },
          ],
          slogan: '每一步向前，都值得掌声',
        }),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 5),
        n = Math.max(1, it.length),
        cw = Math.min(500, (1520 - (n - 1) * 24) / n),
        x0 = (1600 - (n * cw + (n - 1) * 24)) / 2;
      return H.mount(
        host,
        p,
        env,
        'prog',
        function (m) {
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-pr-h' }) +
            it
              .map(function (s, i) {
                var d = CW.str(s.d).trim();
                if (!d && isFinite(parseFloat(s.from)) && isFinite(parseFloat(s.to)))
                  d = H.signed(String(Math.round((parseFloat(s.to) - parseFloat(s.from)) * 10) / 10));

                var aw = Math.round(Math.min(280, cw * 0.56)),
                  tw = Math.round(cw - (m.illus ? aw * 0.62 : 0) - 24);
                return (
                  '<div class="hn-pr-c' +
                  H.k([0, 1, 2, 3, 0][i]) +
                  '" style="left:' +
                  (x0 + i * (cw + 24)) +
                  'px;width:' +
                  cw +
                  'px' +
                  (m.illus ? ';padding-left:' + Math.round(aw * 0.62) + 'px' : '') +
                  '">' +
                  (p.tag
                    ? '<div class="hn-rib hn-a" style="--d:' +
                      (0.25 + i * 0.12).toFixed(2) +
                      's"><span>' +
                      E(p.tag) +
                      '</span></div>'
                    : '') +
                  '<div class="hn-pr-n hn-a" style="--d:' +
                  (0.35 + i * 0.12).toFixed(2) +
                  's"><span class="hn-wash" data-fit="' +
                  Math.round(cw - (m.illus ? aw * 0.62 : 0) - 40) +
                  '">' +
                  E(s.name) +
                  '</span></div>' +
                  (m.hide
                    ? '<div class="hn-pr-d hn-a" style="--d:' +
                      (0.5 + i * 0.12).toFixed(2) +
                      's"><span class="hn-pr-arrow">' +
                      H.ico('up', null, 120) +
                      '</span></div>'
                    : '<div class="hn-pr-d hn-pop" data-fit="' +
                      tw +
                      '" style="--d:' +
                      (0.5 + i * 0.12).toFixed(2) +
                      's">' +
                      H.num(d, '分', 'hn-plus', 0.6 + i * 0.15) +
                      '</div>' +
                      (s.from && s.to
                        ? '<div class="hn-pr-ft hn-a" data-fit="' +
                          tw +
                          '" style="--d:' +
                          (0.7 + i * 0.12).toFixed(2) +
                          's"><span class="hn-wash">' +
                          E(s.from) +
                          '分 → ' +
                          E(s.to) +
                          '分</span></div>'
                        : '')) +
                  (m.illus
                    ? H.art(env, m, 'climb-' + ((i % 3) + 1), 'left:0;bottom:0;width:' + aw + 'px', '')
                    : '<div class="hn-pr-art">' + H.steps(i) + '</div>') +
                  '</div>'
                );
              })
              .join('') +
            H.banner(p.slogan, 'hn-pr-bn')
          );
        },
        { confetti: 1, deco: { sx: 1460, sy: 140 } },
      );
    },
  });
  H.steps = function (i) {
    return '<svg viewBox="0 0 260 200" width="240"><path d="M10 190h240v-60h-70v-50h-70v-50H40v160z" fill="var(--cw)" stroke="var(--c)" stroke-width="5" stroke-linejoin="round"/><path d="M60 120l60-50 40 30 70-70" fill="none" stroke="var(--plus)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/><path d="M200 26h34v34" fill="none" stroke="var(--plus)" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  };
  CW.css.push(
    '.hn-pr-h{top:34px}.hn-pr-h .hn-title{font-size:104px;letter-spacing:12px}.hn-pr-h .hn-sub{font-size:34px}',
    '.hn-pr-c{position:absolute;top:270px;bottom:120px;display:flex;flex-direction:column;align-items:center;z-index:2}',
    '.hn-rib{position:relative;height:62px;padding:0 50px;display:flex;align-items:center;font-size:30px;font-weight:900;letter-spacing:4px;color:var(--cd);background:var(--cw);clip-path:polygon(0 0,100% 0,calc(100% - 24px) 50%,100% 100%,0 100%,24px 50%)}.hn-th-water .hn-rib{background:rgba(236,141,125,.42);color:#9c2f1f}.hn-th-red .hn-rib{background:var(--gold);color:#8a0d14}.hn-th-night .hn-rib{background:var(--k1);color:#0d1b3d}',
    '.hn-pr-n{font-size:72px;font-weight:900;letter-spacing:6px;margin-top:20px;-webkit-text-stroke:2px currentColor}.hn-pr-n .hn-wash::after{background:var(--hl)}',
    '.hn-pr-d{margin-top:4px;font-size:132px;line-height:1}.hn-pr-d .hn-num{font-size:1em;color:var(--plus)}.hn-pr-d .hn-num small{font-size:.5em}.hn-pr-ft{font-size:34px;font-weight:900;margin-top:6px;white-space:nowrap;font-family:' +
      NUMF +
      '}.hn-pr-ft .hn-wash::after{background:var(--hl2)}',
    '.hn-pr-art{flex:1;display:flex;align-items:flex-end;justify-content:center;min-height:0}.hn-ill .hn-pr-c{top:250px;bottom:110px}.hn-ill .hn-pr-d{font-size:116px}',
    '.hn-pr-bn{bottom:28px}.hn-prog .hn-foot{bottom:36px}',
  );

  /* 8 突破之星 */
  CW.hdef('hn-break', {
    name: '突破之星',
    ico: '🌟',
    desc: '超越自己：首次突破、刷新纪录、连续进步',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'break' },
      {
        k: 'items',
        t: 'list',
        l: '突破之星',
        row: 'name',
        max: 4,
        add: '加一个人',
        of: [
          { k: 'name', t: 'text', l: '名字' },
          { k: 'score', t: 'text', l: '分数', score: 1 },
          { k: 'badge', t: 'text', l: '彩带上的字', ph: '比如：首次突破 280 分' },
        ],
      },
    ],
    arts: ['kid-l', 'kid-r'],
    presets: [
      {
        name: '突破之星',
        p: demo({
          title: '突破之星',
          sub: '超越自己，也是一种冠军',
          items: [
            { name: '周可欣', score: '283', badge: '首次突破 280 分' },
            { name: '江沐辰', score: '274', badge: '刷新个人纪录' },
            { name: '陆以安', score: '269', badge: '连续三次进步' },
          ],
        }),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 4),
        n = Math.max(1, it.length),
        cw = Math.min(440, (1480 - (n - 1) * 40) / n),
        x0 = (1600 - (n * cw + (n - 1) * 40)) / 2,
        shp = [H.ring, H.scallop, H.shield];
      return H.mount(
        host,
        p,
        env,
        'break',
        function (m) {
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-bk-h' }) +
            it
              .map(function (s, i) {
                var sc = H.sc(m, s.score),
                  k = [3, 0, 2, 1][i];
                return (
                  '<div class="hn-bk-c' +
                  H.k(k) +
                  ' hn-pop" style="left:' +
                  (x0 + i * (cw + 40)) +
                  'px;width:' +
                  cw +
                  'px;height:' +
                  cw +
                  'px;--d:' +
                  (0.3 + i * 0.16) +
                  's">' +
                  shp[i % 3](cw) +
                  (i % 3 === 0 ? '<div class="hn-bk-lr">' + H.laurel(300, 300) + '</div>' : '') +
                  '<div class="hn-bk-in"><div class="hn-bk-ic">' +
                  H.ico(
                    ['star', 'book', 'sprout', 'rocket'][i % 4],
                    { a: 'var(--g2)', b: 'var(--k2)', s: 'var(--line)' },
                    56,
                  ) +
                  '</div><div class="hn-bk-n" data-fit="' +
                  Math.round(cw * 0.66) +
                  '">' +
                  E(s.name) +
                  '</div>' +
                  (sc ? H.num(sc, '分', '', 0.6 + i * 0.15) : '') +
                  '</div>' +
                  (s.badge
                    ? '<div class="hn-bk-rb"><span data-fit="' +
                      Math.round(cw * 0.9) +
                      '">' +
                      E(s.badge) +
                      '</span></div>'
                    : '') +
                  '</div>'
                );
              })
              .join('') +
            '<div class="hn-bk-grass"></div>' +
            (m.illus
              ? H.art(env, m, 'kid-l', 'left:0;bottom:22px;width:150px') +
                H.art(env, m, 'kid-r', 'right:0;bottom:30px;width:126px')
              : '')
          );
        },
        { confetti: 1, deco: { branch: false, sx: 1420, sy: 150 } },
      );
    },
  });
  CW.css.push(
    '.hn-bk-h{top:52px}.hn-bk-h .hn-title{font-size:104px;letter-spacing:12px}.hn-bk-h .hn-sub{font-size:34px}',
    '.hn-bk-c{position:absolute;top:290px;z-index:2}.hn-bk-lr{position:absolute;inset:8%;opacity:.9}.hn-bk-lr .hn-laurel{width:100%;height:100%}.hn-bk-in{position:absolute;inset:16% 10% 26%;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;color:var(--cink)}',
    '.hn-bk-in .hn-num{color:var(--cnum)}.hn-bk-n{font-size:72px;font-weight:900;letter-spacing:6px;-webkit-text-stroke:2px currentColor;line-height:1.15}.hn-bk-in .hn-num{font-size:68px}',
    '.hn-bk-rb{position:absolute;left:0;right:0;bottom:2%;height:86px;display:flex;align-items:center;justify-content:center;font-size:34px;font-weight:900;letter-spacing:2px;color:var(--cd);background:var(--cw);clip-path:polygon(0 12%,100% 12%,94% 56%,100% 100%,0 100%,6% 56%);padding:10px 50px 0}.hn-bk-rb::before{content:"";position:absolute;inset:12% 0 0;border:3px solid var(--c);opacity:.6;pointer-events:none}',
    '.hn-th-water .hn-bk-rb{background:rgba(255,255,255,.75)}.hn-th-water .hn-bk-rb::after{content:"";position:absolute;inset:12% 6% 0;background:var(--cw);z-index:-1}.hn-th-red .hn-bk-rb{background:var(--gold);color:#8a0d14}.hn-th-night .hn-bk-rb{background:#14275a;color:var(--c)}',
    '.hn-bk-grass{position:absolute;left:0;right:0;bottom:0;height:110px;background:radial-gradient(ellipse at 50% 120%,var(--k2w),transparent 70%);opacity:.9}',
  );

  /* 9 学习榜样 */
  CW.hdef('hn-model', {
    name: '学习榜样',
    ico: '⭐',
    desc: '课堂之星、阅读之星……称号 + 名字 + 一句话',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'model' },
      {
        k: 'items',
        t: 'list',
        l: '榜样',
        row: 'title',
        max: 6,
        add: '加一个',
        of: [
          { k: 'title', t: 'text', l: '称号' },
          { k: 'name', t: 'text', l: '名字' },
          { k: 'note', t: 'text', l: '一句话' },
          { k: 'photo', t: 'img', l: '照片（可以不放）' },
        ],
      },
    ],
    arts: ['model-hand', 'model-read', 'model-write', 'model-pair', 'branch'],
    presets: [
      {
        name: '学习榜样',
        p: demo({
          title: '学习榜样',
          sub: '好习惯，让成长看得见',
          items: [
            { title: '课堂之星', name: '陈一诺', note: '积极思考' },
            { title: '阅读之星', name: '许星然', note: '坚持阅读' },
            { title: '自律之星', name: '宋子墨', note: '认真自律' },
            { title: '互助之星', name: '何雨桐', note: '乐于分享' },
          ],
        }),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 6),
        n = it.length,
        cols = n <= 2 ? n : n <= 4 ? 2 : 3,
        rows = Math.ceil(n / Math.max(1, cols)),
        gw = 1520,
        gh = 610,
        cw = (gw - (cols - 1) * 30) / Math.max(1, cols),
        ch = (gh - (rows - 1) * 26) / Math.max(1, rows),
        arts = ['model-hand', 'model-read', 'model-write', 'model-pair'];
      return H.mount(
        host,
        p,
        env,
        'model',
        function (m) {
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-md-h' }) +
            it
              .map(function (s, i) {
                var r = Math.floor(i / cols),
                  c = i % cols,
                  ph = env.asset(s.photo),
                  pic = ph
                    ? '<div class="hn-md-ph"><img src="' + ph + '" alt=""></div>'
                    : m.illus
                      ? H.art(env, m, arts[i % 4], 'position:relative;max-width:100%;max-height:100%')
                      : H.ico(
                          ['hand', 'book', 'clock', 'heart', 'bulb', 'chat'][i % 6],
                          null,
                          Math.min(150, ch * 0.5),
                        );
                return (
                  '<div class="hn-card hn-md-c' +
                  H.k([1, 0, 2, 3, 0, 1][i]) +
                  ' hn-a" style="left:' +
                  (40 + c * (cw + 30)) +
                  'px;top:' +
                  (215 + r * (ch + 26)) +
                  'px;width:' +
                  cw +
                  'px;height:' +
                  ch +
                  'px;--d:' +
                  (0.25 + i * 0.13) +
                  's"><div class="hn-md-pic" style="width:' +
                  Math.round(cw * 0.46) +
                  'px">' +
                  pic +
                  '</div>' +
                  '<div class="hn-md-t"><div class="hn-md-ti">' +
                  H.ico('star', { a: 'var(--g2)', s: 'var(--g3)' }, cols === 3 ? 36 : 46) +
                  '<span class="hn-wash">' +
                  E(s.title) +
                  '</span></div><div class="hn-md-n" data-fit="' +
                  Math.round(cw * 0.5) +
                  '">' +
                  E(s.name) +
                  '</div>' +
                  (s.note ? '<div class="hn-md-no">' + E(s.note) + '</div>' : '') +
                  '</div></div>'
                );
              })
              .join('') +
            (m.illus ? H.art(env, m, 'books', 'right:180px;bottom:16px;width:120px') : '')
          );
        },
        { deco: { sx: 1300, sy: 80 } },
      );
    },
  });
  CW.css.push(
    '.hn-md-h{top:20px}.hn-md-h .hn-title{font-size:96px;letter-spacing:12px}.hn-md-h .hn-sub{font-size:32px}',
    '.hn-md-c{display:flex;align-items:center;padding:14px 22px;gap:10px;overflow:hidden}.hn-md-pic{height:100%;display:flex;align-items:center;justify-content:center;flex:none}.hn-md-ph{width:86%;aspect-ratio:1;border-radius:50%;overflow:hidden;border:6px solid var(--c)}.hn-md-ph img{width:100%;height:100%;object-fit:cover}',
    '.hn-md-t{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;text-align:center;color:var(--cink)}.hn-md-ti{display:flex;align-items:center;gap:8px;font-size:38px;font-weight:900;letter-spacing:3px}',
    '.hn-md-n{font-size:84px;font-weight:900;letter-spacing:6px;-webkit-text-stroke:2px currentColor;line-height:1.2;margin-top:4px;position:relative;z-index:0}.hn-md-n::after{content:"";position:absolute;left:-10px;right:-10px;bottom:4px;height:22%;z-index:-1;background:var(--cw);filter:url(#hnWash)}',
    '.hn-md-no{font-size:34px;font-weight:800;letter-spacing:4px;margin-top:6px;display:flex;align-items:center;gap:12px}.hn-md-no::before,.hn-md-no::after{content:"";width:26px;height:26px;background:linear-gradient(var(--c),var(--c)) 0 30%/100% 4px no-repeat,linear-gradient(var(--c),var(--c)) 0 70%/100% 4px no-repeat;transform:skewY(-20deg);opacity:.8}',
    '.hn-model .hn-md-c[style*="width:4"] .hn-md-n{font-size:64px}',
  );

  /* 10 优秀学习小组 */
  CW.hdef('hn-group', {
    name: '优秀学习小组',
    ico: '🚩',
    desc: '小组名、一句评价、组员',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'group' },
      {
        k: 'items',
        t: 'list',
        l: '小组',
        row: 'name',
        max: 4,
        add: '加一个组',
        of: [
          { k: 'name', t: 'text', l: '组名' },
          { k: 'tag', t: 'text', l: '一句评价' },
          { k: 'members', t: 'text', l: '组员（可以不写）', ph: '用顿号隔开' },
        ],
      },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'group2' },
    ],
    arts: ['group-a', 'group-b', 'group-c', 'books', 'bunting'],
    presets: [
      {
        name: '优秀学习小组',
        p: demo({
          title: '优秀学习小组',
          sub: '一个人努力，一群人闪光',
          items: [
            { name: '星河小组', tag: '合作互助', members: '' },
            { name: '追光小组', tag: '善于交流', members: '' },
            { name: '启航小组', tag: '共同进步', members: '' },
          ],
          slogan: '一起学习，一起闪耀',
        }),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 4),
        n = Math.max(1, it.length),
        cw = Math.min(480, (1500 - (n - 1) * 30) / n),
        x0 = (1600 - (n * cw + (n - 1) * 30)) / 2,
        arts = ['group-a', 'group-b', 'group-c'];
      return H.mount(
        host,
        p,
        env,
        'group',
        function (m) {
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-gp-h' }) +
            it
              .map(function (s, i) {
                var mem = CW.str(s.members)
                    .split(/[、，,\s]+/)
                    .filter(Boolean)
                    .slice(0, 8),
                  pic = m.illus
                    ? H.art(
                        env,
                        m,
                        arts[i % 3],
                        'position:relative;max-width:96%;max-height:' + (mem.length ? 200 : 290) + 'px',
                      )
                    : H.ico(['people', 'chat', 'rocket', 'star'][i % 4], null, mem.length ? 110 : 170);
                return (
                  '<div class="hn-card hn-gp-c' +
                  H.k([3, 0, 2, 1][i]) +
                  ' hn-a" style="left:' +
                  (x0 + i * (cw + 30)) +
                  'px;width:' +
                  cw +
                  'px;--d:' +
                  (0.25 + i * 0.15) +
                  's"><div class="hn-pen">' +
                  H.ico(
                    ['star', 'sun', 'boat', 'rocket'][i % 4],
                    { a: '#fff', b: 'rgba(255,255,255,.6)', s: 'rgba(0,0,0,.15)' },
                    56,
                  ) +
                  '</div>' +
                  '<div class="hn-gp-n" data-fit="' +
                  (cw - 40) +
                  '">' +
                  E(s.name) +
                  '</div>' +
                  (s.tag ? '<div class="hn-gp-t"><span class="hn-wash">' + E(s.tag) + '</span></div>' : '') +
                  (mem.length
                    ? '<div class="hn-gp-m">' +
                      mem
                        .map(function (x) {
                          return '<span>' + E(x) + '</span>';
                        })
                        .join('') +
                      '</div>'
                    : '') +
                  '<div class="hn-gp-pic">' +
                  pic +
                  '</div></div>'
                );
              })
              .join('') +
            H.banner(p.slogan, 'hn-gp-bn') +
            (m.illus
              ? H.art(env, m, 'books', 'left:70px;top:110px;width:150px') +
                H.art(env, m, 'bunting', 'right:-10px;top:-6px;width:380px')
              : '')
          );
        },
        { deco: { branch: false, stars: false } },
      );
    },
  });
  CW.css.push(
    '.hn-gp-h{top:40px}.hn-gp-h .hn-title{font-size:100px;letter-spacing:10px}.hn-gp-h .hn-sub{font-size:32px}',
    '.hn-gp-c{top:262px;height:540px;display:flex;flex-direction:column;align-items:center;padding-top:94px;text-align:center;color:var(--cink)}',
    '.hn-pen{position:absolute;top:-26px;left:50%;width:150px;height:118px;margin-left:-75px;display:flex;justify-content:center;padding-top:16px;background:linear-gradient(#e85d4f,#c83c30);clip-path:polygon(0 0,100% 0,50% 100%)}.hn-pen::before{content:"";position:absolute;left:-10px;right:-10px;top:0;height:10px;background:var(--gold);border-radius:5px}.hn-th-night .hn-pen{background:linear-gradient(var(--k1),#c98c12)}.hn-th-red .hn-pen{background:linear-gradient(#ffd36a,#e0a321)}.hn-th-clean .hn-pen{background:linear-gradient(var(--c),var(--cd))}',
    '.hn-gp-n{font-size:72px;font-weight:900;letter-spacing:6px;-webkit-text-stroke:2px currentColor;line-height:1.2}.hn-gp-t{font-size:36px;font-weight:900;letter-spacing:6px;margin-top:8px}',
    '.hn-gp-m{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:14px 20px 0}.hn-gp-m span{font-size:26px;font-weight:800;padding:4px 14px;border-radius:20px;background:var(--cw)}',
    '.hn-gp-pic{flex:1;display:flex;align-items:flex-end;justify-content:center;width:100%;padding:0 8px 14px}.hn-gp-bn{bottom:22px;font-size:36px}.hn-group .hn-foot{bottom:30px}',
  );

  /* 11 下一站目标墙 */
  CW.hdef('hn-goal', {
    name: '下一站目标',
    ico: '🎯',
    desc: '下次考试的目标 + 几条约定',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语' },
      { k: 'label', t: 'text', l: '旗子上的小字' },
      { k: 'target', t: 'text', l: '目标' },
      { k: 'unit', t: 'text', l: '单位' },
      { k: 'now', t: 'text', l: '现在', ph: '比如：当前 258.6 分' },
      { k: 'goals', t: 'lines', l: '约定（一行一条，最多 4 条）' },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'goal' },
    ],
    arts: ['kids-march', 'branch'],
    presets: [
      {
        name: '下一站，更好的我们',
        p: demo({
          title: '下一站，更好的我们',
          sub: '班级成长目标墙',
          label: '班级均分目标',
          target: '265',
          unit: '分',
          now: '当前 258.6 分',
          goals: ['每天阅读 10 分钟', '每周整理一次错题', '遇到难题，主动提问'],
          slogan: '把目标写下来，把进步做出来',
        }),
      },
    ],
    mount: function (host, p, env) {
      var gl = CW.lines(p.goals).slice(0, 4),
        gi = ['book', 'pencil', 'hand', 'clock'];
      return H.mount(
        host,
        p,
        env,
        'goal',
        function (m) {
          var gh = gl.length > 3 ? 104 : 124;
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-gl-h', fit: 1100 }) +
            '<div class="hn-gl-flag hn-pop" style="--d:.2s"><svg viewBox="0 0 600 520" width="600" height="520"><rect x="40" y="30" width="16" height="490" rx="8" fill="#b98a5a" stroke="var(--line)" stroke-width="3"/><path d="M48 6l9 18 20 3-14.5 14 3.4 20L48 51.6 30.1 61l3.4-20L19 27l20-3z" fill="var(--g2)" stroke="var(--g3)" stroke-width="3"/><path d="M56 70c110-24 230 22 360-4 40-8 70-12 100-8l-20 320c-50-8-90 0-140 10-120 20-220-26-300-6z" fill="var(--flag)" stroke="var(--line)" stroke-width="3" stroke-linejoin="round"/></svg>' +
            '<div class="hn-gl-in"><div class="hn-gl-lb"><i class="hn-ray l"></i>' +
            E(p.label || '') +
            '<i class="hn-ray r"></i></div>' +
            H.num(p.target, p.unit, '', 0.4) +
            (p.now ? '<div class="hn-gl-now">' + E(p.now) + '</div>' : '') +
            '</div></div>' +
            '<div class="hn-gl-list">' +
            gl
              .map(function (g, i) {
                return (
                  '<div class="hn-card hn-gl-g' +
                  H.k([0, 1, 2, 3][i]) +
                  ' hn-a" style="height:' +
                  gh +
                  'px;--d:' +
                  (0.4 + i * 0.15) +
                  's">' +
                  H.ico(gi[i], null, gh * 0.62) +
                  '<span data-fit="660">' +
                  E(g) +
                  '</span></div>'
                );
              })
              .join('') +
            '</div>' +
            (m.illus ? H.art(env, m, 'kids-march', 'left:330px;bottom:96px;width:720px') : '') +
            H.banner(p.slogan, 'hn-gl-bn')
          );
        },
        { deco: { sx: 1340, sy: 130 } },
      );
    },
  });
  CW.css.push(
    '.hn-gl-h{top:44px}.hn-gl-h .hn-title{font-size:92px}.hn-gl-h .hn-sub{font-size:34px}',
    '.hn-gl-flag{position:absolute;left:36px;top:200px;width:600px;height:520px;z-index:2}.hn-gl-flag svg{position:absolute;inset:0}.hn-gl-in{position:absolute;left:70px;top:90px;width:450px;height:300px;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--cink)}',
    '.hn-gl-lb{display:flex;align-items:center;gap:12px;font-size:40px;font-weight:900;letter-spacing:3px}.hn-gl-lb .hn-ray{width:28px;height:36px}.hn-gl-in .hn-num{font-size:150px;color:var(--cnum)}.hn-gl-now{font-size:34px;font-weight:900;margin-top:4px}',
    '.hn-th-night .hn-gl-in,.hn-tone-dark .hn-gl-in{color:#0d1b3d}.hn-th-night .hn-gl-in .hn-num,.hn-tone-dark .hn-gl-in .hn-num{color:#0d1b3d}',
    '.hn-gl-list{position:absolute;left:700px;right:50px;top:220px;display:flex;flex-direction:column;gap:22px;z-index:2}.hn-gl-g{position:relative;display:flex;align-items:center;gap:30px;padding:0 40px;font-size:52px;font-weight:900;letter-spacing:3px;color:var(--cink);-webkit-text-stroke:1px currentColor}',
    '.hn-gl-bn{bottom:24px}.hn-goal .hn-foot{bottom:36px}',
  );

  /* 12 光荣榜 */
  CW.hdef('hn-roll', {
    name: '光荣榜',
    ico: '📜',
    desc: '前几名上领奖台，其余按名次列出来',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', ph: '比如：本次考试班级前十名' },
      {
        k: 'items',
        t: 'list',
        l: '名单（按名次排好）',
        row: 'name',
        max: 20,
        add: '加一个人',
        of: [
          { k: 'name', t: 'text', l: '名字' },
          { k: 'score', t: 'text', l: '分数', score: 1 },
        ],
      },
      { k: 'podium', t: 'bool', l: '前三名站上领奖台' },
    ],
    arts: ['branch'],
    presets: [
      {
        name: '光荣榜 · 前十名',
        p: demo({
          title: '光荣榜',
          sub: '本次考试班级前十名',
          podium: true,
          items: [
            { name: '林知夏', score: '298' },
            { name: '陈一诺', score: '295' },
            { name: '许星然', score: '293' },
            { name: '苏念安', score: '290' },
            { name: '何雨桐', score: '288' },
            { name: '宋子墨', score: '287' },
            { name: '周可欣', score: '283' },
            { name: '江沐辰', score: '281' },
            { name: '顾言希', score: '279' },
            { name: '陆以安', score: '276' },
          ],
        }),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 20),
        pod = p.podium !== false && it.length >= 3,
        rest = pod ? it.slice(3) : it,
        off = pod ? 3 : 0;
      return H.mount(
        host,
        p,
        env,
        'roll',
        function (m) {
          var h = H.head(p.title || '', p.sub, { cls: 'hn-rl-h' });
          if (pod) {
            var order = [1, 0, 2],
              hs = [300, 236, 190],
              medal = ['var(--g2)', '#c9d3e0', '#e0a272'];
            h +=
              '<div class="hn-rl-pod' +
              (rest.length ? '' : ' solo') +
              '">' +
              order
                .map(function (k, j) {
                  var s = it[k],
                    sc = H.sc(m, s.score);
                  return (
                    '<div class="hn-rl-col hn-a" style="--d:' +
                    (0.3 + (2 - k) * 0.25) +
                    's"><div class="hn-rl-who">' +
                    H.ico(
                      k === 0 ? 'crown' : 'medal',
                      { a: medal[k], b: '#e85d5d', s: 'var(--line)' },
                      k === 0 ? 86 : 64,
                    ) +
                    '<b data-fit="230">' +
                    E(s.name) +
                    '</b>' +
                    (sc ? H.num(sc, '分', '', 0.6) : '') +
                    '</div><div class="hn-card hn-rl-blk' +
                    H.k([3, 0, 1][k]) +
                    '" style="height:' +
                    hs[k] +
                    'px"><span>' +
                    (k + 1) +
                    '</span></div></div>'
                  );
                })
                .join('') +
              '</div>';
          }
          if (rest.length) {
            var cols = rest.length <= 7 ? 1 : 2,
              per = Math.ceil(rest.length / cols),
              left = pod ? 790 : 120,
              width = pod ? 760 : 1360;
            h +=
              '<div class="hn-rl-list" style="left:' +
              left +
              'px;width:' +
              width +
              'px;grid-template-columns:repeat(' +
              (pod ? cols : Math.min(4, Math.ceil(rest.length / 5))) +
              ',1fr);grid-template-rows:repeat(' +
              (pod ? per : Math.min(rest.length, 5)) +
              ',1fr)">' +
              rest
                .map(function (s, i) {
                  var sc = H.sc(m, s.score);
                  return (
                    '<div class="hn-card hn-rl-it' +
                    H.k(i % 4) +
                    ' hn-a" style="--d:' +
                    (0.9 + i * 0.06) +
                    's"><i>' +
                    (i + 1 + off) +
                    '</i><b data-fit="200">' +
                    E(s.name) +
                    '</b>' +
                    (sc ? '<em>' + E(sc) + '<small>分</small></em>' : '') +
                    '</div>'
                  );
                })
                .join('') +
              '</div>';
          }
          return h;
        },
        { confetti: 1, deco: { sx: 1430, sy: 70 } },
      );
    },
  });
  CW.css.push(
    '.hn-rl-h{top:26px}.hn-rl-h .hn-title{font-size:100px;letter-spacing:16px}.hn-rl-h .hn-sub{font-size:32px}',
    '.hn-rl-pod{position:absolute;left:60px;width:700px;bottom:80px;height:600px;display:flex;align-items:flex-end;gap:16px;z-index:2}.hn-rl-pod.solo{left:300px;width:1000px}.hn-rl-col{flex:1;display:flex;flex-direction:column;align-items:center}',
    '.hn-rl-who{display:flex;flex-direction:column;align-items:center;gap:2px;margin-bottom:12px}.hn-rl-who b{font-size:56px;font-weight:900;letter-spacing:4px;-webkit-text-stroke:1.5px currentColor;line-height:1.2}.hn-rl-who .hn-num{font-size:52px}',
    '.hn-rl-blk{position:relative;width:100%;border-radius:22px 22px 6px 6px;display:flex;justify-content:center;padding-top:16px;background:linear-gradient(var(--cw),transparent 140%)}.hn-rl-blk span{font-family:' +
      NUMF +
      ';font-size:110px;font-weight:900;color:var(--c);line-height:1}',
    '.hn-rl-list{position:absolute;top:226px;bottom:84px;display:grid;gap:14px 22px;z-index:2}.hn-rl-it{position:relative;display:flex;align-items:center;gap:20px;padding:0 26px;color:var(--cink)}',
    '.hn-rl-it i{font-style:normal;width:56px;height:56px;flex:none;border-radius:50%;display:grid;place-items:center;background:var(--cw);font-family:' +
      NUMF +
      ';font-size:28px;font-weight:900;color:var(--cd)}.hn-rl-it b{font-size:42px;font-weight:900;letter-spacing:4px;flex:1}.hn-rl-it em{font-style:normal;font-family:' +
      NUMF +
      ';font-size:40px;font-weight:900;color:var(--cnum)}.hn-rl-it em small{font-size:.5em;font-family:' +
      F +
      '}',
  );

  /* 13 成绩分布（汇报用） */
  CW.hdef('hn-dist', {
    name: '成绩分布',
    ico: '📉',
    desc: '各分数段人数 + 平均分、优秀率、及格率，家长会汇报用',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语' },
      {
        k: 'bands',
        t: 'list',
        l: '分数段',
        row: 'l',
        max: 8,
        add: '加一段',
        of: [
          { k: 'l', t: 'text', l: '分数段' },
          { k: 'n', t: 'num', l: '人数' },
        ],
      },
      { k: 'avg', t: 'text', l: '平均分' },
      { k: 'good', t: 'text', l: '优秀率', ph: '比如：45%' },
      { k: 'pass', t: 'text', l: '及格率', ph: '比如：98%' },
      { k: 'note', t: 'text', l: '说明', ph: '比如：优秀 = 255 分以上，及格 = 180 分以上' },
    ],
    arts: ['kids-read'],
    presets: [
      {
        name: '成绩分布',
        p: demo({
          title: '成绩分布',
          sub: '每一段，都有正在努力的人',
          bands: [
            { l: '270–300', n: 9 },
            { l: '240–269', n: 17 },
            { l: '210–239', n: 9 },
            { l: '180–209', n: 4 },
            { l: '180 以下', n: 1 },
          ],
          avg: '258.6',
          good: '45%',
          pass: '98%',
          note: '优秀：255 分及以上　及格：180 分及以上',
        }),
      },
    ],
    mount: function (host, p, env) {
      var bd = H.list(p.bands, 8),
        mx = Math.max.apply(
          null,
          bd
            .map(function (b) {
              return +b.n || 0;
            })
            .concat([1]),
        );
      function ring(v, i) {
        var x = H.parse(v),
          r = x ? Math.min(100, x.v) / 100 : 0,
          C = 2 * Math.PI * 70;
        return (
          '<svg viewBox="0 0 180 180" width="180" height="180"><circle cx="90" cy="90" r="70" fill="none" stroke="var(--cw)" stroke-width="22"/><circle class="hn-ds-arc" cx="90" cy="90" r="70" fill="none" stroke="var(--c)" stroke-width="22" stroke-linecap="round" stroke-dasharray="' +
          (C * r).toFixed(1) +
          ' ' +
          C.toFixed(1) +
          '" transform="rotate(-90 90 90)" style="--d:' +
          (0.6 + i * 0.2) +
          's"/></svg>'
        );
      }
      return H.mount(
        host,
        p,
        env,
        'dist',
        function (m) {
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-ds-h' }) +
            '<div class="hn-card hn-k0 hn-ds-chart hn-a" style="--d:.2s">' +
            bd
              .map(function (b, i) {
                var h = ((+b.n || 0) / mx) * 100;
                return (
                  '<div class="hn-ds-col' +
                  H.k(i) +
                  '"><b class="hn-num"><b class="hn-cnt" data-to="' +
                  (+b.n || 0) +
                  '" data-dec="0" data-pre="" data-pct="" data-d="' +
                  (0.4 + i * 0.1) +
                  '">' +
                  (+b.n || 0) +
                  '</b><small>人</small></b><i style="height:' +
                  h.toFixed(1) +
                  '%;--d:' +
                  (0.3 + i * 0.1) +
                  's"></i><span>' +
                  E(b.l) +
                  '</span></div>'
                );
              })
              .join('') +
            '</div>' +
            '<div class="hn-ds-st">' +
            [
              ['平均分', p.avg, '分', 'book'],
              ['优秀率', p.good, '', 'star'],
              ['及格率', p.pass, '', 'medal'],
            ]
              .map(function (x, i) {
                return (
                  '<div class="hn-card hn-ds-s' +
                  H.k([3, 1, 2][i]) +
                  ' hn-a" style="--d:' +
                  (0.4 + i * 0.15) +
                  's">' +
                  (i
                    ? '<div class="hn-ds-ring">' +
                      ring(x[1], i) +
                      H.num(x[1], '', '', 0.5 + i * 0.2) +
                      '</div>'
                    : H.ico(x[3], null, 90) + H.num(x[1], x[2], '', 0.4)) +
                  '<span class="hn-lbl"><span class="hn-wash">' +
                  x[0] +
                  '</span></span></div>'
                );
              })
              .join('') +
            '</div>' +
            (p.note ? '<div class="hn-ds-note hn-a" style="--d:1s">' + E(p.note) + '</div>' : '')
          );
        },
        { deco: { sx: 1460, sy: 120 } },
      );
    },
  });
  CW.css.push(
    '.hn-ds-h{top:26px}.hn-ds-h .hn-title{font-size:96px;letter-spacing:12px}.hn-ds-h .hn-sub{font-size:32px}',
    '.hn-ds-chart{left:40px;top:220px;width:930px;height:560px;display:flex;align-items:flex-end;gap:22px;padding:30px 34px 20px}.hn-ds-col{flex:1;height:100%;display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:10px;color:var(--cink)}',
    '.hn-ds-col i{width:78%;border-radius:16px 16px 4px 4px;background:linear-gradient(var(--c),var(--cw));transform-origin:50% 100%;animation:hnGrow 1s cubic-bezier(.2,.8,.3,1) both;animation-delay:var(--d)}@keyframes hnGrow{from{transform:scaleY(0)}to{transform:none}}',
    '.hn-ds-col .hn-num{font-size:54px}.hn-ds-col span{font-size:26px;font-weight:800;white-space:nowrap;font-family:' +
      NUMF +
      '}',
    '.hn-ds-st{position:absolute;left:1000px;right:40px;top:220px;height:560px;display:flex;flex-direction:column;gap:20px}.hn-ds-s{position:relative;flex:1;display:flex;align-items:center;gap:20px;padding:0 30px}.hn-ds-s .hn-num{font-size:78px;flex:1}.hn-ds-s .hn-lbl{font-size:32px}',
    '.hn-ds-ring{position:relative;width:150px;height:150px;flex:none}.hn-ds-ring svg{width:150px;height:150px}.hn-ds-ring .hn-num{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;font-size:40px}.hn-ds-s:has(.hn-ds-ring) .hn-lbl{flex:1}',
    '.hn-ds-arc{animation:hnDash 1.4s cubic-bezier(.2,.8,.3,1) both;animation-delay:var(--d)}@keyframes hnDash{from{stroke-dasharray:0 999}}',
    '.hn-ds-note{position:absolute;left:40px;right:40px;bottom:60px;text-align:center;font-size:26px;font-weight:700;color:var(--ink2);letter-spacing:2px}',
  );

  /* ---------- 标语库：不用 AI 也能「换一句」 ---------- */
  H.SLOGANS = {
    cover: ['每一份努力，都闪闪发光', '把汗水写成荣誉', '为每一次认真喝彩', '成长路上，你们最亮'],
    moment: [
      '每一份努力，都闪闪发光',
      '认真的样子最好看',
      '一起努力，一起闪光',
      '今天的荣誉，属于每一个认真的你',
    ],
    class: ['看见成绩，也看见成长', '每一分，都是认真的回报', '稳步向前，未来可期', '一起把班级变得更好'],
    top: ['专注积累，闪耀此刻', '日积月累，终成高峰', '认真，是最好的天赋', '把每一天都过得很扎实'],
    subs: ['每一份热爱，都有闪光的力量', '热爱可抵岁月漫长', '把喜欢的事做到极致', '你的专注，我们都看见了'],
    prog: ['今天的你，比昨天更进一步', '进步，就是最好的答卷', '每天进步一点点', '努力的人，自带光芒'],
    prog2: ['每一步向前，都值得掌声', '慢一点没关系，别停下就好', '向前一步，就有新的风景', '为你的坚持鼓掌'],
    break: [
      '超越自己，也是一种冠军',
      '昨天的自己，就是最好的对手',
      '突破，从不放弃开始',
      '你比自己想象的更强',
    ],
    model: ['好习惯，让成长看得见', '榜样就在身边', '向身边的光靠近', '好习惯成就好未来'],
    group: ['一个人努力，一群人闪光', '团结就是力量', '一起出发，走得更远', '同心同行，共同成长'],
    group2: ['一起学习，一起闪耀', '我们是最棒的团队', '携手同行，共赴山海', '合作让每个人都更强'],
    goal: [
      '把目标写下来，把进步做出来',
      '下一站，更好的我们',
      '心中有目标，脚下有力量',
      '稳扎稳打，步步向前',
    ],
  };
});
/* 导出班级大屏时只带课件内核和 cw-rt-honor*.js 这两段 */
CW_PARTS[CW_PARTS.length - 1].honor = true;
