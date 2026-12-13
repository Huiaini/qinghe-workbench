import { CW_PARTS } from './runtime.js';
/* =========================================================
   互动课件 · 通用页面：封面、图文、随堂练习、分步讲解、讨论计时、视频、AI 写的互动页
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el;
  /* 图片框：有素材就放图；AI 生成的图右下角标「示意图」 */
  CW.imgBox = function (host, env, id, o) {
    o = o || {};
    var url = id ? env.asset(id) : '';
    var b = el(
      'div',
      'cw-img' + (o.cls ? ' ' + o.cls : ''),
      url
        ? '<img src="' +
            E(url) +
            '" alt="" draggable="false">' +
            (o.ai ? '<span class="cw-ai">示意图 · AI 生成</span>' : '')
        : '<div class="cw-img-0">' + (o.empty || '这里可以放一张图') + '</div>',
      host,
    );
    if (o.fit) {
      var im = b.querySelector('img');
      if (im) im.style.objectFit = o.fit;
    }
    return b;
  };
  /* 正文：「- 」开头的行排成要点 */
  CW.bodyHTML = function (s) {
    var out = [],
      list = [];
    function flush() {
      if (list.length) {
        out.push(
          '<ul>' +
            list
              .map(function (x) {
                return '<li>' + CW.rich(x) + '</li>';
              })
              .join('') +
            '</ul>',
        );
        list = [];
      }
    }
    CW.str(s)
      .split('\n')
      .forEach(function (ln) {
        var m = ln.match(/^\s*(?:[-•·*]|\d+[.、)])\s+(.*)$/);
        if (m) list.push(m[1]);
        else {
          flush();
          if (ln.trim()) out.push('<p>' + CW.rich(ln.trim()) + '</p>');
        }
      });
    flush();
    return out.join('');
  };

  /* ---------- 封面 ---------- */
  CW.def('cover', {
    name: '封面',
    sub: ['通用'],
    ico: '封',
    bare: true,
    desc: '课题、学习目标',
    ai: '{"sub":"副标题，如：人教版 八年级上册 · 第十四章","goals":["学习目标 1","学习目标 2","学习目标 3"],"by":"选填，授课人"}（标题写在这一页的 title 里；goals 2–4 条，每条不超过 30 字）',
    fields: [
      { k: 'sub', l: '副标题', t: 'text', ph: '如：人教版 八年级上册 · 第十四章' },
      { k: 'goals', l: '学习目标（一行一条）', t: 'lines' },
      { k: 'by', l: '授课人', t: 'text' },
      {
        k: 'tone',
        l: '颜色',
        t: 'sel',
        opts: [
          ['blue', '蓝'],
          ['red', '红'],
          ['green', '绿'],
          ['amber', '橙'],
          ['violet', '紫'],
          ['teal', '青'],
        ],
      },
    ],
    presets: [
      {
        name: '课题封面',
        desc: '课题 + 学习目标',
        title: '课题写在这里',
        p: { sub: '教材版本 · 年级 · 章节', goals: ['知道……', '会用……解决……', '体会……'] },
      },
    ],
    norm: function (p) {
      return {
        sub: CW.str(p.sub, 80),
        goals: CW.lines(p.goals).slice(0, 5),
        by: CW.str(p.by, 40),
        tone: CW.COL[p.tone] ? p.tone : 'blue',
      };
    },
    mount: function (host, p, env) {
      var c = CW.COL[p.tone];
      host.innerHTML =
        '<div class="cw-cover"><div class="cw-cv-blob" style="background:' +
        c +
        '"></div><div class="cw-cv-blob b2" style="background:' +
        c +
        '"></div><div class="cw-cv-ring" style="border-color:' +
        c +
        '"></div>' +
        '<div class="cw-cv-main">' +
        (p.sub ? '<div class="cw-cv-sub"><i style="background:' + c + '"></i>' + E(p.sub) + '</div>' : '') +
        '<h1></h1>' +
        (p.by ? '<div class="cw-cv-by">' + E(p.by) + '</div>' : '') +
        '</div>' +
        (p.goals.length
          ? '<div class="cw-cv-goals"><div class="cw-cv-gt" style="color:' +
            c +
            '">学习目标</div>' +
            p.goals
              .map(function (g, i) {
                return (
                  '<div class="cw-cv-g"><b style="background:' +
                  c +
                  '">' +
                  (i + 1) +
                  '</b><span>' +
                  CW.rich(g) +
                  '</span></div>'
                );
              })
              .join('') +
            '</div>'
          : '') +
        '</div>';
      var h1 = host.querySelector('h1'),
        t = env.title || '';
      h1.textContent = t;
      h1.style.fontSize = (t.length > 22 ? 56 : t.length > 14 ? 68 : 84) + 'px';
    },
  });

  /* ---------- 图文 ---------- */
  CW.def('text', {
    name: '图文',
    sub: ['通用'],
    ico: '文',
    desc: '一段讲解配一张图',
    ai: '{"body":"正文。要点用「- 」开头一行一条，可以用 $…$ 写公式，**加粗**","cap":"图片说明（选填）","imgPrompt":"这一页配图的画面描述（选填，不需要图就不写）"}',
    fields: [
      { k: 'body', l: '正文', t: 'area', ph: '「- 」开头的行排成要点；可以用 $…$ 写公式', rows: 8 },
      { k: 'img', l: '配图', t: 'img' },
      { k: 'cap', l: '图片说明', t: 'text' },
      {
        k: 'side',
        l: '图片位置',
        t: 'sel',
        opts: [
          ['right', '右边'],
          ['left', '左边'],
          ['big', '大图在上'],
        ],
      },
      { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 2 },
    ],
    presets: [
      {
        name: '图文讲解',
        desc: '左边要点，右边配图',
        title: '这一页的小标题',
        p: { body: '用一两句话把这一页要讲的事说清楚。\n- 第一个要点\n- 第二个要点\n- 第三个要点' },
      },
    ],
    norm: function (p) {
      return {
        body: CW.str(p.body, 3000),
        img: CW.str(p.img),
        cap: CW.str(p.cap, 120),
        side: /^(left|big)$/.test(p.side) ? p.side : 'right',
        ai: !!p.ai,
        imgPrompt: CW.str(p.imgPrompt, 600),
      };
    },
    mount: function (host, p, env) {
      var has = !!(p.img && env.asset(p.img)) || (env.edit && !!p.imgPrompt);
      var w = el('div', 'cw-text ' + (has ? 's-' + p.side : 's-none'), '', host);
      var t = el(
        'div',
        'cw-panel cw-text-b cw-scroll',
        '<div class="cw-prose">' + CW.bodyHTML(p.body) + '</div>',
        w,
      );
      if (has) {
        var f = el('div', 'cw-panel cw-text-i', '', w);
        CW.imgBox(f, env, p.img, { ai: p.ai, empty: '还没有配图：在右边点「AI 生成」或「上传」' });
        if (p.cap) el('div', 'cw-cap', CW.rich(p.cap), f);
      }
      var len = p.body.length;
      t.style.fontSize =
        (has ? (len > 420 ? 21 : len > 220 ? 24 : 27) : len > 600 ? 22 : len > 300 ? 26 : 30) + 'px';
    },
  });

  /* ---------- 随堂练习 ---------- */
  var ABC = 'ABCDEFGH';
  function normQ(q) {
    q = q || {};
    var opts = CW.arr(q.opts || q.options)
        .map(function (o) {
          return CW.str(o).replace(/^\s*[A-Ha-h][.、．:：)）]\s*/, '');
        })
        .filter(Boolean)
        .slice(0, 8),
      ans = q.ans !== undefined ? q.ans : q.answer,
      a = [];
    if (!opts.length) opts = ['正确', '错误'];
    if (typeof ans === 'number') a = [ans];
    else if (Array.isArray(ans))
      a = ans.map(function (x) {
        return typeof x === 'number' ? x : ABC.indexOf(CW.str(x).trim().toUpperCase().charAt(0));
      });
    else {
      var s = CW.str(ans).trim();
      if (/^(对|正确|√|true|T|是)$/i.test(s)) a = [0];
      else if (/^(错|错误|×|false|F|否)$/i.test(s)) a = [1];
      else
        a = s
          .toUpperCase()
          .replace(/[^A-H]/g, '')
          .split('')
          .map(function (c) {
            return ABC.indexOf(c);
          });
    }
    a = a
      .filter(function (x, i, l) {
        return x >= 0 && x < opts.length && l.indexOf(x) === i;
      })
      .sort();
    return {
      stem: CW.str(q.stem || q.q || q.question, 1200),
      opts: opts,
      a: a,
      ana: CW.str(q.ana || q.analysis || q.explain, 1200),
    };
  }
  CW.def('quiz', {
    name: '随堂练习',
    sub: ['通用'],
    ico: '练',
    desc: '选择、判断，当堂看答案和解析',
    ai: '{"qs":[{"stem":"题干，可以用 $…$ 写公式","opts":["选项 1","选项 2","选项 3","选项 4"],"ans":"B","ana":"解析"}]}（3–5 题；判断题不写 opts，ans 写「对」或「错」；多选题 ans 写成 "AC"；答案必须验算过）',
    fields: [
      {
        k: 'qs',
        l: '题目',
        t: 'list',
        row: 'stem',
        add: '加一题',
        of: [
          { k: 'stem', l: '题干', t: 'area', rows: 3 },
          { k: 'opts', l: '选项（一行一个；判断题留空）', t: 'lines' },
          { k: 'ans', l: '答案', t: 'text', ph: '如 B；多选 AC；判断题写 对 / 错' },
          { k: 'ana', l: '解析', t: 'area', rows: 2 },
        ],
      },
    ],
    tools: [{ id: 'bank', label: '从题库选题' }],
    presets: [
      {
        name: '随堂练习',
        sub: ['数学'],
        desc: '整式的运算：选择题、判断题，当堂出结果',
        title: '随堂练习',
        p: {
          qs: [
            {
              stem: '下列各式中，计算正确的是（　　）',
              opts: ['$a^2 \\cdot a^3 = a^6$', '$(a^2)^3 = a^6$', '$a^6 \\div a^2 = a^3$', '$(ab)^2 = ab^2$'],
              ans: 'B',
              ana: '同底数幂相乘，底数不变指数相加；幂的乘方，底数不变指数相乘。',
            },
            {
              stem: '平方差公式 $(a+b)(a-b)=a^2-b^2$ 中的 a、b 只能表示数，不能表示式子。',
              ans: '错',
              ana: 'a、b 可以是数，也可以是单项式、多项式。',
            },
          ],
        },
      },
      {
        name: '随堂练习',
        sub: ['通用'],
        desc: '单选、多选、判断，当堂出结果（安全常识的例子）',
        title: '随堂练习 · 安全常识',
        p: {
          qs: [
            {
              stem: '发现有同学在河边不慎落水，下面做法最恰当的是（　　）',
              opts: [
                '马上跳下水去救',
                '几个同学手拉手下水去拉',
                '大声呼救，找大人帮忙，并拨打 110 或 120',
                '怕被批评，悄悄离开',
              ],
              ans: 'C',
              ana: '未成年人不要下水施救，也不要手拉手去救。应该立刻大声呼救、找成年人帮忙，就近把竹竿、救生圈递给落水的人，同时拨打 110、120。',
            },
            {
              stem: '火灾逃生时，正确的做法有（　　）',
              opts: [
                '用湿毛巾捂住口鼻，弯腰低姿前进',
                '乘坐电梯尽快下楼',
                '身上着了火，就地打滚把火压灭',
                '回头去拿贵重的东西',
              ],
              ans: 'AC',
              ana: '浓烟往上聚集，要低姿、捂住口鼻；火灾时电梯可能断电，不能乘坐；逃生第一，不要贪恋财物。',
            },
            {
              stem: '过马路时只要没有车，红灯也可以通过。',
              ans: '错',
              ana: '红灯停、绿灯行；过马路要走人行横道、过街天桥或者地下通道，遵守交通信号。',
            },
          ],
        },
      },
      {
        name: 'Grammar Quiz',
        sub: ['英语'],
        desc: '一般现在时：4 道选择题，当堂出结果',
        title: 'Quiz · 一般现在时',
        p: {
          qs: [
            {
              stem: 'My sister ______ to school by bike every day.',
              opts: ['go', 'goes', 'going', 'went'],
              ans: 'B',
              ana: '主语 my sister 是第三人称单数，every day 说的是经常做的事，用一般现在时，动词加 -es：goes。',
            },
            {
              stem: '— ______ your father like sports?　— Yes, he does.',
              opts: ['Do', 'Is', 'Does', 'Are'],
              ans: 'C',
              ana: '主语 your father 是第三人称单数，实义动词 like 的一般疑问句用助动词 Does，答语也用 does。',
            },
            {
              stem: 'Tom ______ breakfast at home. He eats at school.',
              opts: ["don't have", "doesn't have", "doesn't has", "isn't have"],
              ans: 'B',
              ana: "第三人称单数的否定句用 doesn't，后面的动词用原形 have。",
            },
            {
              stem: 'We ______ in Class 2, Grade 7.',
              opts: ['am', 'is', 'are', 'be'],
              ans: 'C',
              ana: '主语 we 是复数，be 动词用 are。',
            },
          ],
        },
      },
      {
        name: '随堂练习',
        sub: ['物理'],
        desc: '力和运动：选择题、判断题，当堂出结果',
        title: '随堂练习 · 力和运动',
        p: {
          qs: [
            {
              stem: '下列关于惯性的说法，正确的是（　　）',
              opts: [
                '物体只有运动时才有惯性',
                '物体的速度越大，惯性越大',
                '一切物体在任何情况下都有惯性',
                '物体受到力的作用时就没有惯性',
              ],
              ans: 'C',
              ana: '惯性是物体本身的属性，一切物体在任何情况下都有惯性；惯性的大小只和质量有关，和速度、受不受力都没有关系。',
            },
            {
              stem: '一本书静止在水平桌面上，下面属于一对平衡力的是（　　）',
              opts: [
                '书受到的重力和书对桌面的压力',
                '书受到的重力和桌面对书的支持力',
                '书对桌面的压力和桌面对书的支持力',
                '桌子受到的重力和地面对桌子的支持力',
              ],
              ans: 'B',
              ana: '平衡力作用在同一个物体上，大小相等、方向相反、在同一条直线上。重力和支持力都作用在书上，是一对平衡力；压力和支持力分别作用在桌面和书上，是一对相互作用力；地面对桌子的支持力等于桌子和书的总重，比桌子的重力大。',
            },
            {
              stem: '物体不受力时，一定保持静止状态。',
              ans: '错',
              ana: '牛顿第一定律：一切物体在没有受到力的作用时，总保持静止状态或匀速直线运动状态。原来在运动的物体，会一直做匀速直线运动。',
            },
          ],
        },
      },
      {
        name: '随堂练习',
        sub: ['生物'],
        desc: '细胞的结构：单选、多选、判断',
        title: '随堂练习 · 细胞的结构',
        p: {
          qs: [
            {
              stem: '植物细胞有、动物细胞没有的结构是（　　）',
              opts: ['细胞膜', '细胞核', '细胞壁', '线粒体'],
              ans: 'C',
              ana: '植物细胞有细胞壁和液泡，绿色部分的细胞还有叶绿体；动物细胞没有这些结构。',
            },
            {
              stem: '控制物质进出细胞的结构是（　　）',
              opts: ['细胞壁', '细胞膜', '细胞质', '细胞核'],
              ans: 'B',
              ana: '细胞膜能控制物质的进出；细胞壁起保护和支持作用；细胞核里有遗传物质，是细胞的控制中心。',
            },
            {
              stem: '细胞里的能量转换器有（　　）',
              opts: ['叶绿体', '线粒体', '液泡', '细胞核'],
              ans: 'AB',
              ana: '叶绿体把光能转变成化学能，储存在有机物里；线粒体把有机物里的化学能释放出来，供细胞利用。',
            },
            {
              stem: '所有的植物细胞都有叶绿体。',
              ans: '错',
              ana: '只有植物体绿色部分的细胞才有叶绿体，比如根尖的细胞、洋葱鳞片叶内表皮的细胞就没有。',
            },
          ],
        },
      },
      {
        name: '随堂练习',
        sub: ['历史'],
        desc: '中国近代史：选择题、判断题',
        title: '随堂练习 · 中国近代史',
        p: {
          qs: [
            {
              stem: '中国近代史的开端是（　　）',
              opts: ['鸦片战争', '第二次鸦片战争', '甲午中日战争', '辛亥革命'],
              ans: 'A',
              ana: '1840 年鸦片战争爆发，中国开始从封建社会逐步沦为半殖民地半封建社会，这是中国近代史的开端。',
            },
            {
              stem: '中国近代史上第一个不平等条约是（　　）',
              opts: ['《北京条约》', '《南京条约》', '《马关条约》', '《辛丑条约》'],
              ans: 'B',
              ana: '1842 年签订的中英《南京条约》，是中国近代史上第一个不平等条约。',
            },
            {
              stem: '新文化运动中，创办《青年杂志》（后来改名《新青年》）的是（　　）',
              opts: ['李大钊', '胡适', '鲁迅', '陈独秀'],
              ans: 'D',
              ana: '1915 年，陈独秀在上海创办《青年杂志》，后来改名《新青年》，新文化运动由此兴起。',
            },
            {
              stem: '辛亥革命结束了中国两千多年的君主专制制度。',
              ans: '对',
              ana: '辛亥革命推翻了清朝的统治，结束了中国两千多年的君主专制制度，使民主共和的观念深入人心。',
            },
          ],
        },
      },
      {
        name: '随堂练习',
        sub: ['道法'],
        desc: '法律伴我们成长：多选、单选、判断',
        title: '随堂练习 · 法律伴我们成长',
        p: {
          qs: [
            {
              stem: '我国专门保护未成年人的法律有（　　）',
              opts: [
                '《中华人民共和国未成年人保护法》',
                '《中华人民共和国预防未成年人犯罪法》',
                '《中华人民共和国消费者权益保护法》',
                '《中华人民共和国道路交通安全法》',
              ],
              ans: 'AB',
              ana: '《未成年人保护法》和《预防未成年人犯罪法》是专门保护未成年人的两部法律。',
            },
            {
              stem: '《未成年人保护法》规定的保护，有家庭保护、学校保护、社会保护、网络保护、政府保护和（　　）',
              opts: ['自我保护', '司法保护', '同伴保护', '媒体保护'],
              ans: 'B',
              ana: '现行《未成年人保护法》规定了家庭保护、学校保护、社会保护、网络保护、政府保护、司法保护六个方面。',
            },
            {
              stem: '法律只约束成年人，未成年人违法不用承担责任。',
              ans: '错',
              ana: '法律对全体社会成员具有普遍约束力。未成年人违法，同样要依法承担相应的责任。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var qs = CW.arr(p.qs || p.questions)
        .map(normQ)
        .filter(function (q) {
          return q.stem;
        })
        .slice(0, 30);
      return { qs: qs };
    },
    /* 编辑器里存的是 ans（字母），norm 以后是 a（下标） */
    mount: function (host, p, env) {
      if (!p.qs.length) {
        host.innerHTML = '<div class="cw-empty">还没有题目</div>';
        return;
      }
      var st = { i: 0, pick: {}, done: {} };
      var w = el(
        'div',
        'cw-quiz',
        '<div class="cw-panel cw-quiz-q cw-scroll"></div><div class="cw-quiz-side"><div class="cw-quiz-opts"></div><div class="cw-quiz-ana"></div><div class="cw-quiz-foot"></div></div>',
        host,
      );
      var qEl = w.querySelector('.cw-quiz-q'),
        oEl = w.querySelector('.cw-quiz-opts'),
        aEl = w.querySelector('.cw-quiz-ana'),
        fEl = w.querySelector('.cw-quiz-foot');
      function draw() {
        var q = p.qs[st.i],
          multi = q.a.length > 1,
          done = st.done[st.i],
          pk = st.pick[st.i] || [];
        qEl.innerHTML =
          '<div class="cw-quiz-no"><b>' +
          (st.i + 1) +
          '</b> / ' +
          p.qs.length +
          '<span class="cw-tag gray">' +
          (q.opts.length === 2 && q.opts[0] === '正确' ? '判断' : multi ? '多选' : '单选') +
          '</span></div><div class="cw-quiz-stem">' +
          CW.rich(q.stem) +
          '</div>';
        qEl.querySelector('.cw-quiz-stem').style.fontSize =
          (q.stem.length > 160 ? 24 : q.stem.length > 80 ? 28 : 32) + 'px';
        oEl.innerHTML = q.opts
          .map(function (o, k) {
            var cls = pk.indexOf(k) >= 0 ? ' on' : '';
            if (done) cls = q.a.indexOf(k) >= 0 ? ' ok' : pk.indexOf(k) >= 0 ? ' bad' : ' dim';
            return (
              '<button type="button" class="cw-opt' +
              cls +
              '" data-k="' +
              k +
              '"><i>' +
              ABC.charAt(k) +
              '</i><span>' +
              CW.rich(o) +
              '</span></button>'
            );
          })
          .join('');
        var right =
          done &&
          q.a.length === pk.length &&
          q.a.every(function (x) {
            return pk.indexOf(x) >= 0;
          });
        aEl.innerHTML = done
          ? '<div class="cw-tip ' +
            (pk.length ? (right ? 'ok' : 'bad') : '') +
            '"><b>' +
            (pk.length ? (right ? '答对了 · ' : '再想想 · ') : '') +
            '答案 ' +
            q.a
              .map(function (x) {
                return ABC.charAt(x);
              })
              .join('') +
            '</b>' +
            (q.ana ? '<br>' + CW.rich(q.ana) : '') +
            '</div>'
          : '';
        var n = Object.keys(st.done).length;
        fEl.innerHTML =
          '<div class="cw-row">' +
          (done
            ? ''
            : (multi
                ? '<button type="button" class="cw-btn pri" data-a="sub"' +
                  (pk.length ? '' : ' disabled') +
                  '>提交</button>'
                : '') + '<button type="button" class="cw-btn" data-a="show">看答案</button>') +
          '<span style="flex:1"></span><button type="button" class="cw-btn sm" data-a="prev"' +
          (st.i ? '' : ' disabled') +
          '>上一题</button><button type="button" class="cw-btn sm' +
          (done ? ' dark' : '') +
          '" data-a="next"' +
          (st.i < p.qs.length - 1 ? '' : ' disabled') +
          '>下一题</button></div>' +
          '<div class="cw-quiz-dots">' +
          p.qs
            .map(function (x, k) {
              return (
                '<i class="' + (k === st.i ? 'on' : st.done[k] ? 'done' : '') + '" data-j="' + k + '"></i>'
              );
            })
            .join('') +
          '<span>已做 ' +
          n +
          ' / ' +
          p.qs.length +
          '</span></div>';
      }
      CW.on(env, w, 'click', function (e) {
        var o = e.target.closest('.cw-opt'),
          q = p.qs[st.i];
        if (o && !st.done[st.i]) {
          var k = +o.getAttribute('data-k'),
            pk = st.pick[st.i] || (st.pick[st.i] = []);
          if (q.a.length > 1) {
            var at = pk.indexOf(k);
            if (at >= 0) pk.splice(at, 1);
            else pk.push(k);
          } else {
            st.pick[st.i] = [k];
            st.done[st.i] = 1;
          }
          draw();
          return;
        }
        var d = e.target.closest('[data-j]');
        if (d) {
          st.i = +d.getAttribute('data-j');
          draw();
          return;
        }
        var b = e.target.closest('[data-a]');
        if (!b) return;
        var a = b.getAttribute('data-a');
        if (a === 'sub' || a === 'show') {
          if (a === 'show') st.pick[st.i] = st.pick[st.i] || [];
          st.done[st.i] = 1;
        } else if (a === 'prev') st.i = Math.max(0, st.i - 1);
        else if (a === 'next') st.i = Math.min(p.qs.length - 1, st.i + 1);
        draw();
      });
      draw();
    },
  });

  /* ---------- 分步讲解 ---------- */
  CW.def('steps', {
    name: '分步讲解',
    sub: ['通用', '数学', '物理', '化学'],
    ico: '步',
    desc: '题目在左，解题过程一步一步出来',
    ai: '{"problem":"题目或要讲的问题，可以用 $…$ 写公式","steps":[{"t":"这一步的式子或做法","note":"为什么这样做（选填）"}],"end":"结论或方法小结（选填）"}（3–7 步，一步只做一件事）',
    fields: [
      { k: 'problem', l: '题目', t: 'area', rows: 4 },
      {
        k: 'steps',
        l: '步骤',
        t: 'list',
        row: 't',
        add: '加一步',
        of: [
          { k: 't', l: '这一步', t: 'area', rows: 2 },
          { k: 'note', l: '说明', t: 'text' },
        ],
      },
      { k: 'end', l: '小结', t: 'area', rows: 2 },
    ],
    presets: [
      {
        name: '分步解题',
        sub: ['数学', '通用'],
        desc: '解题过程一步一步出来，公式照常显示',
        title: '例题',
        p: {
          problem: '运用完全平方公式计算：$(2x - 3y)^2$',
          steps: [
            { t: '对照公式 $(a-b)^2 = a^2 - 2ab + b^2$', note: '这里 $a = 2x$，$b = 3y$' },
            {
              t: '$(2x-3y)^2 = (2x)^2 - 2 \\cdot 2x \\cdot 3y + (3y)^2$',
              note: '首平方，尾平方，积的 2 倍放中央',
            },
            { t: '$= 4x^2 - 12xy + 9y^2$', note: '注意系数也要平方' },
          ],
          end: '用公式前先看清谁是 a、谁是 b；中间项的符号和括号里的符号一致。',
        },
      },
      {
        name: '分步解题',
        sub: ['物理'],
        desc: '计算题：已知、公式、代入、结果，一步一步出来',
        title: '例题 · 压强的计算',
        p: {
          problem:
            '一位质量为 60 kg 的同学双脚站在水平地面上，两只脚和地面的总接触面积是 0.04 m²。他对地面的压强是多大？（g 取 10 N/kg）',
          steps: [
            {
              t: '已知：$m = 60\\ \\text{kg}$，$S = 0.04\\ \\text{m}^2$，$g = 10\\ \\text{N/kg}$',
              note: '先把已知量和单位写清楚',
            },
            {
              t: '$F = G = mg = 60\\ \\text{kg} \\times 10\\ \\text{N/kg} = 600\\ \\text{N}$',
              note: '站在水平地面上，压力的大小等于重力',
            },
            {
              t: '$p = \\dfrac{F}{S} = \\dfrac{600\\ \\text{N}}{0.04\\ \\text{m}^2}$',
              note: '代入公式的时候带上单位',
            },
            { t: '$= 1.5 \\times 10^4\\ \\text{Pa}$', note: '600 ÷ 0.04 = 15000' },
          ],
          end: '答：他对地面的压强是 $1.5 \\times 10^4\\ \\text{Pa}$。压力不一定等于重力：只有物体放在水平面上、竖直方向不受别的力时，两者才相等。',
        },
      },
      {
        name: '分步解题',
        sub: ['化学'],
        desc: '根据化学方程式的计算：设、写、找、列、答',
        title: '例题 · 根据化学方程式的计算',
        p: {
          problem: '加热分解 6.3 g 高锰酸钾，可以得到氧气的质量是多少？（计算结果保留一位小数）',
          steps: [
            { t: '设：可以得到氧气的质量为 x', note: '设未知量，不带单位' },
            { t: '写：2KMnO₄ =△= K₂MnO₄ + MnO₂ + O₂↑', note: '化学方程式必须配平，写清条件' },
            {
              t: '找：2KMnO₄ ～ O₂，2 × 158 = 316 ～ 32；6.3 g ～ x',
              note: '相对分子质量乘上化学计量数，写在对应物质的下面；已知量要带单位',
            },
            {
              t: '列：$\\dfrac{316}{32} = \\dfrac{6.3\\ \\text{g}}{x}$，解得 $x \\approx 0.6\\ \\text{g}$',
              note: '列出比例式，求解',
            },
          ],
          end: '答：加热分解 6.3 g 高锰酸钾，可以得到约 0.6 g 氧气。解题的格式：设、写、找、列、答，一步都不能少。',
        },
      },
    ],
    norm: function (p) {
      return {
        problem: CW.str(p.problem, 1500),
        steps: CW.arr(p.steps)
          .map(function (s) {
            return typeof s === 'string'
              ? { t: s, note: '' }
              : { t: CW.str(s && (s.t || s.text), 800), note: CW.str(s && s.note, 400) };
          })
          .filter(function (s) {
            return s.t;
          })
          .slice(0, 14),
        end: CW.str(p.end, 600),
      };
    },
    mount: function (host, p, env) {
      var n = 0,
        total = p.steps.length + (p.end ? 1 : 0);
      var w = el(
        'div',
        'cw-steps',
        '<div class="cw-panel cw-steps-p cw-scroll"><div class="cw-ptitle">题目</div><div class="cw-steps-prob">' +
          CW.rich(p.problem) +
          '</div></div><div class="cw-panel cw-steps-s"><div class="cw-ptitle">过程<small></small></div><div class="cw-steps-list cw-scroll"></div><div class="cw-row cw-steps-ctl"></div></div>',
        host,
      );
      var list = w.querySelector('.cw-steps-list'),
        ctl = w.querySelector('.cw-steps-ctl'),
        cnt = w.querySelector('.cw-steps-s small');
      w.querySelector('.cw-steps-prob').style.fontSize =
        (p.problem.length > 200 ? 23 : p.problem.length > 90 ? 27 : 31) + 'px';
      var nextB = CW.btn(
        ctl,
        CW.ICO.step + '<span>下一步</span>',
        function () {
          if (n < total) {
            n++;
            draw(true);
          }
        },
        'pri',
      );
      CW.btn(ctl, '全部显示', function () {
        n = total;
        draw();
      });
      CW.btn(ctl, CW.ICO.reset + '<span>重来</span>', function () {
        n = 0;
        draw();
      });
      function draw(anim) {
        list.innerHTML =
          p.steps
            .slice(0, n)
            .map(function (s, i) {
              return (
                '<div class="cw-step' +
                (i === n - 1 && anim ? ' new' : '') +
                (i === n - 1 ? ' cur' : '') +
                '"><i>' +
                (i + 1) +
                '</i><div><div class="cw-step-t">' +
                CW.rich(s.t) +
                '</div>' +
                (s.note ? '<div class="cw-step-n">' + CW.rich(s.note) + '</div>' : '') +
                '</div></div>'
              );
            })
            .join('') +
          (p.end && n > p.steps.length
            ? '<div class="cw-tip ok' +
              (anim ? ' cw-pop' : '') +
              '"><b>小结</b>　' +
              CW.rich(p.end) +
              '</div>'
            : '') +
          (n ? '' : '<div class="cw-steps-0">点「下一步」，过程一步一步出来</div>');
        cnt.textContent = n + ' / ' + total;
        nextB.disabled = n >= total;
        list.scrollTop = list.scrollHeight;
      }
      draw();
    },
  });

  /* ---------- 讨论计时 ---------- */
  CW.beep = function (f, d) {
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      var a = CW._ac || (CW._ac = new AC()),
        o = a.createOscillator(),
        g = a.createGain();
      o.frequency.value = f || 880;
      o.type = 'sine';
      g.gain.setValueAtTime(0.0001, a.currentTime);
      g.gain.exponentialRampToValueAtTime(0.25, a.currentTime + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, a.currentTime + (d || 0.5));
      o.connect(g);
      g.connect(a.destination);
      o.start();
      o.stop(a.currentTime + (d || 0.5) + 0.05);
    } catch (e) {}
  };
  CW.def('timer', {
    name: '讨论计时',
    sub: ['通用'],
    ico: '时',
    desc: '小组讨论、限时练习的倒计时',
    ai: '{"topic":"讨论的问题或任务","mins":3,"tips":["要求 1","要求 2"]}',
    fields: [
      { k: 'topic', l: '讨论的问题 / 任务', t: 'area', rows: 3 },
      { k: 'mins', l: '时间（分钟）', t: 'num', min: 0.5, max: 60, step: 0.5 },
      { k: 'tips', l: '要求（一行一条）', t: 'lines' },
    ],
    presets: [
      {
        name: '小组讨论计时',
        desc: '大号倒计时，到点有提示音',
        title: '小组讨论',
        p: {
          topic: '把讨论的问题写在这里。',
          mins: 3,
          tips: ['四人一组，先独立想 30 秒', '组长记录，一会儿请代表发言'],
        },
      },
    ],
    norm: function (p) {
      return {
        topic: CW.str(p.topic, 600),
        mins: CW.num(p.mins, 3, 0.5, 60),
        tips: CW.lines(p.tips).slice(0, 6),
      };
    },
    mount: function (host, p, env) {
      var total = Math.round(p.mins * 60),
        left = total,
        run = false;
      var w = el(
        'div',
        'cw-timer',
        '<div class="cw-panel cw-timer-l"><div class="cw-ptitle">任务</div><div class="cw-timer-topic">' +
          CW.rich(p.topic) +
          '</div>' +
          (p.tips.length
            ? '<div class="cw-timer-tips">' +
              p.tips
                .map(function (t, i) {
                  return '<div><i>' + (i + 1) + '</i>' + CW.rich(t) + '</div>';
                })
                .join('') +
              '</div>'
            : '') +
          '</div>' +
          '<div class="cw-panel cw-timer-r"><svg viewBox="0 0 400 400" width="400" height="400"><circle cx="200" cy="200" r="172" fill="none" stroke="#eeeeec" stroke-width="22"/><circle class="arc" cx="200" cy="200" r="172" fill="none" stroke="#2f7ff0" stroke-width="22" stroke-linecap="round" transform="rotate(-90 200 200)"/></svg><div class="cw-timer-n"></div><div class="cw-row cw-timer-ctl"></div></div>',
        host,
      );
      var arc = w.querySelector('.arc'),
        nEl = w.querySelector('.cw-timer-n'),
        ctl = w.querySelector('.cw-timer-ctl'),
        C = 2 * Math.PI * 172;
      arc.setAttribute('stroke-dasharray', C);
      w.querySelector('.cw-timer-topic').style.fontSize =
        (p.topic.length > 120 ? 26 : p.topic.length > 50 ? 32 : 40) + 'px';
      var pb = CW.btn(
        ctl,
        '',
        function () {
          if (left <= 0) left = total;
          run = !run;
          draw();
        },
        'pri',
      );
      CW.btn(ctl, '+1 分钟', function () {
        left += 60;
        total = Math.max(total, left);
        draw();
      });
      CW.btn(ctl, CW.ICO.reset + '<span>重置</span>', function () {
        run = false;
        total = Math.round(p.mins * 60);
        left = total;
        draw();
      });
      function draw() {
        var m = Math.floor(left / 60),
          s = left % 60;
        nEl.textContent = m + ':' + ('0' + s).slice(-2);
        nEl.classList.toggle('low', left <= 10 && left > 0);
        nEl.classList.toggle('end', left <= 0);
        arc.setAttribute('stroke-dashoffset', C * (1 - left / (total || 1)));
        arc.setAttribute('stroke', left <= 10 ? '#e5483b' : '#2f7ff0');
        pb.innerHTML = run
          ? CW.ICO.pause + '<span>暂停</span>'
          : CW.ICO.play + '<span>' + (left <= 0 ? '再来一次' : left < total ? '继续' : '开始') + '</span>';
      }
      CW.every(env, 1000, function () {
        if (!run) return;
        left--;
        if (left <= 3 && left > 0) CW.beep(660, 0.18);
        if (left <= 0) {
          left = 0;
          run = false;
          CW.beep(880, 0.9);
        }
        draw();
      });
      draw();
    },
  });

  /* ---------- 视频 ---------- */
  CW.def('media', {
    name: '视频',
    sub: ['通用'],
    ico: '影',
    desc: '放一段视频（上传的，或者视频模型生成的）',
    ai: '{"cap":"视频下面的说明","videoPrompt":"这段视频的画面描述（给视频模型用）"}',
    fields: [
      { k: 'video', l: '视频', t: 'video' },
      { k: 'poster', l: '封面图 / 首帧', t: 'img' },
      { k: 'cap', l: '说明', t: 'text' },
      { k: 'videoPrompt', l: '画面描述（给视频模型）', t: 'area', rows: 2 },
    ],
    presets: [
      { name: '视频', desc: '放一段自己的视频或 AI 生成的视频', title: '看一段视频', p: { cap: '' } },
    ],
    norm: function (p) {
      return {
        video: CW.str(p.video),
        poster: CW.str(p.poster),
        cap: CW.str(p.cap, 200),
        videoPrompt: CW.str(p.videoPrompt, 600),
        ai: !!p.ai,
      };
    },
    mount: function (host, p, env) {
      var v = p.video ? env.asset(p.video) : '',
        ps = p.poster ? env.asset(p.poster) : '';
      var w = el(
        'div',
        'cw-media',
        '<div class="cw-panel cw-media-b">' +
          (v
            ? '<video controls playsinline preload="metadata"' +
              (ps ? ' poster="' + E(ps) + '"' : '') +
              ' src="' +
              E(v) +
              '"></video>' +
              (p.ai ? '<span class="cw-ai">AI 生成</span>' : '')
            : (ps ? '<img src="' + E(ps) + '" alt="">' : '') +
              '<div class="cw-img-0"' +
              (ps
                ? ' style="position:absolute;inset:auto 0 30px 0;height:auto;background:none;color:#fff;text-shadow:0 1px 6px rgba(0,0,0,.6)"'
                : '') +
              '>还没有视频：在编辑器里上传，或者让视频模型生成</div>') +
          '</div>' +
          (p.cap ? '<div class="cw-cap big">' + CW.rich(p.cap) + '</div>' : ''),
        host,
      );
      CW.own(env, function () {
        var vd = w.querySelector('video');
        if (vd)
          try {
            vd.pause();
          } catch (e) {}
      });
    },
  });

  /* ---------- AI 写的互动页：放在沙盒里，碰不到工作台的任何数据 ---------- */
  CW.def('custom', {
    name: 'AI 写的互动页',
    sub: ['通用'],
    ico: '创',
    desc: '模板里没有的，让 AI 写一个专门的互动页',
    fields: [
      {
        k: 'kind',
        l: '做成什么',
        t: 'sel',
        opts: [
          ['', '互动页：能拖、能点，当堂能玩'],
          ['anim', '动画演示：分步播放，讲清一个过程'],
        ],
      },
      {
        k: 'ask',
        l: '想要什么（写得越具体越好）',
        t: 'area',
        rows: 4,
        ph: '如：传送带模型——可以调传送带速度、物块初速度、动摩擦因数，有运动动画和 v–t 图像',
      },
      { k: 'html', l: '页面代码（AI 写的，一般不用改）', t: 'code' },
    ],
    tools: [
      { id: 'gen', label: '让 AI 写这一页', pri: 1 },
      { id: 'fix', label: '提修改意见' },
    ],
    presets: [
      {
        name: 'AI 写的互动页',
        desc: '说清楚要什么，让 AI 写一个专门的页面',
        title: '互动探究',
        p: { ask: '' },
      },
    ],
    norm: function (p) {
      return { kind: p.kind === 'anim' ? 'anim' : '', ask: CW.str(p.ask, 2000), html: CW.str(p.html) };
    },
    mount: function (host, p, env) {
      if (!p.html.trim()) {
        host.innerHTML =
          '<div class="cw-empty">这一页还没有内容。<br>在编辑器右边写清楚想要什么，点「让 AI 写这一页」。' +
          (p.ask
            ? '<br><small style="display:block;margin-top:18px;font-size:20px;color:#a3a3a0">要做的是：' +
              CW.esc(p.ask.slice(0, 90)) +
              '</small>'
            : '') +
          '</div>';
        return;
      }
      var f = el('iframe', 'cw-custom', null, host);
      f.setAttribute('sandbox', 'allow-scripts');
      f.setAttribute('referrerpolicy', 'no-referrer');
      f.srcdoc = p.html;
    },
  });

  CW.css = CW.css.concat([
    '.cw-img{position:relative;width:100%;height:100%;border-radius:14px;overflow:hidden;background:#f1f1ef}',
    '.cw-img img{width:100%;height:100%;object-fit:cover;display:block}',
    '.cw-img-0{width:100%;height:100%;display:grid;place-items:center;text-align:center;color:#a3a3a0;font-size:19px;padding:20px;background:repeating-linear-gradient(135deg,#f3f3f1,#f3f3f1 14px,#eeeeec 14px,#eeeeec 28px)}',
    '.cw-cap{font-size:17px;color:#7a7a77;text-align:center;margin-top:10px}.cw-cap.big{font-size:21px;color:#333;margin-top:14px}',
    '.cw-prose p{margin:0 0 .6em}.cw-prose ul{margin:0 0 .6em;padding:0;list-style:none}.cw-prose li{position:relative;padding-left:1.35em;margin:.38em 0}.cw-prose li::before{content:"";position:absolute;left:.25em;top:.62em;width:.42em;height:.42em;border-radius:50%;background:#2f7ff0}',
    /* 封面 */
    '.cw-cover{position:absolute;inset:0;background:#fbfbfa;overflow:hidden}',
    '.cw-cv-blob{position:absolute;right:-180px;top:-220px;width:760px;height:760px;border-radius:50%;opacity:.13;filter:blur(8px)}.cw-cv-blob.b2{left:-240px;right:auto;top:auto;bottom:-360px;width:680px;height:680px;opacity:.08}',
    '.cw-cv-ring{position:absolute;right:120px;top:90px;width:300px;height:300px;border-radius:50%;border:44px solid;opacity:.14}',
    '.cw-cv-main{position:absolute;left:110px;top:150px;right:640px}',
    '.cw-cv-sub{font-size:25px;color:#5c5c5a;display:flex;align-items:center;gap:14px;margin-bottom:24px}.cw-cv-sub i{width:44px;height:6px;border-radius:4px}',
    '.cw-cover h1{margin:0;font-weight:800;letter-spacing:1px;line-height:1.22}',
    '.cw-cv-by{margin-top:34px;font-size:23px;color:#7a7a77}',
    '.cw-cv-goals{position:absolute;right:100px;bottom:96px;width:520px;background:#fff;border-radius:26px;box-shadow:0 20px 60px rgba(0,0,0,.08),0 0 0 1px #ececea;padding:28px 32px}',
    '.cw-cv-gt{font-size:19px;font-weight:700;letter-spacing:3px;margin-bottom:12px}',
    '.cw-cv-g{display:flex;gap:14px;align-items:flex-start;font-size:23px;line-height:1.5;margin:11px 0}.cw-cv-g b{flex:none;width:32px;height:32px;border-radius:50%;color:#fff;font-size:17px;display:grid;place-items:center;margin-top:2px}',
    /* 图文 */
    '.cw-text{display:grid;gap:18px;height:100%}.cw-text.s-right{grid-template-columns:1fr 1fr}.cw-text.s-left{grid-template-columns:1fr 1fr}.cw-text.s-left .cw-text-i{order:-1}.cw-text.s-big{grid-template-rows:1fr auto}.cw-text.s-big .cw-text-i{order:-1}',
    '.cw-text-b{padding:30px 38px;line-height:1.75}.cw-text.s-none .cw-text-b{padding:44px 64px}',
    '.cw-text-i{display:flex;flex-direction:column;padding:14px;min-height:0}.cw-text-i .cw-img{flex:1;min-height:0}',
    /* 练习 */
    '.cw-quiz{display:grid;grid-template-columns:1.05fr 1fr;gap:18px;height:100%}',
    '.cw-quiz-q{padding:30px 36px}.cw-quiz-no{font-size:19px;color:#9a9a97;display:flex;align-items:center;gap:12px;margin-bottom:16px}.cw-quiz-no b{font-size:36px;color:#2f7ff0;font-weight:800;margin-right:-4px}',
    '.cw-quiz-stem{line-height:1.6;font-weight:600}',
    '.cw-quiz-side{display:flex;flex-direction:column;gap:12px;min-height:0}.cw-quiz-opts{display:flex;flex-direction:column;gap:10px}',
    '.cw-stage .cw-opt{display:flex;align-items:center;gap:16px;text-align:left;background:#fff;border-radius:16px;box-shadow:0 0 0 1.5px #e2e2df inset;padding:13px 18px;font-size:23px;line-height:1.45;min-height:66px;transition:background .15s,box-shadow .15s}',
    '.cw-stage .cw-opt:hover{box-shadow:0 0 0 2px #2f7ff0 inset}.cw-opt i{flex:none;width:40px;height:40px;border-radius:50%;background:#f0f0ee;font-style:normal;font-weight:700;display:grid;place-items:center;font-size:20px}',
    '.cw-stage .cw-opt.on{background:#e8f1fe;box-shadow:0 0 0 2px #2f7ff0 inset}.cw-opt.on i{background:#2f7ff0;color:#fff}',
    '.cw-stage .cw-opt.ok{background:#e6f5ec;box-shadow:0 0 0 2px #1d9a57 inset}.cw-opt.ok i{background:#1d9a57;color:#fff}',
    '.cw-stage .cw-opt.bad{background:#fdecea;box-shadow:0 0 0 2px #e5483b inset}.cw-opt.bad i{background:#e5483b;color:#fff}.cw-stage .cw-opt.dim{opacity:.5}',
    '.cw-quiz-ana{flex:1;min-height:0;overflow:auto}.cw-quiz-ana .cw-tip{font-size:20px}',
    '.cw-quiz-dots{display:flex;gap:7px;align-items:center;margin-top:12px;flex-wrap:wrap}.cw-quiz-dots i{width:13px;height:13px;border-radius:50%;background:#dcdcd9;cursor:pointer}.cw-quiz-dots i.done{background:#1d9a57}.cw-quiz-dots i.on{box-shadow:0 0 0 3px #f5f5f4,0 0 0 5px #171717;background:#171717}.cw-quiz-dots span{margin-left:auto;font-size:16px;color:#9a9a97}',
    /* 分步 */
    '.cw-steps{display:grid;grid-template-columns:.82fr 1.18fr;gap:18px;height:100%}',
    '.cw-steps-p{padding:26px 30px}.cw-steps-prob{line-height:1.7;font-weight:600}',
    '.cw-steps-s{display:flex;flex-direction:column;padding:26px 30px;min-height:0}.cw-steps-list{flex:1;min-height:0;display:flex;flex-direction:column;gap:12px;padding:2px 4px 8px 2px}',
    '.cw-step{display:flex;gap:16px;align-items:flex-start;padding:12px 16px;border-radius:16px;background:#f6f6f5}.cw-step.cur{background:#e8f1fe;box-shadow:0 0 0 1.5px #a9c9f6 inset}.cw-step.new,.cw-pop{animation:cwPop .35s ease-out}',
    '.cw-step>i{flex:none;width:36px;height:36px;border-radius:50%;background:#171717;color:#fff;font-style:normal;font-weight:700;display:grid;place-items:center;font-size:18px}.cw-step.cur>i{background:#2f7ff0}',
    '.cw-step-t{font-size:25px;line-height:1.55;font-weight:600}.cw-step-n{font-size:19px;color:#5c5c5a;margin-top:2px}',
    '.cw-steps-0{color:#b0b0ad;font-size:21px;text-align:center;padding:90px 0}.cw-steps-ctl{padding-top:14px;border-top:1px solid #ececea}',
    /* 计时 */
    '.cw-timer{display:grid;grid-template-columns:1fr 560px;gap:18px;height:100%}',
    '.cw-timer-l{padding:30px 38px}.cw-timer-topic{font-weight:700;line-height:1.55;margin:10px 0 26px}',
    '.cw-timer-tips div{display:flex;gap:14px;font-size:24px;margin:12px 0;align-items:flex-start}.cw-timer-tips i{flex:none;width:34px;height:34px;border-radius:50%;background:#eeeeec;font-style:normal;font-weight:700;font-size:18px;display:grid;place-items:center;margin-top:3px}',
    '.cw-timer-r{display:flex;flex-direction:column;align-items:center;justify-content:center;position:relative}.cw-timer-r>svg{margin-top:-30px}.cw-timer-r .arc{transition:stroke-dashoffset 1s linear}',
    '.cw-timer-n{position:absolute;top:calc(50% - 126px);left:0;right:0;text-align:center;font-size:112px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:-2px}.cw-timer-n.low{color:#e5483b}.cw-timer-n.end{color:#e5483b;animation:cwShake .5s}',
    '.cw-timer-ctl{margin-top:24px;justify-content:center}',
    /* 视频、自定义 */
    '.cw-media{height:100%;display:flex;flex-direction:column}.cw-media-b{flex:1;min-height:0;padding:14px;position:relative;display:grid;place-items:center;background:#111}.cw-media-b video,.cw-media-b img{max-width:100%;max-height:100%;width:100%;height:100%;object-fit:contain;border-radius:10px;background:#000}',
    '.cw-custom{position:absolute;left:0;top:0;width:1600px;height:824px;border:0;background:#fff}',
  ]);
});
