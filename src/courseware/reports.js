import { CW_PARTS } from './parts.js';
/* =========================================================
   班级大屏 · 第二批模板：成绩达标、成绩寄语卡、班级事务（课程表、作业、值日、期末倒计时、一周计划、通知、放假、返校）、工作汇报（月度总览、常规、家校、关怀、安全、活动）
   规矩同 cw-rt-honor.js：会原样写进导出的 HTML，不能有反引号和 script 的结束标签；只用 CW.* 和 CW.hn 里的小工具
   ========================================================= */
CW_PARTS.push(function (CW) {
  var H = CW.hn,
    E = CW.esc,
    IC = H.IC,
    NUMF = H.NUMF;
  var DM_S = { cls: '四年级（3）班', exam: '成绩汇报' },
    DM_D = { cls: '四年级（3）班', exam: '日常展示' },
    DM_W = { cls: '四年级（3）班', exam: '11 月工作汇报' };
  function dm(p, m) {
    p._m = m;
    return p;
  }

  /* ---------- 新图标（没有插画的画风用） ---------- */
  IC.phone =
    '<rect x="13" y="4" width="22" height="40" rx="4" fill="#fff"/><rect x="16" y="9" width="16" height="26" rx="1.5" fill="A"/><circle cx="24" cy="39.5" r="1.6" fill="B"/>';
  IC.folder =
    '<path d="M5 13a3 3 0 0 1 3-3h10l4 4h18a3 3 0 0 1 3 3v20a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3z" fill="A"/><path d="M5 20h38" fill="none"/><rect x="15" y="25" width="18" height="7" rx="1.5" fill="#fff"/>';
  IC.mega =
    '<path d="M7 19h8l18-10v30L15 29H7z" fill="A"/><path d="M15 29l3 11h6l-3-11" fill="B"/><path d="M38 17c3 2 3 12 0 14" fill="none" stroke-width="3"/>';
  IC.tools =
    '<path d="M12 36L30 18" fill="none" stroke-width="6" stroke="B"/><path d="M28 8a8 8 0 0 0 9 11l-4-4 1-4 4-1 4 4A8 8 0 0 0 28 8z" fill="A"/><path d="M36 36L18 18" fill="none" stroke-width="5" stroke="A"/><path d="M14 14l-6-6 2-2 6 6" fill="B"/>';
  IC.clip =
    '<rect x="9" y="8" width="30" height="36" rx="3" fill="#fff"/><rect x="17" y="4" width="14" height="8" rx="2" fill="A"/><path d="M15 21l3 3 5-6M15 32l3 3 5-6M27 21h7M27 32h7" fill="none" stroke="A" stroke-width="2.6"/>';
  IC.calendar =
    '<rect x="6" y="10" width="36" height="32" rx="4" fill="#fff"/><path d="M6 14a4 4 0 0 1 4-4h28a4 4 0 0 1 4 4v6H6z" fill="A"/><path d="M15 6v8M33 6v8" fill="none" stroke-width="3"/><path d="M17 31l5 5 9-10" fill="none" stroke="B" stroke-width="3.2"/>';
  IC.bag =
    '<path d="M14 16a10 10 0 0 1 20 0" fill="none" stroke-width="3"/><rect x="8" y="14" width="32" height="29" rx="8" fill="A"/><rect x="15" y="27" width="18" height="10" rx="3" fill="B"/>';
  IC.bottle =
    '<rect x="17" y="4" width="14" height="6" rx="2" fill="B"/><path d="M15 12h18v28a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4z" fill="#fff"/><path d="M15 24h18v16a4 4 0 0 1-4 4H19a4 4 0 0 1-4-4z" fill="A"/>';
  IC.rope =
    '<path d="M12 30c0-20 24-20 24 0" fill="none" stroke-width="2.6"/><rect x="7" y="29" width="9" height="14" rx="4" fill="A"/><rect x="32" y="29" width="9" height="14" rx="4" fill="A"/>';
  IC.broom =
    '<path d="M33 5L21 27" fill="none" stroke-width="3.4"/><path d="M14 24l12 6-4 13c-6-1-12-4-15-8z" fill="A"/><path d="M12 33l9 4M10 37l8 4" fill="none"/>';
  IC.board =
    '<rect x="5" y="8" width="38" height="26" rx="2" fill="A"/><path d="M12 16h14M12 23h20" fill="none" stroke="#fff"/><path d="M16 34l-3 9M32 34l3 9" fill="none"/>';
  IC.shield =
    '<path d="M24 5c6 4 12 5 17 4v14c0 11-8 17-17 20C15 40 7 34 7 23V9c5 1 11 0 17-4z" fill="A"/><path d="M24 31s-8-5-8-10a4 4 0 0 1 8-1 4 4 0 0 1 8 1c0 5-8 10-8 10z" fill="#fff" stroke="none"/>';

  /* ---------- 可以换的配图：key → [名字, 插画, 没有插画时的图标] ---------- */
  var PICS = (H.PICS = {
    book: ['书本', 'ico-book', 'book'],
    open: ['打开的书', 'ico-open', 'book'],
    book4: ['书本和叶子', 'ico-book4', 'book'],
    book2: ['夹书签的书', 'ico-book2', 'book'],
    note: ['作业本', 'ico-note', 'pencil'],
    ruler: ['尺子', 'ico-ruler', 'ruler'],
    geo: ['三角尺', 'ico-geo', 'ruler'],
    abc: ['ABC', 'ico-abc', 'abc'],
    flask: ['烧瓶', 'ico-flask', 'flask'],
    flaskf: ['笑脸烧瓶', 'ico-flaskf', 'flask'],
    palette: ['调色盘', 'ico-palette', 'palette'],
    ball: ['足球', 'ico-ball', 'ball'],
    rope: ['跳绳', 'ico-rope', 'rope'],
    flag: ['小红旗', 'ico-flag', 'flag'],
    starnote: ['星星和笔记', 'ico-starnote', 'star'],
    star: ['星星', 'ico-star', 'star'],
    sprout: ['小芽', 'ico-sprout', 'sprout'],
    clock: ['闹钟', 'ico-clock', 'clock'],
    alarm: ['闹钟和太阳', 'ico-alarm', 'clock'],
    bag: ['书包', 'ico-bag', 'bag'],
    supply: ['课本文具', 'ico-supply', 'book'],
    bottle: ['水杯校服', 'ico-bottle', 'bottle'],
    phone: ['手机消息', 'ico-phone', 'phone'],
    heart: ['爱心', 'ico-heart', 'heart'],
    folder: ['文件夹', 'ico-folder', 'folder'],
    chat: ['对话气泡', 'ico-chat', 'chat'],
    calchk: ['打勾的日历', 'ico-calchk', 'calendar'],
    clip: ['检查单', 'ico-clip', 'clip'],
    mega: ['喇叭', 'ico-mega', 'mega'],
    tools: ['扳手', 'ico-tools', 'tools'],
    plan: ['复习计划', 'ico-plan', 'clip'],
    mistake: ['错题本', 'ico-mistake', 'pencil'],
    sleep: ['规律作息', 'ico-sleep', 'bed'],
    music: ['音符', '', 'note'],
    atom: ['原子', '', 'atom'],
    leaf: ['叶子', '', 'leaf'],
    globe: ['地球', '', 'globe'],
    scroll: ['书卷', '', 'scroll'],
    scale: ['天平', '', 'scale'],
    screen: ['电脑', '', 'screen'],
    trophy: ['奖杯', '', 'trophy'],
    bulb: ['灯泡', '', 'bulb'],
    /* 场景画（工作汇报、值日） */
    patrol: ['巡视', 'sc-patrol', 'clip'],
    remind: ['提醒', 'sc-remind', 'bulb'],
    follow: ['记录跟进', 'sc-follow', 'pencil'],
    call: ['打电话', 'sc-phone', 'phone'],
    face: ['当面交流', 'sc-face', 'chat'],
    online: ['线上回复', 'sc-online', 'screen'],
    meeting: ['主题班会', 'sc-meeting', 'flag'],
    sports: ['体育活动', 'sc-sports', 'ball'],
    labor: ['劳动体验', 'sc-labor', 'sprout'],
    share: ['分享会', 'sc-share', 'chat'],
    care: ['围桌谈心', 'sc-care', 'heart'],
    safety: ['安全巡查', 'sc-safety', 'shield'],
    sweep: ['扫地', 'duty-sweep', 'broom'],
    board: ['擦黑板', 'duty-board', 'board'],
    shelf: ['整理图书', 'duty-books', 'book'],
    plant: ['浇花', 'duty-plant', 'leaf'],
  });
  function opts(keys) {
    return keys.map(function (k) {
      return [k, PICS[k][0]];
    });
  }
  H.ICON_OPTS = opts([
    'book',
    'open',
    'book4',
    'book2',
    'note',
    'ruler',
    'geo',
    'abc',
    'flask',
    'flaskf',
    'palette',
    'ball',
    'rope',
    'flag',
    'starnote',
    'star',
    'sprout',
    'clock',
    'alarm',
    'bag',
    'supply',
    'bottle',
    'phone',
    'heart',
    'folder',
    'chat',
    'calchk',
    'clip',
    'mega',
    'tools',
    'plan',
    'mistake',
    'sleep',
    'music',
    'atom',
    'leaf',
    'globe',
    'scroll',
    'scale',
    'screen',
    'trophy',
    'bulb',
  ]);
  H.SCENE_OPTS = opts([
    'patrol',
    'remind',
    'follow',
    'call',
    'face',
    'online',
    'meeting',
    'sports',
    'labor',
    'share',
    'care',
    'safety',
    'sweep',
    'board',
    'shelf',
    'plant',
  ]);
  H.picArt = function (key) {
    var d = PICS[key];
    return d && d[1] ? d[1] : '';
  };
  /* 配图：水彩画风用插画，别的画风用图标。w 是宽度；scene 为真时没有插画就画一个大圆圈图标 */
  H.pic = function (env, m, key, w, o) {
    o = o || {};
    var d = PICS[key] || PICS.star,
      u = m.illus && d[1] ? env.asset('hn-' + d[1]) : '';
    if (u)
      return (
        '<img class="hn-pic' +
        (o.cls ? ' ' + o.cls : '') +
        '" src="' +
        u +
        '" alt="" draggable="false" style="' +
        (o.h ? 'height:' + o.h + 'px;width:auto;max-width:' + w + 'px' : 'width:' + w + 'px') +
        (o.style ? ';' + o.style : '') +
        '">'
      );
    var s = o.h ? Math.min(o.h, w) : w;
    return o.scene
      ? '<span class="hn-picf' +
          (o.cls ? ' ' + o.cls : '') +
          '" style="width:' +
          Math.round(s * 0.78) +
          'px;height:' +
          Math.round(s * 0.78) +
          'px">' +
          H.ico(d[2], null, Math.round(s * 0.5)) +
          '</span>'
      : H.ico(d[2], null, Math.round(s * 0.84), o.cls);
  };
  /* 科目 → 配图 */
  H.subPic = function (s) {
    s = CW.str(s);
    var t = [
      [/语文|国学|阅读|写作|书法/, 'book'],
      [/数学|奥数/, 'ruler'],
      [/英语|外语|日语|俄语/, 'abc'],
      [/科学/, 'flask'],
      [/化学/, 'flaskf'],
      [/美术|绘画/, 'palette'],
      [/体育|体锻|大课间/, 'ball'],
      [/音乐/, 'music'],
      [/物理/, 'atom'],
      [/生物/, 'leaf'],
      [/地理/, 'globe'],
      [/历史/, 'scroll'],
      [/道法|道德|政治|思品/, 'scale'],
      [/信息|科技|编程/, 'screen'],
      [/劳动/, 'sprout'],
      [/班会/, 'flag'],
      [/自习|早读|午读/, 'open'],
      [/心理/, 'heart'],
    ];
    for (var i = 0; i < t.length; i++) if (t[i][0].test(s)) return t[i][1];
    return 'star';
  };
  IC.bed =
    '<path d="M6 12v28M6 31h36v9" fill="none" stroke-width="3"/><rect x="9" y="22" width="11" height="8" rx="3.5" fill="#fff"/><path d="M21 22h17a4 4 0 0 1 4 4v5H21z" fill="A"/><path d="M30 6h7l-7 7h7" fill="none" stroke-width="2.5"/>';
  H.cbx = function () {
    return '<i class="hn-cbx"></i>';
  };
  /* 用到哪几张插画：模板固定的 + 每一项自己选的 */
  function artsOf(fixed, lists) {
    return function (p) {
      var out = fixed.slice();
      (lists || []).forEach(function (l) {
        H.list(p[l[0]], 12).forEach(function (x) {
          var a = H.picArt(l[1] === 'sub' ? H.subPic(x[l[2]]) : x[l[1]]);
          if (a && out.indexOf(a) < 0) out.push(a);
        });
      });
      if (p.ico) {
        var a = H.picArt(p.ico);
        if (a && out.indexOf(a) < 0) out.push(a);
      }
      return out;
    };
  }
  /* 彩带横幅（家校沟通的总数、本周作业的提交时间） */
  H.ribbon = function (w, h) {
    var t = Math.round(h * 0.28);
    return (
      '<svg class="hn-ribn" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '" width="' +
      w +
      '" height="' +
      h +
      '" preserveAspectRatio="none"><path d="M0 ' +
      t +
      'h' +
      w * 0.1 +
      'v' +
      (h - t * 2) +
      'H0l' +
      w * 0.04 +
      ' -' +
      (h - t * 2) / 2 +
      'z" fill="var(--cw)" stroke="var(--c)" stroke-width="3" stroke-linejoin="round"/><path d="M' +
      w +
      ' ' +
      t +
      'h-' +
      w * 0.1 +
      'v' +
      (h - t * 2) +
      'H' +
      w +
      'l-' +
      w * 0.04 +
      ' -' +
      (h - t * 2) / 2 +
      'z" fill="var(--cw)" stroke="var(--c)" stroke-width="3" stroke-linejoin="round"/><rect x="' +
      w * 0.07 +
      '" y="4" width="' +
      w * 0.86 +
      '" height="' +
      (h - 8) +
      '" rx="' +
      h * 0.18 +
      '" fill="var(--rib)" stroke="var(--c)" stroke-width="3"/></svg>'
    );
  };

  /* ===================== 成绩汇报 · 成绩达标情况 ===================== */
  CW.hdef('hn-reach', {
    name: '成绩达标情况',
    ico: '✅',
    desc: '几条分数线各有多少人过线，按门槛累计',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'basis', t: 'text', l: '统计口径', ph: '比如：按总分门槛统计 · 满分 300 分' },
      { k: 'total', t: 'text', l: '参考人数', keep: 1, hint: '填了会自动算出每条线的百分比' },
      {
        k: 'items',
        t: 'list',
        l: '分数线（最多 4 条）',
        row: 'line',
        max: 4,
        add: '加一条线',
        of: [
          { k: 'line', t: 'text', l: '分数线', ph: '180 分及以上' },
          { k: 'n', t: 'text', l: '人数', keep: 1 },
          { k: 'ico', t: 'sel', l: '配图', opts: H.ICON_OPTS },
        ],
      },
      { k: 'note', t: 'text', l: '卡片下面的小字' },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'reach' },
    ],
    arts: ['kid-bag-l', 'kid-bag-r', 'branch'],
    artsOf: artsOf(['kid-bag-l', 'kid-bag-r', 'branch'], [['items', 'ico']]),
    presets: [
      {
        name: '成绩达标情况',
        p: dm(
          {
            title: '成绩达标情况',
            basis: '按总分门槛统计 · 满分 300 分',
            total: '40',
            items: [
              { line: '180 分及以上', n: '40', ico: 'book4' },
              { line: '240 分及以上', n: '32', ico: 'sprout' },
              { line: '270 分及以上', n: '16', ico: 'star' },
            ],
            note: '按门槛累计统计',
            slogan: '看见每一步成长',
          },
          DM_S,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 4),
        tot = parseFloat(p.total),
        k = Math.max(1, it.length);
      return H.mount(
        host,
        p,
        env,
        'reach',
        function (m) {
          var cw = k >= 4 ? 300 : 360,
            gap = k >= 4 ? 32 : 46,
            x0 = (1600 - (k * cw + (k - 1) * gap)) / 2;
          return (
            H.head(p.title || '', p.basis, { cls: 'hn-rc-h', fit: 980 }) +
            '<div class="hn-rc-row" style="left:' +
            x0 +
            'px;gap:' +
            gap +
            'px">' +
            it
              .map(function (x, i) {
                var n = parseFloat(x.n),
                  pct = isFinite(n) && tot > 0 ? Math.round((n / tot) * 100) + '%' : '';
                return (
                  '<div class="hn-rc-c hn-a' +
                  H.k([0, 2, 3, 1][i]) +
                  '" style="width:' +
                  cw +
                  'px;--d:' +
                  (0.2 + i * 0.15) +
                  's"><div class="hn-rc-ic">' +
                  H.pic(env, m, x.ico || 'star', 200, { h: 110 }) +
                  '</div>' +
                  '<div class="hn-card hn-rc-in' +
                  H.k([0, 2, 3, 1][i]) +
                  '"><div class="hn-lbl"><span class="hn-wash" data-fit="' +
                  (cw - 70) +
                  '">' +
                  E(x.line || '') +
                  '</span></div>' +
                  H.num(x.n, '人', '', 0.4 + i * 0.15) +
                  (pct
                    ? '<div class="hn-rc-p"><span class="hn-wash">' +
                      H.num(pct, '', '', 0.6 + i * 0.15) +
                      '</span></div>'
                    : '') +
                  '</div></div>'
                );
              })
              .join('') +
            '</div>' +
            (p.note
              ? '<div class="hn-rc-note hn-a" style="--d:.9s"><i></i>' + E(p.note) + '<i></i></div>'
              : '') +
            H.banner(p.slogan) +
            (m.illus
              ? H.art(env, m, 'kid-bag-l', 'left:0;bottom:96px;width:' + (k >= 4 ? 170 : 230) + 'px') +
                H.art(env, m, 'kid-bag-r', 'right:0;bottom:96px;width:' + (k >= 4 ? 170 : 230) + 'px')
              : '')
          );
        },
        { deco: { sx: 1240, sy: 150 } },
      );
    },
  });
  CW.css.push(
    '.hn-rc-h .hn-title{font-size:92px}.hn-rc-h .hn-sub{font-size:36px;letter-spacing:4px}',
    '.hn-rc-row{position:absolute;top:262px;display:flex;z-index:2}.hn-rc-c{position:relative;height:470px}.hn-rc-ic{position:absolute;left:0;right:0;top:-12px;height:110px;display:flex;justify-content:center;align-items:flex-end;z-index:3}',
    '.hn-rc-in{position:absolute;left:0;right:0;top:80px;bottom:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px;padding-top:24px}.hn-rc-in .hn-lbl{font-size:40px}.hn-rc-in>.hn-num{font-size:150px}.hn-rc-p{font-size:62px;font-weight:900}.hn-rc-p .hn-num{font-size:1em}',
    '.hn-rc-note{position:absolute;left:0;right:0;top:752px;display:flex;justify-content:center;align-items:center;gap:20px;font-size:30px;font-weight:800;letter-spacing:4px;color:var(--ink);z-index:2}.hn-rc-note i{width:120px;height:3px;border-radius:2px;background:var(--k2);opacity:.6}',
  );

  /* ===================== 班级事务 · 今日课程表 ===================== */
  var LS_OF = [
    { k: 'n', t: 'text', l: '节次', ph: '第1节' },
    { k: 's', t: 'text', l: '课程' },
    { k: 't', t: 'text', l: '时间（选填）', ph: '8:00' },
  ];
  CW.hdef('hn-tt', {
    name: '今日课程表',
    ico: '🗓️',
    desc: '上午、下午各几节课，课前看一眼',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'tt' },
      { k: 'date', t: 'text', l: '日期（选填）', ph: '比如：12 月 10 日 星期四' },
      { k: 'am', t: 'list', l: '上午', row: 's', max: 6, add: '加一节', of: LS_OF },
      { k: 'pm', t: 'list', l: '下午', row: 's', max: 6, add: '加一节', of: LS_OF },
    ],
    arts: ['kids-tt', 'books2'],
    artsOf: artsOf(
      ['kids-tt', 'books2'],
      [
        ['am', 'sub', 's'],
        ['pm', 'sub', 's'],
      ],
    ),
    presets: [
      {
        name: '今日课程表',
        p: dm(
          {
            title: '今日课程表',
            sub: '课前准备好，学习更从容',
            date: '',
            am: [
              { n: '第1节', s: '语文', t: '' },
              { n: '第2节', s: '数学', t: '' },
              { n: '第3节', s: '英语', t: '' },
              { n: '第4节', s: '体育', t: '' },
            ],
            pm: [
              { n: '第5节', s: '科学', t: '' },
              { n: '第6节', s: '美术', t: '' },
            ],
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var am = H.list(p.am, 6),
        pm = H.list(p.pm, 6);
      return H.mount(
        host,
        p,
        env,
        'kebiao',
        function (m) {
          function col(l, label, kk, x, w, d) {
            var H0 = 610,
              top = 116,
              n = Math.max(1, l.length),
              rh = Math.min(118, Math.floor((H0 - top - 24) / Math.max(n, 3))),
              fs = Math.min(64, Math.round(rh * 0.52)),
              room = H0 - top - 24 - rh * l.length;
            return (
              '<div class="hn-card hn-kb-c hn-k' +
              kk +
              ' hn-a" style="left:' +
              x +
              'px;width:' +
              w +
              'px;--d:' +
              d +
              's"><div class="hn-kb-hd"><i class="hn-ray l"></i><span class="hn-wash">' +
              label +
              '</span><i class="hn-ray r"></i></div>' +
              '<div class="hn-kb-rows">' +
              l
                .map(function (r, i) {
                  return (
                    '<div class="hn-kb-r" style="height:' +
                    rh +
                    'px;font-size:' +
                    fs +
                    'px"><span class="hn-kb-ic">' +
                    H.pic(env, m, H.subPic(r.s), Math.round(rh * 1.25), { h: Math.round(rh * 0.82) }) +
                    '</span><b data-fit="' +
                    Math.round(w * 0.24) +
                    '">' +
                    E(r.n || '') +
                    '</b><span class="hn-kb-s" data-fit="' +
                    Math.round(w * 0.36) +
                    '">' +
                    E(r.s || '') +
                    '</span>' +
                    (r.t ? '<small>' + E(r.t) + '</small>' : '') +
                    '</div>'
                  );
                })
                .join('') +
              '</div>' +
              (m.illus && room >= 200 && kk === 2
                ? H.art(
                    env,
                    m,
                    'kids-tt',
                    'left:50%;bottom:10px;width:' +
                      Math.min(w - 60, Math.round(room * 2.3)) +
                      'px;transform:translateX(-50%)',
                  )
                : '') +
              '</div>'
            );
          }
          var both = am.length && pm.length,
            sub = (p.date ? p.date + (p.sub ? ' · ' : '') : '') + (p.sub || '');
          return (
            H.head(p.title || '', sub, { cls: 'hn-kb-h', fit: 900 }) +
            (both
              ? col(am, '上午', 0, 40, 770, 0.2) + col(pm, '下午', 2, 830, 730, 0.35)
              : am.length || pm.length
                ? col(am.length ? am : pm, am.length ? '上午' : '下午', am.length ? 0 : 2, 300, 1000, 0.2)
                : '<div class="hn-kb-empty">还没有填课</div>') +
            (m.illus ? H.art(env, m, 'books2', 'right:96px;top:58px;width:230px') : '')
          );
        },
        { deco: { branch: false, sx: 1520, sy: 60 } },
      );
    },
  });
  CW.css.push(
    '.hn-kb-h{top:14px}.hn-kb-h .hn-title{font-size:86px}.hn-kb-h .hn-sub{font-size:34px;margin-top:2px}',
    '.hn-kb-c{top:222px;height:610px;overflow:hidden}.hn-kb-hd{display:flex;justify-content:center;align-items:center;gap:22px;margin-top:22px;font-size:56px;font-weight:900;letter-spacing:14px;color:var(--cink);-webkit-text-stroke:1px currentColor}.hn-kb-hd .hn-ray{width:30px;height:38px}.hn-kb-hd .hn-wash{padding:2px 40px}',
    '.hn-kb-rows{position:absolute;left:18px;right:18px;top:116px}.hn-kb-r{display:flex;align-items:center;gap:24px;padding:0 26px;font-weight:900;color:var(--cink);border-radius:14px}.hn-kb-r:nth-child(odd){background:rgba(255,255,255,.5)}.hn-kb-r:nth-child(even){background:var(--cw)}',
    '.hn-th-night .hn-kb-r:nth-child(odd),.hn-tone-dark .hn-kb-r:nth-child(odd){background:rgba(255,255,255,.06)}.hn-th-red .hn-kb-r:nth-child(odd){background:rgba(255,255,255,.7)}',
    '.hn-kb-ic{width:24%;display:flex;justify-content:center;align-items:center;flex:none}.hn-kb-r b{width:26%;flex:none;letter-spacing:2px;white-space:nowrap}.hn-kb-s{flex:1;letter-spacing:4px;white-space:nowrap}.hn-kb-r small{font-size:.46em;font-weight:800;opacity:.7;font-family:' +
      NUMF +
      '}',
    '.hn-kb-empty{position:absolute;left:0;right:0;top:420px;text-align:center;font-size:48px;font-weight:800;color:var(--ink2)}',
  );

  /* ===================== 班级事务 · 今日作业 ===================== */
  var HW_OF = [
    { k: 's', t: 'text', l: '科目' },
    { k: 'a', t: 'text', l: '第 1 项' },
    { k: 'b', t: 'text', l: '第 2 项' },
    { k: 'c', t: 'text', l: '第 3 项（选填）' },
  ];
  CW.hdef('hn-hw', {
    name: '今日作业',
    ico: '📝',
    desc: '每一科今天要做的作业，做完自查打勾',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'hw' },
      { k: 'items', t: 'list', l: '各科作业（最多 4 科）', row: 's', max: 4, add: '加一科', of: HW_OF },
      { k: 'slogan', t: 'text', l: '最下面的一句话' },
    ],
    arts: ['kid-write', 'kid-check'],
    artsOf: artsOf(['kid-write', 'kid-check'], [['items', 'sub', 's']]),
    presets: [
      {
        name: '今日作业',
        p: dm(
          {
            title: '今日作业',
            sub: '认真完成，学会自查',
            items: [
              { s: '语文', a: '朗读课文 2 遍', b: '摘抄好词 5 个', c: '' },
              { s: '数学', a: '口算 10 题', b: '完成课堂练习', c: '' },
              { s: '英语', a: '跟读单词 5 分钟', b: '复习重点词句', c: '' },
            ],
            slogan: '完成后，自查一遍',
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 4),
        k = Math.max(1, it.length);
      return H.mount(
        host,
        p,
        env,
        'zuoye',
        function (m) {
          var cw = Math.min(520, Math.floor((1530 - (k - 1) * 28) / k)),
            x0 = (1600 - (k * cw + (k - 1) * 28)) / 2;
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-zy-h', fit: 900 }) +
            '<div class="hn-zy-row" style="left:' +
            x0 +
            'px">' +
            it
              .map(function (x, i) {
                var ts = [x.a, x.b, x.c].filter(function (t) {
                    return CW.str(t).trim();
                  }),
                  fs = ts.length > 2 || k > 3 ? 38 : 46;
                return (
                  '<div class="hn-card hn-zy-c' +
                  H.k([1, 0, 2, 3][i]) +
                  ' hn-a" style="width:' +
                  cw +
                  'px;--d:' +
                  (0.2 + i * 0.15) +
                  's"><div class="hn-zy-t">' +
                  H.pic(env, m, H.subPic(x.s), Math.min(190, cw * 0.4), { h: 110 }) +
                  '<span class="hn-lbl"><span class="hn-wash" data-fit="' +
                  Math.round(cw * 0.5) +
                  '">' +
                  E(x.s || '') +
                  '</span></span></div>' +
                  '<div class="hn-zy-l" style="font-size:' +
                  fs +
                  'px">' +
                  ts
                    .map(function (t) {
                      return (
                        '<div>' + H.cbx() + '<span data-fit="' + (cw - 120) + '">' + E(t) + '</span></div>'
                      );
                    })
                    .join('') +
                  '</div></div>'
                );
              })
              .join('') +
            '</div>' +
            (p.slogan
              ? '<div class="hn-zy-bn hn-a" style="--d:.9s"><i class="hn-ray l"></i><span>' +
                E(p.slogan) +
                '<i class="hn-hl s"></i></span><i class="hn-ray r"></i></div>'
              : '') +
            (m.illus
              ? H.art(env, m, 'kid-write', 'left:30px;bottom:24px;width:430px') +
                H.art(env, m, 'kid-check', 'right:40px;bottom:20px;width:300px')
              : '')
          );
        },
        { deco: { sx: 1440, sy: 150 } },
      );
    },
  });
  CW.css.push(
    '.hn-zy-h .hn-title{font-size:100px}.hn-zy-h .hn-sub{font-size:40px}',
    '.hn-zy-row{position:absolute;top:252px;display:flex;gap:28px;z-index:2}.hn-zy-c{position:relative;height:388px;padding:26px 30px}.hn-zy-t{display:flex;align-items:center;justify-content:center;gap:16px;height:120px}.hn-zy-t .hn-lbl{font-size:64px;font-weight:900;letter-spacing:8px;-webkit-text-stroke:1.2px currentColor}',
    '.hn-zy-l{margin-top:20px;display:flex;flex-direction:column;gap:22px;font-weight:900;color:var(--cink);letter-spacing:2px}.hn-zy-l>div{display:flex;align-items:center;gap:22px;white-space:nowrap}',
    '.hn-cbx{flex:none;width:.9em;height:.9em;border:4px solid currentColor;border-radius:.18em;background:var(--card);opacity:.9}',
    '.hn-zy-bn{position:absolute;left:0;right:0;top:690px;display:flex;justify-content:center;align-items:center;gap:20px;font-size:60px;font-weight:900;letter-spacing:6px;color:var(--ink);z-index:3;-webkit-text-stroke:1px currentColor}.hn-zy-bn span{position:relative;z-index:0;padding:10px 50px}.hn-zy-bn .hn-hl{background:var(--hl3)}',
  );

  /* ===================== 班级事务 · 本周作业清单 ===================== */
  CW.hdef('hn-hwk', {
    name: '本周作业清单',
    ico: '📋',
    desc: '一科一行，这一周要完成的作业和提交时间',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'hw' },
      {
        k: 'items',
        t: 'list',
        l: '各科作业（最多 5 科）',
        row: 's',
        max: 5,
        add: '加一科',
        of: [
          { k: 's', t: 'text', l: '科目' },
          { k: 'a', t: 'text', l: '第 1 项' },
          { k: 'b', t: 'text', l: '第 2 项（选填）' },
        ],
      },
      { k: 'due', t: 'text', l: '提交时间', ph: '比如：提交时间：周五放学前' },
    ],
    arts: ['kid-note', 'kid-read2', 'pencil'],
    artsOf: artsOf(['kid-note', 'kid-read2', 'pencil'], [['items', 'sub', 's']]),
    presets: [
      {
        name: '本周作业清单',
        p: dm(
          {
            title: '本周作业清单',
            sub: '每天一点积累，一周一份收获',
            items: [
              { s: '语文', a: '每天阅读 10 分钟', b: '完成一篇观察日记' },
              { s: '数学', a: '整理本周错题', b: '完成复习练习' },
              { s: '英语', a: '每天跟读 5 分钟', b: '复习本周词句' },
            ],
            due: '提交时间：周五放学前',
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 5),
        k = Math.max(1, it.length);
      return H.mount(
        host,
        p,
        env,
        'zhouye',
        function (m) {
          var top = 288,
            rh = Math.min(132, Math.floor((420 - (k - 1) * 16) / k)),
            fs = Math.min(46, Math.round(rh * 0.38)),
            y0 = top + Math.max(0, (420 - (k * rh + (k - 1) * 16)) / 2);
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-zw-h', fit: 820 }) +
            it
              .map(function (x, i) {
                var two = CW.str(x.b).trim();
                return (
                  '<div class="hn-card hn-zw-r' +
                  H.k([1, 0, 2, 3, 0][i]) +
                  ' hn-a" style="top:' +
                  (y0 + i * (rh + 16)) +
                  'px;height:' +
                  rh +
                  'px;font-size:' +
                  fs +
                  'px;--d:' +
                  (0.2 + i * 0.12) +
                  's"><span class="hn-zw-ic">' +
                  H.pic(env, m, H.subPic(x.s), Math.round(rh * 1.3), { h: Math.round(rh * 0.78) }) +
                  '</span><b data-fit="200">' +
                  E(x.s || '') +
                  '</b><i class="hn-zw-d"></i>' +
                  '<span class="hn-zw-t">' +
                  H.cbx() +
                  '<span data-fit="' +
                  (two ? 410 : 900) +
                  '">' +
                  E(x.a || '') +
                  '</span></span>' +
                  (two
                    ? '<i class="hn-zw-d"></i><span class="hn-zw-t">' +
                      H.cbx() +
                      '<span data-fit="410">' +
                      E(x.b) +
                      '</span></span>'
                    : '') +
                  '</div>'
                );
              })
              .join('') +
            (p.due
              ? '<div class="hn-zw-due hn-a hn-k3" style="--d:.9s">' +
                H.ribbon(760, 110) +
                '<span data-fit="560">' +
                E(p.due) +
                '</span></div>'
              : '') +
            (m.illus
              ? H.art(env, m, 'kid-note', 'left:30px;top:86px;width:250px') +
                H.art(env, m, 'kid-read2', 'left:180px;bottom:0;width:320px') +
                H.art(env, m, 'pencil', 'right:170px;bottom:8px;width:140px')
              : '')
          );
        },
        { deco: { sx: 1460, sy: 140 } },
      );
    },
  });
  CW.css.push(
    '.hn-zw-h .hn-title{font-size:100px}.hn-zw-h .hn-sub{font-size:34px}',
    '.hn-zw-r{left:46px;right:46px;display:flex;align-items:center;gap:26px;padding:0 34px 0 18px;font-weight:900;color:var(--cink)}.hn-zw-ic{width:150px;flex:none;display:flex;justify-content:center}.hn-zw-r>b{width:200px;flex:none;font-size:1.36em;letter-spacing:6px;-webkit-text-stroke:1px currentColor;white-space:nowrap}',
    '.hn-zw-d{width:4px;align-self:stretch;margin:22px 0;border-radius:2px;background:var(--c);opacity:.7;flex:none}.hn-zw-t{flex:1;display:flex;align-items:center;gap:22px;white-space:nowrap;min-width:0;letter-spacing:2px}.hn-zw-t .hn-cbx{border-color:var(--c)}',
    '.hn-zw-due{position:absolute;left:420px;top:742px;width:760px;height:110px;display:flex;align-items:center;justify-content:center;font-size:54px;font-weight:900;letter-spacing:4px;color:var(--cink);z-index:3;--rib:var(--card)}.hn-ribn{position:absolute;left:0;top:0;width:100%;height:100%}.hn-zw-due span{position:relative;white-space:nowrap}',
  );

  /* ===================== 班级事务 · 今日值日 ===================== */
  CW.hdef('hn-duty', {
    name: '今日值日安排',
    ico: '🧹',
    desc: '谁负责什么，一组一张卡，放学前完成',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语', slogan: 'duty' },
      {
        k: 'items',
        t: 'list',
        l: '分工（最多 6 项）',
        row: 'who',
        max: 6,
        add: '加一项',
        of: [
          { k: 'who', t: 'text', l: '谁（小组或名字）' },
          { k: 'job', t: 'text', l: '负责什么' },
          { k: 'pic', t: 'sel', l: '配图', opts: H.SCENE_OPTS.slice(12).concat(H.ICON_OPTS) },
        ],
      },
      { k: 'due', t: 'text', l: '完成时间', ph: '比如：完成时间：放学前' },
    ],
    arts: ['duty-sweep', 'duty-board', 'duty-books', 'duty-plant'],
    artsOf: artsOf(['books'], [['items', 'pic']]),
    presets: [
      {
        name: '今日值日安排',
        p: dm(
          {
            title: '今日值日安排',
            sub: '分工有序，一起守护整洁教室',
            items: [
              { who: '星河小组', job: '教室清洁', pic: 'sweep' },
              { who: '追光小组', job: '黑板讲台', pic: 'board' },
              { who: '启航小组', job: '图书整理', pic: 'shelf' },
              { who: '向阳小组', job: '绿植养护', pic: 'plant' },
            ],
            due: '完成时间：放学前',
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 6),
        k = Math.max(1, it.length),
        rows = Math.ceil(k / 2);
      return H.mount(
        host,
        p,
        env,
        'zhiri',
        function (m) {
          var ch = Math.floor((585 - (rows - 1) * 22) / rows),
            cw = 764,
            pw = Math.min(330, Math.round(ch * 1.05)),
            fw = Math.min(78, Math.round(ch * 0.27)),
            fj = Math.min(64, Math.round(ch * 0.22));
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-zr-h', fit: 820 }) +
            it
              .map(function (x, i) {
                var c = i % 2,
                  r = Math.floor(i / 2),
                  full = k % 2 === 1 && i === k - 1 && k > 1;
                return (
                  '<div class="hn-card hn-zr-c' +
                  H.k([1, 0, 2, 3, 0, 1][i]) +
                  ' hn-a" style="left:' +
                  (full ? 418 : 24 + c * (cw + 22)) +
                  'px;top:' +
                  (214 + r * (ch + 22)) +
                  'px;width:' +
                  cw +
                  'px;height:' +
                  ch +
                  'px;--d:' +
                  (0.2 + i * 0.12) +
                  's">' +
                  '<span class="hn-zr-pic" style="width:' +
                  pw +
                  'px">' +
                  H.pic(env, m, x.pic || 'sweep', pw, { h: ch - 14, scene: 1 }) +
                  '</span>' +
                  (m.illus ? '<i class="hn-zr-d"></i>' : '') +
                  '<div class="hn-zr-t"><b style="font-size:' +
                  fw +
                  'px" data-fit="' +
                  (cw - pw - 90) +
                  '">' +
                  E(x.who || '') +
                  '</b><i class="hn-zr-u"></i><span style="font-size:' +
                  fj +
                  'px" data-fit="' +
                  (cw - pw - 90) +
                  '">' +
                  E(x.job || '') +
                  '</span></div></div>'
                );
              })
              .join('') +
            (p.due
              ? '<div class="hn-zr-due hn-a" style="--d:.9s"><i class="hn-ray l"></i><span class="hn-wash">' +
                E(p.due) +
                '</span><i class="hn-ray r"></i></div>'
              : '') +
            (m.illus ? H.art(env, m, 'books', 'left:126px;top:108px;width:160px') : '')
          );
        },
        { deco: { sx: 1380, sy: 80 } },
      );
    },
  });
  CW.css.push(
    '.hn-zr-h{top:14px}.hn-zr-h .hn-title{font-size:86px}.hn-zr-h .hn-sub{font-size:34px;margin-top:4px}',
    '.hn-zr-c{display:flex;align-items:center;padding:0 22px 0 14px;overflow:hidden}.hn-zr-pic{flex:none;display:flex;justify-content:center;align-items:center;height:100%}.hn-zr-d{width:4px;height:62%;border-radius:2px;background:var(--c);opacity:.55;flex:none;margin:0 10px}',
    '.hn-zr-t{flex:1;display:flex;flex-direction:column;align-items:center;gap:12px;color:var(--cink);min-width:0}.hn-zr-t b{font-weight:900;letter-spacing:4px;white-space:nowrap;-webkit-text-stroke:1.4px currentColor}.hn-zr-t span{font-weight:900;letter-spacing:6px;white-space:nowrap}.hn-zr-u{width:60%;height:10px;border-radius:6px;background:var(--c);opacity:.5}',
    '.hn-zr-due{position:absolute;left:0;right:0;bottom:20px;display:flex;justify-content:center;align-items:center;gap:18px;font-size:44px;font-weight:900;letter-spacing:4px;color:var(--ink);z-index:5;--cw:var(--k3w)}.hn-zr-due .hn-ray{width:28px;height:36px}.hn-zr-due .hn-wash{padding:6px 40px}',
    '.hn-picf{display:flex;align-items:center;justify-content:center;border-radius:50%;background:var(--cw);flex:none}',
  );

  /* ===================== 班级事务 · 一周计划 ===================== */
  CW.hdef('hn-week', {
    name: '一周计划',
    ico: '📅',
    desc: '周一到周五每天做什么，一天一张卡',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '标语' },
      {
        k: 'items',
        t: 'list',
        l: '每天（最多 7 天）',
        row: 'd',
        max: 7,
        add: '加一天',
        of: [
          { k: 'd', t: 'text', l: '哪天' },
          { k: 'w', t: 'text', l: '做什么' },
          { k: 't', t: 'text', l: '一句说明' },
          { k: 'ico', t: 'sel', l: '配图', opts: H.ICON_OPTS },
        ],
      },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'week' },
    ],
    arts: ['kids-pair-l', 'kids-pair-r', 'plane-b', 'plane-r'],
    artsOf: artsOf(['kids-pair-l', 'kids-pair-r', 'plane-b', 'plane-r'], [['items', 'ico']]),
    presets: [
      {
        name: '这一周，一起精彩',
        p: dm(
          {
            title: '这一周，一起精彩',
            sub: '班级每周计划',
            items: [
              { d: '周一', w: '班会', t: '制定本周目标', ico: 'flag' },
              { d: '周二', w: '阅读', t: '好书分享', ico: 'open' },
              { d: '周三', w: '实践', t: '科学小实验', ico: 'flaskf' },
              { d: '周四', w: '体育', t: '跳绳挑战', ico: 'rope' },
              { d: '周五', w: '复盘', t: '展示一周收获', ico: 'starnote' },
            ],
            slogan: '每天有期待，每周有成长',
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 7),
        k = Math.max(1, it.length);
      return H.mount(
        host,
        p,
        env,
        'zhouji',
        function (m) {
          var cw = Math.min(320, Math.floor((1540 - (k - 1) * 20) / k)),
            x0 = (1600 - (k * cw + (k - 1) * 20)) / 2,
            fd = Math.min(76, Math.round(cw * 0.24));
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-zj-h', fit: 760 }) +
            '<div class="hn-zj-row" style="left:' +
            x0 +
            'px">' +
            it
              .map(function (x, i) {
                return (
                  '<div class="hn-card hn-zj-c' +
                  H.k([0, 3, 1, 2, 0, 3, 1][i]) +
                  ' hn-a" style="width:' +
                  cw +
                  'px;--d:' +
                  (0.2 + i * 0.12) +
                  's"><div class="hn-zj-d" style="font-size:' +
                  fd +
                  'px">' +
                  E(x.d || '') +
                  '</div>' +
                  '<div class="hn-zj-i">' +
                  H.pic(env, m, x.ico || 'star', Math.round(cw * 0.78), { h: 150 }) +
                  '</div><div class="hn-zj-w"><span class="hn-wash" data-fit="' +
                  (cw - 50) +
                  '">' +
                  E(x.w || '') +
                  '</span></div><div class="hn-zj-t" data-fit="' +
                  (cw - 30) +
                  '">' +
                  E(x.t || '') +
                  '</div></div>'
                );
              })
              .join('') +
            '</div>' +
            (p.slogan
              ? '<div class="hn-zj-bn hn-a" style="--d:1s"><i class="hn-ray l"></i><span>' +
                E(p.slogan) +
                '<i class="hn-hl s"></i></span><i class="hn-ray r"></i></div>'
              : '') +
            (m.illus
              ? H.art(env, m, 'kids-pair-l', 'left:100px;bottom:0;width:400px') +
                H.art(env, m, 'kids-pair-r', 'right:100px;bottom:0;width:360px') +
                H.art(env, m, 'plane-b', 'left:215px;top:96px;width:110px') +
                H.art(env, m, 'plane-r', 'right:200px;top:86px;width:110px')
              : '')
          );
        },
        { deco: { branch: false, sx: 1250, sy: 140 } },
      );
    },
  });
  CW.css.push(
    '.hn-zj-h{top:18px}.hn-zj-h .hn-title{font-size:86px}.hn-zj-h .hn-sub{font-size:40px;letter-spacing:10px}',
    '.hn-zj-row{position:absolute;top:222px;display:flex;gap:20px;z-index:2}.hn-zj-c{position:relative;height:448px;overflow:hidden;display:flex;flex-direction:column;align-items:center;color:var(--cink)}',
    '.hn-zj-d{width:100%;height:104px;display:flex;align-items:center;justify-content:center;background:var(--cw);font-weight:900;letter-spacing:6px;-webkit-text-stroke:1.4px currentColor}',
    '.hn-zj-i{height:170px;display:flex;align-items:center;justify-content:center;margin-top:6px}.hn-zj-w{font-size:58px;font-weight:900;letter-spacing:6px;white-space:nowrap}.hn-zj-t{margin-top:16px;font-size:36px;font-weight:900;letter-spacing:2px;white-space:nowrap}',
    '.hn-zj-bn{position:absolute;left:0;right:0;top:702px;display:flex;justify-content:center;align-items:center;gap:18px;font-size:44px;font-weight:900;letter-spacing:4px;color:var(--ink);z-index:3}.hn-zj-bn span{position:relative;z-index:0;padding:8px 40px}.hn-zj-bn .hn-hl{background:var(--hl)}',
  );

  /* ===================== 班级事务 · 班级通知 ===================== */
  CW.hdef('hn-notice', {
    name: '班级通知',
    ico: '📣',
    desc: '一件事：什么事、什么时间、在哪里、要准备什么',
    fields: [
      { k: 'kicker', t: 'text', l: '最上面的标题', ph: '班级通知' },
      { k: 'title', t: 'text', l: '什么事' },
      { k: 'ico', t: 'sel', l: '配图', opts: H.ICON_OPTS },
      { k: 'time', t: 'text', l: '时间', ph: '周五 15:00' },
      { k: 'place', t: 'text', l: '地点', ph: '本班教室' },
      { k: 'items', t: 'lines', l: '要准备什么（一行一条，最多 4 条）' },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'notice' },
    ],
    arts: ['kid-reader', 'kid-talk', 'plane-b', 'plane-r'],
    artsOf: artsOf(['kid-reader', 'kid-talk', 'plane-b', 'plane-r'], []),
    presets: [
      {
        name: '阅读分享会',
        p: dm(
          {
            kicker: '班级通知',
            title: '阅读分享会',
            ico: 'open',
            time: '周五 15:00',
            place: '本班教室',
            items: ['带一本喜欢的书', '准备 1 分钟推荐'],
            slogan: '把你喜欢的故事，分享给大家',
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var ls = CW.lines(p.items).slice(0, 4),
        fl = ls.length > 2 ? 44 : 54;
      return H.mount(
        host,
        p,
        env,
        'tongzhi',
        function (m) {
          return (
            H.head(p.kicker || '', '', { cls: 'hn-tz-h', fit: 700 }) +
            '<div class="hn-tz-paper hn-pop" style="--d:.15s"><i class="hn-tz-tape a"></i><i class="hn-tz-tape b"></i>' +
            '<div class="hn-tz-ic">' +
            H.pic(env, m, p.ico || 'open', 210, { h: 96 }) +
            '</div><div class="hn-tz-t"><span data-fit="800">' +
            E(p.title || '') +
            '</span></div>' +
            (p.time || p.place
              ? '<div class="hn-tz-pl">' +
                (p.time
                  ? '<span class="hn-k3"><span class="hn-wash" data-fit="360">时间：' +
                    E(p.time) +
                    '</span></span>'
                  : '') +
                (p.place
                  ? '<span class="hn-k1"><span class="hn-wash" data-fit="360">地点：' +
                    E(p.place) +
                    '</span></span>'
                  : '') +
                '</div>'
              : '') +
            '<div class="hn-tz-ls" style="font-size:' +
            fl +
            'px">' +
            ls
              .map(function (t) {
                return '<div>' + H.cbx() + '<span data-fit="660">' + E(t) + '</span></div>';
              })
              .join('') +
            '</div></div>' +
            (p.slogan
              ? '<div class="hn-tz-bn hn-a" style="--d:.9s"><span>' +
                E(p.slogan) +
                '<i class="hn-hl s"></i></span></div>'
              : '') +
            (m.illus
              ? H.art(env, m, 'kid-reader', 'left:28px;top:398px;width:340px') +
                H.art(env, m, 'kid-talk', 'right:0;top:392px;width:380px') +
                H.art(env, m, 'plane-b', 'left:160px;top:140px;width:120px') +
                H.art(env, m, 'plane-r', 'right:140px;top:150px;width:125px')
              : '')
          );
        },
        { deco: { branch: false, sx: 230, sy: 300 } },
      );
    },
  });
  CW.css.push(
    '.hn-tz-h{top:30px}.hn-tz-h .hn-title{font-size:88px}',
    '.hn-tz-paper{position:absolute;left:350px;top:168px;width:900px;height:580px;background:var(--card);border-radius:10px;z-index:2;color:var(--cink);text-align:center}.hn-tz-paper::before{content:"";position:absolute;inset:0;border:4px solid var(--k0);border-radius:10px;opacity:.8}.hn-th-water .hn-tz-paper::before{filter:url(#hnRough)}',
    '.hn-th-night .hn-tz-paper{background:rgba(255,255,255,.08)}.hn-th-clean .hn-tz-paper{box-shadow:0 20px 50px rgba(20,40,90,.1)}',
    '.hn-tz-tape{position:absolute;width:130px;height:44px;opacity:.85;top:-8px;z-index:3}.hn-tz-tape.a{left:-34px;transform:rotate(-38deg);background:var(--k3)}.hn-tz-tape.b{right:-34px;transform:rotate(38deg);background:var(--k1)}',
    '.hn-tz-ic{height:110px;display:flex;justify-content:center;align-items:flex-end;margin-top:12px}.hn-tz-t{margin-top:6px;font-size:126px;font-weight:900;letter-spacing:10px;-webkit-text-stroke:2.5px currentColor;line-height:1.15}',
    '.hn-tz-pl{display:flex;justify-content:center;gap:30px;margin-top:16px;font-size:44px;font-weight:900}.hn-tz-pl .hn-wash{padding:6px 30px}',
    '.hn-tz-ls{display:inline-flex;flex-direction:column;align-items:flex-start;gap:16px;margin-top:26px;font-weight:900;letter-spacing:6px}.hn-tz-ls>div{display:flex;align-items:center;gap:26px;white-space:nowrap}',
    '.hn-tz-bn{position:absolute;left:0;right:0;top:784px;text-align:center;font-size:48px;font-weight:900;letter-spacing:5px;color:var(--ink);z-index:3}.hn-tz-bn span{position:relative;z-index:0;padding:8px 46px}.hn-tz-bn .hn-hl{background:var(--hl2)}',
  );

  /* ===================== 班级事务 · 放假通知 ===================== */
  CW.hdef('hn-holiday', {
    name: '放假通知',
    ico: '🏖️',
    desc: '放假时间、返校时间，加几句提醒',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '小标题', ph: '比如：元旦假期' },
      { k: 'label', t: 'text', l: '日历上的小字', ph: '放假时间' },
      { k: 'from', t: 'text', l: '从' },
      { k: 'to', t: 'text', l: '到' },
      { k: 'back', t: 'text', l: '返校', ph: '返校：1 月 4 日 08:00 前' },
      {
        k: 'tips',
        t: 'list',
        l: '提醒（最多 3 条）',
        row: 't',
        max: 3,
        add: '加一条',
        of: [
          { k: 't', t: 'text', l: '提醒' },
          { k: 'ico', t: 'sel', l: '配图', opts: H.ICON_OPTS },
        ],
      },
    ],
    arts: ['sun', 'calendar', 'kid-bag-l', 'kid-bag-r', 'plane-b', 'plane-r'],
    artsOf: artsOf(['sun', 'calendar', 'kid-bag-l', 'kid-bag-r', 'plane-b', 'plane-r'], [['tips', 'ico']]),
    presets: [
      {
        name: '放假通知',
        p: dm(
          {
            title: '放假通知',
            sub: '元旦假期',
            label: '放假时间',
            from: '1 月 1 日',
            to: '1 月 3 日',
            back: '返校：1 月 4 日 08:00 前',
            tips: [
              { t: '合理作息', ico: 'clock' },
              { t: '注意出行安全', ico: 'bag' },
              { t: '按计划完成作业', ico: 'book2' },
            ],
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var tp = H.list(p.tips, 3);
      return H.mount(
        host,
        p,
        env,
        'fangjia',
        function (m) {
          var range = E(p.from || '') + (p.to ? '<i class="hn-fj-dash"></i>' + E(p.to) : '');
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-fj-h', fit: 760 }) +
            '<div class="hn-card hn-k0 hn-fj-cal hn-pop" style="--d:.2s"><i class="hn-fj-band"></i>' +
            [0, 1, 2, 3]
              .map(function (i) {
                return '<i class="hn-fj-ring" style="left:' + (130 + i * 248) + 'px"></i>';
              })
              .join('') +
            '<div class="hn-fj-lb hn-k3"><i class="hn-ray l"></i><span class="hn-wash">' +
            E(p.label || '放假时间') +
            '</span><i class="hn-ray r"></i></div><div class="hn-fj-d" data-fit="920">' +
            range +
            '</div></div>' +
            (p.back
              ? '<div class="hn-card hn-k1 hn-fj-back hn-a" style="--d:.5s"><span data-fit="820">' +
                E(p.back) +
                '</span></div>'
              : '') +
            '<div class="hn-fj-tips hn-a" style="--d:.8s">' +
            tp
              .map(function (x, i) {
                return (
                  (i ? '<i class="hn-fj-sep"></i>' : '') +
                  '<span class="' +
                  H.k([3, 0, 2][i]).trim() +
                  '">' +
                  H.pic(env, m, x.ico || 'star', 100, { h: 82 }) +
                  '<b data-fit="280">' +
                  E(x.t || '') +
                  '<i class="hn-hl s"></i></b></span>'
                );
              })
              .join('') +
            '</div>' +
            (m.illus
              ? H.art(env, m, 'sun', 'left:70px;top:82px;width:300px', 'hn-float') +
                H.art(env, m, 'calendar', 'right:110px;top:92px;width:240px') +
                H.art(env, m, 'kid-bag-l', 'left:0;bottom:84px;width:290px') +
                H.art(env, m, 'kid-bag-r', 'right:0;bottom:84px;width:300px') +
                H.art(env, m, 'plane-b', 'left:126px;top:308px;width:118px') +
                H.art(env, m, 'plane-r', 'right:50px;top:300px;width:124px')
              : H.ico('sun', { a: 'var(--k3)' }, 150, 'hn-fj-sun') +
                H.ico('calendar', { a: 'var(--k1)', b: 'var(--k0)' }, 140, 'hn-fj-calic'))
          );
        },
        { deco: { branch: false, stars: false } },
      );
    },
  });
  CW.css.push(
    '.hn-fj-h{top:30px}.hn-fj-h .hn-title{font-size:100px}.hn-fj-h .hn-sub{font-size:44px;letter-spacing:6px}',
    '.hn-fj-cal{left:296px;top:288px;width:1008px;height:264px;text-align:center;overflow:visible}.hn-fj-band{position:absolute;left:0;right:0;top:0;height:58px;border-radius:30px 30px 0 0;background:var(--k3w)}.hn-th-clean .hn-fj-band{background:#fde7a6}',
    '.hn-fj-ring{position:absolute;top:-22px;width:30px;height:60px;border-radius:15px;border:5px solid var(--g3);background:var(--g1)}',
    '.hn-fj-lb{position:relative;display:flex;justify-content:center;align-items:center;gap:18px;margin-top:62px;font-size:44px;font-weight:900;letter-spacing:6px;color:var(--cink)}.hn-fj-lb .hn-ray{width:26px;height:32px}',
    '.hn-fj-d{display:flex;justify-content:center;align-items:center;gap:30px;margin-top:6px;font-size:104px;font-weight:900;color:var(--cnum);font-family:' +
      NUMF +
      ';white-space:nowrap;letter-spacing:-1px}.hn-fj-dash{width:70px;height:10px;border-radius:5px;background:currentColor}',
    '.hn-fj-back{left:356px;top:590px;width:888px;height:114px;display:flex;align-items:center;justify-content:center;font-size:64px;font-weight:900;color:var(--cink);letter-spacing:2px;background:var(--cw)}.hn-fj-back span{white-space:nowrap}',
    '.hn-fj-tips{position:absolute;left:0;right:0;top:724px;display:flex;justify-content:center;align-items:center;gap:26px;z-index:3;color:var(--ink)}.hn-fj-tips>span{display:flex;align-items:center;gap:14px}.hn-fj-tips b{position:relative;z-index:0;font-size:40px;font-weight:900;letter-spacing:2px;white-space:nowrap}.hn-fj-tips .hn-hl{height:22%;bottom:-6px;left:0;right:0;background:var(--hl3)}.hn-fj-sep{width:4px;height:70px;border-radius:2px;background:var(--k2);opacity:.6}',
    '.hn-fj-sun{position:absolute;left:110px;top:110px;z-index:1}.hn-fj-calic{position:absolute;right:140px;top:110px;z-index:1}',
  );

  /* ===================== 班级事务 · 返校准备 ===================== */
  CW.hdef('hn-back', {
    name: '返校准备清单',
    ico: '🎒',
    desc: '几点前返校，要准备好哪几样',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '小标题' },
      { k: 'when', t: 'text', l: '返校时间', ph: '1 月 4 日 08:00 前返校' },
      {
        k: 'items',
        t: 'list',
        l: '要准备的（最多 4 条）',
        row: 't',
        max: 4,
        add: '加一条',
        of: [
          { k: 't', t: 'text', l: '准备什么' },
          { k: 'ico', t: 'sel', l: '配图', opts: H.ICON_OPTS },
        ],
      },
    ],
    arts: ['kid-bag-l', 'kid-bag-r', 'plane-b'],
    artsOf: artsOf(['kid-bag-l', 'kid-bag-r', 'plane-b'], [['items', 'ico']]),
    presets: [
      {
        name: '返校准备好了吗？',
        p: dm(
          {
            title: '返校准备好了吗？',
            sub: '元旦返校安排',
            when: '1 月 4 日 08:00 前返校',
            items: [
              { t: '作业检查完毕', ico: 'note' },
              { t: '课本用品带齐', ico: 'supply' },
              { t: '水杯校服备好', ico: 'bottle' },
              { t: '调整作息，精神满满', ico: 'alarm' },
            ],
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 4),
        k = Math.max(1, it.length),
        rows = k > 2 ? 2 : 1;
      return H.mount(
        host,
        p,
        env,
        'fanxiao',
        function (m) {
          var ch = rows === 2 ? 176 : 260,
            cw = 592,
            y0 = rows === 2 ? 432 : 470;
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-fx-h', fit: 940 }) +
            '<div class="hn-fx-when hn-pop" style="--d:.2s"><span data-fit="1120">' +
            E(p.when || '') +
            '</span></div>' +
            it
              .map(function (x, i) {
                var c = i % 2,
                  r = Math.floor(i / 2),
                  full = k === 1 || (k === 3 && i === 2);
                return (
                  '<div class="hn-card hn-fx-c' +
                  H.k([1, 2, 0, 3][i]) +
                  ' hn-a" style="left:' +
                  (full ? 504 : 200 + c * (cw + 24)) +
                  'px;top:' +
                  (y0 + r * (ch + 22)) +
                  'px;width:' +
                  cw +
                  'px;height:' +
                  ch +
                  'px;--d:' +
                  (0.4 + i * 0.12) +
                  's">' +
                  H.cbx() +
                  '<span>' +
                  E(x.t || '') +
                  '</span>' +
                  H.pic(env, m, x.ico || 'star', 170, { h: ch - 24 }) +
                  '</div>'
                );
              })
              .join('') +
            (m.illus
              ? H.art(env, m, 'kid-bag-l', 'left:0;bottom:40px;width:250px') +
                H.art(env, m, 'kid-bag-r', 'right:0;bottom:40px;width:256px') +
                H.art(env, m, 'plane-b', 'right:70px;top:180px;width:130px')
              : '')
          );
        },
        { deco: { branch: false, sx: 130, sy: 240 } },
      );
    },
  });
  CW.css.push(
    '.hn-fx-h{top:46px}.hn-fx-h .hn-title{font-size:104px}.hn-fx-h .hn-sub{font-size:40px}',
    '.hn-fx-when{position:absolute;left:180px;right:180px;top:262px;height:146px;display:flex;align-items:center;justify-content:center;z-index:2;font-size:96px;font-weight:900;color:var(--ink);font-family:' +
      NUMF +
      ';letter-spacing:-1px}.hn-fx-when::before{content:"";position:absolute;inset:0;border-radius:40px;background:var(--hl);filter:url(#hnWash);opacity:.85;z-index:-1}.hn-th-clean .hn-fx-when::before,.hn-th-red .hn-fx-when::before,.hn-th-night .hn-fx-when::before,.hn-th-ai .hn-fx-when::before{filter:none}.hn-fx-when span{white-space:nowrap}',
    '.hn-fx-c{display:flex;align-items:center;gap:20px;padding:0 18px 0 28px;font-size:42px;font-weight:900;color:var(--cink);letter-spacing:2px}.hn-fx-c>span{flex:1;min-width:0;line-height:1.22;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.hn-fx-c .hn-pic,.hn-fx-c .hn-ico{flex:none}',
  );

  /* ===================== 工作汇报 · 月度工作总览 ===================== */
  var STAT_OF = [
    { k: 'l', t: 'text', l: '做了什么' },
    { k: 'v', t: 'text', l: '数字', keep: 1 },
    { k: 'u', t: 'text', l: '单位', ph: '次' },
    { k: 'ico', t: 'sel', l: '配图', opts: H.ICON_OPTS },
  ];
  CW.hdef('hn-wsum', {
    name: '月度工作总览',
    ico: '🗂️',
    desc: '这个月做了哪几件事，各多少次，一页看全',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '一句话', slogan: 'work' },
      { k: 'who', t: 'text', l: '汇报人', ph: '汇报人：王老师' },
      { k: 'items', t: 'list', l: '几项工作（最多 6 项）', row: 'l', max: 6, add: '加一项', of: STAT_OF },
    ],
    arts: ['sc-duo'],
    artsOf: artsOf(['sc-duo'], [['items', 'ico']]),
    presets: [
      {
        name: '教师月度工作总览',
        p: dm(
          {
            title: '教师月度工作总览',
            sub: '把日常工作做好，把每份关心落到实处',
            who: '汇报人：王老师',
            items: [
              { l: '家校沟通', v: '24', u: '次', ico: 'phone' },
              { l: '关怀交流', v: '12', u: '次', ico: 'heart' },
              { l: '班级活动', v: '4', u: '场', ico: 'flag' },
              { l: '协作事项', v: '8', u: '项', ico: 'folder' },
            ],
          },
          DM_W,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 6),
        k = Math.max(1, it.length),
        rows = Math.ceil(k / 2);
      return H.mount(
        host,
        p,
        env,
        'wsum',
        function (m) {
          var ill = m.illus && env.asset('hn-sc-duo'),
            cw = ill ? 458 : 740,
            gx = ill ? 24 : 40,
            x0 = ill ? 30 : (1600 - cw * 2 - gx) / 2,
            top = ill ? 312 : 270,
            ch = Math.min(232, Math.floor(((ill ? 500 : 540) - (rows - 1) * 24) / rows)),
            fn = Math.min(112, Math.round(ch * 0.48));
          var head = ill
            ? '<div class="hn-ws-hd hn-a"><div class="hn-ws-t"><span data-fit="900">' +
              E(p.title || '') +
              '<i class="hn-hl"></i></span></div>' +
              (p.sub
                ? '<div class="hn-ws-s"><span data-fit="760">' +
                  E(p.sub) +
                  '<i class="hn-hl s"></i></span></div>'
                : '') +
              '</div>' +
              (p.who
                ? '<div class="hn-ws-who hn-a hn-k1" style="--d:.3s"><span class="hn-wash">' +
                  E(p.who) +
                  '</span></div>'
                : '')
            : H.head(p.title || '', (p.sub || '') + (p.who ? (p.sub ? '　' : '') + p.who : ''), {
                cls: 'hn-ws-h',
                fit: 1100,
              });
          return (
            head +
            it
              .map(function (x, i) {
                var c = i % 2,
                  r = Math.floor(i / 2);
                return (
                  '<div class="hn-card hn-ws-c' +
                  H.k([0, 1, 3, 2, 0, 1][i]) +
                  ' hn-a" style="left:' +
                  (x0 + c * (cw + gx)) +
                  'px;top:' +
                  (top + r * (ch + 24)) +
                  'px;width:' +
                  cw +
                  'px;height:' +
                  ch +
                  'px;--d:' +
                  (0.25 + i * 0.12) +
                  's"><span class="hn-ws-ic">' +
                  H.pic(env, m, x.ico || 'star', 150, { h: Math.min(150, ch - 40) }) +
                  '</span><i class="hn-ws-d"></i>' +
                  '<div class="hn-ws-v"><div class="hn-ws-l" data-fit="' +
                  (cw - 230) +
                  '">' +
                  E(x.l || '') +
                  '</div><div style="font-size:' +
                  fn +
                  'px">' +
                  H.num(x.v, x.u, '', 0.4 + i * 0.12) +
                  '</div></div></div>'
                );
              })
              .join('') +
            (ill ? H.art(env, m, 'sc-duo', 'right:0;bottom:0;width:600px') : '')
          );
        },
        { deco: { branch: false, sx: 1250, sy: 90 } },
      );
    },
  });
  CW.css.push(
    '.hn-ws-hd{position:absolute;left:48px;top:92px;z-index:3;color:var(--ink)}.hn-ws-t{font-size:92px;font-weight:900;letter-spacing:4px;-webkit-text-stroke:2.5px currentColor;line-height:1.15}.hn-ws-t span,.hn-ws-s span{position:relative;z-index:0;display:inline-block;white-space:nowrap}',
    '.hn-ws-s{margin-top:14px;margin-left:26px;font-size:36px;font-weight:800;letter-spacing:4px}.hn-ws-who{position:absolute;left:968px;top:166px;font-size:32px;font-weight:900;color:var(--ink);z-index:4}.hn-ws-who .hn-wash{padding:4px 22px}',
    '.hn-ws-h .hn-title{font-size:92px}.hn-ws-h .hn-sub{font-size:34px}',
    '.hn-ws-c{display:flex;align-items:center;padding:0 24px}.hn-ws-ic{width:150px;flex:none;display:flex;justify-content:center}.hn-ws-d{width:3px;height:64%;margin:0 22px;border-radius:2px;background:var(--c);opacity:.5;flex:none}',
    '.hn-ws-v{flex:1;min-width:0;text-align:center;color:var(--cink)}.hn-ws-l{font-size:38px;font-weight:900;letter-spacing:4px;white-space:nowrap}.hn-ws-v .hn-num{font-size:1em;margin-top:6px}',
  );

  /* ===================== 工作汇报 · 四宫格（班级常规管理 / 班级活动组织） ===================== */
  var SC_OF = [
    { k: 'l', t: 'text', l: '做了什么' },
    { k: 'v', t: 'text', l: '数字', keep: 1 },
    { k: 'u', t: 'text', l: '单位', ph: '次' },
    { k: 'pic', t: 'sel', l: '配图', opts: H.SCENE_OPTS.concat(H.ICON_OPTS) },
  ];
  function quad(type, name, ico, desc, preset) {
    CW.hdef(type, {
      name: name,
      ico: ico,
      desc: desc,
      fields: [
        { k: 'title', t: 'text', l: '大标题' },
        { k: 'sub', t: 'text', l: '小标题' },
        { k: 'items', t: 'list', l: '几项工作（最多 4 项）', row: 'l', max: 4, add: '加一项', of: SC_OF },
        { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'work' },
      ],
      arts: ['pens'],
      artsOf: artsOf(['pens'], [['items', 'pic']]),
      presets: [{ name: name, p: dm(preset, DM_W) }],
      mount: function (host, p, env) {
        var it = H.list(p.items, 4),
          k = Math.max(1, it.length),
          rows = Math.ceil(k / 2);
        return H.mount(
          host,
          p,
          env,
          'wquad',
          function (m) {
            var ch = rows === 1 ? 380 : 272,
              cw = 742,
              top = rows === 1 ? 300 : 216,
              pw = Math.round(ch * 1.34),
              fn = Math.round(ch * 0.44);
            return (
              H.head(p.title || '', p.sub, { cls: 'hn-wq-h', fit: 900 }) +
              it
                .map(function (x, i) {
                  var c = i % 2,
                    r = Math.floor(i / 2),
                    full = k % 2 === 1 && i === k - 1;
                  return (
                    '<div class="hn-card hn-wq-c' +
                    H.k([0, 3, 2, 1][i]) +
                    ' hn-a" style="left:' +
                    (full ? 429 : 46 + c * (cw + 24)) +
                    'px;top:' +
                    (top + r * (ch + 24)) +
                    'px;width:' +
                    cw +
                    'px;height:' +
                    ch +
                    'px;--d:' +
                    (0.2 + i * 0.13) +
                    's">' +
                    '<span class="hn-wq-pic" style="width:' +
                    (m.illus ? pw : Math.round(ch * 0.9)) +
                    'px">' +
                    H.pic(env, m, x.pic || 'patrol', pw, { h: ch - 16, scene: 1 }) +
                    '</span>' +
                    (m.illus ? '<i class="hn-wq-d"></i>' : '') +
                    '<div class="hn-wq-v"><div class="hn-wq-l" style="font-size:' +
                    Math.round(ch * 0.22) +
                    'px" data-fit="' +
                    (cw - (m.illus ? pw : ch * 0.9) - 70) +
                    '">' +
                    E(x.l || '') +
                    '</div><div style="font-size:' +
                    fn +
                    'px">' +
                    H.num(x.v, x.u, '', 0.4 + i * 0.13) +
                    '</div><i class="hn-wq-u"></i></div></div>'
                  );
                })
                .join('') +
              H.banner(p.slogan, 'hn-wq-bn') +
              (m.illus ? H.art(env, m, 'pens', 'right:60px;top:74px;width:250px') : '')
            );
          },
          { deco: { branch: false, sx: 1320, sy: 90 } },
        );
      },
    });
  }
  quad('hn-wroutine', '班级常规管理', '🧭', '四件日常管理的事，各做了多少次', {
    title: '班级常规管理',
    sub: '分工更清楚，日常更有序',
    items: [
      { l: '晨间巡视', v: '20', u: '次', pic: 'patrol' },
      { l: '常规提醒', v: '4', u: '次', pic: 'remind' },
      { l: '作业检查', v: '18', u: '次', pic: 'follow' },
      { l: '问题跟进', v: '6', u: '项', pic: 'online' },
    ],
    slogan: '把日常做细，把责任落实',
  });
  quad('hn-wact', '班级活动组织', '🎈', '这个月开展了哪些班级活动，一项一张卡', {
    title: '班级活动组织',
    sub: '本月开展 4 场',
    items: [
      { l: '主题班会', v: '1', u: '场', pic: 'meeting' },
      { l: '体育协作', v: '1', u: '场', pic: 'sports' },
      { l: '劳动体验', v: '1', u: '场', pic: 'labor' },
      { l: '班级分享', v: '1', u: '场', pic: 'share' },
    ],
    slogan: '在参与中成长，在合作中收获',
  });
  CW.css.push(
    '.hn-wq-h{top:16px}.hn-wq-h .hn-title{font-size:86px}.hn-wq-h .hn-sub{font-size:38px;margin-top:2px}',
    '.hn-wq-c{display:flex;align-items:center;padding:0 18px 0 8px;overflow:hidden}.hn-wq-pic{flex:none;height:100%;display:flex;align-items:center;justify-content:center}.hn-wq-pic .hn-pic{border-radius:18px}.hn-wq-d{width:4px;height:58%;border-radius:2px;background:var(--c);opacity:.55;flex:none;margin:0 8px}',
    '.hn-wq-v{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;color:var(--cink)}.hn-wq-l{font-weight:900;letter-spacing:4px;white-space:nowrap;-webkit-text-stroke:1.2px currentColor}.hn-wq-v .hn-num{font-size:1em;margin-top:4px}.hn-wq-u{width:58%;height:10px;border-radius:6px;background:var(--c);opacity:.45;margin-top:8px}',
    '.hn-wq-bn{bottom:24px;font-size:42px}',
  );

  /* ===================== 工作汇报 · 家校沟通 ===================== */
  CW.hdef('hn-whome', {
    name: '家校沟通情况',
    ico: '📞',
    desc: '这个月和家长沟通了多少次，电话、当面、线上各几次',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '小标题' },
      { k: 'tl', t: 'text', l: '横幅上的字', ph: '本月沟通' },
      { k: 'total', t: 'text', l: '一共几次', keep: 1 },
      { k: 'unit', t: 'text', l: '单位', ph: '次' },
      { k: 'items', t: 'list', l: '怎么沟通的（最多 4 种）', row: 'l', max: 4, add: '加一种', of: SC_OF },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'work' },
    ],
    arts: ['plane-b'],
    artsOf: artsOf(['plane-b'], [['items', 'pic']]),
    presets: [
      {
        name: '家校沟通情况',
        p: dm(
          {
            title: '家校沟通情况',
            sub: '及时交流，共同支持孩子成长',
            tl: '本月沟通',
            total: '24',
            unit: '次',
            items: [
              { l: '电话沟通', v: '12', u: '次', pic: 'call' },
              { l: '当面交流', v: '8', u: '次', pic: 'face' },
              { l: '线上反馈', v: '4', u: '次', pic: 'online' },
            ],
            slogan: '沟通有回应，约定有跟进',
          },
          DM_W,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 4),
        k = Math.max(1, it.length);
      return H.mount(
        host,
        p,
        env,
        'whome',
        function (m) {
          var cw = Math.min(480, Math.floor((1500 - (k - 1) * 30) / k)),
            x0 = (1600 - (k * cw + (k - 1) * 30)) / 2,
            ph = m.illus ? 226 : 190;
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-wh-h', fit: 900 }) +
            (p.total
              ? '<div class="hn-wh-rib hn-k0 hn-pop" style="--d:.2s">' +
                H.ribbon(740, 96) +
                '<span>' +
                E(p.tl || '') +
                H.num(p.total, p.unit || '', '', 0.3) +
                '</span></div>'
              : '') +
            it
              .map(function (x, i) {
                return (
                  '<div class="hn-card hn-wh-c' +
                  H.k([0, 2, 1, 3][i]) +
                  ' hn-a" style="left:' +
                  (x0 + i * (cw + 30)) +
                  'px;width:' +
                  cw +
                  'px;--d:' +
                  (0.35 + i * 0.13) +
                  's"><div class="hn-wh-pic" style="height:' +
                  ph +
                  'px">' +
                  H.pic(env, m, x.pic || 'call', cw - 20, { scene: 1, h: m.illus ? 0 : 170 }) +
                  '</div>' +
                  '<div class="hn-wh-l"><span class="hn-wash" data-fit="' +
                  (cw - 90) +
                  '">' +
                  E(x.l || '') +
                  '</span></div><div class="hn-wh-n">' +
                  H.num(x.v, x.u, '', 0.5 + i * 0.13) +
                  '</div></div>'
                );
              })
              .join('') +
            (p.slogan
              ? '<div class="hn-wh-bn hn-a" style="--d:1s"><span>' +
                E(p.slogan) +
                '<i class="hn-hl s"></i></span></div>'
              : '') +
            (m.illus ? H.art(env, m, 'plane-b', 'right:40px;top:40px;width:120px') : '')
          );
        },
        { deco: { branch: true, sx: 140, sy: 220 } },
      );
    },
  });
  CW.css.push(
    '.hn-wh-h{top:26px}.hn-wh-h .hn-title{font-size:92px}.hn-wh-h .hn-sub{font-size:34px;margin-top:2px}',
    '.hn-wh-rib{position:absolute;left:430px;top:246px;width:740px;height:96px;display:flex;align-items:center;justify-content:center;z-index:3;--rib:var(--cw);color:var(--cink)}.hn-wh-rib>span{position:relative;display:flex;align-items:baseline;gap:18px;font-size:46px;font-weight:900;letter-spacing:4px}.hn-wh-rib .hn-num{font-size:82px}',
    '.hn-wh-c{top:360px;height:430px;overflow:hidden;text-align:center;color:var(--cink)}.hn-wh-pic{display:flex;align-items:center;justify-content:center;margin:8px 10px 0;overflow:hidden;border-radius:22px 22px 0 0}.hn-wh-pic .hn-pic{height:100%;width:100%;object-fit:cover}',
    '.hn-wh-l{margin-top:6px;font-size:44px;font-weight:900;letter-spacing:6px;white-space:nowrap}.hn-wh-n{font-size:88px;margin-top:6px}.hn-wh-n .hn-num{font-size:1em}',
    '.hn-wh-bn{position:absolute;left:0;right:0;top:812px;text-align:center;font-size:36px;font-weight:900;letter-spacing:5px;color:var(--ink);z-index:3}.hn-wh-bn span{position:relative;z-index:0;padding:4px 34px}',
  );

  /* ===================== 工作汇报 · 学生关怀 ===================== */
  CW.hdef('hn-wcare', {
    name: '学生关怀与成长支持',
    ico: '💗',
    desc: '谈心谈话、跟进的事，加几个关键词',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '小标题', ph: '本月关怀交流 12 次' },
      { k: 'items', t: 'list', l: '几项（最多 3 项）', row: 'l', max: 3, add: '加一项', of: STAT_OF },
      { k: 'tags', t: 'lines', l: '关键词（一行一个，最多 4 个）' },
    ],
    arts: ['sc-care'],
    artsOf: artsOf(['sc-care'], [['items', 'ico']]),
    presets: [
      {
        name: '学生关怀与成长支持',
        p: dm(
          {
            title: '学生关怀与成长支持',
            sub: '本月关怀交流 12 次',
            items: [
              { l: '个别交流', v: '8', u: '次', ico: 'heart' },
              { l: '小组交流', v: '4', u: '次', ico: 'chat' },
              { l: '跟进事项', v: '6', u: '项', ico: 'calchk' },
            ],
            tags: ['认真倾听', '具体支持', '持续关注'],
          },
          DM_W,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 3),
        k = Math.max(1, it.length),
        tg = CW.lines(p.tags).slice(0, 4);
      return H.mount(
        host,
        p,
        env,
        'wcare',
        function (m) {
          var ill = m.illus && env.asset('hn-sc-care'),
            cw = Math.min(460, Math.floor((1430 - (k - 1) * 30) / k)),
            x0 = (1600 - (k * cw + (k - 1) * 30)) / 2,
            ch = ill ? 204 : 280;
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-wc-h', fit: 1100 }) +
            it
              .map(function (x, i) {
                return (
                  '<div class="hn-card hn-wc-c' +
                  H.k([1, 0, 2][i]) +
                  ' hn-a" style="left:' +
                  (x0 + i * (cw + 30)) +
                  'px;width:' +
                  cw +
                  'px;height:' +
                  ch +
                  'px;--d:' +
                  (0.25 + i * 0.13) +
                  's"><span class="hn-wc-ic">' +
                  H.pic(env, m, x.ico || 'heart', 130, { h: Math.min(124, ch - 60) }) +
                  '</span><i class="hn-wc-d"></i><div class="hn-wc-v"><div class="hn-wc-l" data-fit="' +
                  (cw - 200) +
                  '">' +
                  E(x.l || '') +
                  '</div>' +
                  H.num(x.v, x.u, '', 0.4 + i * 0.13) +
                  '</div></div>'
                );
              })
              .join('') +
            (ill ? H.art(env, m, 'sc-care', 'left:340px;bottom:70px;width:920px') : '') +
            (tg.length
              ? '<div class="hn-wc-tags hn-a' +
                (ill ? '' : ' mid') +
                '" style="--d:.9s">' +
                tg
                  .map(function (t) {
                    return '<span data-fit="300">' + E(t) + '</span>';
                  })
                  .join('') +
                '</div>'
              : '')
          );
        },
        { deco: { branch: true, sx: 1300, sy: 600 } },
      );
    },
  });
  CW.css.push(
    '.hn-wc-h{top:40px}.hn-wc-h .hn-title{font-size:96px}.hn-wc-h .hn-sub{font-size:44px;margin-top:2px}',
    '.hn-wc-c{top:284px;display:flex;align-items:center;padding:0 26px}.hn-wc-ic{width:130px;flex:none;display:flex;justify-content:center}.hn-wc-d{width:3px;height:62%;margin:0 22px;border-radius:2px;background:var(--c);opacity:.5;flex:none}',
    '.hn-wc-v{flex:1;min-width:0;text-align:center;color:var(--cink)}.hn-wc-l{font-size:42px;font-weight:900;letter-spacing:3px;white-space:nowrap}.hn-wc-v .hn-num{font-size:104px;margin-top:6px}',
    '.hn-wc-tags{position:absolute;left:0;right:0;bottom:38px;display:flex;justify-content:center;gap:46px;z-index:4}.hn-wc-tags.mid{bottom:auto;top:660px}.hn-wc-tags span{padding:10px 40px;border-radius:40px;background:var(--ink);color:var(--card);font-size:42px;font-weight:900;letter-spacing:5px;white-space:nowrap;box-shadow:0 6px 16px rgba(0,0,0,.12)}',
    '.hn-th-red .hn-wc-tags span{color:#9b1219}.hn-th-night .hn-wc-tags span,.hn-tone-dark .hn-wc-tags span{color:#0d1b3d}.hn-th-ai .hn-wc-tags span{color:#fff}',
  );

  /* ===================== 工作汇报 · 安全教育与巡查 ===================== */
  CW.hdef('hn-wsafe', {
    name: '安全教育与日常巡查',
    ico: '🛡️',
    desc: '巡查、提醒、整改各几次，加几个关键词',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'sub', t: 'text', l: '小标题' },
      { k: 'items', t: 'list', l: '几项（最多 4 项）', row: 'l', max: 4, add: '加一项', of: STAT_OF },
      { k: 'tags', t: 'lines', l: '关键词（一行一个，最多 4 个）' },
    ],
    arts: ['sc-safety'],
    artsOf: artsOf(['sc-safety'], [['items', 'ico']]),
    presets: [
      {
        name: '安全教育与日常巡查',
        p: dm(
          {
            title: '安全教育与日常巡查',
            sub: '安全常提醒，细节常检查',
            items: [
              { l: '日常巡查', v: '20', u: '次', ico: 'clip' },
              { l: '安全提醒', v: '4', u: '次', ico: 'mega' },
              { l: '隐患整改', v: '3', u: '项', ico: 'tools' },
            ],
            tags: ['放学交接', '课间秩序', '设施检查'],
          },
          DM_W,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 4),
        k = Math.max(1, it.length),
        tg = CW.lines(p.tags).slice(0, 4);
      return H.mount(
        host,
        p,
        env,
        'wsafe',
        function (m) {
          var ill = m.illus && env.asset('hn-sc-safety'),
            x0 = ill ? 822 : 250,
            w = ill ? 748 : 1100,
            rh = Math.min(150, Math.floor((460 - (k - 1) * 18) / k)),
            y0 = 302 + (460 - (k * rh + (k - 1) * 18)) / 2;
          return (
            H.head(p.title || '', p.sub, { cls: 'hn-wa-h', fit: 1100 }) +
            it
              .map(function (x, i) {
                return (
                  '<div class="hn-card hn-wa-r' +
                  H.k([0, 1, 2, 3][i]) +
                  ' hn-a" style="left:' +
                  x0 +
                  'px;top:' +
                  (y0 + i * (rh + 18)) +
                  'px;width:' +
                  w +
                  'px;height:' +
                  rh +
                  'px;--d:' +
                  (0.25 + i * 0.13) +
                  's"><span class="hn-wa-ic">' +
                  H.pic(env, m, x.ico || 'clip', 130, { h: Math.min(110, rh - 24) }) +
                  '</span><b data-fit="' +
                  (w - 500) +
                  '" style="font-size:' +
                  Math.min(54, Math.round(rh * 0.38)) +
                  'px">' +
                  E(x.l || '') +
                  '</b><i class="hn-wa-d"></i><span class="hn-wa-n" style="font-size:' +
                  Math.round(rh * 0.7) +
                  'px">' +
                  H.num(x.v, x.u, '', 0.4 + i * 0.13) +
                  '</span></div>'
                );
              })
              .join('') +
            (ill ? H.art(env, m, 'sc-safety', 'left:0;top:262px;width:800px') : '') +
            (tg.length
              ? '<div class="hn-wa-tags hn-a" style="--d:.9s">' +
                tg
                  .map(function (t, i) {
                    return (
                      '<span class="hn-k' +
                      [0, 3, 2, 1][i] +
                      '"><span class="hn-wash" data-fit="300">' +
                      E(t) +
                      '</span></span>'
                    );
                  })
                  .join('') +
                '</div>'
              : '')
          );
        },
        { deco: { branch: false, sx: 270, sy: 230 } },
      );
    },
  });
  CW.css.push(
    '.hn-wa-h{top:40px}.hn-wa-h .hn-title{font-size:94px}.hn-wa-h .hn-sub{font-size:40px;margin-top:2px}',
    '.hn-wa-r{display:flex;align-items:center;gap:20px;padding:0 34px 0 22px;color:var(--cink)}.hn-wa-ic{width:130px;flex:none;display:flex;justify-content:center}.hn-wa-r>b{flex:1;font-weight:900;letter-spacing:4px;white-space:nowrap;-webkit-text-stroke:1px currentColor}',
    '.hn-wa-d{width:3px;height:60%;border-radius:2px;background:var(--c);opacity:.5;flex:none}.hn-wa-n{width:240px;flex:none;text-align:center}.hn-wa-n .hn-num{font-size:1em}',
    '.hn-th-red .hn-zr-due,.hn-th-red .hn-wa-tags{color:var(--cink)}.hn-th-red .hn-zr-due .hn-ray{opacity:1}',
    '.hn-wa-tags{position:absolute;left:0;right:0;bottom:36px;display:flex;justify-content:center;gap:34px;z-index:4;font-size:46px;font-weight:900;letter-spacing:5px;color:var(--ink)}.hn-wa-tags .hn-wash{padding:8px 40px}',
  );

  /* ---------- 标语库：新模板用到的 ---------- */
  /* ===================== 班级事务 · 期末倒计时 ===================== */
  /* 填了日期就按「今天」现算还剩几天：挂在大屏上、导出的网页每天打开都是对的 */
  H.daysTo = function (ds) {
    var x = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(CW.str(ds).trim());
    if (!x) return null;
    var t = new Date(+x[1], +x[2] - 1, +x[3]),
      n = new Date();
    n = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    return Math.round((t - n) / 864e5);
  };
  CW.hdef('hn-count', {
    name: '期末倒计时',
    ico: '⏳',
    desc: '离考试还有几天，加三条复习提醒；填了日期每天自动算',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'lead', t: 'text', l: '日历上的那句话', ph: '距离期末考试还有' },
      {
        k: 'date',
        t: 'date',
        l: '考试日期',
        hint: '填了日期，每天打开都按当天自动算还剩几天；不填就用下面的天数',
      },
      { k: 'days', t: 'text', l: '天数（没填日期时用）', keep: 1 },
      { k: 'unit', t: 'text', l: '单位', ph: '天' },
      {
        k: 'tips',
        t: 'list',
        l: '提醒（最多 3 条）',
        row: 't',
        max: 3,
        add: '加一条',
        of: [
          { k: 't', t: 'text', l: '提醒' },
          { k: 'ico', t: 'sel', l: '配图', opts: H.ICON_OPTS },
        ],
      },
      { k: 'slogan', t: 'text', l: '最下面的一句话', slogan: 'count' },
    ],
    arts: ['tch-f', 'tch-m'],
    artsOf: artsOf(['tch-f', 'tch-m'], [['tips', 'ico']]),
    presets: [
      {
        name: '期末倒计时',
        p: dm(
          {
            title: '期末倒计时',
            lead: '距离期末考试还有',
            date: '',
            days: '15',
            unit: '天',
            tips: [
              { t: '有计划复习', ico: 'plan' },
              { t: '及时整理错题', ico: 'mistake' },
              { t: '保持规律作息', ico: 'sleep' },
            ],
            slogan: '每天进步一点点，从容迎接期末',
          },
          DM_D,
        ),
      },
    ],
    mount: function (host, p, env) {
      var tp = H.list(p.tips, 3),
        n = H.daysTo(p.date),
        x = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(CW.str(p.date).trim());
      var v = n === null ? CW.str(p.days).trim() : n > 0 ? String(n) : '',
        word = n === 0 ? '就是今天' : n !== null && n < 0 ? '已经结束' : '';
      return H.mount(
        host,
        p,
        env,
        'daojishi',
        function (m) {
          return (
            H.head(p.title || '', '', { cls: 'hn-dj-h', fit: 900 }) +
            '<div class="hn-dj-cal hn-k0 hn-pop" style="--d:.15s"><i class="hn-dj-stand"></i><div class="hn-card hn-k0 hn-dj-face"><i class="hn-dj-ring" style="left:150px"></i><i class="hn-dj-ring" style="right:150px"></i>' +
            '<div class="hn-dj-lead"><span data-fit="640">' +
            E(word ? CW.str(p.lead).replace(/^距离/, '').replace(/还有$/, '') : p.lead || '') +
            '</span></div>' +
            (word
              ? '<div class="hn-dj-word">' + word + '</div>'
              : '<div class="hn-dj-n"><i class="hn-dj-wash"></i>' +
                H.num(v, p.unit === undefined ? '天' : p.unit, '', 0.2) +
                '</div>') +
            (x ? '<div class="hn-dj-dt">考试日期：' + +x[2] + ' 月 ' + +x[3] + ' 日</div>' : '') +
            '</div></div>' +
            (tp.length
              ? '<div class="hn-dj-tips">' +
                tp
                  .map(function (t, i) {
                    return (
                      '<div class="hn-card hn-dj-tip' +
                      H.k([0, 1, 2][i]) +
                      ' hn-a" style="--d:' +
                      (0.6 + i * 0.12) +
                      's">' +
                      H.pic(env, m, t.ico || 'star', 96, { h: 76 }) +
                      '<b data-fit="' +
                      (tp.length === 3 ? 196 : 300) +
                      '">' +
                      E(t.t || '') +
                      '</b></div>'
                    );
                  })
                  .join('') +
                '</div>'
              : '') +
            H.banner(p.slogan, 'hn-dj-bn') +
            (m.illus
              ? H.art(env, m, 'tch-f', 'left:0;bottom:44px;width:300px') +
                H.art(env, m, 'tch-m', 'right:0;bottom:40px;width:312px')
              : H.ico('book', { a: 'var(--k1)', b: 'var(--k3)' }, 170, 'hn-dj-ic l') +
                H.ico('pencil', { a: 'var(--k3)', b: 'var(--k2)' }, 160, 'hn-dj-ic r'))
          );
        },
        { deco: { branch: false, sx: 1290, sy: 70 } },
      );
    },
  });
  CW.css.push(
    '.hn-dj-h{top:26px}.hn-dj-h .hn-title{font-size:108px;letter-spacing:10px}',
    '.hn-dj-cal{position:absolute;left:420px;top:190px;width:760px;height:478px;z-index:2}.hn-dj-stand{position:absolute;left:40px;right:-26px;top:70px;bottom:-14px;border-radius:30px;background:var(--cw);border:4px solid var(--c);opacity:.7;transform:skewX(-4deg)}',
    '.hn-dj-face{position:absolute!important;inset:0 26px 0 0;text-align:center;background:var(--card)!important;color:var(--cink)}.hn-dj-face::before{--bw:5px}.hn-th-water .hn-dj-face::before{filter:url(#hnRough)}',
    '.hn-dj-ring{position:absolute;top:-34px;width:44px;height:78px;border-radius:22px;border:8px solid var(--gold,#e8b93a);background:transparent;z-index:3}.hn-th-water .hn-dj-ring{border-color:#f0c64a}',
    '.hn-dj-lead{margin-top:58px;font-size:62px;font-weight:900;letter-spacing:6px;-webkit-text-stroke:1.2px currentColor;white-space:nowrap}',
    '.hn-dj-n{position:relative;display:flex;justify-content:center;margin-top:4px;font-size:250px;z-index:0}.hn-dj-n .hn-num{color:var(--cnum);gap:14px}.hn-dj-n .hn-num small{font-size:.34em;color:var(--cink)}',
    '.hn-dj-wash{position:absolute;left:150px;right:150px;top:40px;bottom:20px;z-index:-1;border-radius:60px;background:var(--hl3);filter:url(#hnWash);opacity:.8}.hn-th-clean .hn-dj-wash,.hn-th-red .hn-dj-wash,.hn-th-night .hn-dj-wash,.hn-th-ai .hn-dj-wash{filter:none;opacity:.45}',
    '.hn-dj-word{margin-top:60px;font-size:150px;font-weight:900;letter-spacing:16px;color:var(--cnum);-webkit-text-stroke:3px currentColor}',
    '.hn-dj-dt{position:absolute;left:0;right:0;bottom:20px;font-size:28px;font-weight:800;letter-spacing:3px;opacity:.75}',
    '.hn-dj-tips{position:absolute;left:0;right:0;top:700px;display:flex;justify-content:center;gap:22px;z-index:3}.hn-dj-tip{position:relative!important;height:90px;display:flex;align-items:center;gap:10px;padding:0 26px 0 14px;border-radius:46px;background:var(--cw)!important;color:var(--cink)}.hn-dj-tip b{font-size:38px;font-weight:900;letter-spacing:2px;white-space:nowrap}',
    '.hn-th-night .hn-dj-tip,.hn-th-red .hn-dj-tip{background:var(--card)!important}',
    '.hn-dj-bn{bottom:26px}.hn-dj-ic{position:absolute;top:360px;z-index:1}.hn-dj-ic.l{left:150px}.hn-dj-ic.r{right:150px}',
  );

  /* ===================== 成绩汇报 · 成绩寄语卡（一人一张） ===================== */
  var DM_L = { cls: '四年级（3）班', exam: '期末考试' };
  CW.hdef('hn-letter', {
    name: '成绩寄语卡',
    ico: '💌',
    desc: '一人一张：这次的各科成绩，加上老师想对他说的话。导出图片私发给家长，不要投在大屏上公开',
    fields: [
      { k: 'title', t: 'text', l: '大标题' },
      { k: 'name', t: 'text', l: '学生姓名', keep: 1 },
      { k: 'cls', t: 'text', l: '班级', ph: '不填就不显示', keep: 1 },
      { k: 'exam', t: 'text', l: '考试', ph: '不填就不显示', keep: 1 },
      {
        k: 'items',
        t: 'list',
        l: '各科成绩（最多 9 科）',
        row: 'sub',
        max: 9,
        add: '加一科',
        of: [
          { k: 'sub', t: 'text', l: '科目' },
          { k: 'score', t: 'text', l: '分数', score: 1, keep: 1 },
          { k: 'full', t: 'text', l: '满分', keep: 1 },
        ],
      },
      { k: 'tl', t: 'text', l: '总分那一栏叫什么', ph: '总成绩' },
      { k: 'total', t: 'text', l: '总分', score: 1, keep: 1 },
      { k: 'full', t: 'text', l: '总分的满分', keep: 1 },
      { k: 'hello', t: 'text', l: '称呼', ph: '知夏同学：', keep: 1 },
      { k: 'body', t: 'lines', l: '老师想对你说（一行一段）' },
      { k: 'sign', t: 'text', l: '落款', ph: '王老师' },
    ],
    arts: ['lt-book', 'lt-books', 'lt-env', 'lt-stack'],
    artsOf: artsOf(['lt-book', 'lt-books', 'lt-env', 'lt-stack'], [['items', 'sub', 'sub']]),
    presets: [
      {
        name: '成绩寄语卡',
        p: dm(
          {
            title: '老师寄语',
            name: '林知夏',
            cls: '四年级（3）班',
            exam: '期中考试',
            items: [
              { sub: '语文', score: '92', full: '100' },
              { sub: '数学', score: '96', full: '100' },
              { sub: '英语', score: '89', full: '100' },
            ],
            tl: '总成绩',
            total: '277',
            full: '300',
            hello: '知夏同学：',
            body: [
              '这次考试总成绩 277 分，数学 96 分，表现值得肯定。',
              '接下来，每天用 10 分钟跟读英语，把不熟悉的单词放进短句里练习；每周整理几道错题，写清原因，隔几天再独立做一遍。',
              '一次成绩是成长的记录。愿你按自己的节奏，认真积累，稳稳向前。',
            ],
            sign: '王老师',
          },
          DM_L,
        ),
      },
    ],
    mount: function (host, p, env) {
      var it = H.list(p.items, 9),
        k = it.length,
        cols = k <= 3 ? Math.max(1, k) : k === 4 ? 2 : 3,
        rows = Math.max(1, Math.ceil(k / cols));
      var body = CW.lines(p.body),
        chars = body.map(function (t) {
          return t.length;
        }),
        fs = 32,
        W = 600,
        Hh = 430;
      for (; fs > 18; fs--) {
        var ln =
          1 +
          chars.reduce(function (a, c) {
            return a + Math.max(1, Math.ceil((c * fs) / W));
          }, 0);
        if (ln * Math.round(fs * 1.62) <= Hh) break;
      }
      var lh = Math.round(fs * 1.62);
      return H.mount(
        host,
        p,
        env,
        'jiyu',
        function (m) {
          var gw = 700,
            gh = 300,
            cw = (gw - (cols - 1) * 18) / cols,
            ch = (gh - (rows - 1) * 16) / rows,
            big = rows === 1,
            sm = rows >= 3;
          var info = [
            ['姓名', p.name || ''],
            ['班级', p.cls != null ? p.cls : m.cls],
            ['考试', p.exam != null ? p.exam : m.exam],
          ].filter(function (x) {
            return x[1];
          });
          var tot = H.sc(m, p.total);
          return (
            H.head(p.title || '', '', { cls: 'hn-jy-h', fit: 760 }) +
            '<div class="hn-jy-info hn-a" style="--d:.1s"><i class="hn-jy-tape a"></i><i class="hn-jy-tape b"></i><span data-fit="860">' +
            info
              .map(function (x) {
                return '<em>' + x[0] + '：</em>' + E(x[1]);
              })
              .join('<i class="hn-jy-dot"></i>') +
            '</span></div>' +
            '<div class="hn-jy-lb hn-a' +
            (k ? '' : ' solo') +
            '" style="--d:.2s"><span class="hn-wash">本次成绩</span></div>' +
            (k
              ? '<div class="hn-jy-g" style="grid-template-columns:repeat(' +
                cols +
                ',' +
                cw.toFixed(1) +
                'px);grid-auto-rows:' +
                ch.toFixed(1) +
                'px">' +
                it
                  .map(function (x, i) {
                    var sc = H.sc(m, x.score);
                    return (
                      '<div class="hn-card hn-jy-c' +
                      H.k([1, 0, 2, 3][i % 4]) +
                      (big ? ' big' : sm ? ' sm' : ' md') +
                      ' hn-a" style="--d:' +
                      (0.3 + i * 0.08).toFixed(2) +
                      's">' +
                      (big
                        ? '<div class="hn-jy-ci">' + H.pic(env, m, H.subPic(x.sub), 120, { h: 64 }) + '</div>'
                        : '') +
                      '<div class="hn-jy-s"><span data-fit="' +
                      Math.round(cw - 30) +
                      '">' +
                      E(x.sub || '') +
                      '</span></div>' +
                      (sc
                        ? '<div class="hn-jy-v">' +
                          H.num(sc, '分', '', 0.4 + i * 0.08) +
                          (sm && x.full ? '<i>/ ' + E(x.full) + '</i>' : '') +
                          '</div>'
                        : '') +
                      (!sm && x.full ? '<div class="hn-jy-f">满分 ' + E(x.full) + ' 分</div>' : '') +
                      '</div>'
                    );
                  })
                  .join('') +
                '</div>'
              : '') +
            '<div class="hn-jy-tot hn-k3 hn-a' +
            (k ? '' : ' solo') +
            '" style="--d:.7s">' +
            H.ribbon(k ? 760 : 760, k ? 110 : 150) +
            '<div class="hn-jy-ti">' +
            H.ico('medal', { a: '#f2c94c', b: '#6aa6e0' }, k ? 74 : 96) +
            '<b data-fit="240">' +
            E(p.tl || '总成绩') +
            '</b>' +
            (tot
              ? '<i class="hn-jy-sep"></i>' +
                H.num(tot, '', '', 0.8) +
                (p.full
                  ? '<span class="hn-jy-of">/ ' + E(p.full) + ' 分</span>'
                  : '<span class="hn-jy-of">分</span>')
              : '') +
            '</div></div>' +
            '<div class="hn-jy-lt hn-pop" style="--d:.3s"><div class="hn-jy-tab"><span>老师想对你说</span></div>' +
            '<div class="hn-jy-tx" style="font-size:' +
            fs +
            'px;line-height:' +
            lh +
            'px;background-size:100% ' +
            lh +
            'px">' +
            (p.hello ? '<div class="hn-jy-hi">' + E(p.hello) + '</div>' : '') +
            body
              .map(function (t) {
                return '<p>' + E(t) + '</p>';
              })
              .join('') +
            '</div>' +
            (p.sign ? '<div class="hn-jy-sg">' + E(p.sign) + '</div>' : '') +
            '</div>' +
            (m.illus
              ? H.art(env, m, 'lt-book', 'left:-8px;top:-6px;width:250px') +
                H.art(env, m, 'lt-books', 'right:-6px;top:-4px;width:236px') +
                H.art(env, m, 'lt-env', 'left:-8px;bottom:-8px;width:322px') +
                H.art(env, m, 'lt-stack', 'left:420px;bottom:-6px;width:320px')
              : '')
          );
        },
        { deco: { branch: false, stars: false } },
      );
    },
  });
  CW.css.push(
    '.hn-jiyu .hn-top,.hn-jiyu .hn-foot{display:none}.hn-jy-h{top:22px}.hn-jy-h .hn-title{font-size:92px;letter-spacing:14px}',
    '.hn-jy-info{position:absolute;left:330px;right:330px;top:150px;height:66px;display:flex;align-items:center;justify-content:center;background:var(--card);border-radius:8px;z-index:3;font-size:32px;font-weight:800;color:var(--cink);letter-spacing:2px}.hn-jy-info::before{content:"";position:absolute;inset:6px;border:2px dashed var(--k1);border-radius:6px;opacity:.6}',
    '.hn-jy-info em{font-style:normal;opacity:.7}.hn-jy-dot{display:inline-block;width:2px;height:30px;margin:0 26px;vertical-align:middle;background:currentColor;opacity:.3}.hn-jy-info>span{white-space:nowrap}',
    '.hn-jy-tape{position:absolute;top:-8px;width:70px;height:24px;opacity:.55}.hn-jy-tape.a{left:-22px;transform:rotate(-24deg);background:var(--k1)}.hn-jy-tape.b{right:-22px;transform:rotate(24deg);background:var(--k2)}',
    '.hn-jy-lb{position:absolute;left:90px;width:700px;top:236px;text-align:center;font-size:38px;font-weight:900;letter-spacing:6px;z-index:3}.hn-jy-lb .hn-wash::after{background:var(--hl2)}',
    '.hn-jy-g{position:absolute;left:90px;top:300px;width:700px;height:300px;display:grid;gap:16px 18px;align-content:center;z-index:2}',
    '.hn-jy-c{position:relative!important;display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--cink);--bs:dashed;--bw:3px}.hn-jy-ci{height:66px;display:flex;align-items:flex-end;margin-bottom:2px}',
    '.hn-jy-s{font-size:34px;font-weight:900;letter-spacing:4px}.hn-jy-c.big .hn-jy-s{font-size:40px}.hn-jy-c.sm .hn-jy-s{font-size:26px;letter-spacing:2px}',
    '.hn-jy-v{display:flex;align-items:baseline;gap:6px;font-size:64px;margin-top:2px}.hn-jy-c.big .hn-jy-v{font-size:92px}.hn-jy-c.sm .hn-jy-v{font-size:44px}.hn-jy-v .hn-num{font-size:1em}.hn-jy-v i{font-style:normal;font-size:22px;font-weight:800;opacity:.7;font-family:' +
      NUMF +
      '}',
    '.hn-jy-f{margin-top:6px;padding-top:6px;border-top:2px solid var(--c);font-size:22px;font-weight:800;opacity:.75;letter-spacing:1px}.hn-jy-c.big .hn-jy-f{font-size:26px}.hn-jy-c.md .hn-jy-s{font-size:28px;line-height:1.1}.hn-jy-c.md .hn-jy-v{font-size:52px;margin-top:0}.hn-jy-c.md .hn-jy-f{font-size:19px;margin-top:2px;padding-top:2px}',
    '.hn-jy-tot{position:absolute;left:60px;top:622px;width:760px;height:110px;z-index:3;--rib:var(--card)}.hn-jy-tot.solo{top:420px;height:150px}.hn-jy-lb.solo{top:330px}.hn-jy-tot .hn-ribn{position:absolute;inset:0}',
    '.hn-jy-ti{position:absolute;inset:0 90px;display:flex;align-items:center;justify-content:center;gap:16px;color:var(--cink)}.hn-jy-ti b{font-size:40px;font-weight:900;letter-spacing:4px;white-space:nowrap}.hn-jy-tot.solo .hn-jy-ti b{font-size:52px}',
    '.hn-jy-sep{width:3px;height:56px;background:currentColor;opacity:.3;margin:0 10px}.hn-jy-ti .hn-num{font-size:78px;color:var(--cnum)}.hn-jy-tot.solo .hn-jy-ti .hn-num{font-size:110px}.hn-jy-of{font-size:44px;font-weight:900;font-family:' +
      NUMF +
      ';white-space:nowrap;color:var(--cnum)}',
    '.hn-jy-lt{position:absolute;left:850px;top:248px;width:680px;height:596px;background:var(--card);border-radius:14px;z-index:2;color:var(--cink);box-shadow:0 10px 30px rgba(60,40,10,.08)}.hn-jy-lt::before{content:"";position:absolute;inset:0;border-radius:inherit;border:3px solid var(--k3);opacity:.7}.hn-th-water .hn-jy-lt::before{filter:url(#hnRough)}',
    '.hn-jy-tab{position:absolute;left:26px;top:-30px;height:62px;padding:0 34px;display:flex;align-items:center;border-radius:31px;background:var(--k1w);font-size:36px;font-weight:900;letter-spacing:4px;color:var(--ink);z-index:2}.hn-th-night .hn-jy-tab,.hn-th-red .hn-jy-tab{background:var(--gold);color:#3a1d00}',
    '.hn-jy-tx{position:absolute;left:40px;right:40px;top:52px;--rule:rgba(106,166,224,.35);background-image:linear-gradient(to bottom,transparent calc(100% - 2px),var(--rule) calc(100% - 2px));font-weight:600}.hn-jy-tx p{margin:0;text-indent:2em}.hn-jy-hi{font-weight:800}',
    '.hn-th-night .hn-jy-tx,.hn-th-red .hn-jy-tx{--rule:rgba(255,255,255,.18)}',
    '.hn-jy-sg{position:absolute;right:46px;bottom:26px;font-size:44px;font-family:"STKaiti","KaiTi","Kaiti SC",serif;font-weight:700;letter-spacing:4px}',
  );

  var S2 = {
    reach: ['看见每一步成长', '一步一个台阶，稳稳向前', '每一分进步都算数', '过线的是分数，成长的是自己'],
    tt: ['课前准备好，学习更从容', '今天也要认真听讲哦', '准备好课本，迎接新的一天', '每一节课都是新的收获'],
    hw: ['认真完成，学会自查', '每天一点积累，一周一份收获', '先复习，再作业', '书写工整，按时完成'],
    duty: ['分工有序，一起守护整洁教室', '人人参与，班级更美', '值日认真，教室干净', '我的岗位我负责'],
    week: ['每天有期待，每周有成长', '一周一个小目标', '认真过好每一天', '这一周，一起精彩'],
    notice: [
      '把你喜欢的故事，分享给大家',
      '记得按时参加哦',
      '准备好了吗？我们不见不散',
      '一起参与，一起成长',
    ],
    work: [
      '把日常做细，把责任落实',
      '沟通有回应，约定有跟进',
      '在参与中成长，在合作中收获',
      '把日常工作做好，把每份关心落到实处',
    ],
    count: [
      '每天进步一点点，从容迎接期末',
      '稳住节奏，查漏补缺',
      '把每一天都过得扎实',
      '心中有目标，脚下有力量',
    ],
  };
  Object.keys(S2).forEach(function (k) {
    H.SLOGANS[k] = S2[k];
  });
});
CW_PARTS[CW_PARTS.length - 1].honor = true;
