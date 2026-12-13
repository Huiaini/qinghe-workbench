import { records as collections } from '../stores/collections.js';
import { S, save } from '../stores/session.js';
import { SUBJ, subjKey, lessonMins, subjSegs, mySubj } from '../config/subjects.js';
import { uid, fmtMD, WEEK, parseDate, esc, $, $$, clamp, pad2 } from '../utils/common.js';
import { cwById, cwAgo, cwLazyThumbs, cwCreate, cwAiModal, cwPlay } from './courseware.js';
import { UI, ICON } from '../components/shell.js';
import { progOf, nextLesson } from '../stores/teaching.js';
import { clsColor } from '../stores/schema.js';
import { ART } from '../components/art.js';
import { PP_ST, PP_OLD } from '../stores/materials.js';
import { needAI, printDoc, qLevel } from './questions.js';
import { CW } from '../courseware/registry.js';
import { mdToHtml, exportWord } from './assistant.js';
import { mathHTML, mathPlain } from '../utils/math.js';
import { qtOf, qById } from '../stores/questions.js';
import { kwWordFile } from './handbook.js';
import { ownName } from '../stores/homeroom.js';
import { parseAIJSON } from '../services/question-parser.js';
import { kbGen } from './knowledge-tools.js';
/* =========================================================
   备课 · 教案设计：一节课一份教案，都在一页上。
   主要就填一张「课堂时间安排」；教学要点、讲义、课后反思都是选填
   学科不同，课型和默认的课堂环节不同（subj.js）
   ========================================================= */
var PP = { id: '', tm: null, pv: false, open: {} };
var PP_OUTLINE = '【学习目标】\n\n【重点难点】\n\n【板书设计】\n\n【作业】\n';
function prepById(id) {
  for (var i = 0; i < S.prep.length; i++) if (S.prep[i].id === id) return S.prep[i];
  return null;
}
/* 从课题猜课型：「期末复习」是复习课，「实验：测量小灯泡的电功率」是实验课。猜不出就用这个学科的第一种 */
var PP_KIND_RE = {
  复习课: /复习/,
  讲评课: /讲评|试卷/,
  习题课: /习题|练习课|专题训练/,
  实验课: /实验/,
  古诗文课: /古诗|诗词|文言|[诗词][二三四五两]首/,
  识字写字课: /识字|写字|生字/,
  作文课: /作文|习作|写作/,
  写作课: /写作|作文|[Ww]riting/,
  语法课: /语法|[Gg]rammar/,
  听说课: /听说|[Ll]istening|[Ss]peaking/,
  活动课: /活动|实践|辩论/,
};
function prepGuessKind(sub, title) {
  var ks = SUBJ[subjKey(sub)].kinds,
    t = String(title || '');
  for (var i = 0; i < ks.length; i++) {
    var re = PP_KIND_RE[ks[i][0]];
    if (re && re.test(t)) return ks[i][0];
  }
  return ks[0][0];
}
function prepNew(title, o) {
  o = o || {};
  var sub = subjKey(o.sub || S.settings.teacher.subject),
    mins = o.mins || lessonMins(),
    kind = o.kind || prepGuessKind(sub, title);
  var p = {
    id: uid('pp'),
    title: title,
    sub: sub,
    kind: kind,
    mins: mins,
    uid: o.uid || '',
    notes: '',
    segs: subjSegs(sub, kind, mins),
    handout: '',
    answer: '',
    reflect: '',
    cwId: '',
    st: 'draft',
    ct: Date.now(),
    ut: Date.now(),
  };
  collections.prep.add(p);
  save();
  return p;
}
function prepTouch(p) {
  p.ut = Date.now();
  save();
}
function prepParts(p) {
  return [
    ['要点', !!p.notes.trim()],
    ['讲义', !!p.handout.trim()],
    ['课件', !!(p.cwId && cwById(p.cwId))],
  ];
}
function prepOfUnit(uidv) {
  return S.prep.filter(function (p) {
    return p.uid === uidv;
  });
}
function prepSum(p) {
  var s = 0;
  p.segs.forEach(function (g) {
    s += +g.m || 0;
  });
  return s;
}
function prepGoals(p) {
  var m = p.notes.match(/【学习目标】([^【]*)/);
  return m
    ? m[1]
        .split(/\n+/)
        .map(function (x) {
          return x.replace(/^\s*(?:[-•·]|\d+[.、)])\s*/, '').trim();
        })
        .filter(Boolean)
        .slice(0, 4)
    : [];
}

UI.register('prep', {
  render: function (main, opts) {
    if (opts && opts.id !== undefined) {
      if (opts.id !== PP.id) PP.open = {};
      PP.id = opts.id;
    }
    var p = PP.id ? prepById(PP.id) : null;
    if (p) {
      main.innerHTML = prepDetailHTML(p);
      return;
    }
    PP.id = '';
    var list = S.prep.slice().sort(function (a, b) {
        return b.ut - a.ut;
      }),
      sub = mySubj();
    var h =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">教案设计</h1><div class="page-desc">一节课一份教案，主要就填一张课堂时间安排；环节按「' +
      SUBJ[sub].kinds
        .map(function (k) {
          return k[0];
        })
        .join('、') +
      '」这几种课型先排好</div></div><div class="grow"></div>' +
      '<button class="btn btn-light" data-act="pp-ai-new">' +
      ICON.spark +
      'AI 写教案</button><button class="btn btn-primary" data-act="pp-new">' +
      ICON.plus +
      '新建教案</button></div>';
    /* 接下来要上的课：每个班按教学进度该讲哪个课题，教案写了没有 */
    var up = [];
    S.classes.forEach(function (c) {
      var pr = progOf(c.id);
      if (!pr.cur) return;
      var e = null;
      try {
        e = nextLesson(c.id, true);
      } catch (x) {}
      var hit = up.filter(function (u) {
        return u.u.id === pr.cur.id;
      })[0];
      if (hit) {
        hit.cls.push(c);
        if (e && (!hit.e || e.ds < hit.e.ds)) hit.e = e;
      } else up.push({ u: pr.cur, cls: [c], e: e });
    });
    if (up.length)
      h +=
        '<div class="pp-up d-grid">' +
        up
          .map(function (x) {
            var ps = prepOfUnit(x.u.id),
              ok = ps.some(function (p2) {
                return p2.st !== 'draft';
              });
            return (
              '<div class="pp-upc d-flex flex-column"><div class="pp-upt d-flex align-items-center gap-2"><span class="badge ' +
              (ok ? 'green' : ps.length ? 'amber' : 'red') +
              '">' +
              (ok ? '备好了' : ps.length ? '写了一半' : '还没写') +
              '</span>' +
              (x.e
                ? '<span class="muted">下一节：' +
                  fmtMD(x.e.ds) +
                  ' 周' +
                  WEEK[parseDate(x.e.ds).getDay()] +
                  ' ' +
                  esc(x.e.p.name || '') +
                  '</span>'
                : '') +
              '</div><b>' +
              esc(x.u.name) +
              '</b><div class="pp-upm d-flex align-items-center flex-wrap">' +
              x.cls
                .map(function (c) {
                  return '<i class="cdot" style="background:' + clsColor(c) + '"></i>' + esc(c.name);
                })
                .join('　') +
              ' · 计划 ' +
              (x.u.hours || 1) +
              ' 课时</div>' +
              '<div class="pp-upa d-flex mt-2">' +
              (ps.length
                ? '<button class="btn btn-sm btn-primary" data-act="pp-open" data-id="' +
                  ps[0].id +
                  '">打开教案</button>'
                : '<button class="btn btn-sm btn-primary" data-act="pp-quick" data-u="' +
                  x.u.id +
                  '">写教案</button><button class="btn btn-sm btn-light" data-act="pp-ai-new" data-u="' +
                  x.u.id +
                  '">' +
                  ICON.spark +
                  'AI 写</button>') +
              '</div></div>'
            );
          })
          .join('') +
        '</div>';
    if (!list.length)
      h +=
        '<div class="card"><div class="empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '还没有教案。点「新建教案」，写上课题、选一种课型，课堂环节会按课型先排好，改改时间就能用；也可以让 AI 先出一稿。</div></div>';
    else
      h +=
        '<div class="card" style="padding:18px 0 6px"><div style="padding:0 20px 10px"><div class="card-title">全部教案</div></div><div class="overflow-auto"><table class="table table-hover"><thead><tr><th>课题</th><th style="width:130px">课型</th><th style="width:170px">还写了</th><th style="width:90px">状态</th><th class="r" style="width:90px">最近修改</th><th style="width:44px"></th></tr></thead><tbody>' +
        list
          .map(function (p2) {
            return (
              '<tr class="pp-row" data-act="pp-open" data-id="' +
              p2.id +
              '"><td><b class="fw-semibold">' +
              esc(p2.title) +
              '</b></td><td class="sub">' +
              esc(p2.kind) +
              ' · ' +
              p2.mins +
              ' 分钟</td><td>' +
              prepParts(p2)
                .map(function (x) {
                  return '<span class="pp-part d-inline-flex align-items-center me-1' + (x[1] ? ' on' : '') + '">' + x[0] + '</span>';
                })
                .join('') +
              '</td><td><span class="badge ' +
              PP_ST[p2.st][1] +
              '">' +
              PP_ST[p2.st][0] +
              '</span></td><td class="r sub">' +
              cwAgo(p2.ut) +
              '</td><td><button class="btn btn-xs btn-ghost btn-icon" data-act="pp-del" data-id="' +
              p2.id +
              '" aria-label="删除">' +
              ICON.trash +
              '</button></td></tr>'
            );
          })
          .join('') +
        '</tbody></table></div></div>';
    main.innerHTML = h + '</div>';
  },
  mount: function () {
    if (PP.id) prepAfter();
  },
  unmount: function () {
    prepTimerStop();
  },
  home: function () {
    PP.id = '';
  }, // 正开着一份教案，又点了左边的「教案设计」：回到列表
});
UI.act['pp-open'] = function (el, e) {
  if (e && e.target.closest('[data-act="pp-del"]')) return;
  UI.go('prep', { id: el.getAttribute('data-id') });
};
UI.act['pp-back'] = function () {
  UI.go('prep', { id: '' });
};
UI.act['pp-del'] = function (el) {
  var p = prepById(el.getAttribute('data-id'));
  UI.confirm(
    '删除教案',
    '确定删除「' + esc(p.title) + '」的教案？关联的课件不会删。',
    '删除',
    function () {
      collections.prep.removeWhere((x) => x.id === p.id);
      save();
      UI.closeModal();
      UI.go('prep', { id: '' });
    },
    true,
  );
};
/* 从「接下来要上的课」直接写：不问别的，按默认课型建好就打开 */
UI.act['pp-quick'] = function (el) {
  var u = S.units.filter(function (x) {
    return x.id === el.getAttribute('data-u');
  })[0];
  if (!u) return;
  var p = prepNew(u.name, { uid: u.id });
  UI.go('prep', { id: p.id });
};
function prepNewModal(o) {
  o = o || {};
  var u = o.u
      ? S.units.filter(function (x) {
          return x.id === o.u;
        })[0]
      : null,
    sub = mySubj(),
    t0 = u ? u.name : o.title || '',
    k0 = o.kind || prepGuessKind(sub, t0);
  UI.modal({
    title: o.ai ? 'AI 写教案' : '新建教案',
    wide: !!o.ai,
    body:
      '<div class="row2"><div class="field"><label>课题</label><input class="form-control" id="ppT" list="ppUnits" value="' +
      esc(t0) +
      '" placeholder="如：14.2 乘法公式（第 1 课时）" data-inp="pp-new-t" autofocus><datalist id="ppUnits">' +
      S.units
        .map(function (x) {
          return '<option value="' + esc(x.name) + '">';
        })
        .join('') +
      '</datalist></div>' +
      '<div class="field"><label>课型</label><select class="form-select" id="ppK" data-chg="pp-new-k">' +
      SUBJ[sub].kinds
        .map(function (k) {
          return '<option' + (k[0] === k0 ? ' selected' : '') + '>' + k[0] + '</option>';
        })
        .join('') +
      '</select><div class="hint">课堂环节按课型先排好，进去可以改</div></div></div>' +
      (o.ai
        ? '<div class="field"><label>要求和素材（选填）</label><textarea class="form-control" id="ppA" style="min-height:120px" placeholder="学生的基础、想突出的重点、打算用的活动；也可以把教材原文、课标要求贴进来，AI 会照着写"></textarea></div><div class="ck-rule d-flex align-items-start mb-3">' +
          ICON.bulb +
          '<span><b>' +
          sub +
          '的规矩</b>：' +
          esc(SUBJ[sub].rule) +
          '</span></div>'
        : ''),
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="pp-new-ok">' +
      (o.ai ? ICON.spark + '开始写' : '新建') +
      '</button>',
  });
  UI.modalCtx.pp = { ai: o.ai, u: o.u || '', picked: !!o.kind };
}
/* 课题里写了「复习」「实验」这样的字，课型跟着换；老师自己选过课型就不再动 */
UI.inp['pp-new-t'] = function (el) {
  var c = UI.modalCtx.pp,
    k = $('#ppK');
  if (c && !c.picked && k) k.value = prepGuessKind(mySubj(), el.value);
};
UI.chg['pp-new-k'] = function () {
  if (UI.modalCtx.pp) UI.modalCtx.pp.picked = true;
};
UI.act['pp-new'] = function () {
  prepNewModal({});
};
UI.act['pp-ai-new'] = function (el) {
  var u = el.getAttribute('data-u');
  if (
    !needAI('AI 写教案', false, function () {
      prepNewModal({ ai: 1, u: u });
    })
  )
    return;
  prepNewModal({ ai: 1, u: u });
};
UI.act['pp-new-ok'] = function () {
  var c = UI.modalCtx.pp || {},
    t = $('#ppT').value.trim(),
    kind = $('#ppK').value,
    ask = c.ai ? $('#ppA').value.trim() : '';
  if (!t) {
    UI.toast('先写课题');
    return;
  }
  var u = S.units.filter(function (x) {
    return x.id === c.u || x.name === t;
  })[0];
  var make = function () {
    return prepNew(t, { kind: kind, uid: u ? u.id : '' });
  };
  if (!c.ai) {
    var p = make();
    UI.closeModal();
    UI.go('prep', { id: p.id });
    return;
  }
  prepAI({ title: t, kind: kind, mins: lessonMins(), sub: mySubj(), ask: ask, make: make });
};

/* ---------- 一份教案：一页到底 ---------- */
function prepBarHTML(p) {
  var sum = prepSum(p),
    k = Math.max(sum, p.mins) || 1;
  return (
    '<div class="pp-tbar d-flex">' +
    p.segs
      .map(function (g, i) {
        var w = ((+g.m || 0) / k) * 100;
        return w > 0
          ? '<div style="width:' +
              w.toFixed(2) +
              '%;background:' +
              CW.PAL[i % CW.PAL.length] +
              '" title="' +
              esc(g.n) +
              ' ' +
              g.m +
              ' 分钟"><b>' +
              esc(g.n) +
              '</b><span>' +
              g.m +
              '′</span></div>'
          : '';
      })
      .join('') +
    (sum < p.mins
      ? '<div class="rest" style="width:' +
        (((p.mins - sum) / k) * 100).toFixed(2) +
        '%"><span>还剩 ' +
        (p.mins - sum) +
        '′</span></div>'
      : '') +
    '</div>' +
    '<div class="pp-tsum d-flex align-items-center gap-1 flex-wrap' +
    (sum > p.mins ? ' over' : '') +
    '">合计 <b>' +
    sum +
    '</b> / ' +
    p.mins +
    ' 分钟' +
    (sum > p.mins
      ? '，超了 ' + (sum - p.mins) + ' 分钟'
      : sum < p.mins
        ? '，还有 ' + (p.mins - sum) + ' 分钟没安排'
        : '，正好') +
    (sum !== p.mins && sum > 0
      ? '<button class="btn btn-xs btn-light" data-act="pp-fit">按比例调到正好</button>'
      : '') +
    '</div>'
  );
}
function prepRowsHTML(p) {
  var c = p.cwId ? cwById(p.cwId) : null,
    n = p.segs.length;
  return p.segs
    .map(function (g, i) {
      return (
        '<div class="pp-r"><i style="background:' +
        CW.PAL[i % CW.PAL.length] +
        '">' +
        (i + 1) +
        '</i><input class="form-control pp-rn" value="' +
        esc(g.n) +
        '" placeholder="环节" list="ppSegNames" data-inp="pp-s" data-i="' +
        i +
        '" data-k="n">' +
        '<span class="pp-rm d-inline-flex align-items-center"><button data-act="pp-m" data-i="' +
        i +
        '" data-d="-1" tabindex="-1" aria-label="减一分钟">−</button><input class="form-control num" type="number" min="0" max="120" value="' +
        g.m +
        '" data-inp="pp-s" data-key="pp-s" data-i="' +
        i +
        '" data-k="m" aria-label="分钟"><button data-act="pp-m" data-i="' +
        i +
        '" data-d="1" tabindex="-1" aria-label="加一分钟">＋</button><em>分钟</em></span>' +
        '<textarea class="form-control pp-rt" rows="1" placeholder="这个环节做什么（选填）" data-inp="pp-s" data-i="' +
        i +
        '" data-k="t">' +
        esc(g.t) +
        '</textarea>' +
        (c
          ? '<select class="form-select pp-rc" data-chg="pp-s" data-i="' +
            i +
            '" data-k="cw" title="这个环节用课件的哪一页"><option value="">不用课件</option>' +
            c.scenes
              .map(function (s, k) {
                return (
                  '<option value="' +
                  s.id +
                  '"' +
                  (g.cw === s.id ? ' selected' : '') +
                  '>课件第 ' +
                  (k + 1) +
                  ' 页 · ' +
                  esc(s.title) +
                  '</option>'
                );
              })
              .join('') +
            '</select>'
          : '') +
        '<span class="pp-rx d-inline-flex align-items-center"><button data-act="pp-s-mv" data-i="' +
        i +
        '" data-d="-1"' +
        (i ? '' : ' disabled') +
        ' aria-label="上移">' +
        ICON.arrowUp +
        '</button><button data-act="pp-s-mv" data-i="' +
        i +
        '" data-d="1"' +
        (i < n - 1 ? '' : ' disabled') +
        ' aria-label="下移">' +
        ICON.arrowDown +
        '</button><button data-act="pp-s-del" data-i="' +
        i +
        '" aria-label="删除">' +
        ICON.x +
        '</button></span></div>'
      );
    })
    .join('');
}
/* 环节名的候选：这个学科各种课型用到的环节，加上几个哪一科都常用的 */
function prepSegNames(sub) {
  var seen = {},
    out = [];
  SUBJ[sub].kinds.forEach(function (k) {
    k[1].forEach(function (g) {
      if (!seen[g[0]]) {
        seen[g[0]] = 1;
        out.push(g[0]);
      }
    });
  });
  ['小组讨论', '当堂检测', '学生展示', '课堂小结', '布置作业'].forEach(function (n) {
    if (!seen[n]) out.push(n);
  });
  return out;
}
function prepFold(key, title, tip, has, body) {
  var on = PP.open[key] !== undefined ? PP.open[key] : has;
  return (
    '<div class="card pp-sec pp-fold' +
    (on ? ' open' : '') +
    '" data-fold="' +
    key +
    '"><button class="pp-fh d-flex align-items-center gap-2 w-100 text-start" data-act="pp-fold" data-k="' +
    key +
    '">' +
    ICON.chevron +
    '<b>' +
    title +
    '</b><span class="pp-opt ms-2 fw-normal">' +
    tip +
    '</span>' +
    (has && !on ? '<em>已经写了</em>' : '') +
    '</button>' +
    (on ? '<div class="pp-fb">' + body() + '</div>' : '') +
    '</div>'
  );
}
function prepCwHTML(p) {
  var c = p.cwId ? cwById(p.cwId) : null;
  if (c)
    return (
      '<div class="card pp-sec pp-cw"><div class="ck-th" data-thumb="cw:' +
      c.id +
      ':0" data-act="ck-play" data-id="' +
      c.id +
      '"></div><div class="pp-cwb"><div class="card-title">互动课件 · ' +
      esc(c.title) +
      '</div><div class="panel-sub">' +
      c.scenes.length +
      ' 页 · ' +
      c.scenes
        .map(function (s) {
          return (CW.types[s.type] || {}).name || '';
        })
        .filter(function (x, i, l) {
          return x && l.indexOf(x) === i;
        })
        .join('、') +
      '。上面每个环节可以指定用哪一页。</div><div class="pp-cwa d-flex flex-wrap"><button class="btn btn-primary btn-sm" data-act="ck-play" data-id="' +
      c.id +
      '">' +
      ICON.fwd +
      '放映</button><button class="btn btn-light btn-sm" data-act="ck-edit" data-id="' +
      c.id +
      '">' +
      ICON.edit +
      '编辑课件</button><button class="btn btn-ghost btn-sm" data-act="pp-cw-off">解除关联</button></div></div></div>'
    );
  return (
    '<div class="card pp-sec pp-cw0">' +
    ICON.cw +
    '<b>互动课件</b><span class="pp-opt ms-2 fw-normal">选填：这节课要用的课件</span><span class="grow"></span><button class="btn btn-light btn-sm" data-act="pp-cw-ai">' +
    ICON.spark +
    '按这份教案让 AI 出</button><button class="btn btn-light btn-sm" data-act="pp-cw-new">新建空白课件</button>' +
    (S.cw.length
      ? '<select class="form-select" data-chg="pp-cw-link"><option value="">关联已有的课件…</option>' +
        S.cw
          .map(function (x) {
            return '<option value="' + x.id + '">' + esc(x.title) + '</option>';
          })
          .join('') +
        '</select>'
      : '') +
    '</div>'
  );
}
function prepDetailHTML(p) {
  var S0 = SUBJ[p.sub];
  return (
    '<div class="page scroll pp-d"><div class="pp-bar"><button class="btn btn-light btn-sm" data-act="pp-back">' +
    ICON.back +
    '教案</button><input class="form-control pp-title fw-semibold" value="' +
    esc(p.title) +
    '" data-inp="pp-f" data-k="title" placeholder="课题">' +
    '<div class="seg light">' +
    Object.keys(PP_ST)
      .map(function (k) {
        return (
          '<button class="' +
          (p.st === k ? 'on' : '') +
          '" data-act="pp-st" data-s="' +
          k +
          '">' +
          PP_ST[k][0] +
          '</button>'
        );
      })
      .join('') +
    '</div><span class="pp-auto">改了就自动保存</span><span class="grow"></span>' +
    '<button class="btn btn-light" data-act="pp-ai">' +
    ICON.spark +
    'AI 写</button><button class="btn btn-light" data-act="pp-print">' +
    ICON.print +
    '打印</button><button class="btn btn-light" data-act="pp-word">' +
    ICON.down +
    'Word</button></div>' +
    '<div class="pp-one d-flex flex-column"><div class="card pp-main"><div class="pp-h d-flex align-items-center flex-wrap"><div><div class="card-title">课堂时间安排</div><div class="panel-sub" style="margin:0">一节课怎么分。填这一张就够用了，下面的都是选填。</div></div><span class="grow"></span>' +
    '<label class="pp-mins d-inline-flex align-items-center text-nowrap">课型<select class="form-select" data-chg="pp-kind">' +
    S0.kinds
      .map(function (k) {
        return '<option' + (k[0] === p.kind ? ' selected' : '') + '>' + k[0] + '</option>';
      })
      .join('') +
    (S0.kinds.some(function (k) {
      return k[0] === p.kind;
    })
      ? ''
      : '<option selected>' + esc(p.kind) + '</option>') +
    '</select></label>' +
    '<label class="pp-mins d-inline-flex align-items-center text-nowrap">一节课<input class="form-control num" type="number" value="' +
    p.mins +
    '" min="20" max="120" data-inp="pp-mins">分钟</label><button class="btn btn-primary btn-sm" data-act="pp-timer">' +
    ICON.timer +
    '上课计时</button></div>' +
    '<div id="ppBar">' +
    prepBarHTML(p) +
    '</div><div class="pp-rows d-flex flex-column" id="ppRows">' +
    prepRowsHTML(p) +
    '</div><datalist id="ppSegNames">' +
    prepSegNames(p.sub)
      .map(function (n) {
        return '<option value="' + esc(n) + '">';
      })
      .join('') +
    '</datalist><div class="pp-rf d-flex align-items-center flex-wrap"><button class="btn btn-light btn-sm" data-act="pp-s-add">' +
    ICON.plus +
    '加一个环节</button><button class="btn btn-ghost btn-sm" data-act="pp-s-reset">' +
    ICON.refresh +
    '换回「' +
    esc(p.kind) +
    '」的默认环节</button></div></div>' +
    prepCwHTML(p) +
    prepFold('notes', '教学要点', '选填：目标、重点难点、板书、作业', !!p.notes.trim(), function () {
      return (
        (p.notes.trim()
          ? ''
          : '<div class="pp-fa d-flex align-items-center gap-2 flex-wrap"><span>想写多少写多少。不知道从哪儿写起，可以</span><button class="btn btn-xs btn-light" data-act="pp-outline">放一个提纲进来</button></div>') +
        '<textarea class="form-control pp-notes" id="ppNotes" data-inp="pp-f" data-k="notes" placeholder="目标、重点难点、板书、作业……写在一起就行。">' +
        esc(p.notes) +
        '</textarea>'
      );
    }) +
    prepFold('handout', '讲义', '选填：发给学生的', !!(p.handout.trim() || p.answer.trim()), function () {
      return (
        '<div class="pp-ho-h d-flex align-items-center flex-wrap"><div class="seg light"><button class="' +
        (PP.pv ? '' : 'on') +
        '" data-act="pp-pv" data-v="0">写</button><button class="' +
        (PP.pv ? 'on' : '') +
        '" data-act="pp-pv" data-v="1">看排版</button></div><span class="grow"></span><button class="btn btn-light btn-sm" data-act="pp-bank">' +
        ICON.layers +
        '从题库加题</button><button class="btn btn-light btn-sm" data-act="pp-ho-print" data-a="0">' +
        ICON.print +
        '学生版</button><button class="btn btn-light btn-sm" data-act="pp-ho-print" data-a="1">教师版</button><button class="btn btn-light btn-sm" data-act="pp-ho-word">' +
        ICON.down +
        'Word</button></div>' +
        (PP.pv
          ? '<div class="pp-md">' +
            (p.handout.trim() ? prepMd(p.handout) : '<span class="muted">还没有内容</span>') +
            (p.answer.trim() ? '<h2>答案与解析</h2>' + prepMd(p.answer) : '') +
            '</div>'
          : '<textarea class="form-control pp-ho-ta" data-inp="pp-f" data-k="handout" placeholder="用 # 写标题、- 写要点，公式写成 $…$。比如：&#10;## 学习目标&#10;## 例题&#10;## 当堂练习">' +
            esc(p.handout) +
            '</textarea><label class="pp-lab">答案与解析（只印在教师版上）</label><textarea class="form-control pp-grow" rows="3" data-inp="pp-f" data-k="answer">' +
            esc(p.answer) +
            '</textarea>')
      );
    }) +
    prepFold('reflect', '课后反思', '上完再写', !!p.reflect.trim(), function () {
      return (
        '<textarea class="form-control pp-grow" rows="4" data-inp="pp-f" data-k="reflect" placeholder="哪个环节超时了、学生卡在哪儿、下次怎么改。下一轮再教这一课的时候，这些最有用。">' +
        esc(p.reflect) +
        '</textarea>'
      );
    }) +
    '</div></div>'
  );
}
function prepMd(md) {
  return mdToHtml(md).replace(/\$[^$<]{1,400}\$/g, function (m) {
    try {
      return mathHTML(m.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
    } catch (e) {
      return m;
    }
  });
}
function prepCur() {
  return prepById(PP.id);
}
function prepGrowOne(el) {
  el.style.height = 'auto';
  el.style.height = Math.max(36, el.scrollHeight + 2) + 'px';
}
function prepAfter() {
  $$('.pp-rt, .pp-grow, .pp-notes').forEach(prepGrowOne);
  cwLazyThumbs($('#main'));
}
/* 整页重画，滚动位置留在原处 */
function prepRedraw() {
  var pg = $('.pp-d'),
    top = pg ? pg.scrollTop : 0;
  $('#main').innerHTML = prepDetailHTML(prepCur());
  pg = $('.pp-d');
  if (pg) pg.scrollTop = top;
  prepAfter();
}
function prepBarDraw() {
  var b = $('#ppBar');
  if (b) b.innerHTML = prepBarHTML(prepCur());
}
function prepRowsDraw() {
  var r = $('#ppRows');
  if (r) {
    r.innerHTML = prepRowsHTML(prepCur());
    $$('.pp-rt', r).forEach(prepGrowOne);
  }
  prepBarDraw();
}
UI.act['pp-fold'] = function (el) {
  var k = el.getAttribute('data-k'),
    on = el.parentNode.classList.contains('open');
  PP.open[k] = !on;
  prepRedraw();
  if (!on) {
    var ta = $('.pp-fold[data-fold="' + k + '"] textarea');
    if (ta)
      try {
        ta.focus({ preventScroll: true });
      } catch (e) {
        ta.focus();
      }
  }
};
UI.act['pp-pv'] = function (el) {
  PP.pv = el.getAttribute('data-v') === '1';
  prepRedraw();
};
UI.act['pp-st'] = function (el) {
  var p = prepCur();
  p.st = el.getAttribute('data-s');
  prepTouch(p);
  $$('.pp-bar .seg button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
  if (p.st === 'done' && !p.reflect.trim() && PP.open.reflect === undefined) {
    PP.open.reflect = true;
    prepRedraw();
  }
};
UI.inp['pp-f'] = function (el) {
  var p = prepCur();
  p[el.getAttribute('data-k')] = el.value;
  prepTouch(p);
  if (el.classList.contains('pp-grow') || el.classList.contains('pp-notes')) prepGrowOne(el);
};
UI.act['pp-outline'] = function (el) {
  var p = prepCur(),
    ta = $('#ppNotes');
  p.notes = PP_OUTLINE;
  prepTouch(p);
  ta.value = p.notes;
  prepGrowOne(ta);
  el.parentNode.remove();
  ta.focus();
  try {
    ta.setSelectionRange(7, 7);
  } catch (e) {}
};
UI.inp['pp-mins'] = function (el) {
  var p = prepCur(),
    v = +el.value;
  if (!(v >= 20 && v <= 120)) return;
  p.mins = v;
  prepTouch(p);
  prepBarDraw();
};
UI.inp['pp-s'] = function (el) {
  var p = prepCur(),
    g = p.segs[+el.getAttribute('data-i')],
    k = el.getAttribute('data-k');
  if (!g) return;
  g[k] = k === 'm' ? clamp(Math.round(+el.value || 0), 0, 120) : el.value;
  prepTouch(p);
  if (k === 't') prepGrowOne(el);
  else prepBarDraw();
};
/* 分钟数里按回车：跳到下一行的分钟数，像填表一样一路填下去 */
UI.key['pp-s'] = function (el, e) {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  var nx = $('#ppRows [data-key="pp-s"][data-i="' + (+el.getAttribute('data-i') + 1) + '"]');
  if (nx) {
    nx.focus();
    try {
      nx.select();
    } catch (x) {}
  } else el.blur();
};
UI.chg['pp-s'] = function (el) {
  var p = prepCur(),
    g = p.segs[+el.getAttribute('data-i')];
  g[el.getAttribute('data-k')] = el.value;
  prepTouch(p);
};
UI.act['pp-m'] = function (el) {
  var p = prepCur(),
    g = p.segs[+el.getAttribute('data-i')];
  g.m = clamp((+g.m || 0) + +el.getAttribute('data-d'), 0, 120);
  prepTouch(p);
  el.parentNode.querySelector('input').value = g.m;
  prepBarDraw();
};
UI.act['pp-fit'] = function () {
  var p = prepCur(),
    sum = prepSum(p),
    left = p.mins,
    live = p.segs.filter(function (g) {
      return g.m > 0;
    });
  if (!sum) return;
  live.forEach(function (g, i) {
    var m = i === live.length - 1 ? left : Math.max(1, Math.round((g.m / sum) * p.mins));
    m = Math.max(1, Math.min(m, left - (live.length - 1 - i)));
    g.m = m;
    left -= m;
  });
  prepTouch(p);
  prepRowsDraw();
};
/* 环节还是这种课型默认的那几个、里面也没写内容：算没动过，换课型时环节跟着换。改过名字、加减过环节、写了内容的，都不自动动 */
function prepUntouched(p) {
  var d = subjSegs(p.sub, p.kind, p.mins);
  return (
    p.segs.length === d.length &&
    p.segs.every(function (g, i) {
      return g.n === d[i].n && !g.t.trim();
    })
  );
}
UI.chg['pp-kind'] = function (el) {
  var p = prepCur(),
    fresh = prepUntouched(p);
  p.kind = el.value;
  if (fresh) p.segs = subjSegs(p.sub, p.kind, p.mins);
  prepTouch(p);
  prepRedraw();
  if (!fresh)
    UI.toast(
      '课型改了。环节你已经改过，没有动；要换成「' + p.kind + '」的默认环节，点下面的「换回默认环节」',
      3600,
    );
};
UI.act['pp-s-add'] = function () {
  var p = prepCur();
  p.segs.push({ id: uid('sg'), n: '', m: Math.max(0, Math.min(5, p.mins - prepSum(p))), t: '' });
  prepTouch(p);
  prepRowsDraw();
  var l = $$('.pp-rn');
  if (l.length) l[l.length - 1].focus();
};
UI.act['pp-s-del'] = function (el) {
  var p = prepCur();
  p.segs.splice(+el.getAttribute('data-i'), 1);
  prepTouch(p);
  prepRowsDraw();
};
UI.act['pp-s-mv'] = function (el) {
  var p = prepCur(),
    i = +el.getAttribute('data-i'),
    j = i + +el.getAttribute('data-d');
  if (j < 0 || j >= p.segs.length) return;
  var t = p.segs[i];
  p.segs[i] = p.segs[j];
  p.segs[j] = t;
  prepTouch(p);
  prepRowsDraw();
};
UI.act['pp-s-reset'] = function () {
  var p = prepCur(),
    has = p.segs.some(function (g) {
      return g.t.trim();
    }),
    go = function () {
      p.segs = subjSegs(p.sub, p.kind, p.mins);
      prepTouch(p);
      UI.closeModal();
      prepRowsDraw();
    };
  if (has)
    UI.confirm(
      '换回默认环节',
      '现在各环节里写的内容会清空，换成「' + esc(p.kind) + '」的默认环节。',
      '换回去',
      go,
      true,
    );
  else go();
};
UI.act['pp-cw-off'] = function () {
  var p = prepCur();
  p.cwId = '';
  p.segs.forEach(function (g) {
    delete g.cw;
  });
  prepTouch(p);
  prepRedraw();
};
UI.chg['pp-cw-link'] = function (el) {
  if (!el.value) return;
  var p = prepCur();
  p.cwId = el.value;
  prepTouch(p);
  prepRedraw();
};
UI.act['pp-cw-new'] = function () {
  var p = prepCur(),
    c = cwCreate(p.title, p.sub, [], { prepId: p.id }),
    gl = prepGoals(p);
  if (gl.length) c.scenes[0].p.goals = gl;
  p.cwId = c.id;
  prepTouch(p);
  UI.go('cw', { edit: c.id });
};
function prepText(p) {
  return (
    '课型：' +
    p.kind +
    '；一节课 ' +
    p.mins +
    ' 分钟' +
    (p.notes.trim() ? '\n教学要点：\n' + p.notes.trim() : '') +
    '\n课堂环节：\n' +
    p.segs
      .map(function (g, i) {
        return i + 1 + '. ' + g.n + '（' + g.m + ' 分钟）' + (g.t ? ' ' + g.t.replace(/\n/g, '；') : '');
      })
      .join('\n')
  );
}
UI.act['pp-cw-ai'] = function () {
  var p = prepCur();
  cwAiModal({ topic: p.title, sub: p.sub, ctx: prepText(p).slice(0, 3000), ctxName: p.title, prepId: p.id });
};
UI.act['pp-bank'] = function () {
  if (!S.qb.length) {
    UI.toast('题库里还没有题');
    return;
  }
  UI.modal({
    title: '从题库加题到讲义',
    wide: true,
    body:
      '<div class="qg-list d-flex flex-column overflow-auto" style="max-height:58vh">' +
      S.qb
        .slice(0, 300)
        .map(function (q) {
          return (
            '<label class="qg-item d-flex"><input type="checkbox" value="' +
            q.id +
            '"><div class="grow"><div>' +
            mathHTML(q.stem) +
            '</div><div class="muted" style="font-size:12px;margin-top:2px">' +
            esc(qtOf(q.type).t) +
            (q.kp.length ? ' · ' + esc(q.kp.join('、')) : '') +
            '</div></div></label>'
          );
        })
        .join('') +
      '</div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="pp-bank-ok">加到讲义末尾</button>',
  });
};
UI.act['pp-bank-ok'] = function () {
  var ids = $$('#modalHost input:checked').map(function (x) {
      return x.value;
    }),
    p = prepCur();
  if (!ids.length) {
    UI.toast('先勾选题目');
    return;
  }
  var n0 = (p.handout.match(/^\d+[.、]/gm) || []).length,
    a = [],
    b = [];
  ids.forEach(function (id, i) {
    var q = qById(id);
    if (!q) return;
    var no = n0 + i + 1;
    a.push(
      no +
        '. ' +
        q.stem +
        (q.opts.length
          ? '\n' +
            q.opts
              .map(function (o, k) {
                return '   ' + 'ABCDEFGH'.charAt(k) + '. ' + o;
              })
              .join('\n')
          : ''),
    );
    b.push(no + '. ' + (q.ans || '略') + (q.ana ? '　' + q.ana : ''));
  });
  p.handout = (p.handout.trim() ? p.handout.trim() + '\n\n' : '## 练习\n\n') + a.join('\n\n') + '\n';
  p.answer = (p.answer.trim() ? p.answer.trim() + '\n\n' : '') + b.join('\n\n') + '\n';
  prepTouch(p);
  UI.closeModal();
  PP.pv = false;
  PP.open.handout = true;
  prepRedraw();
  UI.toast('加了 ' + ids.length + ' 道题，答案放进了「答案与解析」');
};

/* ---------- 打印、导出 ---------- */
var PP_PRINT_CSS =
  'body{font-family:"宋体",SimSun,"Songti SC",serif;font-size:11.5pt;line-height:1.7;color:#000}h1{font-size:18pt;text-align:center;margin:0 0 4pt}h2{font-size:13pt;margin:12pt 0 4pt}h3{font-size:12pt;margin:8pt 0 2pt}.meta{text-align:center;font-size:10.5pt;margin-bottom:8pt}table{border-collapse:collapse;width:100%;margin:4pt 0}td,th{border:1px solid #000;padding:4pt 6pt;vertical-align:top;text-align:left;font-size:11pt}th{background:#f0f0f0;font-weight:bold;white-space:nowrap;text-align:center}td.k{width:64pt;font-weight:bold;text-align:center;vertical-align:middle;background:#f7f7f7}td.c{text-align:center;white-space:nowrap}p{margin:2pt 0}ul,ol{margin:2pt 0;padding-left:18pt}.foot{display:none}';
function prepNl(s) {
  return esc(s || '').replace(/\n/g, '<br>');
}
/* 环节内容、教学要点里的 $…$ 公式：页面上和打印时排成公式；Word 不认，换成 x²、a/b 这样的普通写法 */
function prepRich(s) {
  return esc(s || '')
    .replace(/\$[^$<\n]{1,400}\$/g, function (m) {
      try {
        return mathHTML(m.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>'));
      } catch (e) {
        return m;
      }
    })
    .replace(/\n/g, '<br>');
}
function prepPlanHTML(p, word) {
  var T = word
    ? function (x) {
        return prepNl(mathPlain(x));
      }
    : prepRich;
  var t = S.settings.teacher,
    row = function (k, v) {
      return String(v || '').trim()
        ? '<tr><td class="k">' + k + '</td><td>' + T(String(v).trim()) + '</td></tr>'
        : '';
    };
  return (
    '<h1>' +
    esc(p.title) +
    ' · 教案</h1><div class="meta">' +
    [
      S.settings.school,
      (S.settings.grade || S.settings.stage) + (t.subject || ''),
      p.kind,
      '1 课时（' + p.mins + ' 分钟）',
      t.name && t.name !== '老师' ? '授课人：' + t.name : '',
    ]
      .filter(Boolean)
      .map(esc)
      .join('　') +
    '</div>' +
    (p.notes.trim() ? '<table>' + row('教学要点', p.notes) + '</table>' : '') +
    '<h2>教学过程</h2><table><tr><th style="width:18%">环节</th><th style="width:10%">时间</th><th>内容</th></tr>' +
    p.segs
      .map(function (g) {
        return (
          '<tr><td class="c"><b>' +
          esc(g.n) +
          '</b></td><td class="c">' +
          g.m +
          ' 分钟</td><td>' +
          T(g.t) +
          '</td></tr>'
        );
      })
      .join('') +
    '</table>' +
    (p.reflect.trim() ? '<table>' + row('课后反思', p.reflect) + '</table>' : '')
  );
}
UI.act['pp-print'] = function () {
  var p = prepCur();
  printDoc(p.title + ' 教案', '<style>' + PP_PRINT_CSS + '</style>' + prepPlanHTML(p));
};
UI.act['pp-word'] = function () {
  var p = prepCur();
  kwWordFile(p.title + ' 教案', '<style>' + PP_PRINT_CSS + '</style>' + prepPlanHTML(p, true));
  UI.toast('已导出 Word');
};
function prepHoHTML(p, ans) {
  return (
    '<h1>' +
    esc(p.title) +
    '</h1><div class="meta">班级：__________　姓名：__________</div>' +
    prepMd(p.handout) +
    (ans && p.answer.trim() ? '<h2>答案与解析</h2>' + prepMd(p.answer) : '')
  );
}
UI.act['pp-ho-print'] = function (el) {
  var p = prepCur();
  if (!p.handout.trim()) {
    UI.toast('讲义还没有内容');
    return;
  }
  printDoc(
    p.title + ' 讲义',
    '<style>' + PP_PRINT_CSS + '</style>' + prepHoHTML(p, el.getAttribute('data-a') === '1'),
  );
};
UI.act['pp-ho-word'] = function () {
  var p = prepCur();
  if (!p.handout.trim()) {
    UI.toast('讲义还没有内容');
    return;
  }
  exportWord(
    p.title + ' 讲义',
    mathPlain(p.handout + (p.answer.trim() ? '\n\n## 答案与解析\n\n' + p.answer : '')),
  );
  UI.toast('已导出 Word');
};

/* ---------- 上课计时：按课堂时间安排一个环节一个环节走 ---------- */
function prepTimerStop() {
  if (PP.tm) {
    clearInterval(PP.tm.iv);
    PP.tm = null;
  }
}
UI.act['pp-timer'] = function () {
  var p = prepCur(),
    segs = p.segs.filter(function (g) {
      return g.m > 0;
    });
  if (!segs.length) {
    UI.toast('先给环节排上时间');
    return;
  }
  prepTimerStop();
  var T = (PP.tm = { i: 0, left: segs[0].m * 60, run: false, used: 0, segs: segs, iv: 0 });
  UI.modal({
    title: '上课计时 · ' + esc(p.title),
    wide: true,
    cls: 'pp-tmm',
    body: '<div id="ppTm"></div>',
    foot: false,
    onClose: prepTimerStop,
  });
  function mmss(s) {
    var neg = s < 0;
    s = Math.abs(s);
    return (neg ? '+' : '') + Math.floor(s / 60) + ':' + pad2(s % 60);
  }
  function draw() {
    var el = $('#ppTm');
    if (!el) return;
    var g = segs[T.i],
      c = p.cwId ? cwById(p.cwId) : null,
      pg =
        c && g.cw
          ? c.scenes
              .map(function (s) {
                return s.id;
              })
              .indexOf(g.cw)
          : -1;
    el.innerHTML =
      '<div class="pp-tm"><div class="pp-tm-l d-flex flex-column">' +
      segs
        .map(function (x, i) {
          return (
            '<div class="' +
            (i === T.i ? 'on' : i < T.i ? 'done' : '') +
            '"><i style="background:' +
            CW.PAL[p.segs.indexOf(x) % CW.PAL.length] +
            '"></i><b>' +
            esc(x.n) +
            '</b><span>' +
            x.m +
            '′</span></div>'
          );
        })
        .join('') +
      '<div class="sum">已用 ' +
      Math.floor(T.used / 60) +
      ' 分钟 / 共 ' +
      p.mins +
      ' 分钟</div></div>' +
      '<div class="pp-tm-r d-flex flex-column align-items-center justify-content-center text-center"><div class="pp-tm-n">第 ' +
      (T.i + 1) +
      ' 个环节</div><h2>' +
      esc(g.n) +
      '</h2><div class="pp-tm-c' +
      (T.left < 0 ? ' over' : T.left <= 30 ? ' low' : '') +
      '">' +
      mmss(T.left) +
      '</div><div class="pp-tm-x">' +
      (T.left < 0 ? '超时了，该进下一个环节了' : g.t ? esc(mathPlain(g.t).slice(0, 80)) : '&nbsp;') +
      '</div>' +
      '<div class="pp-tm-b d-flex gap-2 flex-wrap justify-content-center"><button class="btn btn-primary" data-act="pp-tm" data-a="run">' +
      (T.run ? '暂停' : T.used ? '继续' : '开始上课') +
      '</button><button class="btn btn-light" data-act="pp-tm" data-a="next"' +
      (T.i < segs.length - 1 ? '' : ' disabled') +
      '>下一个环节' +
      ICON.fwd +
      '</button>' +
      (pg >= 0
        ? '<button class="btn btn-light" data-act="pp-tm" data-a="cw" data-pg="' +
          pg +
          '">放映课件第 ' +
          (pg + 1) +
          ' 页</button>'
        : '') +
      '<button class="btn btn-ghost" data-act="pp-tm" data-a="rst">重来</button></div></div></div>';
  }
  T.draw = draw;
  T.iv = setInterval(function () {
    if (!T.run) return;
    T.left--;
    T.used++;
    if (T.left === 0) CW.beep(880, 0.7);
    else if (T.left === 30) CW.beep(660, 0.2);
    var c = $('.pp-tm-c');
    if (c && T.left !== 0 && T.left !== 30 && T.left !== -1 && T.used % 60) c.textContent = mmss(T.left);
    else draw();
  }, 1000);
  draw();
};
UI.act['pp-tm'] = function (el) {
  var T = PP.tm,
    a = el.getAttribute('data-a');
  if (!T) return;
  if (a === 'run') T.run = !T.run;
  else if (a === 'next') {
    T.i++;
    T.left = T.segs[T.i].m * 60;
    T.run = true;
  } else if (a === 'rst') {
    T.i = 0;
    T.left = T.segs[0].m * 60;
    T.used = 0;
    T.run = false;
  } else if (a === 'cw') {
    var c = cwById(prepCur().cwId);
    if (c) cwPlay(c, +el.getAttribute('data-pg'));
    return;
  }
  T.draw();
};

/* ---------- AI 写教案：出一稿课堂环节、教学要点、讲义，挑着用 ---------- */
function prepAiPrompt(o) {
  var segs = subjSegs(o.sub, o.kind, o.mins)
    .map(function (g) {
      return g.n + ' ' + g.m;
    })
    .join('、');
  return (
    '课题：' +
    o.title +
    '\n年级：' +
    qLevel() +
    '\n学科：' +
    ownName() +
    '\n课型：' +
    o.kind +
    '\n一节课：' +
    o.mins +
    ' 分钟' +
    (o.ask ? '\n老师的要求和素材：\n' + o.ask : '') +
    (o.cur ? '\n\n老师已经写好的部分（保持一致，不要推翻）：\n' + o.cur : '') +
    '\n\n这种课型常用的环节（可以按课题调整）：' +
    segs +
    '\n\n只输出一个 JSON 对象，不要任何解释：\n{"segs":[{"n":"环节名","m":5,"t":"这个环节做什么：老师讲什么、问什么，学生做什么，两三句"}],\n"notes":"教学要点，用【学习目标】【重点难点】【板书设计】【作业】四个小标题分段写，每段两三行，目标用「能……」「会……」这样可以检测的说法",\n"handout":"发给学生的讲义，Markdown：## 学习目标 / ## 知识梳理（关键处留空让学生填）/ ## 例题 / ## 当堂练习 / ## 课后作业","answer":"讲义的答案与解析，Markdown"}\n要求：\n1. 各环节的分钟数加起来必须正好等于 ' +
    o.mins +
    '；\n2. 每个环节要具体到提什么问题、举什么例子，不说空话；\n3. 例题、练习的答案必须正确，自己验算一遍；\n4. 公式写成 $…$ 包起来的 LaTeX，JSON 里的反斜杠写两个；换行用 \\n。'
  );
}
function prepAiParse(txt, mins) {
  var j = parseAIJSON(txt, true);
  if (Array.isArray(j)) j = j[0];
  if (!j || typeof j !== 'object') return null;
  var out = [];
  if (Array.isArray(j.segs)) {
    var segs = j.segs
      .map(function (g) {
        g = g || {};
        return {
          id: uid('sg'),
          n: String(g.n || g.name || '').slice(0, 20),
          m: Math.max(1, Math.round(+g.m || +g.min || 5)),
          t: [String(g.t || ''), g.s ? '学生：' + g.s : ''].filter(Boolean).join('\n'),
        };
      })
      .filter(function (g) {
        return g.n;
      });
    if (segs.length) {
      var sum = 0;
      segs.forEach(function (g) {
        sum += g.m;
      });
      if (sum !== mins) segs[segs.length - 1].m = Math.max(1, segs[segs.length - 1].m + mins - sum);
      out.push({ k: 'segs', v: segs });
    }
  }
  var notes = j.notes;
  if (!notes && j.design && typeof j.design === 'object')
    notes = PP_OLD.filter(function (f) {
      return j.design[f[0]];
    })
      .map(function (f) {
        return '【' + f[1] + '】\n' + j.design[f[0]];
      })
      .join('\n\n');
  if (notes && String(notes).trim()) out.push({ k: 'notes', v: String(notes).trim() });
  if (j.handout && String(j.handout).trim())
    out.push({ k: 'handout', v: String(j.handout), a: String(j.answer || '') });
  return out.length ? out : null;
}
function prepAI(o) {
  kbGen({
    title: 'AI 写教案 · ' + esc(o.title),
    desc: 'AI 出的是一稿，勾选要用的部分。目标、重难点请对照课标和教材自己把关。',
    sys:
      '你是一名经验丰富的中国' +
      qLevel() +
      ownName() +
      '老师，也是备课组长，正在帮同事备一节课。要求：符合课程标准和现行教材，环节安排切实可行、时间合理，不说套话；不涉及任何真实的学生信息。本学科的规矩：' +
      SUBJ[o.sub].rule,
    prompt: prepAiPrompt(o),
    max: 10000,
    parse: function (t) {
      return prepAiParse(t, o.mins);
    },
    item: function (x) {
      if (x.k === 'segs')
        return (
          '<b>课堂时间安排</b><div class="pp-aip d-flex flex-column">' +
          x.v
            .map(function (g) {
              return '<div><em>' + esc(g.n) + ' · ' + g.m + ' 分钟</em>' + prepRich(g.t) + '</div>';
            })
            .join('') +
          '</div>'
        );
      if (x.k === 'notes') return '<b>教学要点</b><div class="pp-aip d-flex flex-column"><div>' + prepRich(x.v) + '</div></div>';
      return (
        '<b>讲义' +
        (x.a ? '（带答案）' : '') +
        '</b><div class="pp-aip d-flex flex-column pp-md overflow-auto" style="max-height:220px">' +
        prepMd(x.v) +
        '</div>'
      );
    },
    doneText: '用这些',
    back: o.make
      ? function () {
          prepNewModal({ ai: 1, title: o.title, kind: o.kind });
        }
      : null,
    done: function (l) {
      var p = o.p || o.make();
      l.forEach(function (x) {
        if (x.k === 'notes') p.notes = x.v;
        else if (x.k === 'segs') p.segs = x.v;
        else {
          p.handout = x.v;
          if (x.a) p.answer = x.a;
        }
      });
      prepTouch(p);
      PP.open = {};
      UI.go('prep', { id: p.id });
      UI.toast('已经放进教案里了，请检查');
    },
  });
}
UI.act['pp-ai'] = function () {
  var p = prepCur();
  if (
    !needAI('AI 写教案', false, function () {
      UI.act['pp-ai']();
    })
  )
    return;
  UI.modal({
    title: 'AI 写教案',
    body:
      '<div class="field"><label>要求和素材（选填）</label><textarea class="form-control" id="ppA2" style="min-height:120px" placeholder="学生的基础、想突出的重点、打算用的活动；也可以把教材原文、课标要求贴进来" autofocus></textarea></div>' +
      (p.notes.trim()
        ? '<div class="hint">已经写好的教学要点会一起交给 AI，让它照着往下写；生成以后可以只挑没写的部分用。</div>'
        : ''),
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="pp-ai-go">' +
      ICON.spark +
      '开始写</button>',
  });
};
UI.act['pp-ai-go'] = function () {
  var p = prepCur(),
    ask = $('#ppA2').value.trim();
  prepAI({
    p: p,
    title: p.title,
    kind: p.kind,
    mins: p.mins,
    sub: p.sub,
    ask: ask,
    cur: p.notes.trim().slice(0, 2000),
  });
};

export { prepById };
