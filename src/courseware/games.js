import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 小游戏：单词大作战（英语）、语文大作战（语文）
   两个游戏本身是独立的单页小游戏（src/games），整页放进一个 iframe 里跑。这里只管三件事：
   ① 这一页填的「本课词表 / 题库」，送进游戏里当一个现成的词库，打开就能开战
   ② 游戏里要用 AI 的地方（出词库、故事闯关、记忆卡、周报），转给外面配置好的 API —— Key 不进游戏，也不进导出的课件
   ③ 缩略图和编辑的时候只放一张封面，不真的把游戏跑起来
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el;
  var GAMES = {
    word: {
      name: '冰屋单词大作战',
      en: 'Igloo Word Battle',
      hook: '__igloo',
      key: 'igloo-word-battle-v1',
      poster: 'b:game-word',
      bg: 'linear-gradient(180deg,#2f7ff0 0,#8fc0ff 58%,#eef5ff 58%)',
      unit: '个词',
      min: '至少要 8 个',
    },
    yuwen: {
      name: '竹林语文大作战',
      en: 'Bamboo Hanzi Battle',
      hook: '__game',
      key: 'bamboo-hanzi-battle-v1',
      poster: 'b:game-yuwen',
      bg: 'linear-gradient(180deg,#2aa58f 0,#8fd3b6 58%,#b9e38a 58%)',
      unit: '条',
      min: '至少要 6 条',
    },
  };
  var POS = '(?:n|v|vt|vi|adj|adv|prep|conj|pron|num|art|int|phr|aux)\\.';
  function hash(s) {
    var h = 5381;
    for (var i = 0; i < s.length; i++) h = ((h * 33) ^ s.charCodeAt(i)) >>> 0;
    return h.toString(36);
  }

  /* 词表整理成游戏认得的写法。英语：「单词 [词性] 中文」；老师写的序号、冒号、破折号、制表符都收拾掉 */
  function wordLines(v) {
    var rows = Array.isArray(v)
      ? v.map(function (x) {
          return x && typeof x === 'object'
            ? CW.str(x.w || x.en || x.word) + ' ' + CW.str(x.pos) + ' ' + CW.str(x.cn || x.zh)
            : String(x == null ? '' : x);
        })
      : String(v == null ? '' : v).split(/\r?\n/);
    var out = [],
      seen = {},
      re = new RegExp(
        "^([A-Za-z][A-Za-z' -]*?)[\\s\\-—–:：,，;；|/]*((?:" +
          POS +
          '\\s*)*)[\\s\\-—–:：,，;；|/]*([^A-Za-z\\s].*)$',
      );
    rows.forEach(function (r) {
      r = String(r)
        .replace(/\t/g, ' ')
        .replace(/^\s*(?:\d+\s*[.、．)）]|[-•·*])\s*/, '')
        .replace(/\/[^\/]{1,40}\/|\[[^\]]{1,40}\]/g, ' ')
        .trim();
      if (!r) return;
      var m = r.match(re);
      if (!m) return;
      /* 游戏里连字符是「手动分音节」的记号，带连字符的词（ice-cream）改成分开写，免得被拼成 icecream */
      var en = m[1].replace(/-/g, ' ').replace(/\s+/g, ' ').trim(),
        zh = m[3]
          .replace(/^[\s\-—–:：,，;；|/（(]+/, '')
          .replace(/[）)]\s*$/, '')
          .trim();
      if (!en || !zh || en.length > 30 || seen[en.toLowerCase()]) return;
      seen[en.toLowerCase()] = 1;
      out.push(en + ' ' + (m[2] ? m[2].replace(/\s+/g, ' ').trim() + ' ' : '') + zh.slice(0, 16));
    });
    return out.slice(0, 60);
  }
  /* 语文：「词语 释义」（后面可以跟 ×错误写法），或者「《诗题》作者 诗句，诗句。」 */
  function hanLines(v) {
    var rows = Array.isArray(v)
      ? v.map(function (x) {
          return x && typeof x === 'object'
            ? CW.str(x.w || x.word) + ' ' + CW.str(x.m || x.mean || x.cn)
            : String(x == null ? '' : x);
        })
      : String(v == null ? '' : v).split(/\r?\n/);
    var out = [],
      seen = {},
      nw = 0,
      np = 0;
    rows.forEach(function (r) {
      r = String(r)
        .replace(/\t/g, ' ')
        .replace(/^\s*(?:\d+\s*[.、．)）]|[-•·*])\s*/, '')
        .trim();
      if (!r) return;
      if (/^《[^》]+》/.test(r)) {
        if (r.replace(/^《[^》]+》/, '').replace(/[^㐀-鿿]/g, '').length >= 8) {
          out.push(r);
          np++;
        }
        return;
      }
      var m = r.match(/^([㐀-鿿]{2,8})[\s,，:：—\-|]+(.+)$/);
      if (!m || seen[m[1]]) return;
      seen[m[1]] = 1;
      out.push(m[1] + ' ' + m[2].trim().slice(0, 60));
      nw++;
    });
    return { lines: out.slice(0, 80), words: nw, poems: np };
  }
  function bankOf(kind, p) {
    if (kind === 'word') {
      var w = wordLines(p.words);
      return { text: w.join('\n'), n: w.length, ok: w.length >= 8 };
    }
    var h = hanLines(p.items);
    return {
      text: h.lines.join('\n'),
      n: h.lines.length,
      ok: (h.words >= 6 || h.poems >= 3) && h.words + h.poems >= 6,
    };
  }

  /* ---- 下面这个函数不在课件里运行：它会被整段写进游戏页面的最前面，在游戏自己的窗口里跑 ----
     游戏本来就有一套「托管页面自带 AI」的写法（window.claude.use('sample')），这里照那个样子接上外面的 API：
     提示词用 postMessage 交给外面，外面拿自己配置好的接口去问，再把回答送回来 */
  function shim(H) {
    var seq = 0,
      wait = {},
      root = document.documentElement;
    window.WB_AI_LABEL = H.label || '';
    root.className += H.ai ? ' wb-ai' : H.host ? ' wb-noai' : '';
    window.addEventListener('message', function (e) {
      if (e.source !== window.parent) return;
      var d = e.data;
      if (!d || d.wbr !== 1) return;
      var w = wait[d.id];
      if (!w) return;
      if (d.part != null) {
        var t = String(d.part);
        if (w.on) {
          try {
            w.on({ text: t, delta: t.slice(w.n) });
          } catch (x) {}
        }
        w.n = t.length;
        return;
      }
      delete wait[d.id];
      if (d.ok) w.res(String(d.text || ''));
      else w.rej({ code: d.code || 'http', message: d.msg || '' });
    });
    function toURL(file) {
      return new Promise(function (res, rej) {
        var fr = new FileReader();
        fr.onload = function () {
          var img = new Image();
          img.onload = function () {
            var s = Math.min(1, 1600 / Math.max(img.width, img.height)),
              c = document.createElement('canvas');
            c.width = Math.round(img.width * s);
            c.height = Math.round(img.height * s);
            c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
            res(c.toDataURL('image/jpeg', 0.86));
          };
          img.onerror = function () {
            rej({ code: 'image_rejected' });
          };
          img.src = fr.result;
        };
        fr.onerror = function () {
          rej({ code: 'image_rejected' });
        };
        fr.readAsDataURL(file);
      });
    }
    function send(prompt, o, json) {
      o = o || {};
      var imgs =
        o.images && o.images.length
          ? Promise.all(Array.prototype.map.call(o.images, toURL))
          : Promise.resolve([]);
      return imgs.then(function (urls) {
        return new Promise(function (res, rej) {
          var id = ++seq;
          wait[id] = { res: res, rej: rej, on: o.onText, n: 0 };
          if (o.signal) {
            if (o.signal.aborted) {
              delete wait[id];
              rej({ code: 'cancelled' });
              return;
            }
            o.signal.addEventListener('abort', function () {
              if (!wait[id]) return;
              delete wait[id];
              try {
                window.parent.postMessage({ wb: 1, stop: id }, '*');
              } catch (x) {}
              rej({ code: 'cancelled' });
            });
          }
          window.parent.postMessage(
            {
              wb: 1,
              id: id,
              prompt: String(prompt),
              images: urls,
              json: !!json,
              quick: o.modelTier === 'quick',
            },
            '*',
          );
        });
      });
    }
    function parse(t) {
      t = String(t || '').trim();
      var f = t.match(/\x60{3}(?:json)?\s*([\s\S]*?)\x60{3}/i);
      if (f) t = f[1].trim();
      try {
        return JSON.parse(t);
      } catch (e) {}
      var a = t.search(/[\[{]/),
        b = Math.max(t.lastIndexOf('}'), t.lastIndexOf(']'));
      if (a >= 0 && b > a) {
        try {
          return JSON.parse(t.slice(a, b + 1));
        } catch (e2) {}
      }
      throw { code: 'invalid_json' };
    }
    function ask(prompt, o) {
      return send(prompt, o, false).then(function (t) {
        return { text: t, truncated: false };
      });
    }
    ask.json = function (prompt, o) {
      return send(prompt, o, true).then(parse);
    };
    ask.limits = function () {
      return Promise.resolve({ images: !!H.see });
    };
    if (H.ai)
      window.claude = {
        use: function (n) {
          return Promise.resolve(n === 'sample' ? ask : null);
        },
      };

    /* 这一页带来的词表：放进游戏的词库列表里（和「AI 出词库」存的是同一个地方），并且选中它 */
    document.addEventListener('DOMContentLoaded', function () {
      var G = window[H.hook],
        B = H.bank;
      if (!G || !G.SAVE || !B || typeof window.parseCustom !== 'function') return;
      try {
        var r = window.parseCustom(B.text),
          it = { id: B.id, name: B.name, desc: B.desc, t: Date.now() };
        if (Array.isArray(r)) {
          if (r.length < 8) return;
          it.words = r;
        } else {
          if (!r || !((r.words.length >= 6 || r.poems.length >= 3) && r.words.length + r.poems.length >= 6))
            return;
          it.words = r.words;
          it.poems = r.poems;
        }
        if (B.grade) it.grade = B.grade;
        var keep = 0,
          list = (G.SAVE.aiBanks || []).filter(function (b) {
            if (!b || b.id === it.id) return false;
            if (String(b.id).indexOf('wb') === 0) return ++keep <= 5;
            return true;
          });
        list.unshift(it);
        if (list.length > 30) list.length = 30;
        G.SAVE.aiBanks = list;
        G.SAVE.bank = it.id;
        try {
          window.localStorage.setItem(H.key, JSON.stringify(G.SAVE));
        } catch (x) {}
        if (G.show) G.show('home');
      } catch (e) {}
    });
  }
  /* 给游戏页面加的几条样式：在工作台里，AI 设置以工作台的为准，游戏自己那张填 Key 的表单就不用了 */
  var TIP_ON = '用的是工作台「设置 → AI 设置」里的 API，这里不用再填。要换模型或者 Key，到工作台里改。';
  var TIP_OFF =
    '在工作台里：到「设置 → AI 设置」填好一个 API，小游戏里带 AI 的功能就都能用，不用在这里再填一遍。';
  function shimCSS() {
    var note =
      'display:block;margin:10px 0 4px;padding:12px 14px;border:2.5px dashed rgba(42,37,64,.35);border-radius:14px;font-size:15px;line-height:1.6;color:#2a2540;background:rgba(255,255,255,.7)';
    return (
      '.wb-ai .set-card,.wb-ai [data-act="aiSave"]{display:none!important}' +
      '.wb-ai .opts:has(.set-card)::after{content:"' +
      TIP_ON +
      '";' +
      note +
      '}' +
      '.wb-noai .opts:has(.set-card)::before{content:"' +
      TIP_OFF +
      '";' +
      note +
      '}'
    );
  }
  /* 游戏页面：装上上面那段接线的代码，字体改成不挡页面（连不上字体服务器也照常打开） */
  function gameHTML(kind, p, env) {
    var g = GAMES[kind],
      html = env.game ? env.game(kind) : '';
    if (!html) return '';
    var bank = bankOf(kind, p),
      tag = '<' + 'script>',
      end = '<' + '/script>';
    var H = {
      hook: g.hook,
      key: g.key,
      host: !!env.host,
      ai: !!env.ai,
      see: !!env.aiSee,
      label: env.ai ? CW.str(env.aiLabel || '工作台的 API') : '',
      bank: bank.ok
        ? {
            id: 'wb' + hash(kind + bank.text),
            name: CW.str(env.title || '本课词表').slice(0, 14) || '本课词表',
            desc: '课件里带的' + (kind === 'word' ? '词表' : '题库'),
            grade: p.grade || '',
            text: bank.text,
          }
        : null,
    };
    html = html
      .replace(/<link rel="preconnect"[^>]*>\s*/g, '')
      .replace(
        /<link rel="stylesheet" href="(https:\/\/fonts\.[^"]+)">/,
        '<link rel="stylesheet" href="$1" media="print" onload="this.media=\'all\'">',
      );
    if (H.ai)
      html = html
        .replace('var DEMO = false; /*@DEMO@*/', 'var DEMO = true; /*@DEMO@*/')
        .replace(
          "function label() { return useHost() ? '' :",
          "function label() { return useHost() ? (window.WB_AI_LABEL || '') :",
        );
    var head =
      tag +
      '(' +
      shim.toString() +
      ')(' +
      JSON.stringify(H).replace(/</g, '\\u003c') +
      ');' +
      end +
      '<style>' +
      shimCSS() +
      '</style>';
    return html.indexOf('<head>') >= 0
      ? html.replace('<head>', function () {
          return '<head>' + head;
        })
      : head + html;
  }
  /* 外面这一头：游戏问什么，就拿 env.ai 去问，回答（和写到一半的字数）送回去 */
  function bridge(fr, env) {
    var ctl = {};
    function back(m) {
      try {
        fr.contentWindow.postMessage(m, '*');
      } catch (e) {}
    }
    function onMsg(e) {
      if (!fr.contentWindow || e.source !== fr.contentWindow) return;
      var d = e.data;
      if (!d || d.wb !== 1) return;
      if (d.stop) {
        if (ctl[d.stop]) {
          try {
            ctl[d.stop].abort();
          } catch (x) {}
          delete ctl[d.stop];
        }
        return;
      }
      var id = d.id;
      if (!env.ai) {
        back({ wbr: 1, id: id, ok: false, code: 'none' });
        return;
      }
      var ac = typeof AbortController !== 'undefined' ? new AbortController() : null,
        t0 = 0;
      if (ac) ctl[id] = ac;
      var done = function (m) {
        delete ctl[id];
        m.wbr = 1;
        m.id = id;
        back(m);
      };
      try {
        env
          .ai({
            prompt: CW.str(d.prompt).slice(0, 24000),
            images: CW.arr(d.images).slice(0, 4),
            json: !!d.json,
            quick: !!d.quick,
            signal: ac ? ac.signal : null,
            onText: function (full) {
              var now = Date.now();
              if (now - t0 < 180) return;
              t0 = now;
              back({ wbr: 1, id: id, part: String(full || '') });
            },
          })
          .then(
            function (txt) {
              done({ ok: true, text: String(txt || '') });
            },
            function (er) {
              done({ ok: false, code: (er && er.code) || 'http', msg: (er && (er.msg || er.message)) || '' });
            },
          );
      } catch (x2) {
        done({ ok: false, code: 'http', msg: String((x2 && x2.message) || x2) });
      }
    }
    window.addEventListener('message', onMsg);
    env.kill.push(function () {
      window.removeEventListener('message', onMsg);
      Object.keys(ctl).forEach(function (k) {
        try {
          ctl[k].abort();
        } catch (x) {}
      });
      ctl = {};
    });
  }
  function poster(host, kind, env) {
    var g = GAMES[kind],
      u = env.asset && env.asset(g.poster);
    var w = el(
      'div',
      'cw-game-po',
      u
        ? '<img src="' + E(u) + '" alt="" draggable="false">'
        : '<div class="cw-game-po0" style="background:' +
            g.bg +
            '"><b>' +
            E(g.name) +
            '</b><span>' +
            E(g.en) +
            '</span></div>',
      host,
    );
    return w;
  }
  function mount(kind) {
    return function (host, p, env) {
      var g = GAMES[kind],
        wrap = el('div', 'cw-game', '', host),
        fr = null;
      function start() {
        var html = gameHTML(kind, p, env);
        if (!html) {
          wrap.innerHTML = '';
          poster(wrap, kind, env);
          el(
            'div',
            'cw-game-tip',
            '<b>这个小游戏没有带上</b><span>在工作台里打开这份课件就能玩</span>',
            wrap,
          );
          return;
        }
        wrap.innerHTML = '';
        fr = el('iframe', 'cw-game-fr', null, wrap);
        fr.setAttribute('title', g.name);
        fr.setAttribute('allow', 'fullscreen; autoplay');
        bridge(fr, env);
        fr.srcdoc = html;
      }
      env.kill.push(function () {
        if (!fr) return;
        try {
          fr.contentWindow.speechSynthesis.cancel();
        } catch (e) {}
        try {
          fr.removeAttribute('srcdoc');
          fr.src = 'about:blank';
        } catch (e2) {}
        fr = null;
      });
      if (env.thumb) {
        poster(wrap, kind, env);
        return;
      }
      if (!env.edit) {
        start();
        return;
      }
      /* 编辑的时候：先放一张封面，说清楚这一页带了什么，点一下再把游戏跑起来 */
      var b = bankOf(kind, p),
        raw = CW.str(kind === 'word' ? p.words : p.items).trim();
      poster(wrap, kind, env);
      var info = b.ok
        ? '这一页带了 <b>' + b.n + ' ' + g.unit + '</b>，打开游戏就是用它开战'
        : raw
          ? '<em>只认出 ' +
            b.n +
            ' ' +
            g.unit +
            '，' +
            g.min +
            '</em>：现在会先用游戏自带的' +
            (kind === 'word' ? '词库' : '题库')
          : '没填' +
            (kind === 'word' ? '词表' : '题库') +
            '：用游戏自带的，也可以进游戏用「AI 出' +
            (kind === 'word' ? '词库' : '题库') +
            '」';
      var ai = env.ai
        ? '带 AI 的功能用工作台的 API：' + E(CW.str(env.aiLabel))
        : '工作台还没配置 API：对战、闯关照常玩，带 AI 的功能先用不了';
      el(
        'div',
        'cw-game-tip',
        '<button type="button" class="cw-game-go">' +
          CW.ICO.play +
          '<span>点这里试玩</span></button><p>' +
          info +
          '</p><p class="sub">' +
          ai +
          '</p>',
        wrap,
      );
      CW.on(env, wrap, 'click', function (e) {
        if (e.target.closest('.cw-game-go')) start();
      });
    };
  }

  CW.def('wordwar', {
    name: '单词大作战',
    sub: ['英语'],
    ico: '战',
    bare: true,
    desc: '企鹅队对海豹队的单词对战小游戏：双人同屏对战、单人闯关、错题复仇；这节课的单词可以直接带进去',
    ai: '{"words":"apple 苹果\\nbanana 香蕉\\nget up 起床","grade":"初中"}（把这节课的单词做成对战小游戏，一般放在最后当巩固：words 每行一个「单词 中文意思」，8–20 个，只写本课的词和短语；grade 写 小学 / 初中 / 高中）',
    fields: [
      {
        k: 'words',
        l: '本课词表（选填，至少 8 个）',
        t: 'area',
        rows: 12,
        ph: '每行一个：单词 中文\napple 苹果\nget up 起床\nfavourite adj. 最喜欢的',
        hint: '填了，打开游戏就是用这些词开战；不填，用游戏自带的词库（小学、初中、高中……），也可以进游戏点「AI 出词库」。',
      },
      {
        k: 'grade',
        l: '学段（AI 出故事、写记忆卡时按这个难度）',
        t: 'sel',
        opts: [
          ['', '不指定'],
          ['小学', '小学'],
          ['初中', '初中'],
          ['高中', '高中'],
        ],
      },
    ],
    presets: [
      {
        name: '冰屋单词大作战',
        desc: '双人对战、单人闯关、错题复仇；在这一页填上本课词表，打开就用它开战',
        title: '单词大作战',
        p: {},
      },
    ],
    norm: function (p) {
      return {
        words: Array.isArray(p.words) ? wordLines(p.words).join('\n') : CW.str(p.words, 6000),
        grade: /^(小学|初中|高中)$/.test(p.grade) ? p.grade : '',
      };
    },
    mount: mount('word'),
  });
  CW.def('cnwar', {
    name: '语文大作战',
    sub: ['语文'],
    ico: '战',
    bare: true,
    desc: '熊猫队对老虎队的语文对战小游戏：成语、错别字、古诗接龙，双人同屏对战、单人闯关；本课的词语可以直接带进去',
    ai: '{"items":"画蛇添足 比喻做了多余的事\\n守株待兔 比喻死守经验不知变通","grade":"小学"}（把这节课的词语、成语做成对战小游戏，一般放在最后当巩固：items 每行一个「词语 释义」，词语 2–8 个字，释义 20 字以内，8–20 个；不要写古诗；grade 写 小学 / 初中 / 高中）',
    fields: [
      {
        k: 'items',
        l: '本课题库（选填，至少 6 条）',
        t: 'area',
        rows: 12,
        ph: '每行一条：词语 释义\n画蛇添足 比喻做了多余的事\n再接再厉 一次又一次地继续努力 ×再接再励\n《春晓》孟浩然 春眠不觉晓，处处闻啼鸟。夜来风雨声，花落知多少。',
        hint: '词语后面可以用 × 写一个常见的错误写法，游戏会拿它出「找错别字」；古诗照「《诗题》作者 全文」写，原文请对照教材。不填就用游戏自带的题库。',
      },
      {
        k: 'grade',
        l: '学段（AI 出故事、写记忆卡时按这个难度）',
        t: 'sel',
        opts: [
          ['', '不指定'],
          ['小学', '小学'],
          ['初中', '初中'],
          ['高中', '高中'],
        ],
      },
    ],
    presets: [
      {
        name: '竹林语文大作战',
        desc: '成语、错别字、古诗接龙；在这一页填上本课题库，打开就用它开战',
        title: '语文大作战',
        p: {},
      },
    ],
    norm: function (p) {
      return {
        items: Array.isArray(p.items) ? hanLines(p.items).lines.join('\n') : CW.str(p.items, 8000),
        grade: /^(小学|初中|高中)$/.test(p.grade) ? p.grade : '',
      };
    },
    mount: mount('yuwen'),
  });

  CW.css = CW.css.concat([
    '.cw-game{position:absolute;inset:0;background:#10131c;overflow:hidden}',
    '.cw-game-fr{position:absolute;inset:0;width:100%;height:100%;border:0;display:block;background:#fff}',
    '.cw-game-po{position:absolute;inset:0}.cw-game-po img{width:100%;height:100%;object-fit:cover;display:block}',
    '.cw-game-po0{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;color:#fff;text-shadow:0 4px 0 rgba(0,0,0,.25)}.cw-game-po0 b{font-size:120px;font-weight:800;letter-spacing:6px}.cw-game-po0 span{font-size:38px;margin-top:10px;opacity:.92}',
    '.cw-game-tip{position:absolute;left:50%;bottom:54px;transform:translateX(-50%);min-width:640px;max-width:1100px;padding:26px 34px 22px;border-radius:26px;background:rgba(255,255,255,.95);box-shadow:0 20px 60px rgba(0,0,0,.28);text-align:center;font-size:22px;color:#333}',
    '.cw-game-tip p{margin:14px 0 0}.cw-game-tip p.sub{margin-top:6px;font-size:18px;color:#7a7a77}.cw-game-tip b{color:#171717}.cw-game-tip em{font-style:normal;color:#d93a2f;font-weight:700}.cw-game-tip>b{display:block;font-size:26px}.cw-game-tip>span{display:block;margin-top:6px;color:#7a7a77}',
    '.cw-stage .cw-game-go{display:inline-flex;align-items:center;gap:12px;height:68px;padding:0 38px;border-radius:34px;background:#171717;color:#fff;font-size:26px;font-weight:700;box-shadow:0 8px 22px rgba(0,0,0,.22)}.cw-game-go svg{width:26px;height:26px}',
  ]);
});
