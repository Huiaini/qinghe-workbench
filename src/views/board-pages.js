import { records as collections } from '../stores/collections.js';
import {
  hnTpl,
  hnCat,
  hnById,
  hnScene,
  HN,
  HN_CATS,
  hnCatById,
  HN_ORDER,
  hnCreate,
  HN_EXAM,
  hnEnv,
  hnTouch,
  hnPlayData,
} from './board.js';
import { $$, esc, $, deepClone, uid, todayStr, fmtMD, clamp } from '../utils/common.js';
import { cwThumb, cwAgo, cwSafeName } from './courseware.js';
import { CW, CW_MEDIA } from '../courseware/registry.js';
import { UI, ICON, copyText, downloadFile } from '../components/shell.js';
import { S, save } from '../stores/session.js';
import { hrCls, isHr } from '../stores/homeroom.js';
import {
  hnClsLabel,
  hnClassesWithData,
  hnSources,
  hnSchoolDay,
  hnMonths,
  hnData,
  hnDataSummary,
  HN_MANUAL,
  hnDaily,
  hnDailySummary,
  hnWork,
  hnYmLabel,
  hnWorkSummary,
  HN_FILL_D,
  HN_FILL_W,
  hnLetterRows,
  hnLetterFill,
  HN_FILL,
  hnKind,
  hnF,
} from '../stores/board.js';
import { ASSET } from '../services/assets.js';
import { ckSet, ckGet, ckErrHTML } from './editor.js';
import { mmJpeg, MM } from '../services/multimedia.js';
import { clsById } from '../stores/classes.js';
import { qLevel } from './questions.js';
import { kbGen } from './knowledge-tools.js';
import { parseAIJSON } from '../services/question-parser.js';
import { CW_PARTS } from '../courseware/runtime.js';
import { VERSION } from '../config/app.js';

import { honorMigrate } from '../stores/materials.js';
/* ---------- 缩略图 ---------- */
function hnThumbScene(key) {
  var p = key.split(':');
  if (p[0] === 't') {
    var sc = hnTpl(p[1]);
    sc.p._m = { cls: '四年级（3）班', exam: hnCat(p[1]).tag, theme: p[2] || 'water' };
    return sc;
  }
  var d = hnById(p[1]);
  return d ? hnScene(d, +p[2] || 0) : null;
}
function hnLazyThumbs(root) {
  if (HN.io) HN.io.disconnect();
  var els = $$('[data-hthumb]', root),
    run = function (el) {
      var sc = hnThumbScene(el.getAttribute('data-hthumb'));
      if (sc) cwThumb(el, sc);
      else el.innerHTML = '<div class="ck-th0 d-grid">空</div>';
    };
  if (!window.IntersectionObserver) {
    els.slice(0, 16).forEach(run);
    return;
  }
  HN.io = new IntersectionObserver(
    function (es) {
      es.forEach(function (e) {
        if (e.isIntersecting) {
          HN.io.unobserve(e.target);
          run(e.target);
        }
      });
    },
    { rootMargin: '240px' },
  );
  els.forEach(function (el) {
    HN.io.observe(el);
  });
}
function hnThemeChips(cur, act, extra) {
  return (
    '<div class="hn-ths d-flex flex-wrap">' +
    CW.hn.THEMES.map(function (t) {
      return (
        '<button class="' +
        (t.id === cur ? 'on' : '') +
        '" data-act="' +
        act +
        '" data-th="' +
        t.id +
        '"' +
        (extra || '') +
        ' title="' +
        esc(t.desc) +
        '"><i style="background:' +
        t.sw[0] +
        '">' +
        t.sw
          .slice(1, 4)
          .map(function (c) {
            return '<em style="background:' + c + '"></em>';
          })
          .join('') +
        '</i>' +
        esc(t.name) +
        '</button>'
      );
    }).join('') +
    '</div>'
  );
}

/* ---------- 页面 ---------- */
UI.register('honor', {
  render: function (main, opts) {
    if (opts && opts.edit && hnById(opts.edit)) {
      hnEdRender(main, opts);
      return;
    }
    HN.ed = null;
    var list = S.honor.slice().sort(function (a, b) {
      return b.ut - a.ut;
    });
    var h =
      '<div class="page scroll" id="hnPage"><div class="page-head"><div><h1 class="page-title">班级大屏</h1><div class="page-desc">投在教室大屏上的展示页：考完试表彰、开家长会汇报成绩、每天的课程表和作业、向学校汇报一个月的工作</div></div><div class="grow"></div>' +
      '<label class="btn btn-light" title="把别的电脑上导出的大屏包放进来">' +
      ICON.up +
      '导入<input type="file" accept=".json,application/json" data-chg="hn-import" hidden></label><button class="btn btn-light" data-act="hn-new">' +
      ICON.plus +
      '新建一套</button><button class="btn btn-primary" data-act="hn-gen">' +
      ICON.spark +
      '一键生成</button></div>';
    /* 四个场景：一键生成从哪里取数 */
    var from = {
      honor: ['exam', '按考试一键生成', '从「成绩」里取第一名、各科第一、进步之星'],
      score: ['exam', '按考试一键生成', '班级均分、平行班名次、分数段都是算好的'],
      daily: ['daily', '今天的一键生成', '从课程表、作业、值日表里取'],
      work: ['work', '这个月的一键生成', '从谈话家访、点评、作业、考勤记录里数'],
    };
    h +=
      '<div class="hn-scenes">' +
      HN_CATS.map(function (c) {
        var f = from[c.id];
        return (
          '<div class="hn-scn d-flex flex-column hn-scn-' +
          c.id +
          '"><div class="hn-scn-t d-flex gap-2"><b><i>' +
          c.ico +
          '</i>' +
          esc(c.name) +
          '</b><span>' +
          c.types.length +
          ' 种页面</span></div><div class="hn-scn-d">' +
          esc(c.desc) +
          '</div><div class="hn-scn-f d-flex align-items-start">' +
          ICON.chart +
          esc(f[2]) +
          '</div>' +
          '<div class="hn-scn-b d-flex flex-wrap mt-1"><button class="btn btn-sm btn-primary" data-act="hn-gen" data-mode="' +
          f[0] +
          '">' +
          ICON.spark +
          esc(f[1]) +
          '</button><button class="btn btn-sm btn-light" data-act="hn-cat" data-cat="' +
          c.id +
          '">看模板</button></div></div>'
        );
      }).join('') +
      '</div>';
    if (list.length)
      h +=
        '<div class="hn-sec d-flex align-items-center flex-wrap"><b>我的大屏</b><span>' +
        list.length +
        ' 套</span></div><div class="ck-grid d-grid gap-3">' +
        list
          .map(function (d) {
            return (
              '<div class="ck-card d-flex flex-column"><div class="ck-th" data-hthumb="d:' +
              d.id +
              ':0" data-act="hn-play" data-id="' +
              d.id +
              '"></div><div class="ck-cb d-flex flex-column gap-1"><div class="ck-ct fw-semibold text-nowrap" title="' +
              esc(d.title) +
              '">' +
              esc(d.title) +
              '</div><div class="ck-cd d-flex align-items-center">' +
              esc(CW.hn.theme(d.meta.theme).name) +
              ' · ' +
              d.scenes.length +
              ' 页 · ' +
              cwAgo(d.ut) +
              '</div>' +
              '<div class="ck-ca d-flex mt-2 align-items-center"><button class="btn btn-sm btn-primary" data-act="hn-play" data-id="' +
              d.id +
              '">' +
              ICON.fwd +
              '放映</button><button class="btn btn-sm btn-light" data-act="hn-edit" data-id="' +
              d.id +
              '">' +
              ICON.edit +
              '编辑</button><button class="btn btn-sm btn-ghost btn-icon" data-act="hn-more" data-id="' +
              d.id +
              '" aria-label="更多">' +
              ICON.more +
              '</button></div></div></div>'
            );
          })
          .join('') +
        '</div>';
    var cats = HN.cat === 'all' ? HN_CATS : [hnCatById(HN.cat)];
    h +=
      '<div class="hn-sec d-flex align-items-center flex-wrap" id="hnTpls"><b>模板</b><span>' +
      HN_ORDER.length +
      ' 种 · 下面换画风看看效果</span><span class="grow"></span>' +
      hnThemeChips(HN.th, 'hn-th-pre') +
      '</div>' +
      '<div class="seg hn-cats">' +
      [{ id: 'all', name: '全部', n: HN_ORDER.length }]
        .concat(
          HN_CATS.map(function (c) {
            return { id: c.id, name: c.name, n: c.types.length };
          }),
        )
        .map(function (c) {
          return (
            '<button class="' +
            (HN.cat === c.id ? 'on' : '') +
            '" data-act="hn-cat" data-cat="' +
            c.id +
            '">' +
            esc(c.name) +
            '<small>' +
            c.n +
            '</small></button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="hn-aiband d-flex align-items-center">' +
      ICON.spark +
      '<div><b>想要别的画风？让 AI 画一张背景</b><span>说一句想要什么样的（国潮红金、星空、校园春天、运动会……），AI 画好背景，文字和数字照样排在上面。没配 API 也能做：复制提示词去豆包、即梦里画，再把图传上来。</span></div><button class="btn btn-sm btn-primary" data-act="hn-new" data-ai="1">用 AI 做我的画风</button></div>' +
      cats
        .map(function (c) {
          return (
            (HN.cat === 'all'
              ? '<div class="hn-cath d-flex"><b>' +
                c.ico +
                ' ' +
                esc(c.name) +
                '</b><span>' +
                esc(c.desc) +
                '</span></div>'
              : '') +
            '<div class="ck-grid d-grid gap-3">' +
            c.types
              .map(function (t) {
                var d = CW.types[t];
                return (
                  '<div class="ck-card d-flex flex-column tpl"><div class="ck-thw"><div class="ck-th" data-hthumb="t:' +
                  t +
                  ':' +
                  HN.th +
                  '" data-act="hn-try" data-t="' +
                  t +
                  '"></div></div><div class="ck-cb d-flex flex-column gap-1"><div class="ck-ct fw-semibold text-nowrap">' +
                  esc(d.name) +
                  '</div><div class="ck-cd d-flex align-items-center">' +
                  esc(d.desc) +
                  '</div><div class="ck-ca d-flex mt-2 align-items-center"><button class="btn btn-sm btn-light" data-act="hn-try" data-t="' +
                  t +
                  '">' +
                  ICON.eye +
                  '看看</button><button class="btn btn-sm btn-primary" data-act="hn-use" data-t="' +
                  t +
                  '">用它新建</button></div></div></div>'
                );
              })
              .join('') +
            '</div>'
          );
        })
        .join('');
    main.innerHTML =
      h +
      '<div class="hn-privacy d-flex gap-2 align-items-start">' +
      ICON.bulb +
      '<span>大屏放在教室里、发到家长群里，别人都看得到。学校不让公开学生分数的话，编辑时打开「只表扬名字，不显示学生分数」：名字、称号照常显示，个人分数都会隐去。</span></div></div>';
  },
  mount: function () {
    $('#app').classList.toggle('ck-full', !!HN.ed);
    if (HN.ed) hnEdMount();
    else hnLazyThumbs($('#main'));
  },
  unmount: function () {
    $('#app').classList.remove('ck-full');
    if (HN.io) HN.io.disconnect();
    hnEdLeave();
  },
  resize: function () {
    if (HN.ed) hnEdFit();
  },
});
UI.act['hn-th-pre'] = function (el) {
  HN.th = el.getAttribute('data-th');
  UI.rerender();
};
UI.act['hn-try'] = function (el) {
  var t = el.getAttribute('data-t'),
    sc = hnTpl(t);
  hnPlayRaw(
    {
      title: '模板预览 · ' + CW.types[t].name,
      scenes: [
        {
          type: t,
          title: CW.types[t].name,
          p: Object.assign(sc.p, { _m: { cls: '四年级（3）班', exam: hnCat(t).tag, theme: HN.th } }),
        },
      ],
    },
    0,
  );
};
UI.act['hn-cat'] = function (el) {
  HN.cat = el.getAttribute('data-cat') || 'all';
  UI.rerender();
  setTimeout(function () {
    var t = $('#hnTpls');
    if (t && el.closest('.hn-scenes')) t.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }, 30);
};
UI.act['hn-use'] = function (el) {
  var t = el.getAttribute('data-t'),
    hc = hrCls(),
    mt = { cls: hc ? hnClsLabel(hc) : '四年级（3）班', exam: hnCat(t).tag, theme: HN.th },
    d = hnCreate(CW.types[t].name, mt, [hnTpl(t, mt)]);
  UI.go('honor', { edit: d.id });
  UI.toast('已新建：示例里的名字和分数换成自己班的就行');
};
UI.act['hn-edit'] = function (el) {
  UI.closePop();
  UI.go('honor', { edit: el.getAttribute('data-id') });
};
UI.act['hn-play'] = function (el) {
  UI.closePop();
  var d = hnById(el.getAttribute('data-id'));
  if (d) hnPlay(d, 0);
};
UI.act['hn-more'] = function (el) {
  var id = el.getAttribute('data-id'),
    r = el.getBoundingClientRect();
  UI.pop(
    '<div class="menu"><button data-act="hn-export" data-id="' +
      id +
      '">' +
      ICON.down +
      '导出成一个网页文件（.html）</button><button data-act="hn-png-all" data-id="' +
      id +
      '">' +
      ICON.img +
      '导出全部图片（发家长群）</button><button data-act="hn-pack" data-id="' +
      id +
      '">' +
      ICON.layers +
      '导出大屏包（换电脑接着改）</button><button data-act="hn-dup" data-id="' +
      id +
      '">' +
      ICON.copy +
      '复制一份</button><button data-act="hn-del" data-id="' +
      id +
      '" style="color:var(--red)">' +
      ICON.trash +
      '删除</button></div>',
    r.left + r.width / 2,
    r.bottom,
  );
};
UI.act['hn-dup'] = function (el) {
  UI.closePop();
  var d = hnById(el.getAttribute('data-id')),
    n = deepClone(d);
  n.id = uid('hn');
  n.title = d.title + '（副本）';
  n.ct = n.ut = Date.now();
  n.scenes.forEach(function (x) {
    x.id = uid('sc');
  });
  collections.honor.add(n);
  save();
  UI.rerender();
};
UI.act['hn-del'] = function (el) {
  UI.closePop();
  var id = el.getAttribute('data-id'),
    d = hnById(id);
  UI.confirm(
    '删除这套大屏',
    '「' + esc(d.title) + '」会被删除，删了找不回来。',
    '删除',
    function () {
      collections.honor.removeWhere((x) => x.id === id);
      save();
      UI.rerender();
    },
    true,
  );
};

/* ---------- 新建：先挑一类，再挑几页 ---------- */
var HN_NEW_OFF = { 'hn-model': 1, 'hn-group': 1, 'hn-holiday': 1, 'hn-back': 1 };
UI.act['hn-new'] = function (el) {
  var ai = el && el.getAttribute && el.getAttribute('data-ai') === '1';
  HN.newTh = ai ? 'ai' : HN.th;
  if (HN.cat !== 'all') HN.newCat = HN.cat;
  UI.modal({
    title: '新建一套大屏',
    wide: true,
    body: '<div class="field"><label>做哪一类</label><div class="seg hn-cats" id="hnNCat"></div></div><div id="hnNB"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="hn-new-go">建好去编辑</button>',
  });
  hnNewDraw();
};
function hnNewDraw() {
  var c = hnCatById(HN.newCat),
    hc = hrCls(),
    el = $('#hnNB');
  if (!el) return;
  $('#hnNCat').innerHTML = HN_CATS.map(function (x) {
    return (
      '<button class="' +
      (x.id === c.id ? 'on' : '') +
      '" data-act="hn-new-cat" data-cat="' +
      x.id +
      '">' +
      x.ico +
      ' ' +
      esc(x.name) +
      '</button>'
    );
  }).join('');
  el.innerHTML =
    '<div class="hint" style="margin:-4px 0 12px">' +
    esc(c.desc) +
    '</div><div class="row2"><div class="field"><label>名字</label><input class="form-control" id="hnNT" value="' +
    esc(c.title) +
    '"></div><div class="field"><label>班级 · 考试（封面和寄语卡上用，之后在那一页能改）</label><div class="d-flex gap-2"><input class="form-control" id="hnNC" value="' +
    esc(hc ? hnClsLabel(hc) : '') +
    '" placeholder="比如：四年级（3）班"><input class="form-control" id="hnNE" value="' +
    esc(c.tag) +
    '" placeholder="比如：期中考试"></div></div></div>' +
    '<div class="field"><label>画风</label><div id="hnNTh">' +
    hnThemeChips(HN.newTh, 'hn-new-th') +
    '</div></div>' +
    '<div class="field"><label>要哪几页</label><div class="hn-pick d-grid">' +
    c.types
      .map(function (t) {
        var d = CW.types[t];
        return (
          '<label><input type="checkbox" value="' +
          t +
          '"' +
          (HN_NEW_OFF[t] ? '' : ' checked') +
          '><b>' +
          esc(d.name) +
          '</b><span>' +
          esc(d.desc) +
          '</span></label>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="hint">模板里是示例的内容，建好以后换成自己班的；想直接用工作台里的数（成绩、课程表、作业、值日、谈话家访记录），点「一键生成」。别的类的页面，建好以后在编辑器里「加一页」也能加。</div>';
}
UI.act['hn-new-cat'] = function (el) {
  HN.newCat = el.getAttribute('data-cat');
  hnNewDraw();
};
UI.act['hn-new-th'] = function (el) {
  HN.newTh = el.getAttribute('data-th');
  $('#hnNTh').innerHTML = hnThemeChips(HN.newTh, 'hn-new-th');
};
UI.act['hn-new-go'] = function () {
  var ts = $$('.hn-pick input:checked').map(function (x) {
    return x.value;
  });
  if (!ts.length) {
    UI.toast('至少勾一页');
    return;
  }
  var mt = {
    cls: $('#hnNC').value.trim(),
    exam: $('#hnNE').value.trim(),
    theme: HN.newTh === 'ai' ? 'water' : HN.newTh,
  };
  var d = hnCreate(
    $('#hnNT').value.trim() || '班级大屏',
    mt,
    ts.map(function (t) {
      return hnTpl(t, mt);
    }),
  );
  var ai = HN.newTh === 'ai';
  UI.closeModal();
  UI.go('honor', { edit: d.id });
  if (ai)
    setTimeout(function () {
      hnAiBg();
    }, 120);
};

/* ---------- 一键生成：按考试（荣誉 + 成绩汇报）/ 按日期（班级事务）/ 按月份（工作汇报） ---------- */
var HN_MODES = [
  ['exam', '考试：表彰和成绩汇报'],
  ['daily', '班级事务：某一天'],
  ['work', '工作汇报：某个月'],
];
function hnDefCls() {
  var hc = hrCls();
  return hc ? hc.id : S.classes[0] ? S.classes[0].id : '';
}
UI.act['hn-gen'] = function (el) {
  var mode = el && el.getAttribute && el.getAttribute('data-mode'),
    cl = hnClassesWithData();
  if (!mode) mode = cl.length ? 'exam' : 'daily';
  var hc = hrCls(),
    cid = hc && hnSources(hc.id).length ? hc.id : cl.length ? cl[0].id : '',
    dc = hnDefCls();
  HN.gen = {
    mode: mode,
    cid: cid,
    src: cid ? hnSources(cid)[0] : null,
    dcid: dc,
    ds: dc ? hnSchoolDay(dc, todayStr()) : todayStr(),
    ym: hnMonths(1)[0],
    th: HN.th === 'ai' ? 'water' : HN.th,
    hide: false,
  };
  UI.modal({
    title: '一键生成',
    wide: true,
    cls: 'hn-gen-m',
    body: '<div class="seg hn-cats hn-modes" id="hnGenM"></div><div id="hnGenB"></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="hn-gen-go" id="hnGenGo">' +
      ICON.spark +
      '生成</button>',
  });
  hnGenDraw();
};
UI.act['hn-gen-mode'] = function (el) {
  HN.gen.mode = el.getAttribute('data-mode');
  HN.gen.fresh = true;
  hnGenDraw();
};
function hnPickHTML(types, on, tip) {
  return (
    '<div class="field"><label>要哪几页</label><div class="hn-pick d-grid">' +
    types
      .map(function (t) {
        var d = CW.types[t],
          tp = tip(t);
        return (
          '<label><input type="checkbox" value="' +
          t +
          '"' +
          (on(t) ? ' checked' : '') +
          '><b>' +
          esc(d.name) +
          '</b><span>' +
          (tp ? '<em>' + tp + '</em>' : esc(d.desc)) +
          '</span></label>'
        );
      })
      .join('') +
    '</div></div>'
  );
}
function hnClsSel(act, cur, list) {
  return (
    '<select class="form-select" data-chg="' +
    act +
    '">' +
    list
      .map(function (c) {
        return (
          '<option value="' +
          c.id +
          '"' +
          (c.id === cur ? ' selected' : '') +
          '>' +
          esc(c.name) +
          (isHr(c.id) ? '（班主任班）' : '') +
          '</option>'
        );
      })
      .join('') +
    '</select>'
  );
}
function hnGenDraw() {
  var G = HN.gen,
    el = $('#hnGenB');
  if (!el) return;
  $('#hnGenM').innerHTML = HN_MODES.map(function (x) {
    return (
      '<button class="' +
      (x[0] === G.mode ? 'on' : '') +
      '" data-act="hn-gen-mode" data-mode="' +
      x[0] +
      '">' +
      esc(x[1]) +
      '</button>'
    );
  }).join('');
  var keep =
    !G.fresh && $$('.hn-pick input').length
      ? $$('.hn-pick input:checked').map(function (x) {
          return x.value;
        })
      : null;
  G.fresh = false;
  var go = $('#hnGenGo');
  if (go) go.style.display = '';
  if (G.mode === 'exam') {
    if (!hnClassesWithData().length) {
      el.innerHTML =
        '<div class="empty" style="padding:18px 8px">' +
        ICON.chart +
        '<div>成绩里还没有录好的考试。<br>先去「成绩录入」录一次；或者先用模板做一套，名字和分数自己填。</div><div class="d-flex gap-2 justify-content-center" style="margin-top:12px"><button class="btn btn-light" data-act="go" data-page="scores">去录成绩</button><button class="btn btn-primary" data-act="hn-new">从模板开始</button></div></div>';
      if (go) go.style.display = 'none';
      return;
    }
    var srcs = hnSources(G.cid),
      D = hnData(G.src);
    /* 换了班或考试：有没有年级数据跟着变，「年级对比」勾不勾也跟着变；别的页保留老师自己的勾选 */
    if (keep && G.redo) {
      keep = keep.filter(function (t) {
        return t !== 'hn-grade';
      });
      if (D && D.grade) keep.push('hn-grade');
    }
    G.redo = false;
    el.innerHTML =
      '<div class="row2"><div class="field"><label>班级</label>' +
      hnClsSel('hn-gen-c', G.cid, hnClassesWithData()) +
      '</div>' +
      '<div class="field"><label>考试</label><select class="form-select" data-chg="hn-gen-e">' +
      srcs
        .map(function (s, i) {
          return (
            '<option value="' +
            i +
            '"' +
            (G.src && s.ex === G.src.ex && s.mode === G.src.mode ? ' selected' : '') +
            '>' +
            esc(s.label) +
            ' · ' +
            esc(fmtMD(s.date)) +
            '</option>'
          );
        })
        .join('') +
      '</select></div></div>' +
      hnDataSummary(D) +
      '<div class="field"><label>画风</label>' +
      hnThemeChips(G.th, 'hn-gen-th') +
      '</div>' +
      hnPickHTML(
        HN_EXAM,
        function (t) {
          return keep
            ? keep.indexOf(t) >= 0
            : !HN_MANUAL[t] && !(t === 'hn-grade' && !D.grade) && t !== 'hn-reach' && t !== 'hn-letter';
        },
        function (t) {
          return t === 'hn-letter'
            ? '每位同学一张（' + D.n + ' 张），导出图片私发家长，不投大屏'
            : HN_MANUAL[t]
              ? '名单要自己填'
              : t === 'hn-prog' && !D.prog.length
                ? '没有上次考试，空着'
                : t === 'hn-break' && !D.brk.length
                  ? '这次没有，空着'
                  : t === 'hn-grade' && !D.grade
                    ? '年级数据自己填'
                    : '';
        },
      ) +
      '<label class="chk"><input type="checkbox" id="hnGenH"' +
      (G.hide ? ' checked' : '') +
      ' data-chg="hn-gen-h">只表扬名字，不显示学生分数<span class="muted" style="margin-left:6px">（学校不让公开分数时用；班级均分这类整体数据照常显示）</span></label>';
    return;
  }
  if (!S.classes.length) {
    el.innerHTML =
      '<div class="empty" style="padding:18px 8px">' +
      ICON.users +
      '<div>还没有班级。先在「班级」里建一个班，或者用模板做一套。</div></div>';
    if (go) go.style.display = 'none';
    return;
  }
  if (G.mode === 'daily') {
    var X = hnDaily(G.dcid, G.ds),
      auto = {
        'hn-tt': X.n,
        'hn-hw': X.hw.length,
        'hn-hwk': X.hww.length,
        'hn-duty': X.duty.length,
        'hn-count': X.cd.ok ? 1 : 0,
      };
    el.innerHTML =
      '<div class="row2"><div class="field"><label>班级</label>' +
      hnClsSel('hn-gen-dc', G.dcid, S.classes) +
      '</div><div class="field"><label>哪一天</label><input class="form-control" type="date" value="' +
      G.ds +
      '" data-chg="hn-gen-ds"></div></div>' +
      hnDailySummary(X) +
      '<div class="field"><label>画风</label>' +
      hnThemeChips(G.th, 'hn-gen-th') +
      '</div>' +
      hnPickHTML(
        hnCatById('daily').types,
        function (t) {
          return keep ? keep.indexOf(t) >= 0 : !!auto[t];
        },
        function (t) {
          return auto[t] === undefined
            ? '要自己填'
            : t === 'hn-count'
              ? auto[t]
                ? '日期取自「设置 → 个人信息」的倒计时，每天自动算'
                : '设置里没填考试日期，自己填'
              : !auto[t]
                ? '这一天没有，空着'
                : t === 'hn-hw' || t === 'hn-hwk'
                  ? '只有' + X.own + '，别的科目自己加'
                  : '';
        },
      );
    return;
  }
  var W = hnWork(G.dcid, G.ym),
    autoW = {
      'hn-wsum': W.visits + W.talks + W.pts + W.hw,
      'hn-wroutine': W.pts + W.hw + W.att + W.duty,
      'hn-whome': W.visits,
      'hn-wcare': W.talks,
    };
  el.innerHTML =
    '<div class="row2"><div class="field"><label>班级</label>' +
    hnClsSel('hn-gen-dc', G.dcid, S.classes) +
    '</div><div class="field"><label>哪个月</label><select class="form-select" data-chg="hn-gen-ym">' +
    hnMonths(6)
      .map(function (m) {
        return (
          '<option value="' + m + '"' + (m === G.ym ? ' selected' : '') + '>' + hnYmLabel(m) + '</option>'
        );
      })
      .join('') +
    '</select></div></div>' +
    hnWorkSummary(W) +
    '<div class="field"><label>画风</label>' +
    hnThemeChips(G.th, 'hn-gen-th') +
    '</div>' +
    hnPickHTML(
      hnCatById('work').types,
      function (t) {
        return keep ? keep.indexOf(t) >= 0 : !!autoW[t];
      },
      function (t) {
        return autoW[t] === undefined
          ? '工作台里没有记录，要自己填'
          : !autoW[t]
            ? '这个月没有记录，空着'
            : '';
      },
    );
}
UI.chg['hn-gen-c'] = function (el) {
  HN.gen.cid = el.value;
  HN.gen.src = hnSources(el.value)[0];
  HN.gen.redo = true;
  hnGenDraw();
};
UI.chg['hn-gen-e'] = function (el) {
  HN.gen.src = hnSources(HN.gen.cid)[+el.value];
  HN.gen.redo = true;
  hnGenDraw();
};
UI.chg['hn-gen-dc'] = function (el) {
  HN.gen.dcid = el.value;
  HN.gen.fresh = true;
  hnGenDraw();
};
UI.chg['hn-gen-ds'] = function (el) {
  if (el.value) HN.gen.ds = el.value;
  HN.gen.fresh = true;
  hnGenDraw();
};
UI.chg['hn-gen-ym'] = function (el) {
  HN.gen.ym = el.value;
  HN.gen.fresh = true;
  hnGenDraw();
};
UI.chg['hn-gen-h'] = function (el) {
  HN.gen.hide = el.checked;
};
UI.act['hn-gen-th'] = function (el) {
  HN.gen.th = el.getAttribute('data-th');
  hnGenDraw();
};
UI.act['hn-gen-go'] = function () {
  var G = HN.gen,
    ts = $$('.hn-pick input:checked').map(function (x) {
      return x.value;
    });
  if (!ts.length) {
    UI.toast('至少勾一页');
    return;
  }
  var ai = G.th === 'ai',
    th = ai ? 'water' : G.th,
    d,
    msg;
  if (G.mode === 'daily') {
    var X = hnDaily(G.dcid, G.ds);
    d = hnCreate(
      '班级日常 · ' + fmtMD(G.ds),
      { cls: X.cls, exam: '日常展示', theme: th },
      ts.map(function (t) {
        var sc = hnTpl(t);
        if (HN_FILL_D[t]) HN_FILL_D[t](X, sc.p);
        return sc;
      }),
    );
    d.srcD = { cid: G.dcid, ds: G.ds };
    msg =
      '生成了 ' +
      ts.length +
      ' 页，请逐页看一眼' +
      (ts.some(function (t) {
        return !HN_FILL_D[t];
      })
        ? '；通知、计划这几页是示例，要换成自己的'
        : '');
  } else if (G.mode === 'work') {
    var W = hnWork(G.dcid, G.ym);
    d = hnCreate(
      W.label + '工作汇报',
      { cls: W.cls, exam: W.label + '工作汇报', theme: th },
      ts.map(function (t) {
        var sc = hnTpl(t);
        if (HN_FILL_W[t]) HN_FILL_W[t](W, sc.p);
        return sc;
      }),
    );
    d.srcW = { cid: G.dcid, ym: G.ym };
    msg =
      '生成了 ' +
      ts.length +
      ' 页，次数都是从工作台的记录里数的，请逐页看一眼' +
      (ts.some(function (t) {
        return !HN_FILL_W[t];
      })
        ? '；安全巡查、班级活动这两页是示例，要换成自己的'
        : '');
  } else {
    var D = hnData(G.src);
    var scenes = [].concat
      .apply(
        [],
        ts.map(function (t) {
          if (t === 'hn-letter')
            return hnLetterRows(D).map(function (r) {
              var sc = hnTpl(t);
              hnLetterFill(D, sc.p, r);
              return sc;
            });
          var sc = hnTpl(t);
          if (HN_FILL[t]) HN_FILL[t](D, sc.p);
          return [sc];
        }),
      )
      .filter(function (sc) {
        return (
          !(sc.type === 'hn-prog' && !(sc.p.items || []).length) &&
          !(sc.type === 'hn-break' && !(sc.p.items || []).length)
        );
      });
    d = hnCreate(
      D.exam +
        (ts.every(function (t) {
          return t === 'hn-letter';
        })
          ? '成绩寄语卡'
          : '荣誉展示'),
      { cls: D.cls, exam: D.exam, theme: th, hide: G.hide },
      scenes,
    );
    d.src = G.src;
    var nl = scenes.filter(function (x) {
        return x.type === 'hn-letter';
      }).length,
      skip = ts.length - (scenes.length - nl + (nl ? 1 : 0));
    msg =
      '生成了 ' +
      scenes.length +
      ' 页' +
      (skip ? '（进步之星 / 突破之星这次没有人，没放）' : '') +
      '，请逐页看一眼' +
      (ts.some(function (t) {
        return HN_MANUAL[t];
      })
        ? '；学习榜样、优秀小组的名单要自己填'
        : '') +
      (nl ? '；成绩寄语卡每人一张（' + nl + ' 张），导出图片私发家长，不要投在大屏上' : '');
  }
  save();
  UI.closeModal();
  UI.go('honor', { edit: d.id });
  UI.toast(msg, 4200);
  if (ai)
    setTimeout(function () {
      hnAiBg();
    }, 150);
};

/* ---------- 编辑器 ---------- */
function hnEd() {
  return HN.ed ? hnById(HN.ed.id) : null;
}
function hnSc() {
  var d = hnEd();
  return d ? d.scenes[HN.ed.i] : null;
}
function hnEdRender(main, opts) {
  var d = hnById(opts.edit);
  if (!HN.ed || HN.ed.id !== d.id) HN.ed = { id: d.id, i: 0, inst: null, tm: 0 };
  if (opts.i !== undefined) HN.ed.i = opts.i;
  HN.ed.i = clamp(HN.ed.i, 0, Math.max(0, d.scenes.length - 1));
  main.innerHTML =
    '<div class="page ck-ed hn-ed"><div class="ck-ed-bar"><button class="btn btn-light btn-sm" data-act="hn-back">' +
    ICON.back +
    '班级大屏</button><input class="form-control ck-ed-title" value="' +
    esc(d.title) +
    '" data-inp="hn-title" placeholder="名字">' +
    '<div class="hn-bar-th d-flex align-items-center gap-1 ms-1" id="hnBarTh"></div><span class="grow"></span>' +
    '<button class="btn btn-light" data-act="hn-set">' +
    ICON.gear +
    '整套设置</button><button class="btn btn-light" data-act="hn-data" id="hnDataBtn">' +
    ICON.chart +
    hnDataLabel(d) +
    '</button><button class="btn btn-light" data-act="hn-more" data-id="' +
    d.id +
    '">' +
    ICON.down +
    '导出</button><button class="btn btn-light" data-act="hn-ed-play" data-from="cur">从这一页放映</button><button class="btn btn-primary" data-act="hn-ed-play">' +
    ICON.fwd +
    '从头放映</button></div>' +
    '<div class="ck-ed-body"><div class="ck-ed-list d-flex flex-column" id="hnList"></div><div class="ck-ed-mid d-flex flex-column gap-2"><div class="ck-ed-box" id="hnBox"><div class="cw-stage"></div></div><div class="ck-ed-tools d-flex align-items-center gap-1" id="hnTools"></div></div><div class="ck-ed-form" id="hnForm"></div></div></div>';
}
function hnEdMount() {
  CW.injectCSS();
  hnBarTh();
  hnList();
  hnForm();
  hnPreview();
}
function hnEdLeave() {
  if (HN.ed && HN.ed.inst) {
    try {
      HN.ed.inst.destroy();
    } catch (e) {}
    HN.ed.inst = null;
  }
  if (HN.ed) clearTimeout(HN.ed.tm);
}
function hnEdFit() {
  var box = $('#hnBox');
  if (!box || !HN.ed) return;
  CW.fit(box, box.firstChild);
}
function hnBarTh() {
  var d = hnEd(),
    el = $('#hnBarTh');
  if (!el) return;
  el.innerHTML =
    '<span class="muted">画风</span>' +
    CW.hn.THEMES.map(function (t) {
      return (
        '<button class="' +
        (t.id === d.meta.theme ? 'on' : '') +
        '" data-act="hn-ed-th" data-th="' +
        t.id +
        '" title="' +
        esc(t.name + '：' + t.desc) +
        '" aria-label="' +
        esc(t.name) +
        '"><i style="background:' +
        (t.id === 'ai' && d.meta.bg && ASSET.has(d.meta.bg)
          ? 'url(' + ASSET.url(d.meta.bg) + ') center/cover'
          : t.sw[0]) +
        '">' +
        (t.id === 'ai' ? '' : '<em style="background:' + t.sw[1] + '"></em>') +
        '</i><span>' +
        esc(t.name) +
        '</span></button>'
      );
    }).join('') +
    '<button class="hn-aib" data-act="hn-aibg">' +
    ICON.spark +
    'AI 画背景</button>';
}
function hnList() {
  var d = hnEd(),
    el = $('#hnList');
  if (!el) return;
  el.innerHTML =
    d.scenes
      .map(function (s, i) {
        var t = CW.types[s.type] || { name: '?', ico: '?' };
        return (
          '<button class="ck-li0 d-flex align-items-center gap-2 text-start' +
          (i === HN.ed.i ? ' on' : '') +
          '" data-act="hn-go" data-i="' +
          i +
          '"><i>' +
          (i + 1) +
          '</i><b class="ck-ico d-grid fw-semibold">' +
          esc(t.ico || '') +
          '</b><span><em>' +
          esc(t.name) +
          '</em><small>' +
          esc(hnSceneSum(s)) +
          '</small></span></button>'
        );
      })
      .join('') +
    '<button class="ck-add d-flex align-items-center justify-content-center" data-act="hn-add">' +
    ICON.plus +
    '加一页</button>' +
    '<div class="ck-aiadd"><b>' +
    ICON.spark +
    '换个画风</b><span>说一句想要什么样的，AI 画一张背景</span><div><button data-act="hn-aibg">AI 画背景</button></div></div>';
  var sc = hnSc(),
    tl = $('#hnTools'),
    n = d.scenes.length,
    i = HN.ed.i;
  tl.innerHTML = sc
    ? '<span class="muted">第 ' +
      (i + 1) +
      ' / ' +
      n +
      ' 页 · 这里不放动画，放映时数字会滚动、彩带会飘</span><span class="grow"></span><button class="btn btn-sm btn-ghost" data-act="hn-png" title="导出这一页的图片">' +
      ICON.img +
      '存图</button><button class="btn btn-sm btn-ghost" data-act="hn-mv" data-d="-1"' +
      (i ? '' : ' disabled') +
      '>' +
      ICON.arrowUp +
      '上移</button><button class="btn btn-sm btn-ghost" data-act="hn-mv" data-d="1"' +
      (i < n - 1 ? '' : ' disabled') +
      '>' +
      ICON.arrowDown +
      '下移</button><button class="btn btn-sm btn-ghost" data-act="hn-sc-dup">' +
      ICON.copy +
      '复制</button><button class="btn btn-sm btn-ghost" data-act="hn-sc-del" style="color:var(--red)">' +
      ICON.trash +
      '删除</button>'
    : '';
}
/* 列表里每一页下面那行小字：这一页写的是谁 */
function hnCountSum(p) {
  var n = CW.hn.daysTo(p.date);
  return n === null
    ? p.days
      ? '还有 ' + p.days + ' ' + (p.unit || '天')
      : ''
    : n > 0
      ? '还有 ' + n + ' 天'
      : n === 0
        ? '就是今天'
        : '已经结束';
}
function hnSceneSum(s) {
  var p = s.p || {},
    nm = function (l) {
      return (l || [])
        .map(function (x) {
          return (x && (x.name || x.sub)) || '';
        })
        .filter(Boolean)
        .slice(0, 3)
        .join('、');
    },
    nm2 = function (l, k) {
      return (l || [])
        .map(function (x) {
          return (x && x[k]) || '';
        })
        .filter(Boolean)
        .slice(0, 3)
        .join('、');
    };
  return (
    {
      'hn-cover': p.title,
      'hn-moment': p.name ? '第一名 ' + p.name : p.title,
      'hn-class': p.avg ? '均分 ' + p.avg : '',
      'hn-grade': p.rank ? '第 ' + p.rank + ' / ' + (p.of || '?') : '',
      'hn-top': p.name,
      'hn-subs': nm(p.items),
      'hn-prog': nm(p.items),
      'hn-break': nm(p.items),
      'hn-model': nm(p.items) || '名字还没填',
      'hn-group': nm(p.items),
      'hn-roll': (p.items || []).length + ' 人',
      'hn-dist': p.avg ? '均分 ' + p.avg : '',
      'hn-goal': p.target ? '目标 ' + p.target : '',
      'hn-reach': (p.items || []).length + ' 条线',
      'hn-letter': p.name || '名字还没填',
      'hn-count': hnCountSum(p),
      'hn-tt': (p.am || []).length + (p.pm || []).length + ' 节课',
      'hn-hw': nm2(p.items, 's'),
      'hn-hwk': nm2(p.items, 's'),
      'hn-duty': nm2(p.items, 'job'),
      'hn-week': (p.items || []).length + ' 天',
      'hn-notice': p.title,
      'hn-holiday': p.from ? p.from + (p.to ? ' — ' + p.to : '') : '',
      'hn-back': p.when,
      'hn-wsum': nm2(p.items, 'l'),
      'hn-wroutine': nm2(p.items, 'l'),
      'hn-wact': nm2(p.items, 'l'),
      'hn-whome': p.total ? '一共 ' + p.total + ' ' + (p.unit || '次') : '',
      'hn-wcare': nm2(p.items, 'l'),
      'hn-wsafe': nm2(p.items, 'l'),
    }[s.type] || ''
  );
}
function hnPreview() {
  var box = $('#hnBox');
  if (!box || !HN.ed) return;
  var st = box.firstChild,
    d = hnEd(),
    sc = hnScene(d, HN.ed.i);
  if (HN.ed.inst) {
    try {
      HN.ed.inst.destroy();
    } catch (e) {}
    HN.ed.inst = null;
  }
  var k = CW.fit(box, st);
  if (!sc) {
    st.className = 'cw-stage';
    st.innerHTML = '<div class="cw-empty" style="padding-top:360px">还没有页面，点左边的「加一页」</div>';
    return;
  }
  HN.ed.inst = CW.mountScene(
    st,
    sc,
    hnEnv({
      edit: true,
      scale: function () {
        return k;
      },
    }),
    { right: '' },
  );
}
function hnLater() {
  clearTimeout(HN.ed.tm);
  HN.ed.tm = setTimeout(function () {
    if (HN.ed && UI.page === 'honor') {
      hnPreview();
      var b = $('#hnList .on small');
      if (b) b.textContent = hnSceneSum(hnSc());
    }
  }, 300);
}
function hnChanged(now) {
  hnTouch(hnEd());
  if (now) hnPreview();
  else hnLater();
}

/* 表单：按模板的 fields 自动出；列表一行一条，直接改 */
function hnFieldHTML(f, o, path, hide) {
  var v = o[f.k],
    a = ' data-path="' + path + '" data-kind="' + f.t + '"';
  if (f.score && hide) return '';
  if (f.t === 'bool')
    return (
      '<div class="field"><label class="chk"><input type="checkbox" data-chg="hn-f"' +
      a +
      (v !== false && v ? ' checked' : f.k === 'podium' && v !== false ? ' checked' : '') +
      '>' +
      esc(f.l) +
      '</label></div>'
    );
  var h = '';
  if (f.t === 'text')
    h =
      '<div class="hn-in d-flex"><input class="form-control" data-inp="hn-f"' +
      a +
      ' value="' +
      esc(v == null ? '' : v) +
      '" placeholder="' +
      esc(f.ph || '') +
      '">' +
      (f.slogan
        ? '<button class="btn btn-xs btn-light" data-act="hn-slo" data-path="' +
          path +
          '" data-s="' +
          f.slogan +
          '" title="换一句现成的">' +
          ICON.refresh +
          '换一句</button>'
        : '') +
      '</div>';
  else if (f.t === 'num')
    h =
      '<input class="form-control num" type="number" data-inp="hn-f"' +
      a +
      ' value="' +
      esc(v == null ? '' : v) +
      '">';
  else if (f.t === 'date')
    h =
      '<div class="hn-in d-flex"><input class="form-control" type="date" data-chg="hn-f"' +
      a +
      ' value="' +
      esc(v || '') +
      '">' +
      (v
        ? '<button class="btn btn-xs btn-light" data-act="hn-date-clr" data-path="' +
          path +
          '">不用日期</button>'
        : '') +
      '</div>';
  else if (f.t === 'lines')
    h =
      '<textarea class="form-control" rows="' +
      Math.max(3, Math.min(6, (Array.isArray(v) ? v.length : 2) + 1)) +
      '" data-inp="hn-f"' +
      a +
      '>' +
      esc(Array.isArray(v) ? v.join('\n') : v == null ? '' : v) +
      '</textarea>';
  else if (f.t === 'sel')
    h =
      '<select class="form-select" data-chg="hn-f"' +
      a +
      '>' +
      f.opts
        .map(function (x) {
          return (
            '<option value="' +
            esc(x[0]) +
            '"' +
            (String(x[0]) === String(v) ? ' selected' : '') +
            '>' +
            esc(x[1]) +
            '</option>'
          );
        })
        .join('') +
      '</select>';
  else if (f.t === 'img') h = hnImgHTML(v, path);
  else if (f.t === 'list') {
    if (!Array.isArray(v)) v = o[f.k] = [];
    var cols = f.of.filter(function (g) {
      return !(g.score && hide);
    });
    h =
      '<div class="hn-rows d-flex flex-column" style="--n:' +
      cols.length +
      '"><div class="hn-rh">' +
      cols
        .map(function (g) {
          return '<span>' + esc(g.l) + '</span>';
        })
        .join('') +
      '<span></span></div>' +
      v
        .map(function (x, i) {
          var ip = path + '.' + i;
          return (
            '<div class="hn-r">' +
            cols
              .map(function (g) {
                var gp = ip + '.' + g.k,
                  gv = x[g.k];
                if (g.t === 'bool')
                  return (
                    '<label class="hn-rc d-flex justify-content-center"><input type="checkbox" data-chg="hn-f" data-path="' +
                    gp +
                    '" data-kind="bool"' +
                    (gv ? ' checked' : '') +
                    '></label>'
                  );
                if (g.t === 'sel')
                  return (
                    '<select class="form-select" data-chg="hn-f" data-path="' +
                    gp +
                    '" data-kind="sel">' +
                    g.opts
                      .map(function (q) {
                        return (
                          '<option value="' +
                          esc(q[0]) +
                          '"' +
                          (String(q[0]) === String(gv) ? ' selected' : '') +
                          '>' +
                          esc(q[1]) +
                          '</option>'
                        );
                      })
                      .join('') +
                    '</select>'
                  );
                if (g.t === 'img')
                  return (
                    '<span class="hn-rimg d-flex align-items-center">' +
                    (ASSET.has(gv)
                      ? '<img src="' +
                        ASSET.url(gv) +
                        '" alt=""><button class="btn-icon" data-act="hn-img-clr" data-path="' +
                        gp +
                        '" title="去掉照片">' +
                        ICON.x +
                        '</button>'
                      : '<label title="放一张照片">' +
                        ICON.up +
                        '<input type="file" accept="image/*" data-chg="hn-img" data-path="' +
                        gp +
                        '" hidden></label>') +
                    '</span>'
                  );
                return (
                  '<input class="form-control" data-inp="hn-f" data-path="' +
                  gp +
                  '" data-kind="' +
                  (g.t === 'num' ? 'num' : 'text') +
                  '"' +
                  (g.t === 'num' ? ' type="number"' : '') +
                  ' value="' +
                  esc(gv == null ? '' : gv) +
                  '" placeholder="' +
                  esc(g.ph || g.l) +
                  '">'
                );
              })
              .join('') +
            '<span class="hn-ra d-flex"><button class="btn-icon" data-act="hn-it-mv" data-path="' +
            ip +
            '" data-d="-1" title="上移"' +
            (i ? '' : ' disabled') +
            '>' +
            ICON.arrowUp +
            '</button><button class="btn-icon" data-act="hn-it-del" data-path="' +
            ip +
            '" title="删除">' +
            ICON.x +
            '</button></span></div>'
          );
        })
        .join('') +
      (v.length < (f.max || 20)
        ? '<button class="btn btn-xs btn-light" data-act="hn-it-add" data-path="' +
          path +
          '">' +
          ICON.plus +
          esc(f.add || '加一条') +
          '</button>'
        : '') +
      '</div>';
  }
  return (
    '<div class="field"><label>' +
    esc(f.l) +
    '</label>' +
    h +
    (f.hint ? '<div class="hint">' + esc(f.hint) + '</div>' : '') +
    '</div>'
  );
}
function hnImgHTML(v, path) {
  var u = ASSET.url(v);
  return (
    '<div class="ck-as d-flex flex-column k-img' +
    (u ? ' has' : '') +
    '"><div class="ck-as-pv d-flex align-items-center justify-content-center">' +
    (u ? '<img src="' + u + '" alt="">' : '<span>没放照片：用插画或图标</span>') +
    '</div><div class="ck-as-bt d-flex align-items-center flex-wrap"><label class="btn btn-xs btn-light">' +
    ICON.up +
    '上传<input type="file" accept="image/*" data-chg="hn-img" data-path="' +
    path +
    '" hidden></label>' +
    (u
      ? '<button class="btn btn-xs btn-ghost" data-act="hn-img-clr" data-path="' + path + '">去掉</button>'
      : '') +
    '</div></div>'
  );
}
var HN_FILLTIP = {
  'hn-letter': '选一位同学，名字和各科分数从成绩里取',
  'hn-count': '考试日期可以从「设置 → 个人信息」的倒计时里取',
  'hn-tt': '这一天的课可以从课程表里直接取',
  'hn-hw': '你布置的作业可以直接取，别的科目自己加',
  'hn-hwk': '这一周你布置的作业可以直接取，别的科目自己加',
  'hn-duty': '这一天值日的同学可以从值日表里直接取',
  'hn-wsum': '次数可以从工作台的记录里直接数',
  'hn-wroutine': '点评、作业、考勤、值日的次数可以直接数',
  'hn-whome': '家访记录可以按方式直接数',
  'hn-wcare': '谈心谈话记录可以直接数',
};
var HN_AI_TIPS = {
  'hn-model': [
    '称号换成：劳动之星、体育之星、礼仪之星、进步之星，一句话评价也换掉',
    '每个人的一句话写得更具体一点',
  ],
  'hn-group': ['给三个小组各写一句不一样的评价', '组名换成：（写上你们班的组名）'],
  'hn-goal': ['按下次期末考试，写 4 条具体、做得到的约定', '约定写得更适合低年级'],
  'hn-cover': ['标题和那一句话写得更有气势', '换成家长会用的标题'],
  'hn-reach': ['分数线换成 60 分、80 分、90 分三档的说法', '最下面那句话写得更鼓舞人'],
  'hn-letter': ['老师的话写得更具体：先夸一个优点，再提一条做得到的建议', '语气更温暖，适合低年级的孩子'],
  'hn-count': ['换成中考倒计时，三条提醒写得更有冲劲', '三条提醒换成：（写上你想提醒的）'],
  'hn-tt': ['标语换成提醒带好课本、准备上课的话', '标语写得更活泼一点'],
  'hn-hw': ['每科作业写得更具体：写清页码和题号', '加一条「家长签字」的提醒'],
  'hn-hwk': ['提交时间改成周一早读前', '每科作业写得更具体一点'],
  'hn-duty': ['小组名换成：（写上你们班的组名）', '分工换成：扫地、拖地、擦窗、倒垃圾'],
  'hn-week': ['按下周的安排写：周一升旗、周三运动会彩排……', '每天的说明写得更有期待感'],
  'hn-notice': ['换成春游通知：写清集合时间、地点、要带的东西', '换成家长会通知'],
  'hn-holiday': ['换成寒假通知，提醒写得更具体', '提醒换成安全方面的三条'],
  'hn-back': ['换成开学返校，准备清单写四条', '写得更适合低年级'],
  'hn-wsum': ['标题和那一句话写得更正式，适合向学校汇报', '几项工作的名称换成学校考核里的说法'],
  'hn-wroutine': ['几项工作的名称写得更规范', '最下面那句话换成更正式的说法'],
  'hn-wact': ['换成本月实际开展的活动：（写上活动名）', '小标题写得更有总结感'],
  'hn-whome': ['小标题和最下面那句话写得更正式', '沟通方式换成：电话、家访、家长会、线上'],
  'hn-wcare': ['关键词换成三个更贴切的', '小标题写得更温暖一点'],
  'hn-wsafe': ['关键词换成：防溺水、交通安全、消防演练', '小标题写得更正式'],
  _: ['标题和标语换一种说法，更有感染力', '写得更适合低年级的孩子'],
};
function hnForm() {
  var el = $('#hnForm'),
    sc = hnSc(),
    d = hnEd();
  if (!el) return;
  if (!sc) {
    el.innerHTML = '';
    return;
  }
  var def = CW.types[sc.type],
    top = el.scrollTop;
  if (!def) {
    el.innerHTML = '<div class="ck-fh d-flex align-items-center">这一页的模板这个版本不认识</div>';
    return;
  }
  // 旧的寄语卡：班级、考试原来取整套的设置，改不了；打开时抄进这一张自己的栏里，之后就能改
  if (sc.type === 'hn-letter' && d && sc.p.cls == null) {
    sc.p.cls = d.meta.cls || '';
    sc.p.exam = d.meta.exam || '';
    hnTouch(d);
  }
  var tips = HN_AI_TIPS[sc.type] || HN_AI_TIPS._,
    h =
      '<div class="ck-fh d-flex align-items-center"><b class="ck-ico d-grid fw-semibold">' +
      esc(def.ico || '') +
      '</b><div><b>' +
      esc(def.name) +
      '</b><span>' +
      esc(def.desc) +
      '</span></div></div>';
  var kd = hnKind(sc.type),
    ft = HN_FILLTIP[sc.type] || (kd === 'exam' ? '名字和分数可以从成绩里直接取' : '');
  if (kd && (kd === 'exam' ? hnClassesWithData().length : S.classes.length))
    h +=
      '<div class="hn-fillrow d-flex align-items-center gap-2">' +
      ICON.chart +
      '<span>' +
      esc(ft) +
      '</span><button class="btn btn-xs btn-primary" data-act="hn-data" data-one="1">' +
      (sc.type === 'hn-letter' ? '选一位同学' : '取这一页的数') +
      '</button></div>';
  if (sc.type === 'hn-letter')
    h +=
      '<div class="hn-fillrow d-flex align-items-center gap-2">' +
      ICON.users +
      '<span>按这一张的样子，给全班每人做一张（已经有卡的同学不重复做）</span><button class="btn btn-xs btn-light" data-act="hn-letter-all">全班每人一张</button></div><div class="hint hn-hidetip d-flex align-items-center">' +
      ICON.eye +
      '寄语卡上是一位同学的全部分数：导出图片私发给这位同学的家长，不要投在教室大屏上。</div>';
  h +=
    '<div class="ck-aibox"><label>' +
    ICON.spark +
    '让 AI 写这一页的文字<small>标题、标语、称号、事项……说一句就行</small></label><div class="ck-aibox-r d-flex gap-2 align-items-end"><textarea class="form-control" id="hnAsk" rows="2" placeholder="比如：' +
    esc(tips[0]) +
    '"></textarea><button class="btn btn-sm btn-primary" data-act="hn-ai-text">写</button></div><div class="ck-tips d-flex flex-wrap mt-2">' +
    tips
      .map(function (x) {
        return '<button data-act="hn-tip">' + esc(x) + '</button>';
      })
      .join('') +
    '</div></div>';
  if (d.meta.hide)
    h +=
      '<div class="hint hn-hidetip d-flex align-items-center">' +
      ICON.eye +
      '这一套设了「不显示学生分数」，分数栏都收起来了。要改在「整套设置」里。</div>';
  h += (def.fields || [])
    .map(function (f) {
      return hnFieldHTML(f, sc.p, f.k, d.meta.hide);
    })
    .join('');
  el.innerHTML = h;
  el.scrollTop = top;
}
UI.act['hn-back'] = function () {
  UI.go('honor');
};
UI.inp['hn-title'] = function (el) {
  var d = hnEd();
  d.title = el.value.trim() || '班级大屏';
  hnTouch(d);
};
UI.act['hn-go'] = function (el) {
  HN.ed.i = +el.getAttribute('data-i');
  hnList();
  hnForm();
  hnPreview();
};
UI.inp['hn-f'] = function (el) {
  var k = el.getAttribute('data-kind'),
    v = el.value;
  if (k === 'num') {
    v = parseFloat(v);
    if (isNaN(v)) v = '';
  } else if (k === 'lines')
    v = v
      .split('\n')
      .map(function (x) {
        return x.trim();
      })
      .filter(Boolean);
  ckSet(hnSc().p, el.getAttribute('data-path'), v);
  hnChanged();
};
UI.chg['hn-f'] = function (el) {
  ckSet(hnSc().p, el.getAttribute('data-path'), el.type === 'checkbox' ? el.checked : el.value);
  hnChanged(true);
};
UI.act['hn-it-add'] = function (el) {
  var p = el.getAttribute('data-path'),
    l = ckGet(hnSc().p, p);
  if (!Array.isArray(l)) {
    l = [];
    ckSet(hnSc().p, p, l);
  }
  var last = l[l.length - 1],
    n = {};
  if (last && typeof last === 'object')
    Object.keys(last).forEach(function (k) {
      n[k] =
        k === 'sub' ||
        k === 'name' ||
        k === 'score' ||
        k === 'from' ||
        k === 'to' ||
        k === 'd' ||
        k === 'photo' ||
        k === 'members'
          ? ''
          : last[k];
    });
  l.push(n);
  hnChanged(true);
  hnForm();
};
function hnItSplit(path) {
  var ks = path.split('.'),
    i = +ks.pop();
  return { list: ckGet(hnSc().p, ks.join('.')), i: i };
}
UI.act['hn-it-del'] = function (el) {
  var x = hnItSplit(el.getAttribute('data-path'));
  x.list.splice(x.i, 1);
  hnChanged(true);
  hnForm();
};
UI.act['hn-it-mv'] = function (el) {
  var x = hnItSplit(el.getAttribute('data-path')),
    j = x.i + +el.getAttribute('data-d');
  if (j < 0 || j >= x.list.length) return;
  var t = x.list[x.i];
  x.list[x.i] = x.list[j];
  x.list[j] = t;
  hnChanged(true);
  hnForm();
};
/* 换一句：标语库里轮着换 */
UI.act['hn-slo'] = function (el) {
  var path = el.getAttribute('data-path'),
    l = CW.hn.SLOGANS[el.getAttribute('data-s')] || [],
    cur = ckGet(hnSc().p, path),
    i = l.indexOf(cur);
  if (!l.length) return;
  ckSet(hnSc().p, path, l[(i + 1) % l.length]);
  hnChanged(true);
  hnForm();
};
/* 照片：压到最长边 1200 再存 */
UI.chg['hn-img'] = function (el) {
  var f = el.files[0],
    path = el.getAttribute('data-path');
  if (!f) return;
  el.value = '';
  if (!/^image\//.test(f.type)) {
    UI.toast('要图片文件');
    return;
  }
  mmJpeg(f, 1200, 0.88).then(function (b) {
    var id = ASSET.put(b, { kind: 'img', name: f.name });
    ckSet(hnSc().p, path, id);
    hnChanged(true);
    hnForm();
  });
};
UI.act['hn-date-clr'] = function (el) {
  ckSet(hnSc().p, el.getAttribute('data-path'), '');
  hnChanged(true);
  hnForm();
};
UI.act['hn-img-clr'] = function (el) {
  ckSet(hnSc().p, el.getAttribute('data-path'), '');
  hnChanged(true);
  hnForm();
};
/* 页面的增删、排序 */
UI.act['hn-mv'] = function (el) {
  var d = hnEd(),
    i = HN.ed.i,
    j = i + +el.getAttribute('data-d');
  if (j < 0 || j >= d.scenes.length) return;
  var t = d.scenes[i];
  d.scenes[i] = d.scenes[j];
  d.scenes[j] = t;
  HN.ed.i = j;
  hnTouch(d);
  hnList();
  hnPreview();
};
UI.act['hn-sc-dup'] = function () {
  var d = hnEd(),
    s = deepClone(hnSc());
  s.id = uid('sc');
  d.scenes.splice(HN.ed.i + 1, 0, s);
  HN.ed.i++;
  hnTouch(d);
  hnList();
  hnForm();
  hnPreview();
};
UI.act['hn-sc-del'] = function () {
  var d = hnEd();
  d.scenes.splice(HN.ed.i, 1);
  HN.ed.i = Math.max(0, HN.ed.i - 1);
  hnTouch(d);
  hnList();
  hnForm();
  hnPreview();
};
UI.act['hn-add'] = function () {
  var d = hnEd();
  HN.addCat = HN.addCat || (d.scenes[HN.ed.i] ? hnCat(d.scenes[HN.ed.i].type).id : 'honor');
  UI.modal({
    title: '加一页',
    wide: true,
    body: '<div class="seg hn-cats" id="hnAddCat"></div><div id="hnAddB"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">关闭</button>',
  });
  hnAddDraw();
};
function hnAddDraw() {
  var d = hnEd(),
    c = hnCatById(HN.addCat),
    el = $('#hnAddB');
  if (!el) return;
  $('#hnAddCat').innerHTML = HN_CATS.map(function (x) {
    return (
      '<button class="' +
      (x.id === c.id ? 'on' : '') +
      '" data-act="hn-add-cat" data-cat="' +
      x.id +
      '">' +
      x.ico +
      ' ' +
      esc(x.name) +
      '<small>' +
      x.types.length +
      '</small></button>'
    );
  }).join('');
  el.innerHTML =
    '<div class="ck-grid d-grid gap-3 hn-addg">' +
    c.types
      .map(function (t) {
        var x = CW.types[t];
        return (
          '<div class="ck-card d-flex flex-column tpl"><div class="ck-thw"><div class="ck-th" data-hthumb="t:' +
          t +
          ':' +
          d.meta.theme +
          '" data-act="hn-add-do" data-t="' +
          t +
          '"></div></div><div class="ck-cb d-flex flex-column gap-1"><div class="ck-ct fw-semibold text-nowrap">' +
          esc(x.name) +
          '</div><div class="ck-cd d-flex align-items-center">' +
          esc(x.desc) +
          '</div><div class="ck-ca d-flex mt-2 align-items-center"><button class="btn btn-sm btn-primary" data-act="hn-add-do" data-t="' +
          t +
          '">' +
          ICON.plus +
          '加进来</button></div></div></div>'
        );
      })
      .join('') +
    '</div>';
  hnLazyThumbs(el);
}
UI.act['hn-add-cat'] = function (el) {
  HN.addCat = el.getAttribute('data-cat');
  hnAddDraw();
};
/* 这一套之前从哪里取过数：加页、取数时沿用 */
function hnSrcData(d, kd) {
  if (kd === 'exam') return d.src ? hnData(d.src) : null;
  if (kd === 'daily') return d.srcD && clsById(d.srcD.cid) ? hnDaily(d.srcD.cid, d.srcD.ds) : null;
  if (kd === 'work') return d.srcW && clsById(d.srcW.cid) ? hnWork(d.srcW.cid, d.srcW.ym) : null;
  return null;
}
function hnFillOne(kd, X, t, p) {
  (kd === 'daily' ? HN_FILL_D : kd === 'work' ? HN_FILL_W : HN_FILL)[t](X, p);
}
UI.act['hn-add-do'] = function (el) {
  var d = hnEd(),
    t = el.getAttribute('data-t'),
    sc = hnTpl(t, d.meta),
    kd = hnKind(t),
    X = hnSrcData(d, kd);
  if (X) hnFillOne(kd, X, t, sc.p);
  d.scenes.splice(HN.ed.i + 1, 0, sc);
  HN.ed.i = Math.min(d.scenes.length - 1, HN.ed.i + (d.scenes.length > 1 ? 1 : 0));
  hnTouch(d);
  UI.closeModal();
  hnList();
  hnForm();
  hnPreview();
  hnBarData();
  UI.toast(
    X
      ? kd === 'exam'
        ? '加好了：数是从「' + X.exam + '」里取的'
        : kd === 'daily'
          ? '加好了：内容是从 ' + X.day + ' 的课表、作业、值日里取的'
          : '加好了：次数是从 ' + X.label + '的记录里数的'
      : '加好了：示例的内容换成自己班的',
  );
};

/* ---------- 画风、整套设置 ---------- */
UI.act['hn-ed-th'] = function (el) {
  var d = hnEd(),
    th = el.getAttribute('data-th');
  if (th === 'ai' && !(d.meta.bg && ASSET.has(d.meta.bg))) {
    hnAiBg();
    return;
  }
  d.meta.theme = th;
  if (th !== 'water') delete d.meta.illus;
  hnTouch(d);
  hnBarTh();
  hnPreview();
};
UI.act['hn-set'] = function () {
  var d = hnEd(),
    m = d.meta,
    th = CW.hn.theme(m.theme);
  UI.modal({
    title: '整套设置',
    body:
      '<div class="row2"><div class="field"><label>班级</label><input class="form-control" id="hnSC" value="' +
      esc(m.cls) +
      '"></div><div class="field"><label>考试 / 主题</label><input class="form-control" id="hnSE" value="' +
      esc(m.exam) +
      '"></div></div><div class="hint" style="margin:-6px 0 12px">页面上不单独显示了。封面的小字、寄语卡上的班级和考试在那一页自己改；这里写的，新加封面、寄语卡时会先填上，让 AI 写文字时也作参考。</div>' +
      '<div class="field"><label>页脚（每页左下角，可以不写）</label><input class="form-control" id="hnSF" value="' +
      esc(m.foot) +
      '" placeholder="比如：星河实验小学 · '+todayStr().slice(0,7)+'"></div>' +
      '<label class="chk" style="margin-bottom:6px"><input type="checkbox" id="hnSH"' +
      (m.hide ? ' checked' : '') +
      '>只表扬名字，不显示学生分数</label><div class="hint" style="margin:0 0 14px 24px">学校不让公开学生分数时打开：名字、称号照常显示，个人分数都隐去；班级均分、分数段这些整体数据照常显示。</div>' +
      (m.theme === 'water' || m.theme === 'clean'
        ? '<label class="chk"><input type="checkbox" id="hnSI"' +
          ((m.illus === undefined ? th.illus : m.illus) ? ' checked' : '') +
          '>放小朋友插画' +
          (m.theme === 'clean' ? '（清新简约默认不放）' : '（水彩童趣默认放，中学可以关掉）') +
          '</label>'
        : '') +
      (m.theme === 'ai'
        ? '<div class="field mt-3"><label>背景淡一点，字更清楚：<b id="hnSVv">' +
          Math.round(m.veil * 100) +
          '%</b></label><input type="range" min="0" max="80" step="5" value="' +
          Math.round(m.veil * 100) +
          '" id="hnSV" data-inp="hn-veil"></div><div class="field"><label>字的颜色</label><select class="form-select" id="hnST"><option value="light"' +
          (m.tone !== 'dark' ? ' selected' : '') +
          '>深色字（背景偏浅）</option><option value="dark"' +
          (m.tone === 'dark' ? ' selected' : '') +
          '>白色字（背景偏深）</option></select></div>'
        : '') +
      '<div class="field mt-3"><label>放映时自动翻页（轮播）</label><select class="form-select" id="hnSA">' +
      [
        [0, '不自动翻'],
        [8, '每页 8 秒'],
        [12, '每页 12 秒'],
        [20, '每页 20 秒'],
        [30, '每页 30 秒'],
      ]
        .map(function (x) {
          return (
            '<option value="' + x[0] + '"' + (+d.auto === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'
          );
        })
        .join('') +
      '</select><div class="hint">课间、家长会前挂在大屏上一直轮着放；放映时也能在下面的条上随时开关。</div></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="hn-set-ok">好了</button>',
  });
};
UI.inp['hn-veil'] = function (el) {
  var v = $('#hnSVv');
  if (v) v.textContent = el.value + '%';
};
UI.act['hn-set-ok'] = function () {
  var d = hnEd(),
    m = d.meta;
  m.cls = $('#hnSC').value.trim();
  m.exam = $('#hnSE').value.trim();
  m.foot = $('#hnSF').value.trim();
  m.hide = $('#hnSH').checked;
  if ($('#hnSI')) m.illus = $('#hnSI').checked;
  if ($('#hnSV')) m.veil = +$('#hnSV').value / 100;
  if ($('#hnST')) m.tone = $('#hnST').value;
  d.auto = +$('#hnSA').value || 0;
  hnTouch(d);
  UI.closeModal();
  hnForm();
  hnPreview();
};

/* ---------- 取数（整套 / 这一页）：成绩、课表作业值日、工作记录 ---------- */
function hnDeckKinds(d) {
  var o = [];
  d.scenes.forEach(function (x) {
    var k = hnKind(x.type);
    if (k && o.indexOf(k) < 0) o.push(k);
  });
  return o;
}
function hnDataLabel(d) {
  var k = hnDeckKinds(d);
  return k.indexOf('exam') >= 0 || !k.length ? '从成绩取数' : '从工作台取数';
}
function hnBarData() {
  var d = hnEd(),
    b = $('#hnDataBtn');
  if (d && b) b.innerHTML = ICON.chart + hnDataLabel(d);
}
UI.act['hn-data'] = function (el) {
  var d = hnEd(),
    one = el && el.getAttribute && el.getAttribute('data-one') === '1',
    ks = hnDeckKinds(d),
    kd = one ? hnKind(hnSc().type) : ks[0] || 'exam';
  if (kd === 'exam') {
    var cl = hnClassesWithData();
    if (!cl.length) {
      UI.toast('成绩里还没有录好的考试');
      return;
    }
    var cid =
        d.src && clsById(d.src.cid)
          ? d.src.cid
          : hrCls() && hnSources(hrCls().id).length
            ? hrCls().id
            : cl[0].id,
      srcs = hnSources(cid),
      src =
        (d.src &&
          srcs.filter(function (s) {
            return s.ex === d.src.ex && s.mode === d.src.mode;
          })[0]) ||
        srcs[0];
    HN.gen = {
      kd: 'exam',
      cid: cid,
      src: src,
      one: one,
      sid: one && hnSc().type === 'hn-letter' ? hnSc().p.sid || '' : '',
    };
  } else {
    if (!S.classes.length) {
      UI.toast('还没有班级');
      return;
    }
    var sd = kd === 'daily' ? d.srcD : d.srcW,
      dc = sd && clsById(sd.cid) ? sd.cid : hnDefCls();
    HN.gen = {
      kd: kd,
      dcid: dc,
      ds: (d.srcD && d.srcD.ds) || hnSchoolDay(dc, todayStr()),
      ym: (d.srcW && d.srcW.ym) || hnMonths(1)[0],
      one: one,
    };
  }
  var what = { exam: '成绩', daily: '课表、作业和值日表', work: '工作记录' }[kd];
  UI.modal({
    title: (one ? '这一页从' : '整套从') + what + '里取数',
    wide: true,
    body: '<div id="hnDataB"></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="hn-data-go">' +
      (one ? '填到这一页' : '填到每一页') +
      '</button>',
  });
  hnDataDraw();
};
function hnDataDraw() {
  var G = HN.gen,
    el = $('#hnDataB');
  if (!el) return;
  if (G.kd === 'daily') {
    el.innerHTML =
      '<div class="row2"><div class="field"><label>班级</label>' +
      hnClsSel('hn-data-dc', G.dcid, S.classes) +
      '</div><div class="field"><label>哪一天</label><input class="form-control" type="date" value="' +
      G.ds +
      '" data-chg="hn-data-ds"></div></div>' +
      hnDailySummary(hnDaily(G.dcid, G.ds)) +
      '<div class="hint">只换课、作业和值日的同学，标题、标语、配图、画风不动。</div>';
    return;
  }
  if (G.kd === 'work') {
    el.innerHTML =
      '<div class="row2"><div class="field"><label>班级</label>' +
      hnClsSel('hn-data-dc', G.dcid, S.classes) +
      '</div><div class="field"><label>哪个月</label><select class="form-select" data-chg="hn-data-ym">' +
      hnMonths(6)
        .map(function (m) {
          return (
            '<option value="' + m + '"' + (m === G.ym ? ' selected' : '') + '>' + hnYmLabel(m) + '</option>'
          );
        })
        .join('') +
      '</select></div></div>' +
      hnWorkSummary(hnWork(G.dcid, G.ym)) +
      '<div class="hint">只换次数（数是 0 的那几项不放），标题、配图、画风不动。安全巡查、班级活动工作台里没有记录，不会动。</div>';
    return;
  }
  el.innerHTML =
    '<div class="row2"><div class="field"><label>班级</label><select class="form-select" data-chg="hn-data-c">' +
    hnClassesWithData()
      .map(function (c) {
        return (
          '<option value="' +
          c.id +
          '"' +
          (c.id === G.cid ? ' selected' : '') +
          '>' +
          esc(c.name) +
          '</option>'
        );
      })
      .join('') +
    '</select></div><div class="field"><label>考试</label><select class="form-select" data-chg="hn-data-e">' +
    hnSources(G.cid)
      .map(function (s, i) {
        return (
          '<option value="' +
          i +
          '"' +
          (G.src && s.ex === G.src.ex && s.mode === G.src.mode ? ' selected' : '') +
          '>' +
          esc(s.label) +
          ' · ' +
          esc(fmtMD(s.date)) +
          '</option>'
        );
      })
      .join('') +
    '</select></div></div>' +
    (G.one && hnSc().type === 'hn-letter'
      ? hnLetterPick(hnData(G.src), G)
      : hnDataSummary(hnData(G.src)) +
        '<div class="hint">只换名字和分数，标题、标语、照片、画风不动。学习榜样、优秀小组的名单不从成绩里取。</div>');
}
function hnLetterPick(D, G) {
  if (!D || !D.rows.length) return '<div class="hint">这次考试没有分数。</div>';
  var rows = hnLetterRows(D);
  if (
    !rows.some(function (r) {
      return r.sid === G.sid;
    })
  )
    G.sid = rows[0].sid;
  return (
    '<div class="field"><label>哪位同学</label><select class="form-select" data-chg="hn-data-sid">' +
    rows
      .map(function (r) {
        return (
          '<option value="' +
          r.sid +
          '"' +
          (r.sid === G.sid ? ' selected' : '') +
          '>' +
          esc(r.name) +
          '　' +
          hnF(r.total) +
          ' 分</option>'
        );
      })
      .join('') +
    '</select></div>' +
    '<div class="hint">名字、各科分数、总分换成这位同学的；老师的话按分数先写好几句（哪科最好、比上次进步多少、可以在哪科多下功夫），你再改。称呼、落款也会一起换。</div>'
  );
}
UI.chg['hn-data-sid'] = function (el) {
  HN.gen.sid = el.value;
};
UI.chg['hn-data-c'] = function (el) {
  HN.gen.cid = el.value;
  HN.gen.src = hnSources(el.value)[0];
  hnDataDraw();
};
UI.chg['hn-data-e'] = function (el) {
  HN.gen.src = hnSources(HN.gen.cid)[+el.value];
  hnDataDraw();
};
UI.chg['hn-data-dc'] = function (el) {
  HN.gen.dcid = el.value;
  hnDataDraw();
};
UI.chg['hn-data-ds'] = function (el) {
  if (el.value) HN.gen.ds = el.value;
  hnDataDraw();
};
UI.chg['hn-data-ym'] = function (el) {
  HN.gen.ym = el.value;
  hnDataDraw();
};
UI.act['hn-data-go'] = function () {
  var d = hnEd(),
    G = HN.gen,
    kd = G.kd,
    X = kd === 'daily' ? hnDaily(G.dcid, G.ds) : kd === 'work' ? hnWork(G.dcid, G.ym) : hnData(G.src);
  if (!X) return;
  var list = G.one ? [hnSc()] : d.scenes,
    n = 0;
  if (G.one && G.sid && hnSc().type === 'hn-letter') hnSc().p.sid = G.sid;
  list.forEach(function (sc) {
    if (hnKind(sc.type) === kd) {
      hnFillOne(kd, X, sc.type, sc.p);
      n++;
    }
  });
  if (kd === 'exam') {
    if (!G.one) {
      d.meta.cls = X.cls;
      d.meta.exam = X.exam;
    }
    d.src = G.src;
  } else if (kd === 'daily') d.srcD = { cid: G.dcid, ds: G.ds };
  else {
    d.srcW = { cid: G.dcid, ym: G.ym };
    if (!G.one) d.meta.exam = X.label + '工作汇报';
  }
  hnTouch(d);
  UI.closeModal();
  hnList();
  hnForm();
  hnPreview();
  UI.toast(
    '填好了 ' +
      n +
      ' 页：' +
      (kd === 'exam'
        ? '数都来自「' + X.exam + '」'
        : kd === 'daily'
          ? '内容来自 ' + X.day
          : '次数来自 ' + hnYmLabel(X.ym) + '的记录'),
  );
};

/* 成绩寄语卡：按当前这一张的样子（标题、画风、落款）给全班每人做一张，接在后面 */
UI.act['hn-letter-all'] = function () {
  var d = hnEd(),
    cur = hnSc(),
    D = d.src ? hnData(d.src) : null;
  if (!D) {
    UI.toast('先点「选一位同学」选一次考试');
    UI.act['hn-data']({
      getAttribute: function () {
        return '1';
      },
    });
    return;
  }
  var have = {};
  d.scenes.forEach(function (x) {
    if (x.type === 'hn-letter' && x.p.sid && x !== cur) have[x.p.sid] = 1;
  });
  var rows = hnLetterRows(D).filter(function (r) {
      return !have[r.sid];
    }),
    at = HN.ed.i,
    made = 0;
  if (!rows.length) {
    UI.toast('全班每人都有一张了');
    return;
  }
  if (
    !cur.p.sid ||
    !rows.some(function (r) {
      return r.sid === cur.p.sid;
    })
  ) {
    hnLetterFill(D, cur.p, rows[0]);
  }
  rows.forEach(function (r) {
    if (r.sid === cur.p.sid) return;
    var sc = deepClone(cur);
    sc.id = uid('sc');
    hnLetterFill(D, sc.p, r);
    d.scenes.splice(at + 1 + made, 0, sc);
    made++;
  });
  hnTouch(d);
  hnList();
  hnForm();
  hnPreview();
  UI.toast(
    '做好了：现在有 ' +
      (made + 1) +
      ' 张寄语卡（按名单顺序）。老师的话是按分数先写的，请一张一张改成自己的话',
    4200,
  );
};

/* ---------- AI 写这一页的文字（没配 API 就给提示词） ---------- */
UI.act['hn-tip'] = function (el) {
  var t = $('#hnAsk');
  if (t) {
    t.value = el.textContent;
    t.focus();
  }
};
function hnTextOnly(def, p) {
  var o = {};
  (def.fields || []).forEach(function (f) {
    if (
      f.score ||
      f.keep ||
      f.t === 'img' ||
      f.t === 'bool' ||
      f.t === 'num' ||
      f.t === 'sel' ||
      f.t === 'date'
    )
      return;
    if (f.t === 'list')
      o[f.k] = (p[f.k] || []).map(function (x) {
        var y = {};
        f.of.forEach(function (g) {
          if (!g.score && !g.keep && g.t !== 'img' && g.t !== 'bool' && g.t !== 'num' && g.t !== 'sel')
            y[g.k] = x[g.k] == null ? '' : x[g.k];
        });
        return y;
      });
    else o[f.k] = p[f.k] == null ? '' : p[f.k];
  });
  return o;
}
UI.act['hn-ai-text'] = function () {
  var ask = ($('#hnAsk') || {}).value;
  ask = String(ask || '').trim();
  if (!ask) {
    UI.toast('先写想怎么改');
    return;
  }
  var sc = hnSc(),
    def = CW.types[sc.type],
    cur = hnTextOnly(def, sc.p),
    d = hnEd();
  var cat = hnCat(sc.type).id,
    sys =
      '你是一名有经验的' +
      qLevel() +
      '班主任，正在做一页投在教室大屏上的「' +
      def.name +
      '」' +
      (cat === 'work'
        ? '工作汇报页，是给学校领导和同事看的。文字要规范、具体、实在，不说空话套话；'
        : cat === 'daily'
          ? '页面，是给学生每天看的。文字要清楚、具体、好懂；'
          : '页面。文字要真诚、具体、适合孩子，不夸张，不用网络流行语；') +
      '每条短句控制在 12 个字以内（标题 14 个字以内）。不要编造分数和次数。';
  if (sc.type === 'hn-letter')
    sys =
      '你是一名有经验的' +
      qLevel() +
      '老师，正在给一位学生写成绩寄语卡，会私发给这位学生和家长。老师的话要具体、真诚、有分寸：先肯定一个真实的优点，再给一条做得到的建议；不和别的同学比，不贬低，不说空话，不编造成绩里没有的事。每段一两句，不超过 60 个字。';
  var ctx =
    sc.type === 'hn-letter'
      ? '\n这位同学这次的成绩（只作参考，不要改）：' +
        (sc.p.items || [])
          .map(function (x) {
            return x.sub + ' ' + x.score + (x.full ? '/' + x.full : '');
          })
          .join('，') +
        (sc.p.total
          ? '；' + (sc.p.tl || '总成绩') + ' ' + sc.p.total + (sc.p.full ? '/' + sc.p.full : '')
          : '')
      : '';
  var prompt =
    '这一页现在的文字（JSON）：\n' +
    JSON.stringify(cur, null, 1) +
    ctx +
    '\n\n班级：' +
    (d.meta.cls || '（没写）') +
    '；考试：' +
    (d.meta.exam || '（没写）') +
    '\n老师的要求：' +
    ask +
    '\n\n只改老师要求改的地方，其余照抄。名字不要改（除非老师要求）。按原来的结构返回一个 JSON 对象，只返回 JSON，不要别的话。';
  kbGen({
    title: '让 AI 写这一页的文字 · ' + esc(def.name),
    desc: 'AI 只改文字（标题、标语、称号、事项、关键词），数字、配图和照片不会动。',
    sys: sys,
    prompt: prompt,
    max: 3000,
    pasteTip: '把 AI 回复的内容（以 { 开头的那一段）粘贴到这里',
    parse: function (txt) {
      var j = parseAIJSON(txt);
      if (Array.isArray(j)) j = j[0];
      return j && typeof j === 'object' ? [j] : null;
    },
    list: function (l) {
      var j = l[0];
      return (
        '<div class="hn-aitx d-flex flex-column">' +
        Object.keys(cur)
          .map(function (k) {
            var f = (def.fields || []).filter(function (x) {
                return x.k === k;
              })[0],
              v = j[k];
            if (v === undefined) return '';
            return (
              '<div><em>' +
              esc(f ? f.l : k) +
              '</em><span>' +
              esc(
                Array.isArray(v)
                  ? v
                      .map(function (x) {
                        return typeof x === 'object'
                          ? Object.keys(x)
                              .map(function (q) {
                                return x[q];
                              })
                              .filter(Boolean)
                              .join(' · ')
                          : x;
                      })
                      .join(' ／ ')
                  : v,
              ) +
              '</span></div>'
            );
          })
          .join('') +
        '</div>'
      );
    },
    doneText: '用这些文字',
    done: function (l) {
      var j = l[0],
        s2 = hnSc();
      if (!s2) return;
      Object.keys(cur).forEach(function (k) {
        var v = j[k];
        if (v === undefined || v === null) return;
        var f = (def.fields || []).filter(function (x) {
          return x.k === k;
        })[0];
        if (f.t === 'list' && Array.isArray(v)) {
          var old = s2.p[k] || [],
            cut = /删|去掉|只留|少一|减少/.test(ask);
          if (!cut && v.length < old.length)
            v = v.concat(
              old.slice(v.length).map(function () {
                return {};
              }),
            );
          s2.p[k] = v.map(function (x, i) {
            var y = Object.assign({}, old[i] || {});
            if (x && typeof x === 'object')
              Object.keys(x).forEach(function (q) {
                if (
                  f.of.some(function (g) {
                    return g.k === q && !g.score && !g.keep && g.t !== 'sel';
                  })
                )
                  y[q] = String(x[q]);
              });
            return y;
          });
        } else if (f.t === 'lines') s2.p[k] = Array.isArray(v) ? v.map(String) : String(v).split('\n');
        else if (typeof v !== 'object') s2.p[k] = String(v);
      });
      hnChanged(true);
      hnList();
      hnForm();
      UI.toast('文字换好了，看一眼合不合适');
    },
  });
};

/* ---------- AI 画背景：有图像模型直接画；没有就给提示词，去豆包、即梦里画了再传上来 ---------- */
var HN_BG_EG = [
  ['国潮红金', '中国红配金色的国潮风，祥云、灯笼、烟花，喜庆隆重'],
  ['星空宇宙', '深蓝色星空，银河、星球、流星，梦幻有科技感'],
  ['校园春天', '春天的校园操场，樱花、绿树、蓝天白云，清新明亮'],
  ['冬日雪景', '冬天的雪景，雪花、松树、暖色的灯光，温馨'],
  ['运动会', '运动会的跑道和彩旗，阳光、气球，活力满满'],
  ['海洋探险', '蓝色海洋，海浪、帆船、海鸥、阳光，开阔'],
  ['森林童话', '童话森林，小动物、蘑菇、阳光透过树叶，可爱'],
  ['水墨山水', '淡雅的中国水墨山水，远山、云雾、留白'],
  ['科技蓝光', '蓝色科技感的光线和粒子，简洁大气'],
];
function hnBgPrompt(desc) {
  return (
    (desc || '').replace(/[。.\s]+$/, '') +
    '。16:9 横版的大屏背景图，装饰放在四周和角落，画面中间大面积留空、颜色干净柔和，方便在上面放大字；不要出现任何文字、字母、数字、标志和水印，不要画人物的正脸特写，高清，细节丰富。'
  );
}
function hnAiBg() {
  var d = hnEd();
  if (!d) return;
  HN.bg = { desc: (HN.bg && HN.bg.desc) || HN_BG_EG[0][1], id: '', ctrl: null };
  var ready = MM.ready('img');
  UI.modal({
    title: '用 AI 画一张自己的背景',
    wide: true,
    body:
      '<div class="hn-bgm"><div class="hn-bgm-l">' +
      '<div class="field"><label>想要什么样的画风？说一句就行</label><textarea class="form-control" id="hnBgD" rows="3" data-inp="hn-bg-d">' +
      esc(HN.bg.desc) +
      '</textarea><div class="ck-tips d-flex flex-wrap mt-2">' +
      HN_BG_EG.map(function (x) {
        return '<button data-act="hn-bg-eg" data-v="' + esc(x[1]) + '">' + esc(x[0]) + '</button>';
      }).join('') +
      '</div></div>' +
      '<div class="hint">工作台会自动加上「横版 16:9、中间留空放字、不要出现文字」这些要求。画好以后，标题、名字、分数照样排在背景上面。</div>' +
      (ready
        ? '<div class="ai-gate d-flex align-items-center ok">' +
          ICON.spark +
          '<div class="grow"><b>直接画</b><span>用的是：' +
          esc(MM.label('img')) +
          '。一张一般要 10–40 秒，按张计费（一般几毛钱一张，以服务商账单为准）。</span></div></div>'
        : '<div class="qg-steps d-flex flex-column"><div><b>1</b>点「复制提示词」，贴到豆包、即梦、文心一格这类能画图的 AI 里，比例选 16:9</div><div><b>2</b>画好以后把图片保存下来，点「上传图片」放进来</div></div><div class="prompt-box" id="hnBgP" style="max-height:120px">' +
          esc(hnBgPrompt(HN.bg.desc)) +
          '</div>' +
          '<div class="hint">配好 API 就能在这里直接画：到「设置 → AI 设置」选一家一个 Key 能调多种模型的服务商（豆包·火山方舟、智谱、硅基流动等）。</div>') +
      '</div><div class="hn-bgm-r"><div class="hn-bgm-pv d-grid" id="hnBgPv">' +
      (d.meta.bg && ASSET.has(d.meta.bg)
        ? '<img src="' + ASSET.url(d.meta.bg) + '" alt="">'
        : '<span>画好的背景会出现在这里</span>') +
      '</div><div id="hnBgR"></div></div></div>',
    foot:
      '<label class="btn btn-light me-auto">' +
      ICON.up +
      '上传图片<input type="file" accept="image/*" data-chg="hn-bg-up" hidden></label>' +
      (ready
        ? ''
        : '<button class="btn btn-light" data-act="hn-bg-copy">' + ICON.copy + '复制提示词</button>') +
      '<button class="btn btn-light" data-act="modal-close">关闭</button>' +
      (ready
        ? '<button class="btn btn-primary" id="hnBgGo" data-act="hn-bg-go">' + ICON.spark + '画一张</button>'
        : '') +
      '<button class="btn btn-primary" id="hnBgUse" data-act="hn-bg-use"' +
      (d.meta.bg && ASSET.has(d.meta.bg) ? '' : ' style="display:none"') +
      '>用这张做背景</button>',
    onClose: function () {
      if (HN.bg && HN.bg.ctrl)
        try {
          HN.bg.ctrl.abort();
        } catch (e) {}
    },
  });
}
UI.act['hn-aibg'] = function () {
  hnAiBg();
};
UI.inp['hn-bg-d'] = function (el) {
  HN.bg.desc = el.value;
  var p = $('#hnBgP');
  if (p) p.textContent = hnBgPrompt(el.value);
};
UI.act['hn-bg-eg'] = function (el) {
  var t = $('#hnBgD');
  t.value = el.getAttribute('data-v');
  UI.inp['hn-bg-d'](t);
};
UI.act['hn-bg-copy'] = function () {
  copyText(hnBgPrompt($('#hnBgD').value));
};
function hnBgShow(id) {
  HN.bg.id = id;
  $('#hnBgPv').innerHTML = '<img src="' + ASSET.url(id) + '" alt="">';
  var u = $('#hnBgUse');
  if (u) u.style.display = '';
}
UI.act['hn-bg-go'] = function () {
  var B = HN.bg,
    r = $('#hnBgR'),
    go = $('#hnBgGo'),
    desc = $('#hnBgD').value.trim();
  if (!desc) {
    UI.toast('先说说想要什么样的');
    return;
  }
  B.ctrl = window.AbortController ? new AbortController() : null;
  go.disabled = true;
  r.innerHTML = '<div class="qg-run"><span class="spin"></span><span>正在画，一般要 10–40 秒…</span></div>';
  MM.img({ prompt: hnBgPrompt(desc), size: '16:9', signal: B.ctrl && B.ctrl.signal })
    .then(function (id) {
      if (HN.bg !== B) return;
      go.disabled = false;
      go.innerHTML = ICON.refresh + '再画一张';
      r.innerHTML = '';
      hnBgShow(id);
    })
    .catch(function (e) {
      if (HN.bg !== B) return;
      go.disabled = false;
      r.innerHTML = e && e.abort ? '' : ckErrHTML(e, 'img');
    });
};
UI.chg['hn-bg-up'] = function (el) {
  var f = el.files[0];
  el.value = '';
  if (!f) return;
  if (!/^image\//.test(f.type)) {
    UI.toast('要图片文件');
    return;
  }
  mmJpeg(f, 1920, 0.88).then(function (b) {
    hnBgShow(ASSET.put(b, { kind: 'img', name: f.name }));
  });
};
/* 用这张：看背景中间亮不亮，自动决定用深色字还是白字 */
function hnTone(url) {
  return new Promise(function (res) {
    var im = new Image();
    im.onload = function () {
      try {
        var c = document.createElement('canvas');
        c.width = 64;
        c.height = 36;
        var g = c.getContext('2d');
        g.drawImage(im, 0, 0, 64, 36);
        var px = g.getImageData(8, 4, 48, 28).data,
          s = 0;
        for (var i = 0; i < px.length; i += 4) s += 0.299 * px[i] + 0.587 * px[i + 1] + 0.114 * px[i + 2];
        res(s / (px.length / 4) / 255);
      } catch (e) {
        res(0.7);
      }
    };
    im.onerror = function () {
      res(0.7);
    };
    im.src = url;
  });
}
UI.act['hn-bg-use'] = function () {
  var d = hnEd(),
    id = HN.bg.id || d.meta.bg;
  if (!id) return;
  hnTone(ASSET.url(id)).then(function (L) {
    d.meta.bg = id;
    d.meta.theme = 'ai';
    d.meta.tone = L < 0.52 ? 'dark' : 'light';
    d.meta.veil = L < 0.52 ? 0.3 : 0.35;
    hnTouch(d);
    UI.closeModal();
    hnBarTh();
    hnPreview();
    UI.toast(
      '换好了：用的是' +
        (d.meta.tone === 'dark' ? '白色字' : '深色字') +
        '；字不清楚就到「整套设置」把背景调淡一点',
      3600,
    );
  });
};

/* ---------- 放映 ---------- */
function hnPlayRaw(data, start, onExit, auto) {
  if (HN.play) HN.play.exit();
  var el = document.createElement('div');
  el.className = 'ck-play';
  el.id = 'hnPlay';
  document.body.appendChild(el);
  CW.injectCSS();
  HN.play = CW.play(el, data, {
    start: start || 0,
    lean: true,
    auto: auto || 0,
    env: hnEnv(),
    onExit: function (i) {
      el.remove();
      HN.play = null;
      if (onExit) onExit(i);
    },
  });
}
function hnPlay(d, start) {
  hnPlayRaw(
    hnPlayData(d),
    start,
    function (i) {
      if (HN.ed && HN.ed.id === d.id && UI.page === 'honor') {
        HN.ed.i = i;
        hnList();
        hnForm();
        hnPreview();
      }
    },
    d.auto,
  );
}
UI.act['hn-ed-play'] = function (el) {
  var d = hnEd();
  hnPlay(d, el.getAttribute('data-from') === 'cur' ? HN.ed.i : 0);
};

/* ---------- 导出：网页文件（只带课件内核 + 大屏模板），图片，大屏包 ---------- */
function hnAssetIds(d) {
  var ids = ASSET.scan([
      d.meta.bg,
      d.scenes.map(function (s) {
        return s.p;
      }),
    ]),
    m = d.meta,
    th = CW.hn.theme(m.theme),
    ill = m.illus === undefined ? th.illus : m.illus;
  if (ill)
    d.scenes.forEach(function (s) {
      var t = CW.types[s.type] || {};
      (t.artsOf ? t.artsOf(s.p || {}) : t.arts || []).concat(['branch']).forEach(function (a) {
        if (ASSET.has('hn-' + a)) ids['hn-' + a] = 1;
      });
    });
  return Object.keys(ids);
}
function hnExportHTML(d) {
  return ASSET.pack(hnAssetIds(d)).then(function (r) {
    var A = {};
    Object.keys(r.assets).forEach(function (k) {
      A[k] = r.assets[k].data;
    });
    var data = hnPlayData(d);
    data.lean = 1;
    data.auto = d.auto || 0;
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
    var rt = CW_PARTS.filter(function (f, i) {
        return i === 0 || f.honor;
      })
        .map(function (f) {
          return '(' + f.toString() + ')(CW);';
        })
        .join('\n'),
      end = '<' + '/script>';
    return (
      '<!doctype html>\n<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="generator" content="教师班主任工作台 v' +
      VERSION +
      ' · 青禾本地改编版 · 原作 @赛博老爸"><title>' +
      esc(d.title) +
      '</title>' +
      '<style>html,body{margin:0;height:100%;background:#111;overflow:hidden}#cw{position:absolute;inset:0}</style></head><body><div id="cw"></div>\n<script>\nvar CW = {};\n' +
      rt +
      '\nCW.data = ' +
      js(data) +
      ';\nCW.assets = ' +
      js(A) +
      ';\nCW.boot("cw");\n' +
      end +
      '</body></html>'
    );
  });
}
UI.act['hn-export'] = function (el) {
  UI.closePop();
  var d = hnById(el.getAttribute('data-id'));
  if (!d) return;
  UI.toast('正在打包…', 1200);
  hnExportHTML(d)
    .then(function (html) {
      downloadFile(cwSafeName(d.title) + '.html', html, 'text/html;charset=utf-8');
      UI.toast('已导出：拷到教室电脑上双击就能放，不用联网，也不用装工作台', 3600);
    })
    .catch(function (e) {
      UI.toast('导出没成功：' + ((e && e.message) || e));
    });
};
UI.act['hn-pack'] = function (el) {
  UI.closePop();
  var d = hnById(el.getAttribute('data-id'));
  if (!d) return;
  var ids = hnAssetIds(d).filter(function (k) {
    return !CW_MEDIA[k];
  });
  ASSET.pack(ids).then(function (r) {
    downloadFile(
      cwSafeName(d.title) + '.大屏包.json',
      JSON.stringify({ app: 'bzr-hn', v: 1, hn: d, assets: r.assets }),
      'application/json',
    );
    UI.toast('已导出大屏包：在别的电脑上点「导入」就能接着改');
  });
};
UI.chg['hn-import'] = function (el) {
  var f = el.files[0];
  if (!f) return;
  var rd = new FileReader();
  rd.onload = function () {
    try {
      var j = JSON.parse(rd.result);
      if (!j || j.app !== 'bzr-hn' || !j.hn || !Array.isArray(j.hn.scenes)) throw new Error('x');
      ASSET.unpack(j.assets);
      var d = j.hn;
      d.id = uid('hn');
      d.ut = Date.now();
      delete d.src;
      collections.honor.add(d);
      honorMigrate(S);
      save();
      UI.go('honor');
      UI.toast('已导入「' + d.title + '」');
    } catch (e) {
      UI.toast('这不是大屏包文件（要用「导出大屏包」导出来的 .json）');
    }
  };
  rd.readAsText(f, 'utf-8');
  el.value = '';
};
/* 一页存成 PNG：在看不见的地方按 1600 × 900 画出来（不放动画），整页连同样式装进 SVG 再画到画布上，放大成 1920 × 1080 */
function hnShot(d, i, scale) {
  scale = scale || 1.2;
  var ids = hnAssetIds(d),
    urls = {};
  return Promise.all(
    ids.map(function (k) {
      return ASSET.dataURL(k).then(function (u) {
        urls[k] = u;
      });
    }),
  ).then(function () {
    var host = document.createElement('div');
    host.style.cssText = 'position:fixed;left:-20000px;top:0;width:1600px;height:900px;overflow:hidden';
    var st = document.createElement('div');
    st.className = 'cw-stage';
    st.style.transform = 'none';
    host.appendChild(st);
    document.body.appendChild(host);
    CW.injectCSS();
    var inst = CW.mountScene(
      st,
      hnScene(d, i),
      {
        asset: function (k) {
          return urls[k] || '';
        },
        still: true,
        scale: function () {
          return 1;
        },
      },
      { right: '' },
    );
    var imgs = Array.prototype.slice.call(st.querySelectorAll('img'));
    return Promise.all(
      imgs.map(function (im) {
        return im.decode ? im.decode().catch(function () {}) : Promise.resolve();
      }),
    ).then(function () {
      var css = CW.css.join('\n'),
        html = new XMLSerializer().serializeToString(st);
      var svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        Math.round(1600 * scale) +
        '" height="' +
        Math.round(900 * scale) +
        '" viewBox="0 0 1600 900"><foreignObject x="0" y="0" width="1600" height="900"><div xmlns="http://www.w3.org/1999/xhtml" style="width:1600px;height:900px;position:relative"><style>' +
        css.replace(/</g, '&lt;') +
        '</style>' +
        html +
        '</div></foreignObject></svg>';
      inst.destroy();
      host.remove();
      return new Promise(function (res, rej) {
        var im = new Image();
        im.onload = function () {
          var c = document.createElement('canvas');
          c.width = Math.round(1600 * scale);
          c.height = Math.round(900 * scale);
          var g = c.getContext('2d');
          g.fillStyle = '#fff';
          g.fillRect(0, 0, c.width, c.height);
          g.drawImage(im, 0, 0, c.width, c.height);
          try {
            c.toBlob(function (b) {
              if (b) res(b);
              else rej(new Error('浏览器没能生成图片'));
            }, 'image/png');
          } catch (e) {
            rej(new Error('这个浏览器不让把网页存成图片，可以放映时用系统截图'));
          }
        };
        im.onerror = function () {
          rej(new Error('图片没画出来'));
        };
        im.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
      });
    });
  });
}
UI.act['hn-png'] = function () {
  var d = hnEd(),
    i = HN.ed.i,
    sc = d.scenes[i];
  UI.toast('正在存图…', 1000);
  hnShot(d, i)
    .then(function (b) {
      downloadFile(
        cwSafeName(
          d.title +
            '-' +
            (i + 1) +
            '-' +
            (CW.types[sc.type] || {}).name +
            (sc.type === 'hn-letter' && sc.p.name ? '-' + sc.p.name : ''),
        ) + '.png',
        b,
      );
      UI.toast('已存成图片（1920 × 1080）');
    })
    .catch(function (e) {
      UI.toast((e && e.message) || '存图没成功', 3200);
    });
};
UI.act['hn-png-all'] = function (el) {
  UI.closePop();
  var d = hnById(el.getAttribute('data-id'));
  if (!d || !d.scenes.length) return;
  var files = [],
    i = 0;
  UI.toast('正在一页一页存图…', 1600);
  (function next() {
    if (i >= d.scenes.length) {
      downloadFile(cwSafeName(d.title) + '-图片.zip', hnZip(files));
      UI.toast('已导出 ' + files.length + ' 张图片（打包成一个 zip），解压就能发家长群', 3600);
      return;
    }
    var k = i++;
    hnShot(d, k)
      .then(function (b) {
        return b.arrayBuffer ? b.arrayBuffer() : new Response(b).arrayBuffer();
      })
      .then(function (ab) {
        var s2 = d.scenes[k];
        files.push({
          name:
            ('0' + (k + 1)).slice(-2) +
            '-' +
            cwSafeName(
              ((CW.types[s2.type] || {}).name || '页面') +
                (s2.type === 'hn-letter' && s2.p.name ? '-' + s2.p.name : ''),
            ) +
            '.png',
          data: new Uint8Array(ab),
        });
        next();
      })
      .catch(function (e) {
        UI.toast((e && e.message) || '存图没成功', 3200);
      });
  })();
};
/* 不压缩的 zip（PNG 本来就压过了）：够发图片用 */
function hnZip(files) {
  var crcT = [];
  for (var n = 0; n < 256; n++) {
    var c = n;
    for (var k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crcT[n] = c >>> 0;
  }
  function crc(u) {
    var c = 0xffffffff;
    for (var i = 0; i < u.length; i++) c = crcT[(c ^ u[i]) & 255] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  }
  var enc = new TextEncoder(),
    parts = [],
    cen = [],
    off = 0;
  files.forEach(function (f) {
    var nm = enc.encode(f.name),
      cr = crc(f.data),
      lh = new DataView(new ArrayBuffer(30));
    lh.setUint32(0, 0x04034b50, true);
    lh.setUint16(4, 20, true);
    lh.setUint16(6, 0x0800, true);
    lh.setUint16(8, 0, true);
    lh.setUint32(14, cr, true);
    lh.setUint32(18, f.data.length, true);
    lh.setUint32(22, f.data.length, true);
    lh.setUint16(26, nm.length, true);
    var ch = new DataView(new ArrayBuffer(46));
    ch.setUint32(0, 0x02014b50, true);
    ch.setUint16(4, 20, true);
    ch.setUint16(6, 20, true);
    ch.setUint16(8, 0x0800, true);
    ch.setUint32(16, cr, true);
    ch.setUint32(20, f.data.length, true);
    ch.setUint32(24, f.data.length, true);
    ch.setUint16(28, nm.length, true);
    ch.setUint32(42, off, true);
    parts.push(lh.buffer, nm, f.data);
    cen.push(ch.buffer, nm);
    off += 30 + nm.length + f.data.length;
  });
  var cs = cen.reduce(function (s, x) {
      return s + (x.byteLength || x.length);
    }, 0),
    e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true);
  e.setUint16(8, files.length, true);
  e.setUint16(10, files.length, true);
  e.setUint32(12, cs, true);
  e.setUint32(16, off, true);
  return new Blob(parts.concat(cen, [e.buffer]), { type: 'application/zip' });
}
