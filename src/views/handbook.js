import { records as collections } from '../stores/collections.js';
import { KB } from './knowledge-state.js';
import { ICON, UI, copyText, stuAva, downloadFile } from '../components/shell.js';
import { esc, $, fmtMD, deepClone, todayStr, $$, uid } from '../utils/common.js';
import {
  kwDocs,
  kwCat,
  kwTermStart,
  kwCats,
  kwUpcoming,
  kwDueInfo,
  kwPlans,
  kwLogs,
  KW_TALK,
  KW_VISIT,
  kwRecs,
  kwItemsOf,
  kwStore,
  kwHay,
  kwKind,
  kwSteps,
  KW_DTS,
  kwItem,
  kwText,
  kwAddCat,
  KW_KINDS,
  kwNormItem,
  kwLogLabels,
  kwLogCover,
  kwLogFull,
  kwLog,
  kwLogText,
  KW_WAYS,
  kwNormLog,
  KW_RKS,
  kwDateText,
  KW_LVS,
  kwDate,
  kwUnpack,
  kwPack,
  kwFromAI,
  kwContext,
  kwRecContext,
  kwTermContext,
} from '../stores/handbook.js';
import { hrCls } from '../stores/homeroom.js';
import { clsById, stuNm, stuNmH, stuById, clsOfStu, allStudents, curCls, byNo } from '../stores/classes.js';
import { ART } from '../components/art.js';
import { S, save } from '../stores/session.js';
import { IMG, shrinkImage } from '../services/images.js';
import { kbMd, kbRich } from './knowledge.js';
import {
  exportWord,
  hrStudentContext,
  hrClassContext,
  startChat,
  chatById,
  AIP,
  renderThread,
} from './assistant.js';
import { kbSplit, kbCard, kbNode, kbNormCard, kbPathText, KB_TYPES } from '../stores/knowledge.js';
import { clsColor } from '../stores/schema.js';
import { recChanged } from './profiles.js';
import { needAI, printDoc } from './questions.js';
import { Mask, studentContext, AIC } from '../services/assistant.js';
import { kbGen, kbReadDoc, kbPick } from './knowledge-tools.js';
import { parseAIJSON } from '../services/question-parser.js';
import { kwStarterPack } from '../data/handbook.js';
import { mathPlain } from '../utils/math.js';
/* =========================================================
   知识库 · 工作手册（页面）：教学以外的事
   左边：全部资料 / 近期要办 / 收藏 ｜ 谈心谈话、家访记录、计划总结、我的成果 ｜ 资料的分类
   右边：选中那一栏的内容。数据层在 kwcore.js
   ========================================================= */
KB.W = { cur: 'all', q: '', open: {}, lc: null, lr: 'term', none: false, ry: 0, rk: '' }; // lc：谈话、家访看哪个班（null 还没选过：有班主任班就先看班主任班）
var KW_VIEWS = {
  all: ['folder', '全部资料'],
  due: ['clock', '近期要办'],
  star: ['star', '收藏'],
  talk: ['chat', '谈心谈话'],
  visit: ['home', '家访记录'],
  plan: ['doc', '计划总结'],
  rec: ['medal', '我的成果'],
  none: ['folder', '未分类'],
};
function kwDescHTML() {
  return '教学以外的事：谈话和家访记录、计划总结，评优、职称、比赛的资料，自己的成果';
}
function kwHeadHTML() {
  return (
    '<button class="btn btn-light" data-act="kw-digest">' +
    ICON.spark +
    'AI 整理通知</button><button class="btn btn-light" data-act="kw-ai">' +
    ICON.send2 +
    '交给 AI 写</button><button class="btn btn-primary" data-act="kw-new">' +
    ICON.plus +
    '新建<span class="kb-chev">' +
    ICON.chevron +
    '</span></button>'
  );
}
function kwBarHTML() {
  return (
    '<span class="grow"></span><div class="search kb-csearch">' +
    ICON.search +
    '<input placeholder="搜工作手册" value="' +
    esc(KB.W.q) +
    '" data-inp="kw-q" autocomplete="off"></div>'
  );
}
function kwUncat() {
  return kwDocs().filter(function (x) {
    return !kwCat(x.cid);
  });
}
function kwCur() {
  var W = KB.W;
  if (!KW_VIEWS[W.cur] && !kwCat(W.cur)) W.cur = 'all';
  if (W.cur === 'none' && !kwUncat().length) W.cur = 'all';
  if (W.lc === null) W.lc = hrCls() ? hrCls().id : '';
  if (W.lc && !clsById(W.lc)) W.lc = '';
  return W.cur;
}
function kwSince() {
  return KB.W.lr === 'term' ? kwTermStart() : '';
}
function kwViewHTML() {
  kwCur();
  return (
    '<div class="kb-layout kw-layout"><div class="kb-side card kw-side" id="kwSide">' +
    kwSideHTML() +
    '</div><div class="kb-main" id="kwMain">' +
    kwMainHTML() +
    '</div></div>'
  );
}
/* 重画，保持页面的滚动位置 */
function kwDraw() {
  if (UI.page !== 'kb' || KB.view !== 'work') return;
  var pg = $('.kb-page'),
    s = pg ? pg.scrollTop : 0,
    sd = $('#kwSide'),
    mn = $('#kwMain');
  kwCur();
  if (!sd || !mn) {
    UI.go('kb');
  } else {
    sd.innerHTML = kwSideHTML();
    mn.innerHTML = kwMainHTML();
  }
  var pg2 = $('.kb-page');
  if (pg2) pg2.scrollTop = s;
}
function kwGo(cur) {
  KB.view = 'work';
  KB.W.cur = cur;
  KB.W.q = '';
  if (UI.page === 'kb' && $('#kwSide')) {
    var qi = $('[data-inp="kw-q"]');
    if (qi) qi.value = '';
    kwDraw();
    var pg = $('.kb-page');
    if (pg) pg.scrollTop = 0;
  } else UI.go('kb');
}

/* ---------- 左边 ---------- */
function kwSideHTML() {
  var W = KB.W,
    docs = kwDocs(),
    cats = kwCats(),
    cn = {},
    due = kwUpcoming(),
    late = due.filter(function (x) {
      return kwDueInfo(x).d <= 3;
    }).length,
    un = kwUncat().length,
    since = kwTermStart();
  docs.forEach(function (x) {
    cn[x.cid] = (cn[x.cid] || 0) + 1;
  });
  function row(id, n, extra) {
    var v = KW_VIEWS[id];
    return (
      '<button class="kw-nav d-flex align-items-center gap-2 w-100 text-start' +
      (W.cur === id && !W.q.trim() ? ' on' : '') +
      '" data-act="kw-go" data-v="' +
      id +
      '">' +
      ICON[v[0]] +
      '<span class="t">' +
      v[1] +
      '</span>' +
      (extra || '') +
      '<span class="n num">' +
      (n || '') +
      '</span></button>'
    );
  }
  var h =
    row('all', docs.length) +
    row('due', due.length, late ? '<i class="kw-hot fw-semibold d-grid" title="3 天内到期或已经过期">' + late + '</i>' : '') +
    row(
      'star',
      docs.filter(function (x) {
        return x.star;
      }).length +
        kwPlans().filter(function (x) {
          return x.star;
        }).length,
    ) +
    '<div class="kw-nav-t d-flex align-items-center">记录和文稿</div>' +
    row('talk', kwLogs(KW_TALK, { since: since }).length) +
    row('visit', kwLogs(KW_VISIT, { since: since }).length) +
    row('plan', kwPlans().length) +
    row('rec', kwRecs(0).length) +
    '<div class="kw-nav-t d-flex align-items-center">资料<span class="grow"></span><button class="kw-nav-add d-grid" data-act="kw-cat-new" title="新建分类" aria-label="新建分类">' +
    ICON.plus +
    '</button></div>';
  h += cats
    .map(function (c) {
      return (
        '<div class="kw-nav-r d-flex align-items-center pe-1' +
        (W.cur === c.id && !W.q.trim() ? ' on' : '') +
        '"><button class="kw-nav d-flex align-items-center gap-2 w-100 text-start" data-act="kw-go" data-v="' +
        c.id +
        '" title="' +
        esc(c.memo || c.name) +
        '">' +
        ICON.folder +
        '<span class="t">' +
        esc(c.name) +
        '</span><span class="n num">' +
        (cn[c.id] || '') +
        '</span></button><button class="kb-more d-grid" data-act="kw-cat-menu" data-id="' +
        c.id +
        '" aria-label="更多操作">' +
        ICON.more +
        '</button></div>'
      );
    })
    .join('');
  if (un) h += row('none', un);
  if (!cats.length)
    h +=
      '<div class="kw-nav-empty">还没有资料。<button class="lnk" data-act="kw-starter">载入常用资料</button>，或者点上面的 + 自己建分类</div>';
  return (
    '<div class="kw-navs d-flex flex-column scroll">' +
    h +
    '</div><div class="kb-side-f d-flex align-items-center"><button class="btn btn-xs btn-ghost" data-act="kw-starter" title="评优评先、职称、比赛、班主任工作等 8 个分类的清单、流程和模板">' +
    ICON.inbox +
    '常用资料</button><span class="grow"></span>' +
    '<label class="btn btn-xs btn-ghost" title="导入同事发来的资料包">导入<input type="file" accept=".json" hidden data-chg="kw-imp"></label><button class="btn btn-xs btn-ghost" data-act="kw-exp" data-id="" title="把全部资料存成一个文件，发给同事">导出</button></div>'
  );
}
UI.act['kw-go'] = function (el) {
  kwGo(el.getAttribute('data-v'));
};
UI.inp['kw-q'] = function (el) {
  KB.W.q = el.value;
  clearTimeout(KB.W.t);
  KB.W.t = setTimeout(kwDraw, 200);
};

/* ---------- 右边 ---------- */
function kwMainHTML() {
  var W = KB.W,
    cur = kwCur();
  if (W.q.trim()) return kwSearchHTML();
  if (cur === 'talk' || cur === 'visit') return kwLogsHTML(cur === 'visit' ? KW_VISIT : KW_TALK);
  if (cur === 'plan') return kwPlansHTML();
  if (cur === 'rec') return kwRecsHTML();
  var docs = kwDocs(),
    cats = kwCats(),
    h = '';
  if (cur === 'all') {
    if (!docs.length) return kwWelcomeHTML();
    h = kwTitleHTML('全部资料', docs.length + ' 条 · ' + cats.length + ' 个分类', '');
    cats.forEach(function (c) {
      var l = kwItemsOf(c.id);
      if (l.length) h += kwGroupHTML(c.name, l, c.id);
    });
    var un = kwUncat();
    if (un.length) h += kwGroupHTML('未分类', un, 'none');
    return h;
  }
  if (cur === 'due') {
    var due = kwUpcoming(),
      done = kwDocs()
        .filter(function (x) {
          return x.due && x.done;
        })
        .sort(function (a, b) {
          return b.due.localeCompare(a.due);
        });
    h = kwTitleHTML(
      '近期要办',
      due.length ? due.length + ' 件事有截止日期，按日期排' : '给资料填上「截止日期」，快到期的会排在这里',
      '',
    );
    if (!due.length && !done.length)
      return (
        h +
        '<div class="card"><div class="empty">现在没有要赶的事。<br>评优、比赛、交材料这类有期限的事，新建或编辑资料时填上截止日期；收到通知可以用「AI 整理通知」，日期会自动带出来。</div></div>'
      );
    if (due.length)
      h +=
        '<div class="card kw-list">' +
        due
          .map(function (x) {
            return kwRowHTML(x, { cat: true });
          })
          .join('') +
        '</div>';
    if (done.length)
      h +=
        '<div class="kw-grp-t d-flex align-items-center gap-2 fw-semibold">已经办完的<span class="num">' +
        done.length +
        '</span></div><div class="card kw-list">' +
        done
          .slice(0, 30)
          .map(function (x) {
            return kwRowHTML(x, { cat: true });
          })
          .join('') +
        '</div>';
    return h;
  }
  if (cur === 'star') {
    var st = docs
      .filter(function (x) {
        return x.star;
      })
      .concat(
        kwPlans().filter(function (x) {
          return x.star;
        }),
      );
    h = kwTitleHTML('收藏', st.length ? st.length + ' 条' : '', '');
    return (
      h +
      (st.length
        ? '<div class="card kw-list">' +
          st
            .map(function (x) {
              return kwRowHTML(x, { cat: true });
            })
            .join('') +
          '</div>'
        : '<div class="card"><div class="empty">常用的资料点一下星标，就会排在这里</div></div>')
    );
  }
  if (cur === 'none') {
    var l0 = kwUncat();
    return (
      kwTitleHTML('未分类', l0.length + ' 条 · 原来的分类被删掉了，可以移到别的分类里', '') +
      '<div class="card kw-list">' +
      l0
        .map(function (x) {
          return kwRowHTML(x);
        })
        .join('') +
      '</div>'
    );
  }
  var c = kwCat(cur),
    list = kwItemsOf(c.id);
  h = kwTitleHTML(
    esc(c.name),
    (list.length ? list.length + ' 条' : '还没有内容') + (c.memo ? ' · ' + esc(c.memo) : ''),
    '<button class="btn btn-sm btn-light" data-act="kw-print" data-id="' +
      c.id +
      '"' +
      (list.length ? '' : ' disabled') +
      '>' +
      ICON.print +
      '打印</button><button class="btn btn-sm btn-light btn-icon" data-act="kw-cat-menu" data-id="' +
      c.id +
      '" aria-label="更多操作">' +
      ICON.more +
      '</button>',
  );
  if (!list.length)
    return (
      h +
      '<div class="card"><div class="empty">这个分类还是空的。点右上角「新建」写一条，或者把收到的通知交给「AI 整理通知」，拆成要点、清单和时间节点。</div></div>'
    );
  return (
    h +
    '<div class="card kw-list">' +
    list
      .map(function (x) {
        return kwRowHTML(x);
      })
      .join('') +
    '</div>'
  );
}
function kwTitleHTML(name, sub, btns) {
  return (
    '<div class="kw-title d-flex align-items-center gap-2 flex-wrap"><div><h2>' +
    name +
    '</h2>' +
    (sub ? '<div class="muted">' + sub + '</div>' : '') +
    '</div><span class="grow"></span>' +
    (btns || '') +
    '</div>'
  );
}
function kwGroupHTML(name, list, id) {
  return (
    '<div class="kw-grp-t d-flex align-items-center gap-2 fw-semibold"><button class="lnk-quiet fw-semibold" data-act="kw-go" data-v="' +
    id +
    '">' +
    esc(name) +
    '</button><span class="num">' +
    list.length +
    '</span></div><div class="card kw-list">' +
    list
      .map(function (x) {
        return kwRowHTML(x);
      })
      .join('') +
    '</div>'
  );
}
function kwWelcomeHTML() {
  return (
    '<div class="card"><div class="empty q-empty">' +
    ART.teacherAvatar(S.settings.teacher, 72, false) +
    '<div class="wb-subtitle">教学以外的事，放在这里</div>谈心谈话、家访、计划总结这些要写的东西，评优评先、职称、比赛、行政事务这些要查的东西：' +
    '<div class="q-ways d-grid kb-ways"><button data-act="kw-starter"><b>' +
    ICON.inbox +
    '载入常用资料</b>评优评先、职称评审、教学比赛、班主任工作等 8 个分类，20 多条清单、流程和模板，拿来就能改</button>' +
    '<button data-act="kw-digest"><b>' +
    ICON.spark +
    'AI 整理一份通知</b>把评优、比赛、培训的通知贴进来，拆成要点、材料清单和时间节点</button>' +
    '<button data-act="kw-log-new" data-t="talk"><b>' +
    ICON.chat +
    '写一条谈话记录</b>选学生、记几个要点，AI 整理成规范的谈心谈话记录，学期末一起打印</button>' +
    '<button data-act="kw-rec-new"><b>' +
    ICON.medal +
    '记一项成果</b>荣誉、比赛、公开课、论文、课题随手记，评优、评职称填表时直接用</button></div>' +
    '<div class="mt-2">同事分享了资料包？<label class="lnk">导入资料包（.json）<input type="file" accept=".json" hidden data-chg="kw-imp"></label></div></div></div>'
  );
}
function kwSearchHTML() {
  var q = KB.W.q.trim().toLowerCase(),
    all = kwStore().work,
    docs = all.filter(function (x) {
      return x.kind !== 'rec' && kwHay(x).indexOf(q) >= 0;
    }),
    recs = all.filter(function (x) {
      return x.kind === 'rec' && kwHay(x).indexOf(q) >= 0;
    });
  var logs = kwLogs(KW_TALK, { q: q }).concat(kwLogs(KW_VISIT, { q: q })),
    n = docs.length + recs.length + logs.length;
  var h = kwTitleHTML(
    '搜「' + esc(KB.W.q.trim()) + '」',
    n ? '找到 ' + n + ' 条' : '',
    '<button class="btn btn-sm btn-light" data-act="kw-q-clear">清除搜索</button>',
  );
  if (!n)
    return (
      h +
      '<div class="card"><div class="empty">没有搜到。资料的标题、内容、清单项，成果的名称和单位，谈话、家访记录里的学生姓名和内容都会搜</div></div>'
    );
  if (docs.length)
    h +=
      '<div class="card kw-list">' +
      docs
        .slice(0, 60)
        .map(function (x) {
          return kwRowHTML(x, { cat: true });
        })
        .join('') +
      '</div>';
  if (logs.length)
    h +=
      '<div class="kw-grp-t d-flex align-items-center gap-2 fw-semibold">谈话和家访记录<span class="num">' +
      logs.length +
      '</span></div><div class="card kw-list">' +
      logs
        .slice(0, 40)
        .map(function (r) {
          return kwLogRowHTML(r, true);
        })
        .join('') +
      '</div>';
  if (recs.length)
    h +=
      '<div class="kw-grp-t d-flex align-items-center gap-2 fw-semibold">我的成果<span class="num">' +
      recs.length +
      '</span></div>' +
      kwRecTableHTML(recs);
  return h;
}
UI.act['kw-q-clear'] = function () {
  KB.W.q = '';
  var qi = $('[data-inp="kw-q"]');
  if (qi) qi.value = '';
  kwDraw();
};

/* ---------- 一条资料：收起来是一行，点开看内容 ---------- */
function kwDueTag(x) {
  var d = kwDueInfo(x);
  return d
    ? '<span class="kw-due d-inline-flex align-items-center gap-1 ' +
        d.tone +
        '" title="截止 ' +
        x.due +
        '">' +
        ICON.clock +
        fmtMD(x.due) +
        ' · ' +
        d.text +
        '</span>'
    : '';
}
function kwRowHTML(x, o) {
  o = o || {};
  var K = kwKind(x.kind),
    open = !!KB.W.open[x.id],
    meta = '',
    c = o.cat ? kwCat(x.cid) : null;
  if (x.kind === 'list') {
    var on = x.items.filter(function (i) {
      return i.on;
    }).length;
    meta +=
      '<span class="kw-prog d-inline-flex align-items-center' +
      (on && on === x.items.length ? ' all' : '') +
      '"><i><em style="width:' +
      (x.items.length ? Math.round((on / x.items.length) * 100) : 0) +
      '%"></em></i>' +
      on +
      ' / ' +
      x.items.length +
      '</span>';
  }
  if (x.kind === 'flow') meta += '<span class="muted">' + kwSteps(x.body).steps.length + ' 步</span>';
  if (x.kind === 'doc')
    meta +=
      '<span class="muted">' +
      (x.dt ? KW_DTS[x.dt] + (x.term ? ' · ' + esc(x.term) : '') : x.body.length + ' 字') +
      '</span>';
  if (c) meta += '<span class="muted">' + esc(c.name) + '</span>';
  else if (o.cat && x.dt) meta += '<span class="muted">计划总结</span>';
  return (
    '<div class="kw-row' +
    (open ? ' open' : '') +
    (x.done ? ' done' : '') +
    '" data-id="' +
    x.id +
    '"><div class="kw-row-h d-flex align-items-center"><button class="kw-row-t d-flex align-items-center text-start" data-act="kw-open" data-id="' +
    x.id +
    '" aria-expanded="' +
    open +
    '"><span class="kw-kind d-inline-flex align-items-center text-nowrap" style="--c:' +
    K.c +
    '">' +
    K.t +
    '</span><b>' +
    esc(x.title || '（没有标题）') +
    '</b></button>' +
    '<span class="kw-meta d-flex align-items-center text-nowrap">' +
    meta +
    kwDueTag(x) +
    '</span><button class="kb-ic d-grid' +
    (x.star ? ' on' : '') +
    '" data-act="kw-star" data-id="' +
    x.id +
    '" title="' +
    (x.star ? '取消收藏' : '收藏') +
    '" aria-label="收藏">' +
    ICON.star +
    '</button>' +
    '<button class="kw-caret d-grid" data-act="kw-open" data-id="' +
    x.id +
    '" aria-label="展开或收起">' +
    ICON.chevron +
    '</button></div>' +
    (open ? '<div class="kw-row-b">' + kwBodyHTML(x) + kwActsHTML(x) + '</div>' : '') +
    '</div>'
  );
}
function kwBodyHTML(x) {
  var h = '',
    u = x.img ? IMG.url(x.img) : '';
  if (x.kind === 'flow') {
    var f = kwSteps(x.body);
    h +=
      '<ol class="kw-steps">' +
      f.steps
        .map(function (s) {
          return '<li><b>' + esc(s.t) + '</b>' + (s.d ? '<span>' + esc(s.d) + '</span>' : '') + '</li>';
        })
        .join('') +
      '</ol>' +
      (f.notes.length ? '<div class="kw-note mt-2">' + f.notes.map(esc).join('<br>') + '</div>' : '');
  } else if (x.kind === 'list') {
    h +=
      (x.body
        ? '<div class="kw-note mt-2" style="margin:0 0 8px">' + esc(x.body).replace(/\n/g, '<br>') + '</div>'
        : '') +
      '<div class="kw-checks d-flex flex-column">' +
      x.items
        .map(function (it, i) {
          return (
            '<label class="kw-chk d-flex align-items-start' +
            (it.on ? ' on' : '') +
            '"><input type="checkbox" data-chg="kw-tick" data-id="' +
            x.id +
            '" data-i="' +
            i +
            '"' +
            (it.on ? ' checked' : '') +
            '><span>' +
            esc(it.t) +
            '</span></label>'
          );
        })
        .join('') +
      '</div>';
  } else if (x.kind === 'tpl') h += '<div class="kw-tpl">' + esc(x.body) + '</div>';
  else if (x.kind === 'doc') h += '<div class="md kw-md">' + kbMd(x.body) + '</div>';
  else h += '<div class="kw-text">' + kbRich(x.body) + '</div>';
  if (u) h += '<img class="kb-card-img mt-2" src="' + u + '" alt="配图" data-act="kw-img" data-id="' + x.id + '">';
  var foot = '';
  if (x.url)
    foot +=
      '<a class="lnk" href="' +
      esc(x.url) +
      '" target="_blank" rel="noopener noreferrer">' +
      ICON.link +
      '打开相关链接</a>';
  x.tags.forEach(function (t) {
    foot += '<span class="badge gray">' + esc(t) + '</span>';
  });
  if (x.src) foot += '<span class="muted">' + esc(x.src) + '</span>';
  return h + (foot ? '<div class="kb-card-f d-flex flex-wrap align-items-center">' + foot + '</div>' : '');
}
function kwActsHTML(x) {
  var h =
    '<div class="kw-acts d-flex align-items-center flex-wrap"><button class="btn btn-xs btn-light" data-act="kw-edit" data-id="' +
    x.id +
    '">' +
    ICON.edit +
    '编辑</button><button class="btn btn-xs btn-light" data-act="kw-copy" data-id="' +
    x.id +
    '">' +
    ICON.copy +
    '复制</button>';
  if (x.kind === 'doc')
    h +=
      '<button class="btn btn-xs btn-light" data-act="kw-word" data-id="' +
      x.id +
      '">' +
      ICON.doc +
      '导出 Word</button>';
  h +=
    '<button class="btn btn-xs btn-light" data-act="kw-print1" data-id="' +
    x.id +
    '">' +
    ICON.print +
    '打印</button><button class="btn btn-xs btn-light" data-act="kw-ai" data-id="' +
    x.id +
    '">' +
    ICON.send2 +
    '交给 AI 写</button>';
  if (
    x.kind === 'list' &&
    x.items.some(function (i) {
      return i.on;
    })
  )
    h +=
      '<button class="btn btn-xs btn-ghost" data-act="kw-reset" data-id="' +
      x.id +
      '" title="把打的勾全部去掉，下次接着用">全部重置</button>';
  if (x.due)
    h +=
      '<button class="btn btn-xs ' +
      (x.done ? 'btn-ghost' : 'btn-light') +
      '" data-act="kw-done" data-id="' +
      x.id +
      '">' +
      ICON.check +
      (x.done ? '改回没办完' : '办完了') +
      '</button>';
  return (
    h +
    '<span class="grow"></span><button class="btn btn-xs btn-ghost" data-act="kw-move" data-id="' +
    x.id +
    '">移到别的分类</button><button class="btn btn-xs btn-ghost" data-act="kw-del" data-id="' +
    x.id +
    '" style="color:var(--red)">删除</button></div>'
  );
}
UI.act['kw-open'] = function (el) {
  var id = el.getAttribute('data-id'),
    x = kwItem(id);
  if (!x) return;
  if (KB.W.open[id]) delete KB.W.open[id];
  else KB.W.open[id] = 1;
  var r = el.closest('.kw-row');
  if (r) r.outerHTML = kwRowHTML(x, { cat: KB.W.cur === 'due' || KB.W.cur === 'star' || !!KB.W.q.trim() });
};
UI.act['kw-star'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (!x) return;
  x.star = x.star ? 0 : 1;
  save();
  kwDraw();
};
UI.act['kw-img'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (x && IMG.url(x.img)) UI.lightbox(IMG.url(x.img), x.title || '');
};
UI.chg['kw-tick'] = function (el) {
  var x = kwItem(el.getAttribute('data-id')),
    it = x && x.items && x.items[+el.getAttribute('data-i')];
  if (!it) return;
  it.on = el.checked ? 1 : 0;
  x.ut = Date.now();
  save();
  var lab = el.closest('.kw-chk');
  if (lab) lab.classList.toggle('on', el.checked);
  var row = el.closest('.kw-row'),
    pg = row && row.querySelector('.kw-prog'),
    on = x.items.filter(function (i) {
      return i.on;
    }).length;
  if (pg) {
    pg.classList.toggle('all', on === x.items.length);
    pg.innerHTML =
      '<i><em style="width:' +
      Math.round((on / x.items.length) * 100) +
      '%"></em></i>' +
      on +
      ' / ' +
      x.items.length;
  }
  if (on === x.items.length && x.due && !x.done) UI.toast('清单都打勾了。这件事办完的话，点一下「办完了」');
};
UI.act['kw-reset'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (!x || !x.items) return;
  x.items.forEach(function (i) {
    i.on = 0;
  });
  save();
  kwDraw();
};
UI.act['kw-done'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (!x) return;
  if (x.done) delete x.done;
  else x.done = 1;
  x.ut = Date.now();
  save();
  kwDraw();
};
UI.act['kw-copy'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (x) copyText(x.kind === 'tpl' ? x.body : kwText(x));
};
UI.act['kw-word'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (x) exportWord(x.title || '文稿', x.body);
};
UI.act['kw-del'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (!x) return;
  UI.confirm(
    '删除这条' + kwKind(x.kind).t,
    '「' + esc(x.title || x.body.slice(0, 30)) + '」<br>删掉以后找不回来。',
    '删除',
    function () {
      S.kb.work = S.kb.work.filter(function (y) {
        return y !== x;
      });
      delete KB.W.open[x.id];
      save();
      IMG.gc();
      kwDraw();
    },
    true,
  );
};
UI.act['kw-move'] = function (el) {
  var x = kwItem(el.getAttribute('data-id')),
    r = el.getBoundingClientRect();
  if (!x) return;
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">移到哪个分类</div><div class="menu">' +
      (kwCats()
        .map(function (c) {
          return (
            '<button data-act="kw-move-to" data-id="' +
            x.id +
            '" data-c="' +
            c.id +
            '"' +
            (c.id === x.cid ? ' disabled' : '') +
            '>' +
            ICON.folder +
            esc(c.name) +
            '</button>'
          );
        })
        .join('') || '<div class="muted p-2">还没有分类</div>') +
      '</div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
};
UI.act['kw-move-to'] = function (el) {
  var x = kwItem(el.getAttribute('data-id')),
    c = kwCat(el.getAttribute('data-c'));
  UI.closePop();
  if (!x || !c) return;
  x.cid = c.id;
  delete x.dt;
  x.ut = Date.now();
  save();
  kwDraw();
  UI.toast('已移到「' + c.name + '」');
};

/* ---------- 分类 ---------- */
UI.act['kw-cat-new'] = function () {
  kwCatEdit(null);
};
function kwCatEdit(c) {
  UI.modal({
    title: c ? '修改分类' : '新建分类',
    cls: 'kw-cat-modal',
    body:
      '<div class="field"><label>名称<span class="req">*</span></label><input class="form-control" id="kwcName" maxlength="20" value="' +
      esc(c ? c.name : '') +
      '" placeholder="如：评优评先、教学比赛、党团工作、工会活动" data-key="kw-cat-save" autofocus></div>' +
      '<div class="field"><label>说明</label><input class="form-control" id="kwcMemo" maxlength="80" value="' +
      esc(c ? c.memo : '') +
      '" placeholder="选填，这个分类放什么" data-key="kw-cat-save"></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kw-cat-save" data-id="' +
      (c ? c.id : '') +
      '">保存</button>',
  });
}
UI.key['kw-cat-save'] = function (el, e) {
  if (e.key === 'Enter' && !e.isComposing) UI.act['kw-cat-save']($('[data-act="kw-cat-save"]'));
};
UI.act['kw-cat-save'] = function (el) {
  var id = el.getAttribute('data-id'),
    c = id ? kwCat(id) : null,
    name = $('#kwcName').value.replace(/\s+/g, ' ').trim().slice(0, 20),
    memo = $('#kwcMemo').value.trim().slice(0, 80);
  if (!name) {
    $('#kwcName').focus();
    return;
  }
  var same = kwStore().wcats.filter(function (x) {
    return x.name === name && x !== c;
  })[0];
  if (same) {
    UI.toast('已经有一个叫「' + name + '」的分类了');
    return;
  }
  if (c) {
    c.name = name;
    c.memo = memo;
  } else {
    c = kwAddCat(name, memo);
    KB.W.cur = c.id;
  }
  save();
  UI.closeModal();
  kwDraw();
};
UI.act['kw-cat-menu'] = function (el) {
  var c = kwCat(el.getAttribute('data-id')),
    r = el.getBoundingClientRect();
  if (!c) return;
  var cats = kwCats(),
    i = cats.indexOf(c);
  UI.pop(
    '<div class="menu"><button data-act="kw-cat-edit" data-id="' +
      c.id +
      '">' +
      ICON.edit +
      '改名、改说明</button><button data-act="kw-cat-shift" data-id="' +
      c.id +
      '" data-d="-1"' +
      (i > 0 ? '' : ' disabled') +
      '>' +
      ICON.arrowUp +
      '上移</button><button data-act="kw-cat-shift" data-id="' +
      c.id +
      '" data-d="1"' +
      (i < cats.length - 1 ? '' : ' disabled') +
      '>' +
      ICON.arrowDown +
      '下移</button>' +
      '<button data-act="kw-exp" data-id="' +
      c.id +
      '">' +
      ICON.send2 +
      '导出这个分类（发给同事）</button><hr><button data-act="kw-cat-del" data-id="' +
      c.id +
      '" style="color:var(--red)">' +
      ICON.trash +
      '删除分类</button></div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
};
UI.act['kw-cat-edit'] = function (el) {
  UI.closePop();
  kwCatEdit(kwCat(el.getAttribute('data-id')));
};
UI.act['kw-cat-shift'] = function (el) {
  var cats = kwCats(),
    c = kwCat(el.getAttribute('data-id')),
    i = cats.indexOf(c),
    j = i + +el.getAttribute('data-d');
  UI.closePop();
  if (i < 0 || j < 0 || j >= cats.length) return;
  cats.splice(i, 1);
  cats.splice(j, 0, c);
  cats.forEach(function (x, k) {
    x.ord = k + 1;
  });
  save();
  kwDraw();
};
UI.act['kw-cat-del'] = function (el) {
  var c = kwCat(el.getAttribute('data-id'));
  UI.closePop();
  if (!c) return;
  var n = kwItemsOf(c.id).length;
  UI.confirm(
    '删除分类「' + esc(c.name) + '」',
    n
      ? '里面的 ' + n + ' 条资料会一起删掉，找不回来。<br>只想换个地方放的话，先把资料「移到别的分类」。'
      : '这个分类是空的，可以放心删。',
    '删除',
    function () {
      S.kb.work = S.kb.work.filter(function (x) {
        return x.kind === 'rec' || x.dt || x.cid !== c.id;
      });
      S.kb.wcats = S.kb.wcats.filter(function (x) {
        return x !== c;
      });
      if (KB.W.cur === c.id) KB.W.cur = 'all';
      save();
      IMG.gc();
      kwDraw();
    },
    true,
  );
};

/* ---------- 新建 / 编辑一条资料 ---------- */
var KE = null;
var KW_PH = {
  note: [
    '内容',
    '一行一条，行首加「- 」排成圆点。\n如：\n- 评选范围：在编在岗、教龄满 3 年的教师\n- 名额：每校 2 人\n- 申报截止：6 月 20 日',
  ],
  flow: [
    '步骤（一行一步）',
    '一行写一步，写成「环节：要做的事」。\n如：\n个人申报：填申报表，交教研组长\n学校推荐：述职、民主测评、公示 5 个工作日\n「注：」开头的行会排在最后，当作备注',
  ],
  list: [
    '清单（一行一项）',
    '一行一项，存进来以后可以逐项打勾。\n如：\n申报表一式三份，签字盖章\n近三年年度考核表复印件\n2 寸证件照（蓝底）电子版',
  ],
  tpl: ['模板内容', '常用的稿子、提纲、说法，留着空让以后填。'],
  doc: ['正文', '成篇的文字。支持简单的 Markdown：# 标题、- 列表、**加粗**、| 表格 |'],
};
UI.act['kw-new'] = function (el) {
  var r = el.getBoundingClientRect();
  UI.pop(
    '<div class="menu">' +
      KW_KINDS.map(function (k) {
        return (
          '<button data-act="kw-new-kind" data-k="' +
          k.id +
          '"><i class="kb-tdot rounded-circle" style="background:' +
          k.c +
          '"></i><span><b>' +
          k.t +
          '</b><small>' +
          k.d +
          '</small></span></button>'
        );
      }).join('') +
      '<hr><button data-act="kw-log-new" data-t="talk">' +
      ICON.chat +
      '谈心谈话记录</button><button data-act="kw-log-new" data-t="visit">' +
      ICON.home +
      '家访记录</button><button data-act="kw-plan-new" data-t="sum">' +
      ICON.doc +
      '计划 / 总结</button><button data-act="kw-rec-new">' +
      ICON.medal +
      '一项成果</button></div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
  var p = $('#pop');
  if (p) p.classList.add('kw-new-pop');
};
UI.act['kw-new-kind'] = function (el) {
  UI.closePop();
  kwEdit(null, { kind: el.getAttribute('data-k') });
};
UI.act['kw-plan-new'] = function (el) {
  UI.closePop();
  kwEdit(null, { kind: 'doc', dt: el.getAttribute('data-t') || 'sum' });
};
UI.act['kw-edit'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (x) {
    if (x.kind === 'rec') kwRecEdit(x);
    else kwEdit(x);
  }
};
function kwEdit(x, pre) {
  pre = pre || {};
  var cur = kwCur(),
    cats = kwCats();
  KE = x
    ? { x: deepClone(x), isNew: false }
    : {
        isNew: true,
        x: kwNormItem({
          kind: pre.kind || 'note',
          cid: pre.cid || (kwCat(cur) ? cur : cats[0] ? cats[0].id : ''),
          dt: pre.dt,
          title: pre.title || '',
          body: pre.body || '',
          src: pre.src || '',
          term: pre.dt ? S.settings.term || '' : '',
        }),
      };
  KE.items = (KE.x.items || [])
    .map(function (i) {
      return i.t;
    })
    .join('\n');
  KE.plan = !!KE.x.dt || !!pre.dt;
  if (KE.isNew && pre.dt && !KE.x.dt) KE.x.dt = pre.dt;
  UI.modal({
    title: KE.isNew ? (KE.plan ? '新建计划 / 总结' : '新建资料') : '编辑',
    wide: true,
    body: '<div id="keBody"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ke-save">保存</button>',
    noFocus: !KE.isNew,
  });
  renderKE();
}
function renderKE() {
  var el = $('#keBody');
  if (!el || !KE) return;
  var x = KE.x,
    P = KW_PH[x.kind] || KW_PH.note,
    cats = kwCats(),
    h = '';
  if (KE.plan)
    h +=
      '<div class="row2"><div class="field"><label>类型</label><div class="seg light">' +
      [
        ['plan', '计划'],
        ['sum', '总结'],
      ]
        .map(function (d) {
          return (
            '<button type="button" class="' +
            (x.dt === d[0] ? 'on' : '') +
            '" data-act="ke-dt" data-v="' +
            d[0] +
            '">' +
            d[1] +
            '</button>'
          );
        })
        .join('') +
      '</div></div>' +
      '<div class="field"><label>学期</label><input class="form-control" data-inp="ke-f" data-k="term" value="' +
      esc(x.term || '') +
      '" placeholder="如：本学期"></div></div>';
  else
    h +=
      '<div class="field"><label>类型</label><div class="chips kc-types kw-kinds">' +
      KW_KINDS.map(function (k) {
        return (
          '<button type="button" class="' +
          (x.kind === k.id ? 'on' : '') +
          '" data-act="ke-kind" data-v="' +
          k.id +
          '" title="' +
          esc(k.d) +
          '"><i class="kb-tdot rounded-circle" style="background:' +
          k.c +
          '"></i>' +
          k.t +
          '</button>'
        );
      }).join('') +
      '</div><div class="hint">' +
      kwKind(x.kind).d +
      '</div></div>';
  h +=
    '<div class="' +
    (KE.plan ? '' : 'row2') +
    '"><div class="field"><label>标题<span class="req">*</span></label><input class="form-control" id="keTitle" data-inp="ke-f" data-k="title" maxlength="80" value="' +
    esc(x.title) +
    '" placeholder="' +
    (KE.plan ? '如：本学期班主任工作小结' : '如：区优秀班主任年度评选') +
    '"' +
    (KE.isNew ? ' autofocus' : '') +
    '></div>' +
    (KE.plan
      ? ''
      : '<div class="field"><label>放在哪个分类</label><select class="form-select" data-chg="ke-cat">' +
        cats
          .map(function (c) {
            return (
              '<option value="' +
              c.id +
              '"' +
              (x.cid === c.id ? ' selected' : '') +
              '>' +
              esc(c.name) +
              '</option>'
            );
          })
          .join('') +
        '<option value="+"' +
        (!cats.length ? ' selected' : '') +
        '>＋ 新建分类…</option></select></div>') +
    '</div>';
  if (!KE.plan && (KE.newCat !== undefined || !cats.length))
    h +=
      '<div class="field"><label>新分类的名称<span class="req">*</span></label><input class="form-control" id="keCat" data-inp="ke-newcat" maxlength="20" value="' +
      esc(KE.newCat || '') +
      '" placeholder="如：评优评先"></div>';
  if (x.kind === 'list')
    h +=
      '<div class="field"><label>' +
      P[0] +
      '<span class="req">*</span></label><textarea class="form-control" id="keItems" data-inp="ke-items" style="min-height:190px" placeholder="' +
      esc(P[1]) +
      '">' +
      esc(KE.items) +
      '</textarea></div><div class="field"><label>说明</label><input class="form-control" data-inp="ke-f" data-k="body" value="' +
      esc(x.body) +
      '" placeholder="选填，如：以当年的通知为准"></div>';
  else
    h +=
      '<div class="field"><label>' +
      P[0] +
      '<span class="req">*</span></label><textarea class="form-control" id="keText" data-inp="ke-f" data-k="body" style="min-height:' +
      (x.kind === 'doc' ? 320 : 210) +
      'px" placeholder="' +
      esc(P[1]) +
      '">' +
      esc(x.body) +
      '</textarea></div>';
  if (!KE.plan)
    h +=
      '<div class="row3 kw-row3"><div class="field"><label>截止日期</label><input class="form-control" type="date" data-inp="ke-f" data-k="due" value="' +
      esc(x.due || '') +
      '"><div class="hint">选填。填了会出现在「近期要办」</div></div>' +
      '<div class="field"><label>相关链接</label><input class="form-control" data-inp="ke-f" data-k="url" value="' +
      esc(x.url || '') +
      '" placeholder="选填，如申报系统的网址"></div>' +
      '<div class="field"><label>标签</label><input class="form-control" data-inp="ke-f" data-k="tags" value="' +
      esc(x.tags.join('、')) +
      '" placeholder="选填，用顿号隔开"></div></div>';
  el.innerHTML = h;
}
UI.inp['ke-f'] = function (el) {
  var k = el.getAttribute('data-k');
  KE.x[k] = k === 'tags' ? kbSplit(el.value).slice(0, 8) : el.value;
};
UI.inp['ke-items'] = function (el) {
  KE.items = el.value;
};
UI.inp['ke-newcat'] = function (el) {
  KE.newCat = el.value;
};
UI.act['ke-kind'] = function (el) {
  var k = el.getAttribute('data-v'),
    x = KE.x;
  if (k === x.kind) return;
  if (x.kind === 'list' && !x.body.trim()) x.body = KE.items;
  else if (k === 'list' && !KE.items.trim()) {
    KE.items = x.body;
    x.body = '';
  } // 清单和别的类型互换时，把写好的内容带过去
  x.kind = k;
  renderKE();
};
UI.act['ke-dt'] = function (el) {
  KE.x.dt = el.getAttribute('data-v');
  renderKE();
};
UI.chg['ke-cat'] = function (el) {
  if (el.value === '+') {
    KE.newCat = KE.newCat || '';
    renderKE();
    var i = $('#keCat');
    if (i) i.focus();
  } else {
    KE.x.cid = el.value;
    if (KE.newCat !== undefined) {
      delete KE.newCat;
      renderKE();
    }
  }
};
UI.act['ke-save'] = function () {
  var x = KE.x,
    was = KE.isNew ? null : kwItem(x.id);
  x.title = String(x.title || '').trim();
  if (!x.title) {
    $('#keTitle').focus();
    UI.toast('写一个标题');
    return;
  }
  if (x.kind === 'list') {
    if (!KE.items.trim()) {
      $('#keItems').focus();
      UI.toast('清单里至少写一项');
      return;
    }
  } else if (!String(x.body || '').trim()) {
    $('#keText').focus();
    UI.toast('内容还是空的');
    return;
  }
  if (x.url && !/^https?:\/\//i.test(String(x.url).trim())) {
    if (/^[\w-]+(\.[\w-]+)+/.test(String(x.url).trim())) x.url = 'https://' + String(x.url).trim();
    else {
      UI.toast('相关链接要填完整的网址，以 http:// 或 https:// 开头');
      return;
    }
  }
  if (!KE.plan) {
    if (KE.newCat !== undefined || !kwCat(x.cid)) {
      var c = kwAddCat(KE.newCat);
      if (!c) {
        var ci = $('#keCat');
        if (ci) ci.focus();
        UI.toast('给新分类起个名字');
        return;
      }
      x.cid = c.id;
    }
    delete x.dt;
    delete x.term;
  } else {
    x.kind = 'doc';
    x.cid = '';
  }
  if (x.kind === 'list') {
    // 原来打过勾的，文字没变就保留
    var on = {};
    if (was && was.items)
      was.items.forEach(function (i) {
        if (i.on) on[i.t] = 1;
      });
    x.items = KE.items.split('\n').map(function (t) {
      return { t: t };
    });
  } else delete x.items;
  var o = kwNormItem(Object.assign({}, x, { ut: Date.now() }));
  if (o.items)
    o.items.forEach(function (i) {
      if (on[i.t]) i.on = 1;
    });
  if (x.kind === 'list' && !o.items.length) {
    UI.toast('清单里至少写一项');
    return;
  }
  if (was) {
    if (was.done && o.due) o.done = 1;
    S.kb.work[S.kb.work.indexOf(was)] = o;
  } else {
    S.kb.work.push(o);
  }
  KB.W.open[o.id] = 1;
  KB.W.q = '';
  KB.W.cur = o.dt ? 'plan' : (KB.W.cur === 'due' || KB.W.cur === 'star') && was ? KB.W.cur : o.cid;
  save();
  UI.closeModal();
  KB.view = 'work';
  if (UI.page === 'kb') kwDraw();
  else UI.go('kb');
  UI.toast('已保存');
};

/* =========================================================
   谈心谈话、家访记录：数据是学生档案里的成长记录（S.records），这里可以写全、统计、打印
   ========================================================= */
function kwLogKey(type) {
  return type === KW_VISIT ? 'visit' : 'talk';
}
function kwLogsHTML(type) {
  var W = KB.W,
    L = kwLogLabels(type),
    since = kwSince(),
    list = kwLogs(type, { cid: W.lc, since: since }),
    cv = kwLogCover(type, W.lc, since),
    hr = hrCls();
  var h = kwTitleHTML(
    type === KW_VISIT ? '家访记录' : '谈心谈话',
    (W.lr === 'term' ? '本学期 ' : '') +
      cv.n +
      ' 次 · ' +
      (type === KW_VISIT ? '走访了 ' : '谈过 ') +
      cv.stu +
      ' / ' +
      cv.total +
      ' 名同学' +
      (type === KW_VISIT ? '的家庭' : ''),
    '<button class="btn btn-sm btn-light" data-act="kw-log-print" data-t="' +
      kwLogKey(type) +
      '"' +
      (list.length ? '' : ' disabled') +
      '>' +
      ICON.print +
      '打印记录表</button><button class="btn btn-sm btn-light" data-act="kw-log-word" data-t="' +
      kwLogKey(type) +
      '"' +
      (list.length ? '' : ' disabled') +
      '>' +
      ICON.doc +
      '导出 Word</button><button class="btn btn-sm btn-primary" data-act="kw-log-new" data-t="' +
      kwLogKey(type) +
      '">' +
      ICON.plus +
      '写一条</button>',
  );
  h +=
    '<div class="kw-logbar d-flex align-items-center flex-wrap"><div class="chips sm"><button class="' +
    (!W.lc ? 'on' : '') +
    '" data-act="kw-log-cls" data-c="">全部班级</button>' +
    S.classes
      .map(function (c) {
        return (
          '<button class="' +
          (W.lc === c.id ? 'on' : '') +
          '" data-act="kw-log-cls" data-c="' +
          c.id +
          '"><i class="cdot" style="background:' +
          clsColor(c) +
          '"></i>' +
          esc(c.name) +
          (hr && hr.id === c.id ? '<i class="hr-flag fw-bold" style="margin-left:4px">班</i>' : '') +
          '</button>'
        );
      })
      .join('') +
    '</div><span class="grow"></span>' +
    '<div class="seg light sm">' +
    [
      ['term', '本学期'],
      ['all', '全部'],
    ]
      .map(function (x) {
        return (
          '<button class="' +
          (W.lr === x[0] ? 'on' : '') +
          '" data-act="kw-log-range" data-v="' +
          x[0] +
          '">' +
          x[1] +
          '</button>'
        );
      })
      .join('') +
    '</div></div>';
  // 覆盖面：还有谁没谈过（没访过）
  if (cv.total)
    h +=
      '<div class="card kw-cover"><div class="kw-cover-h d-flex align-items-center"><div class="kw-cover-bar"><i style="width:' +
      Math.round((cv.stu / cv.total) * 100) +
      '%"></i></div><b class="num">' +
      Math.round((cv.stu / cv.total) * 100) +
      '%</b><span class="muted">' +
      (cv.none.length
        ? (W.lr === 'term' ? '这学期' : '') +
          '还有 ' +
          cv.none.length +
          ' 名同学' +
          (type === KW_VISIT ? '没有家访过' : '没有谈过话')
        : '每位同学都' + (type === KW_VISIT ? '家访过了' : '谈过话了')) +
      '</span><span class="grow"></span>' +
      (cv.none.length
        ? '<button class="btn btn-xs btn-ghost" data-act="kw-log-none">' +
          (W.none ? '收起名单' : '看看是谁') +
          '</button>'
        : '') +
      '</div>' +
      (W.none && cv.none.length
        ? '<div class="kw-cover-l d-flex flex-wrap">' +
          cv.none
            .slice(0, 120)
            .map(function (s) {
              return (
                '<button data-act="kw-log-new" data-t="' +
                kwLogKey(type) +
                '" data-sid="' +
                s.id +
                '" title="给 ' +
                esc(stuNm(s)) +
                ' 写一条">' +
                stuNmH(s) +
                '</button>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '</div>';
  if (!list.length)
    return (
      h +
      '<div class="card"><div class="empty">' +
      (W.lr === 'term' ? '这学期' : '') +
      '还没有' +
      L.name +
      '。<br>点「写一条」，选学生、记几个要点，AI 可以帮你整理成规范的记录；学生档案里随手记的「' +
      type +
      '」也会出现在这里。</div></div>'
    );
  return (
    h +
    '<div class="card kw-list">' +
    list
      .map(function (r) {
        return kwLogRowHTML(r);
      })
      .join('') +
    '</div>'
  );
}
function kwLogRowHTML(r, withType) {
  var s = stuById(r.sid),
    c = clsOfStu(r.sid),
    open = !!KB.W.open[r.id],
    L = kwLogLabels(r.type),
    full = kwLogFull(r);
  var h =
    '<div class="kw-row kw-log' +
    (open ? ' open' : '') +
    '" data-id="' +
    r.id +
    '"><div class="kw-row-h d-flex align-items-center"><button class="kw-row-t d-flex align-items-center text-start" data-act="kw-log-open" data-id="' +
    r.id +
    '" aria-expanded="' +
    open +
    '"><span class="kw-date num">' +
    esc(r.date.slice(5).replace('-', '/')) +
    '</span>' +
    stuAva(s, 24) +
    '<b class="nm">' +
    stuNmH(s) +
    '</b>' +
    (withType
      ? '<span class="kw-kind d-inline-flex align-items-center text-nowrap" style="--c:' +
        (r.type === KW_VISIT ? '#e58a00' : '#2f7ff0') +
        '">' +
        esc(r.type) +
        '</span>'
      : '') +
    '<span class="kw-sum">' +
    esc(r.topic || r.text) +
    '</span></button>' +
    '<span class="kw-meta d-flex align-items-center text-nowrap">' +
    (KB.W.lc ? '' : '<span class="muted">' + esc(c ? c.name : '') + '</span>') +
    (r.type === KW_VISIT && r.way ? '<span class="muted">' + esc(r.way) + '</span>' : '') +
    (full ? '' : '<span class="badge gray" title="只有一句话，可以点开补全">随手记</span>') +
    '</span>' +
    '<button class="kw-caret d-grid" data-act="kw-log-open" data-id="' +
    r.id +
    '" aria-label="展开或收起">' +
    ICON.chevron +
    '</button></div>';
  if (open) {
    h +=
      '<div class="kw-row-b"><dl class="kw-dl d-grid">' +
      (r.type === KW_VISIT
        ? r.way
          ? '<dt>方式</dt><dd>' + esc(r.way) + (r.whom ? '　·　对象：' + esc(r.whom) : '') + '</dd>'
          : ''
        : r.place
          ? '<dt>地点</dt><dd>' + esc(r.place) + '</dd>'
          : '') +
      (r.topic ? '<dt>' + L.topic + '</dt><dd>' + esc(r.topic) + '</dd>' : '') +
      '<dt>' +
      L.text +
      '</dt><dd>' +
      esc(r.text).replace(/\n/g, '<br>') +
      '</dd>' +
      (r.fb ? '<dt>' + L.fb + '</dt><dd>' + esc(r.fb).replace(/\n/g, '<br>') + '</dd>' : '') +
      (r.next ? '<dt>' + L.next + '</dt><dd>' + esc(r.next).replace(/\n/g, '<br>') + '</dd>' : '') +
      '</dl>' +
      '<div class="kw-acts d-flex align-items-center flex-wrap"><button class="btn btn-xs btn-light" data-act="kw-log-edit" data-id="' +
      r.id +
      '">' +
      ICON.edit +
      (full ? '编辑' : '补全这条记录') +
      '</button><button class="btn btn-xs btn-light" data-act="kw-log-copy" data-id="' +
      r.id +
      '">' +
      ICON.copy +
      '复制</button>' +
      '<button class="btn btn-xs btn-light" data-act="open-stu" data-sid="' +
      r.sid +
      '">' +
      ICON.users +
      '看学生档案</button><span class="grow"></span><button class="btn btn-xs btn-ghost" data-act="kw-log-del" data-id="' +
      r.id +
      '" style="color:var(--red)">删除</button></div></div>';
  }
  return h + '</div>';
}
UI.act['kw-log-open'] = function (el) {
  var id = el.getAttribute('data-id'),
    r = kwLog(id),
    row = el.closest('.kw-row');
  if (!r || !row) return;
  if (KB.W.open[id]) delete KB.W.open[id];
  else KB.W.open[id] = 1;
  row.outerHTML = kwLogRowHTML(r, !!KB.W.q.trim());
};
UI.act['kw-log-cls'] = function (el) {
  KB.W.lc = el.getAttribute('data-c');
  kwDraw();
};
UI.act['kw-log-range'] = function (el) {
  KB.W.lr = el.getAttribute('data-v');
  kwDraw();
};
UI.act['kw-log-none'] = function () {
  KB.W.none = !KB.W.none;
  kwDraw();
};
UI.act['kw-log-copy'] = function (el) {
  var r = kwLog(el.getAttribute('data-id'));
  if (r) copyText(kwLogText(r));
};
UI.act['kw-log-del'] = function (el) {
  var r = kwLog(el.getAttribute('data-id')),
    s = r && stuById(r.sid);
  if (!r) return;
  UI.confirm(
    '删除这条' + kwLogLabels(r.type).name,
    esc(r.date) + ' · ' + esc(s ? stuNm(s) : '') + '<br>学生档案里的这条成长记录也会一起删掉。',
    '删除',
    function () {
      collections.records.removeWhere((x) => x === r);
      save();
      kwDraw();
    },
    true,
  );
};

/* 写一条 / 补全一条 */
var KL = null;
UI.act['kw-log-new'] = function (el) {
  UI.closePop();
  if (el.getAttribute('data-from') !== 'stu') UI.closeDrawer(); // 从学生档案里点的：档案留着，写完回到档案
  var type = el.getAttribute('data-t') === 'visit' ? KW_VISIT : KW_TALK,
    sid = el.getAttribute('data-sid') || '';
  if (!allStudents().length) {
    UI.toast('先到「学生名单」里录入学生');
    return;
  }
  kwLogEdit(null, type, sid);
};
UI.act['kw-log-edit'] = function (el) {
  var r = kwLog(el.getAttribute('data-id'));
  if (r) kwLogEdit(r);
};
function kwLogEdit(r, type, sid) {
  var hr = hrCls(),
    s0 = sid ? stuById(sid) : null,
    c0 = s0 ? clsOfStu(sid) : KB.W.lc ? clsById(KB.W.lc) : hr || curCls() || S.classes[0];
  KL = r
    ? { r: deepClone(r), isNew: false, cid: clsOfStu(r.sid).id, notes: '' }
    : {
        isNew: true,
        cid: c0.id,
        notes: '',
        r: {
          id: '',
          sid: sid || '',
          type: type,
          date: todayStr(),
          text: '',
          topic: '',
          place: type === KW_TALK ? '办公室' : '',
          way: type === KW_VISIT ? KW_WAYS[0] : '',
          whom: '',
          fb: '',
          next: '',
        },
      };
  kwLogModal();
}
function kwLogModal() {
  var r = KL.r,
    L = kwLogLabels(r.type);
  UI.modal({
    title: (KL.isNew ? '写一条' : '编辑') + L.name,
    wide: true,
    body: '<div id="klBody"></div>',
    foot:
      '<span class="muted" id="klTip" style="margin-right:auto;font-size:12.5px"></span><button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-light" data-act="kl-ai">' +
      ICON.spark +
      'AI 整理成记录</button><button class="btn btn-primary" data-act="kl-save">保存</button>',
    noFocus: true,
    onClose: function () {},
  });
  renderKL();
}
function renderKL() {
  var el = $('#klBody');
  if (!el || !KL) return;
  var r = KL.r,
    L = kwLogLabels(r.type),
    visit = r.type === KW_VISIT,
    c = clsById(KL.cid) || S.classes[0],
    stus = c ? c.students.slice().sort(byNo) : [];
  var h =
    '<div class="row3 kw-row3"><div class="field"><label>班级</label><select class="form-select" data-chg="kl-cls">' +
    S.classes
      .map(function (x) {
        return (
          '<option value="' +
          x.id +
          '"' +
          (x.id === KL.cid ? ' selected' : '') +
          '>' +
          esc(x.name) +
          '</option>'
        );
      })
      .join('') +
    '</select></div>' +
    '<div class="field"><label>学生<span class="req">*</span></label><select class="form-select" id="klSid" data-chg="kl-f" data-k="sid"><option value="">选一位同学</option>' +
    stus
      .map(function (s) {
        return (
          '<option value="' +
          s.id +
          '"' +
          (s.id === r.sid ? ' selected' : '') +
          '>' +
          esc(stuNm(s)) +
          (s.no ? '　' + esc(s.no) : '') +
          '</option>'
        );
      })
      .join('') +
    '</select></div>' +
    '<div class="field"><label>日期</label><input class="form-control" type="date" data-inp="kl-f" data-k="date" value="' +
    esc(r.date) +
    '"></div></div>';
  if (visit)
    h +=
      '<div class="row2"><div class="field"><label>家访方式</label><div class="chips sm" id="klWay">' +
      KW_WAYS.map(function (w) {
        return (
          '<button type="button" class="' +
          (r.way === w ? 'on' : '') +
          '" data-act="kl-way" data-v="' +
          w +
          '">' +
          w +
          '</button>'
        );
      }).join('') +
      '</div></div>' +
      '<div class="field"><label>家访对象</label><input class="form-control" data-inp="kl-f" data-k="whom" value="' +
      esc(r.whom || '') +
      '" placeholder="如：母亲、父亲、爷爷奶奶" list="klWhom"><datalist id="klWhom"><option>母亲</option><option>父亲</option><option>父母</option><option>爷爷奶奶</option><option>外公外婆</option></datalist></div></div>';
  else
    h +=
      '<div class="field"><label>地点</label><input class="form-control" data-inp="kl-f" data-k="place" value="' +
      esc(r.place || '') +
      '" placeholder="如：办公室、教室、操场" list="klPlace"><datalist id="klPlace"><option>办公室</option><option>教室</option><option>走廊</option><option>操场</option><option>谈心角</option></datalist></div>';
  h +=
    '<div class="field"><label>' +
    L.topic +
    '</label><input class="form-control" id="klTopic" data-inp="kl-f" data-k="topic" value="' +
    esc(r.topic || '') +
    '" placeholder="' +
    (visit ? '如：期中考试退步明显，了解在家的学习情况' : '如：最近上课走神，作业拖欠') +
    '"></div>';
  h +=
    '<div class="field kw-ai-notes"><label>' +
    ICON.spark +
    '想让 AI 帮忙整理的话，在这里记几个要点</label><textarea class="form-control" id="klNotes" data-inp="kl-notes" style="min-height:64px" placeholder="' +
    (visit
      ? '几个关键词就行，如：妈妈说回家先玩手机；爸爸常出差；约好晚上 9 点前交手机；每周五我发一次在校情况'
      : '几个关键词就行，如：承认晚上玩手机到很晚；和同桌闹了矛盾；答应本周按时交作业；我每天课后看一眼他的作业') +
    '">' +
    esc(KL.notes) +
    '</textarea><div class="hint">写完点下面的「AI 整理成记录」，会结合这位同学的档案，把下面三栏填好，你再改。不用 AI 的话直接填下面三栏。</div></div>';
  h +=
    '<div class="field"><label>' +
    L.text +
    '<span class="req">*</span></label><textarea class="form-control" id="klText" data-inp="kl-f" data-k="text" style="min-height:110px" placeholder="' +
    (visit ? '向家长反馈了什么，家长反映了什么' : '老师说了什么，学生怎么回应') +
    '">' +
    esc(r.text || '') +
    '</textarea></div>' +
    '<div class="row2"><div class="field"><label>' +
    L.fb +
    '</label><textarea class="form-control" data-inp="kl-f" data-k="fb" style="min-height:76px">' +
    esc(r.fb || '') +
    '</textarea></div><div class="field"><label>' +
    L.next +
    '</label><textarea class="form-control" data-inp="kl-f" data-k="next" style="min-height:76px" placeholder="谁、什么时候、做什么">' +
    esc(r.next || '') +
    '</textarea></div></div>';
  el.innerHTML = h;
}
UI.inp['kl-f'] = function (el) {
  KL.r[el.getAttribute('data-k')] = el.value;
};
UI.chg['kl-f'] = function (el) {
  KL.r[el.getAttribute('data-k')] = el.value;
};
UI.inp['kl-notes'] = function (el) {
  KL.notes = el.value;
};
UI.chg['kl-cls'] = function (el) {
  KL.cid = el.value;
  KL.r.sid = '';
  renderKL();
};
UI.act['kl-way'] = function (el) {
  KL.r.way = el.getAttribute('data-v');
  $$('#klWay button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['kl-save'] = function () {
  var r = KL.r,
    s = stuById(r.sid);
  if (!s) {
    $('#klSid').focus();
    UI.toast('选一位同学');
    return;
  }
  if (!String(r.text || '').trim()) {
    if (String(KL.notes || '').trim())
      r.text = KL.notes.trim(); // 只记了要点没整理的：要点就当内容存下来
    else if (String(r.topic || '').trim()) r.text = r.topic.trim();
    else {
      $('#klText').focus();
      UI.toast('内容还是空的');
      return;
    }
  }
  var o = kwNormLog(r),
    was = KL.isNew ? null : kwLog(r.id);
  if (was) S.records[S.records.indexOf(was)] = o;
  else collections.records.add(o);
  if (UI.drawerSid) {
    save();
    UI.closeModal();
    KL = null;
    recChanged(o.sid);
    UI.toast('已保存，工作手册的' + kwLogLabels(o.type).name + '里也能看到');
    return;
  } // 在学生档案里写的：回到档案
  KB.W.open[o.id] = 1;
  KB.W.cur = kwLogKey(o.type);
  KB.W.q = '';
  KB.W.lr = o.date >= kwTermStart() ? KB.W.lr : 'all';
  if (KB.W.lc && KB.W.lc !== clsOfStu(o.sid).id) KB.W.lc = '';
  save();
  UI.closeModal();
  KB.view = 'work';
  KL = null;
  if (UI.page === 'kb') kwDraw();
  else UI.go('kb');
  UI.toast('已保存，' + stuNm(s) + ' 的学生档案里也能看到');
};
/* AI 把要点整理成规范的记录：只根据老师给的要点和档案里的事实写 */
UI.act['kl-ai'] = function () {
  var r = KL.r,
    s = stuById(r.sid),
    L = kwLogLabels(r.type),
    visit = r.type === KW_VISIT,
    keep = KL;
  if (!s) {
    $('#klSid').focus();
    UI.toast('先选一位同学');
    return;
  }
  if (!String(KL.notes || '').trim() && !String(r.topic || '').trim() && !String(r.text || '').trim()) {
    $('#klNotes').focus();
    UI.toast('先记几个要点，AI 才知道写什么');
    return;
  }
  if (
    !needAI('AI 整理' + L.name, false, function () {
      KL = keep;
      kwLogModal();
      UI.act['kl-ai']();
    })
  )
    return;
  var c = clsOfStu(s.id),
    spec = visit
      ? '{"topic":"家访目的，一句话","text":"交流内容：先写向家长反馈的在校表现，再写家长反映的在家情况，150–250 字","fb":"家长的意见和建议，一两句话","next":"达成的共识和后续跟进：两三条，写清谁、什么时候、做什么"}'
      : '{"topic":"谈话缘由，一句话","text":"谈话内容：按先后顺序写清老师说了什么、学生怎么回应，150–250 字","fb":"学生的表现和态度，一两句话","next":"后续跟进：两三条，写清谁、什么时候、做什么"}';
  var prompt = Mask.apply(
    '请把下面这次' +
      L.verb +
      '整理成一份' +
      L.name +
      '。\n学生：' +
      stuNm(s) +
      '（' +
      c.name +
      '）　时间：' +
      r.date +
      (visit
        ? '　方式：' + (r.way || '') + (r.whom ? '　对象：' + r.whom : '')
        : '　地点：' + (r.place || '')) +
      '\n' +
      (r.topic ? L.topic + '：' + r.topic + '\n' : '') +
      (KL.notes.trim() ? '老师记的要点：' + KL.notes.trim() + '\n' : '') +
      (String(r.text || '').trim() ? '老师已经写的内容（在它的基础上整理）：' + r.text.trim() + '\n' : '') +
      '\n' +
      (hrCls() && hrCls().id === c.id ? hrStudentContext(s) : studentContext(s)) +
      '\n只输出一个 JSON 对象，不要任何解释：' +
      spec,
  );
  kbGen({
    title: 'AI 整理' + L.name,
    max: 2000,
    doneText: '用这份记录',
    back: function () {
      KL = keep;
      kwLogModal();
    },
    sys:
      '你是一名有经验的中小学班主任，正在帮同事把一次' +
      L.verb +
      '整理成规范的书面记录。只根据老师给的要点和学生档案里的事实来写：要点里没有的对话、承诺和细节不要编；语气平实、客观，写事实，不拔高，不给学生贴标签；用第三人称（「老师」「该生」或学生的称呼）。',
    prompt: prompt,
    parse: function (txt) {
      var j = parseAIJSON(txt);
      if (Array.isArray(j)) j = j[0];
      if (!j || typeof j !== 'object') return null;
      var o = {};
      ['topic', 'text', 'fb', 'next'].forEach(function (k) {
        var v = j[k];
        if (Array.isArray(v)) v = v.join('\n');
        o[k] = Mask.restore(String(v || '').trim(), s.id);
      });
      return o.text ? [o] : null;
    },
    list: function (l) {
      var o = l[0];
      return (
        '<dl class="kw-dl d-grid">' +
        [
          ['topic', L.topic],
          ['text', L.text],
          ['fb', L.fb],
          ['next', L.next],
        ]
          .map(function (k) {
            return o[k[0]] ? '<dt>' + k[1] + '</dt><dd>' + esc(o[k[0]]).replace(/\n/g, '<br>') + '</dd>' : '';
          })
          .join('') +
        '</dl>'
      );
    },
    done: function (l) {
      var o = l[0];
      KL = keep;
      ['topic', 'text', 'fb', 'next'].forEach(function (k) {
        if (o[k]) KL.r[k] = o[k];
      });
      kwLogModal();
      var t = $('#klTip');
      if (t) t.textContent = 'AI 填好了下面几栏，看一遍再保存';
    },
  });
  KL = keep;
};
/* 记录表：一条一张表，学校检查班主任手册时可以直接交 */
var KW_FORM_CSS =
  '.kwf{page-break-inside:avoid;margin:0 0 22px}.kwf h2{font-size:17px;text-align:center;margin:0 0 8px;font-family:"PingFang SC","Microsoft YaHei",sans-serif}.kwf table{width:100%;border-collapse:collapse;table-layout:fixed}.kwf td,.kwf th{border:1px solid #333;padding:7px 9px;font-size:13.5px;line-height:1.75;vertical-align:top;text-align:left}.kwf th{width:13%;font-weight:600;background:#f4f4f2;text-align:center;vertical-align:middle}.kwf .tall{height:92px}.kwf .mid{height:58px}';
function kwLogFormHTML(list, type, word) {
  var L = kwLogLabels(type),
    visit = type === KW_VISIT,
    t = S.settings.teacher,
    br = function (v) {
      return esc(v || '').replace(/\n/g, '<br>');
    };
  return list
    .map(function (r) {
      var s = stuById(r.sid),
        c = clsOfStu(r.sid);
      return (
        '<div class="kwf"><h2>' +
        L.name +
        '表</h2><table' +
        (word ? ' border="1" cellspacing="0" cellpadding="6" width="100%"' : '') +
        '><tr><th>学生姓名</th><td>' +
        esc(s ? stuNm(s) : '') +
        '</td><th>班级</th><td>' +
        esc(c ? c.name : '') +
        '</td><th>' +
        (visit ? '家访' : '谈话') +
        '时间</th><td>' +
        esc(r.date) +
        '</td></tr>' +
        (visit
          ? '<tr><th>家访方式</th><td>' +
            esc(r.way || '') +
            '</td><th>家访对象</th><td>' +
            esc(r.whom || '') +
            '</td><th>家访教师</th><td>' +
            esc(t.name ? t.name + '老师' : '') +
            '</td></tr>'
          : '<tr><th>谈话地点</th><td>' +
            esc(r.place || '') +
            '</td><th>谈话教师</th><td colspan="3">' +
            esc(t.name ? t.name + '老师' : '') +
            '</td></tr>') +
        '<tr><th>' +
        L.topic +
        '</th><td colspan="5" class="mid">' +
        br(r.topic) +
        '</td></tr><tr><th>' +
        L.text +
        '</th><td colspan="5" class="tall">' +
        br(r.text) +
        '</td></tr>' +
        '<tr><th>' +
        (visit ? '家长意见和建议' : '学生表现和态度') +
        '</th><td colspan="5" class="mid">' +
        br(r.fb) +
        '</td></tr><tr><th>' +
        (visit ? '共识和后续跟进' : '后续跟进') +
        '</th><td colspan="5" class="mid">' +
        br(r.next) +
        '</td></tr></table></div>'
      );
    })
    .join('');
}
function kwLogListNow(key) {
  var type = key === 'visit' ? KW_VISIT : KW_TALK;
  return { type: type, list: kwLogs(type, { cid: KB.W.lc, since: kwSince() }).slice().reverse() };
}
UI.act['kw-log-print'] = function (el) {
  var d = kwLogListNow(el.getAttribute('data-t'));
  if (!d.list.length) return;
  printDoc(kwLogLabels(d.type).name, '<style>' + KW_FORM_CSS + '</style>' + kwLogFormHTML(d.list, d.type));
};
function kwWordFile(title, inner) {
  downloadFile(
    String(title).replace(/[\\\/:*?"<>|]/g, '_') + '.doc',
    '﻿<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' +
      esc(title) +
      '</title><style>body{font-family:"宋体",SimSun,"Songti SC",serif;font-size:12pt;line-height:1.7}h1{font-size:18pt;text-align:center}h2{font-size:15pt;text-align:center}h3{font-size:13pt}table{border-collapse:collapse;width:100%;margin:0 0 18pt}td,th{border:1px solid #333;padding:5pt 7pt;vertical-align:top}th{background:#f2f2f2;width:13%}</style></head><body>' +
      inner +
      '</body></html>',
    'application/msword',
  );
}
UI.act['kw-log-word'] = function (el) {
  var d = kwLogListNow(el.getAttribute('data-t'));
  if (!d.list.length) return;
  kwWordFile(
    kwLogLabels(d.type).name + (KB.W.lc ? '（' + clsById(KB.W.lc).name + '）' : ''),
    kwLogFormHTML(d.list, d.type, true),
  );
  UI.toast('已导出 ' + d.list.length + ' 条记录');
};

/* =========================================================
   计划总结
   ========================================================= */
function kwPlansHTML() {
  var list = kwPlans(),
    hr = hrCls();
  var h = kwTitleHTML(
    '计划总结',
    list.length
      ? list.length + ' 篇 · 班主任工作、教学工作的学期计划和总结'
      : '班主任工作、教学工作的学期计划和总结',
    '<button class="btn btn-sm btn-primary" data-act="kw-plan-new" data-t="sum">' +
      ICON.plus +
      '自己写一篇</button>',
  );
  h +=
    '<div class="kw-plan-ai d-grid mb-2">' +
    (hr
      ? '<button data-act="ai-tpl" data-tpl="hr-summary"><b>' +
        ICON.spark +
        '班主任工作总结 / 计划</b><span>用 ' +
        esc(hr.name) +
        ' 这学期的考勤、课堂点评、成绩，加上谈话、家访的记录来写</span></button>'
      : '') +
    '<button data-act="ai-tpl" data-tpl="summary"><b>' +
    ICON.spark +
    '教学工作总结 / 计划</b><span>用各班的教学进度、成绩和作业数据来写</span></button></div>' +
    '<div class="kw-plan-tip">AI 助手写好以后，点回复下面的「存进知识库」，那一篇就会存到这里，可以接着改、打印、导出 Word。</div>';
  if (!list.length)
    return (
      h +
      '<div class="card"><div class="empty">还没有计划和总结。<br>可以让 AI 根据工作台里这学期的数据先写一稿，也可以点「自己写一篇」把以前写好的贴进来存着，下学期照着改。</div></div>'
    );
  return (
    h +
    '<div class="card kw-list">' +
    list
      .map(function (x) {
        return kwRowHTML(x);
      })
      .join('') +
    '</div>'
  );
}

/* =========================================================
   我的成果：荣誉、比赛、公开课、论文、课题……评优、评职称填表时用
   ========================================================= */
function kwRecsHTML() {
  var W = KB.W,
    all = kwRecs(0),
    list = kwRecs(W.ry, W.rk),
    cnt = {};
  kwRecs(W.ry).forEach(function (x) {
    cnt[x.rk] = (cnt[x.rk] || 0) + 1;
  });
  if (W.rk && !cnt[W.rk]) {
    W.rk = '';
    list = kwRecs(W.ry, '');
  }
  var h = kwTitleHTML(
    '我的成果',
    all.length
      ? '一共 ' +
          all.length +
          ' 项' +
          (list.length !== all.length ? '，现在显示 ' + list.length + ' 项' : '') +
          ' · 评优、评职称填「主要业绩」时直接用'
      : '荣誉、比赛、公开课、论文、课题随手记，评优、评职称填表时直接用',
    '<button class="btn btn-sm btn-light" data-act="kw-rec-copy"' +
      (list.length ? '' : ' disabled') +
      ' title="复制成表格，可以直接粘贴到 Excel、Word">' +
      ICON.copy +
      '复制表格</button><button class="btn btn-sm btn-light" data-act="kw-rec-print"' +
      (list.length ? '' : ' disabled') +
      '>' +
      ICON.print +
      '打印</button><button class="btn btn-sm btn-light" data-act="kw-ai" data-rec="1"' +
      (list.length ? '' : ' disabled') +
      '>' +
      ICON.send2 +
      '用这些成果写材料</button><button class="btn btn-sm btn-primary" data-act="kw-rec-new">' +
      ICON.plus +
      '记一项</button>',
  );
  if (!all.length)
    return (
      h +
      '<div class="card"><div class="empty">还没有记录。<br>拿到证书、上完公开课、论文发表、课题结题，随手记一笔（可以拍一张证书的照片）。<br>到评优、评职称要填「近五年主要业绩」的时候，选好年份，复制表格就行。</div></div>'
    );
  h +=
    '<div class="kw-logbar d-flex align-items-center flex-wrap"><div class="chips sm"><button class="' +
    (!W.rk ? 'on' : '') +
    '" data-act="kw-rec-rk" data-v="">全部类别</button>' +
    KW_RKS.filter(function (k) {
      return cnt[k];
    })
      .map(function (k) {
        return (
          '<button class="' +
          (W.rk === k ? 'on' : '') +
          '" data-act="kw-rec-rk" data-v="' +
          k +
          '">' +
          k +
          ' <span class="num">' +
          cnt[k] +
          '</span></button>'
        );
      })
      .join('') +
    '</div><span class="grow"></span>' +
    '<div class="seg light sm">' +
    [
      [0, '全部'],
      [3, '近 3 年'],
      [5, '近 5 年'],
    ]
      .map(function (x) {
        return (
          '<button class="' +
          (W.ry === x[0] ? 'on' : '') +
          '" data-act="kw-rec-yrs" data-v="' +
          x[0] +
          '">' +
          x[1] +
          '</button>'
        );
      })
      .join('') +
    '</div></div>';
  return (
    h +
    (list.length
      ? kwRecTableHTML(list)
      : '<div class="card"><div class="empty">这个范围里没有成果</div></div>')
  );
}
function kwRecTableHTML(list) {
  return (
    '<div class="card kw-recs"><table class="table table-hover kw-rec-tbl w-100"><thead><tr><th style="width:104px">时间</th><th>名称</th><th style="width:92px">类别</th><th style="width:76px">级别</th><th style="width:110px">等级 / 名次</th><th>颁发单位</th><th style="width:74px"></th></tr></thead><tbody>' +
    list
      .map(function (x) {
        var u = x.img ? IMG.url(x.img) : '';
        return (
          '<tr data-id="' +
          x.id +
          '"><td class="num muted">' +
          esc(kwDateText(x.date) || '—') +
          '</td><td><b>' +
          esc(x.title) +
          '</b>' +
          (x.body ? '<div class="muted sm">' + esc(x.body) + '</div>' : '') +
          '</td><td>' +
          esc(x.rk) +
          '</td><td>' +
          (x.lv
            ? '<span class="badge lv' + x.lv + '">' + KW_LVS[x.lv] + '</span>'
            : '<span class="muted">—</span>') +
          '</td><td>' +
          esc(x.res || '') +
          '</td><td class="muted">' +
          esc(x.org || '') +
          '</td>' +
          '<td class="ops">' +
          (u
            ? '<button class="kb-ic d-grid on" data-act="kw-img" data-id="' +
              x.id +
              '" title="看证书照片" aria-label="看证书照片">' +
              ICON.img +
              '</button>'
            : '') +
          '<button class="kb-ic d-grid on" data-act="kw-edit" data-id="' +
          x.id +
          '" title="编辑" aria-label="编辑">' +
          ICON.edit +
          '</button><button class="kb-ic d-grid on" data-act="kw-del" data-id="' +
          x.id +
          '" title="删除" aria-label="删除">' +
          ICON.trash +
          '</button></td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div>'
  );
}
UI.act['kw-rec-rk'] = function (el) {
  KB.W.rk = el.getAttribute('data-v');
  kwDraw();
};
UI.act['kw-rec-yrs'] = function (el) {
  KB.W.ry = +el.getAttribute('data-v');
  kwDraw();
};
function kwRecRows(list) {
  return [['时间', '名称', '类别', '级别', '等级 / 名次', '颁发单位', '备注']].concat(
    list.map(function (x) {
      return [
        kwDateText(x.date),
        x.title,
        x.rk,
        KW_LVS[x.lv] || '',
        x.res || '',
        x.org || '',
        (x.body || '').replace(/\s*\n\s*/g, '；'),
      ];
    }),
  );
}
UI.act['kw-rec-copy'] = function () {
  var l = kwRecs(KB.W.ry, KB.W.rk);
  if (l.length)
    copyText(
      kwRecRows(l)
        .map(function (r) {
          return r
            .map(function (c) {
              return String(c).replace(/[\t\n]/g, ' ');
            })
            .join('\t');
        })
        .join('\n'),
    );
};
UI.act['kw-rec-print'] = function () {
  var l = kwRecs(KB.W.ry, KB.W.rk),
    t = S.settings.teacher;
  if (!l.length) return;
  printDoc(
    '个人成果一览',
    '<style>table.r{width:100%;border-collapse:collapse}table.r td,table.r th{border:1px solid #333;padding:6px 8px;font-size:13px;line-height:1.6;text-align:left;vertical-align:top}table.r th{background:#f4f4f2;white-space:nowrap}h1{font-size:20px;text-align:center;margin:0 0 4px}.sub{text-align:center;color:#555;font-size:13px;margin-bottom:12px}</style><h1>个人成果一览</h1><div class="sub">' +
      esc(
        (S.settings.school || '') +
          (t.name ? ' · ' + t.name : '') +
          (KB.W.ry ? ' · 近 ' + KB.W.ry + ' 年' : '') +
          (KB.W.rk ? ' · ' + KB.W.rk : ''),
      ) +
      '</div><table class="r">' +
      kwRecRows(l)
        .map(function (r, i) {
          return (
            '<tr>' +
            r
              .map(function (c) {
                return (i ? '<td>' : '<th>') + esc(c) + (i ? '</td>' : '</th>');
              })
              .join('') +
            '</tr>'
          );
        })
        .join('') +
      '</table>',
  );
};
var KR = null;
UI.act['kw-rec-new'] = function () {
  UI.closePop();
  kwRecEdit(null);
};
function kwRecEdit(x) {
  KR = x
    ? { x: deepClone(x), isNew: false }
    : {
        isNew: true,
        x: kwNormItem({ kind: 'rec', rk: KB.W.rk || '荣誉称号', date: todayStr().slice(0, 7) }),
      };
  UI.modal({
    title: KR.isNew ? '记一项成果' : '编辑成果',
    wide: true,
    body: '<div id="krBody"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kr-save">保存</button>',
    noFocus: !KR.isNew,
  });
  renderKR();
}
function renderKR() {
  var el = $('#krBody');
  if (!el || !KR) return;
  var x = KR.x,
    u = x.img ? IMG.url(x.img) : '';
  el.innerHTML =
    '<div class="field"><label>类别</label><div class="chips sm" id="krRk">' +
    KW_RKS.map(function (k) {
      return (
        '<button type="button" class="' +
        (x.rk === k ? 'on' : '') +
        '" data-act="kr-rk" data-v="' +
        k +
        '">' +
        k +
        '</button>'
      );
    }).join('') +
    '</div></div>' +
    '<div class="field"><label>名称<span class="req">*</span></label><input class="form-control" id="krTitle" data-inp="kr-f" data-k="title" maxlength="80" value="' +
    esc(x.title) +
    '" placeholder="如：区初中数学优质课评比 / 区优秀班主任 / 论文《……》" autofocus></div>' +
    '<div class="row3 kw-row3"><div class="field"><label>时间</label><input class="form-control" data-inp="kr-f" data-k="date" value="' +
    esc(x.date || '') +
    '" placeholder="如 '+todayStr().slice(0,7)+'，也可以只填年份"></div>' +
    '<div class="field"><label>等级 / 名次</label><input class="form-control" data-inp="kr-f" data-k="res" value="' +
    esc(x.res || '') +
    '" placeholder="如：一等奖、第 1 名、结题、72 学时"></div>' +
    '<div class="field"><label>颁发单位</label><input class="form-control" data-inp="kr-f" data-k="org" value="' +
    esc(x.org || '') +
    '" placeholder="证书上盖章的单位"></div></div>' +
    '<div class="field"><label>级别</label><div class="chips sm" id="krLv">' +
    KW_LVS.map(function (l, i) {
      return (
        '<button type="button" class="' +
        (x.lv === i ? 'on' : '') +
        '" data-act="kr-lv" data-v="' +
        i +
        '">' +
        (l || '不分级') +
        '</button>'
      );
    }).join('') +
    '</div></div>' +
    '<div class="field"><label>备注</label><input class="form-control" data-inp="kr-f" data-k="body" value="' +
    esc(x.body || '') +
    '" placeholder="选填，如：独立作者、课题主持人、证书编号"></div>' +
    '<div class="field"><label>证书照片</label>' +
    (u
      ? '<div class="qe-img d-flex align-items-end mt-2"><img class="q-img" src="' +
        u +
        '" alt="证书照片"><button class="btn btn-xs btn-light" data-act="kr-img-del">' +
        ICON.trash +
        '去掉图片</button></div>'
      : '<label class="btn btn-sm btn-light">' +
        ICON.img +
        '选一张图片<input type="file" accept="image/*" hidden data-chg="kr-img"></label><span class="hint ms-2">选填。存在这台电脑的浏览器里，备份时会一起导出</span>') +
    '</div>';
}
UI.inp['kr-f'] = function (el) {
  KR.x[el.getAttribute('data-k')] = el.value;
};
UI.act['kr-rk'] = function (el) {
  KR.x.rk = el.getAttribute('data-v');
  $$('#krRk button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['kr-lv'] = function (el) {
  KR.x.lv = +el.getAttribute('data-v');
  $$('#krLv button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.chg['kr-img'] = function (el) {
  var f = el.files[0];
  el.value = '';
  if (!f) return;
  shrinkImage(f, 1200, 0.85).then(
    function (d) {
      var id = uid('ki');
      IMG.put(id, d);
      KR.x.img = id;
      renderKR();
    },
    function () {
      UI.toast('这张图片读不了，换一张试试');
    },
  );
};
UI.act['kr-img-del'] = function () {
  delete KR.x.img;
  renderKR();
};
UI.act['kr-save'] = function () {
  var x = KR.x,
    was = KR.isNew ? null : kwItem(x.id);
  if (!String(x.title || '').trim()) {
    $('#krTitle').focus();
    UI.toast('写上成果的名称');
    return;
  }
  if (String(x.date || '').trim() && !kwDate(x.date)) {
    UI.toast('时间没认出来，请使用年月格式，如 '+todayStr().slice(0,7));
    return;
  }
  var o = kwNormItem(Object.assign({}, x, { kind: 'rec', ut: Date.now() }));
  if (was) S.kb.work[S.kb.work.indexOf(was)] = o;
  else S.kb.work.push(o);
  KB.W.cur = 'rec';
  KB.W.q = '';
  if (KB.W.rk && KB.W.rk !== o.rk) KB.W.rk = '';
  save();
  IMG.gc();
  UI.closeModal();
  KB.view = 'work';
  if (UI.page === 'kb') kwDraw();
  else UI.go('kb');
  UI.toast('已保存');
};

/* =========================================================
   常用资料、资料包、打印
   ========================================================= */
UI.act['kw-starter'] = function () {
  var r = kwUnpack(kwStarterPack());
  if (!r.items && !r.cats) {
    UI.toast('常用资料已经都在里面了');
    return;
  }
  save();
  KB.W.cur = 'all';
  kwDraw();
  UI.toast(
    '已载入 ' +
      (r.cats ? r.cats + ' 个分类、' : '') +
      r.items +
      ' 条常用资料' +
      (r.skip ? '（已经有的 ' + r.skip + ' 条没有重复加）' : '') +
      '，都可以改',
    3200,
  );
};
UI.act['kw-exp'] = function (el) {
  var id = el.getAttribute('data-id') || '',
    c = id ? kwCat(id) : null;
  UI.closePop();
  var d = kwPack(id);
  if (!d.items.length) {
    UI.toast('没有可以导出的资料');
    return;
  }
  downloadFile(
    '资料包-' + (c ? c.name : '工作手册') + '-' + todayStr() + '.json',
    JSON.stringify(d),
    'application/json',
  );
  UI.toast('已导出 ' + d.items.length + ' 条资料（谈话、家访、计划总结和成果是个人的，不在里面）', 3200);
};
UI.chg['kw-imp'] = function (el) {
  var f = el.files[0];
  el.value = '';
  if (!f) return;
  var rd = new FileReader();
  rd.onload = function () {
    var d = null;
    try {
      d = JSON.parse(String(rd.result).replace(/^﻿/, ''));
    } catch (e) {}
    if (!d || !d.workpack || !Array.isArray(d.items)) {
      UI.toast(
        d && d.kbpack
          ? '这是知识包（知识体系和卡片），请到「知识体系 → 搭建体系 → 导入知识包」里导入'
          : '这不是工作手册的资料包',
        3600,
      );
      return;
    }
    var r = kwUnpack(d);
    if (!r.items && !r.cats) {
      UI.toast(r.skip ? '里面的 ' + r.skip + ' 条资料都已经有了' : '资料包是空的');
      return;
    }
    save();
    KB.W.cur = 'all';
    kwDraw();
    UI.toast(
      '已导入 ' +
        r.items +
        ' 条资料' +
        (r.cats ? '，新增 ' + r.cats + ' 个分类' : '') +
        (r.skip ? '（已经有的 ' + r.skip + ' 条没有重复加）' : ''),
      3200,
    );
  };
  rd.readAsText(f);
};
var KW_PRINT_CSS =
  'h1{font-size:20px;text-align:center;margin:0 0 14px}h2{font-size:15.5px;margin:18px 0 6px;padding-bottom:3px;border-bottom:1.5px solid #111;font-family:"PingFang SC","Microsoft YaHei",sans-serif}.k{display:inline-block;font-size:12px;border:1px solid #666;border-radius:3px;padding:0 4px;margin-right:6px;font-weight:400;vertical-align:1px}.it{page-break-inside:avoid;font-size:14px;line-height:1.85}ol,ul{margin:2px 0 2px 1.4em;padding:0}.ck{list-style:none;margin-left:0}.ck li::before{content:"☐";margin-right:8px}.ck li.on::before{content:"☑"}pre{white-space:pre-wrap;font:inherit;margin:0}.nt{color:#444;font-size:13px}.due{font-size:12.5px;color:#444;font-weight:400;margin-left:8px}';
function kwPrintItem(x) {
  var h =
    '<div class="it"><h2><span class="k">' +
    kwKind(x.kind).t +
    '</span>' +
    esc(x.title) +
    (x.due ? '<span class="due">截止 ' + esc(x.due) + '</span>' : '') +
    '</h2>';
  if (x.kind === 'flow') {
    var f = kwSteps(x.body);
    h +=
      '<ol>' +
      f.steps
        .map(function (s) {
          return '<li><b>' + esc(s.t) + '</b>' + (s.d ? '：' + esc(s.d) : '') + '</li>';
        })
        .join('') +
      '</ol>' +
      (f.notes.length ? '<div class="nt">' + f.notes.map(esc).join('<br>') + '</div>' : '');
  } else if (x.kind === 'list')
    h +=
      (x.body ? '<div class="nt">' + esc(x.body) + '</div>' : '') +
      '<ul class="ck">' +
      x.items
        .map(function (i) {
          return '<li' + (i.on ? ' class="on"' : '') + '>' + esc(i.t) + '</li>';
        })
        .join('') +
      '</ul>';
  else if (x.kind === 'doc') h += kbMd(x.body);
  else if (x.kind === 'tpl') h += '<pre>' + esc(x.body) + '</pre>';
  else h += kbRich(x.body);
  return h + '</div>';
}
UI.act['kw-print'] = function (el) {
  var c = kwCat(el.getAttribute('data-id')),
    l = c ? kwItemsOf(c.id) : [];
  UI.closePop();
  if (!l.length) return;
  printDoc(
    c.name,
    '<style>' + KW_PRINT_CSS + '</style><h1>' + esc(c.name) + '</h1>' + l.map(kwPrintItem).join(''),
  );
};
UI.act['kw-print1'] = function (el) {
  var x = kwItem(el.getAttribute('data-id'));
  if (!x) return;
  printDoc(
    x.title,
    '<style>' +
      KW_PRINT_CSS +
      '</style>' +
      (x.kind === 'doc'
        ? '<h1>' + esc(x.title) + '</h1><div class="it">' + kbMd(x.body) + '</div>'
        : kwPrintItem(x)),
  );
};

/* =========================================================
   AI：整理一份通知；把资料、成果交给 AI 助手写材料
   ========================================================= */
var KW_SPEC =
  '只输出一个 JSON 数组，不要任何解释。每个元素是一条资料：{"kind":"要点","title":"标题","body":"正文","items":["清单项"],"due":"YYYY-MM-DD"}。kind 只能是：要点 / 流程 / 清单 / 模板。写法：要点——body 分条写评选范围、名额、条件、要求这些关键信息，每条一行，行首加「- 」；流程——body 一行一步，按时间先后，写成「时间或环节：要做的事」；清单——items 列出要准备、要提交的材料，一项一条，份数、格式、字数这些要求写在这一条里；模板——body 是通知里给出的、可以直接套用的格式或范文。due 是这件事最后的截止日期（YYYY-MM-DD），通知里没有就不要这个字段。一份通知一般拆成 2–4 条：一条要点，有材料要求就加一条清单，有时间安排就加一条流程。';
var KD2 = null;
UI.act['kw-digest'] = function () {
  UI.closePop();
  if (
    !needAI('AI 整理通知', false, function () {
      UI.act['kw-digest']();
    })
  )
    return;
  var cur = kwCur(),
    cats = kwCats();
  KD2 = { cid: kwCat(cur) ? cur : '' };
  UI.modal({
    title: 'AI 整理通知',
    wide: true,
    body:
      '<div class="field"><label>通知的内容<span class="req">*</span></label><textarea class="form-control" id="kwdText" style="min-height:210px" placeholder="把评优评先、职称申报、教学比赛、培训、检查这类通知的文字粘贴到这里。AI 会拆成几条：要点（范围、名额、条件）、材料清单、时间节点，并带出截止日期。" autofocus></textarea>' +
      '<div class="hint">也可以<label class="lnk">选一个文件<input type="file" hidden accept=".docx,.pdf,.txt,.md" data-chg="kwd-file"></label>（Word .docx、PDF、文本）。<span id="kwdMsg"></span></div></div>' +
      '<div class="field"><label>放到哪个分类</label><select class="form-select" id="kwdCat"><option value="">让 AI 归类' +
      (cats.length ? '' : '（还没有分类，会新建）') +
      '</option>' +
      cats
        .map(function (c) {
          return (
            '<option value="' +
            c.id +
            '"' +
            (KD2.cid === c.id ? ' selected' : '') +
            '>' +
            esc(c.name) +
            '</option>'
          );
        })
        .join('') +
      '</select></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kwd-go">' +
      ICON.spark +
      (AIC.ready() ? '开始整理' : '生成提示词') +
      '</button>',
  });
};
UI.chg['kwd-file'] = function (el) {
  var f = el.files[0],
    msg = $('#kwdMsg');
  el.value = '';
  if (!f) return;
  if (msg) msg.textContent = '正在读「' + f.name + '」…';
  kbReadDoc(f).then(
    function (t) {
      var ta = $('#kwdText');
      if (ta) ta.value = mathPlain(t).trim();
      if (msg) msg.textContent = '已读入「' + f.name + '」，' + t.trim().length + ' 字';
    },
    function (e) {
      if (msg) msg.innerHTML = '<span class="dn">' + esc(e.message) + '</span>';
    },
  );
};
function kwPrevItem(x, catName) {
  var K = kwKind(x.kind),
    body =
      x.kind === 'list'
        ? '<div class="kw-checks d-flex flex-column">' +
          x.items
            .slice(0, 30)
            .map(function (i) {
              return '<div class="kw-chk d-flex align-items-start"><span>☐　' + esc(i.t) + '</span></div>';
            })
            .join('') +
          '</div>'
        : x.kind === 'flow'
          ? '<ol class="kw-steps">' +
            kwSteps(x.body)
              .steps.map(function (s) {
                return '<li><b>' + esc(s.t) + '</b>' + (s.d ? '<span>' + esc(s.d) + '</span>' : '') + '</li>';
              })
              .join('') +
            '</ol>'
          : x.kind === 'tpl'
            ? '<div class="kw-tpl">' + esc(x.body) + '</div>'
            : '<div class="kw-text">' + kbRich(x.body) + '</div>';
  return (
    '<div class="kw-prev"><div class="kw-prev-h d-flex align-items-center"><span class="kw-kind d-inline-flex align-items-center text-nowrap" style="--c:' +
    K.c +
    '">' +
    K.t +
    '</span><b>' +
    esc(x.title) +
    '</b><span class="grow"></span>' +
    (x.due ? '<span class="kw-due d-inline-flex align-items-center gap-1 near">' + ICON.clock + '截止 ' + esc(x.due) + '</span>' : '') +
    (catName ? '<span class="muted wb-text-xs">→ ' + esc(catName) + '</span>' : '') +
    '</div>' +
    body +
    '</div>'
  );
}
UI.act['kwd-go'] = function () {
  var text = $('#kwdText').value.trim(),
    cid = $('#kwdCat').value,
    cats = kwCats(),
    cat = cid ? kwCat(cid) : null;
  if (!text) {
    $('#kwdText').focus();
    UI.toast('先把通知的内容粘贴进来');
    return;
  }
  var cut = text.length > 8000;
  if (cut) text = text.slice(0, 8000);
  var names = cats.map(function (c) {
    return c.name;
  });
  kbGen({
    title: 'AI 整理通知',
    max: 6000,
    doneText: '存进工作手册',
    desc:
      (cat ? '放到「' + esc(cat.name) + '」' : 'AI 会给每一条选一个分类') +
      (cut ? ' · <span class="dn">通知比较长，这次只取了前 8000 字</span>' : ''),
    sys:
      '你是一名熟悉中小学学校工作的教务干事，正在帮一线老师把收到的通知整理成便于执行的资料。忠实于通知的原文：日期、份数、字数、名额、联系人这些细节照原样保留，通知里没有的要求不要添加，拿不准的不写。今天是 ' +
      todayStr() +
      '，通知里只写了月日没写年份的，按最近的那一次来算。',
    prompt:
      '请把下面这份通知整理成几条资料。\n\n' +
      (cat
        ? ''
        : '【可以选的分类】' +
          (names.length
            ? names.join('、')
            : '评优评先、职称评审、教学比赛、教研科研、班主任工作、行政事务、培训进修、家校沟通') +
          '\n每条资料加一个 "cat" 字段，从上面选一个最合适的；都不合适就写一个新的分类名（四个字左右）。\n\n') +
      '【通知】\n' +
      text +
      '\n\n' +
      KW_SPEC,
    parse: function (txt) {
      var l = kwFromAI(parseAIJSON(txt));
      return l.length ? l : null;
    },
    item: function (x) {
      return kwPrevItem(x, cat ? '' : x.cat);
    },
    done: function (l) {
      var first = '';
      l.forEach(function (x, i) {
        var c = cat || kwAddCat(x.cat || '其他');
        if (!c) c = kwAddCat('其他');
        var o = kwNormItem(
          Object.assign({}, x, {
            id: '',
            cid: c.id,
            src: 'AI 整理的通知',
            ct: Date.now() + i,
            ut: Date.now() + i,
          }),
        );
        S.kb.work.push(o);
        KB.W.open[o.id] = 1;
        if (!first) first = c.id;
      });
      save();
      KB.W.cur = cat ? cat.id : first;
      KB.W.q = '';
      KB.view = 'work';
      if (UI.page === 'kb') kwDraw();
      else UI.go('kb');
      UI.toast(
        '已存进工作手册 ' +
          l.length +
          ' 条' +
          (l.some(function (x) {
            return x.due;
          })
            ? '，有截止日期的在「近期要办」里'
            : ''),
        3200,
      );
    },
  });
};
/* 交给 AI 助手写材料：带上选中的资料、自己的成果、这学期的工作记录 */
var KW_WRITE = [
  [
    '事迹材料',
    '请写一份评优用的个人事迹材料，1500 字左右。结构：基本情况、师德师风、教育教学、班主任工作和育人成效、教研与专业成长、结尾。每一部分先写事实再写体会。',
  ],
  [
    '述职报告',
    '请写一份个人述职报告，1200 字左右。结构：基本情况、师德表现、教学工作、班主任工作 / 育人工作、教研和学习、不足和下一步打算。',
  ],
  [
    '业绩自述',
    '请写一段职称申报用的「任现职以来的业绩自述」，800 字左右，按师德、教学、育人、教研、荣誉分段，每段用具体的成果支撑。',
  ],
  [
    '准备计划',
    '请根据资料里的要求和时间节点，倒排一份准备计划：每个时间点之前要完成什么、准备哪些材料、找谁办，用表格列出来。',
  ],
  [
    '检查材料',
    '请把资料里的要求逐条列出来，对照我的成果记录，标出「已经有」「还缺」「需要确认」，最后给出补齐的先后顺序。',
  ],
  ['发言稿', '请写一份发言稿，5 分钟左右（约 1200 字），口语化，分三四个小标题。'],
  ['活动方案', '请写一份活动方案：目的、时间和地点、参加人员、流程、分工、物资、安全预案。'],
  ['通知', '请写一份通知，300 字以内，把事由、时间、地点、要求、截止日期和联系人写清楚。'],
];
var KA2 = null;
UI.act['kw-ai'] = function (el) {
  UI.closePop();
  var x = kwItem(el.getAttribute('data-id') || ''),
    cur = kwCur(),
    c = !x && kwCat(cur) ? kwCat(cur) : null,
    rec = el.getAttribute('data-rec') === '1' || cur === 'rec';
  KA2 = {
    x: x ? x.id : '',
    cid: c ? c.id : '',
    w: rec ? 0 : x && x.kind === 'tpl' ? -1 : 3,
    more: '',
    useDoc: !!(x || (c && kwItemsOf(c.id).length)),
    useRec: rec || kwRecs(0).length > 0,
    useTerm: false,
  };
  if (x && x.kind !== 'tpl' && !rec) KA2.w = 3;
  UI.modal({
    title: '交给 AI 写',
    wide: true,
    body: '<div id="ka2Body"></div>',
    foot:
      '<span class="muted wb-aside-caption">会打开 AI 助手，写好以后可以「存进知识库」</span><button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ka2-go">' +
      ICON.send2 +
      '开始写</button>',
    noFocus: true,
  });
  renderKA2();
};
function renderKA2() {
  var el = $('#ka2Body');
  if (!el || !KA2) return;
  var x = kwItem(KA2.x),
    c = kwCat(KA2.cid),
    nRec = kwRecs(5).length;
  el.innerHTML =
    '<div class="field"><label>写什么</label><div class="chips" id="ka2W">' +
    (x && x.kind === 'tpl'
      ? '<button type="button" class="' +
        (KA2.w === -1 ? 'on' : '') +
        '" data-act="ka2-w" data-v="-1">按这个模板写一份</button>'
      : '') +
    KW_WRITE.map(function (w, i) {
      return (
        '<button type="button" class="' +
        (KA2.w === i ? 'on' : '') +
        '" data-act="ka2-w" data-v="' +
        i +
        '">' +
        w[0] +
        '</button>'
      );
    }).join('') +
    '<button type="button" class="' +
    (KA2.w === 99 ? 'on' : '') +
    '" data-act="ka2-w" data-v="99">别的（在下面说）</button></div></div>' +
    '<div class="field"><label>补充说明</label><textarea class="form-control" data-inp="ka2-more" style="min-height:74px" placeholder="选填。如：申报的是区优秀班主任；重点写带班和家校沟通；字数控制在 1000 字">' +
    esc(KA2.more) +
    '</textarea></div>' +
    '<div class="field"><label>带上哪些资料</label><div class="kw-ctx d-flex flex-column gap-2">' +
    (x || c
      ? '<label class="chk"><input type="checkbox" data-chg="ka2-chk" data-k="useDoc"' +
        (KA2.useDoc ? ' checked' : '') +
        '>' +
        (x
          ? '这条资料：「' + esc(x.title) + '」'
          : '「' + esc(c.name) + '」这个分类里的 ' + kwItemsOf(c.id).length + ' 条资料') +
        '</label>'
      : '') +
    '<label class="chk"><input type="checkbox" data-chg="ka2-chk" data-k="useRec"' +
    (KA2.useRec ? ' checked' : '') +
    (nRec ? '' : ' disabled') +
    '>我的成果记录（近 5 年，' +
    nRec +
    ' 项）</label>' +
    '<label class="chk"><input type="checkbox" data-chg="ka2-chk" data-k="useTerm"' +
    (KA2.useTerm ? ' checked' : '') +
    '>这学期的工作记录（谈话、家访的次数和班级情况）</label></div>' +
    '<div class="hint">已经要求 AI 只用带上的这些内容来写，缺的信息标成【待补充】。写出来的仍然是草稿，里面的荣誉、数据请对着原件核一遍再用。</div></div>';
}
UI.act['ka2-w'] = function (el) {
  KA2.w = +el.getAttribute('data-v');
  $$('#ka2W button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.inp['ka2-more'] = function (el) {
  KA2.more = el.value;
};
UI.chg['ka2-chk'] = function (el) {
  KA2[el.getAttribute('data-k')] = el.checked;
};
UI.act['ka2-go'] = function () {
  var x = kwItem(KA2.x),
    c = kwCat(KA2.cid),
    w = KA2.w,
    more = KA2.more.trim(),
    ctx = [],
    name,
    task;
  if (w === 99 && !more) {
    UI.toast('在「补充说明」里说一下要写什么');
    return;
  }
  if (w === -1 && x) {
    name = x.title;
    task = '请按资料里的模板「' + x.title + '」帮我写一份完整的稿子，模板里的每一部分都要写到。';
  } else if (w === 99) {
    name = more.slice(0, 16);
    task = '请帮我写：' + more;
  } else {
    name = KW_WRITE[w][0];
    task = KW_WRITE[w][1];
  }
  if (KA2.useDoc && x) ctx.push(kwContext([x], '相关资料'));
  else if (KA2.useDoc && c) ctx.push(kwContext(kwItemsOf(c.id), c.name));
  if (KA2.useRec) {
    var rc = kwRecContext(5);
    if (rc) ctx.push(rc);
  }
  if (KA2.useTerm) {
    ctx.push(kwTermContext());
    if (hrCls()) ctx.push(hrClassContext());
  }
  var job = {
    title: name,
    show: '帮我写：' + name + (more && w !== 99 ? '（' + more + '）' : ''),
    ctx: ctx,
    kb: { w: 1, cid: c ? c.id : x ? x.cid : '', kind: 'doc' },
    prompt:
      task +
      (more && w !== 99 ? '\n补充说明：' + more : '') +
      '\n写作要求：只用资料里有的事实和数据，不要编造荣誉、获奖、数字和经历；缺少的信息用【待补充：……】标出来，并在最后单独列出需要我补充的内容。',
  };
  startChat(job);
};

/* =========================================================
   AI 助手里写好的内容，存进知识库：成篇的文字存成工作手册里的「文稿」，或者挂到某个知识点上当卡片
   对话是从哪儿发起的就默认存回哪儿（计划总结 / 某个分类 / 某个知识点），拿得准的一点就存，拿不准的先问放哪儿
   ========================================================= */
function aiKbSaved(m) {
  return !!(m && m.kb && (m.kb.w ? kwItem(m.kb.w) : m.kb.c ? kbCard(m.kb.c) : null));
}
var KW_TPL_CAT = {
  banhui: '班主任工作',
  activity: '班主任工作',
  talk: '班主任工作',
  birthday: '班主任工作',
  'hr-notice': '家校沟通',
  pmeeting: '家校沟通',
  'hr-parent': '家校沟通',
  parent: '家校沟通',
  notice: '家校沟通',
  fansi: '教研科研',
  shuoke: '教学比赛',
};
/* 猜一个默认的位置。sure：拿得准，可以直接存 */
function aiKbGuess(c) {
  var k = c.kb || {},
    t = c.title || '';
  if (k.nid && kbNode(k.nid)) return { to: 'c', nid: k.nid, type: 'teach', sure: true };
  if (k.w && KW_DTS[k.dt]) return { to: 'w', dt: k.dt, sure: true };
  if (k.w && kwCat(k.cid)) return { to: 'w', cid: k.cid, sure: true };
  if (/(工作|教学)?(总结|小结)/.test(t) && /学期|年度|月度|期中|期末/.test(t)) return { to: 'w', dt: 'sum' };
  if (/计划/.test(t) && /学期|年度|工作|教学/.test(t)) return { to: 'w', dt: 'plan' };
  var name = KW_TPL_CAT[c.tpl],
    hit = name
      ? kwStore().wcats.filter(function (x) {
          return x.name === name;
        })[0]
      : null;
  if (hit) return { to: 'w', cid: hit.id };
  if (name) return { to: 'w', newCat: name };
  if (/^(lesson|ppt|homework|review|jiangping)$/.test(c.tpl || '') && S.kb.nodes.length)
    return { to: 'c', nid: '', type: 'teach' };
  return { to: 'w', cid: (kwCats()[0] || {}).id || '' };
}
function aiKbTitle(c, md) {
  var m = /^\s*#{1,3}\s+(.{2,40})\s*$/m.exec(String(md || '').slice(0, 200));
  return (m ? m[1].replace(/[*#]/g, '').trim() : c.title || '').slice(0, 60) || 'AI 助手写的内容';
}
/* 真正存进去。d：{ to: 'w', dt | cid | newCat, kind } 或 { to: 'c', nid, type }；返回一句「存到哪儿了」 */
function aiKbSave(c, i, d, title) {
  var m = c.msgs[i],
    md = String(m.content || '').trim(),
    where = '';
  title = (title || aiKbTitle(c, md)).slice(0, 80);
  if (d.to === 'c') {
    var n = kbNode(d.nid);
    if (!n) return '';
    var card = kbNormCard({
      nid: n.id,
      type: d.type || 'teach',
      title: title,
      body: md,
      md: 1,
      src: 'AI 助手',
    });
    S.kb.cards.push(card);
    m.kb = { c: card.id };
    where = '知识卡片 · ' + n.name;
  } else {
    var cat = d.dt ? null : kwCat(d.cid) || kwAddCat(d.newCat || '其他');
    var x = kwNormItem({
      kind: d.kind === 'tpl' ? 'tpl' : 'doc',
      cid: cat ? cat.id : '',
      dt: d.dt,
      term: d.dt ? S.settings.term || '' : '',
      title: title,
      body: md,
      src: 'AI 助手',
    });
    S.kb.work.push(x);
    m.kb = { w: x.id };
    where = '工作手册 · ' + (d.dt ? '计划总结' : cat.name);
  }
  save(true);
  return where;
}
function aiKbRefresh() {
  if (UI.page === 'ai' && chatById(AIP.chat) && !AIP.busy) {
    var th = $('#aiThread'),
      s = th ? th.scrollTop : 0;
    renderThread($('#main'));
    var t2 = $('#aiThread');
    if (t2) t2.scrollTop = s;
  }
}
var KS = null;
UI.act['msg-kb'] = function (el) {
  var c = chatById(AIP.chat),
    i = +el.getAttribute('data-i'),
    m = c && c.msgs[i];
  if (!m || !String(m.content || '').trim()) return;
  if (aiKbSaved(m)) {
    // 存过了：去看
    if (m.kb.w) {
      var x = kwItem(m.kb.w);
      KB.W.open[x.id] = 1;
      kwGo(x.dt ? 'plan' : x.cid || 'none');
    } else {
      var cd = kbCard(m.kb.c);
      KB.view = 'tree';
      UI.go('kb', { sec: cd.nid });
    }
    return;
  }
  var g = aiKbGuess(c);
  if (g.sure) {
    var w = aiKbSave(c, i, g);
    if (w) {
      aiKbRefresh();
      UI.toast('已存进「' + w + '」，点「已存进知识库」可以去看', 3200);
      return;
    }
  }
  KS = {
    i: i,
    to: g.to,
    dt: g.dt || '',
    cid: g.cid || '',
    newCat: g.newCat || '',
    nid: g.nid || '',
    type: g.type || 'teach',
    kind: 'doc',
    title: aiKbTitle(c, m.content),
  };
  if (KS.newCat) KS.cid = '+';
  UI.modal({
    title: '存进知识库',
    body: '<div id="ksBody"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ks-save">存进去</button>',
    noFocus: true,
  });
  renderKS();
};
function renderKS() {
  var el = $('#ksBody');
  if (!el || !KS) return;
  var cats = kwCats(),
    hasTree = S.kb.nodes.length > 0,
    n = KS.nid ? kbNode(KS.nid) : null;
  var h =
    '<div class="field"><label>标题</label><input class="form-control" id="ksTitle" data-inp="ks-title" maxlength="80" value="' +
    esc(KS.title) +
    '"></div>' +
    '<div class="field"><label>存到哪里</label><div class="seg light">' +
    [
      ['w', ICON.brief + '工作手册'],
      ['c', ICON.grid + '知识卡片'],
    ]
      .map(function (x) {
        return (
          '<button type="button" class="' +
          (KS.to === x[0] ? 'on' : '') +
          '" data-act="ks-to" data-v="' +
          x[0] +
          '">' +
          x[1] +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="hint">' +
    (KS.to === 'w'
      ? '计划、总结、发言稿、方案这类教学以外的文字，存成一篇文稿'
      : '教案、课件大纲、讲评思路这类和知识点有关的内容，挂在知识点上') +
    '</div></div>';
  if (KS.to === 'w') {
    var v = KS.dt ? 'dt:' + KS.dt : KS.cid;
    h +=
      '<div class="field"><label>放在</label><select class="form-select" data-chg="ks-cat"><optgroup label="计划总结"><option value="dt:plan"' +
      (v === 'dt:plan' ? ' selected' : '') +
      '>计划</option><option value="dt:sum"' +
      (v === 'dt:sum' ? ' selected' : '') +
      '>总结</option></optgroup><optgroup label="资料的分类">' +
      cats
        .map(function (c) {
          return (
            '<option value="' + c.id + '"' + (v === c.id ? ' selected' : '') + '>' + esc(c.name) + '</option>'
          );
        })
        .join('') +
      '<option value="+"' +
      (v === '+' || (!v && !cats.length) ? ' selected' : '') +
      '>＋ 新建分类…</option></optgroup></select></div>';
    if (KS.cid === '+' || (!KS.dt && !kwCat(KS.cid)))
      h +=
        '<div class="field"><label>新分类的名称</label><input class="form-control" id="ksCat" data-inp="ks-newcat" maxlength="20" value="' +
        esc(KS.newCat) +
        '" placeholder="如：班主任工作"></div>';
  } else if (!hasTree)
    h +=
      '<div class="msg-err mt-0">知识体系还是空的，先到「知识库 → 知识体系」里搭起来，才有知识点可以挂。也可以先存到工作手册里。</div>';
  else
    h +=
      '<div class="field"><label>挂在哪个知识点</label><button type="button" class="form-control kc-node text-start text-nowrap" id="ksNode" data-act="ks-node">' +
      (n ? esc(kbPathText(n.id)) : '<span class="muted">点这里选</span>') +
      '</button></div>' +
      '<div class="field"><label>卡片的类型</label><div class="chips kc-types">' +
      KB_TYPES.map(function (t) {
        return (
          '<button type="button" class="' +
          (KS.type === t.id ? 'on' : '') +
          '" data-act="ks-type" data-v="' +
          t.id +
          '"><i class="kb-tdot rounded-circle" style="background:' +
          t.c +
          '"></i>' +
          t.t +
          '</button>'
        );
      }).join('') +
      '</div></div>';
  el.innerHTML = h;
}
UI.inp['ks-title'] = function (el) {
  KS.title = el.value;
};
UI.inp['ks-newcat'] = function (el) {
  KS.newCat = el.value;
};
UI.act['ks-to'] = function (el) {
  KS.to = el.getAttribute('data-v');
  renderKS();
};
UI.chg['ks-cat'] = function (el) {
  var v = el.value;
  if (v.indexOf('dt:') === 0) {
    KS.dt = v.slice(3);
    KS.cid = '';
  } else {
    KS.dt = '';
    KS.cid = v;
  }
  renderKS();
  if (v === '+') {
    var i = $('#ksCat');
    if (i) i.focus();
  }
};
UI.act['ks-type'] = function (el) {
  KS.type = el.getAttribute('data-v');
  renderKS();
};
UI.act['ks-node'] = function (el) {
  kbPick(el, { title: '挂在哪个知识点', cur: KS.nid }, function (id) {
    KS.nid = id;
    renderKS();
  });
};
UI.act['ks-save'] = function () {
  var c = chatById(AIP.chat),
    d;
  if (!c || !KS) return;
  if (KS.to === 'c') {
    if (!kbNode(KS.nid)) {
      UI.toast(S.kb.nodes.length ? '选一个知识点' : '知识体系还是空的，先存到工作手册里吧');
      return;
    }
    d = { to: 'c', nid: KS.nid, type: KS.type };
  } else if (KS.dt) d = { to: 'w', dt: KS.dt };
  else if (kwCat(KS.cid)) d = { to: 'w', cid: KS.cid };
  else {
    if (!KS.newCat.trim()) {
      var ci = $('#ksCat');
      if (ci) ci.focus();
      UI.toast('给新分类起个名字');
      return;
    }
    d = { to: 'w', newCat: KS.newCat };
  }
  var w = aiKbSave(c, KS.i, d, KS.title.trim());
  UI.closeModal();
  KS = null;
  aiKbRefresh();
  if (w) UI.toast('已存进「' + w + '」，点「已存进知识库」可以去看', 3200);
};

export { kwDraw, aiKbSaved, kwDescHTML, kwHeadHTML, kwBarHTML, kwViewHTML, kwWordFile };
