import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 语文、英语：古诗词意境、生字笔顺、课文结构图、单词卡、情景对话、跟读
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el,
    each = function (l, f) {
      Array.prototype.forEach.call(l, f);
    };
  function rng(seed) {
    var s = (seed | 0) % 2147483647;
    if (s <= 0) s += 2147483646;
    return function () {
      s = (s * 16807) % 2147483647;
      return (s - 1) / 2147483646;
    };
  }
  function rgba(hex, a) {
    var n = parseInt(hex.slice(1), 16);
    return 'rgba(' + (n >> 16) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function QS(p) {
    return CW.arr(p.qs).slice(0, 8);
  }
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
  /* 说一句话，说完（或者一直等不到结束信号）就往下走 */
  CW.sayThen = function (env, o, next) {
    var done = false,
      fin = function () {
        if (done) return;
        done = true;
        next();
      };
    o.end = fin;
    CW.speak(env, o);
    if (!(o.audio && env.asset(o.audio)))
      CW.after(env, 2600 + CW.str(o.text).length * (o.lang === 'en' ? 150 : 620), fin);
  };

  /* ---------- 水墨背景：没有配图的时候，按季节色调现画一张远山 ---------- */
  var TONE = {
    spring: { n: '春', sky: ['#f6f3e6', '#e3ecd4'], ink: [86, 122, 84], sun: '#f4b9a2', dot: '#e58aa0' },
    summer: { n: '夏', sky: ['#eef5ee', '#cfe5dc'], ink: [46, 110, 98], sun: '#f7dc9a', dot: '#58b08a' },
    autumn: { n: '秋', sky: ['#f8f0df', '#efd6b2'], ink: [146, 98, 58], sun: '#ee8a5c', dot: '#d2622f' },
    winter: { n: '冬', sky: ['#f3f4f5', '#dde3e8'], ink: [92, 104, 120], sun: '#f4f1e8', dot: '#ffffff' },
    night: { n: '夜', sky: ['#18213a', '#3a4a70'], ink: [14, 20, 40], sun: '#f7f0cf', dot: '#f7f0cf' },
    dusk: { n: '暮', sky: ['#f6dcb6', '#eaa27c'], ink: [96, 58, 62], sun: '#e9573a', dot: '#7c3f3f' },
  };
  CW.ink = function (g, W, H, tone, seed) {
    var T = TONE[tone] || TONE.spring,
      R = rng(seed || 1),
      i,
      x,
      c = T.ink.join(','),
      nt = tone === 'night';
    var sky = g.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, T.sky[0]);
    sky.addColorStop(1, T.sky[1]);
    g.fillStyle = sky;
    g.fillRect(0, 0, W, H);
    var sx = W * (0.13 + R() * 0.34),
      sy = H * (tone === 'dusk' ? 0.34 + R() * 0.1 : 0.16 + R() * 0.13),
      sr = H * 0.068;
    var gl = g.createRadialGradient(sx, sy, sr * 0.5, sx, sy, sr * 4.6);
    gl.addColorStop(0, rgba(T.sun, 0.55));
    gl.addColorStop(1, rgba(T.sun, 0));
    g.fillStyle = gl;
    g.fillRect(0, 0, W, H);
    g.fillStyle = T.sun;
    g.beginPath();
    g.arc(sx, sy, sr, 0, 6.2832);
    g.fill();
    if (nt) {
      g.fillStyle = '#fff';
      for (i = 0; i < 80; i++) {
        g.globalAlpha = 0.2 + R() * 0.7;
        g.beginPath();
        g.arc(R() * W, R() * H * 0.5, 0.7 + R() * 1.5, 0, 6.2832);
        g.fill();
      }
      g.globalAlpha = 1;
    }
    if (!nt && tone !== 'winter') {
      var bx = W * (0.3 + R() * 0.25),
        by = H * (0.17 + R() * 0.12),
        nb = 3 + Math.floor(R() * 4);
      g.strokeStyle = 'rgba(' + c + ',.75)';
      g.lineWidth = 2.4;
      g.lineCap = 'round';
      for (i = 0; i < nb; i++) {
        var qx = bx + (R() - 0.5) * 230,
          qy = by + (R() - 0.5) * 90,
          s = 9 + R() * 8;
        g.beginPath();
        g.moveTo(qx - s, qy - s * 0.3);
        g.quadraticCurveTo(qx - s * 0.4, qy - s * 0.75, qx, qy);
        g.quadraticCurveTo(qx + s * 0.4, qy - s * 0.75, qx + s, qy - s * 0.3);
        g.stroke();
      }
    }
    for (i = 0; i < 4; i++) {
      var base = H * (0.47 + i * 0.12),
        amp = H * (0.2 - i * 0.03),
        p1 = R() * 6.28,
        p2 = R() * 6.28,
        p3 = R() * 6.28,
        f1 = 0.8 + R() * 0.8,
        f2 = 2 + R() * 1.6,
        f3 = 5 + R() * 5,
        al = nt ? 0.5 + i * 0.16 : 0.13 + i * 0.16;
      g.beginPath();
      g.moveTo(0, H);
      for (x = 0; x <= W; x += 6) {
        var u = x / W;
        g.lineTo(
          x,
          base -
            amp *
              (0.6 * Math.sin(u * f1 * 6.28 + p1) +
                0.28 * Math.sin(u * f2 * 6.28 + p2) +
                0.09 * Math.sin(u * f3 * 6.28 + p3) +
                0.3),
        );
      }
      g.lineTo(W, H);
      g.closePath();
      var mg = g.createLinearGradient(0, base - amp * 1.2, 0, base + H * 0.16);
      mg.addColorStop(0, 'rgba(' + c + ',' + al + ')');
      mg.addColorStop(1, 'rgba(' + c + ',' + al * 0.1 + ')');
      g.fillStyle = mg;
      g.fill();
    }
    for (i = 0; i < 16; i++) {
      g.fillStyle = 'rgba(' + (nt ? '200,210,235' : c) + ',' + (0.05 + R() * 0.09) + ')';
      g.fillRect(R() * W, H * (0.86 + R() * 0.13), 60 + R() * 300, 2 + R() * 2);
    }
    if (tone === 'winter' || tone === 'dusk' || R() < 0.5) {
      var ox = W * (0.2 + R() * 0.3),
        oy = H * 0.9,
        k = 1.15;
      g.fillStyle = 'rgba(' + (nt ? '10,14,28' : c) + ',.86)';
      g.beginPath();
      g.moveTo(ox - 60 * k, oy - 6 * k);
      g.quadraticCurveTo(ox, oy + 16 * k, ox + 62 * k, oy - 8 * k);
      g.lineTo(ox + 44 * k, oy + 5 * k);
      g.lineTo(ox - 44 * k, oy + 5 * k);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(ox - 14 * k, oy - 2 * k);
      g.lineTo(ox - 6 * k, oy - 26 * k);
      g.lineTo(ox + 4 * k, oy - 2 * k);
      g.closePath();
      g.fill();
      g.beginPath();
      g.moveTo(ox - 20 * k, oy - 25 * k);
      g.lineTo(ox - 6 * k, oy - 35 * k);
      g.lineTo(ox + 9 * k, oy - 25 * k);
      g.closePath();
      g.fill();
      g.strokeStyle = g.fillStyle;
      g.lineWidth = 1.6;
      g.beginPath();
      g.moveTo(ox - 2 * k, oy - 18 * k);
      g.lineTo(ox + 56 * k, oy - 42 * k);
      g.stroke();
      g.lineWidth = 0.9;
      g.beginPath();
      g.moveTo(ox + 56 * k, oy - 42 * k);
      g.lineTo(ox + 60 * k, oy + 8 * k);
      g.stroke();
    }
    var np = tone === 'winter' ? 190 : tone === 'spring' ? 46 : tone === 'autumn' ? 34 : 0;
    for (i = 0; i < np; i++) {
      var px = R() * W,
        py = R() * H,
        pr = tone === 'winter' ? 1.4 + R() * 3 : 3 + R() * 4;
      g.save();
      g.translate(px, py);
      g.rotate(R() * 3.14);
      g.globalAlpha = 0.45 + R() * 0.5;
      g.fillStyle = T.dot;
      g.beginPath();
      if (tone === 'winter') g.arc(0, 0, pr, 0, 6.2832);
      else g.ellipse(0, 0, pr * 1.5, pr * 0.8, 0, 0, 6.2832);
      g.fill();
      g.restore();
    }
    var vg = g.createRadialGradient(W / 2, H / 2, H * 0.45, W / 2, H / 2, H * 1.05);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,' + (nt ? 0.35 : 0.1) + ')');
    g.fillStyle = vg;
    g.fillRect(0, 0, W, H);
  };
  /* ---------- 语文：古诗词意境 ---------- */
  function normLine(l) {
    l = typeof l === 'string' ? { t: l } : l || {};
    return {
      t: CW.str(l.t || l.text, 60).trim(),
      note: CW.str(l.note || l.cn, 400),
      img: CW.str(l.img),
      audio: CW.str(l.audio),
      video: CW.str(l.video),
      imgPrompt: CW.str(l.imgPrompt, 600),
      videoPrompt: CW.str(l.videoPrompt, 600),
      ai: !!l.ai,
    };
  }
  CW.def('poem', {
    name: '古诗词意境',
    sub: ['语文'],
    ico: '诗',
    bare: true,
    desc: '意境图缓缓推拉，配乐朗诵；逐句讲解，当堂背诵',
    imgStyle: '中国水墨淡彩画，意境悠远，大面积留白，画面里不要出现任何文字和印章',
    imgSize: '16:9',
    ai: '{"author":"作者","dynasty":"朝代","tone":"spring / summer / autumn / winter / night / dusk 选一个最贴近意境的","lines":[{"t":"一句诗（一联拆成两句写）","note":"这一句的意思","imgPrompt":"这一句的画面描述"}],"about":"背景或主旨，一两句话","qs":[{"q":"赏析问题","a":"参考答案"}]}（诗题写在这一页的 title 里；原文必须和教材一致，一个字都不能错；拿不准的诗不要写）',
    fields: [
      { k: 'author', l: '作者', t: 'text' },
      { k: 'dynasty', l: '朝代', t: 'text' },
      {
        k: 'tone',
        l: '意境色调（没有配图时，按这个画水墨背景）',
        t: 'sel',
        opts: Object.keys(TONE).map(function (k) {
          return [k, TONE[k].n];
        }),
      },
      {
        k: 'lines',
        l: '诗句',
        t: 'list',
        row: 't',
        add: '加一句',
        max: 24,
        of: [
          { k: 't', l: '诗句', t: 'text' },
          { k: 'note', l: '这一句的意思', t: 'area', rows: 2 },
          {
            k: 'img',
            l: '意境图（不放就沿用上一句的）',
            t: 'img',
            alt: function (o) {
              return '古诗「' + o.t + '」描绘的画面';
            },
          },
          { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 2 },
          { k: 'audio', l: '朗诵（不放就用浏览器朗读）', t: 'audio', say: 't', lang: 'zh', slow: 1 },
          { k: 'video', l: '这一句的短视频（选填，关键句才需要）', t: 'video', frame: 'img' },
        ],
      },
      { k: 'bgm', l: '配乐（可选，请使用已获授权的音频）', t: 'audio' },
      { k: 'about', l: '背景 / 主旨', t: 'area', rows: 3 },
      { k: 'qs', l: '赏析问题', t: 'list', row: 'q', add: '加一个问题', of: QF.of },
    ],
    presets: [
      {
        name: '《春晓》',
        desc: '水墨意境 + 配乐朗诵 + 背诵',
        title: '春晓',
        p: {
          author: '孟浩然',
          dynasty: '唐',
          tone: 'spring',
          lines: [
            { t: '春眠不觉晓，', note: '春夜睡得香甜，不知不觉天就亮了。' },
            { t: '处处闻啼鸟。', note: '醒来到处都能听见鸟儿的鸣叫。' },
            { t: '夜来风雨声，', note: '想起昨天夜里的风声雨声。' },
            { t: '花落知多少。', note: '不知道花儿被吹落了多少。' },
          ],
          about: '全诗没有一句直接写春天的景色，却让人处处感到春意。语言平易自然，回味无穷。',
          qs: [
            {
              q: '诗里没有直接描写春天的景色，诗人是从哪个角度写春的？',
              a: '从听觉写：鸟鸣声、风雨声，再由听到的声音想到看不见的落花——以声写春。',
            },
            { q: '「花落知多少」流露出诗人怎样的感情？', a: '对春天的喜爱，以及对花落春去的惋惜。' },
          ],
        },
      },
    ],
    norm: function (p) {
      var lines = CW.arr(typeof p.lines === 'string' ? p.lines.split(/\n+/) : p.lines)
        .map(normLine)
        .filter(function (l) {
          return l.t;
        })
        .slice(0, 24);
      return {
        author: CW.str(p.author, 20),
        dynasty: CW.str(p.dynasty, 10).replace(/[〔〕\[\]【】（）()代朝]/g, ''),
        tone: TONE[p.tone] ? p.tone : 'spring',
        lines: lines,
        bgm: CW.str(p.bgm),
        taudio: CW.str(p.taudio),
        music: p.music !== false,
        about: CW.str(p.about, 800),
        qs: QS(p),
      };
    },
    mount: function (host, p, env) {
      var n = p.lines.length,
        st = { mode: 'view', i: -1, play: false, music: p.music, note: true, tok: 0 },
        long = 5;
      if (!n) {
        host.innerHTML = '<div class="cw-empty" style="padding-top:340px">还没有诗句</div>';
        return;
      }
      p.lines.forEach(function (l) {
        long = Math.max(long, l.t.length);
      });
      var fs = Math.min(
        n <= 4 ? 70 : n <= 8 ? 56 : n <= 12 ? 46 : n <= 16 ? 40 : 34,
        Math.floor(632 / (long * 1.19)),
      );
      var w = el(
        'div',
        'cw-poem m-view',
        '<div class="cw-poem-l"></div><div class="cw-poem-l"></div><div class="cw-poem-paper"><div class="cw-poem-txt" style="font-size:' +
          fs +
          'px"></div></div><div class="cw-poem-note"></div><div class="cw-poem-bar"></div><div class="cw-poem-side cw-scroll"></div>',
        host,
      );
      var layers = w.querySelectorAll('.cw-poem-l'),
        txt = w.querySelector('.cw-poem-txt'),
        noteEl = w.querySelector('.cw-poem-note'),
        bar = w.querySelector('.cw-poem-bar'),
        side = w.querySelector('.cw-poem-side'),
        top = 0;
      txt.innerHTML =
        '<div class="cw-poem-h"><b>' +
        E(env.title || '') +
        '</b>' +
        (p.author
          ? '<span>' +
            (p.dynasty ? '〔' + E(p.dynasty) + '〕' : '') +
            E(p.author) +
            '</span><em>' +
            E(p.author.charAt(0)) +
            '</em>'
          : '') +
        '</div>' +
        p.lines
          .map(function (l, i) {
            var k = 0;
            return (
              '<div class="cw-poem-ln" data-i="' +
              i +
              '">' +
              l.t
                .split('')
                .map(function (c) {
                  var pu = /[，。、；：？！,.;:?!「」『』《》·—…\s]/.test(c);
                  return (
                    '<i' +
                    (pu ? ' class="pu"' : '') +
                    ' style="transition-delay:' +
                    ((pu ? k : k++) * 0.17).toFixed(2) +
                    's">' +
                    E(c) +
                    '</i>'
                  );
                })
                .join('') +
              '</div>'
            );
          })
          .join('');
      var lns = txt.querySelectorAll('.cw-poem-ln');
      noteEl.style.maxWidth =
        Math.max(430, 1600 - w.querySelector('.cw-poem-paper').offsetWidth - 170) + 'px';
      side.innerHTML =
        '<div class="cw-ptitle">赏析</div>' +
        (p.about ? '<div class="cw-poem-about">' + CW.rich(p.about) + '</div>' : '');
      CW.qa(side, p.qs);
      function media(i) {
        var j, ln, v, im;
        for (j = i; j >= 0; j--) {
          ln = p.lines[j];
          v = j === i && ln.video ? env.asset(ln.video) : '';
          im = ln.img ? env.asset(ln.img) : '';
          if (v || im) return { v: v, im: im, ai: ln.ai };
        }
        for (j = 0; j < n; j++) {
          ln = p.lines[j];
          im = ln.img ? env.asset(ln.img) : '';
          if (im) return { im: im, ai: ln.ai };
        }
        return null;
      }
      function bg(i) {
        var L = layers[(top = 1 - top)],
          m = media(i),
          inner;
        if (L._cv) {
          var k = env.cvs.indexOf(L._cv);
          if (k >= 0) env.cvs.splice(k, 1);
          L._cv = null;
        }
        L.innerHTML = '';
        if (m && m.v) {
          inner = el('video', 'kb', null, L);
          inner.muted = true;
          inner.loop = true;
          inner.setAttribute('playsinline', '');
          inner.src = m.v;
          var pr = inner.play();
          if (pr && pr.catch) pr.catch(function () {});
        } else if (m) {
          inner = el('img', 'kb', null, L);
          inner.draggable = false;
          inner.src = m.im;
        } else {
          var cv = CW.canvas(L, 1600, 900, env);
          cv.el.className = 'cw-cv kb';
          cv.draw = function (g, W, H) {
            CW.ink(g, W, H, p.tone, (i + 2) * 7919 + n);
          };
          cv.paint();
          L._cv = cv;
          inner = cv.el;
        }
        if (m && m.ai) el('span', 'cw-ai', (m.v ? '' : '示意图 · ') + 'AI 生成', L);
        if (!(m && m.v))
          inner.style.animation =
            'cwKb' + (((i + 4) % 3) + 1) + ' ' + (st.play ? 15 : 24) + 's ease-out forwards';
        layers[0].classList.toggle('on', top === 0);
        layers[1].classList.toggle('on', top === 1);
      }
      function cur(i) {
        st.i = i;
        each(lns, function (e, k) {
          e.classList.toggle('cur', k === i);
        });
        var ln = p.lines[i];
        noteEl.innerHTML =
          ln && ln.note && st.note && st.mode !== 'rec' ? '<b>' + E(ln.t) + '</b>' + CW.rich(ln.note) : '';
        noteEl.style.display = noteEl.innerHTML ? '' : 'none';
        bg(i);
      }
      var bgmA = null;
      function music(on) {
        var u = p.bgm ? env.asset(p.bgm) : '';
        if (u) {
          if (on) {
            if (!bgmA) {
              bgmA = new Audio(u);
              bgmA.loop = true;
              bgmA.volume = 0.32;
            }
            var pr = bgmA.play();
            if (pr && pr.catch) pr.catch(function () {});
          } else if (bgmA) bgmA.pause();
        }
      }
      CW.own(env, function () {
        if (bgmA)
          try {
            bgmA.pause();
          } catch (e) {}
      });
      function stop() {
        st.tok++;
        st.play = false;
        CW.hush(env);
        w.classList.remove('playing');
        music(false);
        ui();
      }
      function play() {
        if (st.play) {
          stop();
          return;
        }
        var tok = ++st.tok;
        st.play = true;
        w.classList.add('playing');
        each(lns, function (e) {
          e.classList.remove('in');
        });
        music(st.music);
        ui();
        cur(-1);
        function line(i) {
          if (tok !== st.tok) return;
          if (i >= n) {
            CW.after(env, 1800, function () {
              if (tok !== st.tok) return;
              st.play = false;
              w.classList.remove('playing');
              each(lns, function (e) {
                e.classList.remove('cur');
              });
              st.i = -1;
              noteEl.style.display = 'none';
              ui();
              CW.after(env, 2600, function () {
                if (!st.play && tok === st.tok) music(false);
              });
            });
            return;
          }
          cur(i);
          lns[i].classList.add('in');
          var ln = p.lines[i],
            t0 = Date.now();
          CW.sayThen(env, { text: ln.t, lang: 'zh', audio: ln.audio, rate: 0.78 }, function () {
            if (tok !== st.tok) return;
            CW.after(env, Math.max(900, 1500 + ln.t.length * 300 - (Date.now() - t0)), function () {
              line(i + 1);
            });
          });
        }
        CW.after(env, 800, function () {
          if (tok !== st.tok) return;
          CW.sayThen(
            env,
            {
              text: (env.title || '') + '。' + (p.dynasty ? p.dynasty + '，' : '') + p.author,
              lang: 'zh',
              audio: p.taudio,
              rate: 0.8,
            },
            function () {
              if (tok !== st.tok) return;
              CW.after(env, 700, function () {
                line(0);
              });
            },
          );
        });
      }
      function pick(i) {
        cur(i);
        CW.speak(env, { text: p.lines[i].t, lang: 'zh', audio: p.lines[i].audio, rate: 0.8 });
      }
      function setMode(v) {
        if (st.play) {
          st.tok++;
          st.play = false;
          CW.hush(env);
          music(false);
        }
        st.mode = v;
        w.className = 'cw-poem m-' + v;
        each(lns, function (e) {
          e.classList.remove('show');
          e.classList.remove('in');
        });
        if (v === 'line') cur(0);
        else cur(-1);
        ui();
      }
      function ui() {
        bar.innerHTML = '';
        CW.seg(
          bar,
          [
            ['view', '欣赏'],
            ['line', '逐句'],
            ['rec', '背诵'],
          ],
          st.mode,
          setMode,
        );
        if (st.mode === 'view')
          CW.btn(
            bar,
            (st.play ? CW.ICO.pause : CW.ICO.play) + '<span>' + (st.play ? '停下' : '配乐朗诵') + '</span>',
            play,
            'pri',
          );
        if (st.mode === 'line') {
          CW.btn(
            bar,
            CW.ICO.prev,
            function () {
              pick(Math.max(0, st.i - 1));
            },
            'sm',
          );
          CW.btn(
            bar,
            CW.ICO.next,
            function () {
              pick(Math.min(n - 1, st.i + 1));
            },
            'sm',
          );
          CW.btn(bar, CW.ICO.sound + '<span>读这一句</span>', function () {
            pick(Math.max(0, st.i));
          });
        }
        if (st.mode === 'rec') {
          CW.btn(bar, '全部显示', function () {
            each(lns, function (e) {
              e.classList.add('show');
            });
          });
          CW.btn(bar, CW.ICO.reset + '<span>再来一次</span>', function () {
            each(lns, function (e) {
              e.classList.remove('show');
            });
          });
        }
        CW.btn(
          bar,
          '配乐',
          function (b) {
            st.music = !st.music;
            b.classList.toggle('on', st.music);
            music(st.music);
          },
          'sm' + (st.music ? ' on' : ''),
        );
        if (
          p.lines.some(function (l) {
            return l.note;
          }) &&
          st.mode !== 'rec'
        )
          CW.btn(
            bar,
            '译文',
            function (b) {
              st.note = !st.note;
              b.classList.toggle('on', st.note);
              var ln = p.lines[st.i];
              noteEl.innerHTML = ln && ln.note && st.note ? '<b>' + E(ln.t) + '</b>' + CW.rich(ln.note) : '';
              noteEl.style.display = noteEl.innerHTML ? '' : 'none';
            },
            'sm' + (st.note ? ' on' : ''),
          );
        if (p.about || p.qs.length)
          CW.btn(
            bar,
            '赏析',
            function (b) {
              b.classList.toggle('on', side.classList.toggle('on'));
            },
            'sm' + (side.classList.contains('on') ? ' on' : ''),
          );
      }
      CW.on(env, txt, 'click', function (e) {
        var ln = e.target.closest('.cw-poem-ln');
        if (!ln) return;
        var i = +ln.getAttribute('data-i');
        if (st.mode === 'rec') ln.classList.toggle('show');
        else {
          if (st.mode !== 'line') setMode('line');
          pick(i);
        }
      });
      cur(-1);
      ui();
    },
  });

  /* ---------- 语文：生字笔顺 ---------- */
  /* D = { strokes: [SVG 路径], medians: [[x, y]…] }，1024 的格子、y 轴朝上。o = { n 已写完几笔, t 第 n+1 笔写到哪（0–1）, ghost 底色, hi 标红第几笔, c 墨色 } */
  function hzPaths(D) {
    if (!D._p)
      Object.defineProperty(D, '_p', {
        value: D.strokes.map(function (s) {
          return new Path2D(s);
        }),
        enumerable: false,
      });
    return D._p;
  }
  function plen(m) {
    var s = 0;
    for (var i = 1; i < m.length; i++) s += Math.hypot(m[i][0] - m[i - 1][0], m[i][1] - m[i - 1][1]);
    return s;
  }
  CW.hzDraw = function (g, D, x, y, size, o) {
    var k = size / 1024,
      P = hzPaths(D);
    o = o || {};
    g.save();
    g.translate(x, y + 900 * k);
    g.scale(k, -k);
    P.forEach(function (path, i) {
      if (o.ghost) {
        g.fillStyle = o.ghost;
        g.fill(path);
      }
      if (i < o.n) {
        g.fillStyle = o.hi === i ? '#e5483b' : o.c || '#1c1c1c';
        g.fill(path);
      } else if (i === o.n && o.t > 0) {
        var m = D.medians[i],
          L = plen(m) * Math.min(1, o.t),
          acc = 0;
        g.save();
        g.clip(path);
        g.beginPath();
        g.moveTo(m[0][0], m[0][1]);
        for (var j = 1; j < m.length; j++) {
          var seg = Math.hypot(m[j][0] - m[j - 1][0], m[j][1] - m[j - 1][1]);
          if (acc + seg >= L) {
            var r = (L - acc) / (seg || 1);
            g.lineTo(m[j - 1][0] + (m[j][0] - m[j - 1][0]) * r, m[j - 1][1] + (m[j][1] - m[j - 1][1]) * r);
            break;
          }
          g.lineTo(m[j][0], m[j][1]);
          acc += seg;
        }
        g.lineWidth = 210;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        g.strokeStyle = '#e5483b';
        g.stroke();
        g.restore();
      }
    });
    g.restore();
  };
  function tian(g, s, r) {
    g.save();
    g.fillStyle = '#fffdfa';
    CW.G.rr(g, 2, 2, s - 4, s - 4, r || 18);
    g.fill();
    g.strokeStyle = '#e0574a';
    g.lineWidth = 3.5;
    g.stroke();
    g.setLineDash([9, 8]);
    g.lineWidth = 1.6;
    g.strokeStyle = '#f0a79f';
    g.beginPath();
    g.moveTo(s / 2, 6);
    g.lineTo(s / 2, s - 6);
    g.moveTo(6, s / 2);
    g.lineTo(s - 6, s / 2);
    g.stroke();
    g.restore();
  }
  function normChar(x) {
    x = typeof x === 'string' ? { c: x } : x || {};
    var c = Array.from(CW.str(x.c || x.char).trim())[0] || '';
    return {
      c: c,
      py: CW.str(x.py || x.pinyin, 20),
      rad: CW.str(x.rad || x.radical, 6),
      struct: CW.str(x.struct, 12),
      words: CW.lines(typeof x.words === 'string' ? x.words.replace(/[、,，;；]/g, '\n') : x.words).slice(
        0,
        6,
      ),
      tip: CW.str(x.tip, 160),
    };
  }
  CW.def('hanzi', {
    name: '生字笔顺',
    sub: ['语文'],
    ico: '字',
    desc: '田字格里一笔一笔写，学生还能上来描红',
    ai: '{"chars":[{"c":"晓","py":"xiǎo","rad":"日","struct":"左右结构","words":["春晓","知晓","家喻户晓"],"tip":"书写要点，一句话"}]}（3–8 个本课要求会写的字；拼音带声调；笔顺由程序取标准数据，不用写）',
    fields: [
      {
        k: 'chars',
        l: '生字',
        t: 'list',
        row: 'c',
        add: '加一个字',
        max: 16,
        of: [
          { k: 'c', l: '字', t: 'text' },
          { k: 'py', l: '拼音', t: 'text' },
          { k: 'rad', l: '部首', t: 'text' },
          { k: 'struct', l: '结构', t: 'text', ph: '如：左右结构' },
          { k: 'words', l: '组词（一行一个）', t: 'lines' },
          { k: 'tip', l: '书写提示', t: 'text' },
        ],
      },
    ],
    presets: [
      {
        name: '《春晓》的生字',
        desc: '笔顺动画、分解、描红',
        title: '《春晓》生字',
        p: {
          chars: [
            {
              c: '眠',
              py: 'mián',
              rad: '目',
              struct: '左右结构',
              words: ['睡眠', '冬眠', '失眠'],
              tip: '左边是「目」不是「日」，右边「民」的最后一笔是斜钩。',
            },
            {
              c: '晓',
              py: 'xiǎo',
              rad: '日',
              struct: '左右结构',
              words: ['春晓', '知晓', '家喻户晓'],
              tip: '左窄右宽，右上角不要多加一点。',
            },
            {
              c: '闻',
              py: 'wén',
              rad: '门',
              struct: '半包围结构',
              words: ['新闻', '见闻', '闻名'],
              tip: '先写「门」再写里面的「耳」。',
            },
            {
              c: '啼',
              py: 'tí',
              rad: '口',
              struct: '左右结构',
              words: ['啼叫', '啼哭'],
              tip: '「口」字旁写得小一些，靠上。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var cs = (typeof p.chars === 'string' ? Array.from(p.chars.replace(/[\s,，、]/g, '')) : CW.arr(p.chars))
        .map(normChar)
        .filter(function (x) {
          return x.c;
        })
        .slice(0, 16);
      return { chars: cs };
    },
    mount: function (host, p, env) {
      if (!p.chars.length) {
        host.innerHTML = '<div class="cw-empty">还没有生字</div>';
        return;
      }
      var S0 = 596,
        PAD = 40,
        K = (S0 - PAD * 2) / 1024,
        st = {
          i: 0,
          D: null,
          n: 0,
          t: 0,
          mode: 'idle',
          spd: 1,
          wait: 0,
          ink: [],
          cur: null,
          fails: 0,
          miss: 0,
          load: 0,
        };
      var w = el(
        'div',
        'cw-hz',
        '<div class="cw-hz-list cw-scroll"></div><div class="cw-panel cw-hz-main"><div class="cw-hz-cv"></div><div class="cw-hz-msg"></div><div class="cw-row cw-hz-ctl"></div></div><div class="cw-col cw-hz-side"></div>',
        host,
      );
      var list = w.querySelector('.cw-hz-list'),
        msg = w.querySelector('.cw-hz-msg'),
        ctl = w.querySelector('.cw-hz-ctl'),
        sideEl = w.querySelector('.cw-hz-side');
      var cv = CW.canvas(w.querySelector('.cw-hz-cv'), S0, S0, env),
        pI = CW.panel(sideEl, '这个字'),
        pS = CW.panel(sideEl, '笔顺分解', 'cw-fill'),
        strip = null;
      list.innerHTML = p.chars
        .map(function (x, i) {
          return (
            '<button type="button" data-i="' +
            i +
            '"><b>' +
            E(x.c) +
            '</b><span>' +
            E(x.py) +
            '</span></button>'
          );
        })
        .join('');
      function total() {
        return st.D ? st.D.strokes.length : 0;
      }
      cv.draw = function (g) {
        tian(g, S0, 26);
        var x = p.chars[st.i];
        if (st.D)
          CW.hzDraw(g, st.D, PAD, PAD, S0 - PAD * 2, {
            n: st.n,
            t: st.t,
            ghost: st.mode === 'idle' ? null : '#e7e4de',
            hi: st.mode === 'one' || st.mode === 'pause' ? st.n - 1 : -1,
          });
        else if (st.load !== 1)
          CW.G.text(g, x.c, S0 / 2, S0 / 2 + 16, {
            size: 400,
            font: CW.KAI,
            align: 'center',
            base: 'middle',
            c: st.mode === 'trace' ? '#e3e0da' : '#1c1c1c',
          });
        g.save();
        g.strokeStyle = '#1c1c1c';
        g.lineWidth = 15;
        g.lineCap = 'round';
        g.lineJoin = 'round';
        st.ink.concat(st.cur ? [st.cur] : []).forEach(function (s) {
          if (s.length < 2) return;
          g.beginPath();
          g.moveTo(s[0].x, s[0].y);
          for (var j = 1; j < s.length; j++) g.lineTo(s[j].x, s[j].y);
          g.stroke();
        });
        g.restore();
      };
      function say(t, c) {
        msg.className = 'cw-hz-msg' + (c ? ' ' + c : '');
        msg.innerHTML = t || '&nbsp;';
      }
      function stripDraw() {
        pS.innerHTML = '';
        strip = null;
        var D = st.D;
        if (!D) {
          pS.innerHTML =
            '<div class="cw-hz-no">' +
            (st.load === 1
              ? '正在取笔顺数据…'
              : '没有取到「' +
                E(p.chars[st.i].c) +
                '」的笔顺数据。<br>联网以后在编辑器里点「取笔顺数据」，取到一次就存下来了。<br>现在可以先用「描红」在字上练。') +
            '</div>';
          return;
        }
        var N = D.strokes.length,
          bw = pS.clientWidth || 380,
          bh = Math.max(150, pS.clientHeight || 300),
          cols = 5,
          cell = 0,
          rows = 0;
        for (cols = 4; cols <= 9; cols++) {
          cell = Math.floor(bw / cols);
          rows = Math.ceil(N / cols);
          if (rows * cell <= bh) break;
        }
        if (cols > 9) {
          cols = 9;
          cell = Math.floor(bw / cols);
          rows = Math.ceil(N / cols);
        }
        strip = CW.canvas(pS, cols * cell, rows * cell, env);
        strip.draw = function (g) {
          for (var i = 0; i < N; i++) {
            var x = (i % cols) * cell,
              y = Math.floor(i / cols) * cell,
              on = st.mode !== 'idle' && st.mode !== 'trace' && i === st.n - 1;
            g.save();
            g.translate(x + 3, y + 3);
            g.fillStyle = on ? '#fdecea' : '#f6f6f5';
            CW.G.rr(g, 0, 0, cell - 6, cell - 6, 10);
            g.fill();
            CW.hzDraw(g, D, 6, 6, cell - 18, { n: i + 1, hi: i, ghost: null, c: '#8f8f8b' });
            g.restore();
            CW.G.text(g, String(i + 1), x + 9, y + 20, { size: 13, c: '#9a9a97', bold: 1 });
          }
        };
        strip.paint();
        strip.el.style.cursor = 'pointer';
        strip.el.onclick = function (e) {
          var q = strip.pos(e),
            i = Math.floor(q.y / cell) * cols + Math.floor(q.x / cell);
          if (i >= 0 && i < N) {
            st.mode = 'pause';
            st.n = i + 1;
            st.t = 0;
            st.ink = [];
            say('第 ' + (i + 1) + ' 笔');
            paint();
            btns();
          }
        };
      }
      function paint() {
        cv.paint();
        if (strip) strip.paint();
      }
      function info() {
        var x = p.chars[st.i],
          N = total();
        pI.innerHTML =
          '<div class="cw-hz-py">' +
          E(x.py || '') +
          '<button type="button" class="cw-btn sm" data-a="say">' +
          CW.ICO.sound +
          '<span>读一读</span></button></div><div class="cw-kv2">' +
          (N ? '<div><span>笔画</span><b>' + N + ' 画</b></div>' : '') +
          (x.rad ? '<div><span>部首</span><b>' + E(x.rad) + '</b></div>' : '') +
          (x.struct ? '<div><span>结构</span><b>' + E(x.struct) + '</b></div>' : '') +
          '</div>' +
          (x.words.length
            ? '<div class="cw-hz-words">' +
              x.words
                .map(function (wd) {
                  return (
                    '<button type="button" data-w="' +
                    E(wd) +
                    '">' +
                    E(wd)
                      .split(E(x.c))
                      .join('<b>' + E(x.c) + '</b>') +
                    '</button>'
                  );
                })
                .join('') +
              '</div>'
            : '') +
          (x.tip ? '<div class="cw-tip warn" style="margin-top:12px">' + CW.rich(x.tip) + '</div>' : '');
      }
      CW.on(env, pI, 'click', function (e) {
        var x = p.chars[st.i],
          b = e.target.closest('[data-w]');
        if (b) {
          CW.speak(env, { text: b.getAttribute('data-w'), lang: 'zh', rate: 0.85 });
          return;
        }
        if (e.target.closest('[data-a=say]'))
          CW.speak(env, {
            text: x.c + (x.words[0] ? '，' + x.words[0] + '的' + x.c : ''),
            lang: 'zh',
            rate: 0.8,
          });
      });
      function btns() {
        ctl.innerHTML = '';
        var has = !!st.D,
          N = total();
        CW.btn(
          ctl,
          (st.mode === 'play' ? CW.ICO.pause : CW.ICO.play) +
            '<span>' +
            (st.mode === 'play' ? '停' : '看笔顺') +
            '</span>',
          function () {
            if (st.mode === 'play') {
              st.mode = 'pause';
            } else {
              st.mode = 'play';
              st.n = 0;
              st.t = 0;
              st.wait = 0.25;
              st.ink = [];
              say('看老师怎么写');
            }
            btns();
            paint();
          },
          'pri',
        ).disabled = !has;
        CW.btn(ctl, CW.ICO.step + '<span>一笔一笔</span>', function () {
          if (st.mode === 'one') return;
          if (st.mode === 'idle' || st.mode === 'trace' || st.n >= N) st.n = 0;
          st.ink = [];
          st.mode = 'one';
          st.t = 0;
          say('第 ' + (st.n + 1) + ' 笔');
          btns();
        }).disabled = !has;
        CW.btn(
          ctl,
          '描红',
          function () {
            st.mode = 'trace';
            st.n = 0;
            st.t = 0;
            st.ink = [];
            st.fails = 0;
            st.miss = 0;
            say(has ? '照着灰色的字，按笔顺一笔一笔写（用鼠标、手指或者白板笔）' : '在灰色的字上描一描');
            btns();
            paint();
          },
          st.mode === 'trace' ? 'on' : '',
        );
        CW.btn(ctl, CW.ICO.reset + '<span>重来</span>', function () {
          st.mode = 'idle';
          st.n = N;
          st.t = 0;
          st.ink = [];
          say('');
          btns();
          paint();
        });
        if (has)
          CW.seg(
            ctl,
            [
              ['0.6', '慢'],
              ['1', '中'],
              ['1.7', '快'],
            ],
            String(st.spd),
            function (v) {
              st.spd = +v;
            },
          ).el.style.marginLeft = 'auto';
      }
      function pick(i) {
        st.i = i;
        st.D = null;
        st.mode = 'idle';
        st.n = 0;
        st.t = 0;
        st.ink = [];
        st.load = 1;
        say('');
        each(list.children, function (b, k) {
          b.classList.toggle('on', k === i);
        });
        info();
        stripDraw();
        btns();
        paint();
        var c = p.chars[i].c;
        env.hanzi(c).then(
          function (D) {
            if (st.i !== i || !w.parentNode) return;
            st.load = 2;
            st.D = D && D.strokes && D.medians && D.strokes.length ? D : null;
            st.n = total();
            info();
            stripDraw();
            btns();
            paint();
          },
          function () {
            if (st.i !== i) return;
            st.load = 2;
            stripDraw();
            btns();
            paint();
          },
        );
      }
      CW.on(env, list, 'click', function (e) {
        var b = e.target.closest('button');
        if (b) pick(+b.getAttribute('data-i'));
      });
      CW.loop(
        env,
        function (dt) {
          if (st.mode !== 'play' && st.mode !== 'one') return;
          var N = total();
          if (!N) return;
          if (st.wait > 0) {
            st.wait -= dt;
            return;
          }
          if (st.n >= N) {
            st.mode = 'pause';
            say('写完了，一共 ' + N + ' 画', 'ok');
            btns();
            paint();
            return;
          }
          st.t += (dt * st.spd) / (0.32 + (plen(st.D.medians[st.n]) / 1024) * 0.95);
          if (st.t >= 1) {
            st.t = 0;
            st.n++;
            if (st.mode === 'one') {
              st.mode = 'pause';
              say('第 ' + st.n + ' 笔' + (st.n >= N ? '，写完了' : ''), st.n >= N ? 'ok' : '');
              btns();
            } else {
              st.wait = 0.22 / st.spd;
              if (st.n >= N) {
                st.mode = 'pause';
                say('写完了，一共 ' + N + ' 画', 'ok');
                btns();
              }
            }
          }
          paint();
        },
        true,
      );
      function toData(q) {
        return [(q.x - PAD) / K, 900 - (q.y - PAD) / K];
      }
      function near(pt, m) {
        var best = 1e9;
        for (var i = 1; i < m.length; i++) {
          var ax = m[i - 1][0],
            ay = m[i - 1][1],
            bx = m[i][0] - ax,
            by = m[i][1] - ay,
            t = CW.clamp(((pt[0] - ax) * bx + (pt[1] - ay) * by) / (bx * bx + by * by || 1), 0, 1);
          best = Math.min(best, Math.hypot(pt[0] - ax - bx * t, pt[1] - ay - by * t));
        }
        return best;
      }
      function match(s, m) {
        var pts = s.map(toData),
          a = pts[0],
          b = pts[pts.length - 1],
          m0 = m[0],
          m1 = m[m.length - 1],
          ml = plen(m),
          len = plen(pts),
          avg = 0;
        pts.forEach(function (q) {
          avg += near(q, m);
        });
        avg /= pts.length;
        var d0 = Math.hypot(a[0] - m0[0], a[1] - m0[1]),
          d1 = Math.hypot(b[0] - m1[0], b[1] - m1[1]);
        if (ml < 150) return d0 < 250 && d1 < 290 && len < 520;
        var cos =
          ((b[0] - a[0]) * (m1[0] - m0[0]) + (b[1] - a[1]) * (m1[1] - m0[1])) /
          ((Math.hypot(b[0] - a[0], b[1] - a[1]) || 1) * (Math.hypot(m1[0] - m0[0], m1[1] - m0[1]) || 1));
        return d0 < 250 && d1 < 290 && cos > 0.3 && len > ml * 0.38 && len < ml * 2.6 && avg < 170;
      }
      cv.drag({
        down: function (q) {
          if (st.mode !== 'trace') return null;
          st.cur = [q];
          return true;
        },
        move: function (t, q) {
          if (!st.cur) return;
          var l = st.cur[st.cur.length - 1];
          if (Math.hypot(q.x - l.x, q.y - l.y) > 3) {
            st.cur.push(q);
            cv.paint();
          }
        },
        up: function () {
          var s = st.cur;
          st.cur = null;
          if (!s) return;
          if (!st.D) {
            if (s.length > 1) st.ink.push(s);
            cv.paint();
            return;
          }
          var N = total();
          if (st.n >= N || s.length < 2) {
            cv.paint();
            return;
          }
          if (match(s, st.D.medians[st.n])) {
            st.n++;
            st.fails = 0;
            if (st.n >= N) {
              say('写对了！' + (st.miss ? '中间错了 ' + st.miss + ' 笔，再练一遍会更好' : '笔顺全对'), 'ok');
              CW.beep(880, 0.25);
            } else say('对，第 ' + (st.n + 1) + ' 笔');
          } else {
            st.fails++;
            st.miss++;
            say(
              st.fails >= 2
                ? '看提示：第 ' + (st.n + 1) + ' 笔是这样写的'
                : '这一笔不对，再想想第 ' + (st.n + 1) + ' 笔该写哪儿',
              'bad',
            );
            if (st.fails >= 2) {
              var k0 = st.n;
              st.mode = 'one';
              st.t = 0;
              var back = function () {
                if (st.mode === 'pause' && st.n === k0 + 1) {
                  st.mode = 'trace';
                  st.fails = 0;
                  st.n = k0 + 1;
                  if (st.n >= N) say('写完了，再练一遍吧', 'ok');
                  btns();
                  paint();
                } else if (st.mode === 'one') CW.after(env, 200, back);
              };
              CW.after(env, 300, back);
            }
          }
          paint();
        },
      });
      pick(0);
    },
  });

  /* ---------- 语文：课文结构图 ---------- */
  function parseOutline(s) {
    var root = null,
      stack = [];
    CW.str(s)
      .split('\n')
      .forEach(function (ln) {
        if (!ln.trim()) return;
        var ind = ln
            .match(/^[\s　]*/)[0]
            .replace(/\t/g, '  ')
            .replace(/　/g, '  ').length,
          lv = Math.floor(ind / 2),
          tx = ln.trim().replace(/^(?:[-•·*#]+|\d+[.、)])\s*/, ''),
          m = tx.match(/^(.{1,40}?)\s*(?:[:：|｜]\s*|——)(.+)$/),
          nd = { t: (m ? m[1] : tx).slice(0, 60), d: (m ? m[2] : '').slice(0, 160), kids: [] };
        if (!root) {
          root = nd;
          stack = [nd];
          return;
        }
        lv = CW.clamp(lv, 1, stack.length);
        stack.length = lv;
        stack[lv - 1].kids.push(nd);
        stack.push(nd);
      });
    return root;
  }
  function fromNode(x, d) {
    if (!x || d > 5) return null;
    if (typeof x === 'string') return { t: x.slice(0, 60), d: '', kids: [] };
    return {
      t: CW.str(x.t || x.title || x.name, 60),
      d: CW.str(x.d || x.desc || x.note, 160),
      kids: CW.arr(x.kids || x.children)
        .map(function (k) {
          return fromNode(k, d + 1);
        })
        .filter(Boolean)
        .slice(0, 12),
    };
  }
  CW.def('tree', {
    name: '课文结构图',
    sub: ['语文', '通用'],
    ico: '构',
    desc: '提纲自动排成结构图，一层一层展开',
    ai: '{"outline":"课题\\n  第一部分：一句话概括\\n    要点\\n    要点\\n  第二部分：一句话概括\\n    要点"}（用缩进表示层级，每层两个空格；「标题：说明」；最多四层，每层不超过 6 条；内容必须和课文一致）',
    fields: [
      {
        k: 'outline',
        l: '提纲',
        t: 'area',
        rows: 16,
        ph: '第一行是中心；往下每缩进两个空格是下一层；「标题：说明」',
        hint: '缩进表示层级，每层两个空格。写成「标题：说明」，说明会显示成小字。',
      },
    ],
    presets: [
      {
        name: '《背影》的结构',
        sub: ['语文'],
        desc: '记叙文：线索 + 四次背影',
        title: '《背影》课文结构',
        p: {
          outline:
            '背影\n  开篇点题：我最不能忘记的是他的背影\n  回家奔丧：祖母去世，父亲赋闲，家境惨淡\n    父亲的话：事已如此，不必难过，好在天无绝人之路\n  车站送别：全文的重点\n    决定亲自送：再三嘱咐茶房，终究不放心\n    细心照料：照看行李、讲价钱、拣座位\n    望父买橘：攀、缩、倾——最动人的背影\n    父亲离去：背影混入来来往往的人里\n  别后思念：读父亲来信，泪光中又见背影\n  线索：背影\n    四次出现：点题 → 买橘 → 离别 → 思念',
        },
      },
      {
        name: '知识结构图',
        sub: ['通用'],
        desc: '把要点排成一张图，一层一层展开（怎样做课堂笔记的例子）',
        title: '怎样做好课堂笔记',
        p: {
          outline:
            '课堂笔记\n  记什么\n    老师反复强调的重点\n    自己没听懂的地方\n    典型例题的思路\n  怎么记\n    先听后记：听懂了再动笔\n    多用关键词和符号，不抄整句\n    留出空白，课后补充\n  课后怎么用\n    当天整理：补全、订正\n    标出疑问，及时去问\n    复习时先看笔记，再做题',
        },
      },
      {
        name: '秦统一中国',
        sub: ['历史'],
        desc: '一课的知识结构：灭六国、中央集权、巩固统一的措施、意义',
        title: '秦统一中国',
        p: {
          outline:
            '秦统一中国\n  秦灭六国\n    时间：公元前 230 年至公元前 221 年\n    顺序：韩、赵、魏、楚、燕、齐\n    结果：公元前 221 年秦朝建立，定都咸阳\n  确立中央集权制度\n    皇帝制度：最高统治者称皇帝\n    中央：设丞相、太尉、御史大夫\n    地方：推行郡县制\n  巩固统一的措施\n    文字：统一文字，把小篆作为规范文字\n    经济：统一货币、统一度量衡\n    交通：车同轨，修驰道\n    军事：北击匈奴，修筑长城；开凿灵渠\n  意义\n    结束了长期分裂割据的局面\n    我国历史上第一个统一的多民族的封建国家',
        },
      },
      {
        name: '做情绪的主人',
        sub: ['道法'],
        desc: '一课的知识结构：认识情绪、调节情绪的方法',
        title: '做情绪的主人',
        p: {
          outline:
            '做情绪的主人\n  认识情绪\n    基本情绪：喜、怒、哀、惧\n    情绪的作用：可能激励人，也可能妨碍人\n  情绪会相互感染\n    我的情绪会影响身边的人\n    表达情绪要看场合，顾及别人的感受\n  调节情绪的方法\n    改变认知评价：换个角度看问题\n    转移注意：做点别的事\n    合理宣泄：找人倾诉、去运动\n    放松训练：深呼吸\n  帮助他人\n    用合适的方式安慰别人\n    把积极的情绪传递给大家',
        },
      },
    ],
    norm: function (p) {
      var root = p.outline ? parseOutline(p.outline) : fromNode(p.root || p.tree, 0);
      return { root: root || { t: '中心', d: '', kids: [] } };
    },
    mount: function (host, p, env) {
      var GAP = 16,
        HG = 78,
        root = p.root,
        all = [],
        T = { k: 1, ox: 0, oy: 0 },
        raf = 0;
      var w = el(
        'div',
        'cw-panel cw-tree',
        '<div class="cw-tree-box"><div class="cw-tree-in"><svg class="cw-tree-ln" width="6000" height="4000"></svg></div></div><div class="cw-row cw-tree-ctl"></div>',
        host,
      );
      var box = w.querySelector('.cw-tree-box'),
        inn = w.querySelector('.cw-tree-in'),
        svg = w.querySelector('svg'),
        ctl = w.querySelector('.cw-tree-ctl');
      (function walk(nd, d, col, par) {
        nd.dep = d;
        nd.col = col;
        nd.par = par;
        nd.open = !!(env.edit || env.thumb);
        nd.vis = false; /* 编辑时、模板馆的小图里：整张图都展开 */
        nd.el = el(
          'div',
          'cw-tn d' + Math.min(d, 3) + (nd.kids.length ? ' has' : ''),
          '<b>' +
            CW.rich(nd.t) +
            '</b>' +
            (nd.d ? '<span>' + CW.rich(nd.d) + '</span>' : '') +
            (nd.kids.length ? '<i>' + nd.kids.length + '</i>' : ''),
          inn,
        );
        nd.el.style.setProperty('--c', col);
        nd.el._nd = nd;
        all.push(nd);
        nd.kids.forEach(function (k, i) {
          walk(k, d + 1, d === 0 ? CW.PAL[i % CW.PAL.length] : col, nd);
        });
      })(root, 0, '#171717', null);
      all.forEach(function (nd) {
        nd.w = nd.el.offsetWidth;
        nd.h = nd.el.offsetHeight;
        nd.el.style.display = 'none';
      });
      function lines() {
        var s = '';
        all.forEach(function (nd) {
          if (!nd.vis || !nd.par || !nd.par.vis) return;
          var a = nd.par,
            x1 = a.x + a.w,
            y1 = a.y + a.h / 2,
            x2 = nd.x,
            y2 = nd.y + nd.h / 2,
            mx = (x1 + x2) / 2;
          s +=
            '<path d="M' +
            x1.toFixed(1) +
            ' ' +
            y1.toFixed(1) +
            ' C' +
            mx.toFixed(1) +
            ' ' +
            y1.toFixed(1) +
            ' ' +
            mx.toFixed(1) +
            ' ' +
            y2.toFixed(1) +
            ' ' +
            x2.toFixed(1) +
            ' ' +
            y2.toFixed(1) +
            '" fill="none" stroke="' +
            nd.col +
            '" stroke-width="3" stroke-linecap="round" opacity="' +
            (0.55 * nd.o).toFixed(2) +
            '"/>';
        });
        svg.innerHTML = s;
      }
      function apply() {
        all.forEach(function (nd) {
          if (!nd.vis) return;
          nd.el.style.left = nd.x.toFixed(1) + 'px';
          nd.el.style.top = nd.y.toFixed(1) + 'px';
          nd.el.style.opacity = nd.o;
        });
        inn.style.transform =
          'translate(' + T.ox.toFixed(1) + 'px,' + T.oy.toFixed(1) + 'px) scale(' + T.k.toFixed(4) + ')';
        lines();
      }
      function layout(anim) {
        var vis = [],
          maxW = [];
        (function v(nd, d) {
          vis.push(nd);
          maxW[d] = Math.max(maxW[d] || 0, nd.w);
          if (nd.open)
            nd.kids.forEach(function (k) {
              v(k, d + 1);
            });
        })(root, 0);
        var X = [0],
          d;
        for (d = 1; d < maxW.length; d++) X[d] = X[d - 1] + maxW[d - 1] + HG;
        (function size(nd) {
          var s = 0;
          if (nd.open)
            nd.kids.forEach(function (k, i) {
              s += size(k) + (i ? GAP : 0);
            });
          return (nd.sub = Math.max(nd.h, s));
        })(root);
        (function place(nd, dd, y) {
          nd.tx = X[dd];
          nd.ty = y + (nd.sub - nd.h) / 2;
          if (nd.open && nd.kids.length) {
            var tot = 0;
            nd.kids.forEach(function (k, i) {
              tot += k.sub + (i ? GAP : 0);
            });
            var cy = y + (nd.sub - tot) / 2;
            nd.kids.forEach(function (k) {
              place(k, dd + 1, cy);
              cy += k.sub + GAP;
            });
          }
        })(root, 0, 0);
        var TW = X[maxW.length - 1] + maxW[maxW.length - 1],
          TH = root.sub,
          bw = box.clientWidth,
          bh = box.clientHeight,
          k = Math.min(1.25, bw / TW, bh / TH);
        var to = { k: k, ox: (bw - TW * k) / 2, oy: (bh - TH * k) / 2 },
          from = { k: T.k, ox: T.ox, oy: T.oy };
        all.forEach(function (nd) {
          var on = vis.indexOf(nd) >= 0;
          if (on && !nd.vis) {
            var a = nd.par;
            nd.x = a && a.vis ? a.x + a.w - nd.w : nd.tx;
            nd.y = a && a.vis ? a.y + (a.h - nd.h) / 2 : nd.ty;
            nd.o = 0;
          }
          nd.vis = on;
          nd.el.style.display = on ? '' : 'none';
          nd.el.classList.toggle('open', nd.open && nd.kids.length > 0);
          nd.sx = nd.x;
          nd.sy = nd.y;
          nd.so = nd.o;
        });
        cancelAnimationFrame(raf);
        var t0 = performance.now(),
          dur = anim ? 420 : 0;
        (function step(now) {
          var u = dur ? Math.min(1, (now - t0) / dur) : 1,
            e = 1 - Math.pow(1 - u, 3);
          all.forEach(function (nd) {
            if (!nd.vis) return;
            nd.x = nd.sx + (nd.tx - nd.sx) * e;
            nd.y = nd.sy + (nd.ty - nd.sy) * e;
            nd.o = nd.so + (1 - nd.so) * e;
          });
          T.k = from.k + (to.k - from.k) * e;
          T.ox = from.ox + (to.ox - from.ox) * e;
          T.oy = from.oy + (to.oy - from.oy) * e;
          apply();
          if (u < 1) raf = requestAnimationFrame(step);
        })(t0);
        var op = all.filter(function (x) {
            return x.kids.length && x.open;
          }).length,
          tot = all.filter(function (x) {
            return x.kids.length;
          }).length;
        cnt.textContent = tot ? '已展开 ' + op + ' / ' + tot : '';
        nextB.disabled = op >= tot;
      }
      CW.own(env, function () {
        cancelAnimationFrame(raf);
      });
      function nextNode() {
        var hit = null;
        (function f(nd) {
          if (hit) return;
          if (nd.kids.length && !nd.open) {
            hit = nd;
            return;
          }
          nd.kids.forEach(f);
        })(root);
        return hit;
      }
      var nextB = CW.btn(
        ctl,
        CW.ICO.step + '<span>下一步</span>',
        function () {
          var nd = nextNode();
          if (nd) {
            nd.open = true;
            layout(true);
          }
        },
        'pri',
      );
      CW.btn(ctl, '全部展开', function () {
        all.forEach(function (x) {
          x.open = true;
        });
        layout(true);
      });
      CW.btn(ctl, CW.ICO.reset + '<span>收起</span>', function () {
        all.forEach(function (x) {
          x.open = false;
        });
        layout(true);
      });
      var cnt = el('span', 'cw-tree-cnt', '', ctl);
      el('span', 'cw-tree-hint', '点任何一个方块，也能展开或收起它下面的内容', ctl);
      CW.on(env, inn, 'click', function (e) {
        var t = e.target.closest('.cw-tn');
        if (!t || !t._nd.kids.length) return;
        var nd = t._nd;
        nd.open = !nd.open;
        if (!nd.open)
          (function c(x) {
            x.kids.forEach(function (k) {
              k.open = false;
              c(k);
            });
          })(nd);
        layout(true);
      });
      T.k = 1;
      root.x = 0;
      root.y = 0;
      root.o = 1;
      layout(false);
      return { refit: function () {} };
    },
  });

  /* ---------- 英语：单词卡 ---------- */
  function normWord(x) {
    x = typeof x === 'string' ? { w: x } : x || {};
    return {
      w: CW.str(x.w || x.word || x.en, 60).trim(),
      ph: CW.str(x.ph || x.phonetic, 60),
      pos: CW.str(x.pos, 20),
      cn: CW.str(x.cn || x.zh || x.meaning, 80),
      eg: CW.str(x.eg || x.example, 240),
      egcn: CW.str(x.egcn || x.egCn, 240),
      img: CW.str(x.img),
      audio: CW.str(x.audio),
      imgPrompt: CW.str(x.imgPrompt, 400),
      ai: !!x.ai,
    };
  }
  /* 没配图的词：认得出来的常见名词，用系统自带的彩色符号当一张图（不用联网，也不花钱）；认不出来的就不放图，绝不拿字母充数 */
  var EMO = {};
  'apple🍎,pear🍐,orange🍊,tangerine🍊,lemon🍋,banana🍌,watermelon🍉,grape🍇,strawberry🍓,melon🍈,cherry🍒,peach🍑,pineapple🍍,mango🥭,kiwi🥝,coconut🥥,tomato🍅,avocado🥑,fruit🍎,carrot🥕,corn🌽,potato🥔,eggplant🍆,cucumber🥒,broccoli🥦,mushroom🍄,pepper🌶️,chili🌶️,peanut🥜,vegetable🥦,bread🍞,rice🍚,noodle🍜,egg🥚,cheese🧀,meat🍖,beef🥩,hamburger🍔,burger🍔,sandwich🥪,pizza🍕,hot dog🌭,french fries🍟,fries🍟,chips🍟,cake🍰,birthday cake🎂,cookie🍪,biscuit🍪,chocolate🍫,candy🍬,ice cream🍦,donut🍩,pie🥧,salad🥗,soup🍲,dumpling🥟,mooncake🥮,popcorn🍿,honey🍯,food🍽️,breakfast🍳,lunch🍱,dinner🍽️,milk🥛,water💧,tea🍵,coffee☕,juice🥤,cola🥤,drink🥤,dog🐶,puppy🐶,cat🐱,kitten🐱,mouse🐭,rabbit🐰,fox🦊,bear🐻,panda🐼,koala🐨,tiger🐯,lion🦁,cow🐮,pig🐷,frog🐸,monkey🐵,chicken🐔,hen🐔,rooster🐓,chick🐥,duck🦆,bird🐦,penguin🐧,eagle🦅,owl🦉,horse🐴,zebra🦓,giraffe🦒,elephant🐘,sheep🐑,goat🐐,deer🦌,wolf🐺,snake🐍,turtle🐢,tortoise🐢,fish🐟,shark🦈,whale🐳,dolphin🐬,crab🦀,butterfly🦋,bee🐝,ant🐜,spider🕷️,ladybug🐞,snail🐌,kangaroo🦘,camel🐫,dinosaur🦕,dragon🐉,squirrel🐿️,hippo🦛,parrot🦜,swan🦢,octopus🐙,animal🐾,book📖,notebook📓,pen🖊️,pencil✏️,ruler📏,bag🎒,schoolbag🎒,backpack🎒,crayon🖍️,scissors✂️,paper📄,map🗺️,globe🌍,computer💻,school🏫,clock🕒,calendar📅,dictionary📕,camera📷,phone📱,telephone☎️,tv📺,television📺,radio📻,light💡,lamp💡,key🔑,door🚪,bed🛏️,sofa🛋️,umbrella☂️,box📦,gift🎁,present🎁,balloon🎈,toy🧸,ball⚽,robot🤖,bell🔔,flag🚩,money💰,letter✉️,email📧,newspaper📰,glasses👓,watch⌚,ring💍,crown👑,shirt👔,t-shirt👕,t shirt👕,dress👗,jeans👖,trousers👖,pants👖,coat🧥,jacket🧥,cap🧢,hat🎩,shoe👟,boot👢,sock🧦,glove🧤,scarf🧣,eye👁️,ear👂,nose👃,mouth👄,hand✋,foot🦶,leg🦵,arm💪,tooth🦷,heart❤️,sun☀️,sunny☀️,moon🌙,star⭐,cloud☁️,cloudy☁️,rain🌧️,rainy🌧️,snow❄️,snowy❄️,windy🌬️,storm⛈️,rainbow🌈,fire🔥,tree🌳,flower🌸,rose🌹,leaf🍃,grass🌱,mountain⛰️,hill⛰️,river🏞️,lake🏞️,sea🌊,ocean🌊,beach🏖️,island🏝️,desert🏜️,forest🌲,earth🌍,world🌍,snowman⛄,car🚗,bus🚌,taxi🚕,train🚆,subway🚇,bike🚲,bicycle🚲,motorbike🏍️,plane✈️,airplane✈️,ship🚢,boat⛵,rocket🚀,truck🚚,helicopter🚁,ambulance🚑,home🏠,house🏠,hospital🏥,bank🏦,hotel🏨,shop🏪,store🏪,supermarket🛒,park🏞️,cinema🎬,post office🏣,restaurant🍽️,station🚉,airport🛫,factory🏭,bridge🌉,city🏙️,village🏡,garden🌷,museum🏛️,football⚽,soccer⚽,basketball🏀,volleyball🏐,tennis🎾,baseball⚾,ping-pong🏓,table tennis🏓,badminton🏸,swimming🏊,swim🏊,running🏃,run🏃,skating⛸️,skiing⛷️,music🎵,song🎵,guitar🎸,piano🎹,violin🎻,drum🥁,dance💃,game🎮,movie🎬,film🎬,painting🎨,drawing🎨,christmas🎄,lantern🏮,firework🎆,red envelope🧧,birthday🎂,party🎉,medal🏅,trophy🏆,baby👶,boy👦,girl👧,man👨,woman👩,family👪,grandfather👴,grandpa👴,grandmother👵,grandma👵,king🤴,queen👸,police👮'
    .split(',')
    .forEach(function (t) {
      var m = t.match(/^([a-z][a-z -]*)(.+)$/);
      if (m) EMO[m[1]] = m[2];
    });
  function emoOf(w) {
    var k = CW.str(w)
      .toLowerCase()
      .replace(/^(a|an|the|some)\s+/, '')
      .replace(/[^a-z -]/g, '')
      .replace(/\s+/g, ' ')
      .trim();
    if (!k) return '';
    return (
      EMO[k] || EMO[k.replace(/ies$/, 'y')] || EMO[k.replace(/es$/, '')] || EMO[k.replace(/s$/, '')] || ''
    );
  }
  var EFONT = '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji","Segoe UI Symbol",sans-serif';
  function shuffle(a) {
    a = a.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1)),
        t = a[i];
      a[i] = a[j];
      a[j] = t;
    }
    return a;
  }
  CW.def('vocab', {
    name: '单词卡',
    sub: ['英语'],
    ico: '词',
    desc: '看图认词、听发音、翻面看释义和例句；点读板点哪个亮哪个，还能听音找图、当堂测',
    imgStyle:
      '真实照片的质感，像图鉴或者商品摄影：主体居中、完整，浅色干净的背景，柔和的自然光；画面里不要出现任何文字',
    imgSize: '1:1',
    ai: '{"words":[{"w":"apple","ph":"/ˈæpl/","pos":"n.","cn":"苹果","eg":"I eat an apple every day.","egcn":"我每天吃一个苹果。","imgPrompt":"一个红苹果"}]}（6–12 个词或短语；音标用英式 IPA，短语可以不写音标；例句只用学生学过的词）',
    fields: [
      {
        k: 'words',
        l: '单词',
        t: 'list',
        row: 'w',
        add: '加一个词',
        max: 40,
        of: [
          { k: 'w', l: '单词 / 短语', t: 'text' },
          { k: 'ph', l: '音标', t: 'text' },
          { k: 'pos', l: '词性', t: 'text', ph: 'n. / v. / adj.' },
          { k: 'cn', l: '中文意思', t: 'text' },
          { k: 'eg', l: '例句', t: 'text' },
          { k: 'egcn', l: '例句翻译', t: 'text' },
          {
            k: 'img',
            l: '配图',
            t: 'img',
            alt: function (o) {
              return o.w + '（' + o.cn + '）';
            },
          },
          { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'text' },
          { k: 'audio', l: '发音（不放就用浏览器朗读）', t: 'audio', say: 'w', lang: 'en' },
        ],
      },
    ],
    presets: [
      {
        name: '水果单词',
        desc: '8 个单词：认读、点读板、听音找图、选词、拼写',
        title: 'Fruits · 水果',
        p: {
          words: [
            {
              w: 'apple',
              ph: '/ˈæpl/',
              pos: 'n.',
              cn: '苹果',
              eg: 'I eat an apple every day.',
              egcn: '我每天吃一个苹果。',
              imgPrompt: '一个红苹果，带一片绿叶',
            },
            {
              w: 'banana',
              ph: '/bəˈnɑːnə/',
              pos: 'n.',
              cn: '香蕉',
              eg: 'Monkeys like bananas.',
              egcn: '猴子喜欢香蕉。',
              imgPrompt: '一把黄色的香蕉',
            },
            {
              w: 'orange',
              ph: '/ˈɒrɪndʒ/',
              pos: 'n.',
              cn: '橙子',
              eg: 'Would you like some orange juice?',
              egcn: '你想喝点橙汁吗？',
              imgPrompt: '一个橙子，旁边是切开的半个',
            },
            {
              w: 'grape',
              ph: '/ɡreɪp/',
              pos: 'n.',
              cn: '葡萄',
              eg: 'These grapes are very sweet.',
              egcn: '这些葡萄很甜。',
              imgPrompt: '一串紫色的葡萄',
            },
            {
              w: 'watermelon',
              ph: '/ˈwɔːtəmelən/',
              pos: 'n.',
              cn: '西瓜',
              eg: 'We often eat watermelon in summer.',
              egcn: '我们夏天常吃西瓜。',
              imgPrompt: '一个西瓜，前面放着切好的一角',
            },
            {
              w: 'strawberry',
              ph: '/ˈstrɔːbəri/',
              pos: 'n.',
              cn: '草莓',
              eg: 'Strawberries are my favourite fruit.',
              egcn: '草莓是我最喜欢的水果。',
              imgPrompt: '几颗新鲜的草莓',
            },
            {
              w: 'pear',
              ph: '/peə(r)/',
              pos: 'n.',
              cn: '梨',
              eg: 'This pear is big and sweet.',
              egcn: '这个梨又大又甜。',
              imgPrompt: '一个黄绿色的梨',
            },
            {
              w: 'peach',
              ph: '/piːtʃ/',
              pos: 'n.',
              cn: '桃子',
              eg: 'Peaches are soft and juicy.',
              egcn: '桃子又软又多汁。',
              imgPrompt: '两个粉红色的桃子，带绿叶',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      return {
        words: CW.arr(p.words)
          .map(normWord)
          .filter(function (x) {
            return x.w;
          })
          .slice(0, 40),
      };
    },
    mount: function (host, p, env) {
      var N = p.words.length;
      if (!N) {
        host.innerHTML = '<div class="cw-empty">还没有单词</div>';
        return;
      }
      var st = {
        i: 0,
        flip: false,
        mode: 'learn',
        seen: {},
        res: {},
        ord: [],
        k: 0,
        opts: null,
        picked: -1,
        typed: null,
        bd: { sel: -1, names: false, g: null },
      };
      var w = el(
        'div',
        'cw-voc',
        '<div class="cw-panel cw-voc-main"></div><div class="cw-col cw-voc-side"><div class="cw-voc-top"></div><div class="cw-panel cw-fill cw-scroll cw-voc-list"></div></div>',
        host,
      );
      var main = w.querySelector('.cw-voc-main'),
        list = w.querySelector('.cw-voc-list');
      CW.seg(
        w.querySelector('.cw-voc-top'),
        [
          ['learn', '学单词'],
          ['board', '点读板'],
          ['pick', '看义选词'],
          ['spell', '听音拼写'],
        ],
        'learn',
        function (v) {
          st.mode = v;
          st.res = {};
          st.flip = false;
          st.k = 0;
          st.bd = { sel: -1, names: false, g: null };
          st.ord = shuffle(
            p.words.map(function (x, i) {
              return i;
            }),
          );
          st.i = v === 'learn' || v === 'board' ? 0 : st.ord[0];
          ask();
          draw();
          if (v === 'spell') say(st.i);
        },
        'dark',
      );
      function say(i, eg) {
        var x = p.words[i];
        CW.speak(env, { text: eg ? x.eg : x.w, lang: 'en', audio: eg ? '' : x.audio, rate: eg ? 0.9 : 0.82 });
      }
      /* 一个词的图：有配图用配图；没有，认得出来的名词用彩色符号；都没有就不放图（返回空，卡片改成只有文字的排法） */
      function pic(x, i) {
        var u = x.img && env.asset(x.img),
          em = u ? '' : emoOf(x.w);
        return u
          ? '<div class="cw-voc-pic"><img src="' +
              E(u) +
              '" alt="" draggable="false">' +
              (x.ai ? '<span class="cw-ai">示意图 · AI 生成</span>' : '') +
              '</div>'
          : em
            ? '<div class="cw-voc-pic emo" style="' +
              CW.tones(CW.PAL[i % CW.PAL.length]) +
              '"><span>' +
              em +
              '</span></div>'
            : '';
      }
      function card(P, body) {
        return '<div class="cw-voc-card' + (P ? '' : ' nopic') + '">' + P + body + '</div>';
      }
      /* 点读板：所有的词摆成一面图墙，点哪个亮哪个、读哪个；「听音找图」是反过来——听到一个词，在墙上把它找出来 */
      function cols(n) {
        return n <= 4
          ? n
          : n <= 6
            ? 3
            : n <= 8
              ? 4
              : n === 9
                ? 3
                : n <= 12
                  ? 4
                  : n <= 15
                    ? 5
                    : n <= 24
                      ? 6
                      : n <= 35
                        ? 7
                        : 8;
      }
      function tile(x, i) {
        var B = st.bd,
          g = B.g,
          u = x.img && env.asset(x.img),
          em = u ? '' : emoOf(x.w),
          found = g && g.done[i],
          open = g ? found : B.names || B.sel === i;
        var cls = g
          ? (found ? ' ok' : '') + (g.wrong === i ? ' bad' : '')
          : B.sel === i
            ? ' on'
            : B.sel >= 0
              ? ' dim'
              : '';
        return (
          '<button type="button" class="cw-voc-t' +
          cls +
          '" data-t="' +
          i +
          '" style="' +
          CW.tones(CW.PAL[i % CW.PAL.length]) +
          '"><div class="cw-voc-tp' +
          (u ? '' : em ? ' emo' : ' txt') +
          '">' +
          (u
            ? '<img src="' + E(u) + '" alt="" draggable="false">'
            : em
              ? '<span>' + em + '</span>'
              : '<span>' + E(x.cn || '?') + '</span>') +
          '</div><b>' +
          (open ? E(x.w) : '&nbsp;') +
          '</b></button>'
        );
      }
      function boardDraw() {
        var B = st.bd,
          g = B.g,
          c = cols(N),
          rows = Math.ceil(N / c),
          tw = (996 - 14 * (c - 1)) / c,
          th = (604 - 14 * (rows - 1)) / rows - 58,
          fin = g && g.k >= N;
        var h =
          '<div class="cw-voc-board" style="--n:' +
          c +
          ';--r:' +
          rows +
          ';--e:' +
          Math.round(Math.max(40, Math.min(tw, th) * 0.6)) +
          'px;--f:' +
          Math.round(Math.max(18, Math.min(44, tw / 6.2))) +
          'px">' +
          p.words.map(tile).join('') +
          '</div><div class="cw-row cw-voc-ctl">';
        if (!g)
          h +=
            '<button type="button" class="cw-btn pri" data-a="find">' +
            CW.ICO.sound +
            '<span>听音找图</span></button><button type="button" class="cw-btn" data-a="names">' +
            (B.names ? '把单词藏起来' : '显示全部单词') +
            '</button><span class="cw-voc-fb">' +
            (B.sel >= 0
              ? '<b>' + E(p.words[B.sel].w) + '</b>　' + E(p.words[B.sel].cn)
              : '点一张图：它亮起来，读给你听') +
            '</span>';
        else if (fin)
          h +=
            '<span class="cw-voc-fb"><b class="ok">全找到了！</b>　' +
            N +
            ' 个词，点错 ' +
            g.miss +
            ' 次</span><span style="flex:1"></span><button type="button" class="cw-btn" data-a="find">' +
            CW.ICO.reset +
            '<span>再来一轮</span></button><button type="button" class="cw-btn dark" data-a="quit">回到点读</button>';
        else
          h +=
            '<button type="button" class="cw-btn pri" data-a="again1">' +
            CW.ICO.sound +
            '<span>再听一遍</span></button><span class="cw-voc-fb">听到的是哪一个？在图上点出来　<b>' +
            (g.k + 1) +
            ' / ' +
            N +
            '</b>' +
            (g.miss ? '　点错 ' + g.miss + ' 次' : '') +
            '</span><span style="flex:1"></span><button type="button" class="cw-btn sm" data-a="quit">不玩了</button>';
        main.innerHTML = h + '</div>';
      }
      function findStart() {
        var B = st.bd;
        B.sel = -1;
        B.names = false;
        B.g = {
          ord: shuffle(
            p.words.map(function (x, i) {
              return i;
            }),
          ),
          k: 0,
          miss: 0,
          done: {},
          wrong: -1,
          hit: {},
        };
        st.res = {};
        draw();
        say(B.g.ord[0]);
      }
      function tap(i) {
        var B = st.bd,
          g = B.g;
        if (!g) {
          B.sel = B.sel === i ? -1 : i;
          st.i = i;
          draw();
          if (B.sel === i) say(i);
          return;
        }
        if (g.k >= N || g.done[i]) return;
        var want = g.ord[g.k];
        if (i === want) {
          g.done[i] = 1;
          st.res[i] = g.hit[i] ? 0 : 1;
          g.wrong = -1;
          g.k++;
          CW.beep(880, 0.09);
          draw();
          if (g.k < N)
            CW.after(env, 650, function () {
              if (st.bd.g === g) say(g.ord[g.k]);
            });
        } else {
          g.miss++;
          g.hit[want] = 1;
          g.wrong = i;
          CW.beep(220, 0.14);
          draw();
          CW.after(env, 520, function () {
            if (st.bd.g === g && g.wrong === i) {
              g.wrong = -1;
              draw();
            }
          });
        }
      }
      function mark(s, wd) {
        var k = wd.split(/\s+/)[0].replace(/[^A-Za-z]/g, '');
        if (k.length > 4) k = k.slice(0, k.length - 1);
        if (!k) return E(s);
        return E(s).replace(new RegExp('\\b(' + k + '[a-z]*)', 'i'), '<b>$1</b>');
      }
      function ask() {
        st.picked = -1;
        st.typed = null;
        if (st.mode !== 'pick') return;
        var others = shuffle(
          p.words
            .map(function (x, i) {
              return i;
            })
            .filter(function (i) {
              return i !== st.i;
            }),
        ).slice(0, 3);
        st.opts = shuffle(others.concat([st.i]));
      }
      function listDraw() {
        list.innerHTML =
          '<div class="cw-voc-g">' +
          p.words
            .map(function (x, i) {
              var r = st.res[i],
                bd = st.mode === 'board',
                open = st.mode === 'learn' || (bd && !st.bd.g) || r !== undefined;
              return (
                '<button type="button" data-i="' +
                i +
                '" class="' +
                ((bd ? i === st.bd.sel : i === st.i) ? 'on ' : '') +
                (r === 1 ? 'ok' : r === 0 ? 'bad' : st.seen[i] && st.mode === 'learn' ? 'seen' : '') +
                '"><b>' +
                (open ? E(x.w) : '· · ·') +
                '</b><span>' +
                E(x.cn) +
                '</span></button>'
              );
            })
            .join('') +
          '</div>';
      }
      function draw() {
        var x = p.words[st.i],
          done = Object.keys(st.res).length,
          h;
        if (st.mode === 'board') {
          boardDraw();
          listDraw();
          return;
        }
        if (st.mode !== 'learn' && done >= N && st.picked < 0 && st.typed === null) {
          var ok = Object.keys(st.res).filter(function (k) {
            return st.res[k] === 1;
          }).length;
          main.innerHTML =
            '<div class="cw-voc-end"><div class="cw-voc-sc">' +
            ok +
            '<small> / ' +
            N +
            '</small></div><p>' +
            (ok === N
              ? '全对，真棒！'
              : ok >= N * 0.7
                ? '不错，右边标红的词再看一看'
                : '右边标红的词，回到「学单词」再学一遍') +
            '</p><button type="button" class="cw-btn pri" data-a="again">' +
            CW.ICO.reset +
            '<span>再来一次</span></button></div>';
          listDraw();
          return;
        }
        if (st.mode === 'learn') {
          st.seen[st.i] = 1;
          h =
            card(
              pic(x, st.i),
              '<div class="cw-voc-b">' +
                (st.flip
                  ? '<div class="cw-voc-cn">' +
                    (x.pos ? '<em>' + E(x.pos) + '</em>' : '') +
                    E(x.cn) +
                    '</div><div class="cw-voc-w2">' +
                    E(x.w) +
                    '</div>' +
                    (x.eg
                      ? '<div class="cw-voc-eg"><p>' +
                        mark(x.eg, x.w) +
                        '</p>' +
                        (x.egcn ? '<span>' + E(x.egcn) + '</span>' : '') +
                        '</div>'
                      : '')
                  : '<div class="cw-voc-w" style="font-size:' +
                    (x.w.length > 14 ? 58 : x.w.length > 9 ? 76 : 96) +
                    'px">' +
                    E(x.w) +
                    '</div><div class="cw-voc-ph">' +
                    E(x.ph) +
                    (x.pos ? '<em>' + E(x.pos) + '</em>' : '') +
                    '</div>') +
                '</div>',
            ) +
            '<div class="cw-row cw-voc-ctl"><button type="button" class="cw-btn pri" data-a="' +
            (st.flip && x.eg ? 'eg' : 'say') +
            '">' +
            CW.ICO.sound +
            '<span>' +
            (st.flip && x.eg ? '读例句' : '读一读') +
            '</span></button><button type="button" class="cw-btn" data-a="flip">' +
            (st.flip ? '翻回正面' : '翻面看意思') +
            '</button><span style="flex:1"></span><button type="button" class="cw-btn sm" data-a="prev"' +
            (st.i ? '' : ' disabled') +
            '>上一个</button><span class="cw-voc-pg">' +
            (st.i + 1) +
            ' / ' +
            N +
            '</span><button type="button" class="cw-btn sm dark" data-a="next"' +
            (st.i < N - 1 ? '' : ' disabled') +
            '>下一个</button></div>';
        } else if (st.mode === 'pick') {
          h =
            card(
              pic(x, st.i),
              '<div class="cw-voc-b"><div class="cw-voc-qn">第 ' +
                (st.k + 1) +
                ' / ' +
                N +
                ' 题 · 选出对应的单词</div><div class="cw-voc-cn">' +
                (x.pos ? '<em>' + E(x.pos) + '</em>' : '') +
                E(x.cn) +
                '</div><div class="cw-voc-opts">' +
                st.opts
                  .map(function (j) {
                    var c = st.picked < 0 ? '' : j === st.i ? ' ok' : j === st.picked ? ' bad' : ' dim';
                    return (
                      '<button type="button" class="cw-opt' +
                      c +
                      '" data-o="' +
                      j +
                      '"><span>' +
                      E(p.words[j].w) +
                      '</span></button>'
                    );
                  })
                  .join('') +
                '</div></div>',
            ) +
            '<div class="cw-row cw-voc-ctl"><span class="cw-voc-fb">' +
            (st.picked < 0
              ? ''
              : st.picked === st.i
                ? '<b class="ok">答对了</b>'
                : '<b class="bad">正确答案：' + E(x.w) + '</b>') +
            '</span><span style="flex:1"></span>' +
            (st.picked >= 0
              ? '<button type="button" class="cw-btn dark" data-a="nq">' +
                (st.k >= N - 1 ? '看结果' : '下一题') +
                '</button>'
              : '') +
            '</div>';
        } else {
          var right =
            st.typed !== null && st.typed.trim().toLowerCase().replace(/\s+/g, ' ') === x.w.toLowerCase();
          h =
            card(
              pic(x, st.i),
              '<div class="cw-voc-b"><div class="cw-voc-qn">第 ' +
                (st.k + 1) +
                ' / ' +
                N +
                ' 题 · 听发音，把单词拼出来</div><div class="cw-voc-cn">' +
                (x.pos ? '<em>' + E(x.pos) + '</em>' : '') +
                E(x.cn) +
                '</div>' +
                (st.typed === null
                  ? '<input class="cw-voc-in" type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="在这里拼写，按回车检查">'
                  : '<div class="cw-voc-ans ' +
                    (right ? 'ok' : 'bad') +
                    '">' +
                    (right ? '' : '<s>' + E(st.typed || '（没写）') + '</s>') +
                    '<b>' +
                    E(x.w) +
                    '</b></div>') +
                '</div>',
            ) +
            '<div class="cw-row cw-voc-ctl"><button type="button" class="cw-btn pri" data-a="say">' +
            CW.ICO.sound +
            '<span>再听一遍</span></button>' +
            (st.typed === null
              ? '<button type="button" class="cw-btn" data-a="chk">检查</button>'
              : '<span class="cw-voc-fb"><b class="' +
                (right ? 'ok' : 'bad') +
                '">' +
                (right ? '拼对了' : '再记一记') +
                '</b></span>') +
            '<span style="flex:1"></span>' +
            (st.typed !== null
              ? '<button type="button" class="cw-btn dark" data-a="nq">' +
                (st.k >= N - 1 ? '看结果' : '下一题') +
                '</button>'
              : '') +
            '</div>';
        }
        main.innerHTML = h;
        listDraw();
        var inp = main.querySelector('.cw-voc-in');
        if (inp && !env.edit)
          try {
            inp.focus({ preventScroll: true });
          } catch (e) {}
      }
      function check() {
        var inp = main.querySelector('.cw-voc-in');
        if (!inp) return;
        st.typed = inp.value;
        var x = p.words[st.i];
        st.res[st.i] = st.typed.trim().toLowerCase().replace(/\s+/g, ' ') === x.w.toLowerCase() ? 1 : 0;
        draw();
      }
      CW.on(env, w, 'keydown', function (e) {
        if (e.key === 'Enter' && e.target.classList.contains('cw-voc-in')) {
          e.preventDefault();
          check();
        }
        e.stopPropagation();
      });
      CW.on(env, w, 'click', function (e) {
        var tl = e.target.closest('.cw-voc-t');
        if (tl && st.mode === 'board') {
          tap(+tl.getAttribute('data-t'));
          return;
        }
        var o = e.target.closest('[data-o]');
        if (o && st.picked < 0) {
          st.picked = +o.getAttribute('data-o');
          st.res[st.i] = st.picked === st.i ? 1 : 0;
          say(st.i);
          draw();
          return;
        }
        var li = e.target.closest('.cw-voc-g button');
        if (li && st.mode === 'learn') {
          st.i = +li.getAttribute('data-i');
          st.flip = false;
          draw();
          say(st.i);
          return;
        }
        if (li && st.mode === 'board' && !st.bd.g) {
          tap(+li.getAttribute('data-i'));
          return;
        }
        var b = e.target.closest('[data-a]');
        if (!b) {
          if (e.target.closest('.cw-voc-card') && st.mode === 'learn') {
            st.flip = !st.flip;
            draw();
          }
          return;
        }
        var a = b.getAttribute('data-a');
        if (a === 'find') findStart();
        else if (a === 'quit') {
          st.bd = { sel: -1, names: false, g: null };
          st.res = {};
          draw();
        } else if (a === 'names') {
          st.bd.names = !st.bd.names;
          draw();
        } else if (a === 'again1') {
          if (st.bd.g && st.bd.g.k < N) say(st.bd.g.ord[st.bd.g.k]);
        } else if (a === 'say') say(st.i);
        else if (a === 'eg') say(st.i, true);
        else if (a === 'flip') {
          st.flip = !st.flip;
          draw();
        } else if (a === 'prev' || a === 'next') {
          st.i = CW.clamp(st.i + (a === 'next' ? 1 : -1), 0, N - 1);
          st.flip = false;
          draw();
          say(st.i);
        } else if (a === 'chk') check();
        else if (a === 'nq') {
          st.k++;
          if (st.k < N) {
            st.i = st.ord[st.k];
            ask();
            draw();
            if (st.mode === 'spell') say(st.i);
          } else {
            st.picked = -1;
            st.typed = null;
            draw();
          }
        } else if (a === 'again') {
          st.res = {};
          st.k = 0;
          st.ord = shuffle(st.ord);
          st.i = st.ord[0];
          ask();
          draw();
          if (st.mode === 'spell') say(st.i);
        }
      });
      draw();
    },
  });

  /* ---------- 英语：情景对话（语文的分角色朗读也能用） ---------- */
  CW.def('dialog', {
    name: '情景对话',
    sub: ['英语', '语文'],
    ico: '话',
    desc: '不同角色不同嗓音，整段播放、逐句跟读、分角色扮演',
    imgStyle: '明快的校园生活插画，人物友好，画面里不要出现任何文字',
    imgSize: '4:3',
    ai: '{"scene":"在哪里、谁和谁、在做什么（中文一句话）","roles":["Tom","Lucy"],"lines":[{"r":"Tom","en":"Good morning!","cn":"早上好！"}],"imgPrompt":"场景画面描述"}（6–12 句，句子用学生学过的词和句型；语文的分角色朗读把 lang 写成 "zh"，台词写在 en 里）',
    fields: [
      { k: 'scene', l: '情景', t: 'text' },
      {
        k: 'lang',
        l: '语言',
        t: 'sel',
        opts: [
          ['en', '英语'],
          ['zh', '中文（分角色朗读）'],
        ],
      },
      { k: 'roles', l: '角色（一行一个）', t: 'lines' },
      {
        k: 'lines',
        l: '对话',
        t: 'list',
        row: 'en',
        add: '加一句',
        max: 40,
        of: [
          { k: 'r', l: '谁说的（角色名）', t: 'text' },
          { k: 'en', l: '台词', t: 'area', rows: 2 },
          { k: 'cn', l: '中文', t: 'text' },
          { k: 'audio', l: '配音（不放就用浏览器朗读）', t: 'audio', say: 'en', role: 'r' },
        ],
      },
      {
        k: 'img',
        l: '场景图',
        t: 'img',
        alt: function (o) {
          return o.scene;
        },
      },
      { k: 'imgPrompt', l: '画面描述（给图像模型）', t: 'area', rows: 2 },
    ],
    presets: [
      {
        name: '开学第一天',
        sub: ['英语'],
        desc: '问候与自我介绍',
        title: 'Nice to meet you',
        p: {
          scene: '开学第一天，李明和珍妮在校门口认识了',
          roles: ['Li Ming', 'Jenny'],
          lines: [
            {
              r: 'Li Ming',
              en: "Good morning! I'm Li Ming. What's your name?",
              cn: '早上好！我叫李明。你叫什么名字？',
            },
            { r: 'Jenny', en: 'Good morning, Li Ming! My name is Jenny.', cn: '早上好，李明！我叫珍妮。' },
            { r: 'Li Ming', en: 'Nice to meet you, Jenny.', cn: '很高兴认识你，珍妮。' },
            {
              r: 'Jenny',
              en: 'Nice to meet you, too. Which class are you in?',
              cn: '我也很高兴认识你。你在哪个班？',
            },
            {
              r: 'Li Ming',
              en: "I'm in Class Two, Grade Seven. How about you?",
              cn: '我在七年级二班。你呢？',
            },
            {
              r: 'Jenny',
              en: "Me too! Let's go to the classroom together.",
              cn: '我也是！我们一起去教室吧。',
            },
            { r: 'Li Ming', en: "Great! Let's go.", cn: '太好了！走吧。' },
          ],
        },
      },
      {
        name: '口语交际 · 劝告',
        sub: ['语文'],
        desc: '中文分角色朗读：怎样劝，别人才听得进去',
        title: '口语交际 · 劝告',
        p: {
          lang: 'zh',
          scene: '课间，小宁看见同桌小安趴在走廊的栏杆上往下看',
          roles: ['小宁', '小安'],
          lines: [
            { r: '小宁', en: '小安，趴在栏杆上太危险了，万一没站稳，会摔下去的。', cn: '先说清楚危险在哪里' },
            { r: '小安', en: '没事儿，我就看一眼楼下的花坛，一会儿就下来。' },
            { r: '小宁', en: '我知道你想看花。可是身子探出去，很容易失去平衡。', cn: '先体谅对方，再讲道理' },
            { r: '小安', en: '可是站在这里，什么也看不见呀。' },
            { r: '小宁', en: '咱们下楼去看好不好？走到花坛边上，看得还更清楚呢。', cn: '给一个更好的办法' },
            { r: '小安', en: '这倒是个好主意。谢谢你提醒我，我以后不趴栏杆了。' },
            { r: '小宁', en: '不客气。走，我陪你一起下去！' },
          ],
        },
      },
    ],
    norm: function (p) {
      var roles = CW.lines(p.roles)
        .map(function (r) {
          return CW.str(r, 20);
        })
        .slice(0, 6);
      var lines = CW.arr(p.lines)
        .map(function (l) {
          l = l || {};
          var r = l.r !== undefined ? l.r : l.role;
          if (typeof r === 'string' && !/^\d+$/.test(r.trim())) {
            var nm = r.trim(),
              k = roles.indexOf(nm);
            if (k < 0 && nm && roles.length < 6) {
              roles.push(nm);
              k = roles.length - 1;
            }
            r = Math.max(0, k);
          }
          return {
            r: parseInt(r, 10) || 0,
            en: CW.str(l.en || l.t || l.text, 500).trim(),
            cn: CW.str(l.cn || l.zh, 500),
            audio: CW.str(l.audio),
          };
        })
        .filter(function (l) {
          return l.en;
        })
        .slice(0, 40);
      if (!roles.length) roles = ['A', 'B'];
      lines.forEach(function (l) {
        l.r = CW.clamp(l.r, 0, 99) % roles.length;
      });
      return {
        scene: CW.str(p.scene, 200),
        img: CW.str(p.img),
        ai: !!p.ai,
        roles: roles,
        lines: lines,
        lang: p.lang === 'zh' ? 'zh' : 'en',
      };
    },
    mount: function (host, p, env) {
      var n = p.lines.length;
      if (!n) {
        host.innerHTML = '<div class="cw-empty">还没有对话</div>';
        return;
      }
      var st = { i: -1, run: false, cn: true, slow: false, me: {}, tok: 0, wait: false },
        en = p.lang === 'en';
      var w = el(
        'div',
        'cw-dlg',
        '<div class="cw-col cw-dlg-l"></div><div class="cw-panel cw-dlg-r"><div class="cw-dlg-list cw-scroll"></div><div class="cw-row cw-dlg-ctl"></div></div>',
        host,
      );
      var left = w.querySelector('.cw-dlg-l'),
        list = w.querySelector('.cw-dlg-list'),
        ctl = w.querySelector('.cw-dlg-ctl');
      function col(r) {
        return CW.PAL[r % CW.PAL.length];
      }
      function ini(r) {
        var s = p.roles[r] || '?';
        return E(/[A-Za-z]/.test(s.charAt(0)) ? s.charAt(0).toUpperCase() : s.slice(-1));
      }
      var u = p.img && env.asset(p.img),
        pS = el('div', 'cw-panel cw-dlg-scene', '', left);
      pS.innerHTML =
        (u
          ? '<div class="cw-img"><img src="' +
            E(u) +
            '" alt="" draggable="false">' +
            (p.ai ? '<span class="cw-ai">示意图 · AI 生成</span>' : '') +
            '</div>'
          : '<div class="cw-dlg-stage">' +
            p.roles
              .slice(0, 4)
              .map(function (r, k) {
                return (
                  '<div class="cw-dlg-av" data-r="' +
                  k +
                  '"><i style="background:' +
                  col(k) +
                  '">' +
                  ini(k) +
                  '</i><span>' +
                  E(r) +
                  '</span></div>'
                );
              })
              .join('') +
            '</div>') + (p.scene ? '<div class="cw-dlg-sc">' + E(p.scene) + '</div>' : '');
      var pR = CW.panel(left, '分角色', 'cw-fill');
      function roles() {
        pR.innerHTML =
          '<div class="cw-dlg-roles">' +
          p.roles
            .map(function (r, k) {
              return (
                '<div class="cw-dlg-role' +
                (st.me[k] ? ' me' : '') +
                '"><i style="background:' +
                col(k) +
                '">' +
                ini(k) +
                '</i><b>' +
                E(r) +
                '</b><button type="button" class="cw-btn sm' +
                (st.me[k] ? ' on' : '') +
                '" data-me="' +
                k +
                '">' +
                (st.me[k] ? '学生来读 ✓' : '让学生来读') +
                '</button></div>'
              );
            })
            .join('') +
          '</div><div class="cw-dlg-tip">点了「让学生来读」的角色，播放到他的台词时会停下来等学生读。</div>';
      }
      list.innerHTML = p.lines
        .map(function (l, i) {
          return (
            '<div class="cw-dl ' +
            (l.r % 2 ? 'rt' : 'lf') +
            '" data-i="' +
            i +
            '"><i style="background:' +
            col(l.r) +
            '">' +
            ini(l.r) +
            '</i><div class="cw-dl-b" style="--c:' +
            col(l.r) +
            '"><small>' +
            E(p.roles[l.r]) +
            '</small><p>' +
            E(l.en) +
            '</p>' +
            (l.cn ? '<span>' + E(l.cn) + '</span>' : '') +
            '<em></em></div></div>'
          );
        })
        .join('');
      var rows = list.querySelectorAll('.cw-dl');
      function ui() {
        each(rows, function (r, k) {
          r.classList.toggle('cur', k === st.i);
          r.classList.toggle('wait', k === st.i && st.wait);
        });
        each(pS.querySelectorAll('.cw-dlg-av'), function (a) {
          a.classList.toggle('on', st.i >= 0 && +a.getAttribute('data-r') === p.lines[st.i].r);
        });
        list.classList.toggle('nocn', !st.cn);
        ctl.innerHTML = '';
        CW.btn(
          ctl,
          (st.run ? CW.ICO.pause : CW.ICO.play) +
            '<span>' +
            (st.run ? '暂停' : st.i > 0 ? '接着放' : '播放对话') +
            '</span>',
          function () {
            if (st.run) {
              st.run = false;
              st.tok++;
              st.wait = false;
              CW.hush(env);
              ui();
            } else {
              st.run = true;
              go(st.i < 0 || st.i >= n - 1 ? 0 : st.i);
            }
          },
          'pri',
        );
        CW.btn(ctl, CW.ICO.step + '<span>下一句</span>', function () {
          st.run = false;
          go(st.i + 1 >= n ? 0 : st.i + 1);
        });
        CW.btn(ctl, CW.ICO.reset + '<span>重来</span>', function () {
          st.run = false;
          st.tok++;
          st.wait = false;
          st.i = -1;
          CW.hush(env);
          list.scrollTop = 0;
          ui();
        });
        var sp = el('span', '', '', ctl);
        sp.style.flex = '1';
        if (
          p.lines.some(function (l) {
            return l.cn;
          })
        )
          CW.check(ctl, '显示中文', st.cn, function (v) {
            st.cn = v;
            list.classList.toggle('nocn', !v);
          });
        CW.seg(
          ctl,
          [
            ['0', '常速'],
            ['1', '慢速'],
          ],
          st.slow ? '1' : '0',
          function (v) {
            st.slow = v === '1';
          },
        );
      }
      function go(i) {
        var tok = ++st.tok;
        st.wait = false;
        if (i >= n) {
          st.run = false;
          st.i = -1;
          ui();
          return;
        }
        st.i = i;
        var l = p.lines[i];
        ui();
        var r = rows[i];
        list.scrollTop = Math.max(0, r.offsetTop - list.clientHeight / 2 + r.offsetHeight / 2);
        function next() {
          if (tok !== st.tok) return;
          st.wait = false;
          if (st.run)
            CW.after(env, 420, function () {
              if (tok === st.tok) go(i + 1);
            });
          else ui();
        }
        if (st.me[l.r]) {
          var T =
            Math.max(3, (en ? l.en.split(/\s+/).length * 0.62 : l.en.length * 0.36) + 1.5) *
            (st.slow ? 1.35 : 1);
          st.wait = true;
          ui();
          var bar = rows[i].querySelector('em');
          bar.innerHTML =
            '<b>该你了</b><u><s style="animation-duration:' +
            T.toFixed(1) +
            's"></s></u><button type="button" data-done="1">读完了</button>';
          CW.after(env, T * 1000, next);
        } else
          CW.sayThen(
            env,
            { text: l.en, lang: p.lang, audio: l.audio, role: l.r, rate: st.slow ? 0.68 : en ? 0.92 : 0.9 },
            next,
          );
      }
      CW.on(env, w, 'click', function (e) {
        var m = e.target.closest('[data-me]');
        if (m) {
          var k = +m.getAttribute('data-me');
          st.me[k] = !st.me[k];
          roles();
          return;
        }
        if (e.target.closest('[data-done]')) {
          var keep = st.run;
          st.tok++;
          st.wait = false;
          if (keep) go(st.i + 1);
          else ui();
          return;
        }
        var r = e.target.closest('.cw-dl');
        if (r) {
          st.run = false;
          go(+r.getAttribute('data-i'));
        }
      });
      roles();
      ui();
    },
  });

  /* ---------- 英语：跟读（语文朗读也能用） ---------- */
  function toks(s, lang) {
    return lang === 'en'
      ? CW.str(s)
          .replace(/[’‘]/g, "'")
          .match(/[A-Za-z0-9']+|[^A-Za-z0-9'\s]+/g) || []
      : Array.from(CW.str(s).replace(/\s+/g, ''));
  }
  function isWord(t, lang) {
    return lang === 'en' ? /[A-Za-z0-9]/.test(t) : /[㐀-鿿]/.test(t);
  }
  function key(t) {
    return t.toLowerCase().replace(/^'+|'+$/g, '');
  }
  /* 把听到的和原句对一对：返回 { hit: [原句每个词对没对上], score } */
  CW.readScore = function (target, heard, lang) {
    var a = toks(target, lang)
        .filter(function (t) {
          return isWord(t, lang);
        })
        .map(key),
      b = toks(heard, lang)
        .filter(function (t) {
          return isWord(t, lang);
        })
        .map(key),
      n = a.length,
      m = b.length,
      i,
      j;
    var L = [];
    for (i = 0; i <= n; i++) {
      L[i] = [];
      for (j = 0; j <= m; j++) L[i][j] = 0;
    }
    for (i = n - 1; i >= 0; i--)
      for (j = m - 1; j >= 0; j--)
        L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
    var hit = [];
    i = 0;
    j = 0;
    while (i < n && j < m) {
      if (a[i] === b[j]) {
        hit[i] = true;
        i++;
        j++;
      } else if (L[i + 1][j] >= L[i][j + 1]) {
        hit[i] = false;
        i++;
      } else j++;
    }
    for (; i < n; i++) hit[i] = false;
    var ok = hit.filter(Boolean).length,
      extra = Math.max(0, m - ok);
    return {
      hit: hit,
      score: n ? Math.max(0, Math.round((ok / n) * 100 - Math.min(15, (extra / n) * 25))) : 0,
    };
  };
  CW.def('shadow', {
    name: '跟读',
    sub: ['英语', '语文'],
    ico: '读',
    desc: '听示范、跟着读，语音识别对一对，读漏读错的词标出来',
    ai: '{"lang":"en","items":[{"en":"How are you today?","cn":"你今天好吗？"}]}（5–8 句，由易到难；语文朗读把 lang 写成 "zh"，句子写在 en 里）',
    fields: [
      {
        k: 'lang',
        l: '语言',
        t: 'sel',
        opts: [
          ['en', '英语'],
          ['zh', '中文'],
        ],
      },
      {
        k: 'items',
        l: '句子',
        t: 'list',
        row: 'en',
        add: '加一句',
        max: 30,
        of: [
          { k: 'en', l: '句子', t: 'area', rows: 2 },
          { k: 'cn', l: '中文 / 提示', t: 'text' },
          { k: 'audio', l: '示范朗读（不放就用浏览器朗读）', t: 'audio', say: 'en' },
        ],
      },
    ],
    presets: [
      {
        name: '日常用语跟读',
        sub: ['英语'],
        desc: '5 句英语，读完自动打分',
        title: 'Read after me',
        p: {
          lang: 'en',
          items: [
            { en: 'How are you today?', cn: '你今天好吗？' },
            { en: 'I usually get up at six thirty.', cn: '我通常六点半起床。' },
            { en: 'What do you want to be when you grow up?', cn: '你长大以后想做什么？' },
            { en: 'Could you please tell me how to get to the library?', cn: '你能告诉我去图书馆怎么走吗？' },
            { en: 'Practice makes perfect.', cn: '熟能生巧。' },
          ],
        },
      },
      {
        name: '古诗朗读',
        sub: ['语文'],
        desc: '中文跟读：《春晓》',
        title: '跟我读 · 春晓',
        p: {
          lang: 'zh',
          items: [
            { en: '春眠不觉晓，处处闻啼鸟。', cn: '读出春天早晨的舒畅' },
            { en: '夜来风雨声，花落知多少。', cn: '语速放慢，带一点惋惜' },
          ],
        },
      },
    ],
    norm: function (p) {
      var lang = p.lang === 'zh' ? 'zh' : 'en';
      return {
        lang: lang,
        items: CW.arr(p.items || p.lines)
          .map(function (x) {
            x = typeof x === 'string' ? { en: x } : x || {};
            return {
              en: CW.str(x.en || x.t || x.text, 400).trim(),
              cn: CW.str(x.cn || x.zh, 300),
              audio: CW.str(x.audio),
            };
          })
          .filter(function (x) {
            return x.en;
          })
          .slice(0, 30),
      };
    },
    mount: function (host, p, env) {
      var N = p.items.length;
      if (!N) {
        host.innerHTML = '<div class="cw-empty">还没有句子</div>';
        return;
      }
      var SR = window.SpeechRecognition || window.webkitSpeechRecognition,
        canRec = !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder);
      var engine = env.asr ? 'api' : SR ? 'web' : canRec ? 'rec' : 'none',
        en = p.lang === 'en';
      var st = { i: 0, rec: false, busy: false, res: {}, urls: {}, err: '', stop: null, tok: 0 };
      var w = el(
          'div',
          'cw-shd',
          '<div class="cw-panel cw-shd-list cw-scroll"></div><div class="cw-panel cw-shd-main"></div>',
          host,
        ),
        list = w.querySelector('.cw-shd-list'),
        main = w.querySelector('.cw-shd-main');
      function lab(s) {
        return s >= 90 ? '很棒' : s >= 75 ? '不错' : s >= 55 ? '还差一点' : '再来一次';
      }
      function colS(s) {
        return s >= 90 ? '#1d9a57' : s >= 75 ? '#2f7ff0' : s >= 55 ? '#e89a0c' : '#e5483b';
      }
      function draw() {
        var it = p.items[st.i],
          r = st.res[st.i],
          tk = toks(it.en, p.lang),
          k = 0,
          len = it.en.length;
        list.innerHTML = p.items
          .map(function (x, i) {
            var q = st.res[i];
            return (
              '<button type="button" data-i="' +
              i +
              '" class="' +
              (i === st.i ? 'on' : '') +
              '"><i>' +
              (i + 1) +
              '</i><span>' +
              E(x.en) +
              '</span>' +
              (q && q.score !== undefined
                ? '<b style="background:' + colS(q.score) + '">' + q.score + '</b>'
                : q
                  ? '<b style="background:#9a9a97">已读</b>'
                  : '') +
              '</button>'
            );
          })
          .join('');
        var sent = tk
          .map(function (t, j) {
            if (!isWord(t, p.lang)) return '<span class="pu">' + E(t) + '</span>';
            var h = r && r.hit ? (r.hit[k] ? ' ok' : ' bad') : '';
            k++;
            return (en && j ? ' ' : '') + '<span class="wd' + h + '">' + E(t) + '</span>';
          })
          .join('');
        var hint =
          engine === 'api'
            ? '用设置里配的语音识别模型打分'
            : engine === 'web'
              ? '用浏览器自带的语音识别打分（需要联网，Edge 浏览器最稳）'
              : engine === 'rec'
                ? '这个浏览器不能自动打分：录下来，和示范对比着听'
                : '这个浏览器用不了麦克风，只能听示范';
        main.innerHTML =
          '<div class="cw-shd-no">第 ' +
          (st.i + 1) +
          ' / ' +
          N +
          ' 句</div><div class="cw-shd-s' +
          (en ? '' : ' zh') +
          '" style="font-size:' +
          (en ? (len > 70 ? 42 : len > 40 ? 52 : 64) : len > 24 ? 50 : 66) +
          'px">' +
          sent +
          '</div>' +
          (it.cn ? '<div class="cw-shd-cn">' + E(it.cn) + '</div>' : '') +
          '<div class="cw-row cw-shd-ctl"><button type="button" class="cw-btn" data-a="say">' +
          CW.ICO.sound +
          '<span>听示范</span></button><button type="button" class="cw-btn pri cw-shd-mic' +
          (st.rec ? ' rec' : '') +
          '" data-a="rec"' +
          (engine === 'none' || st.busy ? ' disabled' : '') +
          '>' +
          CW.ICO.mic +
          '<span>' +
          (st.rec ? '读完了，点这里' : st.busy ? '正在识别…' : r ? '再读一次' : '开始跟读') +
          '</span></button>' +
          (st.urls[st.i]
            ? '<button type="button" class="cw-btn" data-a="me">' +
              CW.ICO.play +
              '<span>听我读的</span></button>'
            : '') +
          '</div>' +
          '<div class="cw-shd-res">' +
          (st.err
            ? '<div class="cw-tip bad">' + E(st.err) + '</div>'
            : r && r.score !== undefined
              ? '<div class="cw-shd-sc" style="--c:' +
                colS(r.score) +
                '"><b>' +
                r.score +
                '</b><span>' +
                lab(r.score) +
                '</span></div><div class="cw-shd-fb"><div><span>识别到的</span>' +
                (r.heard ? E(r.heard) : '（没有听清）') +
                '</div>' +
                (r.missed.length
                  ? '<div><span>再注意</span><em>' + r.missed.map(E).join(en ? '、' : ' ') + '</em></div>'
                  : '<div><span>结果</span>每个' + (en ? '词' : '字') + '都读到了</div>') +
                '</div>'
              : r
                ? '<div class="cw-tip">录好了。点「听我读的」，再点「听示范」，对比一下。</div>'
                : st.rec
                  ? '<div class="cw-shd-wave"><i></i><i></i><i></i><i></i><i></i></div>'
                  : '<div class="cw-shd-hint">' + hint + '<br>识别结果只是帮你找问题，分数仅供参考。</div>') +
          '</div>' +
          '<div class="cw-row cw-shd-nav"><button type="button" class="cw-btn sm" data-a="prev"' +
          (st.i ? '' : ' disabled') +
          '>上一句</button><button type="button" class="cw-btn sm dark" data-a="next"' +
          (st.i < N - 1 ? '' : ' disabled') +
          '>下一句</button></div>';
      }
      function grade(heard) {
        var it = p.items[st.i],
          g = CW.readScore(it.en, heard, p.lang),
          ws = toks(it.en, p.lang).filter(function (t) {
            return isWord(t, p.lang);
          });
        st.res[st.i] = {
          score: g.score,
          hit: g.hit,
          heard: CW.str(heard).trim(),
          missed: ws.filter(function (x, k) {
            return !g.hit[k];
          }),
        };
        if (g.score >= 90) CW.beep(880, 0.2);
        draw();
      }
      function start() {
        if (st.rec) {
          if (st.stop) st.stop();
          return;
        }
        CW.hush(env);
        st.err = '';
        st.rec = true;
        delete st.res[st.i];
        var i = st.i,
          heard = '',
          chunks = [],
          mr = null,
          stream = null,
          rec = null,
          done = false,
          tok = ++st.tok,
          it = p.items[i];
        function fail(m) {
          st.err = m;
        }
        function finish() {
          if (done) return;
          done = true;
          st.rec = false;
          st.stop = null;
          try {
            if (rec) rec.stop();
          } catch (e) {}
          var after = function (blob) {
            if (stream)
              stream.getTracks().forEach(function (t) {
                try {
                  t.stop();
                } catch (e) {}
              });
            if (tok !== st.tok || st.i !== i) {
              draw();
              return;
            }
            if (blob && blob.size) {
              if (st.urls[i]) URL.revokeObjectURL(st.urls[i]);
              st.urls[i] = URL.createObjectURL(blob);
            }
            if (engine === 'api' && blob && blob.size) {
              st.busy = true;
              draw();
              env.asr(blob, p.lang).then(
                function (t) {
                  st.busy = false;
                  if (st.i === i) grade(t);
                  else draw();
                },
                function (e) {
                  st.busy = false;
                  st.err = '语音识别没成功：' + ((e && e.message) || e);
                  draw();
                },
              );
            } else if (engine === 'web' && !st.err) grade(heard);
            else {
              if (!st.err && blob && blob.size) st.res[i] = { rec: true };
              draw();
            }
          };
          if (mr && mr.state !== 'inactive') {
            mr.onstop = function () {
              after(new Blob(chunks, { type: mr.mimeType || 'audio/webm' }));
            };
            try {
              mr.stop();
            } catch (e) {
              after(null);
            }
          } else after(null);
        }
        st.stop = finish;
        draw();
        CW.after(
          env,
          ((en ? it.en.split(/\s+/).length * 0.75 : it.en.length * 0.45) + 4) * 1000,
          function () {
            if (tok === st.tok) finish();
          },
        );
        if (engine === 'web') {
          try {
            rec = new SR();
            rec.lang = en ? 'en-US' : 'zh-CN';
            rec.interimResults = true;
            rec.continuous = true;
            rec.onresult = function (e) {
              var s = '';
              for (var k = 0; k < e.results.length; k++) s += e.results[k][0].transcript + ' ';
              heard = s;
            };
            rec.onerror = function (e) {
              var c = e && e.error;
              if (c === 'aborted') return;
              fail(
                c === 'not-allowed' || c === 'service-not-allowed'
                  ? '没有麦克风权限：在浏览器地址栏左边把麦克风打开'
                  : c === 'network'
                    ? '浏览器的语音识别连不上服务，可以换 Edge 浏览器试试'
                    : c === 'no-speech'
                      ? '没有听到声音，离麦克风近一点再试'
                      : '语音识别出错了（' + c + '）',
              );
              finish();
            };
            rec.onend = function () {
              finish();
            };
            rec.start();
          } catch (e) {
            fail('语音识别启动不了：' + ((e && e.message) || e));
            finish();
            return;
          }
        }
        if (canRec)
          navigator.mediaDevices.getUserMedia({ audio: true }).then(
            function (s) {
              stream = s;
              if (done) {
                s.getTracks().forEach(function (t) {
                  t.stop();
                });
                return;
              }
              try {
                mr = new MediaRecorder(s);
                mr.ondataavailable = function (e) {
                  if (e.data && e.data.size) chunks.push(e.data);
                };
                mr.start();
              } catch (e) {
                mr = null;
              }
            },
            function () {
              if (engine !== 'web') {
                fail('没有麦克风权限：在浏览器地址栏左边把麦克风打开');
                finish();
              }
            },
          );
      }
      CW.on(env, w, 'click', function (e) {
        var li = e.target.closest('.cw-shd-list button');
        if (li) {
          if (st.stop) st.stop();
          st.tok++;
          st.i = +li.getAttribute('data-i');
          st.err = '';
          st.rec = false;
          draw();
          return;
        }
        var b = e.target.closest('[data-a]');
        if (!b) return;
        var a = b.getAttribute('data-a'),
          it = p.items[st.i];
        if (a === 'say')
          CW.speak(env, { text: it.en, lang: p.lang, audio: it.audio, rate: en ? 0.88 : 0.82 });
        else if (a === 'rec') start();
        else if (a === 'me') {
          CW.hush(env);
          var au = new Audio(st.urls[st.i]);
          env.speaking = {
            stop: function () {
              try {
                au.pause();
              } catch (x) {}
              env.speaking = null;
            },
          };
          var pr = au.play();
          if (pr && pr.catch) pr.catch(function () {});
        } else if (a === 'prev' || a === 'next') {
          if (st.stop) st.stop();
          st.tok++;
          st.i = CW.clamp(st.i + (a === 'next' ? 1 : -1), 0, N - 1);
          st.err = '';
          st.rec = false;
          draw();
        }
      });
      CW.own(env, function () {
        st.tok++;
        if (st.stop) st.stop();
        Object.keys(st.urls).forEach(function (k) {
          try {
            URL.revokeObjectURL(st.urls[k]);
          } catch (e) {}
        });
      });
      draw();
    },
  });

  CW.css = CW.css.concat([
    '@keyframes cwKb1{from{transform:scale(1.03)}to{transform:scale(1.17) translate(-2.2%,-1.2%)}}',
    '@keyframes cwKb2{from{transform:scale(1.17) translate(2%,1%)}to{transform:scale(1.03)}}',
    '@keyframes cwKb3{from{transform:scale(1.12) translate(-2.6%,0)}to{transform:scale(1.12) translate(2.6%,0)}}',
    '@keyframes cwFade{from{opacity:0}to{opacity:1}}',
    /* 古诗 */
    '.cw-poem{position:absolute;inset:0;overflow:hidden;background:#1a1a1a}',
    '.cw-poem-l{position:absolute;inset:0;opacity:0;transition:opacity 1.5s ease;overflow:hidden}.cw-poem-l.on{opacity:1}',
    '.cw-poem-l .kb{position:absolute;left:0;top:0;width:100%;height:100%;object-fit:cover;border-radius:0;transform-origin:50% 50%}',
    '.cw-poem .cw-ai{left:22px;top:22px;right:auto;bottom:auto}',
    '.cw-poem-paper{position:absolute;right:54px;top:calc(50% - 25px);transform:translateY(-50%);max-height:744px;padding:50px 46px;background:linear-gradient(180deg,rgba(252,249,241,.94),rgba(247,242,230,.94));border-radius:8px;box-shadow:0 24px 70px rgba(0,0,0,.28),0 0 0 1px rgba(120,100,70,.16);writing-mode:vertical-rl}',
    '.cw-poem-paper::before,.cw-poem-paper::after{content:"";position:absolute;left:0;right:0;height:12px;background:#6f5a41;border-radius:6px}.cw-poem-paper::before{top:-6px}.cw-poem-paper::after{bottom:-6px}',
    '.cw-poem-txt{font-family:' + CW.KAI + ';color:#2a2622;line-height:1.3}',
    '.cw-poem-h{margin-block-end:.62em;white-space:nowrap}.cw-poem-h b{font-size:1.1em;letter-spacing:.2em;font-weight:700}',
    '.cw-poem-h span{font-size:.5em;color:#7d7163;margin-inline-start:1.3em;letter-spacing:.16em}',
    '.cw-poem-h em{display:inline-block;font-style:normal;font-size:.4em;width:1.6em;height:1.6em;line-height:1.6em;text-align:center;background:#c23a2e;color:#fff;border-radius:7px;margin-inline-start:.7em;letter-spacing:0;font-weight:700}',
    '.cw-poem-ln{white-space:nowrap;letter-spacing:.19em;margin-block-start:.42em;cursor:pointer;transition:opacity .5s}',
    '.cw-poem-ln i{font-style:normal;display:inline-block;transition:opacity .7s,color .4s,background .4s}.cw-poem-ln i.pu{color:#a3978a}',
    '.cw-poem.playing .cw-poem-ln i{opacity:0}.cw-poem.playing .cw-poem-ln.in i{opacity:1}.cw-poem.playing .cw-poem-ln.in{opacity:.42}.cw-poem.playing .cw-poem-ln.cur{opacity:1}',
    '.cw-poem.m-line .cw-poem-ln{opacity:.36}.cw-poem.m-line .cw-poem-ln.cur{opacity:1}',
    '.cw-poem.m-rec .cw-poem-ln:not(.show) i:not(:first-child):not(.pu){color:transparent;background:rgba(90,70,40,.12);border-radius:10px}',
    '.cw-poem-note{position:absolute;left:54px;bottom:112px;background:rgba(22,22,22,.66);color:#fff;font-size:27px;line-height:1.5;padding:14px 24px;border-radius:18px;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);animation:cwFade .6s}',
    '.cw-poem-note b{display:block;font-family:' +
      CW.KAI +
      ';font-size:21px;font-weight:400;opacity:.72;letter-spacing:.12em;margin-bottom:2px}',
    '.cw-poem-bar{position:absolute;left:54px;bottom:26px;display:flex;gap:10px;align-items:center;background:rgba(255,255,255,.95);border-radius:999px;padding:8px 10px;box-shadow:0 10px 34px rgba(0,0,0,.22)}',
    '.cw-poem-side{position:absolute;left:54px;top:54px;width:600px;max-height:640px;background:rgba(255,255,255,.97);border-radius:22px;padding:24px 26px;box-shadow:0 24px 70px rgba(0,0,0,.28);transform:translateX(-720px);transition:transform .35s ease;z-index:4}.cw-poem-side.on{transform:none}',
    '.cw-poem-about{font-size:21px;line-height:1.7;color:#333;margin-bottom:14px}',
    /* 生字 */
    '.cw-hz{display:grid;grid-template-columns:132px 1fr 440px;gap:18px;height:100%}',
    '.cw-hz-list{display:flex;flex-direction:column;gap:10px;padding:2px}',
    '.cw-stage .cw-hz-list button{background:#fff;border-radius:18px;box-shadow:0 0 0 1px #e6e6e3;padding:8px 0 10px;display:flex;flex-direction:column;align-items:center;flex:none}',
    '.cw-hz-list b{font-family:' +
      CW.KAI +
      ';font-size:54px;line-height:1.15;font-weight:400}.cw-hz-list span{font-size:16px;color:#7a7a77}',
    '.cw-stage .cw-hz-list button.on{background:#171717;color:#fff;box-shadow:none}.cw-hz-list button.on span{color:#c9c9c6}',
    '.cw-hz-main{display:flex;flex-direction:column;align-items:center;padding:22px 26px 18px}',
    '.cw-hz-cv{flex:none}.cw-hz-cv canvas{border-radius:26px;cursor:crosshair}',
    '.cw-hz-msg{height:44px;line-height:44px;font-size:21px;color:#5c5c5a;font-weight:600;white-space:nowrap}.cw-hz-msg.ok{color:#167a45}.cw-hz-msg.bad{color:#c23a2e}',
    '.cw-hz-ctl{width:100%;padding-top:14px;border-top:1px solid #ececea;margin-top:auto}',
    '.cw-hz-py{font-size:54px;font-weight:700;color:#2f7ff0;line-height:1.2;display:flex;align-items:center;gap:16px;min-height:66px}.cw-hz-py button{margin-left:auto}',
    '.cw-kv2{display:flex;gap:10px;margin-top:10px;flex-wrap:wrap}.cw-kv2 div{background:#f6f6f5;border-radius:12px;padding:6px 14px}.cw-kv2 span{font-size:14px;color:#7a7a77;display:block}.cw-kv2 b{font-size:20px}',
    '.cw-hz-words{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}.cw-stage .cw-hz-words button{font-family:' +
      CW.KAI +
      ';font-size:30px;padding:4px 16px;border-radius:12px;background:#f6f6f5}.cw-hz-words button b{color:#e5483b;font-weight:400}',
    '.cw-hz-no{font-size:18px;color:#7a7a77;line-height:1.7}',
    '.cw-hz-side .cw-fill .cw-pbody{height:calc(100% - 40px);overflow:hidden}',
    /* 结构图 */
    '.cw-tree{height:100%;display:flex;flex-direction:column;padding:16px 22px}.cw-tree-box{flex:1;min-height:0;position:relative;overflow:hidden}',
    '.cw-tree-in{position:absolute;left:0;top:0;width:6000px;height:4000px;transform-origin:0 0}.cw-tree-ln{position:absolute;left:0;top:0;pointer-events:none}',
    '.cw-tn{position:absolute;left:0;top:0;border-radius:16px;padding:11px 18px;cursor:default;max-width:330px;line-height:1.4}',
    '.cw-tn b{display:block;font-size:22px;font-weight:700}.cw-tn span{display:block;font-size:17px;color:#5c5c5a;margin-top:2px;line-height:1.45}',
    '.cw-tn.d0{background:#171717;color:#fff;padding:18px 28px;border-radius:22px;max-width:300px}.cw-tn.d0 b{font-size:30px}.cw-tn.d0 span{color:#c9c9c6}',
    '.cw-tn.d1{background:var(--c);color:#fff;max-width:340px}.cw-tn.d1 b{font-size:24px}.cw-tn.d1 span{color:rgba(255,255,255,.88)}',
    '.cw-tn.d2,.cw-tn.d3{background:#fff;box-shadow:0 0 0 1.5px #e2e2df,inset 5px 0 0 var(--c);padding-left:22px;max-width:400px}.cw-tn.d3 b{font-size:20px;font-weight:600}',
    '.cw-tn>i{position:absolute;right:-13px;top:50%;margin-top:-13px;width:26px;height:26px;border-radius:50%;background:#fff;color:#171717;box-shadow:0 0 0 2px var(--c);font-style:normal;font-size:14px;font-weight:700;display:grid;place-items:center;cursor:pointer}',
    '.cw-tn.open>i{display:none}.cw-tn.has{cursor:pointer}',
    '.cw-tree-ctl{padding-top:12px;border-top:1px solid #ececea}.cw-tree-cnt{font-size:16px;color:#9a9a97;margin-left:6px}.cw-tree-hint{margin-left:auto;font-size:16px;color:#b0b0ad}',
    /* 单词卡 */
    '.cw-voc{display:grid;grid-template-columns:1fr 470px;gap:18px;height:100%}',
    '.cw-voc-main{display:flex;flex-direction:column;padding:22px;min-height:0}',
    '.cw-voc-card{flex:1;min-height:0;display:grid;grid-template-columns:500px 1fr;gap:28px;align-items:center;cursor:pointer}',
    '.cw-voc-pic{position:relative;width:500px;height:500px;border-radius:28px;overflow:hidden;background:#f1f1ef}.cw-voc-pic img{width:100%;height:100%;object-fit:cover;display:block}',
    '.cw-voc-pic.emo,.cw-voc-tp.emo{display:grid;place-items:center;background:radial-gradient(circle at 32% 26%,#fff 0,rgba(255,255,255,.2) 62%),var(--c1)}.cw-voc-pic.emo span{font-size:290px;line-height:1;font-family:' +
      EFONT +
      ';filter:drop-shadow(0 16px 18px rgba(0,0,0,.16))}',
    '.cw-voc-card.nopic{grid-template-columns:1fr;justify-items:center;text-align:center}.cw-voc-card.nopic .cw-voc-b{width:100%;max-width:920px}.cw-voc-card.nopic .cw-voc-eg{display:inline-block;text-align:left}.cw-voc-card.nopic .cw-voc-ans{justify-content:center}',
    '.cw-voc-board{flex:1;min-height:0;display:grid;grid-template-columns:repeat(var(--n),1fr);grid-template-rows:repeat(var(--r),1fr);gap:14px}',
    '.cw-stage .cw-voc-t{display:flex;flex-direction:column;min-width:0;min-height:0;border-radius:22px;background:#fff;box-shadow:0 0 0 1.5px #e6e6e3 inset;padding:8px 8px 0;transition:transform .18s,opacity .18s,box-shadow .18s,filter .18s}',
    '.cw-voc-tp{position:relative;flex:1;min-height:0;border-radius:16px;overflow:hidden;background:#f1f1ef}.cw-voc-tp img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;display:block}.cw-voc-tp.emo span{font-size:var(--e);line-height:1;font-family:' +
      EFONT +
      ';filter:drop-shadow(0 8px 10px rgba(0,0,0,.14))}',
    '.cw-voc-tp.txt{display:grid;place-items:center;background:var(--c1)}.cw-voc-tp.txt span{font-size:calc(var(--f) * 1.05);font-weight:800;color:var(--c2);padding:0 10px;text-align:center;line-height:1.25}',
    '.cw-voc-t>b{flex:none;height:58px;display:grid;place-items:center;font-size:var(--f);font-weight:800;white-space:nowrap;overflow:hidden;max-width:100%}',
    '.cw-stage .cw-voc-t.on{transform:scale(1.035);box-shadow:0 0 0 4px var(--c) inset,0 14px 34px var(--c3);z-index:1}.cw-voc-t.on>b{color:var(--c2)}.cw-voc-t.dim{opacity:.42;filter:saturate(.5)}',
    '.cw-stage .cw-voc-t.ok{box-shadow:0 0 0 4px #22a35a inset}.cw-voc-t.ok>b{color:#167a45}.cw-stage .cw-voc-t.bad{box-shadow:0 0 0 4px #e5483b inset;animation:cwVocNo .42s}@keyframes cwVocNo{20%{transform:translateX(-9px)}45%{transform:translateX(8px)}70%{transform:translateX(-5px)}}',
    '.cw-voc-b{min-width:0}.cw-voc-w{font-weight:800;line-height:1.1;letter-spacing:-1px;word-break:break-word}.cw-voc-w2{font-size:34px;font-weight:700;color:#2f7ff0;margin-top:4px}',
    '.cw-voc-ph{font-size:34px;color:#7a7a77;margin-top:14px;font-family:"Lucida Sans Unicode","Arial Unicode MS","Segoe UI",sans-serif}.cw-voc-ph em,.cw-voc-cn em{font-style:italic;font-size:26px;color:#2f7ff0;margin:0 12px;font-family:Georgia,serif}.cw-voc-cn em{margin-left:0}',
    '.cw-voc-cn{font-size:66px;font-weight:800;line-height:1.25}',
    '.cw-voc-eg{margin-top:22px;border-left:5px solid #2f7ff0;padding-left:18px}.cw-voc-eg p{margin:0;font-size:32px;line-height:1.4}.cw-voc-eg p b{color:#2f7ff0}.cw-voc-eg span{font-size:23px;color:#7a7a77}',
    '.cw-voc-ctl{padding-top:16px;border-top:1px solid #ececea;margin-top:16px;min-height:63px}.cw-voc-pg{font-size:18px;color:#7a7a77;font-variant-numeric:tabular-nums;min-width:64px;text-align:center}',
    '.cw-voc-top{display:flex}.cw-voc-list{padding:14px}.cw-voc-g{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.cw-stage .cw-voc-g button{text-align:left;background:#f6f6f5;border-radius:14px;padding:9px 14px;min-width:0;box-shadow:inset 4px 0 0 transparent}.cw-voc-g b{display:block;font-size:21px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cw-voc-g span{font-size:16px;color:#7a7a77}',
    '.cw-stage .cw-voc-g button.on{background:#171717;color:#fff}.cw-voc-g button.on span{color:#c9c9c6}.cw-stage .cw-voc-g button.seen{box-shadow:inset 4px 0 0 #2f7ff0}.cw-stage .cw-voc-g button.ok{box-shadow:inset 4px 0 0 #1d9a57;background:#e9f6ee;color:#171717}.cw-stage .cw-voc-g button.bad{box-shadow:inset 4px 0 0 #e5483b;background:#fdecea;color:#171717}.cw-voc-g button.ok span,.cw-voc-g button.bad span{color:#7a7a77}',
    '.cw-voc-qn{font-size:19px;color:#9a9a97;margin-bottom:8px}.cw-voc-opts{display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:22px}.cw-voc-opts .cw-opt{justify-content:center;font-size:28px;font-weight:700;min-height:78px}',
    '.cw-voc-fb b{font-size:22px}.cw-voc-fb b.ok{color:#167a45}.cw-voc-fb b.bad{color:#c23a2e}',
    '.cw-stage .cw-voc-in{margin-top:24px;width:100%;height:84px;border-radius:18px;border:2.5px solid #dcdcd9;padding:0 24px;font-size:44px;font-weight:700;outline:none;background:#fff;letter-spacing:1px}.cw-stage .cw-voc-in:focus{border-color:#2f7ff0}',
    '.cw-voc-ans{margin-top:24px;font-size:50px;font-weight:800;display:flex;gap:22px;align-items:baseline;flex-wrap:wrap}.cw-voc-ans s{color:#c23a2e;font-weight:600;font-size:38px}.cw-voc-ans.ok b{color:#167a45}',
    '.cw-voc-end{flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:10px}.cw-voc-sc{font-size:150px;font-weight:800;color:#2f7ff0;line-height:1}.cw-voc-sc small{font-size:54px;color:#9a9a97}.cw-voc-end p{font-size:26px;color:#5c5c5a;margin:6px 0 22px}',
    /* 对话 */
    '.cw-dlg{display:grid;grid-template-columns:520px 1fr;gap:18px;height:100%}',
    '.cw-dlg-scene{padding:14px}.cw-dlg-scene .cw-img{height:330px}.cw-dlg-sc{font-size:19px;color:#5c5c5a;padding:10px 6px 0;line-height:1.5}',
    '.cw-dlg-stage{height:250px;border-radius:14px;background:linear-gradient(180deg,#eaf3ff,#f7f9fc);display:flex;align-items:center;justify-content:space-evenly}',
    '.cw-dlg-av{display:flex;flex-direction:column;align-items:center;gap:10px;transition:transform .25s}.cw-dlg-av i{width:104px;height:104px;border-radius:50%;display:grid;place-items:center;color:#fff;font-style:normal;font-size:46px;font-weight:800;box-shadow:0 10px 24px rgba(0,0,0,.14);transition:box-shadow .25s}.cw-dlg-av span{font-size:21px;font-weight:700}',
    '.cw-dlg-av.on{transform:translateY(-8px) scale(1.08)}.cw-dlg-av.on i{box-shadow:0 0 0 6px #fff,0 0 0 10px #171717}',
    '.cw-dlg-roles{display:flex;flex-direction:column;gap:10px}.cw-dlg-role{display:flex;align-items:center;gap:12px;background:#f6f6f5;border-radius:14px;padding:9px 12px}.cw-dlg-role i{width:40px;height:40px;border-radius:50%;display:grid;place-items:center;color:#fff;font-style:normal;font-weight:800;font-size:19px;flex:none}.cw-dlg-role b{font-size:21px;flex:1;min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cw-dlg-role.me{background:#e8f1fe}',
    '.cw-dlg-tip{font-size:16px;color:#9a9a97;margin-top:12px;line-height:1.6}',
    '.cw-dlg-r{display:flex;flex-direction:column;padding:18px 22px;min-height:0}.cw-dlg-list{flex:1;min-height:0;display:flex;flex-direction:column;gap:14px;padding:6px 8px 12px 4px;position:relative}',
    '.cw-dl{display:flex;gap:12px;align-items:flex-start;max-width:86%;cursor:pointer;flex:none}.cw-dl.rt{flex-direction:row-reverse;align-self:flex-end}',
    '.cw-dl>i{flex:none;width:46px;height:46px;border-radius:50%;display:grid;place-items:center;color:#fff;font-style:normal;font-weight:800;font-size:21px;margin-top:20px}',
    '.cw-dl-b{background:#f4f4f2;border-radius:6px 20px 20px 20px;padding:10px 18px 12px;transition:background .2s,box-shadow .2s;min-width:0}.cw-dl.rt .cw-dl-b{border-radius:20px 6px 20px 20px}',
    '.cw-dl-b small{font-size:15px;color:var(--c);font-weight:700;display:block}.cw-dl-b p{margin:0;font-size:27px;line-height:1.4;font-weight:600}.cw-dl-b span{display:block;font-size:19px;color:#7a7a77;margin-top:2px}.cw-dlg-list.nocn .cw-dl-b span{display:none}',
    '.cw-dl.cur .cw-dl-b{background:#fff;box-shadow:0 0 0 2.5px var(--c),0 10px 26px rgba(0,0,0,.1)}',
    '.cw-dl-b em{display:none;font-style:normal}.cw-dl.wait .cw-dl-b em{display:flex;align-items:center;gap:12px;margin-top:8px}.cw-dl-b em b{font-size:17px;color:#fff;background:#e5483b;border-radius:999px;padding:2px 12px}.cw-dl-b em u{flex:1;height:8px;border-radius:8px;background:#e4e4e1;overflow:hidden;min-width:120px;text-decoration:none}.cw-dl-b em s{display:block;height:100%;background:#e5483b;transform-origin:0 50%;animation:cwBar linear forwards}',
    '.cw-stage .cw-dl-b em button{font-size:17px;font-weight:700;color:#2f7ff0;white-space:nowrap}',
    '@keyframes cwBar{from{transform:scaleX(1)}to{transform:scaleX(0)}}',
    '.cw-dlg-ctl{padding-top:14px;border-top:1px solid #ececea}',
    /* 跟读 */
    '.cw-shd{display:grid;grid-template-columns:440px 1fr;gap:18px;height:100%}.cw-shd-list{padding:14px;display:flex;flex-direction:column;gap:8px}',
    '.cw-stage .cw-shd-list button{display:flex;gap:12px;align-items:center;text-align:left;background:#f6f6f5;border-radius:14px;padding:11px 14px;flex:none}.cw-shd-list i{flex:none;width:30px;height:30px;border-radius:50%;background:#e4e4e1;font-style:normal;font-weight:700;font-size:16px;display:grid;place-items:center}.cw-shd-list span{flex:1;min-width:0;font-size:19px;line-height:1.4;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}.cw-shd-list b{flex:none;color:#fff;border-radius:999px;font-size:16px;padding:2px 11px}',
    '.cw-stage .cw-shd-list button.on{background:#171717;color:#fff}.cw-shd-list button.on i{background:#fff;color:#171717}',
    '.cw-shd-main{display:flex;flex-direction:column;padding:28px 40px 22px;min-height:0}.cw-shd-no{font-size:19px;color:#9a9a97}',
    '.cw-shd-s{font-weight:800;line-height:1.35;margin-top:14px;letter-spacing:-.3px}.cw-shd-s.zh{font-family:' +
      CW.KAI +
      ';font-weight:400;letter-spacing:.08em}.cw-shd-s .wd{border-radius:8px;transition:color .3s,background .3s}.cw-shd-s .wd.ok{color:#167a45}.cw-shd-s .wd.bad{color:#c23a2e;background:#fdecea;text-decoration:underline wavy #e5483b;text-underline-offset:8px}.cw-shd-s .pu{color:#9a9a97}',
    '.cw-shd-cn{font-size:25px;color:#7a7a77;margin-top:12px}.cw-shd-ctl{margin-top:28px}',
    '.cw-stage .cw-shd-mic{height:58px;padding:0 28px;font-size:21px}.cw-stage .cw-shd-mic.rec{background:#e5483b;animation:cwPulse 1.2s ease-in-out infinite}',
    '@keyframes cwPulse{0%,100%{box-shadow:0 0 0 0 rgba(229,72,59,.5)}50%{box-shadow:0 0 0 16px rgba(229,72,59,0)}}',
    '.cw-shd-res{flex:1;min-height:0;margin-top:26px;display:flex;gap:28px;align-items:flex-start}.cw-shd-res .cw-tip{font-size:20px;flex:1}',
    '.cw-shd-sc{flex:none;width:170px;height:170px;border-radius:50%;border:12px solid var(--c);display:flex;flex-direction:column;align-items:center;justify-content:center;color:var(--c)}.cw-shd-sc b{font-size:66px;line-height:1;font-weight:800}.cw-shd-sc span{font-size:19px;font-weight:700;margin-top:2px}',
    '.cw-shd-fb{flex:1;min-width:0;display:flex;flex-direction:column;gap:10px;font-size:23px;line-height:1.5}.cw-shd-fb div{background:#f6f6f5;border-radius:14px;padding:10px 16px}.cw-shd-fb span{display:block;font-size:15px;color:#9a9a97}.cw-shd-fb em{font-style:normal;color:#c23a2e;font-weight:700}',
    '.cw-shd-hint{font-size:19px;color:#9a9a97;line-height:1.7}',
    '.cw-shd-wave{display:flex;gap:9px;align-items:center;height:80px}.cw-shd-wave i{width:10px;height:26px;border-radius:6px;background:#e5483b;animation:cwWave .9s ease-in-out infinite}.cw-shd-wave i:nth-child(2){animation-delay:.12s}.cw-shd-wave i:nth-child(3){animation-delay:.24s}.cw-shd-wave i:nth-child(4){animation-delay:.36s}.cw-shd-wave i:nth-child(5){animation-delay:.48s}',
    '@keyframes cwWave{0%,100%{transform:scaleY(.5)}50%{transform:scaleY(2.6)}}',
    '.cw-shd-nav{padding-top:14px;border-top:1px solid #ececea;justify-content:flex-end}',
  ]);
});
