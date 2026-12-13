import {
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
} from './courseware.js';
import { clamp, esc, $, uid, deepClone, $$ } from '../utils/common.js';
import { ICON, UI } from '../components/shell.js';
import { SUBJ_ORDER, mySubj, SUBJ } from '../config/subjects.js';
import { CW } from '../courseware/registry.js';
import { ASSET } from '../services/assets.js';
import { MM, mmJpeg, MM_FAMS, mmFollow, mmVideoCost, mmVideoRes } from '../services/multimedia.js';
import { AIC, presetOf } from '../services/assistant.js';
import { S, save } from '../stores/session.js';
import { mathHTML } from '../utils/math.js';
import { qtOf, qById } from '../stores/questions.js';
import { HZ } from '../services/strokes.js';
import { qLevel, needAI } from './questions.js';
import { kbGen } from './knowledge-tools.js';
import { parseAIJSON } from '../services/question-parser.js';
/* =========================================================
   互动课件 · 编辑器：左边页面列表，中间实时预览，右边按页面类型自动出的表单
   素材（图片、配音、视频）可以上传，也可以让配置好的模型生成
   ========================================================= */
function ckCw() {
  return CK.ed ? cwById(CK.ed.id) : null;
}
function ckSc() {
  var c = ckCw();
  return c ? c.scenes[CK.ed.i] : null;
}
function ckEdRender(main, opts) {
  var c = cwById(opts.edit);
  if (!CK.ed || CK.ed.id !== c.id) CK.ed = { id: c.id, i: 0, open: {}, inst: null, tm: 0 };
  if (opts.i !== undefined) CK.ed.i = opts.i;
  CK.ed.i = clamp(CK.ed.i, 0, Math.max(0, c.scenes.length - 1));
  main.innerHTML =
    '<div class="page ck-ed"><div class="ck-ed-bar"><button class="btn btn-light btn-sm" data-act="ck-back">' +
    ICON.back +
    '课件库</button><input class="form-control ck-ed-title" value="' +
    esc(c.title) +
    '" data-inp="ck-cwtitle" placeholder="课件标题">' +
    '<select class="form-select ck-ed-sub" data-chg="ck-cwsub" title="学科">' +
    SUBJ_ORDER.map(function (s) {
      return '<option' + (s === c.sub ? ' selected' : '') + '>' + s + '</option>';
    }).join('') +
    '</select>' +
    cwModelBar() +
    '<span class="grow"></span>' +
    '<button class="btn btn-light" data-act="ck-more" data-id="' +
    c.id +
    '">' +
    ICON.down +
    '导出</button><button class="btn btn-light" data-act="ck-ed-play" data-from="cur">从这一页放映</button><button class="btn btn-primary" data-act="ck-ed-play">' +
    ICON.fwd +
    '从头放映</button></div>' +
    '<div class="ck-ed-body"><div class="ck-ed-list d-flex flex-column" id="ckList"></div><div class="ck-ed-mid d-flex flex-column gap-2"><div class="ck-next d-flex align-items-center flex-wrap gap-2" id="ckNext" hidden></div><div class="ck-ed-box" id="ckBox"><div class="cw-stage"></div></div><div class="ck-ed-tools d-flex align-items-center gap-1" id="ckTools"></div></div><div class="ck-ed-form" id="ckForm"></div></div></div>';
}
function ckEdMount() {
  CW.injectCSS();
  ckList();
  ckForm();
  ckPreview();
}
function ckEdLeave() {
  if (CK.ed && CK.ed.inst) {
    try {
      CK.ed.inst.destroy();
    } catch (e) {}
    CK.ed.inst = null;
  }
  if (CK.ed) clearTimeout(CK.ed.tm);
}
function ckEdFit() {
  var box = $('#ckBox');
  if (!box || !CK.ed) return;
  CK.ed.k = CW.fit(box, box.firstChild);
  if (CK.ed.inst) CK.ed.inst.refit();
}
function ckList() {
  var c = ckCw(),
    el = $('#ckList');
  if (!el) return;
  el.innerHTML =
    c.scenes
      .map(function (s, i) {
        var d = CW.types[s.type] || { name: '?', ico: '?' };
        return (
          '<button class="ck-li0 d-flex align-items-center gap-2 text-start' +
          (i === CK.ed.i ? ' on' : '') +
          '" data-act="ck-go" data-i="' +
          i +
          '"><i>' +
          (i + 1) +
          '</i><b class="ck-ico d-grid fw-semibold">' +
          esc(d.ico || '') +
          '</b><span><em>' +
          esc(s.title || d.name) +
          '</em><small>' +
          esc(d.name) +
          '</small></span></button>'
        );
      })
      .join('') +
    '<button class="ck-add d-flex align-items-center justify-content-center" data-act="ck-add">' +
    ICON.plus +
    '加一页</button>' +
    '<div class="ck-aiadd"><b>' +
    ICON.spark +
    '让 AI 做一页</b><span>说清楚想要什么，AI 来做</span><div>' +
    ['play', 'anim', 'video']
      .map(function (k) {
        return '<button data-act="ck-mk" data-k="' + k + '">' + CK_MK[k][0] + '</button>';
      })
      .join('') +
    '</div></div>';
  /* 刚建好、只有封面的课件：预览上面放一行「接下来可以做什么」，加了页就收起来 */
  var nx = $('#ckNext'),
    lone = c.scenes.length <= 1;
  if (nx) {
    var was = !nx.hidden;
    nx.hidden = !lone;
    if (lone)
      nx.innerHTML =
        ICON.spark +
        '<span><b>' +
        (!c.scenes.length
          ? '这份课件还没有页面'
          : c.scenes[0].type === 'cover'
            ? '这份课件现在只有封面'
            : '这份课件现在只有一页') +
        '</b>接下来可以：</span><button class="btn btn-sm btn-light" data-act="ck-add">' +
        ICON.plus +
        '从模板加一页</button><button class="btn btn-sm btn-primary" data-act="ck-mk" data-k="play">' +
        ICON.spark +
        '让 AI 做一页</button><button class="btn btn-sm btn-light" data-act="ck-ai-into">让 AI 把整份写出来</button>';
    if (was !== lone) requestAnimationFrame(ckEdFit);
  }
  var sc = ckSc(),
    tl = $('#ckTools'),
    n = c.scenes.length,
    i = CK.ed.i;
  tl.innerHTML = sc
    ? '<span class="muted">第 ' +
      (i + 1) +
      ' / ' +
      n +
      ' 页 · 预览里可以直接点、直接拖</span><span class="grow"></span><button class="btn btn-sm btn-ghost" data-act="ck-mv" data-d="-1"' +
      (i ? '' : ' disabled') +
      '>' +
      ICON.arrowUp +
      '上移</button><button class="btn btn-sm btn-ghost" data-act="ck-mv" data-d="1"' +
      (i < n - 1 ? '' : ' disabled') +
      '>' +
      ICON.arrowDown +
      '下移</button><button class="btn btn-sm btn-ghost" data-act="ck-sc-dup">' +
      ICON.copy +
      '复制</button><button class="btn btn-sm btn-ghost" data-act="ck-sc-del" style="color:var(--red)">' +
      ICON.trash +
      '删除</button>'
    : '';
}
function ckPreview() {
  var box = $('#ckBox');
  if (!box || !CK.ed) return;
  var st = box.firstChild,
    sc = ckSc(),
    c = ckCw();
  if (CK.ed.inst) {
    try {
      CK.ed.inst.destroy();
    } catch (e) {}
    CK.ed.inst = null;
  }
  CK.ed.k = CW.fit(box, st);
  if (!sc) {
    st.className = 'cw-stage';
    st.innerHTML =
      '<div class="cw-empty" style="padding-top:360px">这份课件还没有页面，点左边的「加一页」</div>';
    return;
  }
  CK.ed.inst = CW.mountScene(
    st,
    sc,
    cwEnv({
      edit: true,
      scale: function () {
        return CK.ed.k;
      },
      change: function (patch) {
        var s2 = ckSc();
        if (!s2 || s2 !== sc) return;
        Object.keys(patch).forEach(function (k) {
          s2.p[k] = patch[k];
        });
        cwTouch(c);
        ckForm();
      },
    }),
    { right: esc(c.title) },
  );
}
function ckLater() {
  clearTimeout(CK.ed.tm);
  CK.ed.tm = setTimeout(function () {
    if (CK.ed && UI.page === 'cw') ckPreview();
  }, 420);
}
function ckChanged(now) {
  cwTouch(ckCw());
  if (now) ckPreview();
  else ckLater();
}

/* ---------- 表单：按页面类型的 fields 自动出 ---------- */
function ckGet(o, path) {
  var ks = path.split('.');
  for (var i = 0; i < ks.length && o != null; i++) o = o[ks[i]];
  return o;
}
function ckSet(o, path, v) {
  var ks = path.split('.');
  for (var i = 0; i < ks.length - 1; i++) {
    var k = ks[i],
      nx = /^\d+$/.test(ks[i + 1]);
    if (o[k] == null || typeof o[k] !== 'object') o[k] = nx ? [] : {};
    o = o[k];
  }
  o[ks[ks.length - 1]] = v;
}
function ckParent(path) {
  var p = path.split('.');
  p.pop();
  return p.length ? ckGet(ckSc().p, p.join('.')) : ckSc().p;
}
function ckFieldDef(def, path) {
  var ks = path.split('.').filter(function (k) {
      return !/^\d+$/.test(k);
    }),
    fs = def.fields || [],
    f = null;
  ks.forEach(function (k) {
    f = (fs || []).filter(function (x) {
      return x.k === k;
    })[0];
    fs = f && f.of;
  });
  return f;
}
function ckAssetHTML(f, o, path) {
  var id = o[f.k],
    u = ASSET.url(id),
    kind = f.t,
    m = ASSET.meta[id],
    pv;
  if (kind === 'img')
    pv = u ? '<img src="' + u + '" alt="" data-act="ck-zoom" data-u="' + u + '">' : '<span>还没有图</span>';
  else if (kind === 'audio')
    pv = u
      ? '<audio src="' + u + '" controls preload="none"></audio>'
      : '<span>' + (f.say ? '没有配音：放映时由浏览器朗读' : '还没有音频') + '</span>';
  else
    pv = u ? '<video src="' + u + '" controls preload="metadata" muted></video>' : '<span>还没有视频</span>';
  var mk = kind === 'img' ? 'img' : kind === 'audio' ? 'tts' : 'video',
    can = kind !== 'audio' || f.say;
  return (
    '<div class="ck-as d-flex flex-column k-' +
    kind +
    (u ? ' has' : '') +
    '"><div class="ck-as-pv d-flex align-items-center justify-content-center">' +
    pv +
    '</div><div class="ck-as-bt d-flex align-items-center flex-wrap"><label class="btn btn-xs btn-light">' +
    ICON.up +
    '上传<input type="file" accept="' +
    (kind === 'img' ? 'image/*' : kind === 'audio' ? 'audio/*' : 'video/*') +
    '" data-chg="ck-up" data-path="' +
    path +
    '" data-kind="' +
    kind +
    '" hidden></label>' +
    (can
      ? '<button class="btn btn-xs ' +
        (MM.ready(mk) ? 'btn-primary' : 'btn-light') +
        '" data-act="ck-gen" data-path="' +
        path +
        '" data-kind="' +
        kind +
        '">' +
        ICON.spark +
        'AI 生成</button>'
      : '') +
    (u
      ? '<button class="btn btn-xs btn-ghost" data-act="ck-clr" data-path="' + path + '">清除</button>'
      : '') +
    (m
      ? '<span class="muted">' +
        (m.fixed ? '模板自带的示例图 · ' : '') +
        (m.ai ? 'AI 生成 · ' : '') +
        ASSET.fmtSize(m.size) +
        '</span>'
      : '') +
    '</div></div>'
  );
}
function ckFieldHTML(f, o, pre) {
  var path = pre + f.k,
    v = o[f.k],
    a = ' data-path="' + path + '" data-kind="' + f.t + '"',
    h = '',
    lab = '<label>' + esc(f.l) + '</label>',
    hint = f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '';
  if (f.t === 'text')
    h =
      '<input class="form-control" data-inp="ck-f"' +
      a +
      ' value="' +
      esc(Array.isArray(v) ? v.join(' ') : v == null ? '' : v) +
      '" placeholder="' +
      esc(f.ph || '') +
      '">';
  else if (f.t === 'area' || f.t === 'code')
    h =
      '<textarea class="form-control' +
      (f.t === 'code' ? ' mono' : '') +
      '" rows="' +
      (f.rows || 4) +
      '" data-inp="ck-f"' +
      a +
      ' placeholder="' +
      esc(f.ph || '') +
      '">' +
      esc(v == null ? '' : v) +
      '</textarea>';
  else if (f.t === 'json')
    h =
      '<textarea class="form-control mono" rows="6" data-inp="ck-f"' +
      a +
      '>' +
      esc(v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v, null, 1)) +
      '</textarea>';
  else if (f.t === 'lines')
    h =
      '<textarea class="form-control" rows="' +
      Math.max(3, Math.min(8, (Array.isArray(v) ? v.length : 2) + 1)) +
      '" data-inp="ck-f"' +
      a +
      '>' +
      esc(
        Array.isArray(v)
          ? v
              .map(function (x) {
                return typeof x === 'string' ? x : (x && (x.name || x.f || x.n)) || '';
              })
              .join('\n')
          : v == null
            ? ''
            : v,
      ) +
      '</textarea>';
  else if (f.t === 'num')
    h =
      '<input class="form-control num" type="number" data-inp="ck-f"' +
      a +
      ' value="' +
      esc(v == null ? '' : v) +
      '"' +
      (f.min !== undefined ? ' min="' + f.min + '"' : '') +
      (f.max !== undefined ? ' max="' + f.max + '"' : '') +
      ' step="' +
      (f.step || 1) +
      '">';
  else if (f.t === 'sel')
    h =
      '<select class="form-select" data-chg="ck-f"' +
      a +
      '>' +
      (f.opts.some(function (x) {
        return String(x[0]) === String(v == null ? '' : v);
      })
        ? ''
        : '<option value="" selected>（默认）</option>') +
      f.opts
        .map(function (x) {
          return (
            '<option value="' +
            esc(x[0]) +
            '"' +
            (String(x[0]) === String(v == null ? '' : v) ? ' selected' : '') +
            '>' +
            esc(x[1]) +
            '</option>'
          );
        })
        .join('') +
      '</select>';
  else if (f.t === 'bool')
    return (
      '<div class="field"><label class="chk"><input type="checkbox" data-chg="ck-f"' +
      a +
      (v ? ' checked' : '') +
      '>' +
      esc(f.l) +
      '</label></div>'
    );
  else if (f.t === 'img' || f.t === 'audio' || f.t === 'video') h = ckAssetHTML(f, o, path);
  else if (f.t === 'list') {
    if (!Array.isArray(v))
      v = o[f.k] = v == null || v === '' ? [] : typeof v === 'string' ? v.split(/\n+/).filter(Boolean) : [v];
    v.forEach(function (x, i) {
      if (x == null || typeof x !== 'object') {
        var y = {};
        y[f.row] = x == null ? '' : String(x);
        v[i] = y;
      }
    });
    h =
      '<div class="ck-lst d-flex flex-column align-items-start">' +
      v
        .map(function (x, i) {
          var ip = path + '.' + i,
            op = CK.ed.open[ip],
            t = x[f.row];
          t = t == null || t === '' ? '（空）' : String(t).replace(/\s+/g, ' ').slice(0, 40);
          return (
            '<div class="ck-it w-100' +
            (op ? ' open' : '') +
            '"><div class="ck-it-h d-flex align-items-center gap-2" data-act="ck-it" data-path="' +
            ip +
            '"><i>' +
            (i + 1) +
            '</i><span>' +
            esc(t) +
            '</span><button class="btn-icon" data-act="ck-it-mv" data-path="' +
            ip +
            '" data-d="-1" title="上移"' +
            (i ? '' : ' disabled') +
            '>' +
            ICON.arrowUp +
            '</button><button class="btn-icon" data-act="ck-it-mv" data-path="' +
            ip +
            '" data-d="1" title="下移"' +
            (i < v.length - 1 ? '' : ' disabled') +
            '>' +
            ICON.arrowDown +
            '</button><button class="btn-icon" data-act="ck-it-del" data-path="' +
            ip +
            '" title="删除">' +
            ICON.x +
            '</button></div>' +
            (op
              ? '<div class="ck-it-b">' +
                f.of
                  .map(function (g) {
                    return ckFieldHTML(g, x, ip + '.');
                  })
                  .join('') +
                '</div>'
              : '') +
            '</div>'
          );
        })
        .join('') +
      (v.length < (f.max || 40)
        ? '<button class="btn btn-xs btn-light" data-act="ck-it-add" data-path="' +
          path +
          '">' +
          ICON.plus +
          esc(f.add || '加一条') +
          '</button>'
        : '') +
      '</div>';
  }
  return '<div class="field">' + lab + h + hint + '</div>';
}
/* 这一页里还能让 AI 补的素材：没有图、但有画面描述的；没有配音、但有文字的 */
function ckJobs(sc, kind) {
  var def = CW.types[sc.type],
    out = [];
  (function walk(fs, o, pre) {
    (fs || []).forEach(function (f) {
      if (f.t === 'list') {
        if (Array.isArray(o[f.k]))
          o[f.k].forEach(function (x, i) {
            if (x && typeof x === 'object') walk(f.of, x, pre + f.k + '.' + i + '.');
          });
        return;
      }
      if (f.t !== kind || ASSET.has(o[f.k])) return;
      if (kind === 'img') {
        var pk = f.prompt || 'imgPrompt',
          pt = String(o[pk] || '').trim() || (f.alt ? String(f.alt(o, sc) || '').trim() : '');
        if (pt && pt.replace(/[（）()：:，,\s]/g, '').length > 1)
          out.push({ path: pre + f.k, o: o, prompt: pt });
      } else if (kind === 'audio' && f.say) {
        var tx = typeof f.say === 'function' ? f.say(o, sc) : o[f.say];
        tx = String(tx || '').trim();
        if (tx) {
          var r = 0;
          if (f.role) {
            var names = [];
            (sc.p.lines || []).forEach(function (l) {
              var nm = l && l.r;
              if (nm != null && names.indexOf(String(nm)) < 0) names.push(String(nm));
            });
            r = Math.max(0, names.indexOf(String(o[f.role])));
          }
          out.push({
            path: pre + f.k,
            o: o,
            text: tx,
            lang:
              f.lang || (sc.p.lang === 'zh' ? 'zh' : sc.type === 'poem' || sc.type === 'hanzi' ? 'zh' : 'en'),
            role: r,
            slow: f.slow,
          });
        }
      }
    });
  })(def.fields, sc.p, '');
  return out;
}
function ckForm() {
  var el = $('#ckForm'),
    sc = ckSc();
  if (!el) return;
  if (!sc) {
    el.innerHTML = '';
    return;
  }
  var def = CW.types[sc.type],
    top = el.scrollTop;
  if (!def) {
    el.innerHTML = '<div class="ck-fh d-flex align-items-center">这一页的类型这个版本不认识</div>';
    return;
  }
  var ji = ckJobs(sc, 'img').length,
    ja = ckJobs(sc, 'audio').length;
  /* 现成的例子只列本学科的；本学科一个都没有，就把这种页面的例子都列出来 */
  var ex = cwPresetsOf(sc.type, ckCw().sub);
  if (!ex.length)
    ex = def.presets.map(function (p, i) {
      return i;
    });
  var h =
    '<div class="ck-fh d-flex align-items-center"><b class="ck-ico d-grid fw-semibold">' +
    esc(def.ico || '') +
    '</b><div><b>' +
    esc(def.name) +
    '</b><span>' +
    esc(def.desc) +
    '</span></div></div>' +
    '<div class="field"><label>这一页的标题</label><input class="form-control" data-inp="ck-sctitle" value="' +
    esc(sc.title) +
    '"></div>' +
    (ex.length > 1
      ? '<div class="field"><label>换一个现成的例子</label><select class="form-select" data-chg="ck-preset"><option value="">选一个，会替换这一页的内容…</option>' +
        ex
          .map(function (i) {
            return '<option value="' + i + '">' + esc(def.presets[i].name) + '</option>';
          })
          .join('') +
        '</select></div>'
      : '');
  var tools =
    (def.tools || [])
      .map(function (t) {
        return (
          '<button class="btn btn-sm ' +
          (t.pri ? 'btn-primary' : 'btn-light') +
          '" data-act="ck-tool" data-t="' +
          t.id +
          '">' +
          esc(t.label) +
          '</button>'
        );
      })
      .join('') +
    (ji
      ? '<button class="btn btn-sm btn-light" data-act="ck-batch" data-kind="img">' +
        ICON.img +
        '一键配图（' +
        ji +
        ' 张）</button>'
      : '') +
    (ja
      ? '<button class="btn btn-sm btn-light" data-act="ck-batch" data-kind="audio">' +
        ICON.spark +
        '一键配音（' +
        ja +
        ' 段）</button>'
      : '');
  if (def.ai) {
    var tips = CK_AI_TIPS[sc.type] || CK_AI_TIPS._;
    h +=
      '<div class="ck-aibox"><label>' +
      ICON.spark +
      '让 AI 改这一页<small>想换成别的内容，说一句就行</small></label><div class="ck-aibox-r d-flex gap-2 align-items-end"><textarea class="form-control" id="ckAsk" rows="2" placeholder="说说想怎么改，比如：' +
      esc(tips[0]) +
      '"></textarea><button class="btn btn-sm btn-primary" data-act="ck-ai-edit">改</button></div><div class="ck-tips d-flex flex-wrap mt-2">' +
      tips
        .map(function (x) {
          return '<button data-act="ck-tip">' + esc(x) + '</button>';
        })
        .join('') +
      '</div></div>';
  }
  if (tools) h += '<div class="ck-tools d-flex flex-wrap">' + tools + '</div>';
  if (sc.type === 'custom')
    h +=
      '<div class="hint ck-cu-hint">' +
      (AIC.ready()
        ? '写清楚想要什么，点「让 AI 写这一页」。写好以后在左边点一点、拖一拖；哪里不对，点「提修改意见」。'
        : '还没有配置 API 也能做：点「让 AI 写这一页」，会给你一段提示词，贴到豆包、DeepSeek、Kimi 里，再把它写的代码贴回来。') +
      '</div>';
  h += (def.fields || [])
    .map(function (f) {
      return ckFieldHTML(f, sc.p, '');
    })
    .join('');
  h +=
    '<div class="field"><label>讲解提示（只有自己看得到）</label><textarea class="form-control" rows="2" data-inp="ck-note">' +
    esc(sc.note || '') +
    '</textarea></div>';
  el.innerHTML = h;
  el.scrollTop = top;
}
/* 每种页面「让 AI 改这一页」的例子：点一下填进输入框，改几个字再点「改」。模板每种只给一个，别的内容就是这样让 AI 换出来的 */
var CK_AI_TIPS = {
  _: ['把内容换成：（写上课题或者贴上教材原文）', '写得再简单一些，适合基础弱的学生', '再多加几条'],
  pfilm: [
    '换成《静夜思》：每句一个镜头，写好译文和画面描述',
    '换成《黄鹤楼送孟浩然之广陵》',
    '把每个镜头的画面描述写得更具体一些',
  ],
  pano: [
    '换成《桃花源记》的第一、二段，观察点照课文的顺序排',
    '换成《三峡》写夏水的那一段',
    '每个观察点的讲解再写短一点',
  ],
  poem: ['换成《山行》', '换成《望天门山》，逐句写讲解'],
  hanzi: ['换成这一课的生字：（把生字写在这里）'],
  tree: ['换成《春》的结构', '换成这一课的结构：（贴上课文或者提纲）'],
  topic: ['换成「问路」这个话题：场景、词汇、句型、任务都换', '换成「打电话约时间」这个话题'],
  vocab: ['换成这些词：cat、dog、bird、fish、rabbit、horse', '换成本单元的单词：（把单词贴在这里）'],
  dialog: ['换成「在图书馆借书」的对话，8 句', '把句子改短一些，适合三年级'],
  shadow: ['换成这一课的重点句：（把句子贴在这里）'],
  wordwar: ['把本课词表换成：（把单词和中文贴在这里）'],
  cnwar: ['把本课题库换成这一课的词语：（把词语贴在这里）'],
  quiz: ['换成关于（知识点）的 4 道选择题', '再加两道稍难的题', '每道题的解析写得更详细'],
  steps: ['换成这道题：（把题目贴在这里）'],
  timeline: ['换成（某一段历史）的大事，8 件左右'],
  case: ['换成关于（主题）的情景，3 格'],
  front: ['引导问题换成和我们这里的天气有关的'],
  text: ['换成讲（知识点）的一页，三个要点'],
  cover: ['按课题写 3 条学习目标', '学习目标写得再具体一些，学生能自己对照检查'],
  media: ['给这段视频写一句说明', '把画面描述写得更具体：（想要什么样的画面）'],
  hotspot: ['把每个部位的讲解写短一些', '再加两道「指一指」的提问'],
  process: ['每一步的说明写得更简单一些'],
};
UI.act['ck-tip'] = function (el) {
  var t = $('#ckAsk');
  if (!t) return;
  t.value = el.textContent;
  t.focus();
  var k = t.value.indexOf('（');
  if (k >= 0)
    try {
      t.setSelectionRange(k, t.value.length);
    } catch (e) {}
};

/* ---------- 让 AI 做一页：互动页、动画演示（都是 AI 写的网页）、短视频（视频模型生成）。
   新建课件时用它开头，编辑器、模板馆、「加一页」里也随时能用 ---------- */
function ckMakeBody(M) {
  var eg = (CK_AI_EG[M.sub] || CK_AI_EG['通用'])[M.kind] || [],
    v = M.kind === 'video';
  return (
    '<div class="seg ck-mk-seg mb-2">' +
    ['play', 'anim', 'video']
      .map(function (k) {
        return (
          '<button class="' +
          (k === M.kind ? 'on' : '') +
          '" data-act="ck-mk-kind" data-k="' +
          k +
          '">' +
          CK_MK[k][0] +
          '</button>'
        );
      })
      .join('') +
    '</div><div class="ck-mk-d">' +
    CK_MK[M.kind][1] +
    '</div>' +
    '<div class="field"><label>' +
    (v
      ? '想要一段什么样的画面（写清楚场景、主体、镜头怎么动、什么风格）'
      : M.kind === 'anim'
        ? '想演示什么（写得越具体越好：分哪几步、每一步画面上有什么）'
        : '想要什么（写得越具体越好：要显示什么、能怎么操作、做对了怎么提示）') +
    '</label><textarea class="form-control" id="ckMkAsk" rows="4" placeholder="' +
    esc(eg[0] || '') +
    '">' +
    esc(M.ask || '') +
    '</textarea></div>' +
    (eg.length
      ? '<div class="ck-tips d-flex flex-wrap mt-2 big"><span>不知道怎么写？点一个例子，再改成自己的：</span>' +
        eg
          .map(function (x) {
            return '<button data-act="ck-mk-eg">' + esc(x) + '</button>';
          })
          .join('') +
        '</div>'
      : '') +
    '<div class="hint ck-mk-n">' +
    (v
      ? (MM.ready('video')
          ? '用的是视频模型：' +
            esc(MM.label('video')) +
            '。视频按秒计费，点「开始」以后会先告诉你这一段大约多少钱，确认了才生成；一般要等 1–5 分钟。'
          : '<b>' +
            (AIC.ready() ? '现在的 API 做不了视频。' : '还没有配置能做视频的 API。') +
            '</b>点「开始」会先把这一页建好、把画面描述留着，之后可以上传自己的视频；想让 AI 生成，到「AI 设置」选一家能做视频的服务（火山方舟、智谱）。动画演示不用视频模型，可以先试试它。') +
        (/地理|历史/.test(M.sub) ? '地图、疆域图不要让 AI 画。' : '')
      : AIC.ready()
        ? '用的是推理模型：' +
          esc(AIC.label()) +
          '。一般要写 1–3 分钟；模型越强，写出来的页面越好。写完请自己点一点、拖一拖，检查对不对。'
        : '还没有配置 API：点「开始」以后会给你一段提示词，贴到豆包、DeepSeek、Kimi 里，再把它写的代码贴回来。') +
    '</div>'
  );
}
function ckMakeModal(o) {
  var M = {
    kind: CK_MK[o.kind] ? o.kind : 'play',
    isNew: !!o.isNew,
    title: o.title || '',
    sub: o.sub || (ckCw() ? ckCw().sub : mySubj()),
    ask: o.ask || '',
  };
  UI.modal({
    title: M.isNew ? '新建课件 · 让 AI 做一页' : '让 AI 做一页',
    wide: true,
    cls: 'ck-mkm',
    body: '<div id="ckMkB">' + ckMakeBody(M) + '</div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ck-mk-go">' +
      ICON.spark +
      '开始</button>',
  });
  UI.modalCtx.mk = M;
}
UI.act['ck-mk'] = function (el) {
  var k = el.getAttribute('data-k');
  if (el.getAttribute('data-pick')) UI.closeModal();
  if (CK.ed && ckCw()) {
    ckMakeModal({ kind: k });
    return;
  } /* 在编辑器里（包括「加一页」的窗口）：加到这份课件里 */
  ckMakeModal({ kind: k, isNew: true, sub: CK.sub && CK.sub !== '通用' ? CK.sub : mySubj() });
};
/* 在编辑器里让 AI 把整份课件写出来：写好的页面接在这份课件后面，封面的学习目标一起补上 */
UI.act['ck-ai-into'] = function () {
  var c = ckCw();
  if (c) cwAiModal({ topic: c.title === '未命名课件' ? '' : c.title, sub: c.sub, into: c.id, noGate: true });
};
UI.act['ck-mk-kind'] = function (el) {
  var M = UI.modalCtx.mk;
  if (!M) return;
  M.ask = $('#ckMkAsk').value;
  M.kind = el.getAttribute('data-k');
  $('#ckMkB').innerHTML = ckMakeBody(M);
};
UI.act['ck-mk-eg'] = function (el) {
  var t = $('#ckMkAsk');
  t.value = el.textContent;
  t.focus();
};
UI.act['ck-mk-go'] = function () {
  var M = UI.modalCtx.mk,
    ask = $('#ckMkAsk').value.trim();
  if (!M) return;
  if (!ask) {
    UI.toast('先写想要什么，或者点一个例子');
    $('#ckMkAsk').focus();
    return;
  }
  if (M.kind === 'video' && /地图|疆域|版图|国界|边界线/.test(ask)) {
    UI.toast('不让 AI 画地图：地图请用教材上的图或者带审图号的标准地图');
    return;
  }
  var name =
    ask
      .replace(/\s+/g, ' ')
      .split(/[：:，,。；;——]/)[0]
      .slice(0, 18) || CK_MK[M.kind][0];
  var sc =
    M.kind === 'video'
      ? { id: uid('sc'), type: 'media', title: name, p: { cap: '', videoPrompt: ask } }
      : {
          id: uid('sc'),
          type: 'custom',
          title: name,
          p: { kind: M.kind === 'anim' ? 'anim' : '', ask: ask },
        };
  UI.closeModal();
  if (M.isNew) {
    var c = cwCreate(M.title || name, M.sub, [sc]);
    UI.go('cw', { edit: c.id, i: 1 });
  } else {
    var cw = ckCw();
    cw.scenes.splice(CK.ed.i + 1, 0, sc);
    CK.ed.i++;
    CK.ed.open = {};
    cwTouch(cw);
    ckList();
    ckForm();
    ckPreview();
  }
  /* 页面建好了，接着就让 AI 开工 */
  setTimeout(function () {
    if (!CK.ed || ckSc() !== sc) return;
    if (M.kind === 'video') {
      var b = $('#ckForm [data-act=ck-gen][data-kind=video]');
      if (b) UI.act['ck-gen'](b);
    } else
      UI.act['ck-tool']({
        getAttribute: function () {
          return 'gen';
        },
      });
  }, 80);
};

UI.inp['ck-cwtitle'] = function (el) {
  var c = ckCw();
  c.title = el.value.trim() || '未命名课件';
  cwTouch(c);
};
UI.chg['ck-cwsub'] = function (el) {
  var c = ckCw();
  c.sub = el.value;
  cwTouch(c);
};
UI.inp['ck-sctitle'] = function (el) {
  ckSc().title = el.value;
  cwTouch(ckCw());
  ckLater();
  var b = $('#ckList .on em');
  if (b) b.textContent = el.value || CW.types[ckSc().type].name;
};
UI.inp['ck-note'] = function (el) {
  ckSc().note = el.value;
  cwTouch(ckCw());
};
UI.inp['ck-f'] = function (el) {
  var k = el.getAttribute('data-kind'),
    v = el.value;
  if (k === 'num') {
    v = parseFloat(v);
    if (isNaN(v)) return;
  } else if (k === 'lines')
    v = v
      .split('\n')
      .map(function (x) {
        return x.trim();
      })
      .filter(Boolean);
  else if (k === 'json') {
    try {
      v = JSON.parse(v);
      el.classList.remove('bad');
    } catch (e) {
      el.classList.add('bad');
      return;
    }
  }
  ckSet(ckSc().p, el.getAttribute('data-path'), v);
  ckChanged();
  var it = el.closest('.ck-it');
  if (it) {
    var f = ckFieldDef(CW.types[ckSc().type], it.querySelector('.ck-it-h').getAttribute('data-path'));
    if (f && el.getAttribute('data-path').split('.').pop() === f.row)
      it.querySelector('.ck-it-h span').textContent =
        String(el.value).replace(/\s+/g, ' ').slice(0, 40) || '（空）';
  }
};
UI.chg['ck-f'] = function (el) {
  ckSet(ckSc().p, el.getAttribute('data-path'), el.type === 'checkbox' ? el.checked : el.value);
  ckChanged(true);
  ckForm();
};
UI.chg['ck-preset'] = function (el) {
  if (el.value === '') return;
  var sc = ckSc(),
    pr = CW.types[sc.type].presets[+el.value];
  sc.p = deepClone(pr.p || {});
  if (pr.title) sc.title = pr.title;
  CK.ed.open = {};
  ckChanged(true);
  ckList();
  ckForm();
};
UI.act['ck-it'] = function (el, e) {
  if (e.target.closest('button')) return;
  var p = el.getAttribute('data-path');
  if (CK.ed.open[p]) delete CK.ed.open[p];
  else CK.ed.open[p] = 1;
  ckForm();
};
UI.act['ck-it-add'] = function (el) {
  var p = el.getAttribute('data-path'),
    l = ckGet(ckSc().p, p);
  if (!Array.isArray(l)) {
    l = [];
    ckSet(ckSc().p, p, l);
  }
  l.push({});
  CK.ed.open[p + '.' + (l.length - 1)] = 1;
  ckChanged(true);
  ckForm();
};
function ckItSplit(path) {
  var ks = path.split('.'),
    i = +ks.pop();
  return { list: ckGet(ckSc().p, ks.join('.')), i: i, base: ks.join('.') };
}
UI.act['ck-it-del'] = function (el) {
  var x = ckItSplit(el.getAttribute('data-path'));
  x.list.splice(x.i, 1);
  CK.ed.open = {};
  ckChanged(true);
  ckForm();
};
UI.act['ck-it-mv'] = function (el) {
  var x = ckItSplit(el.getAttribute('data-path')),
    j = x.i + +el.getAttribute('data-d');
  if (j < 0 || j >= x.list.length) return;
  var t = x.list[x.i];
  x.list[x.i] = x.list[j];
  x.list[j] = t;
  CK.ed.open = {};
  ckChanged(true);
  ckForm();
};
UI.act['ck-zoom'] = function (el) {
  UI.lightbox(el.getAttribute('data-u'), '');
};
/* 页面的增删、排序 */
UI.act['ck-back'] = function () {
  CK.tab = 'mine';
  UI.go('cw');
};
UI.act['ck-go'] = function (el) {
  CK.ed.i = +el.getAttribute('data-i');
  CK.ed.open = {};
  ckList();
  ckForm();
  ckPreview();
};
UI.act['ck-mv'] = function (el) {
  var c = ckCw(),
    i = CK.ed.i,
    j = i + +el.getAttribute('data-d');
  if (j < 0 || j >= c.scenes.length) return;
  var t = c.scenes[i];
  c.scenes[i] = c.scenes[j];
  c.scenes[j] = t;
  CK.ed.i = j;
  cwTouch(c);
  ckList();
};
UI.act['ck-sc-dup'] = function () {
  var c = ckCw(),
    n = deepClone(ckSc());
  n.id = uid('sc');
  c.scenes.splice(CK.ed.i + 1, 0, n);
  CK.ed.i++;
  cwTouch(c);
  ckList();
  ckForm();
  ckPreview();
};
UI.act['ck-sc-del'] = function () {
  var c = ckCw(),
    sc = ckSc();
  UI.confirm(
    '删除这一页',
    '确定删除第 ' + (CK.ed.i + 1) + ' 页「' + esc(sc.title || '') + '」？',
    '删除',
    function () {
      c.scenes.splice(CK.ed.i, 1);
      CK.ed.i = Math.max(0, Math.min(CK.ed.i, c.scenes.length - 1));
      cwTouch(c);
      UI.closeModal();
      ckList();
      ckForm();
      ckPreview();
    },
    true,
  );
};
UI.act['ck-ed-play'] = function (el) {
  var c = ckCw();
  ckEdLeave();
  cwPlay(c, el.getAttribute('data-from') ? CK.ed.i : 0, function (i) {
    if (CK.ed && UI.page === 'cw') {
      CK.ed.i = clamp(i, 0, c.scenes.length - 1);
      ckList();
      ckForm();
      ckPreview();
    }
  });
};
UI.act['ck-add'] = function () {
  CK.pick = { sub: ckCw().sub };
  UI.modal({
    title: '加一页：挑一种互动页',
    wide: true,
    cls: 'ck-pick',
    body: '<div id="ckPickBody">' + cwGalleryHTML(CK.pick.sub, true) + '</div>',
    foot: false,
    mount: function (h) {
      cwLazyThumbs(h);
    },
  });
};
UI.act['ck-add-do'] = function (el) {
  var c = ckCw(),
    list = cwNewScenes(el.getAttribute('data-t'), +el.getAttribute('data-i'));
  c.scenes.splice.apply(c.scenes, [CK.ed.i + 1, 0].concat(list));
  CK.ed.i = Math.min(c.scenes.length - 1, CK.ed.i + 1);
  CK.ed.open = {};
  cwTouch(c);
  UI.closeModal();
  ckList();
  ckForm();
  ckPreview();
  if (list.length > 1) UI.toast('这个模板是一套，' + list.length + ' 页都加进来了');
};

/* ---------- 素材：上传、清除、AI 生成 ---------- */
function ckApply(path, id, ai) {
  var sc = ckSc();
  ckSet(sc.p, path, id);
  var o = ckParent(path);
  if (o && typeof o === 'object') {
    if (ai) o.ai = true;
    else delete o.ai;
  }
  ckChanged(true);
  ckForm();
}
UI.chg['ck-up'] = function (el) {
  var f = el.files[0],
    path = el.getAttribute('data-path'),
    kind = el.getAttribute('data-kind');
  if (!f) return;
  if (f.size > (kind === 'video' ? 80 : 20) * 1048576) {
    UI.toast(
      '这个文件太大了（' +
        ASSET.fmtSize(f.size) +
        '），' +
        (kind === 'video' ? '视频请压到 80 MB 以内' : '请压到 20 MB 以内'),
    );
    return;
  }
  (kind === 'img' && !/gif|svg/.test(f.type) ? mmJpeg(f, 1920, 0.9) : Promise.resolve(f)).then(function (b) {
    ckApply(path, ASSET.put(b, { kind: kind, name: f.name }), false);
  });
  el.value = '';
};
UI.act['ck-clr'] = function (el) {
  ckApply(el.getAttribute('data-path'), '', false);
  setTimeout(ASSET.gc, 300);
};
function ckNeedMM(kind) {
  if (MM.ready(kind)) return true;
  var nm = { img: '图像模型', tts: '语音合成', video: '视频模型' }[kind],
    st = MM.state(kind),
    a = S.settings.ai,
    api = presetOf(a.provider).name.replace(/（.*）/, '');
  var why =
    st.mode === 'own'
      ? '「AI 设置 → 分别配置」里给' + nm + '单独配的那一家还没填完。'
      : !AIC.ready()
        ? '还没有配置 API。到「设置 → AI 设置」填一个就行：选一家一个 Key 能调多种模型的服务商（' +
          MM_FAMS.filter(function (f) {
            return mmFollow(kind, f[0]);
          })
            .map(function (f) {
              return f[1];
            })
            .join('、') +
          '），' +
          nm +
          '会自动用它。'
        : st.relay
          ? '现在配的 API 是自定义接口，工作台不知道它的' +
            nm +
            '叫什么名字：到「AI 设置 → 分别配置」把模型名填上。'
          : '现在配的 API（' +
            esc(api) +
            '）不支持' +
            nm +
            '。到「设置 → AI 设置」换一家一个 Key 能调多种模型的服务商（' +
            MM_FAMS.filter(function (f) {
              return mmFollow(kind, f[0]);
            })
              .map(function (f) {
                return f[1];
              })
              .join('、') +
            '），或者点「分别配置」给' +
            nm +
            '另配一家。';
  UI.modal({
    title: '这一步要用到' + nm,
    body:
      '<div class="ai-gate d-flex align-items-center">' +
      ICON.spark +
      '<div class="grow"><b>' +
      nm +
      '还用不了</b><span>' +
      why +
      (kind === 'tts'
        ? '不配置也能上课：放映时浏览器会直接朗读。'
        : '不配置也可以：点「上传」放自己的' + (kind === 'img' ? '图片' : '视频') + '。') +
      '</span></div><button class="btn btn-sm btn-primary" data-act="ck-to-mm" data-k="' +
      kind +
      '">去设置</button></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">知道了</button>',
  });
  return false;
}
/* API 都还没配：去「AI 设置」的首页填那一个；配了但这一类用不了：直接到「分别配置」里的这一类 */
UI.act['ck-to-mm'] = function (el) {
  UI.closeModal();
  UI.go('settings', { sec: 'ai', mm: AIC.ready() ? el.getAttribute('data-k') : '' });
};
/* 生成没成功的说法。有一种情况其实是成功了：文件生成好了，但服务商的下载地址不让网页直接取（火山方舟的视频就是这样），
   这时把成品放出来给老师看，让他存到电脑上、再选回来，两步都在这个窗口里做完 */
function ckErrHTML(e, kind) {
  if (!(e && e.link))
    return '<div class="msg-err" style="white-space:pre-line">' + esc((e && e.message) || e) + '</div>';
  var v = kind === 'video' || /\.(mp4|mov|webm)(\?|$)/i.test(e.link),
    u = esc(e.link);
  return (
    '<div class="ck-got"><b>' +
    (v ? '视频' : '图片') +
    '生成好了，还差一步放进课件</b><p>服务商的下载地址不让网页直接把文件取回来，要手动存一下：</p>' +
    (v
      ? '<video src="' + u + '" controls playsinline preload="metadata"></video>'
      : '<img src="' + u + '" alt="">') +
    '<ol><li>' +
    (v ? '点视频右下角的 <b>⋮</b> 选「下载」' : '在图片上点右键选「图片另存为」') +
    '，存到电脑上（<a href="' +
    u +
    '" target="_blank" rel="noopener">也可以在新页面里打开</a>再另存）；</li><li>点下面的按钮，选刚存的那个文件。</li></ol>' +
    '<label class="btn btn-primary btn-sm">' +
    ICON.up +
    '选刚存的文件，放进课件<input type="file" accept="' +
    (v ? 'video/*' : 'image/*') +
    '" hidden data-chg="ck-got-up"></label>' +
    '<p class="hint">这个地址一般 24 小时内有效，别关掉这个窗口太久。想让它以后自动取回：运行开源包里的 ai-proxy.js，把「AI 设置」里的接口地址写成 http://127.0.0.1:8787/ 加原来的地址。</p></div>'
  );
}
/* 存回来的成品：还算 AI 生成的（画面上照样标「示意」） */
UI.chg['ck-got-up'] = function (el) {
  var f = el.files[0],
    G = CK.gen;
  if (!f || !G) return;
  var kind = G.kind === 'img' ? 'img' : 'video';
  if (f.size > (kind === 'video' ? 80 : 20) * 1048576) {
    UI.toast('这个文件太大了（' + ASSET.fmtSize(f.size) + '）');
    return;
  }
  (kind === 'img' && !/gif|svg/.test(f.type) ? mmJpeg(f, 1920, 0.9) : Promise.resolve(f)).then(function (b) {
    var path = G.path;
    CK.gen = null;
    UI.closeModal();
    ckApply(path, ASSET.put(b, { kind: kind, name: f.name, ai: 1 }), true);
    UI.toast(kind === 'img' ? '图片放进来了' : '视频放进来了');
  });
};
/* 视频点「生成」之前先说清楚大概多少钱 */
function ckVideoCostHTML(sec, res) {
  var c = mmVideoCost(res, sec);
  return c == null
    ? '视频按秒计费，生成之前先到服务商那里看一眼价格。'
    : '这一段大约 <b>' +
        Math.round(c * 10) / 10 +
        ' 元</b>（' +
        sec +
        ' 秒 · ' +
        (res === '720p' ? '高清' : '标清') +
        '）。按火山方舟 2026 年 12 月的价格估的，以控制台账单为准。';
}
UI.chg['ck-gen-opt'] = function () {
  var q = $('#ckGenQ'),
    res = q ? q.value : mmVideoRes(),
    c = $('#ckGenC');
  if (q) {
    S.settings.mm.video.res = res;
    save();
  }
  if (c) c.innerHTML = ckVideoCostHTML(+$('#ckGenD').value, res);
};
UI.act['ck-gen'] = function (el) {
  var path = el.getAttribute('data-path'),
    kind = el.getAttribute('data-kind'),
    sc = ckSc(),
    def = CW.types[sc.type],
    f = ckFieldDef(def, path),
    o = ckParent(path);
  if (kind === 'audio') {
    if (!ckNeedMM('tts')) return;
    var job = ckJobs(sc, 'audio').filter(function (j) {
      return j.path === path;
    })[0];
    if (!job) {
      var tx = typeof f.say === 'function' ? f.say(o, sc) : o[f.say];
      if (!String(tx || '').trim()) {
        UI.toast('先把要读的文字填上');
        return;
      }
      job = { text: String(tx), lang: f.lang || (sc.p.lang === 'zh' ? 'zh' : 'en'), role: 0, slow: f.slow };
    }
    el.disabled = true;
    el.innerHTML = '<span class="spin"></span>合成中';
    MM.tts(job)
      .then(function (id) {
        ckApply(path, id, true);
        UI.toast('配音好了');
      })
      .catch(function (e) {
        el.disabled = false;
        el.innerHTML = ICON.spark + 'AI 生成';
        UI.modal({
          title: '配音没成功',
          body: ckErrHTML(e),
          foot: '<button class="btn btn-light" data-act="modal-close">知道了</button>',
        });
      });
    return;
  }
  var mk = kind === 'img' ? 'img' : 'video';
  if (!ckNeedMM(mk)) return;
  var pk = kind === 'img' ? f.prompt || 'imgPrompt' : 'videoPrompt',
    pt = String(o[pk] || o.imgPrompt || '').trim() || (f.alt ? String(f.alt(o, sc) || '') : '') || sc.title;
  var frame = kind === 'video' && f.frame && ASSET.has(o[f.frame]) ? o[f.frame] : '';
  var ve = MM.eff('video'),
    vz = ve.provider === 'zhipu' || /bigmodel/.test(ve.base || ''),
    res = mmVideoRes();
  UI.modal({
    title: kind === 'img' ? 'AI 生成图片' : 'AI 生成视频',
    body:
      '<div class="field"><label>画面描述</label><textarea class="form-control" id="ckGenP" rows="4">' +
      esc(pt) +
      '</textarea></div>' +
      (kind === 'img'
        ? '<div class="field"><label>画风（这类页面默认的，可以改）</label><input class="form-control" id="ckGenS" value="' +
          esc(def.imgStyle || '') +
          '"></div>'
        : '<div class="row2"><div class="field"><label>时长</label><select class="form-select" id="ckGenD" data-chg="ck-gen-opt"><option value="5">5 秒</option><option value="8">8 秒</option><option value="10">10 秒</option></select></div>' +
          (vz
            ? '<div></div>'
            : '<div class="field"><label>清晰度</label><select class="form-select" id="ckGenQ" data-chg="ck-gen-opt"><option value="480p"' +
              (res === '480p' ? ' selected' : '') +
              '>标清 480p（省钱）</option><option value="720p"' +
              (res === '720p' ? ' selected' : '') +
              '>高清 720p（贵一倍多）</option></select></div>') +
          '</div>' +
          '<div class="ck-cost" id="ckGenC">' +
          ckVideoCostHTML(5, res) +
          '</div><div class="hint mb-2">' +
          (frame
            ? '会用这一条已经配好的图片当第一帧，让画面动起来。'
            : '没有配图：直接按文字生成。先配一张图再生成视频，画面更可控。') +
          '一般要等 1–5 分钟。</div>') +
      '<div class="hint">用的是：' +
      esc(MM.label(mk)) +
      (SUBJ[ckCw().sub] ? '　·　' + esc(ckCw().sub) + '的规矩：' + esc(SUBJ[ckCw().sub].rule) : '') +
      '</div><div id="ckGenR" style="margin-top:10px"></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">关闭</button><button class="btn btn-primary" id="ckGenGo" data-act="ck-gen-go">' +
      ICON.spark +
      '生成</button>',
    onClose: function () {
      if (CK.gen && CK.gen.ctrl)
        try {
          CK.gen.ctrl.abort();
        } catch (e) {}
      CK.gen = null;
    },
  });
  CK.gen = { path: path, kind: kind, frame: frame, size: def.imgSize || '4:3', pk: pk, ctrl: null };
};
UI.act['ck-gen-go'] = function () {
  var G = CK.gen,
    r = $('#ckGenR'),
    go = $('#ckGenGo'),
    pt = $('#ckGenP').value.trim();
  if (!G || !pt) return;
  var o = ckParent(G.path);
  if (/地图|疆域|版图|边界线|国界/.test(pt) && G.kind === 'img') {
    r.innerHTML =
      '<div class="msg-err">不让 AI 画地图：地图、疆域图请用教材上的图或者带审图号的标准地图，点「上传」放进来。</div>';
    return;
  }
  if (o && typeof o === 'object' && G.pk) o[G.pk] = pt;
  G.ctrl = window.AbortController ? new AbortController() : null;
  go.disabled = true;
  r.innerHTML =
    '<div class="qg-run"><span class="spin"></span><span id="ckGenSt">' +
    (G.kind === 'img' ? '正在画，一般要 10–40 秒…' : '正在提交…') +
    '</span></div>';
  var p =
    G.kind === 'img'
      ? MM.img({
          prompt: pt + '。' + ($('#ckGenS').value.trim() || ''),
          size: G.size,
          signal: G.ctrl && G.ctrl.signal,
        })
      : MM.video({
          prompt: pt,
          img: G.frame,
          dur: +$('#ckGenD').value,
          res: ($('#ckGenQ') || {}).value,
          signal: G.ctrl && G.ctrl.signal,
          on: function (s) {
            var e = $('#ckGenSt');
            if (e) e.textContent = s;
          },
        });
  p.then(function (id) {
    if (CK.gen !== G) {
      return;
    }
    CK.gen = null;
    UI.closeModal();
    ckApply(G.path, id, true);
    UI.toast(G.kind === 'img' ? '图片好了，不满意可以再生成一次' : '视频好了');
  }).catch(function (e) {
    if (CK.gen !== G) return;
    go.disabled = false;
    r.innerHTML = e && e.abort ? '' : ckErrHTML(e, G.kind);
    if (e && e.link) go.style.display = 'none';
  });
};
UI.act['ck-batch'] = function (el) {
  var kind = el.getAttribute('data-kind'),
    sc = ckSc(),
    def = CW.types[sc.type],
    jobs = ckJobs(sc, kind),
    mk = kind === 'img' ? 'img' : 'tts';
  if (!jobs.length || !ckNeedMM(mk)) return;
  var B = (CK.batch = { stop: false, ok: 0, bad: 0, err: '' });
  UI.modal({
    title: kind === 'img' ? '一键配图' : '一键配音',
    body:
      '<div class="qg-run"><span class="spin"></span><span id="ckBtSt">准备中…</span></div><div class="hint">用的是：' +
      esc(MM.label(mk)) +
      '。可以随时停下，已经做好的会留着。</div>',
    foot: '<button class="btn btn-light" data-act="modal-close">停下</button>',
    onClose: function () {
      B.stop = true;
    },
  });
  var i = 0;
  (function next() {
    if (B.stop || i >= jobs.length || CK.batch !== B) {
      if (CK.batch === B) {
        CK.batch = null;
        if (!B.stop) UI.closeModal();
      }
      ckChanged(true);
      ckForm();
      UI.toast(
        '做好 ' + B.ok + ' 个' + (B.bad ? '，' + B.bad + ' 个没成功：' + B.err.slice(0, 60) : ''),
        B.bad ? 4200 : 1800,
      );
      return;
    }
    var j = jobs[i++],
      st = $('#ckBtSt');
    if (st)
      st.textContent =
        '第 ' + i + ' / ' + jobs.length + ' 个：' + String(j.prompt || j.text).slice(0, 24) + '…';
    (kind === 'img'
      ? /地图|疆域|版图|国界/.test(j.prompt)
        ? Promise.reject(new Error('不让 AI 画地图'))
        : MM.img({ prompt: j.prompt + '。' + (def.imgStyle || ''), size: def.imgSize || '4:3' })
      : MM.tts(j)
    )
      .then(
        function (id) {
          j.o[j.path.split('.').pop()] = id;
          j.o.ai = true;
          B.ok++;
          cwTouch(ckCw());
        },
        function (e) {
          B.bad++;
          B.err = (e && e.message) || String(e);
          if (e && (e.status === 401 || e.status === 403 || e.status === 404)) B.stop = true;
        },
      )
      .then(next);
  })();
};

/* ---------- 各类页面自己的工具 ---------- */
UI.act['ck-tool'] = function (el) {
  var t = el.getAttribute('data-t'),
    sc = ckSc();
  if (t === 'bank') {
    var qs = S.qb.filter(function (q) {
      return q.type === 'choice' || q.type === 'multi' || q.type === 'judge';
    });
    if (!qs.length) {
      UI.toast('题库里还没有选择题、判断题');
      return;
    }
    UI.modal({
      title: '从题库选题',
      wide: true,
      body:
        '<div class="hint mb-2">随堂练习能当堂判对错，所以只列选择题和判断题。</div><div class="qg-list d-flex flex-column overflow-auto" style="max-height:56vh">' +
        qs
          .slice(0, 200)
          .map(function (q) {
            return (
              '<label class="qg-item d-flex"><input type="checkbox" value="' +
              q.id +
              '"><div class="grow"><div>' +
              mathHTML(q.stem) +
              '</div><div class="muted" style="font-size:12px;margin-top:2px">' +
              esc(qtOf(q.type).t) +
              ' · 答案 ' +
              esc(q.ans) +
              (q.kp.length ? ' · ' + esc(q.kp.join('、')) : '') +
              '</div></div></label>'
            );
          })
          .join('') +
        '</div>',
      foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ck-bank-ok">加进这一页</button>',
    });
  } else if (t === 'hz') {
    var cs = CW.types.hanzi.norm(deepClone(sc.p)).chars.map(function (x) {
      return x.c;
    });
    UI.toast('正在取笔顺数据…');
    Promise.all(
      cs.map(function (c) {
        return HZ.get(c, true).then(function (d) {
          return d ? '' : c;
        });
      }),
    ).then(function (r) {
      var miss = r.filter(Boolean);
      UI.toast(
        miss.length
          ? '没取到：' + miss.join('、') + '（检查一下是不是联网了；生僻字可能没有数据）'
          : cs.length + ' 个字的笔顺数据都有了',
        3200,
      );
      ckPreview();
    });
  } else if (t === 'gen' || t === 'fix') {
    if (t === 'gen' && !String(sc.p.ask || '').trim()) {
      UI.toast('先在下面写清楚想要一个什么样的互动页');
      return;
    }
    if (t === 'fix' && !String(sc.p.html || '').trim()) {
      UI.toast('还没有生成过，先点「让 AI 写这一页」');
      return;
    }
    if (!AIC.ready()) {
      ckCustomManual(t);
      return;
    } /* 没配 API：不拦着，直接给提示词，让老师贴到别的 AI 里，再把代码贴回来（窗口里有「配置 API」的入口） */
    UI.modal({
      title: t === 'gen' ? '让 AI 写这一页' : '提修改意见',
      wide: true,
      body:
        (t === 'fix'
          ? '<div class="field"><label>哪里要改</label><textarea class="form-control" id="ckFixT" rows="3" placeholder="如：滑块拖不动；把图像放大一些；增加一个「重置」按钮" autofocus></textarea></div>'
          : '<div class="hint mb-2">AI 会写一个完整的互动页面（放在沙盒里运行，碰不到工作台的数据）。模型越强写得越好；写完请自己点一点、拖一拖，检查对不对。</div>') +
        '<div id="ckCuR"></div>',
      foot:
        '<button class="btn btn-light" data-act="modal-close">关闭</button><button class="btn btn-primary" id="ckCuGo" data-act="ck-custom-go" data-t="' +
        t +
        '">' +
        ICON.spark +
        (t === 'gen' ? '开始写' : '改') +
        '</button>',
      onClose: function () {
        if (CK.cu && CK.cu.ctrl)
          try {
            CK.cu.ctrl.abort();
          } catch (e) {}
        CK.cu = null;
      },
    });
    if (t === 'gen') UI.act['ck-custom-go']($('#ckCuGo'));
  }
};
UI.act['ck-bank-ok'] = function () {
  var ids = $$('#modalHost input:checked').map(function (x) {
      return x.value;
    }),
    sc = ckSc();
  if (!ids.length) {
    UI.toast('先勾选题目');
    return;
  }
  if (!Array.isArray(sc.p.qs)) sc.p.qs = [];
  ids.forEach(function (id) {
    var q = qById(id);
    if (q)
      sc.p.qs.push({ stem: q.stem, opts: q.type === 'judge' ? [] : q.opts.slice(), ans: q.ans, ana: q.ana });
  });
  UI.closeModal();
  ckChanged(true);
  ckForm();
  UI.toast('加了 ' + ids.length + ' 道题');
};
var CK_CUSTOM_SYS =
  '你是一名前端工程师，也懂中小学教学。请写一个上课用的互动页面。硬性要求：\n1. 只输出一个完整的 HTML 文件，放在一个 html 代码块里，不要解释；\n2. 所有 CSS 和 JavaScript 都内联，不引用任何外部文件、字体、图片、库，不发任何网络请求；\n3. 页面固定为宽 1600、高 824 像素（body 设成这个尺寸，overflow 隐藏，margin 为 0），会被整体缩放到屏幕上，所以字要大：正文不小于 20px，按钮高度不小于 44px；\n4. 界面用简体中文，白色背景，浅灰卡片（圆角 20px），主色 #2f7ff0，风格干净；\n5. 必须有真正的互动：滑块、按钮或者拖动，画面（Canvas 或 SVG）随之实时变化，关键数值实时显示；物理、数学的计算必须正确；\n6. 有「重置」按钮；代码不能报错，不用 alert。';
/* 动画演示：第 5、6 条换成「分步播放」的要求 */
var CK_ANIM_SYS = CK_CUSTOM_SYS.replace('请写一个上课用的互动页面', '请写一个上课用的动画演示页面').replace(
  /5\. 必须有真正的互动[^\n]*\n6\. [^\n]*/,
  '5. 做成一段分步播放的动画：用 Canvas 或 SVG 画，画面要准确、动作要平顺；每一步配一句简短的说明文字，显示在画面下方；\n6. 有「播放 / 暂停」「上一步」「下一步」「重播」四个按钮，打开时停在第一步；代码不能报错，不用 alert。',
);
function ckCustomSys(sc) {
  return (
    (sc.p.kind === 'anim' ? CK_ANIM_SYS : CK_CUSTOM_SYS) + '\n学科：' + ckCw().sub + '；年级：' + qLevel()
  );
}
function ckHtmlOf(txt) {
  var m = String(txt).match(/\x60\x60\x60(?:html)?\s*([\s\S]*?)\x60\x60\x60/i),
    h = String(m ? m[1] : txt).trim();
  return /<html[\s>]|<!doctype/i.test(h) && /<\/html>/i.test(h) ? h : null;
}
/* 没配 API：走生成窗口的「复制提示词 → 把回答贴回来」 */
function ckCustomManual(t, fix) {
  var sc = ckSc();
  if (t === 'fix' && fix === undefined) {
    UI.modal({
      title: '提修改意见',
      body: '<div class="field"><label>哪里要改</label><textarea class="form-control" id="ckFixT" rows="3" placeholder="如：滑块拖不动；把图像放大一些；增加一个「重置」按钮" autofocus></textarea></div>',
      foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ck-fix-manual">下一步</button>',
    });
    return;
  }
  kbGen({
    title: sc.p.kind === 'anim' ? 'AI 写动画演示' : 'AI 写互动页',
    desc: '把提示词发给任意一个 AI，让它写出一个完整的网页，再把它的回答整段贴回来。',
    sys: ckCustomSys(sc),
    max: 16000,
    prompt:
      t === 'fix'
        ? '这是之前写好的页面：\n' +
          sc.p.html +
          '\n\n请按下面的意见修改，仍然只输出完整的 HTML 文件：\n' +
          fix
        : '要做的' + (sc.p.kind === 'anim' ? '动画演示' : '互动页') + '：' + sc.p.ask,
    pasteTip: '把 AI 写的整段代码粘贴到这里（从 <!doctype html> 或者 <html> 开始，到 </html> 结束）',
    badTip:
      '没认出来：要的是一整段网页代码，从 <!doctype html> 或者 <html> 开始，到 </html> 结束。如果 AI 只回了一半，让它「继续」，或者让它「只输出完整的 HTML 文件」再来一次。',
    parse: function (txt) {
      var h = ckHtmlOf(txt);
      return h ? [h] : null;
    },
    list: function (l) {
      return (
        '<div class="hint">认出了一个完整的页面（' +
        l[0].length +
        ' 个字符）。点「放进这一页」，再到预览里点一点、拖一拖检查。</div>'
      );
    },
    doneText: '放进这一页',
    done: function (l) {
      sc.p.html = l[0];
      ckChanged(true);
      ckForm();
      UI.toast('放好了，请在预览里点一点、拖一拖检查');
    },
  });
}
UI.act['ck-fix-manual'] = function () {
  var v = ($('#ckFixT') || {}).value || '';
  if (!v.trim()) {
    UI.toast('先写哪里要改');
    return;
  }
  UI.closeModal();
  ckCustomManual('fix', v);
};
UI.act['ck-custom-go'] = function (el) {
  var t = el.getAttribute('data-t'),
    sc = ckSc(),
    r = $('#ckCuR'),
    fix = t === 'fix' ? ($('#ckFixT') || {}).value : '';
  if (t === 'fix' && !String(fix || '').trim()) {
    UI.toast('先写哪里要改');
    return;
  }
  var C = (CK.cu = { ctrl: window.AbortController ? new AbortController() : null });
  el.disabled = true;
  r.innerHTML =
    '<div class="qg-run"><span class="spin"></span>正在写，一般要 1–3 分钟…</div><pre class="prompt-box" id="ckCuLive" style="max-height:220px"></pre>';
  var msgs = [
    { role: 'system', content: ckCustomSys(sc) },
    { role: 'user', content: '要做的' + (sc.p.kind === 'anim' ? '动画演示' : '互动页') + '：' + sc.p.ask },
  ];
  if (t === 'fix')
    msgs.push(
      { role: 'assistant', content: '\x60\x60\x60html\n' + sc.p.html + '\n\x60\x60\x60' },
      { role: 'user', content: '请按下面的意见修改，仍然只输出完整的 HTML 文件：\n' + fix },
    );
  AIC.ask({
    messages: msgs,
    max: 16000,
    temp: 0.3,
    tries: 2,
    signal: C.ctrl && C.ctrl.signal,
    onDelta: function (d, full) {
      var b = $('#ckCuLive');
      if (b && CK.cu === C) {
        b.textContent = full.slice(-700);
        b.scrollTop = b.scrollHeight;
      }
    },
    check: ckHtmlOf,
  })
    .then(function (x) {
      if (CK.cu !== C) return;
      CK.cu = null;
      sc.p.html = x.val;
      UI.closeModal();
      ckChanged(true);
      ckForm();
      UI.toast('写好了，请在预览里点一点、拖一拖检查');
    })
    .catch(function (e) {
      if (CK.cu !== C) return;
      el.disabled = false;
      r.innerHTML =
        e && e.abort ? '' : '<div class="msg-err">' + esc((e && e.message) || '没成功') + '</div>';
    });
};
/* 让 AI 改这一页 */
UI.act['ck-ai-edit'] = function () {
  var ask = ($('#ckAsk') || {}).value || '',
    sc = ckSc(),
    def = CW.types[sc.type],
    sub = ckCw().sub;
  if (!ask.trim()) {
    UI.toast('先写想怎么改');
    return;
  }
  if (
    !needAI('AI 改这一页', false, function () {
      UI.act['ck-ai-edit']();
    })
  )
    return;
  kbGen({
    title: 'AI 改这一页 · ' + esc(def.name),
    sys: cwAiSys(sub),
    max: 8000,
    prompt:
      '这是课件里的一页，类型是「' +
      def.name +
      '」。p 的写法：' +
      def.ai +
      '\n\n现在的内容（JSON）：\n' +
      JSON.stringify(sc.p) +
      '\n\n老师的修改意见：' +
      ask +
      '\n\n只输出修改后的 p（一个 JSON 对象），不要任何解释。没有要改的字段原样保留（包括 img、audio、video 这些素材编号）；公式写成 $…$ 包起来的 LaTeX，JSON 里的反斜杠写两个。',
    parse: function (txt) {
      var j = parseAIJSON(txt, true);
      if (Array.isArray(j)) j = j[0];
      if (!j || typeof j !== 'object') return null;
      if (
        j.p &&
        typeof j.p === 'object' &&
        !def.fields.some(function (f) {
          return f.k === 'p';
        })
      )
        j = j.p;
      try {
        def.norm(deepClone(j));
      } catch (e) {
        return null;
      }
      return [j];
    },
    list: function (l) {
      return (
        '<div class="hint">AI 改好了。点「换上去」以后在预览里检查；不满意可以再改。</div><pre class="prompt-box" style="max-height:300px">' +
        esc(JSON.stringify(l[0], null, 1).slice(0, 4000)) +
        '</pre>'
      );
    },
    doneText: '换上去',
    done: function (l) {
      sc.p = l[0];
      CK.ed.open = {};
      ckChanged(true);
      ckForm();
      UI.toast('已经换上去了，请检查');
    },
  });
};

export { ckEdRender, ckEdMount, ckEdLeave, ckEdFit, ckMakeModal, ckSet, ckGet, ckErrHTML };
