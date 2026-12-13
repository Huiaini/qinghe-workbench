import { records as collections } from '../stores/collections.js';
import { CW, CW_GAMES } from '../courseware/registry.js';
import { mathHTML } from '../utils/math.js';
import { S, save } from '../stores/session.js';
import { AIC } from '../services/assistant.js';
import { ASSET } from '../services/assets.js';
import { HZ } from '../services/strokes.js';

import { MM } from '../services/multimedia.js';
import { uid, deepClone, fmtMD, todayStr, $$, esc, $ } from '../utils/common.js';
import { SUBJ, SUBJ_ORDER, mySubj, subjKey } from '../config/subjects.js';
import { ICON, UI, downloadFile } from '../components/shell.js';
import { ckEdRender, ckEdMount, ckEdLeave, ckEdFit, ckMakeModal } from './editor.js';
import { ART } from '../components/art.js';
import { CW_PARTS } from '../courseware/runtime.js';
import { VERSION } from '../config/app.js';
import { cwMigrate } from '../stores/materials.js';
import { qLevel, needAI } from './questions.js';
import { ownName } from '../stores/homeroom.js';
import { parseAIJSON } from '../services/question-parser.js';
import { kbGen } from './knowledge-tools.js';
import { prepById } from './preparation.js';
CW.mx = function (s) {
  return mathHTML(s);
};
var CK = { tab: 'mine', sub: '', ed: null, play: null, io: null, pick: null };
function cwById(id) {
  for (var i = 0; i < S.cw.length; i++) if (S.cw[i].id === id) return S.cw[i];
  return null;
}
/* 小游戏页要用 AI 的时候走这里：用的就是「AI 设置」里的那一个 API。o = { prompt, images[图片的 data URL], json, signal, onText(已经写出来的全文) }，
   成功给出回答的文字；失败给 { code, msg }（code 是小游戏认得的几种：cancelled / auth / rate / http） */
function cwGameAI(o) {
  var imgs = o.images && o.images.length ? o.images : null;
  function good(txt) {
    var t = String(txt || '').trim();
    if (!t) return false;
    if (!o.json) return true;
    var a = t.search(/[\[{]/),
      b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
    if (a < 0 || b <= a) return false;
    try {
      JSON.parse(t.slice(a, b + 1));
      return true;
    } catch (e) {
      return false;
    }
  }
  return AIC.ask({
    messages: imgs ? AIC.visionMsgs(o.prompt, imgs) : [{ role: 'user', content: o.prompt }],
    signal: o.signal,
    max: 4000,
    model: imgs ? AIC.vmodel() : undefined,
    think: false,
    tries: 2,
    check: good,
    onDelta: function (d, full) {
      if (o.onText) o.onText(full);
    },
  }).then(
    function (r) {
      return r.txt;
    },
    function (e) {
      throw {
        code:
          e && e.abort
            ? 'cancelled'
            : e && (e.status === 401 || e.status === 403)
              ? 'auth'
              : e && e.status === 429
                ? 'rate'
                : 'http',
        msg: (e && e.message) || '',
      };
    },
  );
}
function cwEnv(extra) {
  var e = {
    host: true,
    asset: ASSET.url,
    hanzi: function (c) {
      return HZ.get(c);
    },
    game: function (k) {
      return CW_GAMES[k] || '';
    },
  };
  if (AIC.ready()) {
    e.ai = cwGameAI;
    e.aiLabel = AIC.label();
    e.aiSee = true;
  }
  if (MM.ready('asr')) e.asr = MM.asr;
  if (extra)
    Object.keys(extra).forEach(function (k) {
      e[k] = extra[k];
    });
  return e;
}
function cwTouch(c) {
  c.ut = Date.now();
  save();
}
function cwNewScene(type, i, title) {
  var d = CW.types[type],
    pr = d.presets[i || 0] || { p: {} };
  return {
    id: uid('sc'),
    type: type,
    title: title || pr.title || pr.name || d.name,
    p: deepClone(pr.p || {}),
  };
}
/* 有的模板是一套（preset.more 里还带着几页）：新建、试用、加到课件里的时候一起带上 */
function cwNewScenes(type, i) {
  var pr = CW.types[type].presets[i || 0] || {},
    out = [cwNewScene(type, i)];
  (pr.more || []).forEach(function (m) {
    if (CW.types[m.type])
      out.push({
        id: uid('sc'),
        type: m.type,
        title: m.title || CW.types[m.type].name,
        p: deepClone(m.p || {}),
      });
  });
  return out;
}
function cwTypesOf(sub) {
  var P = SUBJ[sub] || SUBJ['通用'],
    out = [];
  CW.order.forEach(function (t) {
    var d = CW.types[t];
    if (sub === '通用' ? d.sub.indexOf('通用') >= 0 : d.sub.indexOf(sub) >= 0 || P.cw.indexOf(t) >= 0)
      out.push(t);
  });
  out.sort(function (a, b) {
    var x = P.cw.indexOf(a),
      y = P.cw.indexOf(b);
    return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
  });
  return out;
}
/* 模板归哪个学科：模板上写了 sub 的，只在这些学科的模板馆里出现；没写的，这种页面出现在哪些学科，它就跟到哪。
   返回的是这个学科看得到的模板在 presets 里的序号 */
function cwPresetsOf(t, sub) {
  var out = [];
  CW.types[t].presets.forEach(function (pr, i) {
    if (!pr.sub || [].concat(pr.sub).indexOf(sub) >= 0) out.push(i);
  });
  return out;
}
function cwAgo(t) {
  var d = Math.floor((Date.now() - t) / 86400000);
  return d <= 0 ? '今天' : d === 1 ? '昨天' : d < 30 ? d + ' 天前' : fmtMD(todayStr(new Date(t)));
}

/* 缩略图：把一页真的画出来，再把里面的动画、事件都停掉，当一张静态的图 */
function cwThumb(box, sc) {
  var w = box.clientWidth || 300,
    k = w / CW.W,
    st = document.createElement('div');
  st.className = 'cw-stage';
  st.style.transform = 'scale(' + k + ')';
  box.innerHTML = '';
  box.appendChild(st);
  try {
    var inst = CW.mountScene(
      st,
      sc,
      cwEnv({
        scale: function () {
          return k;
        },
        thumb: true,
      }),
      { right: '' },
    );
    setTimeout(function () {
      CW.hush(inst.env);
      inst.env.kill.forEach(function (f) {
        try {
          f();
        } catch (e) {}
      });
      inst.env.kill = [];
    }, 80);
  } catch (e) {}
}
function cwThumbScene(key) {
  var p = key.split(':');
  if (p[0] === 'tpl') return cwNewScene(p[1], +p[2]);
  var c = cwById(p[1]);
  return c ? c.scenes[+p[2] || 0] : null;
}
function cwLazyThumbs(root) {
  if (CK.io) CK.io.disconnect();
  var els = $$('[data-thumb]', root),
    run = function (el) {
      var sc = cwThumbScene(el.getAttribute('data-thumb'));
      if (sc) cwThumb(el, sc);
      else el.innerHTML = '<div class="ck-th0 d-grid">空</div>';
    };
  if (!window.IntersectionObserver) {
    els.slice(0, 12).forEach(run);
    return;
  }
  CK.io = new IntersectionObserver(
    function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) {
          CK.io.unobserve(e.target);
          run(e.target);
        }
      });
    },
    { rootMargin: '240px' },
  );
  els.forEach(function (el) {
    CK.io.observe(el);
  });
}
function cwModelBar() {
  var a = [
    ['推理', AIC.ready(), AIC.ready() ? AIC.label() : '没配置：AI 功能会改成「复制提示词」'],
    ['图像', MM.ready('img'), MM.ready('img') ? MM.label('img') : '现在的 API 配不了图：图片自己上传'],
    ['语音', true, MM.ready('tts') ? MM.label('tts') : '浏览器自带的朗读'],
    [
      '视频',
      MM.ready('video'),
      MM.ready('video') ? MM.label('video') : '现在的 API 做不了视频：视频自己上传',
    ],
  ];
  return (
    '<button class="ck-mm d-inline-flex align-items-center" data-act="go" data-page="settings" data-sec="ai" title="到「AI 设置」里看：一个 API 就够，也可以分别配置">' +
    a
      .map(function (x) {
        return (
          '<span class="' + (x[1] ? 'ok' : '') + '" data-tip="' + esc(x[2]) + '"><i></i>' + x[0] + '</span>'
        );
      })
      .join('') +
    ICON.gear +
    '</button>'
  );
}
function cwTplCard(t, i, pick) {
  var d = CW.types[t],
    pr = d.presets[i];
  return (
    '<div class="ck-card d-flex flex-column tpl"><div class="ck-thw"><div class="ck-th" data-thumb="tpl:' +
    t +
    ':' +
    i +
    '"></div>' +
    (pr.more && pr.more.length
      ? '<span class="ck-pack d-inline-flex align-items-center fw-semibold">' + ICON.layers + '一套 ' + (pr.more.length + 1) + ' 页</span>'
      : '') +
    '</div><div class="ck-cb d-flex flex-column gap-1"><div class="ck-ct fw-semibold text-nowrap">' +
    esc(pr.name) +
    '</div><div class="ck-cd d-flex align-items-center">' +
    esc(d.name) +
    ' · ' +
    esc(pr.desc || d.desc) +
    '</div>' +
    '<div class="ck-ca d-flex mt-2 align-items-center">' +
    (pick
      ? '<button class="btn btn-sm btn-primary" data-act="ck-add-do" data-t="' +
        t +
        '" data-i="' +
        i +
        '">' +
        ICON.plus +
        '加到课件里</button>'
      : '<button class="btn btn-sm btn-light" data-act="ck-try" data-t="' +
        t +
        '" data-i="' +
        i +
        '">' +
        ICON.eye +
        '试一试</button><button class="btn btn-sm btn-primary" data-act="ck-use" data-t="' +
        t +
        '" data-i="' +
        i +
        '">用它新建</button>') +
    '</div></div></div>'
  );
}
function cwGalleryHTML(sub, pick) {
  var types = cwTypesOf(sub),
    h =
      cwAiRowHTML(pick) +
      '<div class="ck-subs d-flex gap-2 flex-wrap">' +
      SUBJ_ORDER.map(function (s) {
        var n = 0;
        cwTypesOf(s).forEach(function (t) {
          n += cwPresetsOf(t, s).length;
        });
        return (
          '<button class="' +
          (s === sub ? 'on' : '') +
          '" data-act="ck-sub" data-s="' +
          s +
          '"' +
          (pick ? ' data-pick="1"' : '') +
          ' style="--c:' +
          SUBJ[s].color +
          '"><i></i>' +
          s +
          '<span>' +
          n +
          '</span></button>'
        );
      }).join('') +
      '</div>';
  h +=
    '<div class="ck-rule d-flex align-items-start mb-3">' +
    ICON.bulb +
    '<span><b>' +
    sub +
    '</b>' +
    (sub === '通用' ? '：各学科都用得上的页面。' : '：' + esc(SUBJ[sub].rule)) +
    '</span></div><div class="ck-grid d-grid gap-3">';
  types.forEach(function (t) {
    cwPresetsOf(t, sub).forEach(function (i) {
      h += cwTplCard(t, i, pick);
    });
  });
  return h + '</div>';
}
UI.register('cw', {
  render: function (main, opts) {
    if (opts && opts.edit && cwById(opts.edit)) {
      ckEdRender(main, opts);
      return;
    }
    CK.ed = null;
    if (opts && opts.tab) CK.tab = opts.tab;
    if (!CK.sub) CK.sub = mySubj();
    var list = S.cw.slice().sort(function (a, b) {
      return b.ut - a.ut;
    });
    var h =
      '<div class="page scroll" id="ckPage"><div class="page-head"><div><h1 class="page-title">互动课件</h1><div class="page-desc">一页一页的互动页拼成一份课件，能拖、能点、能当堂做；模板拿来就能用</div></div><div class="grow"></div>' +
      '<label class="btn btn-light" title="把别的电脑上导出的课件包放进来">' +
      ICON.up +
      '导入<input type="file" accept=".json,application/json" data-chg="ck-import" hidden></label><button class="btn btn-light" data-act="ck-ai">' +
      ICON.spark +
      'AI 出一份课件</button><button class="btn btn-primary" data-act="ck-new">' +
      ICON.plus +
      '新建课件</button></div>' +
      '<div class="ck-top d-flex align-items-center flex-wrap"><div class="seg"><button class="' +
      (CK.tab === 'mine' ? 'on' : '') +
      '" data-act="ck-tab" data-t="mine">我的课件 ' +
      list.length +
      '</button><button class="' +
      (CK.tab === 'tpl' ? 'on' : '') +
      '" data-act="ck-tab" data-t="tpl">模板馆 ' +
      CW.order.reduce(function (n, t) {
        return n + CW.types[t].presets.length;
      }, 0) +
      '</button></div><span class="grow"></span>' +
      cwModelBar() +
      '</div>';
    if (CK.tab === 'mine') {
      if (!list.length)
        h +=
          '<div class="card"><div class="empty">' +
          ART.teacherAvatar(S.settings.teacher, 72, false) +
          '还没有课件。可以先去「模板馆」挑一个互动页试一试，拿来就能上课；也可以让 AI 按课题出一份。<div class="d-flex gap-2 justify-content-center" style="margin-top:14px"><button class="btn btn-light" data-act="ck-tab" data-t="tpl">逛逛模板馆</button><button class="btn btn-primary" data-act="ck-ai">' +
          ICON.spark +
          'AI 出一份课件</button></div></div></div>';
      else
        h +=
          '<div class="ck-grid d-grid gap-3">' +
          list
            .map(function (c) {
              return (
                '<div class="ck-card d-flex flex-column"><div class="ck-th" data-thumb="cw:' +
                c.id +
                ':0" data-act="ck-play" data-id="' +
                c.id +
                '"></div><div class="ck-cb d-flex flex-column gap-1"><div class="ck-ct fw-semibold text-nowrap" title="' +
                esc(c.title) +
                '">' +
                esc(c.title) +
                '</div><div class="ck-cd d-flex align-items-center"><i class="cdot" style="background:' +
                SUBJ[c.sub].color +
                '"></i>' +
                c.sub +
                ' · ' +
                c.scenes.length +
                ' 页 · ' +
                cwAgo(c.ut) +
                '</div>' +
                '<div class="ck-ca d-flex mt-2 align-items-center"><button class="btn btn-sm btn-primary" data-act="ck-play" data-id="' +
                c.id +
                '">' +
                ICON.fwd +
                '放映</button><button class="btn btn-sm btn-light" data-act="ck-edit" data-id="' +
                c.id +
                '">' +
                ICON.edit +
                '编辑</button><button class="btn btn-sm btn-ghost btn-icon" data-act="ck-more" data-id="' +
                c.id +
                '" aria-label="更多">' +
                ICON.more +
                '</button></div></div></div>'
              );
            })
            .join('') +
          '</div>';
    } else h += '<div id="ckGal">' + cwGalleryHTML(CK.sub) + '</div>';
    main.innerHTML = h + '</div>';
  },
  mount: function () {
    $('#app').classList.toggle('ck-full', !!CK.ed);
    if (CK.ed) ckEdMount();
    else cwLazyThumbs($('#main'));
  },
  unmount: function () {
    $('#app').classList.remove('ck-full');
    if (CK.io) CK.io.disconnect();
    ckEdLeave();
  },
  resize: function () {
    if (CK.ed) ckEdFit();
  },
});
UI.act['ck-tab'] = function (el) {
  CK.tab = el.getAttribute('data-t');
  UI.go('cw');
};
UI.act['ck-sub'] = function (el) {
  var s = el.getAttribute('data-s'),
    pick = el.getAttribute('data-pick');
  if (pick) {
    CK.pick.sub = s;
    var b = $('#ckPickBody');
    b.innerHTML = cwGalleryHTML(s, true);
    cwLazyThumbs(b);
  } else {
    CK.sub = s;
    var g = $('#ckGal');
    g.innerHTML = cwGalleryHTML(s);
    cwLazyThumbs(g);
  }
};
UI.act['ck-edit'] = function (el) {
  UI.closePop();
  UI.go('cw', { edit: el.getAttribute('data-id') });
};
UI.act['ck-more'] = function (el) {
  var id = el.getAttribute('data-id'),
    r = el.getBoundingClientRect();
  UI.pop(
    '<div class="menu"><button data-act="ck-export" data-id="' +
      id +
      '">' +
      ICON.down +
      '导出成一个网页文件（.html）</button><button data-act="ck-pack" data-id="' +
      id +
      '">' +
      ICON.layers +
      '导出课件包（换电脑接着改）</button><button data-act="ck-dup" data-id="' +
      id +
      '">' +
      ICON.copy +
      '复制一份</button><button data-act="ck-del" data-id="' +
      id +
      '" style="color:var(--red)">' +
      ICON.trash +
      '删除</button></div>',
    r.left + r.width / 2,
    r.bottom,
  );
};
UI.act['ck-dup'] = function (el) {
  UI.closePop();
  var c = cwById(el.getAttribute('data-id')),
    n = deepClone(c);
  n.id = uid('cw');
  n.title = c.title + '（副本）';
  n.ct = n.ut = Date.now();
  n.scenes.forEach(function (x) {
    x.id = uid('sc');
  });
  collections.cw.add(n);
  save();
  UI.rerender();
};
UI.act['ck-del'] = function (el) {
  UI.closePop();
  var c = cwById(el.getAttribute('data-id'));
  UI.confirm(
    '删除课件',
    '确定删除「' + esc(c.title) + '」？这份课件里的 ' + c.scenes.length + ' 页和配的图片、配音都会删掉。',
    '删除',
    function () {
      collections.cw.removeWhere((x) => x.id === c.id);
      S.prep.forEach(function (p) {
        if (p.cwId === c.id) p.cwId = '';
      });
      save();
      UI.closeModal();
      UI.go('cw');
      setTimeout(ASSET.gc, 500);
    },
    true,
  );
};
/* 新建 */
function cwCreate(title, sub, scenes, extra) {
  var st = S.settings,
    c = {
      id: uid('cw'),
      title: title || '未命名课件',
      sub: subjKey(sub),
      scenes: scenes || [],
      ct: Date.now(),
      ut: Date.now(),
    };
  if (!c.scenes.length || c.scenes[0].type !== 'cover')
    c.scenes.unshift({
      id: uid('sc'),
      type: 'cover',
      title: c.title,
      p: {
        sub: [st.grade || st.stage, c.sub !== '通用' ? c.sub : st.teacher.subject]
          .filter(Boolean)
          .join(' · '),
        goals: [],
        by: st.teacher.name && st.teacher.name !== '老师' ? st.teacher.name : '',
        tone: 'blue',
      },
    });
  if (extra)
    Object.keys(extra).forEach(function (k) {
      c[k] = extra[k];
    });
  collections.cw.add(c);
  save();
  return c;
}
/* 「让 AI 做一页」的例子：各学科、三种做法各几条，点一下就填进去，老师照着改。都是说给 AI 听的要求，不是现成的内容 */
var CK_AI_EG = {
  语文: {
    play: [
      '把《静夜思》的四句诗打乱，让学生拖动卡片排成正确的顺序，排对了给提示',
      '「的、地、得」闯关：出 8 个句子，每句点选正确的那个字，答对加一颗星',
      '成语接龙：给出一个成语，从 4 个选项里选能接上的，连对 6 个过关',
    ],
    anim: [
      '把「曹冲称象」的办法做成四步动画：大象上船、在船舷刻记号、换成石头装到记号处、称石头',
      '演示记叙文的六要素：时间、地点、人物、起因、经过、结果，一个一个出现，配一个简单的例子',
    ],
    video: [
      '清晨的江面上薄雾弥漫，一叶小舟缓缓划过，远处青山隐约可见，镜头慢慢推近，写实风格',
      '秋天的山路上铺满红叶，夕阳斜照，一位古人牵着马慢慢走远',
    ],
  },
  数学: {
    play: [
      '拖动三角形的三个顶点，实时显示三个内角的度数和它们的和',
      '鸡兔同笼：拖动滑块改变鸡和兔的只数，头数和脚数跟着变，凑对了有提示',
      '数轴上的动点：拖动点 P，实时显示它到 A、B 两点的距离，以及两个距离的和',
    ],
    anim: [
      '用割补法演示平行四边形的面积为什么等于底乘高，分三步播放',
      '演示圆的面积公式是怎么来的：把圆等分成小扇形，拼成一个近似的长方形',
    ],
    video: ['一个正方体的纸盒慢慢展开，铺成一张平面展开图，白色背景，干净的三维动画风格'],
  },
  英语: {
    play: [
      '单词翻牌配对：8 个英文单词和 8 个中文意思，点两张牌，配对成功就消掉，全部消完计时',
      '看图选介词：小球在盒子的里面、上面、下面、后面，点 in / on / under / behind 里正确的那个',
      '连词成句：把打乱的单词拖成一句正确的话，一共 5 句，做对一句亮一颗星',
    ],
    anim: [
      '分步演示一般现在时第三人称单数的变化规则：直接加 s、加 es、变 y 为 i 再加 es，每条规则举两个例子',
      '演示 there is / there are：一间房间的简笔画，物品一件一件出现，每出现一件配一句 There is … 或 There are …',
    ],
    video: ['一家温馨的小餐厅里，服务员微笑着把菜单递给一家三口，干净明快的插画风格，镜头缓缓平移'],
  },
  物理: {
    play: [
      '传送带模型：可以调传送带速度、物块初速度、动摩擦因数，有运动动画和 v–t 图像',
      '杠杆平衡：拖动两边钩码的位置、改变个数，实时显示两边「力 × 力臂」，平衡时给提示',
    ],
    anim: [
      '分步演示光的折射：光从空气斜射入水中，依次画出法线、入射角、折射角，再把入射角调大一次',
      '分步演示力的合成：先画两个共点力的图示，再作平行四边形，最后画出对角线表示合力',
    ],
    video: ['一个小球从斜面顶端滚下来，在水平桌面上越滚越慢，最后停住，实验室里的特写镜头'],
  },
  化学: {
    play: [
      '给元素周期表前 20 号元素做翻牌记忆：点一张牌，显示名称、符号和原子序数',
      '酸碱中和：拖动滑块滴入氢氧化钠溶液，溶液颜色和 pH 曲线实时变化',
    ],
    anim: [
      '分步演示水的电解：水分子分成氢原子和氧原子，再重新组合成氢分子和氧分子，注意个数比',
      '分步演示氯化钠的形成：钠原子失去一个电子、氯原子得到一个电子，变成钠离子和氯离子，再相互结合',
    ],
    video: ['一根镁条被点燃，发出耀眼的白光，生成白色的粉末，实验室里的特写镜头'],
  },
  生物: {
    play: [
      '把草、兔子、狐狸、鹰的卡片拖到正确的位置，连成一条食物链，再问：鹰的数量减少，会怎样',
      '使用显微镜的步骤排序：把「取镜和安放、对光、观察、收镜」等卡片拖成正确的顺序',
    ],
    anim: [
      '分步演示血液循环：体循环和肺循环各走一遍，动脉血用红色、静脉血用蓝色',
      '分步演示食物在消化道里的旅程：口腔、食道、胃、小肠、大肠，每到一站说明发生了什么',
    ],
    video: ['一颗种子在土壤里发芽，先长出根，再顶出两片嫩叶，延时摄影的风格'],
  },
  地理: {
    play: [
      '拖动太阳直射点所在的纬度，实时显示北京、广州、哈尔滨三地的昼长',
      '给出 5 种天气符号，和「晴、多云、小雨、雷阵雨、大雪」拖动配对',
    ],
    anim: [
      '分步演示热力环流是怎么形成的：受热的地方空气上升、冷的地方下沉，高空和近地面出现气压差，空气水平流动',
      '分步演示褶皱和断层的形成：岩层受挤压弯曲成背斜和向斜，再受力断裂、错开，画成剖面示意图',
    ],
    video: ['从高空往下看，台风的云系缓缓旋转，中心是清晰的台风眼，卫星视角'],
  },
  历史: {
    play: [
      '把秦、汉、隋、唐、宋、元、明、清八张朝代卡片，拖到时间轴上正确的位置',
      '把丝绸、瓷器、茶叶、香料、葡萄、胡椒拖到「从中国运出去」和「运进中国来」两边',
    ],
    anim: [
      '分步演示活字印刷的过程：刻字、排版、上墨、印刷、拆版，每一步一句说明',
      '分步演示古代造纸的工序：切碎原料、蒸煮、捣成纸浆、抄纸、晾干，每一步一句说明',
    ],
    video: ['古代的造纸作坊里，工匠把纸浆从水槽里抄起来，一张张晾在木架上，写实风格'],
  },
  道法: {
    play: [
      '给出 5 个校园生活里的情境，判断做法对不对，点开看理由',
      '把 8 张卡片拖到「权利」和「义务」两栏里，放错了会弹回来',
    ],
    anim: [
      '分步演示一部法律是怎样产生的：提出法律案、审议、表决、公布',
      '分步演示消费者权益受到损害时可以走的几条路：协商和解、请求调解、向有关部门投诉、申请仲裁、提起诉讼，一条一条出现',
    ],
    video: ['放学的路口，同学们排着队走过斑马线，交警在路口指挥，温暖的插画风格'],
  },
  通用: {
    play: [
      '随机点名转盘：输入名单，点一下转起来，慢慢停在一个名字上',
      '小组抢答计分：四个组，点按钮加分，分数最高的组头上有皇冠',
    ],
    anim: [
      '一个 3 分钟的课堂倒计时，最后 10 秒数字变红并且放大',
      '演示「番茄钟」学习法：学习 25 分钟、休息 5 分钟，四轮以后休息得久一点，用一个圆环表示时间在走',
    ],
    video: ['清晨的校园，阳光照进教室，课桌上摊着课本，镜头缓缓推进'],
  },
};
var CK_MK = {
  play: ['互动页', '能拖、能点、当堂能玩的页面。AI 会把它写成一个网页放进课件。'],
  anim: ['动画演示', '分步播放的动画，讲清一个过程。也是 AI 写的网页，不用视频模型，不另外花钱。'],
  video: ['短视频', '几秒钟的一段视频，由视频模型生成，按秒计费。'],
};
/* 现在的 AI 能做什么：一句话说清楚，新建课件和「让 AI 做一页」的窗口里都用 */
function cwAiStateHTML() {
  return (
    '<div class="ck-ais d-flex align-items-center">' +
    cwModelBar() +
    '<span>' +
    (AIC.ready()
      ? '推理模型已经接好：' + esc(AIC.label()) + '。' + (MM.ready('video') ? '也能做视频。' : '')
      : '还没有配置 API，也能做：会给你一段写好的提示词，贴到豆包、DeepSeek、Kimi 里，再把它的回答贴回来。配置以后一步到位。') +
    '</span></div>'
  );
}
/* 模板馆、「加一页」顶上的一行：模板里没有的，让 AI 做 */
function cwAiRowHTML(pick) {
  return (
    '<div class="ck-airow d-flex align-items-center flex-wrap">' +
    ICON.spark +
    '<div><b>' +
    (pick ? '模板里没有想要的？让 AI 做一页' : '模板里没有想要的？让 AI 做') +
    '</b><span>说清楚想要什么，AI 写成互动页、动画，或者生成一段短视频</span></div>' +
    (pick ? '' : '<button class="btn btn-sm btn-light" data-act="ck-ai">AI 出一整份课件</button>') +
    ['play', 'anim', 'video']
      .map(function (k) {
        return (
          '<button class="btn btn-sm ' +
          (k === 'play' ? 'btn-primary' : 'btn-light') +
          '" data-act="ck-mk" data-k="' +
          k +
          '"' +
          (pick ? ' data-pick="1"' : '') +
          '>' +
          CK_MK[k][0] +
          '</button>'
        );
      })
      .join('') +
    '</div>'
  );
}
/* 新建课件：先问想怎么做 */
function cwNewGuide(o) {
  var way = function (w, ico, t, d, tag) {
    return (
      '<button class="ck-way d-flex align-items-start text-start" data-act="ck-way" data-w="' +
      w +
      '"><i>' +
      ico +
      '</i><div><b>' +
      t +
      '</b><span>' +
      d +
      '</span></div><em>' +
      tag +
      '</em></button>'
    );
  };
  UI.modal({
    title: '新建课件',
    wide: true,
    cls: 'ck-newm',
    body:
      '<div class="row2"><div class="field"><label>课题</label><input class="form-control" id="ckNewT" list="ckUnits" value="' +
      esc(o.name || '') +
      '" placeholder="如：14.2 乘法公式" autofocus><datalist id="ckUnits">' +
      S.units
        .map(function (u) {
          return '<option value="' + esc(u.name) + '">';
        })
        .join('') +
      '</datalist></div>' +
      '<div class="field"><label>学科</label><select class="form-select" id="ckNewS">' +
      SUBJ_ORDER.map(function (s) {
        return '<option' + (s === (o.sub || mySubj()) ? ' selected' : '') + '>' + s + '</option>';
      }).join('') +
      '</select></div></div>' +
      '<div class="ck-ways-t fw-bold">想怎么做？<span>选一种开头，进去以后都还能接着加页、接着让 AI 改</span></div><div class="ck-ways d-grid">' +
      way(
        'ai',
        ICON.spark,
        'AI 出一整份课件',
        '写上课题，AI 按这个学科的规矩把每一页的内容写好，你再逐页检查、修改',
        'AI',
      ) +
      way(
        'play',
        ICON.spark,
        'AI 做一个互动页',
        '说清楚想要什么——拖一拖、点一点、当堂能玩的页面，AI 把它写成一个互动网页',
        'AI',
      ) +
      way(
        'anim',
        ICON.spark,
        'AI 做动画、短视频',
        '分步播放的动画演示（AI 写的，不另外花钱），或者几秒钟的短视频（要视频模型，按秒计费）',
        'AI',
      ) +
      way('tpl', ICON.layers, '从模板开始', '模板馆里每种页面有一个现成的例子，拿来改成自己的', '模板') +
      '</div>' +
      cwAiStateHTML(),
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-light" data-act="ck-way" data-w="blank">空白课件，自己一页一页加</button>',
  });
  UI.modalCtx.cwNew = o;
}
UI.act['ck-way'] = function (el) {
  var w = el.getAttribute('data-w'),
    t = $('#ckNewT').value.trim(),
    s = $('#ckNewS').value;
  if (w === 'blank') {
    if (!t) {
      UI.toast('先写课题');
      $('#ckNewT').focus();
      return;
    }
    var c = cwCreate(t, s, []);
    UI.closeModal();
    UI.go('cw', { edit: c.id, i: 0 });
    return;
  }
  UI.closeModal();
  if (w === 'ai') cwAiModal({ topic: t, sub: s, noGate: true });
  else if (w === 'tpl') {
    CK.tab = 'tpl';
    CK.sub = s;
    CK.draft = t;
    UI.go('cw');
    UI.toast('挑一个模板，点「用它新建」');
  } else ckMakeModal({ kind: w, isNew: true, title: t, sub: s });
};
function cwNewModal(o) {
  o = o || {};
  if (!o.t) {
    cwNewGuide(o);
    return;
  }
  UI.modal({
    title: o.title || '新建课件',
    body:
      '<div class="field"><label>课题</label><input class="form-control" id="ckNewT" list="ckUnits" value="' +
      esc(o.name || '') +
      '" placeholder="如：14.2 乘法公式" autofocus><datalist id="ckUnits">' +
      S.units
        .map(function (u) {
          return '<option value="' + esc(u.name) + '">';
        })
        .join('') +
      '</datalist></div>' +
      '<div class="field"><label>学科</label><select class="form-select" id="ckNewS">' +
      SUBJ_ORDER.map(function (s) {
        return '<option' + (s === (o.sub || mySubj()) ? ' selected' : '') + '>' + s + '</option>';
      }).join('') +
      '</select><div class="hint">学科决定模板馆里先给你看哪些互动页，也决定交给 AI 的规矩</div></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ck-new-ok">' +
      (o.ok || '新建，去编辑') +
      '</button>',
  });
  UI.modalCtx.cwNew = o;
}
UI.act['ck-new'] = function () {
  cwNewModal();
};
UI.act['ck-use'] = function (el) {
  cwNewModal({
    title: '用这个模板新建课件',
    t: el.getAttribute('data-t'),
    i: +el.getAttribute('data-i'),
    sub: CK.sub === '通用' ? '' : CK.sub,
    name: CK.draft || '',
  });
};
UI.act['ck-new-ok'] = function () {
  var o = UI.modalCtx.cwNew || {},
    t = $('#ckNewT').value.trim(),
    s = $('#ckNewS').value;
  if (!t) {
    UI.toast('先写课题');
    return;
  }
  var c = cwCreate(t, s, o.t ? cwNewScenes(o.t, o.i) : []);
  CK.draft = '';
  UI.closeModal();
  UI.go('cw', { edit: c.id, i: o.t ? 1 : 0 });
};
/* 放映 */
function cwPlay(c, start, onExit) {
  if (CK.play) CK.play.exit();
  var el = document.createElement('div');
  el.className = 'ck-play';
  el.id = 'ckPlay';
  document.body.appendChild(el);
  CW.injectCSS();
  CK.play = CW.play(el, c, {
    start: start || 0,
    env: cwEnv(),
    onExit: function (i) {
      el.remove();
      CK.play = null;
      if (onExit) onExit(i);
    },
  });
}
UI.act['ck-play'] = function (el) {
  UI.closePop();
  var c = cwById(el.getAttribute('data-id'));
  if (c) cwPlay(c, 0);
};
UI.act['ck-try'] = function (el) {
  cwPlay(
    {
      title: '模板试用 · 改内容请点「用它新建」',
      scenes: cwNewScenes(el.getAttribute('data-t'), +el.getAttribute('data-i')),
    },
    0,
  );
};

/* ---------- 导出：一个能离线打开的 HTML 文件（放映内核 + 课件内容 + 素材都在里面） ---------- */
function cwStrings(v, fn) {
  if (typeof v === 'string') fn(v);
  else if (Array.isArray(v))
    v.forEach(function (x) {
      cwStrings(x, fn);
    });
  else if (v && typeof v === 'object')
    Object.keys(v).forEach(function (k) {
      cwStrings(v[k], fn);
    });
}
function cwHzChars(c) {
  var out = {};
  c.scenes.forEach(function (sc) {
    if (sc.type === 'hanzi')
      try {
        CW.types.hanzi.norm(deepClone(sc.p)).chars.forEach(function (x) {
          out[x.c] = 1;
        });
      } catch (e) {}
  });
  return Object.keys(out);
}
function cwBundle(c) {
  var ids = Object.keys(ASSET.scan(c.scenes)),
    hz = {};
  return cwHzChars(c)
    .reduce(function (p, ch) {
      return p.then(function () {
        return HZ.get(ch).then(function (d) {
          if (d) hz[ch] = d;
        });
      });
    }, Promise.resolve())
    .then(function () {
      return ASSET.pack(ids);
    })
    .then(function (r) {
      return { assets: r.assets, hz: hz };
    });
}
function cwExportHTML(c) {
  return cwBundle(c).then(function (b) {
    var A = {},
      mx = {};
    Object.keys(b.assets).forEach(function (k) {
      A[k] = b.assets[k].data;
    });
    cwStrings(c.scenes, function (s) {
      (s.match(/\$[^$]+\$/g) || []).forEach(function (seg) {
        if (mx[seg] === undefined)
          try {
            mx[seg] = mathHTML(seg);
          } catch (e) {}
      });
    });
    var data = {
      title: c.title,
      scenes: c.scenes.map(function (s) {
        return { type: s.type, title: s.title, p: s.p };
      }),
    };
    function js(o) {
      return JSON.stringify(o)
        .replace(/<\//g, '<\\/')
        .split('<!' + '--')
        .join('<\\!--')
        .replace(/<(script)/gi, '<\\$1')
        .split(String.fromCharCode(0x2028))
        .join('\\u2028')
        .split(String.fromCharCode(0x2029))
        .join('\\u2029');
    }
    /* 用到了哪个小游戏，就把哪个的整页代码带上（不带 Key：导出的课件里，带 AI 的功能要在游戏里自己填接口） */
    var G = {};
    c.scenes.forEach(function (s) {
      var k = s.type === 'wordwar' ? 'word' : s.type === 'cnwar' ? 'yuwen' : '';
      if (k && CW_GAMES[k]) G[k] = CW_GAMES[k];
    });
    var rt = CW_PARTS.filter(part=>!part.honor).map(function (f) {
        return '(' + f.toString() + ')(CW);';
      }).join('\n'),
      end = '<' + '/script>';
    return (
      '<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="generator" content="教师班主任工作台 v' +
      VERSION +
      ' · 青禾本地改编版 · 原作 @赛博老爸"><title>' +
      esc(c.title) +
      '</title>' +
      '<style>html,body{margin:0;height:100%;background:#111;overflow:hidden}#cw{position:absolute;inset:0}</style></head><body><div id="cw"></div>\n<script>\nvar CW = {};\n' +
      rt +
      '\nCW.data = ' +
      js(data) +
      ';\nCW.assets = ' +
      js(A) +
      ';\nCW.mxMap = ' +
      js(mx) +
      ';\nCW.hz = ' +
      js(b.hz) +
      ';\nCW.games = ' +
      js(G) +
      ';\nCW.boot("cw");\n' +
      end +
      '</body></html>'
    );
  });
}
function cwSafeName(s) {
  return String(s)
    .replace(/[\\\/:*?"<>|]/g, '_')
    .slice(0, 60);
}
UI.act['ck-export'] = function (el) {
  UI.closePop();
  var c = cwById(el.getAttribute('data-id'));
  if (!c) return;
  UI.toast('正在打包课件…', 1200);
  cwExportHTML(c)
    .then(function (html) {
      downloadFile(cwSafeName(c.title) + '.html', html, 'text/html;charset=utf-8');
      UI.toast('已导出：双击这个文件就能放映，不用联网，也不用装工作台', 3200);
    })
    .catch(function (e) {
      UI.toast('导出没成功：' + ((e && e.message) || e));
    });
};
UI.act['ck-pack'] = function (el) {
  UI.closePop();
  var c = cwById(el.getAttribute('data-id'));
  if (!c) return;
  cwBundle(c).then(function (b) {
    downloadFile(
      cwSafeName(c.title) + '.课件包.json',
      JSON.stringify({ app: 'bzr-cw', v: 1, cw: c, assets: b.assets, hz: b.hz }),
      'application/json',
    );
    UI.toast('已导出课件包：在别的电脑上点「导入」就能接着改');
  });
};
UI.chg['ck-import'] = function (el) {
  var f = el.files[0];
  if (!f) return;
  var rd = new FileReader();
  rd.onload = function () {
    try {
      var d = JSON.parse(rd.result);
      if (!d || d.app !== 'bzr-cw' || !d.cw || !Array.isArray(d.cw.scenes)) throw new Error('x');
      ASSET.unpack(d.assets);
      for (const [key, value] of Object.entries(d.hz || {})) HZ.store(key, value);
      var c = d.cw;
      c.id = uid('cw');
      c.ut = Date.now();
      delete c.prepId;
      collections.cw.add(c);
      cwMigrate(S);
      save();
      CK.tab = 'mine';
      UI.go('cw');
      UI.toast('已导入「' + c.title + '」');
    } catch (e) {
      UI.toast('这不是课件包文件（要用「导出课件包」导出来的 .json）');
    }
  };
  rd.readAsText(f, 'utf-8');
  el.value = '';
};

/* ---------- AI 出一份课件：推理模型按学科的规矩写脚本，每一页填进一种互动页 ---------- */
function cwAiTypes(sub) {
  var out = ['cover'];
  SUBJ[sub].cw.concat(['text', 'quiz', 'steps', 'tree', 'timer']).forEach(function (t) {
    if (out.indexOf(t) < 0 && CW.types[t] && CW.types[t].ai && t !== 'custom' && t !== 'media') out.push(t);
  });
  return out;
}
function cwAiSys(sub) {
  return (
    '你是一名经验丰富的中国' +
    qLevel() +
    (sub === '通用' ? ownName() : sub) +
    '老师，也是教学设计师，正在用「互动课件」工具做一份上课用的课件。课件由一页一页的互动页组成，每一页是一种固定的类型，你只需要按类型把内容填好，程序会把它变成能拖、能点的页面。内容必须准确，以教材为准，不涉及任何真实的学生信息。本学科的规矩：' +
    SUBJ[sub].rule
  );
}
function cwAiPrompt(o) {
  var types = cwAiTypes(o.sub);
  return (
    '课题：' +
    o.topic +
    '\n年级：' +
    qLevel() +
    '\n学科：' +
    (o.sub === '通用' ? ownName() : o.sub) +
    '\n页数：' +
    o.n +
    ' 页左右' +
    (o.ask ? '\n老师的要求和素材：\n' + o.ask : '') +
    (o.ctx ? '\n\n这节课的教案（照着它来安排页面）：\n' + o.ctx : '') +
    '\n\n可以用的页面类型（type · 名称 · 用途 · p 的写法）：\n' +
    types
      .map(function (t) {
        var d = CW.types[t];
        return '- ' + t + ' · ' + d.name + ' · ' + d.desc + '\n  p：' + d.ai;
      })
      .join('\n') +
    '\n\n只输出一个 JSON 对象，不要任何解释：{"title":"课件标题","scenes":[{"type":"cover","title":"这一页的标题","p":{…},"note":"给老师的讲解提示，一句话（选填）"}]}\n要求：\n1. 第一页用 cover，写清 2–4 条学习目标；\n2. 一页只讲一件事，页面顺序就是上课的顺序；\n3. 至少用上 2 种这个学科专门的互动页（列表里排在 cover 后面的那几种），不要整份都是 text；\n4. 讲完新知识要有 quiz 当堂练，答案和解析必须正确；\n5. 文字里的公式写成 $…$ 包起来的 LaTeX，JSON 里的反斜杠要写两个；\n6. 每一页的 p 严格按上面的写法，不要自己加字段。'
  );
}
function cwAiParse(txt) {
  var j = parseAIJSON(txt, true);
  if (Array.isArray(j)) j = { scenes: j };
  if (!j || !Array.isArray(j.scenes)) return null;
  var out = j.scenes
    .map(function (s) {
      if (!s || !CW.types[s.type]) return null;
      var p = s.p && typeof s.p === 'object' ? s.p : {};
      try {
        CW.types[s.type].norm(deepClone(p));
      } catch (e) {
        return null;
      }
      return {
        id: uid('sc'),
        type: s.type,
        title: String(s.title || CW.types[s.type].name).slice(0, 60),
        p: p,
        note: String(s.note || '').slice(0, 300),
      };
    })
    .filter(Boolean);
  if (!out.length) return null;
  out.title = String(j.title || '');
  return out;
}
function cwAiModal(o) {
  o = o || {};
  if (
    !o.noGate &&
    !needAI('AI 出课件', false, function () {
      cwAiModal(o);
    })
  )
    return; /* 从「新建课件」的引导进来的不拦：没配 API 时，生成窗口会直接给提示词 */
  UI.modal({
    title: 'AI 出一份课件',
    wide: true,
    body:
      '<div class="row2"><div class="field"><label>课题</label><input class="form-control" id="ckAiT" list="ckUnits2" value="' +
      esc(o.topic || '') +
      '" placeholder="如：14.2 乘法公式（第 1 课时：平方差公式）" autofocus><datalist id="ckUnits2">' +
      S.units
        .map(function (u) {
          return '<option value="' + esc(u.name) + '">';
        })
        .join('') +
      '</datalist></div>' +
      '<div class="field"><label>学科</label><select class="form-select" id="ckAiS" data-chg="ck-ai-sub">' +
      SUBJ_ORDER.map(function (s) {
        return '<option' + (s === (o.sub || mySubj()) ? ' selected' : '') + '>' + s + '</option>';
      }).join('') +
      '</select></div></div>' +
      '<div class="field"><label>要求和素材（选填）</label><textarea class="form-control" id="ckAiA" style="min-height:110px" placeholder="想重点讲什么、学生的基础怎么样；也可以把教材原文、例题、知识点直接贴进来，AI 会照着用">' +
      esc(o.ask || '') +
      '</textarea></div>' +
      '<div class="row2"><div class="field"><label>大概几页</label><select class="form-select" id="ckAiN"><option>6</option><option selected>8</option><option>10</option><option>12</option></select></div><div class="field"><label>会用到的互动页</label><div class="ck-ai-types d-flex flex-wrap align-items-center" id="ckAiTypes"></div></div></div>' +
      '<div class="ck-rule d-flex align-items-start mb-3" id="ckAiRule"></div>' +
      (o.ctx
        ? '<div class="hint">会按「' +
          esc(o.ctxName || '这份教案') +
          '」的教学要点和课堂环节来安排页面。</div>'
        : '') +
      (o.into && cwById(o.into)
        ? '<div class="hint">写好的页面会接在「' +
          esc(cwById(o.into).title) +
          '」这份课件的后面，封面上的学习目标也会补上。</div>'
        : ''),
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ck-ai-go">' +
      ICON.spark +
      '开始</button>',
    mount: function () {
      UI.chg['ck-ai-sub']($('#ckAiS'));
    },
  });
  UI.modalCtx.cwAi = o;
}
UI.chg['ck-ai-sub'] = function (el) {
  var s = el.value;
  $('#ckAiTypes').innerHTML = cwAiTypes(s)
    .map(function (t) {
      return '<span class="badge">' + CW.types[t].name + '</span>';
    })
    .join('');
  $('#ckAiRule').innerHTML = ICON.bulb + '<span><b>' + s + '的规矩</b>：' + esc(SUBJ[s].rule) + '</span>';
};
UI.act['ck-ai'] = function () {
  cwAiModal();
};
UI.act['ck-ai-go'] = function () {
  var o = UI.modalCtx.cwAi || {},
    topic = $('#ckAiT').value.trim(),
    sub = $('#ckAiS').value,
    ask = $('#ckAiA').value.trim(),
    n = +$('#ckAiN').value || 8;
  if (!topic) {
    UI.toast('先写课题');
    return;
  }
  var back = {
      topic: topic,
      sub: sub,
      ask: ask,
      ctx: o.ctx,
      ctxName: o.ctxName,
      prepId: o.prepId,
      into: o.into,
      noGate: o.noGate,
    },
    into = o.into && cwById(o.into);
  kbGen({
    title: 'AI 出课件 · ' + esc(topic),
    desc:
      'AI 写好每一页的内容，存进来以后在编辑器里逐页检查、修改。' +
      (MM.ready('img') ? '需要配图的页面，进编辑器点「一键配图」。' : ''),
    sys: cwAiSys(sub),
    prompt: cwAiPrompt({ topic: topic, sub: sub, ask: ask, n: n, ctx: o.ctx }),
    max: 12000,
    parse: cwAiParse,
    pasteTip: '把 AI 回复的内容（以 { 开头的那一段）粘贴到这里',
    list: function (l) {
      return (
        '<div class="ck-ai-list d-flex flex-column">' +
        l
          .map(function (s, i) {
            return (
              '<div><i>' +
              (i + 1) +
              '</i><span class="badge">' +
              CW.types[s.type].name +
              '</span><b>' +
              esc(s.title) +
              '</b>' +
              (s.note ? '<em>' + esc(s.note) + '</em>' : '') +
              '</div>'
            );
          })
          .join('') +
        '</div>'
      );
    },
    doneText: into ? '加进这份课件，去检查' : '存成课件，去检查',
    back: function () {
      cwAiModal(back);
    },
    done: function (l) {
      var c0 = o.into && cwById(o.into);
      if (c0) {
        /* 接在已有的课件后面：AI 写的封面不另起一页，只把它的内容并到原来的封面上 */
        var rest = l.slice();
        if (rest[0] && rest[0].type === 'cover' && c0.scenes[0] && c0.scenes[0].type === 'cover') {
          var cv = rest.shift(),
            old = c0.scenes[0];
          Object.keys(cv.p || {}).forEach(function (k) {
            if (cv.p[k] != null && cv.p[k] !== '' && !(Array.isArray(cv.p[k]) && !cv.p[k].length))
              old.p[k] = cv.p[k];
          });
          if (cv.note) old.note = cv.note;
        }
        rest.forEach(function (x) {
          c0.scenes.push(x);
        });
        c0.sub = subjKey(sub);
        cwTouch(c0);
        UI.go('cw', { edit: c0.id, i: 0 });
        UI.toast('写好了，现在一共 ' + c0.scenes.length + ' 页，请逐页检查');
        return;
      }
      var c = cwCreate(l.title || topic, sub, l, o.prepId ? { prepId: o.prepId } : null);
      if (o.prepId) {
        var p = prepById(o.prepId);
        if (p) {
          p.cwId = c.id;
          save();
        }
      }
      UI.go('cw', { edit: c.id });
      UI.toast('已生成 ' + c.scenes.length + ' 页，请逐页检查');
    },
  });
};

export {
  CK,
  cwById,
  cwModelBar,
  CK_MK,
  cwEnv,
  cwTouch,
  cwPresetsOf,
  CK_AI_EG,
  cwAiModal,
  cwCreate,
  cwPlay,
  cwGalleryHTML,
  cwLazyThumbs,
  cwNewScenes,
  cwAiSys,
  cwThumb,
  cwAgo,
  cwSafeName,
};
