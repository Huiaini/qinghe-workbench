import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 历史、道德与法治：时间轴、情景讨论
   历史：AI 生成的图一律标「示意图」，不让 AI 画地图；道法：观点以教材为准，「教材怎么说」由老师填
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

  /* ---------- 历史：时间轴 ---------- */
  function yearOf(s) {
    s = CW.str(s);
    var m = s.match(/(\d{1,4})/);
    if (!m) return null;
    var y = +m[1];
    return /前|BC|bc|-\s*\d/.test(s.slice(0, m.index + 1)) ? -y : y;
  }
  CW.def('timeline', {
    name: '时间轴',
    sub: ['历史', '通用'],
    ico: '轴',
    desc: '大事按年代排在一条轴上，逐个讲；还能打乱了让学生「排一排」',
    imgStyle: '历史场景示意插画，厚涂风格，庄重，不要画地图、疆域和边界线，画面里不要出现任何文字',
    imgSize: '4:3',
    ai: '{"events":[{"y":"1840","t":"事件名称","d":"两三句话：起因、经过或影响","era":"所属时期（选填，如：晚清）","imgPrompt":"场景画面描述（选填；不要写地图、疆域图）"}],"qs":[{"q":"问题","a":"参考答案"}]}（6–14 个事件，按时间先后；公元前写成 "前221"；年代、史实必须和教材一致，拿不准的不写）',
    fields: [
      {
        k: 'events',
        l: '事件',
        t: 'list',
        row: 't',
        add: '加一个事件',
        max: 30,
        of: [
          { k: 'y', l: '时间', t: 'text', ph: '如 1840；公元前写 前221' },
          { k: 't', l: '事件', t: 'text' },
          { k: 'd', l: '说明', t: 'area', rows: 3 },
          { k: 'era', l: '时期（选填）', t: 'text' },
          {
            k: 'img',
            l: '图片（地图请上传教材上的图）',
            t: 'img',
            alt: function (o) {
              return o.t;
            },
          },
          { k: 'imgPrompt', l: '画面描述（给图像模型；不能画地图）', t: 'area', rows: 2 },
        ],
      },
      QF,
    ],
    presets: [
      {
        name: '中国近代史大事',
        sub: ['历史'],
        desc: '1840—1949，十三件大事',
        title: '中国近代史大事年表',
        p: {
          events: [
            {
              y: '1840',
              t: '鸦片战争爆发',
              d: '英国以虎门销烟为借口发动侵略战争。1842 年清政府被迫签订中英《南京条约》，中国开始沦为半殖民地半封建社会。',
              era: '晚清',
            },
            {
              y: '1851',
              t: '金田起义',
              d: '洪秀全在广西桂平金田村发动起义，建号太平天国，太平天国运动开始。',
              era: '晚清',
            },
            {
              y: '1856',
              t: '第二次鸦片战争',
              d: '英法为进一步打开中国市场发动战争。1860 年英法联军攻入北京，火烧圆明园。',
              era: '晚清',
            },
            {
              y: '1861',
              t: '洋务运动开始',
              d: '19 世纪 60 年代到 90 年代，洋务派以「自强」「求富」为口号，创办近代军事工业和民用工业。',
              era: '晚清',
            },
            {
              y: '1894',
              t: '甲午中日战争',
              d: '1895 年清政府被迫签订《马关条约》，大大加深了中国的半殖民地化程度。',
              era: '晚清',
            },
            {
              y: '1898',
              t: '戊戌变法',
              d: '光绪帝颁布「明定国是」诏书，实行变法。变法历时 103 天，史称「百日维新」。',
              era: '晚清',
            },
            {
              y: '1900',
              t: '八国联军侵华',
              d: '1901 年清政府被迫签订《辛丑条约》，清政府完全成为帝国主义统治中国的工具。',
              era: '晚清',
            },
            {
              y: '1911',
              t: '辛亥革命',
              d: '武昌起义爆发。1912 年中华民国成立，结束了中国两千多年的君主专制制度。',
              era: '晚清',
            },
            {
              y: '1919',
              t: '五四运动',
              d: '一场彻底的反对帝国主义和封建主义的爱国运动，是中国新民主主义革命的开端。',
              era: '民国',
            },
            {
              y: '1921',
              t: '中国共产党成立',
              d: '中共一大在上海召开。中国共产党的成立，是开天辟地的大事变，中国革命的面貌从此焕然一新。',
              era: '民国',
            },
            {
              y: '1937',
              t: '全民族抗战开始',
              d: '七七事变（卢沟桥事变）爆发，全民族抗战开始。',
              era: '民国',
            },
            {
              y: '1945',
              t: '抗日战争胜利',
              d: '8 月 15 日，日本宣布无条件投降。抗日战争是近代以来中国人民反抗外来侵略取得的第一次完全胜利。',
              era: '民国',
            },
            {
              y: '1949',
              t: '中华人民共和国成立',
              d: '10 月 1 日，开国大典在北京举行，中国历史从此进入一个新的时代。',
              era: '民国',
            },
          ],
          qs: [
            {
              q: '中国近代史的开端是哪一件事？为什么？',
              a: '1840 年的鸦片战争。战后签订《南京条约》，中国的主权和领土完整遭到破坏，开始从封建社会逐步沦为半殖民地半封建社会。',
            },
            {
              q: '从洋务运动、戊戌变法到辛亥革命，中国人向西方学习的内容有什么变化？',
              a: '从学习技术（器物），到学习制度（君主立宪、民主共和），一步步深入。',
            },
          ],
        },
      },
      {
        name: '朝代顺序',
        sub: ['历史'],
        desc: '从夏到清，可以拿来「排一排」',
        title: '中国古代的朝代更替',
        p: {
          events: [
            { y: '约前2070', t: '夏朝建立', d: '禹建立夏朝，这是我国历史上第一个王朝。', era: '夏商周' },
            { y: '约前1600', t: '商朝建立', d: '汤灭夏，建立商朝。', era: '夏商周' },
            { y: '前1046', t: '西周建立', d: '周武王灭商，建立周朝，定都镐京，史称西周。', era: '夏商周' },
            {
              y: '前770',
              t: '东周开始',
              d: '周平王东迁洛邑，史称东周。东周分为春秋和战国两个时期。',
              era: '夏商周',
            },
            {
              y: '前221',
              t: '秦统一六国',
              d: '秦王嬴政灭六国，建立起我国历史上第一个统一的多民族的封建国家。',
              era: '秦汉',
            },
            { y: '前202', t: '西汉建立', d: '刘邦建立汉朝，定都长安，史称西汉。', era: '秦汉' },
            { y: '25', t: '东汉建立', d: '刘秀称帝，定都洛阳，史称东汉。', era: '秦汉' },
            {
              y: '220',
              t: '三国开始',
              d: '曹丕称帝，国号魏，东汉灭亡；此后蜀、吴相继建立，三国鼎立。',
              era: '三国两晋南北朝',
            },
            { y: '581', t: '隋朝建立', d: '杨坚建立隋朝；589 年隋灭陈，统一全国。', era: '隋唐' },
            { y: '618', t: '唐朝建立', d: '李渊称帝，建立唐朝，定都长安。', era: '隋唐' },
            {
              y: '960',
              t: '北宋建立',
              d: '赵匡胤在陈桥驿发动兵变，建立宋朝，定都东京，史称北宋。',
              era: '宋元',
            },
            { y: '1271', t: '元朝建立', d: '忽必烈定国号为元；1279 年元朝统一全国。', era: '宋元' },
            { y: '1368', t: '明朝建立', d: '朱元璋称帝，建立明朝，定都应天。', era: '明清' },
            {
              y: '1644',
              t: '清军入关',
              d: '清军进入山海关，定都北京，逐步建立起对全国的统治。',
              era: '明清',
            },
          ],
        },
      },
      {
        name: '中国航天大事记',
        sub: ['通用'],
        desc: '时间轴的例子：从东方红一号到中国空间站，还能打乱了「排一排」',
        title: '中国航天大事记',
        p: {
          events: [
            {
              y: '1970',
              t: '东方红一号',
              d: '4 月 24 日，我国第一颗人造地球卫星「东方红一号」发射成功。后来这一天被定为「中国航天日」。',
              era: '20 世纪',
            },
            {
              y: '1999',
              t: '神舟一号',
              d: '11 月，我国第一艘无人试验飞船「神舟一号」发射并成功回收。',
              era: '20 世纪',
            },
            {
              y: '2003',
              t: '神舟五号',
              d: '10 月，杨利伟乘「神舟五号」进入太空，我国首次载人航天飞行取得成功。',
              era: '2000 年代',
            },
            {
              y: '2007',
              t: '嫦娥一号',
              d: '10 月，我国第一颗探月卫星「嫦娥一号」发射升空，开始绕月探测。',
              era: '2000 年代',
            },
            {
              y: '2008',
              t: '神舟七号',
              d: '9 月，航天员翟志刚走出飞船，完成我国首次太空出舱活动。',
              era: '2000 年代',
            },
            {
              y: '2011',
              t: '天宫一号',
              d: '9 月「天宫一号」发射；11 月，「神舟八号」和它完成我国首次空间交会对接。',
              era: '2010 年代',
            },
            {
              y: '2013',
              t: '嫦娥三号',
              d: '12 月，「嫦娥三号」在月球表面软着陆，「玉兔号」月球车开始巡视。',
              era: '2010 年代',
            },
            {
              y: '2019',
              t: '嫦娥四号',
              d: '1 月，「嫦娥四号」实现人类探测器首次在月球背面软着陆。',
              era: '2010 年代',
            },
            {
              y: '2020',
              t: '北斗三号 · 嫦娥五号',
              d: '7 月，北斗三号全球卫星导航系统建成开通；12 月，「嫦娥五号」带着月球样品返回地球。',
              era: '2020 年代',
            },
            {
              y: '2021',
              t: '天和核心舱 · 祝融号',
              d: '4 月，空间站「天和」核心舱发射；5 月，「天问一号」着陆火星，「祝融号」火星车开始巡视。',
              era: '2020 年代',
            },
            {
              y: '2022',
              t: '中国空间站建成',
              d: '年底，中国空间站全面建成，进入长期有人驻留的阶段。',
              era: '2020 年代',
            },
          ],
          qs: [
            {
              q: '从第一颗人造卫星，到建成自己的空间站，中国航天用了多少年？',
              a: '从 1970 年到 2022 年，52 年。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var ev = CW.arr(p.events)
        .map(function (x) {
          x = x || {};
          var y = CW.str(x.y !== undefined ? x.y : x.year, 24).replace(/年$/, '');
          return {
            y: y,
            n: yearOf(y),
            t: CW.str(x.t || x.title, 40),
            d: CW.str(x.d || x.desc, 600),
            era: CW.str(x.era, 16),
            img: CW.str(x.img),
            ai: !!x.ai,
          };
        })
        .filter(function (x) {
          return x.t;
        })
        .slice(0, 30);
      ev.forEach(function (x, i) {
        if (x.n === null) x.n = i ? ev[i - 1].n + 1 : 0;
      });
      ev.sort(function (a, b) {
        return a.n - b.n;
      });
      return { events: ev, qs: CW.arr(p.qs).slice(0, 8) };
    },
    mount: function (host, p, env) {
      var ev = p.events,
        N = ev.length;
      if (!N) {
        host.innerHTML = '<div class="cw-empty">还没有事件</div>';
        return;
      }
      var st = { i: 0, mode: 'tell', ord: [], k: 0, miss: 0, bad: -1 },
        eras = [],
        pos = [],
        TW = 1456,
        PAD = 40;
      var w = el(
          'div',
          'cw-tl',
          '<div class="cw-panel cw-tl-top"><div class="cw-tl-track"></div></div><div class="cw-tl-main"></div>',
          host,
        ),
        track = w.querySelector('.cw-tl-track'),
        main = w.querySelector('.cw-tl-main');
      /* 位置：按年代比例排，再保证相邻两个不挤在一起 */
      var a = ev[0].n,
        b = ev[N - 1].n,
        gap = Math.min(92, (TW - PAD * 2) / Math.max(1, N - 1)),
        i;
      for (i = 0; i < N; i++) pos[i] = b > a ? ((ev[i].n - a) / (b - a)) * (TW - PAD * 2) : 0;
      for (i = 1; i < N; i++) if (pos[i] - pos[i - 1] < gap) pos[i] = pos[i - 1] + gap;
      var kx = pos[N - 1] > 0 ? (TW - PAD * 2) / pos[N - 1] : 1;
      for (i = 0; i < N; i++) pos[i] = PAD + pos[i] * kx;
      ev.forEach(function (x, q) {
        var last = eras[eras.length - 1];
        if (x.era && last && last.n === x.era) last.b = q;
        else if (x.era) eras.push({ n: x.era, a: q, b: q });
      });
      function ui() {
        var sort = st.mode === 'sort',
          h = '';
        eras.forEach(function (e, q) {
          var x1 = e.a ? (pos[e.a - 1] + pos[e.a]) / 2 : 0,
            x2 = e.b < N - 1 ? (pos[e.b] + pos[e.b + 1]) / 2 : TW;
          h +=
            '<div class="cw-tl-era" style="left:' +
            x1.toFixed(0) +
            'px;width:' +
            (x2 - x1 - 4).toFixed(0) +
            'px;background:' +
            CW.PAL[q % CW.PAL.length] +
            '">' +
            E(e.n) +
            '</div>';
        });
        h += '<div class="cw-tl-line"></div>';
        ev.forEach(function (x, q) {
          h +=
            '<button type="button" class="cw-tl-dot' +
            (!sort && q === st.i ? ' on' : '') +
            (sort && q >= st.k ? ' hid' : '') +
            (q % 2 ? ' dn' : '') +
            '" data-i="' +
            q +
            '" style="left:' +
            pos[q].toFixed(0) +
            'px"><i></i><b>' +
            (sort && q >= st.k ? '?' : E(x.y)) +
            '</b><span>' +
            (sort && q >= st.k ? '' : E(x.t)) +
            '</span></button>';
        });
        track.innerHTML = h;
        if (!sort) {
          var x = ev[st.i],
            u = x.img ? env.asset(x.img) : '';
          main.innerHTML =
            '<div class="cw-panel cw-tl-card' +
            (u ? ' pic' : '') +
            '"><div class="cw-tl-txt"><div class="cw-tl-y">' +
            E(x.y) +
            (/^[\d\s]+$/.test(x.y) || /前\s*\d+$/.test(x.y) ? '<small>年</small>' : '') +
            (x.era ? '<em>' + E(x.era) + '</em>' : '') +
            '</div><h2>' +
            E(x.t) +
            '</h2><div class="cw-tl-d">' +
            CW.rich(x.d) +
            '</div></div>' +
            (u
              ? '<div class="cw-tl-img"><img src="' +
                E(u) +
                '" alt="" draggable="false">' +
                (x.ai ? '<span class="cw-ai">示意图 · AI 生成</span>' : '') +
                '</div>'
              : '') +
            '</div>' +
            '<div class="cw-row cw-tl-ctl"><button type="button" class="cw-btn" data-a="prev"' +
            (st.i ? '' : ' disabled') +
            '>' +
            CW.ICO.prev +
            '<span>上一件</span></button><button type="button" class="cw-btn pri" data-a="next"' +
            (st.i < N - 1 ? '' : ' disabled') +
            '><span>下一件</span>' +
            CW.ICO.next +
            '</button><span class="cw-tl-pg">' +
            (st.i + 1) +
            ' / ' +
            N +
            '</span><span style="flex:1"></span><button type="button" class="cw-btn dark" data-a="sort">排一排：打乱了让学生排</button></div>';
          var txt = main.querySelector('.cw-tl-d');
          txt.style.fontSize = (x.d.length > 150 ? 24 : x.d.length > 80 ? 28 : 32) + 'px';
        } else {
          var fin = st.k >= N;
          main.innerHTML =
            '<div class="cw-panel cw-tl-sort"><div class="cw-tl-sh"><b>' +
            (fin
              ? '排完了！' + (st.miss ? '点错了 ' + st.miss + ' 次' : '一次都没错')
              : '按时间先后，依次点下面的事件') +
            '</b><span>已经排好 ' +
            st.k +
            ' / ' +
            N +
            '</span></div><div class="cw-tl-cards">' +
            st.ord
              .map(function (q) {
                var done = q < st.k;
                return (
                  '<button type="button" class="cw-tl-c' +
                  (done ? ' done' : '') +
                  (st.bad === q ? ' bad' : '') +
                  '" data-q="' +
                  q +
                  '">' +
                  (done ? '<i>' + E(ev[q].y) + '</i>' : '') +
                  E(ev[q].t) +
                  '</button>'
                );
              })
              .join('') +
            '</div></div>' +
            '<div class="cw-row cw-tl-ctl"><button type="button" class="cw-btn" data-a="again">' +
            CW.ICO.reset +
            '<span>重新打乱</span></button><span style="flex:1"></span><button type="button" class="cw-btn dark" data-a="tell">回到讲解</button></div>';
        }
      }
      function shuffle() {
        st.ord = ev
          .map(function (x, q) {
            return q;
          })
          .sort(function () {
            return Math.random() - 0.5;
          });
        st.k = 0;
        st.miss = 0;
        st.bad = -1;
      }
      CW.on(env, w, 'click', function (e) {
        var c = e.target.closest('.cw-tl-c');
        if (c && st.mode === 'sort') {
          var q = +c.getAttribute('data-q');
          if (q < st.k) return;
          if (ev[q].n === ev[st.k].n) {
            if (q !== st.k) {
              var at = st.ord.indexOf(q),
                at2 = st.ord.indexOf(st.k);
              st.ord[at] = st.k;
              st.ord[at2] = q;
            }
            st.k++;
            st.bad = -1;
            CW.beep(st.k >= N ? 880 : 620, 0.14);
          } else {
            st.miss++;
            st.bad = q;
          }
          ui();
          return;
        }
        var d = e.target.closest('.cw-tl-dot');
        if (d && st.mode === 'tell') {
          st.i = +d.getAttribute('data-i');
          ui();
          return;
        }
        var bt = e.target.closest('[data-a]');
        if (!bt) return;
        var act = bt.getAttribute('data-a');
        if (act === 'prev') st.i = Math.max(0, st.i - 1);
        else if (act === 'next') st.i = Math.min(N - 1, st.i + 1);
        else if (act === 'sort') {
          st.mode = 'sort';
          shuffle();
        } else if (act === 'again') shuffle();
        else if (act === 'tell') st.mode = 'tell';
        ui();
      });
      ui();
    },
  });

  /* ---------- 道德与法治：情景讨论 ---------- */
  CW.def('case', {
    name: '情景讨论',
    sub: ['道法', '通用'],
    ico: '议',
    desc: '几格情景漫画 + 讨论题 + 现场表决，最后看「教材怎么说」',
    imgStyle:
      '校园生活题材的四格漫画风格插画，线条简洁，色彩明快，人物表情清楚，画面里不要出现任何文字和对话框',
    imgSize: '4:3',
    ai: '{"panels":[{"cap":"旁白：发生了什么","who":"说话的人","say":"他说的话","imgPrompt":"这一格的画面描述"}],"qs":[{"q":"讨论题"}],"votes":["选项 1","选项 2","选项 3"],"mins":3,"view":"","src":""}（2–4 格；情景要贴近学生生活，不出现真实的人名、校名；讨论题 2–3 个，要有思辨性；view 和 src 留空——「教材怎么说」必须由老师对照教材填写，不要代写观点）',
    fields: [
      {
        k: 'panels',
        l: '情景（一格一格）',
        t: 'list',
        row: 'cap',
        add: '加一格',
        max: 6,
        of: [
          { k: 'cap', l: '旁白', t: 'area', rows: 2 },
          { k: 'who', l: '谁在说', t: 'text' },
          { k: 'say', l: '说的话', t: 'area', rows: 2 },
          {
            k: 'img',
            l: '画面',
            t: 'img',
            alt: function (o) {
              return o.cap + (o.say ? '，' + o.who + '说：' + o.say : '');
            },
          },
          { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 2 },
        ],
      },
      {
        k: 'qs',
        l: '讨论题',
        t: 'list',
        row: 'q',
        add: '加一个讨论题',
        of: [
          { k: 'q', l: '讨论题', t: 'area', rows: 2 },
          { k: 'a', l: '引导要点（选填）', t: 'area', rows: 2 },
        ],
      },
      { k: 'votes', l: '表决的选项（一行一个）', t: 'lines' },
      { k: 'mins', l: '讨论时间（分钟）', t: 'num', min: 1, max: 20, step: 1 },
      { k: 'view', l: '教材怎么说（请对照教材原文填写，AI 不代写）', t: 'area', rows: 4 },
      { k: 'src', l: '出处', t: 'text', ph: '如：七年级上册 第二单元 第五课' },
    ],
    presets: [
      {
        name: '朋友让我传答案',
        sub: ['道法', '通用'],
        desc: '友谊和原则：帮，还是不帮？',
        title: '好朋友让我考试传答案，帮不帮？',
        p: {
          panels: [
            {
              cap: '期中考试前一天，小林找到好朋友小宇。',
              who: '小林',
              say: '明天数学考试，你把答案写在纸条上传给我吧。咱俩可是最好的朋友！',
            },
            {
              cap: '小宇很为难，一晚上都没睡好。',
              who: '小宇',
              say: '不帮他，会不会连朋友都做不成了？可是帮了他，这算是真的对他好吗？',
            },
            { cap: '第二天的考场上，小林不停地朝小宇使眼色……', who: '', say: '' },
          ],
          qs: [
            { q: '如果你是小宇，你会怎么做？为什么？' },
            { q: '「讲义气」就是无条件地帮朋友做任何事吗？' },
            {
              q: '怎样做，既守住了原则，又不伤害友谊？',
              a: '可以明确拒绝作弊，同时说出自己的担心；考完以后主动帮他补习、一起复习。',
            },
          ],
          votes: ['传给他', '不传，考完帮他补习', '告诉老师'],
          mins: 3,
          view: '友谊不能没有原则。朋友之间要讲道义、守规矩，这不等于不分是非地为朋友做任何事。朋友做错事的时候不加规劝，甚至推波助澜，反而会伤害朋友，伤害友谊。',
          src: '示例文字——请对照所用教材的原文修改',
        },
      },
      {
        name: '未成年人打赏',
        sub: ['道法'],
        desc: '用法律条文说话',
        title: '13 岁的小刚打赏了 5000 元，能要回来吗？',
        p: {
          panels: [
            {
              cap: '13 岁的小刚用妈妈的手机看直播，瞒着父母，给主播打赏了 5000 元。',
              who: '小刚',
              say: '就点了几下，没想到花了这么多……',
            },
            {
              cap: '妈妈发现以后，找到平台要求退款。',
              who: '平台客服',
              say: '钱是从您的账户里自愿付出去的，不能退。',
            },
          ],
          qs: [
            { q: '小刚的打赏行为有效吗？依据是什么？' },
            {
              q: '妈妈要想把钱要回来，需要证明什么？',
              a: '需要证明打赏是孩子操作的、事先没有经过监护人同意，事后监护人也不追认。',
            },
            { q: '这件事里，小刚、父母、平台各有什么责任？' },
          ],
          votes: ['应该全部退', '应该退一部分', '不应该退'],
          mins: 4,
          view: '八周岁以上的未成年人为限制民事行为能力人，实施民事法律行为由其法定代理人代理或者经其法定代理人同意、追认；但是，可以独立实施纯获利益的民事法律行为或者与其年龄、智力相适应的民事法律行为。',
          src: '《中华人民共和国民法典》第十九条',
        },
      },
      {
        name: '商鞅变法：新法该不该推行',
        sub: ['历史'],
        desc: '历史情境讨论：站在当时的人的角度想一想，再表决',
        title: '商鞅变法：新法该不该推行？',
        p: {
          panels: [
            {
              cap: '战国时期，各国争相变法图强。公元前 356 年，秦孝公任用商鞅主持变法。',
              who: '秦孝公',
              say: '我想让秦国强大起来，先生有什么办法？',
            },
            {
              cap: '商鞅提出：奖励耕战，生产粮食布帛多的人可以免除徭役；根据军功的大小授予爵位和田宅。',
              who: '商鞅',
              say: '只要立了军功，平民也能得到爵位。',
            },
            {
              cap: '新法废除了旧贵族的世袭特权，朝堂上争论不休。',
              who: '旧贵族',
              say: '祖宗传下来的规矩怎么能改！',
            },
          ],
          qs: [
            { q: '旧贵族为什么反对新法？种地的农民、打仗的士兵会怎么看？' },
            {
              q: '商鞅变法给秦国带来了什么变化？',
              a: '经过商鞅变法，秦国的经济得到发展，军队的战斗力不断加强，发展成为战国后期最富强的诸侯国。',
            },
          ],
          votes: ['支持变法', '反对变法', '说不好'],
          mins: 3,
          view: '',
          src: '',
        },
      },
    ],
    norm: function (p) {
      return {
        panels: CW.arr(p.panels)
          .map(function (x) {
            x = x || {};
            return {
              cap: CW.str(x.cap, 200),
              who: CW.str(x.who, 16),
              say: CW.str(x.say, 240),
              img: CW.str(x.img),
              ai: !!x.ai,
            };
          })
          .filter(function (x) {
            return x.cap || x.say || x.img;
          })
          .slice(0, 6),
        qs: CW.arr(p.qs)
          .map(function (x) {
            return typeof x === 'string'
              ? { q: x, a: '' }
              : { q: CW.str(x && x.q, 300), a: CW.str(x && x.a, 400) };
          })
          .filter(function (x) {
            return x.q;
          })
          .slice(0, 6),
        votes: CW.lines(p.votes).slice(0, 5),
        mins: CW.num(p.mins, 3, 1, 20),
        view: CW.str(p.view, 1200),
        src: CW.str(p.src, 80),
      };
    },
    mount: function (host, p, env) {
      var st = {
          tab: 'talk',
          cnt: p.votes.map(function () {
            return 0;
          }),
          left: Math.round(p.mins * 60),
          run: false,
          open: false,
        },
        n = p.panels.length;
      var w = el(
          'div',
          'cw-case',
          '<div class="cw-case-strip n' +
            Math.min(4, Math.max(1, n)) +
            '"></div><div class="cw-col cw-case-side"><div class="cw-case-tabs"></div><div class="cw-panel cw-fill cw-scroll cw-case-body"></div></div>',
          host,
        ),
        strip = w.querySelector('.cw-case-strip'),
        body = w.querySelector('.cw-case-body');
      var whos = [];
      p.panels.forEach(function (x) {
        if (x.who && whos.indexOf(x.who) < 0) whos.push(x.who);
      });
      strip.innerHTML = n
        ? p.panels
            .map(function (x, i) {
              var u = x.img ? env.asset(x.img) : '',
                col = x.who ? CW.PAL[whos.indexOf(x.who) % CW.PAL.length] : '#9a9a97';
              return (
                '<div class="cw-panel cw-case-p"><div class="cw-case-pic"' +
                (u ? '' : ' style="background:linear-gradient(170deg,' + col + '26,' + col + '0a)"') +
                '>' +
                (u
                  ? '<img src="' +
                    E(u) +
                    '" alt="" draggable="false">' +
                    (x.ai ? '<span class="cw-ai">示意图 · AI 生成</span>' : '')
                  : '<div class="cw-case-av"><i style="background:' +
                    col +
                    '">' +
                    (x.who ? E(x.who.slice(-1)) : '…') +
                    '</i><u style="background:' +
                    col +
                    '"></u></div>') +
                (x.say
                  ? '<div class="cw-case-say"><i style="background:' +
                    col +
                    '">' +
                    E(x.who || '旁白') +
                    '</i>' +
                    E(x.say) +
                    '</div>'
                  : '') +
                '</div>' +
                (x.cap
                  ? '<div class="cw-case-cap"><em>' + (i + 1) + '</em>' + CW.rich(x.cap) + '</div>'
                  : '') +
                '</div>'
              );
            })
            .join('')
        : '<div class="cw-empty">还没有情景</div>';
      var tabs = [
        ['talk', '讨论'],
        ['view', '教材怎么说'],
      ];
      if (p.votes.length) tabs.splice(1, 0, ['vote', '表决']);
      CW.seg(
        w.querySelector('.cw-case-tabs'),
        tabs,
        'talk',
        function (v) {
          st.tab = v;
          draw();
        },
        'dark',
      );
      function mmss(s) {
        return Math.floor(s / 60) + ':' + ('0' + (s % 60)).slice(-2);
      }
      function draw() {
        if (st.tab === 'talk')
          body.innerHTML =
            '<div class="cw-case-t"><span class="cw-case-clock' +
            (st.left <= 10 ? ' low' : '') +
            '">' +
            mmss(st.left) +
            '</span><button type="button" class="cw-btn sm pri" data-a="run">' +
            (st.run
              ? CW.ICO.pause + '<span>暂停</span>'
              : CW.ICO.play + '<span>' + (st.left <= 0 ? '再来' : '开始讨论') + '</span>') +
            '</button><button type="button" class="cw-btn sm" data-a="rst">' +
            CW.ICO.reset +
            '</button></div>' +
            p.qs
              .map(function (x, i) {
                return (
                  '<div class="cw-q"><i>' +
                  (i + 1) +
                  '</i><div class="cw-q-b"><div class="cw-q-q">' +
                  CW.rich(x.q) +
                  '</div>' +
                  (x.a
                    ? '<div class="cw-q-a">' +
                      CW.rich(x.a) +
                      '</div><button type="button" data-qa="1">看引导要点</button>'
                    : '') +
                  '</div></div>'
                );
              })
              .join('');
        else if (st.tab === 'vote') {
          var tot = 0,
            mx = 1;
          st.cnt.forEach(function (c) {
            tot += c;
            mx = Math.max(mx, c);
          });
          body.innerHTML =
            '<div class="cw-case-vh">举手表决：数一数，点「＋」记下来<span>共 ' +
            tot +
            ' 人</span></div>' +
            p.votes
              .map(function (v, i) {
                return (
                  '<div class="cw-case-v"><div class="cw-case-vt"><b>' +
                  E(v) +
                  '</b><span>' +
                  st.cnt[i] +
                  ' 人' +
                  (tot ? '　' + Math.round((st.cnt[i] / tot) * 100) + '%' : '') +
                  '</span></div><div class="cw-case-vb"><u><s style="width:' +
                  ((st.cnt[i] / mx) * 100).toFixed(0) +
                  '%;background:' +
                  CW.PAL[i % CW.PAL.length] +
                  '"></s></u><button type="button" data-v="' +
                  i +
                  '" data-d="-1">−</button><button type="button" data-v="' +
                  i +
                  '" data-d="1">＋</button><button type="button" data-v="' +
                  i +
                  '" data-d="5">＋5</button></div></div>'
                );
              })
              .join('') +
            '<div class="cw-row" style="margin-top:14px"><button type="button" class="cw-btn sm" data-a="clr">' +
            CW.ICO.reset +
            '<span>清零</span></button></div>';
        } else
          body.innerHTML = st.open
            ? p.view
              ? '<div class="cw-case-view">' +
                CW.rich(p.view) +
                '</div>' +
                (p.src ? '<div class="cw-case-src">—— ' + E(p.src) + '</div>' : '')
              : '<div class="cw-tip warn">这里还没有填。<br>「教材怎么说」需要老师对照教材的原文填写，课件不会让 AI 代写观点。</div>'
            : '<div class="cw-case-lock"><p>先听听同学们怎么说，<br>再来看教材上是怎么讲的。</p><button type="button" class="cw-btn pri" data-a="open">揭晓：教材怎么说</button></div>';
      }
      CW.on(env, body, 'click', function (e) {
        var v = e.target.closest('[data-v]');
        if (v) {
          var i = +v.getAttribute('data-v');
          st.cnt[i] = Math.max(0, st.cnt[i] + +v.getAttribute('data-d'));
          draw();
          return;
        }
        var qa = e.target.closest('[data-qa]');
        if (qa) {
          var on = qa.closest('.cw-q').classList.toggle('open');
          qa.textContent = on ? '收起' : '看引导要点';
          return;
        }
        var b = e.target.closest('[data-a]');
        if (!b) return;
        var a = b.getAttribute('data-a');
        if (a === 'run') {
          if (st.left <= 0) st.left = Math.round(p.mins * 60);
          st.run = !st.run;
        } else if (a === 'rst') {
          st.run = false;
          st.left = Math.round(p.mins * 60);
        } else if (a === 'clr')
          st.cnt = st.cnt.map(function () {
            return 0;
          });
        else if (a === 'open') st.open = true;
        draw();
      });
      CW.every(env, 1000, function () {
        if (!st.run) return;
        st.left--;
        if (st.left <= 3 && st.left > 0) CW.beep(660, 0.16);
        if (st.left <= 0) {
          st.left = 0;
          st.run = false;
          CW.beep(880, 0.8);
        }
        if (st.tab === 'talk') {
          var c = body.querySelector('.cw-case-clock');
          if (c && st.run) {
            c.textContent = mmss(st.left);
            c.classList.toggle('low', st.left <= 10);
          } else draw();
        }
      });
      draw();
    },
  });

  CW.css = CW.css.concat([
    /* 时间轴 */
    '.cw-tl{display:flex;flex-direction:column;gap:16px;height:100%}.cw-tl-top{padding:12px 36px;flex:none}',
    '.cw-tl-track{position:relative;height:196px;width:1456px}',
    '.cw-tl-era{position:absolute;top:0;height:28px;border-radius:8px;color:#fff;font-size:15px;font-weight:700;line-height:28px;text-align:center;white-space:nowrap;overflow:hidden;opacity:.92}',
    '.cw-tl-line{position:absolute;left:0;right:0;top:112px;height:4px;border-radius:4px;background:#d6d6d3}',
    '.cw-stage .cw-tl-dot{position:absolute;top:36px;width:0;height:156px;overflow:visible}',
    '.cw-tl-dot i{position:absolute;left:-10px;top:68px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 0 0 4px #9a9a97 inset;transition:transform .15s}',
    '.cw-tl-dot b{position:absolute;left:-60px;width:120px;top:36px;text-align:center;font-size:19px;font-weight:800;font-variant-numeric:tabular-nums;white-space:nowrap}.cw-tl-dot span{position:absolute;left:-70px;width:140px;top:8px;text-align:center;font-size:14.5px;color:#7a7a77;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.cw-tl-dot.dn b{top:96px}.cw-tl-dot.dn span{top:124px}',
    '.cw-tl-dot.on i{box-shadow:0 0 0 6px #2f7ff0 inset;transform:scale(1.5)}.cw-tl-dot.on b{color:#2f7ff0}.cw-tl-dot.on span{color:#171717;font-weight:700;overflow:visible}.cw-tl-dot.hid i{box-shadow:0 0 0 4px #d6d6d3 inset}.cw-tl-dot.hid b{color:#c9c9c6}',
    '.cw-tl-main{flex:1;min-height:0;display:flex;flex-direction:column;gap:14px}.cw-tl-card{flex:1;min-height:0;padding:30px 44px;display:grid;grid-template-columns:1fr;gap:34px;animation:cwPop .3s}.cw-tl-card.pic{grid-template-columns:1fr 480px}',
    '.cw-tl-y{font-size:86px;font-weight:800;line-height:1.05;color:#2f7ff0;letter-spacing:-1px;display:flex;align-items:baseline;gap:8px}.cw-tl-y small{font-size:32px;font-weight:700}.cw-tl-y em{font-style:normal;font-size:19px;font-weight:700;color:#5c5c5a;background:#f0f0ee;border-radius:999px;padding:5px 16px;margin-left:14px;letter-spacing:0;align-self:center}',
    '.cw-tl-card h2{margin:10px 0 12px;font-size:46px;line-height:1.25}.cw-tl-d{line-height:1.7;color:#333}',
    '.cw-tl-img{position:relative;border-radius:16px;overflow:hidden;background:#f1f1ef;min-height:0}.cw-tl-img img{width:100%;height:100%;object-fit:cover;display:block}',
    '.cw-tl-ctl{flex:none}.cw-tl-pg{font-size:18px;color:#7a7a77;margin-left:8px;font-variant-numeric:tabular-nums}',
    '.cw-tl-sort{flex:1;min-height:0;padding:22px 26px;overflow:auto}.cw-tl-sh{display:flex;align-items:baseline;justify-content:space-between;margin-bottom:16px}.cw-tl-sh b{font-size:26px}.cw-tl-sh span{font-size:18px;color:#7a7a77}',
    '.cw-tl-cards{display:flex;flex-wrap:wrap;gap:12px}.cw-stage .cw-tl-c{background:#f4f4f2;border-radius:14px;padding:13px 22px;font-size:24px;font-weight:700;box-shadow:0 0 0 1.5px #e2e2df inset;transition:transform .12s}.cw-stage .cw-tl-c:hover{transform:translateY(-2px);box-shadow:0 0 0 2px #2f7ff0 inset}',
    '.cw-stage .cw-tl-c.done{background:#e6f5ec;box-shadow:0 0 0 1.5px #9dd3b3 inset;color:#14633a;cursor:default}.cw-tl-c i{font-style:normal;font-size:17px;margin-right:10px;opacity:.75;font-variant-numeric:tabular-nums}.cw-stage .cw-tl-c.bad{background:#fdecea;box-shadow:0 0 0 2px #e5483b inset;animation:cwShake .4s}',
    /* 情景讨论 */
    '.cw-case{display:grid;grid-template-columns:1fr 500px;gap:18px;height:100%}',
    '.cw-case-strip{display:grid;gap:14px;min-height:0}.cw-case-strip.n1{grid-template-columns:1fr}.cw-case-strip.n2{grid-template-columns:1fr 1fr}.cw-case-strip.n3{grid-template-columns:1fr 1fr 1fr}.cw-case-strip.n4{grid-template-columns:1fr 1fr;grid-template-rows:1fr 1fr}',
    '.cw-case-p{padding:12px;display:flex;flex-direction:column;min-height:0;border:3px solid #171717;box-shadow:6px 6px 0 rgba(23,23,23,.12)}',
    '.cw-case-pic{position:relative;flex:1;min-height:0;border-radius:12px;overflow:hidden;display:flex;align-items:flex-end}.cw-case-pic img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}.cw-case-av{position:absolute;left:0;right:0;top:12%;display:flex;flex-direction:column;align-items:center}.cw-case-av i{width:150px;height:150px;border-radius:50%;display:grid;place-items:center;color:#fff;font-style:normal;font-size:70px;font-weight:800;border:5px solid #171717;z-index:1}.cw-case-av u{width:230px;height:150px;border-radius:110px 110px 26px 26px;margin-top:-18px;border:5px solid #171717;opacity:.55}',
    '.cw-case-say{position:relative;margin:14px;background:#fff;border:2.5px solid #171717;border-radius:20px;padding:20px 18px 14px;font-size:23px;line-height:1.55;font-weight:600;box-shadow:4px 4px 0 rgba(23,23,23,.1)}.cw-case-say i{position:absolute;left:14px;top:-15px;font-style:normal;color:#fff;font-size:15px;font-weight:700;border-radius:999px;padding:2px 13px;white-space:nowrap}',
    '.cw-case-strip.n3 .cw-case-say,.cw-case-strip.n4 .cw-case-say{font-size:20px;margin:10px;padding:18px 14px 12px}',
    '.cw-case-cap{font-size:20px;line-height:1.5;padding:10px 4px 2px;display:flex;gap:10px;align-items:flex-start}.cw-case-cap em{flex:none;font-style:normal;width:28px;height:28px;border-radius:8px;background:#171717;color:#fff;font-weight:700;font-size:16px;display:grid;place-items:center;margin-top:2px}',
    '.cw-case-tabs{display:flex}.cw-case-body{display:flex;flex-direction:column;gap:10px}',
    '.cw-case-t{display:flex;align-items:center;gap:10px;margin-bottom:6px}.cw-case-clock{font-size:50px;font-weight:800;font-variant-numeric:tabular-nums;line-height:1;margin-right:auto}.cw-case-clock.low{color:#e5483b}',
    '.cw-case-vh{font-size:18px;color:#5c5c5a;display:flex;justify-content:space-between}.cw-case-vh span{font-weight:700;color:#171717}',
    '.cw-case-v{background:#f6f6f5;border-radius:14px;padding:10px 14px}.cw-case-vt{display:flex;justify-content:space-between;align-items:baseline;gap:10px}.cw-case-vt b{font-size:21px}.cw-case-vt span{font-size:18px;color:#5c5c5a;white-space:nowrap;font-variant-numeric:tabular-nums}',
    '.cw-case-vb{display:flex;align-items:center;gap:8px;margin-top:6px}.cw-case-vb u{flex:1;height:18px;border-radius:9px;background:#e4e4e1;overflow:hidden}.cw-case-vb s{display:block;height:100%;border-radius:9px;transition:width .25s}',
    '.cw-stage .cw-case-vb button{width:46px;height:40px;border-radius:12px;background:#fff;box-shadow:0 0 0 1.5px #dcdcd9 inset;font-size:20px;font-weight:700}.cw-stage .cw-case-vb button:last-child{width:54px;font-size:17px}',
    '.cw-case-lock{margin:auto;text-align:center}.cw-case-lock p{font-size:22px;line-height:1.7;color:#5c5c5a;margin:0 0 22px}',
    '.cw-case-view{font-size:25px;line-height:1.8;font-weight:600;border-left:6px solid #e5483b;padding:6px 0 6px 20px;animation:cwPop .35s}.cw-case-src{text-align:right;font-size:18px;color:#7a7a77;margin-top:8px}',
  ]);
});
