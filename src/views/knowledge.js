import { KB } from './knowledge-state.js';
import { addDays, clsById } from '../stores/classes.js';
import { todayStr, $, esc, pct, $$, fmtNum, clamp, deepClone, uid } from '../utils/common.js';
import { S, save } from '../stores/session.js';
import {
  kbStats,
  kbIdx,
  kbTeaching,
  kbPath,
  kbNode,
  kbNorm,
  kbType,
  kbNames,
  kbUp,
  KB_FLAGS,
  kbKids,
  KB_LV,
  kbQIdx,
  kbCardsOf,
  KB_TYPES,
  kbCard,
  kbNormCard,
  kbPlain,
  kbPathText,
  kbSplit,
  kbQsOf,
  kbShift,
  kbIndent,
  kbOutdent,
  kbSubSet,
  kbMoveTo,
  kbSub,
  kbDel,
  kbParseOutline,
  kbAddList,
  kbReorder,
  kbNodeOfKp,
} from '../stores/knowledge.js';
import { UI, ICON, copyText } from '../components/shell.js';
import { kwDescHTML, kwHeadHTML, kwBarHTML, kwViewHTML } from './handbook.js';
import { kbLearnBarHTML, kbLearnHTML, kbPopFix, kbPick } from './knowledge-tools.js';
import { ART } from '../components/art.js';
import { rateTone } from './mistakes.js';
import { mathHTML, mathPlain, MX } from '../utils/math.js';
import { qShort, saveToBank } from './questions.js';
import { qtName, isObj, qById, OPT_L } from '../stores/questions.js';
import { mdToHtml } from './assistant.js';
import { IMG, shrinkImage } from '../services/images.js';
import { ownName } from '../stores/homeroom.js';
import { mxBtn, mxPrevAll } from '../components/formula.js';
/* =========================================================
   知识库 · 页面：左边是知识体系（学科 → 册 → 章 → 节 → 知识点），右边是这个知识点的学习要求、
   题库里的题、班级掌握情况和知识卡片；另有「知识卡片」总览、「掌握情况」两个视图，
   第四个标签页「工作手册」是教学以外的事（在 page-kb-work.js）
   ========================================================= */

var KB_PH = {
  concept: '如：把一个多项式化成几个整式的积的形式，叫做这个多项式的因式分解。',
  rule: '如：(a + b)(a − b) = a² − b²。分数、根号、上下标点右上角「公式」插入。',
  method: '如：① 找公因式；② 提公因式；③ 检查括号里还能不能再分解。',
  example: '题目。也可以点下面「从题库选一道题」直接带过来。',
  pitfall: '如：(a + b)² = a² + b²（漏了中间项 2ab）',
  memo: '如：首平方，尾平方，首尾两倍放中央。',
  exam: '如：① 直接展开；② 已知完全平方式求参数；③ 化简求值。',
  extend: '如：数学史、生活里的例子、和其他学科的联系、课上能用的素材。',
  teach: '如：先让学生自己推导，再用图形的面积解释，最后归纳结构特征。',
};
function kbSince() {
  return KB.L.range === 'm1'
    ? addDays(todayStr(), -30)
    : KB.L.range === 'term'
      ? S.settings.termStart || ''
      : '';
}
function kbCurStats() {
  return kbStats({ cid: KB.L.cid, since: kbSince() });
}
function kbInit() {
  var I = kbIdx();
  if (KB.cur && !I.m[KB.cur]) {
    KB.cur = '';
    KB.inited = false;
  }
  if (!KB.cur)
    KB.cur =
      (I.m[S.settings.kbCur] ? S.settings.kbCur : '') ||
      kbTeaching() ||
      (I.order[0] ? (I.kids[I.order[0].id][0] || I.order[0]).id : '');
  if (!KB.inited) {
    KB.inited = true;
    KB.open = {};
    I.order.forEach(function (n) {
      if (!I.depth[n.id]) KB.open[n.id] = 1;
    });
  } // 默认展开到「章」
  kbPath(KB.cur).forEach(function (n) {
    if (n.id !== KB.cur) KB.open[n.id] = 1;
  });
  if (KB.L.cid && !clsById(KB.L.cid)) KB.L.cid = '';
}
UI.register('kb', {
  render: function (main, opts) {
    if (opts && opts.sec && kbNode(opts.sec)) {
      KB.view = 'tree';
      KB.cur = opts.sec;
      KB.q = '';
      KB.flag = '';
      KB.type = '';
    }
    kbRender(main);
  },
});
var KB_VIEWS = [
  ['tree', 'kb', '知识体系'],
  ['cards', 'grid', '知识卡片'],
  ['learn', 'target', '掌握情况'],
  ['work', 'brief', '工作手册'],
];
function kbRender(main) {
  main = main || $('#main');
  var K = S.kb,
    I = kbIdx(),
    work = KB.view === 'work',
    nPts = 0;
  I.order.forEach(function (n) {
    if (I.depth[n.id] && !I.kids[n.id].length) nPts++;
  });
  var h =
    '<div class="page scroll kb-page"><div class="page-head"><div><h1 class="page-title">知识库</h1><div class="page-desc">' +
    (work
      ? kwDescHTML()
      : K.nodes.length
        ? '共 ' +
          nPts +
          ' 个知识点 · ' +
          K.cards.length +
          ' 张知识卡片 · 对上了题库里的 ' +
          (S.qb.length - kbUnlinked()) +
          ' 道题'
        : '把学科的知识体系和常用的知识内容整理在这里，备课、出题、讲评时随手用') +
    '</div></div><div class="grow"></div>';
  if (work) h += kwHeadHTML();
  else if (K.nodes.length)
    h +=
      '<button class="btn btn-light" data-act="kb-build">' +
      ICON.layers +
      '搭建体系<span class="kb-chev">' +
      ICON.chevron +
      '</span></button><button class="btn btn-light" data-act="kb-ai-tree">' +
      ICON.spark +
      'AI 生成体系</button><button class="btn btn-primary" data-act="kb-card-new">' +
      ICON.plus +
      '新建卡片</button>';
  h += '</div>';
  if (!work && K.nodes.length) kbInit();
  // 前三个是这门课的知识，最后一个是教学以外的事，中间隔开一点
  h +=
    '<div class="filterbar kb-bar mb-3"><div class="seg light kb-seg">' +
    KB_VIEWS.map(function (v) {
      return (
        (v[0] === 'work' ? '<i class="sep"></i>' : '') +
        '<button class="' +
        (KB.view === v[0] ? 'on' : '') +
        '" data-act="kb-view" data-v="' +
        v[0] +
        '">' +
        ICON[v[1]] +
        v[2] +
        '</button>'
      );
    }).join('') +
    '</div>' +
    (work
      ? kwBarHTML()
      : !K.nodes.length
        ? ''
        : KB.view === 'cards'
          ? kbCardsBarHTML()
          : KB.view === 'learn'
            ? kbLearnBarHTML()
            : '') +
    '</div>';
  if (work) h += '<div id="kwView">' + kwViewHTML() + '</div>';
  else if (!K.nodes.length) {
    h +=
      '<div class="card"><div class="empty q-empty">' +
      ART.teacherAvatar(S.settings.teacher, 72, false) +
      '<div class="wb-subtitle">知识库还是空的</div>先把知识体系搭起来（教材 → 章 → 节 → 知识点），再往每个知识点上放概念、公式、方法、例题、易错点这些卡片：' +
      '<div class="q-ways d-grid kb-ways"><button data-act="kb-paste"><b>' +
      ICON.list +
      '粘贴目录大纲</b>把教材目录、教参里的知识点清单贴进来，自动排成知识体系</button>' +
      '<button data-act="kb-ai-tree"><b>' +
      ICON.spark +
      'AI 生成知识体系</b>说清教材版本和年级，AI 先搭一个框架，再逐个知识点整理卡片</button>' +
      '<button data-act="kb-from"><b>' +
      ICON.layers +
      '从题库、教学进度生成</b>题库里标过的知识点、教学进度里的课题，一键变成知识体系</button>' +
      '<button data-act="kb-demo"><b>' +
      ICON.eye +
      '载入示例看看</b>人教版八年级上册数学：5 章、60 多个知识点、70 多张卡片</button></div>' +
      '<div class="mt-2">同事分享了知识包？<label class="lnk">导入知识包（.json）<input type="file" accept=".json" hidden data-chg="kb-imp"></label></div></div></div>';
  } else
    h +=
      KB.view === 'cards'
        ? '<div id="kbCardsView">' + kbCardsViewHTML() + '</div>'
        : KB.view === 'learn'
          ? kbLearnHTML()
          : '<div class="kb-layout"><div class="kb-side card" id="kbSide">' +
            kbSideHTML() +
            '</div><div class="kb-main" id="kbMain">' +
            kbMainHTML() +
            '</div></div>';
  main.innerHTML = h + '</div>';
  if (!work && K.nodes.length) kbReveal();
}
/* 目录里把当前的知识点滚到看得见的地方 */
function kbReveal() {
  var t = $('#kbTree'),
    on = t && t.querySelector('.kb-row.on');
  if (!on) return;
  if (on.offsetTop < t.scrollTop + 4 || on.offsetTop + on.offsetHeight > t.scrollTop + t.clientHeight - 4)
    t.scrollTop = Math.max(0, on.offsetTop - t.clientHeight / 2);
}
function kbUnlinked() {
  var I = kbIdx(),
    n = 0;
  S.qb.forEach(function (x) {
    if (
      !x.kp.some(function (k) {
        return I.kp[kbNorm(k)];
      })
    )
      n++;
  });
  return n;
}
/* 重画，保持页面和目录的滚动位置 */
function kbDraw() {
  if (UI.page !== 'kb') return;
  var pg = $('.kb-page'),
    tr = $('#kbTree'),
    s1 = pg ? pg.scrollTop : 0,
    s2 = tr ? tr.scrollTop : 0;
  UI.go('kb');
  var pg2 = $('.kb-page'),
    tr2 = $('#kbTree');
  if (pg2) pg2.scrollTop = s1;
  if (tr2) tr2.scrollTop = s2;
}
function kbDrawMain(top) {
  var m = $('#kbMain');
  if (!m) {
    kbDraw();
    return;
  }
  m.innerHTML = kbMainHTML();
  var t = $('#kbTree'),
    s = t ? t.scrollTop : 0;
  if (t) {
    t.innerHTML = kbTreeHTML();
    t.scrollTop = s;
    kbReveal();
  }
  if (top) {
    var pg = $('.kb-page');
    if (pg) pg.scrollTop = 0;
  }
}
UI.act['kb-view'] = function (el) {
  KB.view = el.getAttribute('data-v');
  UI.go('kb');
};

/* ---------- 左边：知识体系 ---------- */
function kbSideHTML() {
  return (
    '<div class="kb-side-h d-flex flex-column gap-2"><div class="search kb-search">' +
    ICON.search +
    '<input placeholder="搜知识点、卡片内容" value="' +
    esc(KB.q) +
    '" data-inp="kb-q" autocomplete="off"></div>' +
    '<div class="chips sm">' +
    [
      ['', '全部'],
      ['key', '重点'],
      ['hard', '难点'],
      ['exam', '考点'],
    ]
      .map(function (f) {
        return (
          '<button class="' +
          (KB.flag === f[0] ? 'on' : '') +
          '" data-act="kb-flag" data-v="' +
          f[0] +
          '">' +
          f[1] +
          '</button>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="kb-tree scroll" id="kbTree">' +
    kbTreeHTML() +
    '</div>' +
    '<div class="kb-side-f d-flex align-items-center"><button class="btn btn-xs btn-ghost" data-act="kb-add" data-id="">' +
    ICON.plus +
    '新建一册 / 一个模块</button><span class="grow"></span><button class="btn btn-xs btn-ghost" data-act="kb-open-all" data-v="1" title="全部展开">展开</button><button class="btn btn-xs btn-ghost" data-act="kb-open-all" data-v="0" title="收起到章">收起</button></div>'
  );
}
function kbHay(c) {
  return (
    kbType(c.type).t +
    '\n' +
    c.title +
    '\n' +
    c.body +
    '\n' +
    c.more +
    '\n' +
    c.tags.join(' ') +
    '\n' +
    c.src
  ).toLowerCase();
} // 搜卡片时比对的文字（类型名也算，搜「口诀」能找到口诀卡）
/* 搜索、只看重点 / 难点 / 考点：符合的节点（hit）和它们的上级（show）；cards 是每个节点上搜到几张卡片 */
function kbVisible() {
  var I = kbIdx(),
    q = KB.q.trim().toLowerCase(),
    f = KB.flag;
  if (!q && !f) return null;
  var hit = {},
    cardHit = {};
  if (q)
    S.kb.cards.forEach(function (c) {
      if (kbHay(c).indexOf(q) >= 0) cardHit[c.nid] = (cardHit[c.nid] || 0) + 1;
    });
  I.order.forEach(function (n) {
    if (f && !n[f]) return;
    if (q && kbNames(n).join('\n').toLowerCase().indexOf(q) < 0 && !cardHit[n.id]) return;
    hit[n.id] = 1;
  });
  return { hit: hit, show: kbUp(Object.keys(hit)), cards: cardHit };
}
function kbTreeHTML() {
  var I = kbIdx(),
    V = kbVisible(),
    st = kbCurStats(),
    teach = kbTeaching(),
    h = '';
  (function walk(pid) {
    I.kids[pid].forEach(function (n) {
      if (V && !V.show[n.id]) return;
      var d = I.depth[n.id],
        kids = I.kids[n.id],
        open = V ? true : !!KB.open[n.id],
        s = st.by[n.id],
        fl = '';
      KB_FLAGS.forEach(function (f) {
        if (n[f[0]]) fl += '<i class="kb-f text-center fw-semibold ' + f[0] + '" title="' + f[1] + '">' + f[1].charAt(0) + '</i>';
      });
      h +=
        '<div class="kb-row d-flex align-items-center pe-1 d' +
        Math.min(d, 3) +
        (n.id === KB.cur && !KB.q.trim() ? ' on' : '') +
        (V && !V.hit[n.id] ? ' dim' : '') +
        '" style="padding-left:' +
        (4 + d * 14) +
        'px">' +
        (kids.length
          ? '<button class="kb-caret d-grid' +
            (open ? ' open' : '') +
            '" data-act="kb-fold" data-id="' +
            n.id +
            '" aria-label="展开或收起">' +
            ICON.chevron +
            '</button>'
          : '<span class="kb-caret d-grid none"></span>') +
        '<button class="kb-name d-flex align-items-center text-start" data-act="kb-go" data-id="' +
        n.id +
        '" title="' +
        esc(n.name) +
        '"><span class="t">' +
        esc(n.name) +
        '</span>' +
        fl +
        (teach === n.id ? '<i class="kb-now" title="教学进度里，当前班正在教这一节">在教</i>' : '') +
        '</button>' +
        (s && s.rate !== null
          ? '<i class="kb-dot rounded-circle ' +
            rateTone(s.rate) +
            '" data-tip="' +
            esc('班级得分率 <b>' + pct(s.rate) + '</b><br>' + s.n + ' 人次作答') +
            '"></i>'
          : '') +
        '<span class="kb-n text-end num" title="知识卡片">' +
        (I.cn[n.id] || '') +
        '</span>' +
        '<button class="kb-more d-grid" data-act="kb-node-menu" data-id="' +
        n.id +
        '" aria-label="更多操作">' +
        ICON.more +
        '</button></div>';
      if (kids.length && open) walk(n.id);
    });
  })('');
  return (
    h ||
    '<div class="muted" style="padding:18px 10px;font-size:12.5px;line-height:1.7">没有符合条件的知识点' +
      (KB.q ? '，换个词试试' : '') +
      '</div>'
  );
}
UI.act['kb-go'] = function (el) {
  var id = el.getAttribute('data-id');
  if (!kbNode(id)) return;
  UI.closePop();
  if (KV) UI.closeModal();
  if (KB.view !== 'tree') {
    KB.view = 'tree';
    KB.cur = id;
    KB.q = '';
    KB.type = '';
    S.settings.kbCur = id;
    UI.go('kb');
    return;
  }
  var same = KB.cur === id && !KB.q.trim();
  KB.cur = id;
  KB.type = '';
  if (KB.q.trim()) {
    KB.q = '';
    var qi = $('[data-inp="kb-q"]');
    if (qi) qi.value = '';
  }
  if (same && kbKids(id).length) KB.open[id] = !KB.open[id];
  else KB.open[id] = 1;
  kbPath(id).forEach(function (n) {
    if (n.id !== id) KB.open[n.id] = 1;
  });
  S.settings.kbCur = id;
  save();
  kbDrawMain(!same);
};
UI.act['kb-fold'] = function (el) {
  var id = el.getAttribute('data-id');
  KB.open[id] = !KB.open[id];
  var t = $('#kbTree'),
    s = t.scrollTop;
  t.innerHTML = kbTreeHTML();
  t.scrollTop = s;
};
UI.act['kb-open-all'] = function (el) {
  var I = kbIdx(),
    on = el.getAttribute('data-v') === '1';
  KB.open = {};
  I.order.forEach(function (n) {
    if (on ? I.kids[n.id].length : !I.depth[n.id]) KB.open[n.id] = 1;
  });
  if (!on)
    kbPath(KB.cur).forEach(function (n) {
      if (n.id !== KB.cur && I.depth[n.id] < 1) KB.open[n.id] = 1;
    });
  $('#kbTree').innerHTML = kbTreeHTML();
};
UI.act['kb-flag'] = function (el) {
  KB.flag = el.getAttribute('data-v');
  $$('.kb-side-h .chips button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
  $('#kbTree').innerHTML = kbTreeHTML();
};
UI.inp['kb-q'] = function (el) {
  KB.q = el.value;
  clearTimeout(KB.t);
  KB.t = setTimeout(function () {
    var t = $('#kbTree'),
      m = $('#kbMain');
    if (t) t.innerHTML = kbTreeHTML();
    if (m) m.innerHTML = kbMainHTML();
  }, 220);
};

/* ---------- 右边：一个知识点 ---------- */
function kbTagsHTML(n) {
  var h = '';
  if (n.lv) h += '<span class="badge gray" title="学习要求">' + KB_LV[n.lv] + '</span>';
  KB_FLAGS.forEach(function (f) {
    if (n[f[0]]) h += '<span class="badge ' + f[2] + '">' + f[1] + '</span>';
  });
  return h;
}
function kbLinkChips(ids) {
  return ids
    .map(function (id) {
      var x = kbNode(id);
      return x
        ? '<button class="kb-link d-inline-flex align-items-center" data-act="kb-go" data-id="' + id + '">' + esc(x.name) + '</button>'
        : '';
    })
    .join('');
}
function kbMainHTML() {
  if (KB.q.trim()) return kbSearchHTML();
  var I = kbIdx(),
    n = I.m[KB.cur];
  if (!n) return '<div class="card"><div class="empty">在左边选一个知识点</div></div>';
  var kids = I.kids[n.id],
    path = kbPath(n.id),
    st = kbCurStats().by[n.id],
    qn = kbQIdx().n[n.id] || 0,
    top = !n.pid,
    teach = kbTeaching() === n.id;
  var h = '<div class="card kb-head">';
  if (path.length > 1)
    h +=
      '<div class="kb-crumb d-flex align-items-center flex-wrap">' +
      path
        .slice(0, -1)
        .map(function (p) {
          return (
            '<button data-act="kb-go" data-id="' + p.id + '">' + esc(p.name) + '</button>' + ICON.chevron
          );
        })
        .join('') +
      '</div>';
  h +=
    '<div class="kb-title d-flex align-items-center gap-2 flex-wrap"><h2>' +
    esc(n.name) +
    '</h2>' +
    (top
      ? (n.sub ? '<span class="badge gray">' + esc(n.sub) + '</span>' : '') +
        (n.ed ? '<span class="badge gray">' + esc(n.ed) + '</span>' : '')
      : '') +
    kbTagsHTML(n) +
    (I.hrs[n.id] ? '<span class="badge gray">' + fmtNum(I.hrs[n.id]) + ' 课时</span>' : '') +
    (teach ? '<span class="badge green">正在教</span>' : '') +
    '<span class="grow"></span><button class="btn btn-sm btn-light" data-act="kb-edit" data-id="' +
    n.id +
    '">' +
    ICON.edit +
    '属性</button><button class="btn btn-sm btn-ghost btn-icon" data-act="kb-node-menu" data-id="' +
    n.id +
    '" aria-label="更多操作">' +
    ICON.more +
    '</button></div>';
  if (n.goal)
    h +=
      '<div class="kb-goal"><b>' +
      (kids.length ? '学习目标' : '课标要求') +
      '</b>' +
      mathHTML(n.goal) +
      '</div>';
  // 四个数：知识点 / 卡片 / 题库 / 掌握
  var types = {};
  kbCardsOf(n.id, true).forEach(function (c) {
    types[c.type] = (types[c.type] || 0) + 1;
  });
  var tsum = KB_TYPES.filter(function (t) {
    return types[t.id];
  })
    .slice(0, 3)
    .map(function (t) {
      return t.t + ' ' + types[t.id];
    })
    .join(' · ');
  h +=
    '<div class="kb-stats">' +
    (kids.length
      ? '<div class="kb-st"><div class="k">知识点</div><div class="v num">' +
        I.leaf[n.id] +
        '</div><div class="s">' +
        kids.length +
        ' 个下级' +
        (I.hrs[n.id] ? ' · 共 ' + fmtNum(I.hrs[n.id]) + ' 课时' : '') +
        '</div></div>'
      : '<div class="kb-st"><div class="k">学习要求</div><div class="v" style="font-size:19px">' +
        (n.lv ? KB_LV[n.lv] : '<span class="muted">未设置</span>') +
        '</div><div class="s">' +
        (n.lv
          ? ['', '知道是什么', '能说明道理', '能熟练地用', '能综合、灵活地用'][n.lv]
          : '<button class="lnk" data-act="kb-edit" data-id="' + n.id + '">去设置</button>') +
        '</div></div>') +
    '<div class="kb-st"><div class="k">知识卡片</div><div class="v num">' +
    I.cn[n.id] +
    '</div><div class="s">' +
    (tsum || '还没有卡片') +
    '</div></div>' +
    '<div class="kb-st"><div class="k">题库里的题</div><div class="v num">' +
    qn +
    '<small>道</small></div><div class="s">' +
    (qn
      ? '<button class="lnk" data-act="kb-qbank" data-id="' + n.id + '">去题库看</button>'
      : top
        ? '题目按知识点自动对上'
        : '<button class="lnk" data-act="kb-aiq" data-id="' + n.id + '">AI 出几道</button>') +
    '</div></div>' +
    '<div class="kb-st"><div class="k">班级掌握</div><div class="v num ' +
    (st && st.rate !== null ? rateTone(st.rate) + 'c' : '') +
    '">' +
    (st && st.rate !== null ? pct(st.rate) : '<span class="muted">—</span>') +
    '</div><div class="s">' +
    (st && st.rate !== null
      ? st.n + ' 人次作答 · <button class="lnk" data-act="kb-view" data-v="learn">看学情</button>'
      : '批改过带这个知识点的题就有了') +
    '</div></div></div>';
  // 前置 / 后续知识、题库里的别名
  var next = I.order
      .filter(function (x) {
        return x.pre.indexOf(n.id) >= 0;
      })
      .map(function (x) {
        return x.id;
      }),
    rel = '';
  if (n.pre.length) rel += '<div><span class="k">前置知识</span>' + kbLinkChips(n.pre) + '</div>';
  if (next.length) rel += '<div><span class="k">后续知识</span>' + kbLinkChips(next) + '</div>';
  if (n.alias.length)
    rel +=
      '<div><span class="k">题库里也叫</span>' +
      n.alias
        .map(function (a) {
          return '<span class="badge kp">' + esc(a) + '</span>';
        })
        .join('') +
      '</div>';
  if (rel) h += '<div class="kb-rel d-flex flex-column">' + rel + '</div>';
  h += '</div>';
  h +=
    '<div class="kb-acts d-flex gap-2 align-items-center flex-wrap"><button class="btn btn-sm btn-primary" data-act="kb-card-new">' +
    ICON.plus +
    '新建卡片</button><button class="btn btn-sm btn-light" data-act="kb-ai-cards" data-id="' +
    n.id +
    '">' +
    ICON.spark +
    'AI 整理卡片</button><button class="btn btn-sm btn-light" data-act="kb-cards-paste" data-id="' +
    n.id +
    '">' +
    ICON.up +
    '批量导入</button>' +
    '<span class="grow"></span>' +
    (top
      ? ''
      : '<button class="btn btn-sm btn-light" data-act="kb-practice" data-id="' +
        n.id +
        '">' +
        ICON.shuffle +
        '出巩固练习</button><button class="btn btn-sm btn-light" data-act="kb-prep" data-id="' +
        n.id +
        '">' +
        ICON.send2 +
        '拿去备课</button>') +
    '<button class="btn btn-sm btn-light" data-act="kb-print" data-id="' +
    n.id +
    '">' +
    ICON.print +
    '知识清单</button></div>';
  if (kids.length) h += kbKidsHTML(n);
  // 这个知识点错得最多的题
  var bad = st
    ? st.list
        .filter(function (it) {
          return it.got < it.full;
        })
        .sort(function (a, b) {
          return b.err - a.err;
        })
        .slice(0, 3)
    : [];
  if (bad.length && !kids.length)
    h +=
      '<div class="card kb-bad"><div class="kb-sec-h d-flex align-items-center flex-wrap"><div class="card-title">' +
      ICON.wrong +
      '学生错得最多的题</div><span class="grow"></span><button class="lnk" data-act="go" data-page="qwrong">去错题集</button></div>' +
      bad
        .map(function (it) {
          var wa = Object.keys(it.ans)
            .sort(function (a, b) {
              return it.ans[b] - it.ans[a];
            })
            .slice(0, 2);
          return (
            '<div class="kb-bad-r d-flex align-items-center"><div class="grow"><div class="t">' +
            (it.q.stem
              ? mathHTML(qShort(it.q, 70))
              : '第 ' + (it.i + 1) + ' 题（' + qtName(it.q.type) + '）') +
            '</div><div class="m muted">' +
            esc(it.p.title) +
            ' 第 ' +
            (it.i + 1) +
            ' 题' +
            (wa.length
              ? ' · 常见错误：' +
                wa
                  .map(function (a) {
                    return (
                      '<span class="badge red">' + esc(a.length > 16 ? a.slice(0, 16) + '…' : a) + '</span>'
                    );
                  })
                  .join(' ')
              : '') +
            '</div></div><b class="num ' +
            rateTone(it.rate) +
            'c">' +
            pct(it.err) +
            '</b><span class="muted wb-text-xs">' +
            (isObj(it.q) ? '错误率' : '失分率') +
            '</span></div>'
          );
        })
        .join('') +
      '</div>';
  return h + kbCardsBlockHTML(n);
}
function kbKidsHTML(n) {
  var I = kbIdx(),
    st = kbCurStats().by,
    qn = kbQIdx().n;
  return (
    '<div class="card kb-kids"><div class="kb-sec-h d-flex align-items-center flex-wrap"><div class="card-title">下级知识点</div><span class="grow"></span><button class="btn btn-xs btn-light" data-act="kb-add" data-id="' +
    n.id +
    '">' +
    ICON.plus +
    '添加</button></div>' +
    '<div class="kb-kid-list d-flex flex-column mt-2">' +
    I.kids[n.id]
      .map(function (k) {
        var s = st[k.id],
          r = s && s.rate !== null ? s.rate : null;
        return (
          '<button class="kb-kid" data-act="kb-go" data-id="' +
          k.id +
          '"><span class="nm">' +
          esc(k.name) +
          '</span><span class="tg">' +
          kbTagsHTML(k) +
          (I.kids[k.id].length ? '<span class="muted">' + I.leaf[k.id] + ' 个知识点</span>' : '') +
          '</span>' +
          '<span class="c num" title="知识卡片">' +
          (I.cn[k.id] ? I.cn[k.id] + ' 张卡片' : '<span class="muted">没有卡片</span>') +
          '</span><span class="c num" title="题库里的题">' +
          (qn[k.id] ? qn[k.id] + ' 道题' : '<span class="muted">—</span>') +
          '</span>' +
          '<span class="rt">' +
          (r !== null
            ? '<i class="' +
              rateTone(r) +
              '"><em style="width:' +
              Math.round(r * 100) +
              '%"></em></i><b class="num ' +
              rateTone(r) +
              'c">' +
              pct(r) +
              '</b>'
            : '<span class="muted wb-text-xs">还没有学情</span>') +
          '</span>' +
          ICON.chevron +
          '</button>'
        );
      })
      .join('') +
    '</div></div>'
  );
}
function kbCardsBlockHTML(n) {
  var I = kbIdx(),
    hasKids = I.kids[n.id].length > 0,
    all = kbCardsOf(n.id, hasKids && KB.deep),
    cnt = {};
  all.forEach(function (c) {
    cnt[c.type] = (cnt[c.type] || 0) + 1;
  });
  if (KB.type && !cnt[KB.type]) KB.type = '';
  var list = (
    KB.type
      ? all.filter(function (c) {
          return c.type === KB.type;
        })
      : all
  ).slice();
  var h =
    '<div class="kb-sec-h d-flex align-items-center flex-wrap kb-cards-h"><div class="card-title">知识卡片</div><div class="chips sm">' +
    (all.length
      ? '<button class="' +
        (!KB.type ? 'on' : '') +
        '" data-act="kb-type" data-v="">全部 ' +
        all.length +
        '</button>' +
        KB_TYPES.filter(function (t) {
          return cnt[t.id];
        })
          .map(function (t) {
            return (
              '<button class="' +
              (KB.type === t.id ? 'on' : '') +
              '" data-act="kb-type" data-v="' +
              t.id +
              '"><i class="kb-tdot rounded-circle" style="background:' +
              t.c +
              '"></i>' +
              t.t +
              ' ' +
              cnt[t.id] +
              '</button>'
            );
          })
          .join('')
      : '') +
    '</div><span class="grow"></span>' +
    (hasKids
      ? '<label class="chk muted wb-caption"><input type="checkbox" data-chg="kb-deep"' +
        (KB.deep ? ' checked' : '') +
        '>连下级的一起看</label>'
      : '') +
    '</div>';
  KB.ids = [];
  if (!list.length)
    return (
      h +
      '<div class="card"><div class="empty" style="padding:26px 12px">' +
      (hasKids && !KB.deep
        ? '这一级上没有直接挂卡片，勾上「连下级的一起看」'
        : '这个知识点还没有卡片。可以<button class="lnk" data-act="kb-card-new">新建一张</button>，或者让 <button class="lnk" data-act="kb-ai-cards" data-id="' +
          n.id +
          '">AI 先整理一套</button>，老师再改') +
      '</div></div>'
    );
  if (!hasKids) return h + kbSheetHTML(list);
  // 章、节：自己这一级的卡片摊开看；下级的按知识点排成小卡片，点开再看全文
  var own = list.filter(function (c) {
      return c.nid === n.id;
    }),
    sub = list.filter(function (c) {
      return c.nid !== n.id;
    });
  return h + (own.length ? kbSheetHTML(own) : '') + (sub.length ? kbTilesHTML(sub, 'node', n.id) : '');
}
/* 一个知识点的卡片排成一张「讲义」：左边是类型，右边是内容，同一类型的挨在一起 */
function kbSheetHTML(list) {
  var last = '';
  list = list.slice().sort(function (a, b) {
    return kbType(a.type).i - kbType(b.type).i || a.ct - b.ct;
  });
  return (
    '<div class="card kb-sheet">' +
    list
      .map(function (c) {
        var T = kbType(c.type),
          first = c.type !== last;
        last = c.type;
        return (
          '<div class="kb-srow' +
          (first ? ' first' : '') +
          '"><div class="kb-skind d-flex align-items-center fw-semibold text-nowrap" style="--c:' +
          T.c +
          '">' +
          (first ? '<i></i>' + T.t : '') +
          '</div>' +
          kbCardHTML(c, { doc: true }) +
          '</div>'
        );
      })
      .join('') +
    '</div>'
  );
}
UI.act['kb-type'] = function (el) {
  KB.type = el.getAttribute('data-v');
  kbDrawMain();
};
UI.chg['kb-deep'] = function (el) {
  KB.deep = el.checked;
  kbDrawMain();
};

/* ---------- 知识卡片 ---------- */
/* 带公式的多行文字：「- 」开头的行画成圆点列表，**x** 加粗 */
function kbRich(s) {
  return String(s || '')
    .split('\n')
    .map(function (ln) {
      var m = /^\s*[-•·]\s+/.exec(ln);
      var t = mathHTML(m ? ln.slice(m[0].length) : ln, { br: false }).replace(
        /\*\*([^*<>]{1,80})\*\*/g,
        '<b>$1</b>',
      );
      return '<div class="kb-ln' + (m ? ' li' : '') + '">' + (t || '&nbsp;') + '</div>';
    })
    .join('');
}
function kbCardText(c) {
  return (
    '【' +
    kbType(c.type).t +
    '】' +
    (c.title || '') +
    '\n' +
    mathPlain(c.body) +
    (c.more ? '\n' + mathPlain(c.more) : '')
  );
}
/* 摘要里的文字：按字数截断，不能把公式截成半个 */
function kbClip(s, n) {
  s = String(s || '')
    .replace(/\s*\n\s*/g, ' ')
    .trim();
  if (s.length <= n) return s;
  var t = s.slice(0, n),
    k = (t.match(/\$/g) || []).length;
  if (k % 2) t = t.slice(0, t.lastIndexOf('$'));
  return t.replace(/\s+$/, '') + '…';
}
function kbMdPlain(s) {
  return String(s || '')
    .replace(/^\s*#{1,4}\s+/gm, '')
    .replace(/\*\*([^*]+)\*\*/g, '$1')
    .replace(/^\s*[-*•>]\s+/gm, '')
    .replace(/^\s*\|?\s*:?-{2,}.*$/gm, '')
    .replace(/\|/g, ' ');
}
/* 成篇的文字（Markdown）里带公式的：先把公式换成记号，排好版再换回来（AI 助手的排版不认公式） */
function kbMd(md) {
  var ms = [];
  var s = MX.split(String(md || ''))
    .map(function (p) {
      if (!p.m) return p.v;
      ms.push(p);
      return '\u0001' + (ms.length - 1) + '\u0002';
    })
    .join('');
  return mdToHtml(s).replace(/\u0001(\d+)\u0002/g, function (_, i) {
    var p = ms[+i];
    return p ? MX.one(p.v, p) : '';
  });
}
function kbBodyHTML(c) {
  return c.md ? '<div class="md kb-md">' + kbMd(c.body) + '</div>' : kbRich(c.body);
}
/* 完整的一张卡片。o.path：卡片不在当前节点上时，显示它挂在哪儿（传当前节点 id，路径从它的下一级写起；传 'all' 写全）；
   o.doc：排在「讲义」里，类型已经写在左边了，卡片上不再重复；o.cls：附加的样式名 */
function kbCardHTML(c, o) {
  o = o || {};
  var T = kbType(c.type),
    u = c.img ? IMG.url(c.img) : '',
    q = c.qid ? qById(c.qid) : null,
    foot = '';
  if (o.path) {
    var p = kbPath(c.nid),
      from = 0;
    if (o.path !== 'all')
      p.forEach(function (x, i) {
        if (x.id === o.path) from = i + 1;
      });
    else from = p.length > 2 ? 1 : 0;
    foot +=
      '<button class="kb-at text-nowrap text-start" data-act="kb-go" data-id="' +
      c.nid +
      '" title="去这个知识点">' +
      esc(
        p
          .slice(from)
          .map(function (x) {
            return x.name;
          })
          .join(' › '),
      ) +
      '</button>';
  }
  c.tags.forEach(function (t) {
    foot += '<span class="badge gray">' + esc(t) + '</span>';
  });
  if (c.src) foot += '<span class="muted">' + esc(c.src) + '</span>';
  if (q)
    foot +=
      '<button class="lnk" data-act="qb-add" data-id="' +
      q.id +
      '" title="题库里有这道题，加到正在组的试卷里">' +
      ICON.plus +
      '加入试卷</button>';
  return (
    '<div class="kb-card' +
    (o.doc ? ' doc' : '') +
    (o.cls ? ' ' + o.cls : '') +
    '" data-id="' +
    c.id +
    '" style="--c:' +
    T.c +
    '">' +
    '<div class="kb-card-h">' +
    (o.doc ? '' : '<span class="kb-type">' + T.t + '</span>') +
    (c.title ? '<b>' + esc(c.title) + '</b>' : '') +
    '<span class="grow"></span>' +
    '<button class="kb-ic d-grid' +
    (c.star ? ' on' : '') +
    '" data-act="kb-card-star" data-id="' +
    c.id +
    '" title="' +
    (c.star ? '取消收藏' : '收藏') +
    '" aria-label="收藏">' +
    ICON.star +
    '</button>' +
    '<button class="kb-ic d-grid" data-act="kb-card-edit" data-id="' +
    c.id +
    '" title="编辑" aria-label="编辑">' +
    ICON.edit +
    '</button>' +
    '<button class="kb-ic d-grid" data-act="kb-card-menu" data-id="' +
    c.id +
    '" title="更多" aria-label="更多">' +
    ICON.more +
    '</button></div>' +
    (c.body ? '<div class="kb-card-b">' + kbBodyHTML(c) + '</div>' : '') +
    (u
      ? '<img class="kb-card-img mt-2" src="' + u + '" alt="卡片配图" data-act="kb-img" data-id="' + c.id + '">'
      : c.img
        ? '<div class="q-img miss">' +
          (IMG.loaded ? '图片丢失了，可以在编辑里重新上传' : '图片加载中…') +
          '</div>'
        : '') +
    (c.more
      ? T.fold
        ? '<details class="kb-card-m"><summary>' +
          T.b +
          '</summary><div>' +
          kbRich(c.more) +
          '</div></details>'
        : '<div class="kb-card-m">' + kbRich(c.more) + '</div>'
      : '') +
    (foot ? '<div class="kb-card-f d-flex flex-wrap align-items-center">' + foot + '</div>' : '') +
    '</div>'
  );
}
/* 紧凑的小卡片：类型、标题、两行摘要，大小一样，点开看全文。o.at：右下角写它挂在哪个知识点上 */
function kbTileHTML(c, o) {
  o = o || {};
  var T = kbType(c.type),
    body = c.md ? kbMdPlain(c.body) : c.body,
    lines = body.split('\n').filter(function (l) {
      return l.trim();
    });
  var title = c.title ? esc(c.title) : mathHTML(kbClip(lines[0] || '', 36), { br: false }),
    text = c.title ? body : lines.slice(1).join(' ') || c.more;
  return (
    '<button class="kb-tile d-flex flex-column text-start" data-act="kb-card-open" data-id="' +
    c.id +
    '" style="--c:' +
    T.c +
    '"><span class="kb-tile-h d-flex align-items-center"><span class="kb-type">' +
    T.t +
    '</span><span class="grow"></span>' +
    (c.img ? '<i class="im" title="有配图">' + ICON.img + '</i>' : '') +
    (c.star ? '<i class="st" title="已收藏">' + ICON.star + '</i>' : '') +
    '</span>' +
    '<b>' +
    title +
    '</b><span class="kb-tile-b">' +
    mathHTML(kbClip(text, 110), { br: false }) +
    '</span>' +
    (o.at ? '<span class="kb-tile-f mt-auto text-nowrap">' + esc(o.at) + '</span>' : '') +
    '</button>'
  );
}
/* 一批卡片分成几组。by：'chap' 按章（组里再按节分小标题）/ 'type' 按类型 / 'node' 按 top 下面的各个知识点 */
function kbTileGroups(list, by, top) {
  var I = kbIdx(),
    pos = {},
    groups = [],
    gm = {},
    deep = 0;
  I.order.forEach(function (n, i) {
    pos[n.id] = i;
    if (I.depth[n.id] > deep) deep = I.depth[n.id];
  });
  var gd = deep >= 2 ? 1 : 0,
    base = top && I.m[top] ? I.depth[top] + 1 : 0,
    multi = I.kids[''].length > 1;
  function anc(id, d) {
    var p = kbPath(id);
    return p[Math.min(d, p.length - 1)];
  }
  list = list.slice().sort(function (a, b) {
    return pos[a.nid] - pos[b.nid] || kbType(a.type).i - kbType(b.type).i || a.ct - b.ct;
  });
  list.forEach(function (c) {
    var key,
      name,
      sub = '',
      color = '',
      p = kbPath(c.nid),
      g1;
    if (by === 'type') {
      var T = kbType(c.type);
      key = 't:' + T.id;
      name = T.t;
      color = T.c;
      g1 = anc(c.nid, gd);
      sub = g1 ? g1.name : '';
    } else if (by === 'node') {
      g1 = anc(c.nid, base);
      key = 'n:' + g1.id;
      name = g1.name;
      sub = p.length - 1 > base ? p[p.length - 1].name : '';
    } else {
      g1 = anc(c.nid, gd);
      key = 'n:' + g1.id;
      name = (multi && gd ? p[0].name + ' · ' : '') + g1.name;
      var g2 = p.length - 1 > gd ? anc(c.nid, gd + 1) : null;
      sub = g2 ? g2.name : '';
    }
    var g = gm[key];
    if (!g) {
      g = gm[key] = {
        key: key,
        name: name,
        color: color,
        nid: by === 'type' ? '' : g1.id,
        subs: [],
        sm: {},
        n: 0,
        ord: by === 'type' ? kbType(c.type).i : groups.length,
      };
      groups.push(g);
    }
    var sg = g.sm[sub];
    if (!sg) {
      sg = g.sm[sub] = { name: sub, cards: [] };
      g.subs.push(sg);
    }
    sg.cards.push(c);
    g.n++;
  });
  return groups.sort(function (a, b) {
    return a.ord - b.ord;
  });
}
function kbTilesHTML(list, by, top) {
  var I = kbIdx(),
    fold = KB.cf.fold || (KB.cf.fold = {});
  KB.ids = [];
  return (
    '<div class="kb-groups d-flex flex-column">' +
    kbTileGroups(list, by, top)
      .map(function (g) {
        var shut = !!fold[g.key];
        var h =
          '<section class="kb-grp' +
          (shut ? ' shut' : '') +
          '"><div class="kb-grp-h d-flex align-items-center"><button class="kb-grp-t d-flex align-items-center text-nowrap" data-act="kbc-fold" data-k="' +
          esc(g.key) +
          '" aria-expanded="' +
          (shut ? 'false' : 'true') +
          '">' +
          ICON.chevron +
          (g.color ? '<i class="kb-tdot rounded-circle" style="background:' + g.color + '"></i>' : '') +
          '<b>' +
          esc(g.name) +
          '</b><span class="num">' +
          g.n +
          ' 张</span></button><i class="ln"></i>' +
          (g.nid
            ? '<button class="lnk" data-act="kb-go" data-id="' +
              g.nid +
              '">' +
              (by === 'node' ? '去这个知识点' : '去这一章') +
              '</button>'
            : '') +
          '</div>';
        if (!shut) {
          h += '<div class="kb-tiles d-grid">';
          g.subs.forEach(function (sg) {
            sg.cards.forEach(function (c) {
              KB.ids.push(c.id);
              var n = I.m[c.nid];
              h += kbTileHTML(c, { at: n && n.name !== g.name ? n.name : '' });
            });
          });
          h += '</div>';
        } else
          g.subs.forEach(function (sg) {
            sg.cards.forEach(function (c) {
              KB.ids.push(c.id);
            });
          });
        return h + '</section>';
      })
      .join('') +
    '</div>'
  );
}
/* 点开一张小卡片：在弹窗里看全文，可以上一张、下一张地翻（键盘 ← →） */
var KV = null;
function kbCardView(id, ids) {
  ids = (ids && ids.indexOf(id) >= 0 ? ids : [id]).slice();
  KV = { ids: ids, i: ids.indexOf(id) };
  UI.modal({
    title: '知识卡片',
    wide: true,
    cls: 'kb-view',
    noFocus: true,
    body: '<div id="kvBody"></div>',
    foot: '<div id="kvFoot" class="kb-view-f d-flex align-items-center gap-2 w-100"></div>',
    onClose: function () {
      KV = null;
    },
  });
  renderKV();
}
function renderKV() {
  if (!KV) return;
  KV.ids = KV.ids.filter(function (x) {
    return kbCard(x);
  });
  if (!KV.ids.length) {
    UI.closeModal();
    return;
  }
  KV.i = clamp(KV.i, 0, KV.ids.length - 1);
  var c = kbCard(KV.ids[KV.i]),
    b = $('#kvBody'),
    f = $('#kvFoot');
  if (!b) return;
  b.innerHTML = kbCardHTML(c, { path: 'all', cls: 'flat read' });
  var d = b.querySelector('details');
  if (d) d.open = true;
  f.innerHTML =
    '<button class="btn btn-light" data-act="kv-nav" data-d="-1"' +
    (KV.i ? '' : ' disabled') +
    '>' +
    ICON.back +
    '上一张</button><span class="muted num">' +
    (KV.i + 1) +
    ' / ' +
    KV.ids.length +
    '</span><button class="btn btn-light" data-act="kv-nav" data-d="1"' +
    (KV.i < KV.ids.length - 1 ? '' : ' disabled') +
    '>下一张' +
    ICON.fwd +
    '</button>' +
    '<span class="grow"></span><button class="btn btn-primary" data-act="kb-card-edit" data-id="' +
    c.id +
    '">' +
    ICON.edit +
    '编辑</button>';
}
UI.act['kb-card-open'] = function (el) {
  kbCardView(el.getAttribute('data-id'), KB.ids);
};
UI.act['kv-nav'] = function (el) {
  if (!KV) return;
  KV.i += +el.getAttribute('data-d');
  renderKV();
};
document.addEventListener('keydown', function (e) {
  if (!KV || !$('#kvBody') || e.altKey || e.ctrlKey || e.metaKey) return;
  var t = e.target && e.target.tagName;
  if (t === 'INPUT' || t === 'TEXTAREA' || t === 'SELECT') return;
  if (e.key === 'ArrowLeft' && KV.i > 0) {
    KV.i--;
    renderKV();
  } else if (e.key === 'ArrowRight' && KV.i < KV.ids.length - 1) {
    KV.i++;
    renderKV();
  }
});
UI.act['kb-img'] = function (el) {
  var c = kbCard(el.getAttribute('data-id'));
  if (c && IMG.url(c.img)) UI.lightbox(IMG.url(c.img), c.title || '');
};
UI.act['kb-card-star'] = function (el) {
  var c = kbCard(el.getAttribute('data-id'));
  if (!c) return;
  c.star = c.star ? 0 : 1;
  save();
  el.classList.toggle('on', !!c.star);
  el.title = c.star ? '取消收藏' : '收藏';
  if (KB.view === 'cards') kbCardsRedraw();
  else if (KV) kbDrawMain();
};
UI.act['kb-card-menu'] = function (el) {
  var c = kbCard(el.getAttribute('data-id')),
    r = el.getBoundingClientRect();
  if (!c) return;
  KB.at = { x: r.left + r.width / 2, y: r.bottom - 6 };
  UI.pop(
    '<div class="menu"><button data-act="kb-card-copy" data-id="' +
      c.id +
      '">' +
      ICON.copy +
      '复制文字</button><button data-act="kb-card-move" data-id="' +
      c.id +
      '">' +
      ICON.swap +
      '移到别的知识点</button>' +
      (c.type === 'example' && !(c.qid && qById(c.qid))
        ? '<button data-act="kb-card-toq" data-id="' + c.id + '">' + ICON.layers + '存进题库</button>'
        : '') +
      '<button data-act="kb-card-dup" data-id="' +
      c.id +
      '">' +
      ICON.plus +
      '复制一张</button><button data-act="kb-card-del" data-id="' +
      c.id +
      '" style="color:var(--red)">' +
      ICON.trash +
      '删除</button></div>',
    KB.at.x,
    KB.at.y,
  );
  if ($('#modalHost .modal')) kbPopFix();
};
UI.act['kb-card-copy'] = function (el) {
  var c = kbCard(el.getAttribute('data-id'));
  UI.closePop();
  if (c) copyText(kbCardText(c));
};
UI.act['kb-card-dup'] = function (el) {
  var c = kbCard(el.getAttribute('data-id'));
  UI.closePop();
  if (!c) return;
  var x = kbNormCard(Object.assign({}, deepClone(c), { id: '', ct: Date.now(), ut: Date.now(), star: 0 }));
  S.kb.cards.push(x);
  save();
  kbDraw();
  kbCardEdit(x);
};
UI.act['kb-card-del'] = function (el) {
  var c = kbCard(el.getAttribute('data-id'));
  UI.closePop();
  if (!c) return;
  UI.confirm(
    '删除这张卡片',
    '【' +
      kbType(c.type).t +
      '】' +
      esc(c.title || mathPlain(c.body).slice(0, 40)) +
      '<br>删掉以后找不回来。',
    '删除',
    function () {
      S.kb.cards = S.kb.cards.filter(function (x) {
        return x !== c;
      });
      save();
      IMG.gc();
      kbDraw();
    },
    true,
  );
};
UI.act['kb-card-move'] = function (el) {
  var c = kbCard(el.getAttribute('data-id'));
  if (!c) return;
  kbPick(KB.at, { title: '移到哪个知识点', cur: c.nid }, function (id) {
    c.nid = id;
    c.ut = Date.now();
    save();
    kbDraw();
    renderKV();
    UI.toast('已移到「' + kbNode(id).name + '」');
  });
};
/* 例题卡片 → 题库里的一道题 */
UI.act['kb-card-toq'] = function (el) {
  var c = kbCard(el.getAttribute('data-id')),
    n = c && kbNode(c.nid);
  UI.closePop();
  if (!c || !n) return;
  var root = kbPath(n.id)[0],
    q = {
      type: 'answer',
      stem: c.body,
      ans: c.more,
      kp: [kbPlain(n.name)],
      sub: (root && root.sub) || ownName(),
      img: c.img,
      diff: 2,
    };
  saveToBank([q], '知识库例题');
  c.qid = q.qid;
  save();
  kbDraw();
  renderKV();
  UI.toast('已存进题库，知识点是「' + kbPlain(n.name) + '」。题型和答案可以去题库里再改');
};

/* ---------- 卡片编辑 ---------- */
var KC = null;
function kbCardEdit(c, nid, type) {
  var at = nid || (KB.view === 'tree' ? KB.cur : '') || KB.cur;
  KC = { c: kbNormCard(c ? deepClone(c) : { nid: at, type: type || KB.type || 'concept' }), old: c || null };
  if (!c) KC.c.id = '';
  UI.modal({
    title: c ? '编辑知识卡片' : '新建知识卡片',
    wide: true,
    body: '<div id="kcBody" class="kc"></div>',
    foot:
      (c ? '' : '<label class="chk me-auto"><input type="checkbox" id="kcAgain"> 保存后接着新建</label>') +
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kc-save">保存</button>',
    mount: function (host) {
      host.querySelector('#kcBody').addEventListener('paste', function (e) {
        var cd = e.clipboardData,
          it =
            cd &&
            Array.prototype.filter.call(cd.items || [], function (x) {
              return x.type && x.type.indexOf('image') === 0;
            })[0];
        if (
          !it ||
          (cd.getData('text/plain') || '').trim() ||
          /<m:oMath|msEquation|<math/i.test(cd.getData('text/html') || '')
        )
          return;
        e.preventDefault();
        kcSetImg(it.getAsFile());
      });
    },
  });
  renderKC();
}
function renderKC() {
  var el = $('#kcBody');
  if (!el || !KC) return;
  var c = KC.c,
    T = kbType(c.type),
    n = kbNode(c.nid),
    q = c.qid ? qById(c.qid) : null,
    h = '';
  h +=
    '<div class="field"><label>类型</label><div class="chips kc-types">' +
    KB_TYPES.map(function (t) {
      return (
        '<button type="button" class="' +
        (c.type === t.id ? 'on' : '') +
        '" data-act="kc-type" data-v="' +
        t.id +
        '"><i class="kb-tdot rounded-circle" style="background:' +
        t.c +
        '"></i>' +
        t.t +
        '</button>'
      );
    }).join('') +
    '</div></div>';
  h +=
    '<div class="row2"><div class="field"><label>标题</label><input class="form-control" id="kcTitle" value="' +
    esc(c.title) +
    '" data-inp="kc-f" data-k="title" placeholder="给卡片起个名字，如：平方差公式"></div>' +
    '<div class="field"><label>挂在哪个知识点<span class="req">*</span></label><button type="button" class="form-control kc-node text-start text-nowrap" data-act="kc-node">' +
    (n ? esc(kbPathText(n.id, kbPath(n.id).length > 2 ? 1 : 0)) : '<span class="muted">点这里选</span>') +
    '</button></div></div>';
  h +=
    '<div class="field"><label class="mx-lab d-flex align-items-center gap-1">' +
    T.a +
    '<span class="req">*</span>' +
    mxBtn('#kcText') +
    '</label><textarea class="form-control" id="kcText" data-inp="kc-f" data-k="body" data-mx style="min-height:112px" placeholder="' +
    esc(KB_PH[c.type] || '') +
    '">' +
    esc(c.body) +
    '</textarea>' +
    '<div class="hint">一行一条；「- 」开头的行显示成圆点。从 Word 复制带公式的内容直接粘贴，公式会自动转好。要配图：截图后在这里 Ctrl+V 粘贴，或者<label class="lnk">上传图片<input type="file" accept="image/*" hidden data-chg="kc-img"></label>。</div>' +
    (c.img
      ? '<div class="qe-img d-flex align-items-end mt-2">' +
        (IMG.url(c.img) ? '<img class="q-img" src="' + IMG.url(c.img) + '" alt="配图">' : '') +
        '<button class="btn btn-xs btn-light" data-act="kc-img-del">' +
        ICON.trash +
        '去掉图片</button></div>'
      : '') +
    '</div>';
  h +=
    '<div class="field"><label class="mx-lab d-flex align-items-center gap-1">' +
    T.b +
    '<span class="muted fw-normal">（选填' +
    (T.fold ? '，看卡片时默认收起' : '') +
    '）</span>' +
    mxBtn('#kcMore') +
    '</label><textarea class="form-control" id="kcMore" data-inp="kc-f" data-k="more" data-mx style="min-height:72px">' +
    esc(c.more) +
    '</textarea></div>';
  if (c.type === 'example')
    h +=
      '<div class="kc-q d-flex align-items-center gap-2 flex-wrap">' +
      (q ? ICON.link + '已经对上题库里的题：' + esc(qShort(q, 30)) : '例题可以直接用题库里的题') +
      '<button type="button" class="btn btn-xs btn-light" data-act="kc-q">' +
      ICON.layers +
      '从题库选一道题</button>' +
      (q ? '<button type="button" class="btn btn-xs btn-ghost" data-act="kc-q-off">不关联</button>' : '') +
      '</div>';
  h +=
    '<div class="row2"><div class="field"><label>标签<span class="muted fw-normal">（选填）</span></label><input class="form-control" value="' +
    esc(c.tags.join('，')) +
    '" data-inp="kc-f" data-k="tags" placeholder="如：中考高频，数形结合"></div>' +
    '<div class="field"><label>来源<span class="muted fw-normal">（选填）</span></label><input class="form-control" value="' +
    esc(c.src) +
    '" data-inp="kc-f" data-k="src" placeholder="如：教材 P108、教参、中考真题"></div></div>';
  el.innerHTML = h;
  mxPrevAll(el);
}
UI.inp['kc-f'] = function (el) {
  var k = el.getAttribute('data-k');
  KC.c[k] = k === 'tags' ? kbSplit(el.value).slice(0, 8) : el.value;
};
UI.act['kc-type'] = function (el) {
  KC.c.type = el.getAttribute('data-v');
  renderKC();
};
UI.chg['kc-img'] = function (el) {
  var f = el.files[0];
  if (f) kcSetImg(f);
  el.value = '';
};
UI.act['kc-img-del'] = function () {
  KC.c.img = '';
  renderKC();
};
function kcSetImg(f) {
  shrinkImage(f, 1000, 0.85).then(
    function (d) {
      var id = uid('ki');
      IMG.put(id, d);
      KC.c.img = id;
      renderKC();
      UI.toast('已加上配图');
    },
    function (e) {
      UI.toast(e.message, 3500);
    },
  );
}
UI.act['kc-node'] = function (el) {
  kbPick(el, { title: '挂在哪个知识点', cur: KC.c.nid }, function (id) {
    KC.c.nid = id;
    renderKC();
  });
};
UI.act['kc-q-off'] = function () {
  delete KC.c.qid;
  renderKC();
};
UI.act['kc-q'] = function (el) {
  var r = el.getBoundingClientRect(),
    near = KC.c.nid ? kbQsOf(KC.c.nid) : [],
    list = near.length
      ? near
      : S.qb.slice().sort(function (a, b) {
          return b.ct - a.ct;
        });
  if (!list.length) {
    UI.toast('题库里还没有题');
    return;
  }
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">' +
      (near.length ? '这个知识点的题（' + near.length + ' 道）' : '题库里的题') +
      '</div><div class="kpk-list d-flex flex-column">' +
      list
        .slice(0, 60)
        .map(function (q) {
          return (
            '<button data-act="kc-q-pick" data-id="' +
            q.id +
            '"><span class="badge gray">' +
            qtName(q.type) +
            '</span><span class="t">' +
            esc(qShort(q, 34)) +
            '</span></button>'
          );
        })
        .join('') +
      '</div>',
    r.left + r.width / 2,
    r.top - 4,
  );
  kbPopFix(340);
};
UI.act['kc-q-pick'] = function (el) {
  var q = qById(el.getAttribute('data-id'));
  UI.closePop();
  if (!q) return;
  var c = KC.c;
  c.body =
    q.stem +
    (q.opts.length
      ? '\n' +
        q.opts
          .map(function (o, i) {
            return OPT_L[i] + '. ' + o;
          })
          .join('\n')
      : '');
  c.more = (q.ans ? '答案：' + q.ans : '') + (q.ana ? (q.ans ? '\n' : '') + q.ana : '');
  c.qid = q.id;
  if (q.img && !c.img) c.img = q.img;
  if (!c.title) c.title = q.kp[0] || '';
  renderKC();
};
UI.act['kc-save'] = function () {
  var c = KC.c;
  c.title = String(c.title || '').trim();
  c.body = String(c.body || '').trim();
  if (!c.body && !c.img) {
    UI.toast('请填写内容');
    var t = $('#kcText');
    if (t) t.focus();
    return;
  }
  if (!kbNode(c.nid)) {
    UI.toast('请选一下挂在哪个知识点');
    return;
  }
  var again = $('#kcAgain') && $('#kcAgain').checked,
    out = kbNormCard(c),
    old = KC.old;
  if (old) {
    out.id = old.id;
    out.ct = old.ct;
    out.ut = Date.now();
    S.kb.cards[S.kb.cards.indexOf(old)] = out;
  } else S.kb.cards.push(out);
  save();
  IMG.gc();
  UI.closeModal();
  kbDraw();
  UI.toast(old ? '已保存' : '已加到「' + kbNode(out.nid).name + '」');
  if (again) kbCardEdit(null, out.nid, out.type);
};
UI.act['kb-card-new'] = function () {
  if (!S.kb.nodes.length) return;
  kbCardEdit(null);
};
UI.act['kb-card-edit'] = function (el) {
  var c = kbCard(el.getAttribute('data-id'));
  if (c) kbCardEdit(c);
};

/* ---------- 节点菜单：添加、属性、排序、移动、删除 ---------- */
UI.act['kb-node-menu'] = function (el) {
  var id = el.getAttribute('data-id'),
    n = kbNode(id),
    r = el.getBoundingClientRect();
  if (!n) return;
  var sib = kbKids(n.pid),
    i = sib.indexOf(n);
  KB.at = { x: r.left + r.width / 2, y: r.bottom - 6 };
  function b(act, ico, t, dis, red) {
    return (
      '<button data-act="' +
      act +
      '" data-id="' +
      id +
      '"' +
      (dis ? ' disabled' : '') +
      (red ? ' style="color:var(--red)"' : '') +
      '>' +
      ico +
      t +
      '</button>'
    );
  }
  UI.pop(
    '<div class="menu">' +
      b('kb-add', ICON.plus, '添加下级') +
      b('kb-add-sib', ICON.list, '在后面添加同级') +
      b('kb-edit', ICON.edit, '属性：要求、重难点、别名') +
      '<hr>' +
      b('kb-up', ICON.arrowUp, '上移', i <= 0) +
      b('kb-down', ICON.arrowDown, '下移', i >= sib.length - 1) +
      b('kb-in', ICON.indent, '降一级（放进上一条里面）', i <= 0) +
      b('kb-out', ICON.outdent, '升一级', !n.pid) +
      b('kb-move', ICON.swap, '移动到…') +
      '<hr>' +
      b('kb-print', ICON.print, '打印知识清单') +
      b('kb-exp', ICON.down, '导出这一部分（知识包）') +
      b('kb-del', ICON.trash, '删除', false, true) +
      '</div>',
    KB.at.x,
    KB.at.y,
  );
};
function kbAfterMove(id) {
  save();
  kbPath(id).forEach(function (n) {
    if (n.id !== id) KB.open[n.id] = 1;
  });
  kbDraw();
}
UI.act['kb-up'] = function (el) {
  var id = el.getAttribute('data-id');
  UI.closePop();
  if (kbShift(id, -1)) kbAfterMove(id);
};
UI.act['kb-down'] = function (el) {
  var id = el.getAttribute('data-id');
  UI.closePop();
  if (kbShift(id, 1)) kbAfterMove(id);
};
UI.act['kb-in'] = function (el) {
  var id = el.getAttribute('data-id');
  UI.closePop();
  if (kbIndent(id)) kbAfterMove(id);
};
UI.act['kb-out'] = function (el) {
  var id = el.getAttribute('data-id');
  UI.closePop();
  if (kbOutdent(id)) kbAfterMove(id);
};
UI.act['kb-move'] = function (el) {
  var id = el.getAttribute('data-id'),
    n = kbNode(id);
  if (!n) return;
  kbPick(
    KB.at,
    { title: '把「' + n.name + '」移到哪里', not: kbSubSet(id), top: true, cur: n.pid },
    function (pid) {
      if (kbMoveTo(id, pid)) {
        kbAfterMove(id);
        UI.toast('已移动');
      }
    },
  );
};
UI.act['kb-del'] = function (el) {
  var id = el.getAttribute('data-id'),
    n = kbNode(id);
  UI.closePop();
  if (!n) return;
  var sub = kbSub(id),
    nc = kbCardsOf(id, true).length;
  UI.confirm(
    '删除「' + esc(n.name) + '」',
    (sub.length > 1 ? '连同下面的 ' + (sub.length - 1) + ' 个知识点' : '这个知识点') +
      (nc ? '和 ' + nc + ' 张卡片' : '') +
      '会一起删除，找不回来。题库里的题不受影响。',
    '删除',
    function () {
      var p = n.pid;
      kbDel(id);
      if (KB.cur === id || !kbNode(KB.cur)) KB.cur = kbNode(p) ? p : '';
      S.settings.kbCur = KB.cur;
      save();
      IMG.gc();
      kbDraw();
    },
    true,
  );
};

/* 添加：一行一个，也可以粘贴一整段目录 */
function kbAddModal(pid, after) {
  var p = kbNode(pid);
  UI.modal({
    title: p ? '在「' + esc(p.name) + '」' + (after ? '后面' : '下面') + '添加' : '新建一册 / 一个模块',
    wide: true,
    body:
      (p
        ? ''
        : '<div class="row2"><div class="field"><label>学科</label><input class="form-control" id="kaSub" value="' +
          esc(S.settings.teacher.subject || '') +
          '" placeholder="如：数学"></div><div class="field"><label>教材版本<span class="muted fw-normal">（选填）</span></label><input class="form-control" id="kaEd" placeholder="如：人教版"></div></div>') +
      '<div class="field"><label>名称<span class="req">*</span></label><textarea class="form-control" id="kaText" data-inp="ka-text" style="min-height:' +
      (p ? 96 : 150) +
      'px" placeholder="' +
      (p
        ? '一行一个，如：\n平方差公式\n完全平方公式'
        : '第一行写册名，下面可以接着贴目录，如：\n八年级上册\n第十一章 三角形\n11.1 与三角形有关的线段\n11.2 与三角形有关的角') +
      '" autofocus></textarea>' +
      '<div class="hint">一行一个。可以一次粘贴一整段目录：用缩进，或者「第 X 章、14.1、（1）」这样的编号表示层级；行尾可以带（3 课时）（重点）（掌握）。</div></div><div id="kaPrev"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kb-add-ok">添加</button>',
  });
  UI.modalCtx.pid = pid || '';
  UI.modalCtx.after = after || '';
}
function kbOutlineHTML(list, max) {
  return (
    '<div class="kb-outline">' +
    list
      .slice(0, max || 200)
      .map(function (x) {
        var tg =
          (x.lv ? '<span class="badge gray">' + KB_LV[x.lv] + '</span>' : '') +
          KB_FLAGS.map(function (f) {
            return x[f[0]] ? '<span class="badge ' + f[2] + '">' + f[1] + '</span>' : '';
          }).join('') +
          (x.hrs ? '<span class="muted">' + fmtNum(x.hrs) + ' 课时</span>' : '');
        return (
          '<div class="d' +
          Math.min(x.d, 3) +
          '" style="padding-left:' +
          x.d * 18 +
          'px"><i></i>' +
          esc(x.name) +
          tg +
          '</div>'
        );
      })
      .join('') +
    (list.length > (max || 200)
      ? '<div class="muted">……还有 ' + (list.length - (max || 200)) + ' 个</div>'
      : '') +
    '</div>'
  );
}
UI.inp['ka-text'] = function (el) {
  var list = kbParseOutline(el.value),
    pv = $('#kaPrev');
  if (!pv) return;
  pv.innerHTML =
    list.length > 1
      ? '<div class="flabel" style="margin-bottom:6px">会添加 ' +
        list.length +
        ' 个，层级是这样的：</div>' +
        kbOutlineHTML(list, 60)
      : '';
};
UI.act['kb-add'] = function (el) {
  UI.closePop();
  kbAddModal(el.getAttribute('data-id') || '', '');
};
UI.act['kb-add-sib'] = function (el) {
  var n = kbNode(el.getAttribute('data-id'));
  UI.closePop();
  if (n) kbAddModal(n.pid, n.id);
};
UI.act['kb-add-ok'] = function () {
  var ctx = UI.modalCtx,
    list = kbParseOutline($('#kaText').value);
  if (!list.length) {
    $('#kaText').focus();
    UI.toast('先写上名称');
    return;
  }
  var sub = $('#kaSub') ? $('#kaSub').value.trim() : '',
    ed = $('#kaEd') ? $('#kaEd').value.trim() : '';
  var made = kbAddList(ctx.pid, list),
    tops = made.filter(function (n) {
      return n.pid === ctx.pid;
    });
  if (!ctx.pid)
    tops.forEach(function (n) {
      if (sub) n.sub = sub;
      if (ed) n.ed = ed;
    });
  if (ctx.after) {
    // 排到指定的那一条后面
    var ids = kbKids(ctx.pid)
      .map(function (x) {
        return x.id;
      })
      .filter(function (x) {
        return !tops.some(function (t) {
          return t.id === x;
        });
      });
    Array.prototype.splice.apply(
      ids,
      [ids.indexOf(ctx.after) + 1, 0].concat(
        tops.map(function (t) {
          return t.id;
        }),
      ),
    );
    kbReorder(ids);
  }
  made.forEach(function (n) {
    if (kbKids(n.id).length) KB.open[n.id] = 1;
  });
  if (ctx.pid) KB.open[ctx.pid] = 1;
  KB.view = 'tree';
  KB.cur = made[0].id;
  KB.q = '';
  KB.flag = '';
  S.settings.kbCur = KB.cur;
  save();
  UI.closeModal();
  kbDraw();
  UI.toast('已添加 ' + made.length + ' 个');
};

/* 属性 */
var KN = null;
function kbNodeEdit(id) {
  var n = kbNode(id);
  if (!n) return;
  KN = { id: id, lv: n.lv, key: n.key, hard: n.hard, exam: n.exam, pre: n.pre.slice() };
  var top = !n.pid,
    leaf = !kbKids(id).length;
  UI.modal({
    title: top ? '这一册的属性' : '知识点属性',
    wide: true,
    body:
      '<div class="field"><label>名称<span class="req">*</span></label><input class="form-control" id="knName" value="' +
      esc(n.name) +
      '"></div>' +
      (top
        ? '<div class="row2"><div class="field"><label>学科</label><input class="form-control" id="knSub" value="' +
          esc(n.sub || '') +
          '" placeholder="如：数学"></div><div class="field"><label>教材版本</label><input class="form-control" id="knEd" value="' +
          esc(n.ed || '') +
          '" placeholder="如：人教版"></div></div>'
        : '<div class="row2"><div class="field"><label>学习要求</label><div class="seg light" id="knLv">' +
          KB_LV.map(function (t, i) {
            return (
              '<button type="button" class="' +
              (KN.lv === i ? 'on' : '') +
              '" data-act="kn-lv" data-v="' +
              i +
              '">' +
              (t || '不设') +
              '</button>'
            );
          }).join('') +
          '</div><div class="hint">课程标准对这个知识点的要求：了解 → 理解 → 掌握 → 运用，一级比一级高</div></div>' +
          '<div class="field"><label>标记</label><div class="chips" id="knFl">' +
          KB_FLAGS.map(function (f) {
            return (
              '<button type="button" class="' +
              (KN[f[0]] ? 'on' : '') +
              '" data-act="kn-fl" data-v="' +
              f[0] +
              '">' +
              f[1] +
              '</button>'
            );
          }).join('') +
          '</div><div class="hint">目录里可以只看重点、难点、考点</div></div></div>') +
      '<div class="row2"><div class="field"><label>建议课时<span class="muted fw-normal">（选填）</span></label><input class="form-control num" id="knHrs" value="' +
      (n.hrs || '') +
      '" placeholder="' +
      (leaf ? '如 1' : '不填就按下级的课时加起来') +
      '" inputmode="decimal"></div>' +
      (top
        ? '<div></div>'
        : '<div class="field"><label>题库里的别名<span class="muted fw-normal">（选填）</span></label><input class="form-control" id="knAlias" value="' +
          esc(n.alias.join('，')) +
          '" placeholder="如：公式法分解因式"><div class="hint">题库里的题如果把这个知识点叫成别的名字，写在这里（逗号隔开），题目和学情才能对上</div></div>') +
      '</div>' +
      '<div class="field"><label>' +
      (leaf && !top ? '课标要求 / 学习目标' : '学习目标') +
      '<span class="muted fw-normal">（选填）</span></label><textarea class="form-control" id="knGoal" style="min-height:64px" placeholder="如：能推导平方差公式，了解公式的几何背景，能利用公式进行简单的计算和推理">' +
      esc(n.goal) +
      '</textarea></div>' +
      (top
        ? ''
        : '<div class="field"><label>前置知识<span class="muted fw-normal">（学这个之前要先会什么）</span></label><div class="kn-pre d-flex flex-wrap align-items-center" id="knPre"></div></div>'),
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kn-save">保存</button>',
  });
  kbPreDraw();
}
function kbPreDraw() {
  var el = $('#knPre');
  if (!el) return;
  el.innerHTML =
    KN.pre
      .map(function (id) {
        var x = kbNode(id);
        return x
          ? '<span class="badge kp">' +
              esc(x.name) +
              '<button type="button" data-act="kn-pre-del" data-id="' +
              id +
              '" aria-label="去掉">' +
              ICON.x +
              '</button></span>'
          : '';
      })
      .join('') +
    '<button type="button" class="btn btn-xs btn-light" data-act="kn-pre-add">' +
    ICON.plus +
    '添加</button>';
}
UI.act['kb-edit'] = function (el) {
  UI.closePop();
  kbNodeEdit(el.getAttribute('data-id'));
};
UI.act['kn-lv'] = function (el) {
  KN.lv = +el.getAttribute('data-v');
  $$('#knLv button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['kn-fl'] = function (el) {
  var k = el.getAttribute('data-v');
  KN[k] = KN[k] ? 0 : 1;
  el.classList.toggle('on', !!KN[k]);
};
UI.act['kn-pre-del'] = function (el) {
  var id = el.getAttribute('data-id');
  KN.pre = KN.pre.filter(function (x) {
    return x !== id;
  });
  kbPreDraw();
};
UI.act['kn-pre-add'] = function (el) {
  var not = {};
  not[KN.id] = 1;
  kbPick(el, { title: '前置知识', multi: true, sel: KN.pre, not: not }, function (ids) {
    KN.pre = ids.slice(0, 12);
    kbPreDraw();
  });
};
UI.act['kn-save'] = function () {
  var n = kbNode(KN.id);
  if (!n) {
    UI.closeModal();
    return;
  }
  var name = $('#knName').value.replace(/\s+/g, ' ').trim();
  if (!name) {
    $('#knName').focus();
    return;
  }
  var was = n.name,
    wk = kbNorm(was),
    keepOld =
      n.pid &&
      wk &&
      wk !== kbNorm(name) &&
      kbNodeOfKp(was) === n.id &&
      (S.qb.some(function (q) {
        return q.kp.some(function (k) {
          return kbNorm(k) === wk;
        });
      }) ||
        S.papers.some(function (p) {
          return p.items.some(function (q) {
            return q.kp.some(function (k) {
              return kbNorm(k) === wk;
            });
          });
        }));
  n.name = name.slice(0, 80);
  n.goal = $('#knGoal').value.trim();
  n.hrs = +$('#knHrs').value > 0 ? Math.round(+$('#knHrs').value * 10) / 10 : 0;
  if (!n.pid) {
    n.sub = $('#knSub').value.trim();
    n.ed = $('#knEd').value.trim();
    if (!n.sub) delete n.sub;
    if (!n.ed) delete n.ed;
  } else {
    n.lv = KN.lv;
    KB_FLAGS.forEach(function (f) {
      if (KN[f[0]]) n[f[0]] = 1;
      else delete n[f[0]];
    });
    n.alias = kbSplit($('#knAlias').value)
      .filter(function (a) {
        return kbNorm(a) !== kbNorm(name);
      })
      .slice(0, 12);
    n.pre = KN.pre.filter(function (x) {
      return kbNode(x) && x !== n.id;
    });
    // 改了名：题库和试卷里的题还标着原来的名字，把旧名留作别名，题目和学情才不会断
    if (
      keepOld &&
      !n.alias.some(function (a) {
        return kbNorm(a) === wk;
      })
    )
      n.alias = [kbPlain(was)].concat(n.alias).slice(0, 12);
  }
  save();
  UI.closeModal();
  kbDraw();
  UI.toast(
    keepOld ? '已保存。题库里的题还叫「' + kbPlain(was) + '」，已经把它留作别名' : '已保存',
    keepOld ? 3600 : 0,
  );
};

/* ---------- 搜索结果 ---------- */
function kbSearchHTML() {
  var I = kbIdx(),
    q = KB.q.trim().toLowerCase();
  var nodes = I.order.filter(function (n) {
    return kbNames(n).join('\n').toLowerCase().indexOf(q) >= 0 || n.goal.toLowerCase().indexOf(q) >= 0;
  });
  var cards = S.kb.cards.filter(function (c) {
    return kbHay(c).indexOf(q) >= 0;
  });
  var h =
    '<div class="kb-sec-h d-flex align-items-center flex-wrap" style="margin-top:2px"><div class="card-title">搜「' +
    esc(KB.q.trim()) +
    '」：' +
    nodes.length +
    ' 个知识点，' +
    cards.length +
    ' 张卡片</div><span class="grow"></span><button class="btn btn-xs btn-light" data-act="kb-q-clear">清除搜索</button></div>';
  if (nodes.length)
    h +=
      '<div class="card kb-kids" style="margin-bottom:14px"><div class="kb-kid-list d-flex flex-column mt-2">' +
      nodes
        .slice(0, 30)
        .map(function (k) {
          return (
            '<button class="kb-kid s4" data-act="kb-go" data-id="' +
            k.id +
            '"><span class="nm">' +
            esc(k.name) +
            '</span><span class="tg">' +
            kbTagsHTML(k) +
            '<span class="muted">' +
            esc(kbPathText(k.pid)) +
            '</span></span><span class="c num">' +
            (I.cn[k.id] ? I.cn[k.id] + ' 张卡片' : '') +
            '</span>' +
            ICON.chevron +
            '</button>'
          );
        })
        .join('') +
      '</div></div>';
  KB.ids = cards.slice(0, 80).map(function (c) {
    return c.id;
  });
  if (cards.length)
    h +=
      '<div class="kb-tiles d-grid">' +
      cards
        .slice(0, 80)
        .map(function (c) {
          var n = I.m[c.nid];
          return kbTileHTML(c, { at: n ? n.name : '' });
        })
        .join('') +
      '</div>';
  if (!nodes.length && !cards.length)
    h +=
      '<div class="card"><div class="empty">没有搜到。知识点的名称、别名，卡片的标题、内容、标签都会搜</div></div>';
  return h;
}
UI.act['kb-q-clear'] = function () {
  KB.q = '';
  var qi = $('[data-inp="kb-q"]');
  if (qi) qi.value = '';
  kbDrawMain();
};

/* ---------- 「知识卡片」视图：所有卡片按章（或者按类型）分组，排成大小一样的小卡片，点开看全文 ---------- */
function kbCardsFiltered() {
  var f = KB.cf,
    I = kbIdx(),
    set = f.top && I.m[f.top] ? kbSubSet(f.top) : null,
    q = f.q.trim().toLowerCase(),
    pos = {};
  I.order.forEach(function (n, i) {
    pos[n.id] = i;
  });
  return S.kb.cards
    .filter(function (c) {
      if (f.type && c.type !== f.type) return false;
      if (f.star && !c.star) return false;
      if (set && !set[c.nid]) return false;
      if (q && kbHay(c).indexOf(q) < 0) return false;
      return true;
    })
    .sort(function (a, b) {
      return pos[a.nid] - pos[b.nid] || kbType(a.type).i - kbType(b.type).i || a.ct - b.ct;
    });
}
function kbCardsBarHTML() {
  var f = KB.cf,
    I = kbIdx(),
    tops = I.order.filter(function (n) {
      return I.depth[n.id] <= 1;
    });
  if (f.top && !I.m[f.top]) f.top = '';
  return (
    '<span class="grow"></span><div class="search kb-csearch">' +
    ICON.search +
    '<input placeholder="搜卡片" value="' +
    esc(f.q) +
    '" data-inp="kbc-q" autocomplete="off"></div>' +
    '<select class="form-select" data-chg="kbc-top" style="max-width:200px" aria-label="范围"><option value="">全部章节</option>' +
    tops
      .map(function (n) {
        return (
          '<option value="' +
          n.id +
          '"' +
          (f.top === n.id ? ' selected' : '') +
          '>' +
          (I.depth[n.id] ? '　' : '') +
          esc(n.name) +
          '</option>'
        );
      })
      .join('') +
    '</select>' +
    '<div class="seg light sm" title="怎么分组">' +
    [
      ['chap', '按章节'],
      ['type', '按类型'],
    ]
      .map(function (x) {
        return (
          '<button class="' +
          (f.by === x[0] ? 'on' : '') +
          '" data-act="kbc-by" data-v="' +
          x[0] +
          '">' +
          x[1] +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<button class="btn btn-sm ' +
    (f.star ? 'btn-primary' : 'btn-light') +
    '" data-act="kbc-star">' +
    ICON.star +
    '只看收藏</button>'
  );
}
function kbCardsViewHTML() {
  var f = KB.cf,
    I = kbIdx(),
    set = f.top && I.m[f.top] ? kbSubSet(f.top) : null,
    cnt = {},
    total = 0,
    q = f.q.trim().toLowerCase();
  if (!S.kb.cards.length)
    return '<div class="card"><div class="empty">还没有知识卡片。到「知识体系」里选一个知识点，新建卡片或者让 AI 整理一套</div></div>';
  // 各类型的数量跟着范围、收藏和搜索走，点哪个都不会落空
  S.kb.cards.forEach(function (c) {
    if ((f.star && !c.star) || (set && !set[c.nid]) || (q && kbHay(c).indexOf(q) < 0)) return;
    cnt[c.type] = (cnt[c.type] || 0) + 1;
    total++;
  });
  var list = kbCardsFiltered();
  var h =
    '<div class="kb-cbar d-flex align-items-center gap-2 flex-wrap"><div class="chips sm"><button class="' +
    (!f.type ? 'on' : '') +
    '" data-act="kbc-type" data-v="">全部 <span class="num">' +
    total +
    '</span></button>' +
    KB_TYPES.filter(function (t) {
      return cnt[t.id] || f.type === t.id;
    })
      .map(function (t) {
        return (
          '<button class="' +
          (f.type === t.id ? 'on' : '') +
          '" data-act="kbc-type" data-v="' +
          t.id +
          '"><i class="kb-tdot rounded-circle" style="background:' +
          t.c +
          '"></i>' +
          t.t +
          ' <span class="num">' +
          (cnt[t.id] || 0) +
          '</span></button>'
        );
      })
      .join('') +
    '</div><span class="grow"></span>' +
    '<span class="muted num" id="kbcN">共 ' +
    list.length +
    ' 张</span><button class="btn btn-xs btn-ghost" data-act="kbc-fold-all" data-v="0">全部展开</button><button class="btn btn-xs btn-ghost" data-act="kbc-fold-all" data-v="1">全部收起</button></div>';
  if (!list.length) return h + '<div class="card"><div class="empty">没有符合条件的卡片</div></div>';
  return h + kbTilesHTML(list, f.by === 'type' ? 'type' : 'chap');
}
function kbCardsRedraw() {
  var v = $('#kbCardsView');
  if (v) v.innerHTML = kbCardsViewHTML();
  else kbDraw();
}
UI.act['kbc-type'] = function (el) {
  KB.cf.type = el.getAttribute('data-v');
  kbCardsRedraw();
};
UI.chg['kbc-top'] = function (el) {
  KB.cf.top = el.value;
  KB.cf.fold = {};
  kbCardsRedraw();
};
UI.act['kbc-star'] = function () {
  KB.cf.star = !KB.cf.star;
  UI.go('kb');
};
UI.act['kbc-by'] = function (el) {
  KB.cf.by = el.getAttribute('data-v');
  KB.cf.fold = {};
  UI.go('kb');
};
UI.act['kbc-fold'] = function (el) {
  var k = el.getAttribute('data-k');
  if (KB.cf.fold[k]) delete KB.cf.fold[k];
  else KB.cf.fold[k] = 1;
  if (KB.view === 'cards') kbCardsRedraw();
  else kbDrawMain();
};
UI.act['kbc-fold-all'] = function (el) {
  KB.cf.fold = {};
  if (el.getAttribute('data-v') === '1')
    kbTileGroups(kbCardsFiltered(), KB.cf.by === 'type' ? 'type' : 'chap').forEach(function (g) {
      KB.cf.fold[g.key] = 1;
    });
  kbCardsRedraw();
};
UI.inp['kbc-q'] = function (el) {
  KB.cf.q = el.value;
  clearTimeout(KB.t);
  KB.t = setTimeout(kbCardsRedraw, 220);
};

export { kbAddModal, kbOutlineHTML, kbRich, kbDraw, kbCurStats, kbSince, kbMd };
