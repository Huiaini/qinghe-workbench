/* =========================================================
   互动课件 · 运行内核（零依赖）
   这里面的代码会原样写进导出的课件 HTML，所以：
   - 不能用工作台的任何全局变量（S、UI、esc、$ …），只用 CW.* 和浏览器自带的接口
   - 不能出现反引号，也不能出现 script 的结束标签
   舞台固定 1600 × 900，整体缩放到屏幕大小；画布按缩放后的实际像素重画，放大也是清楚的
   ========================================================= */
var CW_PARTS = [];
CW_PARTS.push(function (CW) {
  CW.W = 1600;
  CW.H = 900;
  CW.HEAD = 76;
  CW.types = {};
  CW.order = [];
  /* 页面类型：{ name, sub[学科], ico, desc, ai(给推理模型看的参数说明), fields(编辑器表单), presets[{ name, desc, p }], norm(p), mount(host, p, env) } */
  CW.def = function (type, d) {
    d.type = type;
    CW.types[type] = d;
    CW.order.push(type);
  };

  /* ---------- 小工具 ---------- */
  CW.esc = function (s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };
  CW.clamp = function (v, a, b) {
    return Math.max(a, Math.min(b, v));
  };
  CW.lerp = function (a, b, t) {
    return a + (b - a) * t;
  };
  CW.num = function (v, d, a, b) {
    v = parseFloat(v);
    if (isNaN(v)) v = d;
    if (a !== undefined) v = Math.max(a, v);
    if (b !== undefined) v = Math.min(b, v);
    return v;
  };
  CW.str = function (v, max) {
    v = v == null ? '' : String(v);
    return max ? v.slice(0, max) : v;
  };
  CW.arr = function (v) {
    return Array.isArray(v) ? v : [];
  };
  CW.fx = function (v, d) {
    if (v === null || v === undefined || isNaN(v) || !isFinite(v)) return '—';
    d = d === undefined ? 2 : d;
    var s = (+v).toFixed(d);
    if (/^-0\.?0*$/.test(s)) s = s.slice(1);
    return s;
  };
  CW.trim0 = function (v, d) {
    var s = CW.fx(v, d === undefined ? 2 : d);
    return s.indexOf('.') >= 0 ? s.replace(/0+$/, '').replace(/\.$/, '') : s;
  };
  CW.rad = function (d) {
    return (d * Math.PI) / 180;
  };
  CW.deg = function (r) {
    return (r * 180) / Math.PI;
  };
  CW.uid = function (p) {
    return (p || 'x') + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };
  CW.el = function (tag, cls, html, host) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    if (host) host.appendChild(e);
    return e;
  };
  CW.COL = {
    blue: '#2f7ff0',
    red: '#e5483b',
    green: '#1d9a57',
    amber: '#e89a0c',
    violet: '#7a5af5',
    teal: '#14b0a6',
    ink: '#171717',
    ink2: '#5c5c5a',
    ink3: '#9a9a97',
    line: '#e6e6e3',
    pink: '#e2569a',
  };
  CW.PAL = ['#2f7ff0', '#e5483b', '#1d9a57', '#e89a0c', '#7a5af5', '#14b0a6', '#e2569a', '#8a6d3b'];
  /* 颜色调淡、调深、调透明：老一点的浏览器不认 CSS 的 color-mix，这几种颜色在这里算好了再交给样式用。
     k 是这种颜色占的比例（0–1）；to 写 'w' 掺白、'k' 掺黑，写 'a' 得到一个半透明的颜色 */
  CW.mix = function (hex, k, to) {
    var m = /^#?([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(hex || '') || [0, '2f', '7f', 'f0'],
      c = [parseInt(m[1], 16), parseInt(m[2], 16), parseInt(m[3], 16)];
    if (to === 'a') return 'rgba(' + c.join(',') + ',' + k + ')';
    var b = to === 'k' ? 0 : 255;
    return (
      'rgb(' +
      c
        .map(function (v) {
          return Math.round(v * k + b * (1 - k));
        })
        .join(',') +
      ')'
    );
  };
  /* 一组配套的颜色变量：--c 本色，--c1 很淡的底，--c2 深一点的字，--c3 半透明的光晕，--c4 浅浅的高亮 */
  CW.tones = function (hex) {
    return (
      '--c:' +
      hex +
      ';--c1:' +
      CW.mix(hex, 0.15, 'w') +
      ';--c2:' +
      CW.mix(hex, 0.8, 'k') +
      ';--c3:' +
      CW.mix(hex, 0.34, 'a') +
      ';--c4:' +
      CW.mix(hex, 0.2, 'a')
    );
  };

  /* 带公式的文字：工作台里用它自己的公式渲染（CW.mx）；导出的课件里，每一段 $…$ 去查预先渲染好的对照表（CW.mxMap） */
  CW.rich = function (s) {
    s = s == null ? '' : String(s);
    var h;
    if (s.indexOf('$') >= 0 && CW.mx) h = CW.mx(s);
    else if (s.indexOf('$') >= 0 && CW.mxMap)
      h = s
        .split(/(\$[^$]+\$)/)
        .map(function (seg) {
          return seg.charAt(0) === '$' && seg.length > 2 && CW.mxMap[seg] !== undefined
            ? CW.mxMap[seg]
            : CW.esc(seg).replace(/\n/g, '<br>');
        })
        .join('');
    else h = CW.esc(s).replace(/\n/g, '<br>');
    return h.replace(/\*\*([^*<]+)\*\*/g, '<b>$1</b>');
  };
  /* 一行一条的文字 → 数组 */
  CW.lines = function (v) {
    if (Array.isArray(v))
      return v
        .map(function (x) {
          return CW.str(x).trim();
        })
        .filter(Boolean);
    return CW.str(v)
      .split(/\n+/)
      .map(function (x) {
        return x.trim();
      })
      .filter(Boolean);
  };

  /* ---------- 清理：一个页面里的定时器、动画、事件都登记到 env.kill，换页时统一收掉 ---------- */
  CW.own = function (env, fn) {
    env.kill.push(fn);
    return fn;
  };
  CW.on = function (env, target, type, fn, opt) {
    target.addEventListener(type, fn, opt);
    env.kill.push(function () {
      target.removeEventListener(type, fn, opt);
    });
  };
  CW.every = function (env, ms, fn) {
    var t = setInterval(fn, ms);
    env.kill.push(function () {
      clearInterval(t);
    });
    return t;
  };
  CW.after = function (env, ms, fn) {
    var t = setTimeout(fn, ms);
    env.kill.push(function () {
      clearTimeout(t);
    });
    return t;
  };
  /* 动画循环：fn(dt 秒, t 累计秒)；返回 { run, stop(), start(), toggle() } */
  CW.loop = function (env, fn, auto) {
    var L = { run: false, t: 0 },
      last = 0,
      id = 0;
    function tick(now) {
      if (!L.run) return;
      var dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      L.t += dt;
      fn(dt, L.t);
      id = requestAnimationFrame(tick);
    }
    L.start = function () {
      if (L.run) return;
      L.run = true;
      last = performance.now();
      id = requestAnimationFrame(tick);
    };
    L.stop = function () {
      L.run = false;
      cancelAnimationFrame(id);
    };
    L.toggle = function () {
      if (L.run) L.stop();
      else L.start();
      return L.run;
    };
    env.kill.push(L.stop);
    if (auto) L.start();
    return L;
  };

  /* ---------- 控件 ---------- */
  CW.panel = function (host, title, cls) {
    var p = CW.el(
      'div',
      'cw-panel' + (cls ? ' ' + cls : ''),
      title ? '<div class="cw-ptitle">' + title + '</div>' : '',
      host,
    );
    return CW.el('div', 'cw-pbody', '', p);
  };
  /* 滑块：o = { label, min, max, step, val, unit, dec, on(v), fmt(v) } */
  CW.slider = function (host, o) {
    var dec = o.dec !== undefined ? o.dec : (String(o.step || 1).split('.')[1] || '').length;
    var w = CW.el(
      'div',
      'cw-slider',
      '<div class="cw-srow"><span class="cw-slabel">' +
        o.label +
        '</span><b class="cw-sval"></b></div><input type="range" min="' +
        o.min +
        '" max="' +
        o.max +
        '" step="' +
        (o.step || 1) +
        '" value="' +
        o.val +
        '"><div class="cw-sends"><span>' +
        CW.trim0(o.min, dec) +
        '</span><span>' +
        CW.trim0(o.max, dec) +
        '</span></div>',
      host,
    );
    var inp = w.querySelector('input'),
      out = w.querySelector('.cw-sval');
    function show() {
      var v = +inp.value;
      out.innerHTML = (o.fmt ? o.fmt(v) : CW.fx(v, dec)) + (o.unit ? '<small> ' + o.unit + '</small>' : '');
      var k = ((v - o.min) / (o.max - o.min || 1)) * 100;
      inp.style.setProperty('--k', k + '%');
    }
    inp.addEventListener('input', function () {
      show();
      if (o.on) o.on(+inp.value);
    });
    show();
    return {
      el: w,
      get: function () {
        return +inp.value;
      },
      set: function (v, quiet) {
        inp.value = v;
        show();
        if (!quiet && o.on) o.on(+inp.value);
      },
      range: function (a, b) {
        inp.min = a;
        inp.max = b;
        o.min = a;
        o.max = b;
        show();
      },
    };
  };
  /* 分段按钮：opts = [[值, 文字], …] */
  CW.seg = function (host, opts, val, on, cls) {
    var w = CW.el(
      'div',
      'cw-seg' + (cls ? ' ' + cls : ''),
      opts
        .map(function (x) {
          return (
            '<button type="button" data-v="' +
            CW.esc(x[0]) +
            '"' +
            (String(x[0]) === String(val) ? ' class="on"' : '') +
            '>' +
            x[1] +
            '</button>'
          );
        })
        .join(''),
      host,
    );
    var cur = val;
    w.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      cur = b.getAttribute('data-v');
      Array.prototype.forEach.call(w.children, function (c) {
        c.classList.toggle('on', c === b);
      });
      if (on) on(cur);
    });
    return {
      el: w,
      get: function () {
        return cur;
      },
      set: function (v) {
        cur = v;
        Array.prototype.forEach.call(w.children, function (c) {
          c.classList.toggle('on', c.getAttribute('data-v') === String(v));
        });
      },
    };
  };
  CW.btn = function (host, label, on, cls) {
    var b = CW.el('button', 'cw-btn' + (cls ? ' ' + cls : ''), label, host);
    b.type = 'button';
    if (on)
      b.addEventListener('click', function (e) {
        on(b, e);
      });
    return b;
  };
  CW.check = function (host, label, val, on) {
    var w = CW.el(
        'label',
        'cw-check',
        '<input type="checkbox"' + (val ? ' checked' : '') + '><span>' + label + '</span>',
        host,
      ),
      i = w.querySelector('input');
    i.addEventListener('change', function () {
      if (on) on(i.checked);
    });
    return {
      el: w,
      get: function () {
        return i.checked;
      },
      set: function (v) {
        i.checked = !!v;
      },
    };
  };
  /* 读数：items = [{ k, l 名称, u 单位, c 颜色 }]；set({ k: 值或文字 }) */
  CW.read = function (host, items, cols) {
    var w = CW.el(
      'div',
      'cw-reads',
      items
        .map(function (x) {
          return (
            '<div class="cw-read"' +
            (x.w ? ' style="grid-column:span ' + x.w + '"' : '') +
            ' data-k="' +
            x.k +
            '"><span>' +
            x.l +
            '</span><b' +
            (x.c ? ' style="color:' + x.c + '"' : '') +
            '>—</b>' +
            (x.u ? '<small>' + x.u + '</small>' : '') +
            '</div>'
          );
        })
        .join(''),
      host,
    );
    if (cols) w.style.gridTemplateColumns = 'repeat(' + cols + ', 1fr)';
    var map = {};
    Array.prototype.forEach.call(w.children, function (c) {
      map[c.getAttribute('data-k')] = c.querySelector('b');
    });
    return {
      el: w,
      set: function (o) {
        Object.keys(o).forEach(function (k) {
          if (map[k]) map[k].textContent = o[k];
        });
      },
    };
  };
  /* 引导问题：list = [{ q, a }] 或 ['问题', …] */
  CW.qa = function (host, list, title) {
    list = CW.arr(list)
      .map(function (x) {
        return typeof x === 'string'
          ? { q: x, a: '' }
          : { q: CW.str(x && (x.q || x.t || x.question)), a: CW.str(x && (x.a || x.answer || x.ans)) };
      })
      .filter(function (x) {
        return x.q;
      });
    if (!list.length) return null;
    var w = CW.el(
      'div',
      'cw-qa',
      (title ? '<div class="cw-qa-t">' + title + '</div>' : '') +
        list
          .map(function (x, i) {
            return (
              '<div class="cw-q"><i>' +
              (i + 1) +
              '</i><div class="cw-q-b"><div class="cw-q-q">' +
              CW.rich(x.q) +
              '</div>' +
              (x.a
                ? '<div class="cw-q-a">' + CW.rich(x.a) + '</div><button type="button">看参考答案</button>'
                : '') +
              '</div></div>'
            );
          })
          .join(''),
      host,
    );
    w.addEventListener('click', function (e) {
      var b = e.target.closest('button');
      if (!b) return;
      var q = b.closest('.cw-q'),
        on = q.classList.toggle('open');
      b.textContent = on ? '收起' : '看参考答案';
    });
    return w;
  };
  /* 舞台下面的「想一想」：一次只看一个问题，点序号换题，答案往上展开。要在量画布大小之前调用（它会占掉底部一条） */
  CW.qaBar = function (mid, list) {
    list = CW.arr(list)
      .map(function (x) {
        return typeof x === 'string'
          ? { q: x, a: '' }
          : { q: CW.str(x && (x.q || x.t || x.question)), a: CW.str(x && (x.a || x.answer || x.ans)) };
      })
      .filter(function (x) {
        return x.q;
      });
    if (!list.length) return null;
    mid.style.position = 'relative';
    mid.style.paddingBottom = '100px';
    var w = CW.el(
        'div',
        'cw-qbar',
        '<div class="cw-qbar-n">' +
          list
            .map(function (x, i) {
              return '<button type="button" data-i="' + i + '">' + (i + 1) + '</button>';
            })
            .join('') +
          '</div><div class="cw-qbar-b"><div class="cw-qbar-q"></div><div class="cw-qbar-a"></div></div><button type="button" class="cw-qbar-t"></button>',
        mid,
      );
    function show(i) {
      w.classList.remove('open');
      Array.prototype.forEach.call(w.querySelectorAll('.cw-qbar-n button'), function (b, k) {
        b.classList.toggle('on', k === i);
      });
      w.querySelector('.cw-qbar-q').innerHTML = '<b>想一想</b>' + CW.rich(list[i].q);
      w.querySelector('.cw-qbar-a').innerHTML = CW.rich(list[i].a);
      var t = w.querySelector('.cw-qbar-t');
      t.textContent = '看参考答案';
      t.style.display = list[i].a ? '' : 'none';
    }
    w.addEventListener('click', function (e) {
      var n = e.target.closest('.cw-qbar-n button');
      if (n) {
        show(+n.getAttribute('data-i'));
        return;
      }
      if (e.target.closest('.cw-qbar-t')) {
        var on = w.classList.toggle('open');
        w.querySelector('.cw-qbar-t').textContent = on ? '收起' : '看参考答案';
      }
    });
    show(0);
    return w;
  };
  /* 仿真类页面的版式：左边参数、中间舞台、右边图像和读数、下面引导问题 */
  CW.lab = function (host, o) {
    o = o || {};
    var w = CW.el('div', 'cw-lab', '', host);
    w.style.gridTemplateColumns =
      (o.left === 0 ? '' : (o.left || 340) + 'px ') +
      '1fr' +
      (o.right === 0 ? '' : ' ' + (o.right || 380) + 'px');
    var L = { el: w };
    if (o.left !== 0) L.left = CW.el('div', 'cw-col', '', w);
    L.mid = CW.el('div', 'cw-col cw-mid', '', w);
    if (o.right !== 0) L.right = CW.el('div', 'cw-col', '', w);
    return L;
  };
  CW.tip = function (host, html, cls) {
    return CW.el('div', 'cw-tip' + (cls ? ' ' + cls : ''), html, host);
  };

  /* ---------- 画布 ---------- */
  CW.canvas = function (host, w, h, env) {
    var el = CW.el('canvas', 'cw-cv', null, host),
      g = el.getContext('2d');
    var cv = { el: el, g: g, w: w, h: h, draw: null };
    el.style.width = w + 'px';
    el.style.height = h + 'px';
    cv.fit = function () {
      var k = (env && env.scale ? env.scale() : 1) * (window.devicePixelRatio || 1);
      k = CW.clamp(k, 0.5, 4);
      cv.k = k;
      var W = Math.round(w * k),
        H = Math.round(h * k);
      if (el.width !== W || el.height !== H) {
        el.width = W;
        el.height = H;
      }
    };
    cv.paint = function () {
      if (!cv.k) cv.fit();
      g.setTransform(cv.k, 0, 0, cv.k, 0, 0);
      g.clearRect(0, 0, w, h);
      if (cv.draw) cv.draw(g, w, h);
    };
    cv.pos = function (e) {
      var r = el.getBoundingClientRect(),
        t = e.touches && e.touches[0] ? e.touches[0] : e;
      return {
        x: ((t.clientX - r.left) / (r.width || 1)) * w,
        y: ((t.clientY - r.top) / (r.height || 1)) * h,
      };
    };
    /* 拖动：o = { down(p) → 返回要拖的东西或 null, move(target, p), up(target, p), hover(p) } */
    cv.drag = function (o) {
      var cur = null;
      function down(e) {
        var p = cv.pos(e);
        cur = o.down ? o.down(p, e) : true;
        if (cur != null && cur !== false) {
          e.preventDefault();
          try {
            el.setPointerCapture(e.pointerId);
          } catch (x) {}
          if (o.move) o.move(cur, p, e);
        } else cur = null;
      }
      function move(e) {
        var p = cv.pos(e);
        if (cur != null) {
          e.preventDefault();
          if (o.move) o.move(cur, p, e);
        } else if (o.hover) o.hover(p, e);
      }
      function up(e) {
        if (cur != null) {
          var p = cv.pos(e);
          if (o.up) o.up(cur, p, e);
          cur = null;
        }
      }
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointermove', move);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.style.touchAction = 'none';
    };
    cv.fit();
    if (env) {
      env.cvs.push(cv);
    }
    return cv;
  };
  CW.G = {
    line: function (g, x1, y1, x2, y2, c, w, dash) {
      g.save();
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(x2, y2);
      g.strokeStyle = c || '#171717';
      g.lineWidth = w || 2;
      if (dash) g.setLineDash(dash);
      g.lineCap = 'round';
      g.stroke();
      g.restore();
    },
    /* 箭头：o = { c 颜色, w 线宽, label, head 箭头大小, dash, lp 标签位置 0–1, lo 标签偏移 } */
    arrow: function (g, x1, y1, x2, y2, o) {
      o = o || {};
      var c = o.c || '#171717',
        w = o.w || 3,
        hd = o.head || 8 + w * 2,
        a = Math.atan2(y2 - y1, x2 - x1),
        len = Math.hypot(x2 - x1, y2 - y1);
      if (len < 1.5) return;
      g.save();
      g.strokeStyle = c;
      g.fillStyle = c;
      g.lineWidth = w;
      g.lineCap = 'round';
      if (o.dash) g.setLineDash(o.dash);
      var bx = x2 - Math.cos(a) * Math.min(hd * 0.8, len),
        by = y2 - Math.sin(a) * Math.min(hd * 0.8, len);
      g.beginPath();
      g.moveTo(x1, y1);
      g.lineTo(bx, by);
      g.stroke();
      g.setLineDash([]);
      g.beginPath();
      g.moveTo(x2, y2);
      g.lineTo(x2 - hd * Math.cos(a - 0.42), y2 - hd * Math.sin(a - 0.42));
      g.lineTo(x2 - hd * Math.cos(a + 0.42), y2 - hd * Math.sin(a + 0.42));
      g.closePath();
      g.fill();
      if (o.label) {
        var lp = o.lp === undefined ? 1 : o.lp,
          lo = o.lo === undefined ? 16 : o.lo,
          lx = x1 + (x2 - x1) * lp + Math.cos(a) * (lp === 1 ? lo : 0) - Math.sin(a) * (lp === 1 ? 0 : lo),
          ly = y1 + (y2 - y1) * lp + Math.sin(a) * (lp === 1 ? lo : 0) + Math.cos(a) * (lp === 1 ? 0 : lo);
        CW.G.text(g, o.label, lx, ly, {
          c: c,
          size: o.size || 18,
          bold: 1,
          align: 'center',
          base: 'middle',
          halo: 1,
        });
      }
      g.restore();
    },
    /* 文字：o = { c, size, bold, align, base, halo 白色描边, font, bg 底色 } */
    text: function (g, s, x, y, o) {
      o = o || {};
      g.save();
      g.font = (o.bold ? '600 ' : '') + (o.size || 18) + 'px ' + (o.font || CW.FONT);
      g.textAlign = o.align || 'left';
      g.textBaseline = o.base || 'alphabetic';
      if (o.bg) {
        var m = g.measureText(s),
          pw = m.width + 16,
          ph = (o.size || 18) + 10,
          px = o.align === 'center' ? x - pw / 2 : o.align === 'right' ? x - pw + 8 : x - 8,
          py = o.base === 'middle' ? y - ph / 2 : o.base === 'top' ? y - 5 : y - ph + 6;
        g.fillStyle = o.bg;
        CW.G.rr(g, px, py, pw, ph, 8);
        g.fill();
      }
      if (o.halo) {
        g.lineWidth = 5;
        g.strokeStyle = o.haloC || 'rgba(255,255,255,.92)';
        g.lineJoin = 'round';
        g.strokeText(s, x, y);
      }
      g.fillStyle = o.c || '#171717';
      g.fillText(s, x, y);
      g.restore();
    },
    rr: function (g, x, y, w, h, r) {
      r = Math.min(r, w / 2, h / 2);
      g.beginPath();
      g.moveTo(x + r, y);
      g.arcTo(x + w, y, x + w, y + h, r);
      g.arcTo(x + w, y + h, x, y + h, r);
      g.arcTo(x, y + h, x, y, r);
      g.arcTo(x, y, x + w, y, r);
      g.closePath();
    },
    dot: function (g, x, y, r, c, ring) {
      g.save();
      g.beginPath();
      g.arc(x, y, r, 0, 6.2832);
      g.fillStyle = c || '#171717';
      g.fill();
      if (ring) {
        g.lineWidth = 2.5;
        g.strokeStyle = ring;
        g.stroke();
      }
      g.restore();
    },
    /* 角的弧线和度数 */
    arc: function (g, x, y, r, a0, a1, c, label) {
      g.save();
      g.beginPath();
      g.arc(x, y, r, a0, a1, a1 < a0);
      g.strokeStyle = c || '#e89a0c';
      g.lineWidth = 2;
      g.stroke();
      if (label) {
        var m = (a0 + a1) / 2;
        CW.G.text(g, label, x + Math.cos(m) * (r + 20), y + Math.sin(m) * (r + 20), {
          c: c || '#e89a0c',
          size: 17,
          bold: 1,
          align: 'center',
          base: 'middle',
          halo: 1,
        });
      }
      g.restore();
    },
    ground: function (g, x1, x2, y, c) {
      g.save();
      g.strokeStyle = c || '#8b8a85';
      g.lineWidth = 2.5;
      g.beginPath();
      g.moveTo(x1, y);
      g.lineTo(x2, y);
      g.stroke();
      g.lineWidth = 1.2;
      g.strokeStyle = '#c4c3bd';
      for (var x = x1 + 6; x < x2; x += 16) {
        g.beginPath();
        g.moveTo(x, y + 2);
        g.lineTo(x - 10, y + 13);
        g.stroke();
      }
      g.restore();
    },
  };
  CW.FONT =
    '"PingFang SC","HarmonyOS Sans SC","MiSans","Microsoft YaHei UI","Microsoft YaHei","Noto Sans CJK SC",system-ui,sans-serif';
  CW.KAI = '"KaiTi","STKaiti","Kaiti SC","AR PL UKai CN","楷体","楷体_GB2312",serif';
  CW.ticks = function (a, b, n) {
    if (!(b > a)) b = a + 1;
    var span = b - a,
      raw = span / (n || 5),
      p = Math.pow(10, Math.floor(Math.log(raw) / Math.LN10)),
      f = raw / p,
      st = (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * p,
      out = [];
    for (var v = Math.ceil(a / st - 1e-9) * st; v <= b + st * 1e-6; v += st)
      out.push(Math.abs(v) < st * 1e-6 ? 0 : +v.toPrecision(12));
    out.step = st;
    return out;
  };
  /* 小图表：P.set({ xr, yr, xl, yl, series: [{ pts: [[x, y]], c, w, dash, name }], dots: [{ x, y, c, r, label }], vl: [{ x, c, label }], hl: [{ y, c, label }] }) */
  CW.plot = function (host, w, h, env, base) {
    var cv = CW.canvas(host, w, h, env),
      D = base || {};
    cv.draw = function (g) {
      var m = { l: 54, r: 18, t: 26, b: 40 },
        pw = w - m.l - m.r,
        ph = h - m.t - m.b;
      var xs = [],
        ys = [];
      (D.series || []).forEach(function (s) {
        s.pts.forEach(function (p) {
          if (isFinite(p[0]) && isFinite(p[1])) {
            xs.push(p[0]);
            ys.push(p[1]);
          }
        });
      });
      (D.dots || []).forEach(function (p) {
        xs.push(p.x);
        ys.push(p.y);
      });
      var xr = D.xr || [Math.min.apply(null, xs.concat([0])), Math.max.apply(null, xs.concat([1]))],
        yr = D.yr || [Math.min.apply(null, ys.concat([0])), Math.max.apply(null, ys.concat([1]))];
      if (!D.yr) {
        var pad = (yr[1] - yr[0]) * 0.12 || 1;
        yr = [yr[0] < 0 ? yr[0] - pad : D.y0 === false ? yr[0] - pad : Math.min(0, yr[0]), yr[1] + pad];
      }
      if (xr[1] - xr[0] < 1e-9) xr = [xr[0], xr[0] + 1];
      var X = function (v) {
          return m.l + ((v - xr[0]) / (xr[1] - xr[0])) * pw;
        },
        Y = function (v) {
          return m.t + ph - ((v - yr[0]) / (yr[1] - yr[0])) * ph;
        };
      g.font = '14px ' + CW.FONT;
      g.lineWidth = 1;
      CW.ticks(yr[0], yr[1], 5).forEach(function (v) {
        var y = Y(v);
        if (y < m.t - 1 || y > m.t + ph + 1) return;
        g.strokeStyle = '#eeeeeb';
        g.beginPath();
        g.moveTo(m.l, y);
        g.lineTo(m.l + pw, y);
        g.stroke();
        g.fillStyle = '#8b8a85';
        g.textAlign = 'right';
        g.textBaseline = 'middle';
        g.fillText(CW.trim0(v, 3), m.l - 8, y);
      });
      CW.ticks(xr[0], xr[1], 6).forEach(function (v) {
        var x = X(v);
        if (x < m.l - 1 || x > m.l + pw + 1) return;
        g.strokeStyle = '#f3f3f0';
        g.beginPath();
        g.moveTo(x, m.t);
        g.lineTo(x, m.t + ph);
        g.stroke();
        g.fillStyle = '#8b8a85';
        g.textAlign = 'center';
        g.textBaseline = 'top';
        g.fillText(CW.trim0(v, 3), x, m.t + ph + 7);
      });
      g.strokeStyle = '#b9b8b2';
      g.lineWidth = 1.5;
      g.beginPath();
      g.moveTo(m.l, m.t);
      g.lineTo(m.l, m.t + ph);
      g.lineTo(m.l + pw, m.t + ph);
      g.stroke();
      if (yr[0] < 0 && yr[1] > 0) {
        g.strokeStyle = '#b9b8b2';
        g.beginPath();
        g.moveTo(m.l, Y(0));
        g.lineTo(m.l + pw, Y(0));
        g.stroke();
      }
      if (D.yl) CW.G.text(g, D.yl, m.l - 44, m.t - 9, { c: '#8b8a85', size: 14 });
      if (D.xl) CW.G.text(g, D.xl, m.l + pw, m.t + ph + 34, { c: '#8b8a85', size: 14, align: 'right' });
      g.save();
      g.beginPath();
      g.rect(m.l, m.t - 2, pw + 2, ph + 4);
      g.clip();
      (D.hl || []).forEach(function (l) {
        CW.G.line(g, m.l, Y(l.y), m.l + pw, Y(l.y), l.c || '#e89a0c', 1.5, [6, 5]);
        if (l.label)
          CW.G.text(g, l.label, m.l + pw - 6, Y(l.y) - 6, {
            c: l.c || '#e89a0c',
            size: 13,
            align: 'right',
            halo: 1,
          });
      });
      (D.vl || []).forEach(function (l) {
        CW.G.line(g, X(l.x), m.t, X(l.x), m.t + ph, l.c || '#2f7ff0', 1.5, [6, 5]);
        if (l.label) CW.G.text(g, l.label, X(l.x) + 5, m.t + 14, { c: l.c || '#2f7ff0', size: 13, halo: 1 });
      });
      (D.series || []).forEach(function (s) {
        g.beginPath();
        var pen = false;
        s.pts.forEach(function (p) {
          if (!isFinite(p[1])) {
            pen = false;
            return;
          }
          if (pen) g.lineTo(X(p[0]), Y(p[1]));
          else g.moveTo(X(p[0]), Y(p[1]));
          pen = true;
        });
        g.strokeStyle = s.c || '#2f7ff0';
        g.lineWidth = s.w || 2.5;
        g.lineJoin = 'round';
        g.setLineDash(s.dash || []);
        g.stroke();
        g.setLineDash([]);
      });
      g.restore();
      (D.dots || []).forEach(function (p) {
        CW.G.dot(g, X(p.x), Y(p.y), p.r || 5, p.c || '#2f7ff0', '#fff');
        if (p.label)
          CW.G.text(g, p.label, X(p.x) + 9, Y(p.y) - 9, { c: p.c || '#2f7ff0', size: 13, bold: 1, halo: 1 });
      });
      var lg = (D.series || []).filter(function (s) {
          return s.name;
        }),
        lx = m.l + pw;
      g.font = '13px ' + CW.FONT;
      lg.slice()
        .reverse()
        .forEach(function (s) {
          var tw = g.measureText(s.name).width;
          CW.G.text(g, s.name, lx - tw, m.t - 9, { c: '#5c5c5a', size: 13 });
          g.fillStyle = s.c || '#2f7ff0';
          g.fillRect(lx - tw - 22, m.t - 15, 16, 3);
          lx -= tw + 36;
        });
    };
    var P = {
      cv: cv,
      set: function (d) {
        D = d;
        cv.paint();
      },
    };
    cv.paint();
    return P;
  };

  /* ---------- 朗读：有配音素材就放素材，没有就用浏览器自带的语音 ---------- */
  CW.voices = function (lang) {
    var all = [];
    try {
      all = window.speechSynthesis ? speechSynthesis.getVoices() : [];
    } catch (e) {}
    var pre = lang === 'en' ? /^en/i : /^(zh|cmn)/i;
    return all.filter(function (v) {
      return pre.test(v.lang || '');
    });
  };
  try {
    if (window.speechSynthesis) speechSynthesis.getVoices();
  } catch (e0) {}
  /* o = { text, lang('zh' | 'en'), audio(素材 id), rate, role(第几个角色，换一个嗓音), vol, end() }；返回 { stop() } */
  CW.speak = function (env, o) {
    CW.hush(env);
    var done = false,
      fin = function () {
        if (done) return;
        done = true;
        env.speaking = null;
        if (o.end) o.end();
      };
    var url = o.audio ? env.asset(o.audio) : '';
    if (url) {
      var a = new Audio(url);
      a.volume = o.vol === undefined ? 1 : o.vol;
      if (o.rate) a.playbackRate = o.rate;
      a.onended = fin;
      a.onerror = fin;
      var pr = a.play();
      if (pr && pr.catch) pr.catch(fin);
      env.speaking = {
        stop: function () {
          done = true;
          try {
            a.pause();
          } catch (e) {}
          env.speaking = null;
        },
        audio: a,
      };
      return env.speaking;
    }
    if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) {
      setTimeout(fin, Math.max(600, CW.str(o.text).length * 260));
      env.speaking = {
        stop: function () {
          done = true;
          env.speaking = null;
        },
      };
      return env.speaking;
    }
    var u = new SpeechSynthesisUtterance(CW.str(o.text)),
      vs = CW.voices(o.lang);
    u.lang = o.lang === 'en' ? 'en-US' : 'zh-CN';
    u.rate = o.rate || (o.lang === 'en' ? 0.92 : 0.95);
    u.volume = o.vol === undefined ? 1 : o.vol;
    if (vs.length) {
      var nice = vs.filter(function (v) {
        return /Natural|Online|Xiaoxiao|Yunxi|Aria|Jenny|Guy|Tingting|Meijia|Samantha|Google/i.test(v.name);
      });
      var pool = nice.length ? nice : vs;
      u.voice = pool[(o.role || 0) % pool.length];
      if (o.role && pool.length < 2) u.pitch = o.role % 2 ? 0.75 : 1.25;
    }
    u.onend = fin;
    u.onerror = fin;
    try {
      speechSynthesis.cancel();
      speechSynthesis.speak(u);
    } catch (e) {
      setTimeout(fin, 300);
    }
    env.speaking = {
      stop: function () {
        done = true;
        try {
          speechSynthesis.cancel();
        } catch (e) {}
        env.speaking = null;
      },
    };
    return env.speaking;
  };
  CW.hush = function (env) {
    if (env.speaking) env.speaking.stop();
    try {
      if (window.speechSynthesis) speechSynthesis.cancel();
    } catch (e) {}
  };
  CW.ICO = {
    play: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M7 4.5v15l13-7.5z" fill="currentColor"/></svg>',
    pause:
      '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 4.5h4.2v15H6zM13.8 4.5H18v15h-4.2z" fill="currentColor"/></svg>',
    reset:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12a8 8 0 1 0 2.6-5.9"/><path d="M4 4v5h5"/></svg>',
    sound:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9.5v5h3.5L12 19V5L7.5 9.5z" fill="currentColor"/><path d="M15.5 8.5a5 5 0 0 1 0 7M18 6a8.5 8.5 0 0 1 0 12"/></svg>',
    prev: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M15 5l-7 7 7 7"/></svg>',
    next: '<svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    list: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>',
    full: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/></svg>',
    x: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    check:
      '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
    mic: '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="9" y="3" width="6" height="11" rx="3" fill="currentColor"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v3"/></svg>',
    step: '<svg viewBox="0 0 24 24" width="20" height="20"><path d="M6 4.5v15l10-7.5z" fill="currentColor"/><rect x="17" y="4.5" width="3" height="15" fill="currentColor"/></svg>',
  };
  /* 播放、重置这一排常用按钮 */
  CW.transport = function (host, o) {
    var w = CW.el('div', 'cw-trans', '', host),
      T = { el: w };
    T.play = CW.btn(
      w,
      CW.ICO.play + '<span>' + (o.playText || '播放') + '</span>',
      function () {
        o.toggle();
      },
      'pri',
    );
    if (o.reset)
      T.reset = CW.btn(w, CW.ICO.reset + '<span>重置</span>', function () {
        o.reset();
      });
    T.state = function (run) {
      T.play.innerHTML =
        (run ? CW.ICO.pause : CW.ICO.play) + '<span>' + (run ? '暂停' : o.playText || '播放') + '</span>';
    };
    return T;
  };

  /* ---------- 一页 ---------- */
  CW.newEnv = function (base) {
    var env = { kill: [], cvs: [], speaking: null, edit: false };
    env.asset = function () {
      return '';
    };
    env.scale = function () {
      return 1;
    };
    env.hanzi = function () {
      return Promise.resolve(null);
    };
    env.change = function () {};
    if (base)
      Object.keys(base).forEach(function (k) {
        env[k] = base[k];
      });
    return env;
  };
  /* 把一页画到 host 里（host 是 1600 × 900 的舞台）。返回 { destroy(), refit() } */
  CW.mountScene = function (host, sc, base, meta) {
    var env = CW.newEnv(base),
      d = CW.types[sc && sc.type];
    env.title = (sc && sc.title) || '';
    host.innerHTML = '';
    host.className = 'cw-stage' + (d ? ' cw-t-' + sc.type : '') + (d && d.bare ? ' cw-bare' : '');
    var body;
    if (d && d.bare) body = CW.el('div', 'cw-body', '', host);
    else {
      CW.el(
        'div',
        'cw-head',
        '<div class="cw-h-t">' +
          CW.esc(sc.title || (d ? d.name : '')) +
          '</div><div class="cw-h-r">' +
          (meta && meta.right ? meta.right : '') +
          '</div>',
        host,
      );
      body = CW.el('div', 'cw-body', '', host);
    }
    var inst = null;
    if (!d)
      body.innerHTML =
        '<div class="cw-empty">这一页的类型「' + CW.esc(sc && sc.type) + '」这个版本不认识</div>';
    else {
      try {
        var p = d.norm ? d.norm(JSON.parse(JSON.stringify(sc.p || {}))) : sc.p || {};
        inst = d.mount(body, p, env) || null;
      } catch (e) {
        body.innerHTML = '<div class="cw-empty">这一页打不开：' + CW.esc((e && e.message) || e) + '</div>';
        if (window.console) console.error(e);
      }
    }
    return {
      env: env,
      destroy: function () {
        CW.hush(env);
        env.kill.forEach(function (f) {
          try {
            f();
          } catch (e) {}
        });
        env.kill = [];
        if (inst && inst.destroy)
          try {
            inst.destroy();
          } catch (e2) {}
        host.innerHTML = '';
      },
      refit: function () {
        env.cvs.forEach(function (cv) {
          cv.fit();
          cv.paint();
        });
        if (inst && inst.refit) inst.refit();
      },
    };
  };
  /* 把舞台缩放到 box 里：返回缩放倍数 */
  CW.fit = function (box, stage) {
    var bw = box.clientWidth,
      bh = box.clientHeight,
      k = Math.min(bw / CW.W, bh / CW.H);
    if (!(k > 0)) k = 1;
    stage.style.transform =
      'translate(' +
      Math.round((bw - CW.W * k) / 2) +
      'px,' +
      Math.round((bh - CW.H * k) / 2) +
      'px) scale(' +
      k +
      ')';
    return k;
  };

  /* ---------- 放映 ---------- */
  var AUTO_ICO =
    '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 12a8 8 0 1 1-2.3-5.6M20 4v4.5h-4.5"/><path d="M10 9l5 3-5 3z" fill="currentColor"/></svg>';
  var SB_MEM = {},
    SB_ICO =
      '<svg viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0V4zM7 6H4v1a3 3 0 0 0 3 3M17 6h3v1a3 3 0 0 1-3 3"/></svg>';
  CW.play = function (root, cw, o) {
    o = o || {};
    var P = {
        i: CW.clamp(o.start || 0, 0, Math.max(0, cw.scenes.length - 1)),
        k: 1,
        inst: null,
        t0: Date.now(),
        auto: +o.auto || 0,
      },
      lean = !!o.lean,
      autoT = 0,
      hideT = 0;
    /* lean：班级大屏用的放映——不要计分板和计时，下面的条平时藏起来，动一下鼠标才出来；auto：每页停几秒自动翻，翻到最后回到第一页 */
    root.innerHTML =
      '<div class="cw-player' +
      (lean ? ' cw-lean' : '') +
      '"><div class="cw-fit"><div class="cw-stage"></div></div>' +
      '<div class="cw-bar"><button type="button" class="cw-bb" data-a="list" title="目录">' +
      CW.ICO.list +
      '</button><button type="button" class="cw-bb" data-a="prev" title="上一页（←）">' +
      CW.ICO.prev +
      '</button><span class="cw-pg"></span><button type="button" class="cw-bb" data-a="next" title="下一页（→）">' +
      CW.ICO.next +
      '</button>' +
      '<span class="cw-bt"></span><span class="cw-grow"></span>' +
      (lean ? '' : '<span class="cw-clock" title="上课用时"></span>') +
      (o.extra || '') +
      (lean
        ? '<button type="button" class="cw-bb txt" data-a="auto" title="自动翻页：点一下换一档">' +
          AUTO_ICO +
          '<span class="cw-auto-t"></span></button>'
        : '<button type="button" class="cw-bb txt" data-a="score" title="小组计分板：哪一页都能用，分数一直留着">' +
          SB_ICO +
          '计分</button>') +
      '<button type="button" class="cw-bb" data-a="full" title="全屏">' +
      CW.ICO.full +
      '</button>' +
      (o.onExit
        ? '<button type="button" class="cw-bb" data-a="exit" title="退出（Esc）">' + CW.ICO.x + '</button>'
        : '') +
      '</div>' +
      '<div class="cw-toc"></div><div class="cw-sb"></div></div>';
    var el = root.firstChild,
      box = el.querySelector('.cw-fit'),
      stage = el.querySelector('.cw-stage'),
      toc = el.querySelector('.cw-toc'),
      sbEl = el.querySelector('.cw-sb');
    /* 小组计分板：浮在右下角，换页不会丢；同一份课件退出再进来（没刷新页面）分数也还在 */
    var SBK = 'sb:' + (cw.title || ''),
      sb =
        SB_MEM[SBK] ||
        (SB_MEM[SBK] = {
          on: false,
          n: 4,
          s: [0, 0, 0, 0, 0, 0],
          names: ['第一组', '第二组', '第三组', '第四组', '第五组', '第六组'],
        });
    function sbDraw() {
      var top = Math.max.apply(null, sb.s.slice(0, sb.n)),
        h = '<div class="cw-sb-g">';
      for (var i = 0; i < sb.n; i++)
        h +=
          '<div class="cw-sb-t' +
          (top > 0 && sb.s[i] === top ? ' top' : '') +
          '" style="--c:' +
          CW.PAL[i % CW.PAL.length] +
          '"><input value="' +
          CW.esc(sb.names[i]) +
          '" data-n="' +
          i +
          '" maxlength="8" aria-label="组名"><b>' +
          sb.s[i] +
          '</b><div><button type="button" data-s="' +
          i +
          '" data-d="-1" aria-label="减一分">−</button><button type="button" data-s="' +
          i +
          '" data-d="1" aria-label="加一分">＋</button></div></div>';
      sbEl.innerHTML =
        h +
        '</div><div class="cw-sb-f"><span>分几组</span>' +
        [2, 3, 4, 5, 6]
          .map(function (n) {
            return (
              '<button type="button" data-g="' +
              n +
              '" class="' +
              (n === sb.n ? 'on' : '') +
              '">' +
              n +
              '</button>'
            );
          })
          .join('') +
        '<span style="flex:1"></span><button type="button" data-z="1">清零</button><button type="button" data-x="1">收起</button></div>';
      sbEl.classList.toggle('on', sb.on);
    }
    sbEl.addEventListener('input', function (e) {
      var n = e.target.getAttribute('data-n');
      if (n !== null) sb.names[+n] = e.target.value;
    });
    sbDraw();
    function env() {
      var b = {};
      if (o.env)
        Object.keys(o.env).forEach(function (k) {
          b[k] = o.env[k];
        });
      b.scale = function () {
        return P.k;
      };
      b.go = function (d) {
        P.go(P.i + d);
      };
      return b;
    }
    function fit() {
      P.k = CW.fit(box, stage);
      if (P.inst) P.inst.refit();
    }
    P.show = function (i) {
      if (P.inst) P.inst.destroy();
      P.i = i;
      var sc = cw.scenes[i];
      P.k = CW.fit(box, stage);
      P.inst = sc ? CW.mountScene(stage, sc, env(), { right: CW.esc(cw.title || '') }) : null;
      if (!sc) {
        stage.className = 'cw-stage';
        stage.innerHTML = '<div class="cw-empty" style="padding-top:380px">这份课件还没有页面</div>';
      }
      el.querySelector('.cw-pg').textContent = cw.scenes.length ? i + 1 + ' / ' + cw.scenes.length : '0 / 0';
      el.querySelector('.cw-bt').textContent = sc ? sc.title || (CW.types[sc.type] || {}).name || '' : '';
      el.querySelector('.cw-bar [data-a=prev]').disabled = i <= 0;
      el.querySelector('.cw-bar [data-a=next]').disabled = i >= cw.scenes.length - 1;
      toc.classList.remove('on');
      if (o.onShow) o.onShow(i);
      autoArm();
    };
    function autoArm() {
      clearTimeout(autoT);
      var t = el.querySelector('.cw-auto-t');
      if (t) t.textContent = P.auto ? '轮播 ' + P.auto + ' 秒' : '轮播';
      var b = el.querySelector('[data-a=auto]');
      if (b) b.classList.toggle('on', !!P.auto);
      if (P.auto > 0 && cw.scenes.length > 1)
        autoT = setTimeout(function () {
          P.show(P.i >= cw.scenes.length - 1 ? 0 : P.i + 1);
        }, P.auto * 1000);
    }
    function wake() {
      if (!lean) return;
      el.classList.add('show');
      clearTimeout(hideT);
      hideT = setTimeout(function () {
        el.classList.remove('show');
      }, 2600);
    }
    P.go = function (i) {
      i = CW.clamp(i, 0, cw.scenes.length - 1);
      if (i !== P.i) P.show(i);
    };
    function tocHTML() {
      return (
        '<div class="cw-toc-in"><div class="cw-toc-h">' +
        CW.esc(cw.title || '课件') +
        '<small>共 ' +
        cw.scenes.length +
        ' 页</small></div><div class="cw-toc-g">' +
        cw.scenes
          .map(function (s, i) {
            var d = CW.types[s.type] || {};
            return (
              '<button type="button" data-i="' +
              i +
              '" class="' +
              (i === P.i ? 'on' : '') +
              '"><i>' +
              (i + 1) +
              '</i><b>' +
              CW.esc(s.title || d.name || '') +
              '</b><span>' +
              CW.esc(d.name || '') +
              '</span></button>'
            );
          })
          .join('') +
        '</div></div>'
      );
    }
    function click(e) {
      var sq = e.target.closest('.cw-sb button');
      if (sq) {
        if (sq.hasAttribute('data-s')) {
          var si = +sq.getAttribute('data-s');
          sb.s[si] = Math.max(0, sb.s[si] + +sq.getAttribute('data-d'));
        } else if (sq.hasAttribute('data-g')) sb.n = +sq.getAttribute('data-g');
        else if (sq.hasAttribute('data-z')) sb.s = [0, 0, 0, 0, 0, 0];
        else sb.on = false;
        sbDraw();
        return;
      }
      if (e.target.closest('.cw-sb')) return;
      var t = e.target.closest('.cw-toc button');
      if (t) {
        P.go(+t.getAttribute('data-i'));
        toc.classList.remove('on');
        return;
      }
      if (e.target === toc) {
        toc.classList.remove('on');
        return;
      }
      var b = e.target.closest('.cw-bb');
      if (!b) return;
      var a = b.getAttribute('data-a');
      if (a === 'prev') P.go(P.i - 1);
      else if (a === 'next') P.go(P.i + 1);
      else if (a === 'list') {
        if (toc.classList.toggle('on')) toc.innerHTML = tocHTML();
      } else if (a === 'full') {
        var fe = document.fullscreenElement || document.webkitFullscreenElement;
        try {
          if (fe) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
          else (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
        } catch (x) {}
      } else if (a === 'score') {
        sb.on = !sb.on;
        sbDraw();
      } else if (a === 'auto') {
        var steps = [0, 8, 12, 20, 30];
        P.auto = steps[(steps.indexOf(P.auto) + 1) % steps.length];
        autoArm();
      } else if (a === 'exit') P.exit();
      else if (o.onAct) o.onAct(a, P);
    }
    function key(e) {
      var tg = e.target,
        typing =
          tg &&
          ((tg.tagName === 'INPUT' && tg.type !== 'range' && tg.type !== 'checkbox') ||
            tg.tagName === 'TEXTAREA' ||
            tg.isContentEditable);
      if (typing) return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') {
        if (tg && tg.type === 'range' && e.key === 'ArrowRight') return;
        P.go(P.i + 1);
        e.preventDefault();
      } else if (e.key === 'ArrowLeft' || e.key === 'PageUp') {
        if (tg && tg.type === 'range' && e.key === 'ArrowLeft') return;
        P.go(P.i - 1);
        e.preventDefault();
      } else if (
        e.key === 'Escape' &&
        o.onExit &&
        !(document.fullscreenElement || document.webkitFullscreenElement)
      ) {
        if (toc.classList.contains('on')) toc.classList.remove('on');
        else P.exit();
        e.stopPropagation();
      }
    }
    var clock = setInterval(function () {
      var s = Math.floor((Date.now() - P.t0) / 1000),
        c = el.querySelector('.cw-clock');
      if (c)
        c.textContent =
          (s >= 3600 ? Math.floor(s / 3600) + ':' : '') +
          ('0' + (Math.floor(s / 60) % 60)).slice(-2) +
          ':' +
          ('0' + (s % 60)).slice(-2);
    }, 1000);
    el.addEventListener('click', click);
    document.addEventListener('keydown', key, true);
    window.addEventListener('resize', fit);
    document.addEventListener('fullscreenchange', fit);
    if (lean) {
      el.addEventListener('mousemove', wake);
      el.addEventListener('touchstart', wake);
      wake();
    }
    P.exit = function () {
      P.destroy();
      if (o.onExit) o.onExit(P.i);
    };
    P.destroy = function () {
      clearInterval(clock);
      clearTimeout(autoT);
      clearTimeout(hideT);
      if (P.inst) P.inst.destroy();
      P.inst = null;
      document.removeEventListener('keydown', key, true);
      window.removeEventListener('resize', fit);
      document.removeEventListener('fullscreenchange', fit);
      root.innerHTML = '';
    };
    P.el = el;
    P.show(P.i);
    return P;
  };
  /* 导出的课件：页面打开后自己放映 */
  CW.boot = function (id) {
    var root = document.getElementById(id || 'cw');
    CW.injectCSS();
    var A = CW.assets || {},
      HZ = CW.hz || {},
      GM = CW.games || {};
    CW.play(root, CW.data, {
      lean: CW.data.lean,
      auto: CW.data.auto,
      env: {
        asset: function (k) {
          return A[k] || '';
        },
        hanzi: function (c) {
          return Promise.resolve(HZ[c] || null);
        },
        game: function (k) {
          return GM[k] || '';
        },
      },
    });
  };
  CW.injectCSS = function (doc) {
    doc = doc || document;
    if (doc.getElementById('cw-css')) return;
    var st = doc.createElement('style');
    st.id = 'cw-css';
    st.textContent = CW.css.join('\n');
    doc.head.appendChild(st);
  };

  /* ---------- 样式 ---------- */
  CW.css = [
    '.cw-player{position:absolute;inset:0;display:flex;flex-direction:column;background:#e9e9e7;font-family:' +
      CW.FONT +
      ';color:#171717;user-select:none;-webkit-user-select:none}',
    '.cw-fit{flex:1;position:relative;overflow:hidden;min-height:0}',
    '.cw-stage{position:absolute;left:0;top:0;width:1600px;height:900px;transform-origin:0 0;background:#f5f5f4;overflow:hidden;font-family:' +
      CW.FONT +
      ';font-size:21px;line-height:1.6;color:#171717;-webkit-font-smoothing:antialiased;box-sizing:border-box}',
    '.cw-stage *{box-sizing:border-box}',
    '.cw-stage button,.cw-stage input,.cw-stage select,.cw-stage textarea{font:inherit;color:inherit}',
    '.cw-stage button{cursor:pointer;border:0;background:none;padding:0}',
    '.cw-head{position:absolute;left:0;right:0;top:0;height:76px;display:flex;align-items:center;padding:0 36px;gap:20px}',
    '.cw-h-t{font-size:32px;font-weight:700;letter-spacing:.5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;display:flex;align-items:center;gap:14px}',
    '.cw-h-t::before{content:"";width:7px;height:30px;border-radius:4px;background:#2f7ff0;flex:none}',
    '.cw-h-r{margin-left:auto;font-size:17px;color:#9a9a97;white-space:nowrap}',
    '.cw-body{position:absolute;left:0;right:0;top:76px;bottom:0;padding:0 36px 30px}',
    '.cw-bare .cw-body{top:0;padding:0}',
    '.cw-empty{text-align:center;color:#9a9a97;padding:120px 40px;font-size:22px}',
    '.cw-bar{height:52px;flex:none;display:flex;align-items:center;gap:6px;padding:0 14px;background:#171717;color:#fff;font-size:14px}',
    '.cw-bb{width:38px;height:38px;border-radius:10px;border:0;background:none;color:#fff;display:grid;place-items:center;cursor:pointer;opacity:.86}',
    '.cw-bb:hover{background:rgba(255,255,255,.14);opacity:1}.cw-bb:disabled{opacity:.28;cursor:default;background:none}',
    '.cw-bb.txt{width:auto;padding:0 12px;font-size:13.5px;gap:6px;display:inline-flex;align-items:center}.cw-bb.on{background:rgba(255,255,255,.18);opacity:1}',
    '.cw-lean{background:#000}.cw-lean .cw-bar{position:absolute;left:0;right:0;bottom:0;z-index:7;transform:translateY(100%);transition:transform .25s;background:rgba(23,23,23,.92)}.cw-lean.show .cw-bar,.cw-lean .cw-bar:hover{transform:none}.cw-lean .cw-toc{inset:0}',
    '.cw-pg{min-width:58px;text-align:center;font-variant-numeric:tabular-nums;color:#d6d6d3}',
    '.cw-bt{margin-left:10px;color:#a9a9a6;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:40vw}',
    '.cw-grow{flex:1}.cw-clock{font-variant-numeric:tabular-nums;color:#a9a9a6;margin-right:8px}',
    '.cw-sb{position:absolute;right:14px;bottom:64px;z-index:6;display:none;padding:14px;border-radius:18px;background:rgba(23,23,23,.93);color:#fff;box-shadow:0 14px 40px rgba(0,0,0,.4);font-size:14px}.cw-sb.on{display:block}',
    '.cw-sb-g{display:flex;gap:10px}.cw-sb-t{width:108px;border-radius:14px;padding:10px 8px 9px;text-align:center;background:rgba(255,255,255,.08);border-top:4px solid var(--c)}.cw-sb-t.top{background:rgba(255,210,63,.16)}',
    '.cw-sb-t input{width:100%;background:none;border:0;outline:0;color:#fff;text-align:center;font:inherit;font-size:15px;font-weight:600;padding:2px 0;border-radius:6px}.cw-sb-t input:focus{background:rgba(255,255,255,.14)}',
    '.cw-sb-t b{display:block;font-size:46px;font-weight:800;line-height:1.12;font-variant-numeric:tabular-nums}.cw-sb-t.top b{color:#ffd23f}.cw-sb-t div{display:flex;gap:6px;justify-content:center;margin-top:6px}',
    '.cw-sb button{border:0;cursor:pointer;font:inherit;color:#fff;background:rgba(255,255,255,.14);border-radius:9px}.cw-sb button:hover{background:rgba(255,255,255,.26)}.cw-sb-t button{width:42px;height:36px;font-size:21px;font-weight:700;line-height:1}',
    '.cw-sb-f{display:flex;align-items:center;gap:6px;margin-top:10px;color:rgba(255,255,255,.66)}.cw-sb-f button{height:30px;min-width:30px;padding:0 10px;font-size:13.5px}.cw-sb-f button.on{background:#fff;color:#171717}',
    '.cw-toc{position:absolute;inset:0 0 52px 0;background:rgba(20,20,20,.38);display:none;align-items:flex-end;padding:18px}',
    '.cw-toc.on{display:flex}',
    '.cw-toc-in{background:#fff;border-radius:18px;padding:18px;max-height:70%;overflow:auto;width:min(980px,100%);box-shadow:0 18px 60px rgba(0,0,0,.22)}',
    '.cw-toc-h{font-size:16px;font-weight:700;margin:0 4px 12px;display:flex;align-items:baseline;gap:10px}.cw-toc-h small{font-weight:400;color:#9a9a97;font-size:13px}',
    '.cw-toc-g{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:8px}',
    '.cw-toc-g button{display:grid;grid-template-columns:30px 1fr;grid-template-rows:auto auto;column-gap:8px;text-align:left;padding:10px 12px;border-radius:12px;border:0;background:#f3f3f2;cursor:pointer;font:inherit;color:#171717}',
    '.cw-toc-g button:hover{background:#ebebea}.cw-toc-g button.on{background:#171717;color:#fff}',
    '.cw-toc-g i{grid-row:1/3;font-style:normal;font-size:19px;font-weight:700;align-self:center;opacity:.5}.cw-toc-g b{font-size:14px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.cw-toc-g span{font-size:12px;opacity:.55}',
    /* 面板 */
    '.cw-panel{background:#fff;border-radius:20px;box-shadow:0 0 0 1px #e6e6e3;padding:18px 22px;min-width:0}',
    '.cw-ptitle{font-size:19px;font-weight:700;margin-bottom:10px;display:flex;align-items:center;gap:10px;color:#171717}',
    '.cw-ptitle::before{content:"";width:5px;height:19px;border-radius:3px;background:#2f7ff0}',
    '.cw-ptitle small{font-weight:400;color:#9a9a97;font-size:15px;margin-left:auto}',
    '.cw-pbody{font-size:19px;line-height:1.65;color:#333}',
    '.cw-lab{display:grid;gap:18px;height:100%;align-items:stretch}',
    '.cw-col{display:flex;flex-direction:column;gap:16px;min-width:0;min-height:0}',
    '.cw-mid .cw-panel{flex:1;display:flex;flex-direction:column;min-height:0}.cw-mid .cw-pbody{flex:1;min-height:0;position:relative}',
    '.cw-cv{display:block;border-radius:12px}',
    '.cw-fill{flex:1;min-height:0}',
    /* 滑块 */
    '.cw-slider{margin:4px 0 12px}.cw-slider:last-child{margin-bottom:0}',
    '.cw-srow{display:flex;align-items:baseline;justify-content:space-between;gap:10px}',
    '.cw-slabel{font-size:18px;color:#333}.cw-sval{font-size:22px;font-weight:700;color:#2f7ff0;font-variant-numeric:tabular-nums;white-space:nowrap}.cw-sval small{font-size:15px;font-weight:600}',
    '.cw-slider input{-webkit-appearance:none;appearance:none;width:100%;height:30px;background:none;margin:2px 0 0;cursor:pointer;display:block}',
    '.cw-slider input::-webkit-slider-runnable-track{height:8px;border-radius:8px;background:linear-gradient(to right,#2f7ff0 var(--k,50%),#e4e4e1 var(--k,50%))}',
    '.cw-slider input::-moz-range-track{height:8px;border-radius:8px;background:#e4e4e1}.cw-slider input::-moz-range-progress{height:8px;border-radius:8px;background:#2f7ff0}',
    '.cw-slider input::-webkit-slider-thumb{-webkit-appearance:none;width:24px;height:24px;border-radius:50%;background:#fff;border:6px solid #2f7ff0;margin-top:-8px;box-shadow:0 2px 6px rgba(47,127,240,.35)}',
    '.cw-slider input::-moz-range-thumb{width:12px;height:12px;border-radius:50%;background:#fff;border:6px solid #2f7ff0;box-shadow:0 2px 6px rgba(47,127,240,.35)}',
    '.cw-slider input:focus{outline:none}',
    '.cw-sends{display:flex;justify-content:space-between;font-size:13px;color:#b0b0ad;margin-top:-4px;font-variant-numeric:tabular-nums}',
    /* 按钮 */
    '.cw-stage .cw-btn{display:inline-flex;align-items:center;justify-content:center;gap:8px;height:46px;padding:0 20px;border-radius:999px;background:#fff;box-shadow:0 0 0 1.5px #dcdcd9 inset;font-size:18px;font-weight:600;white-space:nowrap;transition:transform .1s,background .15s}',
    '.cw-stage .cw-btn:hover{background:#f3f3f2}.cw-stage .cw-btn:active{transform:scale(.97)}',
    '.cw-stage .cw-btn.pri{background:#2f7ff0;color:#fff;box-shadow:none}.cw-stage .cw-btn.pri:hover{background:#2470dd}',
    '.cw-stage .cw-btn.dark{background:#171717;color:#fff;box-shadow:none}.cw-stage .cw-btn.dark:hover{background:#333}',
    '.cw-stage .cw-btn.sm{height:38px;padding:0 15px;font-size:16px}',
    '.cw-stage .cw-btn.on{background:#e8f1fe;color:#1f63c7;box-shadow:0 0 0 1.5px #a9c9f6 inset}',
    '.cw-stage .cw-btn[disabled]{opacity:.4;pointer-events:none}',
    '.cw-trans{display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
    '.cw-row{display:flex;gap:10px;align-items:center;flex-wrap:wrap}',
    '.cw-seg{display:inline-flex;background:#eeeeec;border-radius:999px;padding:4px;gap:2px;flex-wrap:wrap}',
    '.cw-stage .cw-seg button{height:38px;padding:0 17px;border-radius:999px;font-size:17px;color:#5c5c5a;white-space:nowrap;font-weight:500}',
    '.cw-stage .cw-seg button.on{background:#fff;color:#171717;font-weight:700;box-shadow:0 1px 4px rgba(0,0,0,.12)}',
    '.cw-seg.dark{background:#fff;box-shadow:0 0 0 1px #e6e6e3}.cw-stage .cw-seg.dark button.on{background:#171717;color:#fff;box-shadow:none}',
    '.cw-check{display:inline-flex;align-items:center;gap:9px;font-size:18px;cursor:pointer;color:#333}.cw-check input{width:22px;height:22px;accent-color:#2f7ff0;margin:0}',
    /* 读数 */
    '.cw-reads{display:grid;grid-template-columns:1fr 1fr;gap:10px}',
    '.cw-read{background:#f6f6f5;border-radius:14px;padding:9px 14px 10px;min-width:0}',
    '.cw-read span{display:block;font-size:15px;color:#7a7a77;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}',
    '.cw-read b{font-size:25px;font-weight:700;font-variant-numeric:tabular-nums;line-height:1.25;letter-spacing:-.2px}',
    '.cw-read small{font-size:14px;color:#7a7a77;margin-left:5px}',
    /* 引导问题 */
    '.cw-qa{display:flex;flex-direction:column;gap:8px}',
    '.cw-qa-t{font-size:16px;color:#9a9a97;margin-bottom:2px}',
    '.cw-q{display:flex;gap:12px;align-items:flex-start;background:#f6f6f5;border-radius:14px;padding:10px 14px}',
    '.cw-q>i{flex:none;width:28px;height:28px;border-radius:50%;background:#171717;color:#fff;font-style:normal;font-size:15px;font-weight:700;display:grid;place-items:center;margin-top:2px}',
    '.cw-q-b{flex:1;min-width:0}.cw-q-q{font-size:19px;line-height:1.55}',
    '.cw-q-a{display:none;margin-top:6px;padding-top:6px;border-top:1px dashed #d9d9d6;color:#1d7a48;font-size:18px;line-height:1.55}',
    '.cw-q.open .cw-q-a{display:block}',
    '.cw-stage .cw-q button{font-size:15px;color:#2f7ff0;font-weight:600;padding:3px 0 0;white-space:nowrap;display:block}',
    '.cw-qbar{position:absolute;left:0;right:0;bottom:0;z-index:3;background:#fff;border-radius:20px;box-shadow:0 0 0 1px #e6e6e3;padding:10px 16px 10px 14px;display:flex;gap:14px;align-items:flex-start;min-height:84px}',
    '.cw-qbar.open{box-shadow:0 0 0 1px #d9d9d6,0 -16px 44px rgba(0,0,0,.13)}',
    '.cw-qbar-n{display:flex;gap:6px;flex:none;padding-top:13px}',
    '.cw-stage .cw-qbar-n button{width:38px;height:38px;border-radius:50%;background:#f0f0ee;font-weight:700;font-size:18px;color:#5c5c5a}.cw-stage .cw-qbar-n button.on{background:#171717;color:#fff}',
    '.cw-qbar-b{flex:1;min-width:0;align-self:center}.cw-qbar-q{font-size:20px;line-height:1.5;font-weight:600}.cw-qbar-q b{font-size:14px;font-weight:700;color:#2f7ff0;background:#e8f1fe;border-radius:6px;padding:3px 8px;margin-right:10px;vertical-align:2px;white-space:nowrap}',
    '.cw-qbar-a{display:none;color:#14633a;margin-top:8px;padding:8px 0 4px;border-top:1px dashed #d9d9d6;font-size:20px;line-height:1.55}.cw-qbar.open .cw-qbar-a{display:block}',
    '.cw-stage .cw-qbar-t{flex:none;align-self:flex-start;margin-top:12px;height:40px;padding:0 16px;border-radius:999px;background:#e8f1fe;color:#1f63c7;font-size:16px;font-weight:700;white-space:nowrap}',
    '.cw-tip{font-size:17px;line-height:1.6;color:#5c5c5a;background:#f6f6f5;border-radius:12px;padding:9px 14px;border-left:4px solid #2f7ff0}',
    '.cw-tip.warn{border-left-color:#e89a0c;background:#fdf6e6;color:#7a5200}.cw-tip.ok{border-left-color:#1d9a57;background:#e9f6ee;color:#14633a}.cw-tip.bad{border-left-color:#e5483b;background:#fdecea;color:#a8322a}',
    '.cw-tag{display:inline-flex;align-items:center;height:30px;padding:0 13px;border-radius:999px;font-size:16px;font-weight:600;background:#e8f1fe;color:#1f63c7;white-space:nowrap}',
    '.cw-tag.green{background:#e6f5ec;color:#167a45}.cw-tag.red{background:#fdecea;color:#c23a2e}.cw-tag.amber{background:#fdf3df;color:#a86c00}.cw-tag.gray{background:#f0f0ee;color:#5c5c5a}',
    '.cw-ai{position:absolute;right:10px;bottom:10px;background:rgba(20,20,20,.62);color:#fff;font-size:13px;padding:3px 10px;border-radius:999px;letter-spacing:.5px;pointer-events:none}',
    '.cw-stage .mx{display:inline-block;vertical-align:middle;max-width:100%;padding:1px;line-height:normal}.cw-stage .mx math{font-family:math,"Cambria Math","STIX Two Math","Latin Modern Math","Times New Roman",serif;font-size:1.08em}.cw-stage .mx-b{display:block;text-align:center;margin:4px 0}.cw-stage .mx mtext{font-family:' +
      CW.FONT +
      '}',
    '.cw-scroll{overflow:auto}.cw-scroll::-webkit-scrollbar{width:10px;height:10px}.cw-scroll::-webkit-scrollbar-thumb{background:#d6d6d3;border-radius:10px;border:3px solid transparent;background-clip:padding-box}',
    '@keyframes cwPop{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}',
    '@keyframes cwShake{0%,100%{transform:none}20%{transform:translate(-9px,3px)}40%{transform:translate(8px,-4px)}60%{transform:translate(-6px,2px)}80%{transform:translate(4px,-1px)}}',
  ];
});

export { CW_PARTS };
