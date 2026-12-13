import { records as collections } from '../stores/collections.js';
import { UI, ICON, copyText } from '../components/shell.js';
import {
  paperById,
  papersSorted,
  PAPER_KINDS,
  kindName,
  paperTotal,
  qUsage,
  qtOf,
  QT,
  allKps,
  QDIFF,
  qErrRate,
  qById,
  paperSecs,
  paperMins,
  scoreText,
  applyScore,
  sortItems,
  qtName,
  normQ,
  normPaper,
  qStats,
  splitKp,
  normLetters,
  OPT_L,
  normJudge,
  isObj,
} from '../stores/questions.js';
import {
  QP,
  curPaper,
  qTagsHTML,
  qBodyHTML,
  addToPaper,
  qDiffHTML,
  newPaper,
  qEdit,
  qVariant,
  aiOK,
  aiGateHTML,
  qGenModal,
  qLevel,
  qvDone,
  qText,
  needAI,
  qSys,
  saveToBank,
} from './questions.js';
import { ART } from '../components/art.js';
import { S, save } from '../stores/session.js';
import {
  esc,
  fmtNum,
  $,
  todayStr,
  pct,
  fmtShort,
  deepClone,
  uid,
  round1,
  $$,
  clamp,
  fmtMD,
} from '../utils/common.js';
import { addDays, curCls } from '../stores/classes.js';
import { clsColor, EXAM_TYPES } from '../stores/schema.js';
import { qPrintSetup } from './printing.js';
import { QM, qmConc } from './grading.js';
import { IMG } from '../services/images.js';
import { nextLesson, examById, hwById } from '../stores/teaching.js';
import { AIC } from '../services/assistant.js';
import { QAI } from './questions-state.js';
import { ownName } from '../stores/homeroom.js';
import { Q_JSON_SPEC, aiList, parseAIJSON, aiToQ } from '../services/question-parser.js';
import { MX, mathHTML } from '../utils/math.js';
/* =========================================================
   题目管理 · 组题：从题库挑题组成作业 / 小测 / 考试；智能组卷、换一题、变式、打印、布置
   ========================================================= */
UI.register('qpaper', {
  render: function (main, opts) {
    if (opts && opts.sec && paperById(opts.sec)) QP.pid = opts.sec;
    var p = curPaper(false);
    if (p && p.key) {
      QP.pid = '';
      p = null;
    }
    var list = papersSorted().filter(function (x) {
      return !x.key;
    });
    if (!p && list.length) {
      p = list[0];
      QP.pid = p.id;
    }
    var h =
      '<div class="page scroll qp-page pb-3"><div class="page-head"><div><h1 class="page-title">组题</h1><div class="page-desc">从题库里挑题，组成作业、小测或试卷；打印出来，或者直接布置下去</div></div><div class="grow"></div>' +
      '<button class="btn btn-light" data-act="qp-smart">' +
      ICON.shuffle +
      '智能组卷</button><button class="btn btn-primary" data-act="qp-new-menu">' +
      ICON.plus +
      '新建</button></div>';
    if (!p) {
      main.innerHTML =
        h +
        '<div class="card"><div class="empty q-empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '<div class="wb-subtitle">还没有试卷</div>' +
        (S.qb.length
          ? '题库里有 ' + S.qb.length + ' 道题，先建一份，再从左边挑题'
          : '题库还是空的，可以先去<a href="#/qbank" data-act="go" data-page="qbank">题库</a>导入一些题') +
        '<div class="q-ways d-grid">' +
        PAPER_KINDS.map(function (k) {
          return (
            '<button data-act="qp-new" data-k="' +
            k[0] +
            '"><b>' +
            ICON.plus +
            '新建' +
            k[1] +
            '</b>' +
            {
              hw: '课后练习、周末作业，布置后在「作业」里登记',
              quiz: '课堂小测、单元小测，成绩写进「成绩录入」',
              exam: '月考、期中期末模拟，可以打印答题卡',
            }[k[0]] +
            '</button>'
          );
        }).join('') +
        '</div></div></div></div>';
      return;
    }
    // 试卷条
    h +=
      '<div class="qp-strip d-flex">' +
      list
        .slice(0, 6)
        .map(function (x) {
          var st = paperStatus(x);
          return (
            '<button class="qp-card text-start' +
            (x === p ? ' on' : '') +
            '" data-act="qp-pick" data-id="' +
            x.id +
            '"><div class="t">' +
            esc(x.title) +
            '</div><div class="m"><span class="badge ' +
            (x.kind === 'hw' ? 'gray' : x.kind === 'quiz' ? 'blue' : 'red') +
            '">' +
            kindName(x.kind) +
            '</span>' +
            x.items.length +
            ' 题 · ' +
            fmtNum(paperTotal(x)) +
            ' 分<span class="st">' +
            st +
            '</span></div></button>'
          );
        })
        .join('') +
      (list.length > 6
        ? '<button class="qp-card text-start more" data-act="qp-all">全部 ' +
          list.length +
          ' 份' +
          ICON.fwd +
          '</button>'
        : '') +
      '</div>';
    h +=
      '<div class="qp-layout"><div class="card qp-bank" id="qpBank"></div><div class="card qp-paper" id="qpPaper"></div></div></div>';
    main.innerHTML = h;
    renderQpBank();
    renderQpPaper();
  },
});
function paperStatus(p) {
  var marks = S.marks.filter(function (m) {
    return m.pid === p.id && Object.keys(m.rows).length;
  });
  if (marks.length) return '已批改 ' + marks.length + ' 个班';
  if (p.pub.exam || Object.keys(p.pub.hw).length) return p.kind === 'hw' ? '已布置' : '已发布';
  return '草稿';
}

/* ---------- 左边：题库 ---------- */
function renderQpBank() {
  var el = $('#qpBank'),
    p = curPaper(false);
  if (!el || !p) return;
  var f = QP.f,
    use = qUsage(),
    inP = {};
  p.items.forEach(function (x) {
    if (x.qid) inP[x.qid] = 1;
  });
  var since = addDays(todayStr(), -30);
  var list = S.qb
    .filter(function (q) {
      if (f.type && q.type !== f.type) return false;
      if (f.diff && q.diff !== f.diff) return false;
      if (f.kp && q.kp.indexOf(f.kp) < 0) return false;
      if (f.q && (q.stem + ' ' + q.kp.join(' ')).indexOf(f.q) < 0) return false;
      if (f.fresh && use[q.id] && use[q.id].last >= since) return false;
      return true;
    })
    .sort(function (a, b) {
      return qtOf(a.type).i - qtOf(b.type).i || b.ct - a.ct;
    });
  var types = QT.filter(function (t) {
    return S.qb.some(function (q) {
      return q.type === t.id;
    });
  });
  var h =
    '<div class="qp-bank-head d-flex align-items-center"><div class="card-title">题库 <span class="muted num fw-normal">' +
    S.qb.length +
    '</span></div><span class="grow"></span><button class="btn btn-xs btn-light" data-act="qb-ai">' +
    ICON.spark +
    'AI 出题</button><button class="btn btn-xs btn-light" data-act="qb-import">' +
    ICON.up +
    '导入</button></div>';
  h +=
    '<div class="qp-bank-f d-flex flex-wrap align-items-center"><select class="form-select" data-chg="qp-f" data-k="type"><option value="">全部题型</option>' +
    types
      .map(function (t) {
        return (
          '<option value="' + t.id + '"' + (f.type === t.id ? ' selected' : '') + '>' + t.t + '</option>'
        );
      })
      .join('') +
    '</select>' +
    '<select class="form-select" data-chg="qp-f" data-k="kp"><option value="">全部知识点</option>' +
    allKps()
      .map(function (k) {
        return '<option' + (f.kp === k ? ' selected' : '') + '>' + esc(k) + '</option>';
      })
      .join('') +
    '</select>' +
    '<select class="form-select" data-chg="qp-f" data-k="diff">' +
    [0, 1, 2, 3]
      .map(function (d) {
        return (
          '<option value="' +
          d +
          '"' +
          (f.diff === d ? ' selected' : '') +
          '>' +
          (d ? QDIFF[d] : '全部难度') +
          '</option>'
        );
      })
      .join('') +
    '</select>' +
    '<input class="form-control" placeholder="搜索" value="' +
    esc(f.q) +
    '" data-inp="qp-q"><label class="chk"><input type="checkbox" data-chg="qp-fresh"' +
    (f.fresh ? ' checked' : '') +
    '>只看最近 30 天没出过的</label></div>';
  if (!S.qb.length)
    h +=
      '<div class="empty" style="padding:30px 8px">题库是空的。<br><button class="btn btn-sm btn-primary" style="margin-top:10px" data-act="qb-import">' +
      ICON.up +
      '导入题目</button></div>';
  else if (!list.length) h += '<div class="empty" style="padding:30px 8px">没有符合条件的题</div>';
  h +=
    '<div class="qp-bank-list d-flex flex-column gap-2">' +
    list
      .slice(0, QP.bn || 40)
      .map(function (q) {
        var u = use[q.id],
          r = qErrRate(q.id),
          on = inP[q.id];
        return (
          '<div class="qp-bq' +
          (on ? ' in' : '') +
          '"><div class="q-tags d-flex flex-wrap align-items-center">' +
          qTagsHTML(
            q,
            '<span class="muted q-meta">' +
              fmtNum(q.score) +
              ' 分' +
              (u ? ' · 出过 ' + u.n + ' 次' : '') +
              (r ? ' · 失分 ' + pct(r.err) : '') +
              '</span>',
          ) +
          '</div><div class="qp-bq-body">' +
          qBodyHTML(q, false) +
          '</div>' +
          '<div class="qp-bq-act d-flex mt-2">' +
          (on
            ? '<button class="btn btn-xs btn-light" data-act="qp-unadd" data-id="' +
              q.id +
              '">' +
              ICON.check +
              '已加入</button>'
            : '<button class="btn btn-xs btn-primary" data-act="qp-add" data-id="' +
              q.id +
              '">' +
              ICON.plus +
              '加入</button>') +
          '<button class="btn btn-xs btn-ghost" data-act="qb-var" data-id="' +
          q.id +
          '">出变式</button></div></div>'
        );
      })
      .join('') +
    (list.length > (QP.bn || 40)
      ? '<button class="btn btn-sm btn-light" style="margin:4px auto 10px;display:flex" data-act="qp-bmore">再显示 40 道</button>'
      : '') +
    '</div>';
  el.innerHTML = h;
}
UI.chg['qp-f'] = function (el) {
  var k = el.getAttribute('data-k');
  QP.f[k] = k === 'diff' ? +el.value : el.value;
  QP.bn = 40;
  renderQpBank();
};
UI.chg['qp-fresh'] = function (el) {
  QP.f.fresh = el.checked;
  renderQpBank();
};
UI.inp['qp-q'] = function (el) {
  QP.f.q = el.value.trim();
  clearTimeout(QP.t);
  QP.t = setTimeout(function () {
    var pos = el.selectionStart;
    renderQpBank();
    var n = $('[data-inp="qp-q"]');
    if (n) {
      n.focus();
      try {
        n.setSelectionRange(pos, pos);
      } catch (e) {}
    }
  }, 300);
};
UI.act['qp-bmore'] = function () {
  var l = $('.qp-bank-list'),
    sc = l ? l.scrollTop : 0;
  QP.bn = (QP.bn || 40) + 40;
  renderQpBank();
  var l2 = $('.qp-bank-list');
  if (l2) l2.scrollTop = sc;
};
function qpKeep(fn) {
  var a = $('.qp-bank-list'),
    b = $('#qpPaper .qp-body'),
    sa = a ? a.scrollTop : 0,
    sb = b ? b.scrollTop : 0;
  fn();
  a = $('.qp-bank-list');
  b = $('#qpPaper .qp-body');
  if (a) a.scrollTop = sa;
  if (b) b.scrollTop = sb;
}
UI.act['qp-add'] = function (el) {
  var p = curPaper(true),
    q = qById(el.getAttribute('data-id'));
  if (!q) return;
  addToPaper(p, [q]);
  qpKeep(function () {
    renderQpBank();
    renderQpPaper();
  });
};
UI.act['qp-unadd'] = function (el) {
  var p = curPaper(false),
    id = el.getAttribute('data-id');
  if (!p) return;
  p.items = p.items.filter(function (x) {
    return x.qid !== id;
  });
  p.ut = Date.now();
  save();
  qpKeep(function () {
    renderQpBank();
    renderQpPaper();
  });
};

/* ---------- 右边：试卷 ---------- */
function renderQpPaper() {
  var el = $('#qpPaper'),
    p = curPaper(false);
  if (!el || !p) return;
  var secs = paperSecs(p),
    total = paperTotal(p),
    st = paperStatus(p);
  var h =
    '<div class="qp-head"><input class="qp-title w-100 fw-bold" value="' +
    esc(p.title) +
    '" data-inp="qp-title" maxlength="40" aria-label="试卷标题">' +
    '<div class="qp-meta d-flex flex-wrap align-items-center mt-2"><div class="seg light">' +
    PAPER_KINDS.map(function (k) {
      return (
        '<button class="' +
        (p.kind === k[0] ? 'on' : '') +
        '" data-act="qp-kind" data-v="' +
        k[0] +
        '">' +
        k[1] +
        '</button>'
      );
    }).join('') +
    '</div>' +
    '<div class="chips sm">' +
    S.classes
      .map(function (c) {
        return (
          '<button class="' +
          (p.cids.indexOf(c.id) >= 0 ? 'on' : '') +
          '" data-act="qp-cls" data-c="' +
          c.id +
          '"><i class="cdot" style="background:' +
          clsColor(c) +
          ';margin-right:4px;vertical-align:0"></i>' +
          esc(c.name) +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<input class="form-control" type="date" value="' +
    esc(p.date) +
    '" data-chg="qp-date" style="width:150px;height:32px"></div>' +
    '<div class="qp-stat d-flex align-items-center gap-1 flex-wrap"><b class="num">' +
    p.items.length +
    '</b> 题 · 满分 <b class="num">' +
    fmtNum(total) +
    '</b> 分 · 约 ' +
    paperMins(p) +
    ' 分钟' +
    (secs.length
      ? '<span class="muted">（' +
        secs
          .map(function (s) {
            return s.t + ' ' + s.items.length;
          })
          .join('、') +
        '）</span>'
      : '') +
    '<span class="badge ' +
    (st === '草稿' ? 'gray' : 'green') +
    '" style="margin-left:6px">' +
    st +
    '</span></div>' +
    '<div class="qp-tools d-flex flex-wrap align-items-center"><button class="btn btn-sm btn-light" data-act="qp-print-menu"' +
    (p.items.length ? '' : ' disabled') +
    '>' +
    ICON.print +
    '打印</button><button class="btn btn-sm btn-light" data-act="qp-pub"' +
    (p.items.length ? '' : ' disabled') +
    '>' +
    ICON.send.replace('width="16" height="16"', 'width="14" height="14"') +
    (p.kind === 'hw' ? '布置作业' : '发布到成绩录入') +
    '</button>' +
    '<button class="btn btn-sm btn-primary" data-act="qp-mark"' +
    (p.items.length ? '' : ' disabled') +
    '>' +
    ICON.camera +
    '去批改</button><button class="btn btn-sm btn-light" data-act="qp-b"' +
    (p.items.length ? '' : ' disabled') +
    ' title="同题型换数据、打乱选项，出一份平行卷">' +
    ICON.layers +
    '出 B 卷</button><button class="btn btn-sm btn-light" data-act="qp-spec"' +
    (p.items.length ? '' : ' disabled') +
    ' title="双向细目表：每道题考哪个知识点、什么要求、多少分">' +
    ICON.grid +
    '细目表</button><span class="grow"></span><button class="btn btn-sm btn-ghost" data-act="qp-dup">' +
    ICON.copy +
    '复制一份</button><button class="btn btn-sm btn-ghost" data-act="qp-del" style="color:var(--red)">' +
    ICON.trash +
    '删除</button></div></div>';
  h += '<div class="qp-body">';
  if (!p.items.length)
    h +=
      '<div class="empty" style="padding:48px 12px">从左边题库点「加入」挑题，<br>或者点右上角「智能组卷」按题型和知识点自动挑一套。</div>';
  secs.forEach(function (s) {
    h +=
      '<div class="qp-sec"><div class="qp-sec-h d-flex"><b>' +
      s.cn +
      '、' +
      s.t +
      '</b><span class="muted">' +
      s.desc +
      '</span><span class="grow"></span><button class="btn btn-xs btn-ghost" data-act="qp-sec-score" data-t="' +
      s.type +
      '">统一分值</button></div>';
    s.items.forEach(function (x, k) {
      var q = x.q,
        first = k === 0,
        last = k === s.items.length - 1;
      h +=
        '<div class="qp-item d-flex"><div class="qp-no rounded-circle d-grid fw-bold">' +
        x.no +
        '</div><div class="grow qp-q">' +
        qBodyHTML(q, false) +
        '<div class="q-tags d-flex flex-wrap align-items-center sm">' +
        q.kp
          .map(function (kk) {
            return '<span class="badge kp">' + esc(kk) + '</span>';
          })
          .join('') +
        qDiffHTML(q.diff) +
        (q.ans
          ? '<span class="muted qp-ans" title="答案">答案：' +
            esc(q.ans.length > 30 ? q.ans.slice(0, 30) + '…' : q.ans) +
            '</span>'
          : '<span class="dn wb-text-xs">没有答案</span>') +
        '</div></div>' +
        '<div class="qp-side d-flex flex-column align-items-end"><label class="qp-score d-flex align-items-center gap-1' +
        (q.parts ? ' wide' : '') +
        '" title="一题几问、每问分值不同的，写成 3+3+4"><input class="form-control num" value="' +
        scoreText(q) +
        '" data-inp="qp-score" data-i="' +
        x.i +
        '" aria-label="分值">分</label><div class="qp-btns d-flex">' +
        '<button data-act="qp-mv" data-i="' +
        x.i +
        '" data-d="-1" title="上移"' +
        (first ? ' disabled' : '') +
        '>' +
        ICON.up +
        '</button><button data-act="qp-mv" data-i="' +
        x.i +
        '" data-d="1" title="下移"' +
        (last ? ' disabled' : '') +
        '>' +
        ICON.down +
        '</button>' +
        '<button data-act="qp-swap" data-i="' +
        x.i +
        '" title="从题库换一道同类题">' +
        ICON.shuffle +
        '</button><button data-act="qp-var" data-i="' +
        x.i +
        '" title="出变式题">' +
        ICON.spark +
        '</button><button data-act="qp-edit" data-i="' +
        x.i +
        '" title="编辑（只改这份试卷）">' +
        ICON.edit +
        '</button><button data-act="qp-rm" data-i="' +
        x.i +
        '" title="移出试卷">' +
        ICON.x +
        '</button></div></div></div>';
    });
    h += '</div>';
  });
  h += '</div>';
  el.innerHTML = h;
}
function qpSave(p, re) {
  p.ut = Date.now();
  save();
  if (re)
    qpKeep(function () {
      renderQpPaper();
      if (re === 2) renderQpBank();
    });
}
UI.act['qp-pick'] = function (el) {
  QP.pid = el.getAttribute('data-id');
  QP.bn = 40;
  UI.go('qpaper');
};
UI.act['qp-all'] = function () {
  var list = papersSorted().filter(function (x) {
    return !x.key;
  });
  UI.modal({
    title: '全部试卷（' + list.length + ' 份）',
    wide: true,
    body:
      '<div class="mini-list d-flex flex-column">' +
      list
        .map(function (x) {
          return (
            '<button class="mini-item d-flex align-items-center w-100 text-start" data-act="qp-pick-close" data-id="' +
            x.id +
            '" style="background:var(--fill)"><span class="badge ' +
            (x.kind === 'hw' ? 'gray' : x.kind === 'quiz' ? 'blue' : 'red') +
            '">' +
            kindName(x.kind) +
            '</span><span class="grow">' +
            esc(x.title) +
            '</span><span class="muted">' +
            x.items.length +
            ' 题 · ' +
            fmtShort(x.date) +
            ' · ' +
            paperStatus(x) +
            '</span></button>'
          );
        })
        .join('') +
      '</div>',
    foot: false,
  });
};
UI.act['qp-pick-close'] = function (el) {
  UI.closeModal();
  UI.act['qp-pick'](el);
};
UI.act['qp-new-menu'] = function (el) {
  var r = el.getBoundingClientRect();
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">新建</div><div class="menu">' +
      PAPER_KINDS.map(function (k) {
        return '<button data-act="qp-new" data-k="' + k[0] + '">' + ICON.plus + k[1] + '</button>';
      }).join('') +
      '<button data-act="qp-new-key">' +
      ICON.doc +
      '答案卡（批改外面的试卷用）</button></div>',
    r.left + r.width / 2 - 60,
    r.bottom - 6,
  );
};
UI.act['qp-new'] = function (el) {
  UI.closePop();
  var p = newPaper(el.getAttribute('data-k'));
  QP.pid = p.id;
  UI.go('qpaper');
  setTimeout(function () {
    var t = $('.qp-title');
    if (t) {
      t.focus();
      t.select();
    }
  }, 60);
};
UI.act['qp-new-key'] = function () {
  UI.closePop();
  UI.go('qmark');
  setTimeout(function () {
    UI.act['qm-key-new']();
  }, 50);
};
UI.inp['qp-title'] = function (el) {
  var p = curPaper(false);
  if (!p) return;
  p.title = el.value.trim() || '未命名';
  p.ut = Date.now();
  clearTimeout(QP.tt);
  QP.tt = setTimeout(function () {
    save();
  }, 400);
};
UI.act['qp-kind'] = function (el) {
  var p = curPaper(false);
  p.kind = el.getAttribute('data-v');
  qpSave(p, 1);
};
UI.act['qp-cls'] = function (el) {
  var p = curPaper(false),
    c = el.getAttribute('data-c'),
    i = p.cids.indexOf(c);
  if (i >= 0) p.cids.splice(i, 1);
  else p.cids.push(c);
  el.classList.toggle('on', i < 0);
  p.ut = Date.now();
  save();
};
UI.chg['qp-date'] = function (el) {
  var p = curPaper(false);
  p.date = el.value || todayStr();
  qpSave(p);
};
UI.inp['qp-score'] = function (el) {
  var p = curPaper(false),
    q = p.items[+el.getAttribute('data-i')];
  if (!applyScore(q, el.value)) {
    el.classList.add('bad');
    return;
  }
  el.classList.remove('bad');
  p.ut = Date.now();
  save();
  clearTimeout(QP.st);
  QP.st = setTimeout(function () {
    var a = document.activeElement,
      i = a && a.getAttribute('data-i');
    qpKeep(renderQpPaper);
    if (i !== null) {
      var n = $('[data-inp="qp-score"][data-i="' + i + '"]');
      if (n) {
        n.focus();
        n.select();
      }
    }
  }, 700);
};
UI.act['qp-mv'] = function (el) {
  var p = curPaper(false),
    i = +el.getAttribute('data-i'),
    j = i + +el.getAttribute('data-d');
  if (!p.items[j] || p.items[j].type !== p.items[i].type) return;
  var t = p.items[i];
  p.items[i] = p.items[j];
  p.items[j] = t;
  qpSave(p, 1);
};
UI.act['qp-rm'] = function (el) {
  var p = curPaper(false);
  p.items.splice(+el.getAttribute('data-i'), 1);
  qpSave(p, 2);
};
UI.act['qp-edit'] = function (el) {
  var p = curPaper(false),
    i = +el.getAttribute('data-i'),
    it = p.items[i];
  qEdit(
    it,
    function (nq) {
      nq.id = it.id;
      nq.qid = it.qid;
      p.items[i] = nq;
      sortItems(p);
      qpSave(p, 1);
      UI.toast('只改了这份试卷里的这道题，题库里的原题没变');
    },
    '编辑试卷里的题',
  );
};
UI.act['qp-var'] = function (el) {
  var p = curPaper(false),
    it = p.items[+el.getAttribute('data-i')];
  qVariant(it, {
    paper: p.id,
    after: function () {
      UI.go('qpaper');
    },
  });
};
/* 换一题：题库里同题型、知识点有重合、还没在这份卷子里的题，随机挑一道 */
UI.act['qp-swap'] = function (el) {
  var p = curPaper(false),
    i = +el.getAttribute('data-i'),
    it = p.items[i],
    inP = {};
  p.items.forEach(function (x) {
    if (x.qid) inP[x.qid] = 1;
  });
  var c = S.qb.filter(function (q) {
      return q.type === it.type && !inP[q.id] && q.id !== it.qid;
    }),
    same = c.filter(function (q) {
      return q.kp.some(function (k) {
        return it.kp.indexOf(k) >= 0;
      });
    });
  var pool = same.length ? same : c;
  if (!pool.length) {
    UI.toast('题库里没有其他' + qtName(it.type) + '了，可以点旁边的「出变式」让 AI 出一道');
    return;
  }
  var near = pool.filter(function (q) {
    return q.diff === it.diff;
  });
  if (near.length) pool = near;
  var q = pool[Math.floor(Math.random() * pool.length)],
    x = deepClone(q);
  x.qid = q.id;
  x.id = uid('pi');
  x.score = it.score;
  p.items[i] = normQ(x);
  qpSave(p, 2);
  UI.toast(
    same.length
      ? '换了一道同知识点的' + qtName(it.type)
      : '题库里没有同知识点的了，换了一道其他' + qtName(it.type),
  );
};
UI.act['qp-sec-score'] = function (el) {
  var t = el.getAttribute('data-t'),
    r = el.getBoundingClientRect();
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">' +
      qtName(t) +
      '每题几分</div><div class="d-flex" style="gap:6px"><input class="form-control num" id="qpSecV" style="width:80px;height:32px" value="' +
      qtOf(t).def +
      '" autofocus><button class="btn btn-sm btn-primary" data-act="qp-sec-ok" data-t="' +
      t +
      '">确定</button></div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
  setTimeout(function () {
    var i = $('#qpSecV');
    if (i) {
      i.focus();
      i.select();
    }
  }, 30);
};
UI.act['qp-sec-ok'] = function (el) {
  var p = curPaper(false),
    t = el.getAttribute('data-t'),
    v = parseFloat($('#qpSecV').value);
  if (!(v > 0)) return;
  p.items.forEach(function (q) {
    if (q.type === t) q.score = round1(v);
  });
  UI.closePop();
  qpSave(p, 1);
};
UI.act['qp-print-menu'] = function (el) {
  var r = el.getBoundingClientRect();
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">打印</div><div class="menu"><button data-act="qp-print" data-m="paper">' +
      ICON.doc +
      '试卷（学生用）</button><button data-act="qp-print" data-m="sheet">' +
      ICON.clip +
      '答题卡（拍照批改更准）</button><button data-act="qp-print" data-m="answer">' +
      ICON.check +
      '答案与解析</button></div><div class="muted" style="font-size:12px;padding:6px 8px 2px;max-width:230px;line-height:1.6">先看预览：字号、纸张、作答框大小都能调，也能导出 Word 再改</div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
};
UI.act['qp-print'] = function (el) {
  UI.closePop();
  qPrintSetup(curPaper(false), el.getAttribute('data-m'));
};
UI.act['qp-mark'] = function () {
  var p = curPaper(false);
  QM.pid = p.id;
  QM.cid = p.cids[0] || (curCls() ? curCls().id : '');
  UI.go('qmark');
};
UI.act['qp-dup'] = function () {
  var p = curPaper(false),
    x = normPaper(deepClone(p));
  x.id = uid('pp');
  x.title = p.title + '（副本）';
  x.pub = { exam: '', hw: {} };
  x.ct = x.ut = Date.now();
  x.date = todayStr();
  x.items.forEach(function (q) {
    q.id = uid('pi');
  });
  collections.papers.add(x);
  QP.pid = x.id;
  save();
  UI.go('qpaper');
  UI.toast('已复制一份，可以接着改');
};
UI.act['qp-del'] = function () {
  var p = curPaper(false),
    mk = S.marks.filter(function (m) {
      return m.pid === p.id;
    });
  UI.confirm(
    '删除「' + esc(p.title) + '」',
    (mk.length ? '这份卷子的 ' + mk.length + ' 个班的批改记录也会一起删掉，错题集里就不再统计它。' : '') +
      '已经布置的作业、已经导入的成绩不受影响。',
    '删除',
    function () {
      collections.papers.removeWhere((x) => x === p);
      collections.marks.removeWhere((m) => m.pid === p.id);
      QP.pid = '';
      save();
      IMG.gc();
      UI.go('qpaper');
    },
    true,
  );
};

/* ---------- 布置 / 发布 ---------- */
UI.act['qp-pub'] = function () {
  var p = curPaper(false);
  if (!p.items.length) return;
  if (!p.cids.length && curCls()) p.cids = [curCls().id];
  QP.pub = { cids: p.cids.slice(), type: p.kind === 'quiz' ? '单元测' : '月考' };
  var hw = p.kind === 'hw',
    nl = p.cids[0] ? nextLesson(p.cids[0], true) : null,
    ex = examById(p.pub.exam);
  var body =
    '<div class="field"><label>班级</label><div class="chips" id="qpPubCls">' +
    S.classes
      .map(function (c) {
        return (
          '<button type="button" class="' +
          (QP.pub.cids.indexOf(c.id) >= 0 ? 'on' : '') +
          '" data-act="qp-pub-cls" data-c="' +
          c.id +
          '"><i class="cdot" style="background:' +
          clsColor(c) +
          ';margin-right:5px;vertical-align:0"></i>' +
          esc(c.name) +
          (hw && p.pub.hw[c.id] && hwById(p.pub.hw[c.id]) ? ' · 已布置' : '') +
          '</button>'
        );
      })
      .join('') +
    '</div></div>';
  if (hw)
    body +=
      '<div class="row2"><div class="field"><label>布置日期</label><input class="form-control" type="date" id="qpPubD" value="' +
      todayStr() +
      '"></div><div class="field"><label>上交日期</label><input class="form-control" type="date" id="qpPubDue" value="' +
      (nl ? nl.ds : addDays(todayStr(), 1)) +
      '"><div class="hint">默认是这个班下一次上课</div></div></div><div class="muted wb-note">会在「作业」里给每个班建一次作业。批改完点「导入成绩」，会按得分率自动登记已交、优秀、需订正。</div>';
  else
    body +=
      '<div class="field"><label>考试类型</label><div class="chips" id="qpPubT">' +
      EXAM_TYPES.map(function (t) {
        return (
          '<button type="button" class="' +
          (QP.pub.type === t ? 'on' : '') +
          '" data-act="qp-pub-t" data-v="' +
          t +
          '">' +
          t +
          '</button>'
        );
      }).join('') +
      '</div></div><div class="field"><label>考试日期</label><input class="form-control" type="date" id="qpPubD" value="' +
      esc(p.date) +
      '" style="max-width:200px"></div>' +
      '<div class="muted wb-note">会在「成绩录入」里建一场考试，按题型分项：' +
      paperSecs(p)
        .map(function (s) {
          return s.t + ' ' + fmtNum(s.score) + ' 分';
        })
        .join('、') +
      '。' +
      (ex
        ? '<br><b class="text-body">已经发布过（' +
          esc(ex.name) +
          '）</b>，再发布会更新班级和日期' +
          (Object.keys(ex.scores).length ? '，已有的成绩保留' : '和分项') +
          '。'
        : '批改完点「导入成绩」，分数自动填进去。') +
      '</div>';
  UI.modal({
    title: hw ? '布置作业：' + esc(p.title) : '发布到成绩录入：' + esc(p.title),
    body: body,
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qp-pub-ok">' +
      (hw ? '布置' : '发布') +
      '</button>',
  });
};
UI.act['qp-pub-cls'] = function (el) {
  var c = el.getAttribute('data-c'),
    i = QP.pub.cids.indexOf(c);
  if (i >= 0) QP.pub.cids.splice(i, 1);
  else QP.pub.cids.push(c);
  el.classList.toggle('on', i < 0);
};
UI.act['qp-pub-t'] = function (el) {
  QP.pub.type = el.getAttribute('data-v');
  $$('#qpPubT button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['qp-pub-ok'] = function () {
  var p = curPaper(false),
    cids = S.classes
      .filter(function (c) {
        return QP.pub.cids.indexOf(c.id) >= 0;
      })
      .map(function (c) {
        return c.id;
      });
  if (!cids.length) {
    UI.toast('请选择班级');
    return;
  }
  var d = ($('#qpPubD') || {}).value || todayStr();
  p.cids = cids.slice();
  if (p.kind === 'hw') {
    var due = ($('#qpPubDue') || {}).value || '';
    cids.forEach(function (cid, i) {
      var nl = nextLesson(cid, true);
      paperToHw(p, cid, d, i === 0 || !nl ? due : nl.ds);
    });
    UI.toast('已布置给 ' + cids.length + ' 个班，在「作业」里能看到');
  } else {
    p.date = d;
    paperToExam(p, cids, QP.pub.type);
    UI.toast('已发布到「成绩录入」，批改后可以一键导入');
  }
  p.ut = Date.now();
  save();
  UI.closeModal();
  UI.go('qpaper');
};
function paperToHw(p, cid, date, due) {
  var h = hwById(p.pub.hw[cid]);
  if (!h) {
    h = {
      id: uid('hw'),
      cid: cid,
      title: p.title,
      kind: p.items.length >= 8 ? '试卷' : '书面作业',
      date: date || todayStr(),
      due: due || '',
      note: '共 ' + p.items.length + ' 题',
      st: {},
      ct: Date.now(),
      paper: p.id,
    };
    collections.hw.add(h);
    p.pub.hw[cid] = h.id;
  } else {
    h.title = p.title;
    if (date) h.date = date;
    if (due) h.due = due;
  }
  return h;
}
function paperToExam(p, cids, type) {
  var ex = examById(p.pub.exam),
    parts = paperSecs(p).map(function (s) {
      return { name: s.t, full: s.score };
    });
  if (!ex) {
    ex = {
      id: uid('ex'),
      name: p.title,
      date: p.date || todayStr(),
      type: type || '单元测',
      cids: cids.slice(),
      parts: parts,
      scores: {},
      subs: [],
      ss: {},
      paper: p.id,
    };
    collections.exams.add(ex);
    p.pub.exam = ex.id;
  } else {
    ex.name = p.title;
    ex.date = p.date || ex.date;
    if (type) ex.type = type;
    cids.forEach(function (c) {
      if (ex.cids.indexOf(c) < 0) ex.cids.push(c);
    });
    if (!Object.keys(ex.scores).length) ex.parts = parts;
    else
      parts.forEach(function (pt) {
        if (
          !ex.parts.some(function (x) {
            return x.name === pt.name;
          })
        )
          ex.parts.push(pt);
      });
  }
  return ex;
}

/* ---------- 智能组卷 ---------- */
var QS = null;
var QS_PLAN = {
  hw: { choice: 3, blank: 3, calc: 2, answer: 1 },
  quiz: { choice: 6, blank: 4, calc: 2, answer: 2 },
  exam: { choice: 10, judge: 0, blank: 6, calc: 3, answer: 5 },
};
UI.act['qp-smart'] = function () {
  if (!S.qb.length) {
    UI.toast('题库还是空的，先导入一些题');
    UI.go('qbank');
    return;
  }
  var p = curPaper(false),
    kind = p ? p.kind : 'quiz',
    plan = QS_PLAN[kind],
    cnt = {};
  QT.forEach(function (t) {
    cnt[t.id] = 0;
  });
  S.qb.forEach(function (q) {
    cnt[q.type]++;
  });
  var st = qStats(),
    weak = st.kps
      .filter(function (k) {
        return k.rate !== null && k.rate < 0.75 && k.k !== '未标知识点';
      })
      .slice(0, 4)
      .map(function (k) {
        return k.k;
      });
  QS = {
    kind: kind,
    kps: {},
    n: {},
    diff: 'mid',
    fresh: true,
    weak: !!weak.length,
    to: p && p.items.length ? 'new' : p ? 'cur' : 'new',
    mode: (QS && QS.mode) || 'orig',
    shuf: true,
  };
  QT.forEach(function (t) {
    QS.n[t.id] = Math.min(plan[t.id] || 0, cnt[t.id]);
  });
  renderQS();
};
function renderQS() {
  var cnt = {},
    kps = allKps(),
    p = curPaper(false);
  QT.forEach(function (t) {
    cnt[t.id] = 0;
  });
  S.qb.forEach(function (q) {
    if (qsKpOk(q)) cnt[q.type]++;
  });
  var tot = 0;
  QT.forEach(function (t) {
    tot += QS.n[t.id] || 0;
  });
  var body =
    '<div class="field"><label>组成</label><div class="seg light">' +
    PAPER_KINDS.map(function (k) {
      return (
        '<button type="button" class="' +
        (QS.kind === k[0] ? 'on' : '') +
        '" data-act="qs-kind" data-v="' +
        k[0] +
        '">' +
        k[1] +
        '</button>'
      );
    }).join('') +
    '</div></div>' +
    '<div class="field"><label>知识点<span class="muted fw-normal">（不选就是题库里全部）</span></label><div class="chips sm qs-kps">' +
    kps
      .map(function (k) {
        return (
          '<button type="button" class="' +
          (QS.kps[k] ? 'on' : '') +
          '" data-act="qs-kp" data-v="' +
          esc(k) +
          '">' +
          esc(k) +
          '</button>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="field"><label>各题型几道<span class="muted fw-normal">（灰色数字是题库里符合条件的题数）</span></label><div class="qs-types d-grid gap-2">' +
    QT.filter(function (t) {
      return cnt[t.id] || QS.n[t.id];
    })
      .map(function (t) {
        var v = QS.n[t.id] || 0;
        return (
          '<div class="qs-t d-flex align-items-center justify-content-between gap-2"><span>' +
          t.t +
          '<small class="' +
          (v > cnt[t.id] ? 'dn' : 'muted') +
          '">题库 ' +
          cnt[t.id] +
          ' 道</small></span><div class="stepper"><button type="button" data-act="qs-n" data-t="' +
          t.id +
          '" data-d="-1"' +
          (v <= 0 ? ' disabled' : '') +
          '>−</button><b class="num">' +
          v +
          '</b><button type="button" data-act="qs-n" data-t="' +
          t.id +
          '" data-d="1">+</button></div></div>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="field"><label>难度</label><div class="seg light">' +
    [
      ['easy', '基础为主'],
      ['mid', '均衡'],
      ['hard', '提高'],
    ]
      .map(function (d) {
        return (
          '<button type="button" class="' +
          (QS.diff === d[0] ? 'on' : '') +
          '" data-act="qs-diff" data-v="' +
          d[0] +
          '">' +
          d[1] +
          '</button>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="field"><label>挑出来的题</label><div class="qs-modes d-grid gap-2">' +
    [
      ['orig', '用原题', '题库里的题原样放进卷子'],
      ['var', '同题型换数据', '题型、考法不变，换数字和对象，答案重新算（要用 AI）'],
    ]
      .map(function (m) {
        return (
          '<button type="button" class="' +
          (QS.mode === m[0] ? 'on' : '') +
          '" data-act="qs-mode" data-v="' +
          m[0] +
          '"><b>' +
          m[1] +
          '</b><small>' +
          m[2] +
          '</small></button>'
        );
      })
      .join('') +
    '</div>' +
    (QS.mode === 'var'
      ? '<div class="hint mt-2">适合给学过的题出「同类练习」：学生见过原题，换了数据还得自己重新算。有配图的题、阅读和作文保留原题。' +
        (aiOK() && !AIC.ready() ? '没配置 API，挑好题后会给你提示词。' : '') +
        '<label class="chk mt-2"><input type="checkbox" data-chg="qs-shuf"' +
        (QS.shuf ? ' checked' : '') +
        '> 选择题顺便打乱选项顺序</label></div>' +
        (aiOK() ? '' : '<div class="mt-2">' + aiGateHTML('同题型换数据', false, 'qs') + '</div>')
      : '') +
    '</div>' +
    '<label class="chk qs-chk d-flex"><input type="checkbox" data-chg="qs-fresh"' +
    (QS.fresh ? ' checked' : '') +
    '> 尽量避开最近 30 天出过的题</label>' +
    (qStats().nMarks
      ? '<label class="chk qs-chk d-flex"><input type="checkbox" data-chg="qs-weak"' +
        (QS.weak ? ' checked' : '') +
        '> 错得多的知识点多出一点（按「错题集」的统计）</label>'
      : '') +
    (p
      ? '<div class="field mt-3"><label>放到</label><div class="seg light"><button type="button" class="' +
        (QS.to === 'new' ? 'on' : '') +
        '" data-act="qs-to" data-v="new">新建一份</button><button type="button" class="' +
        (QS.to === 'cur' ? 'on' : '') +
        '" data-act="qs-to" data-v="cur">加到「' +
        esc(p.title.length > 12 ? p.title.slice(0, 12) + '…' : p.title) +
        '」</button></div></div>'
      : '');
  UI.modal({
    title: '智能组卷',
    wide: true,
    body: body,
    foot:
      '<span class="muted me-auto" style="font-size:12.5px;align-self:center">共 ' +
      tot +
      ' 道</span><button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qs-go"' +
      (tot && (QS.mode !== 'var' || aiOK()) ? '' : ' disabled') +
      '>' +
      (QS.mode === 'var' ? ICON.spark + '挑题并换数据' : ICON.shuffle + '挑题') +
      '</button>',
    noFocus: true,
  });
}
function qsKpOk(q) {
  var ks = Object.keys(QS.kps).filter(function (k) {
    return QS.kps[k];
  });
  return (
    !ks.length ||
    q.kp.some(function (k) {
      return QS.kps[k];
    })
  );
}
UI.act['qs-kind'] = function (el) {
  QS.kind = el.getAttribute('data-v');
  var plan = QS_PLAN[QS.kind],
    cnt = {};
  S.qb.forEach(function (q) {
    if (qsKpOk(q)) cnt[q.type] = (cnt[q.type] || 0) + 1;
  });
  QT.forEach(function (t) {
    QS.n[t.id] = Math.min(plan[t.id] || 0, cnt[t.id] || 0);
  });
  renderQS();
};
UI.act['qs-kp'] = function (el) {
  var k = el.getAttribute('data-v');
  QS.kps[k] = !QS.kps[k];
  renderQS();
};
UI.act['qs-n'] = function (el) {
  var t = el.getAttribute('data-t');
  QS.n[t] = clamp((QS.n[t] || 0) + +el.getAttribute('data-d'), 0, 40);
  renderQS();
};
UI.act['qs-diff'] = function (el) {
  QS.diff = el.getAttribute('data-v');
  renderQS();
};
UI.act['qs-to'] = function (el) {
  QS.to = el.getAttribute('data-v');
  renderQS();
};
UI.chg['qs-fresh'] = function (el) {
  QS.fresh = el.checked;
};
UI.chg['qs-weak'] = function (el) {
  QS.weak = el.checked;
};
QAI.cont.qs = function () {
  renderQS();
};
UI.act['qs-mode'] = function (el) {
  QS.mode = el.getAttribute('data-v');
  renderQS();
};
UI.chg['qs-shuf'] = function (el) {
  QS.shuf = el.checked;
};
/* 挑题：按难度偏好、知识点薄弱程度打分，同一个知识点尽量不扎堆 */
function qsPick(type, n, exclude) {
  var use = qUsage(),
    since = addDays(todayStr(), -30),
    w = { easy: [0, 1, 0.55, 0.2], mid: [0, 0.7, 1, 0.6], hard: [0, 0.3, 0.8, 1] }[QS.diff];
  var kr = {};
  if (QS.weak)
    qStats().kps.forEach(function (k) {
      if (k.rate !== null) kr[k.k] = 1 - k.rate;
    });
  var c = S.qb.filter(function (q) {
    return q.type === type && !exclude[q.id] && qsKpOk(q);
  });
  var fresh = c.filter(function (q) {
    return !(use[q.id] && use[q.id].last >= since);
  });
  if (QS.fresh && fresh.length >= n) c = fresh;
  var scored = c.map(function (q) {
    var wk = 0;
    q.kp.forEach(function (k) {
      wk = Math.max(wk, kr[k] || 0);
    });
    return { q: q, s: w[q.diff] + Math.random() * 0.5 + wk * 1.2 - (use[q.id] ? 0.15 : 0) };
  });
  var out = [],
    seen = {};
  while (out.length < n && scored.length) {
    scored.forEach(function (x) {
      x.f =
        x.s -
        x.q.kp.reduce(function (a, k) {
          return a + (seen[k] || 0) * 0.45;
        }, 0);
    });
    scored.sort(function (a, b) {
      return b.f - a.f;
    });
    var x = scored.shift();
    out.push(x.q);
    x.q.kp.forEach(function (k) {
      seen[k] = (seen[k] || 0) + 1;
    });
  }
  return out;
}
UI.act['qs-go'] = function () {
  if (QS.mode === 'var' && !aiOK()) return;
  var p = QS.to === 'cur' ? curPaper(false) : null,
    ex = {},
    picked = [],
    short = [];
  if (p)
    p.items.forEach(function (x) {
      if (x.qid) ex[x.qid] = 1;
    });
  QT.forEach(function (t) {
    var n = QS.n[t.id] || 0;
    if (!n) return;
    var got = qsPick(t.id, n, ex);
    got.forEach(function (q) {
      ex[q.id] = 1;
    });
    picked = picked.concat(got);
    if (got.length < n) short.push([t.id, n - got.length]);
  });
  if (!p) {
    var kps = Object.keys(QS.kps).filter(function (k) {
      return QS.kps[k];
    });
    p = newPaper(
      QS.kind,
      (kps.length ? kps.slice(0, 2).join('、') + (kps.length > 2 ? '等' : '') + ' ' : '') +
        kindName(QS.kind) +
        ' ' +
        fmtMD(todayStr()),
    );
    p.kind = QS.kind;
  }
  var before = {};
  p.items.forEach(function (x) {
    before[x.id] = 1;
  });
  addToPaper(p, picked);
  QP.pid = p.id;
  UI.closeModal();
  UI.go('qpaper');
  if (QS.mode === 'var' && picked.length) {
    var ids = p.items
      .filter(function (x) {
        return !before[x.id];
      })
      .map(function (x) {
        return x.id;
      });
    qBatchVariant({ p: p, ids: ids, mode: 'replace', shuf: QS.shuf, short: short });
    return;
  }
  if (short.length && !aiOK())
    UI.toast(
      '题库里的题不够：' +
        short
          .map(function (s) {
            return qtName(s[0]) + '还差 ' + s[1] + ' 道';
          })
          .join('，') +
        '。配置好 AI 接口后，可以让 AI 补题',
      4200,
    );
  else if (short.length) {
    var kpsTxt = Object.keys(QS.kps)
      .filter(function (k) {
        return QS.kps[k];
      })
      .join('、');
    UI.confirm(
      '题库里的题不够',
      '已经挑了 ' +
        picked.length +
        ' 道。' +
        short
          .map(function (s) {
            return qtName(s[0]) + '还差 ' + s[1] + ' 道';
          })
          .join('，') +
        '。要让 AI 补上吗？补的题会存进题库。',
      AIC.ready() ? '让 AI 补题' : '生成提示词',
      function () {
        qGenModal({
          title: 'AI 补题',
          base: {
            sub: ownName(),
            kp: splitKp(kpsTxt),
            diff: QS.diff === 'easy' ? 1 : QS.diff === 'hard' ? 3 : 2,
          },
          prompt:
            '请给' +
            qLevel() +
            '学生出' +
            ownName() +
            '题：' +
            short
              .map(function (s) {
                return s[1] + ' 道' + qtName(s[0]);
              })
              .join('、') +
            '。' +
            (kpsTxt ? '考查知识点：' + kpsTxt + '。' : '') +
            '难度：' +
            { easy: '基础', mid: '中档', hard: '较难' }[QS.diff] +
            '。',
          actions: [['paper', '存入题库并加入试卷']],
          onDone: function (list) {
            qvDone(list, 'paper', {
              paper: p.id,
              after: function () {
                UI.go('qpaper');
              },
            });
          },
        });
      },
    );
  } else UI.toast('挑好了 ' + picked.length + ' 道题，可以换题、调分值，再打印或布置');
};

/* ---------- 同题型换数据：一批题一起交给 AI，逐题对照后替换（或者另存成 B 卷） ---------- */
/* 选择题打乱选项顺序（不用 AI）；选项里有「以上都对」「A 和 B」这类的不打乱 */
function qShuffleOpts(q) {
  if (!(q.type === 'choice' || q.type === 'multi') || q.opts.length < 3) return null;
  if (
    q.opts.some(function (o) {
      return /以上|都(不)?(对|正确|错|不对)|均(不)?(正确|对)|[A-H]\s*[和与、,，或及]\s*[A-H]|^[A-H]$|选项/.test(
        o,
      );
    })
  )
    return null;
  var key = normLetters(q.ans);
  if (!key) return null;
  var n = q.opts.length,
    idx,
    g = 0;
  do {
    idx = [];
    for (var i = 0; i < n; i++) idx.push(i);
    for (var j = n - 1; j > 0; j--) {
      var k = Math.floor(Math.random() * (j + 1)),
        t = idx[j];
      idx[j] = idx[k];
      idx[k] = t;
    }
  } while (
    g++ < 6 &&
    idx.every(function (v, i) {
      return v === i;
    })
  );
  var x = deepClone(q);
  x.opts = idx.map(function (i) {
    return q.opts[i];
  });
  x.ans = idx
    .map(function (oi, pos) {
      return key.indexOf(OPT_L[oi]) >= 0 ? OPT_L[pos] : '';
    })
    .join('');
  return x;
}
function qbvOk(q) {
  return !!q.stem && !q.img && q.type !== 'write' && q.type !== 'read';
}
function qbvWhy(q) {
  return !q.stem
    ? '没有题干'
    : q.img
      ? '有配图，保留原题'
      : q.type === 'write'
        ? '作文，保留原题'
        : q.type === 'read'
          ? '阅读题，保留原题'
          : '';
}
function qbvPrompt(items) {
  return (
    '下面是 ' +
    items.length +
    ' 道' +
    qLevel() +
    ownName() +
    '题。请给每一道出 1 道「换数据」的变式题：\n' +
    '1. 题型、考法、难度、题目结构都和原题一样，只换数字、字母、具体对象或情境里的数据；\n' +
    '2. 答案按新数据重新计算，先自己验算一遍；选择题的干扰项也跟着新数据改，正确选项的位置可以和原题不同；\n' +
    '3. 判断题可以把对的改成错的、错的改成对的；\n' +
    '4. 按原题顺序输出，每道变式题多加一个字段 src，写对应原题的序号（1、2、3……）。\n\n' +
    items
      .map(function (q, k) {
        return '【原题 ' + (k + 1) + '】\n' + qText(q);
      })
      .join('\n\n') +
    '\n\n' +
    Q_JSON_SPEC +
    '另外每个对象加一个 src 字段（数字，对应原题序号）。'
  );
}
var QBV = null;
function qBatchVariant(o) {
  if (
    !needAI('同题型换数据', false, function () {
      qBatchVariant(o);
    })
  )
    return;
  var items = o.p.items.filter(function (x) {
      return o.ids.indexOf(x.id) >= 0;
    }),
    elig = items.filter(qbvOk);
  if (!elig.length) {
    UI.toast('这些题都有配图或是阅读、作文，没法换数据');
    return;
  }
  var chunks = [];
  for (var i = 0; i < elig.length; i += 6) chunks.push(elig.slice(i, i + 6));
  QBV = {
    o: o,
    items: items,
    elig: elig,
    chunks: chunks,
    res: {},
    pick: {},
    busy: false,
    err: '',
    manual: !AIC.ready(),
    ctrls: [],
    msg: '',
    done: false,
  };
  UI.modal({
    title: o.mode === 'bpaper' ? '出 B 卷：同题型换数据' : '同题型换数据',
    wide: true,
    cls: 'qbv-modal',
    body: '<div id="qbvBody"></div>',
    foot: '<div id="qbvFoot" style="display:flex;gap:8px;width:100%;justify-content:flex-end;align-items:center"></div>',
    onClose: function () {
      if (QBV) {
        QBV.stop = true;
        QBV.ctrls.forEach(function (c) {
          try {
            c.abort();
          } catch (e) {}
        });
      }
    },
  });
  if (QBV.manual) renderQBV();
  else qbvRun();
}
function qbvTake(txt, chunk) {
  var arr = aiList(parseAIJSON(txt)),
    n = 0;
  arr.forEach(function (x, k) {
    if (!x || typeof x !== 'object') return;
    var si = +(x.src || x['原题'] || x['序号']) || k + 1,
      orig = chunk[si - 1];
    if (!orig || QBV.res[orig.id]) return;
    var v = aiToQ(x, orig);
    if (!v) return;
    if (orig.type === 'choice' || orig.type === 'multi') {
      if (v.opts.length >= 2) v.type = normLetters(v.ans).length > 1 ? 'multi' : orig.type;
    } else if (orig.type === 'judge') {
      v.type = 'judge';
      v.opts = [];
      v.ans = normJudge(v.ans);
    } else if (isObj(v) === isObj(orig) || !v.opts.length) {
      v.type = orig.type;
      v.opts = isObj(orig) ? v.opts : [];
    }
    v.score = orig.score;
    v.diff = orig.diff;
    if (!v.kp.length) v.kp = orig.kp.slice();
    v.from = orig.qid || orig.id;
    QBV.res[orig.id] = v;
    QBV.pick[orig.id] = 1;
    n++;
  });
  return n;
}
function qbvRun() {
  QBV.busy = true;
  QBV.err = '';
  var qi = 0,
    todo = QBV.chunks.filter(function (c) {
      return c.some(function (q) {
        return !QBV.res[q.id];
      });
    }),
    fail = 0;
  renderQBV();
  function next() {
    if (QBV.stop) return Promise.resolve();
    var c = todo[qi++];
    if (!c) return Promise.resolve();
    QBV.msg =
      'AI 正在换数据：第 ' +
      Math.min(qi, todo.length) +
      ' / ' +
      todo.length +
      ' 组（一组 ' +
      c.length +
      ' 道，一般 20–60 秒）';
    renderQBV();
    var ctrl = window.AbortController ? new AbortController() : null;
    if (ctrl) QBV.ctrls.push(ctrl);
    return AIC.ask({
      messages: [
        { role: 'system', content: qSys() },
        { role: 'user', content: qbvPrompt(c) },
      ],
      signal: ctrl ? ctrl.signal : null,
      max: 8000,
      temp: 0.5,
      think: false,
      tries: 3,
      check: function (txt) {
        return QBV.stop || qbvTake(txt, c) ? 1 : null;
      },
    })
      .then(
        function () {},
        function (e) {
          if (QBV.stop) return;
          fail++;
          QBV.err = e && !e.abort ? e.message || '出错了' : '';
          if (e && (e.status === 401 || e.status === 403 || e.status === 404 || e.status === 402))
            QBV.stop = true;
        },
      )
      .then(next);
  }
  var ws = [];
  for (var w = 0; w < Math.min(qmConc(), todo.length); w++) ws.push(next());
  Promise.all(ws).then(function () {
    if (!QBV || !$('#qbvBody')) return;
    QBV.busy = false;
    QBV.stop = false;
    QBV.done = true;
    if (fail && !QBV.err) QBV.err = fail + ' 组没换成功，可以点「重试没换的」再试一次。';
    renderQBV();
  });
}
function renderQBV() {
  var el = $('#qbvBody'),
    ft = $('#qbvFoot');
  if (!el || !QBV) return;
  var o = QBV.o,
    h = '',
    f = '',
    got = Object.keys(QBV.res).length,
    picked = Object.keys(QBV.pick).filter(function (k) {
      return QBV.pick[k] && QBV.res[k];
    }).length;
  h +=
    '<div class="muted" style="font-size:12.5px;line-height:1.7;margin:-2px 0 12px">题型、考法不变，换数字和对象，答案重新计算。共 ' +
    QBV.items.length +
    ' 道，' +
    QBV.elig.length +
    ' 道可以换' +
    (QBV.items.length > QBV.elig.length
      ? '，' + (QBV.items.length - QBV.elig.length) + ' 道（有配图 / 阅读 / 作文）保留原题'
      : '') +
    '。' +
    (o.shuf ? '选择题会再打乱选项顺序。' : '') +
    '</div>';
  if (QBV.busy) h += '<div class="qg-run"><span class="spin"></span>' + esc(QBV.msg) + '</div>';
  if (QBV.manual && !got) {
    h +=
      '<div class="qg-steps d-flex flex-column"><div><b>1</b>复制下面的提示词，发给豆包、DeepSeek、Kimi 等任意 AI</div><div><b>2</b>把 AI 的回复整段复制回来，粘贴到下面</div></div><div class="prompt-box" style="max-height:170px">' +
      esc(qSys() + '\n\n' + qbvPrompt(QBV.elig)) +
      '</div>' +
      '<textarea class="form-control" id="qbvPaste" style="min-height:100px;margin-top:10px" placeholder="把 AI 回复的内容（以 [ 开头的那一段）粘贴到这里"></textarea>';
    f +=
      '<button class="btn btn-light" data-act="go" data-page="settings" data-sec="ai" style="margin-right:auto">配置 API，直接生成</button><button class="btn btn-light" data-act="qbv-copy">' +
      ICON.copy +
      '复制提示词</button><button class="btn btn-primary" data-act="qbv-parse">识别结果</button>';
  }
  if (QBV.err) h += '<div class="msg-err mb-2">' + esc(QBV.err) + '</div>';
  if (got || (!QBV.manual && QBV.done)) {
    h +=
      '<div class="qbv-list d-flex flex-column gap-2">' +
      QBV.items
        .map(function (q) {
          var v = QBV.res[q.id],
            no = o.p.items.indexOf(q) + 1;
          return (
            '<div class="qbv-it d-grid' +
            (v && QBV.pick[q.id] ? ' on' : '') +
            '">' +
            (v
              ? '<input type="checkbox" data-chg="qbv-pick" data-id="' +
                q.id +
                '"' +
                (QBV.pick[q.id] ? ' checked' : '') +
                ' aria-label="用这道变式题">'
              : '<span class="qbv-keep"></span>') +
            '<div class="qbv-no fw-bold">' +
            no +
            '</div><div class="qbv-o"><div class="qbv-lb mb-1">原题 · ' +
            qtName(q.type) +
            '</div>' +
            qBodyHTML(q, false) +
            (q.ans
              ? '<div class="qbv-ans mt-1">答案：' +
                (MX.has(q.ans)
                  ? mathHTML(q.ans)
                  : esc(q.ans.length > 60 ? q.ans.slice(0, 60) + '…' : q.ans)) +
                '</div>'
              : '') +
            '</div>' +
            '<div class="qbv-v">' +
            (v
              ? '<div class="qbv-lb mb-1">换数据后</div>' + qBodyHTML(v, true)
              : '<div class="muted" style="font-size:12.5px;padding-top:18px">' +
                (qbvWhy(q) || (QBV.busy ? '等一下…' : '没换成功，保留原题')) +
                '</div>') +
            '</div></div>'
          );
        })
        .join('') +
      '</div>';
    var miss = QBV.elig.filter(function (q) {
      return !QBV.res[q.id];
    }).length;
    f =
      '<span class="muted wb-aside-caption">AI 换的数据请过目，答案不对的可以换进去以后再改</span>' +
      (miss && !QBV.busy && !QBV.manual
        ? '<button class="btn btn-light" data-act="qbv-retry">' +
          ICON.refresh +
          '重试没换的（' +
          miss +
          '）</button>'
        : '') +
      '<button class="btn btn-primary" data-act="qbv-ok"' +
      (QBV.busy || (!picked && o.mode !== 'bpaper') ? ' disabled' : '') +
      '>' +
      (o.mode === 'bpaper'
        ? '生成 B 卷' + (picked ? '（换了 ' + picked + ' 道）' : '')
        : '换进试卷（' + picked + ' 道）') +
      '</button>';
  } else if (!QBV.busy && !QBV.manual)
    f =
      '<button class="btn btn-light" data-act="go" data-page="settings" data-sec="ai">检查 AI 接口</button><button class="btn btn-primary" data-act="qbv-retry">' +
      ICON.refresh +
      '重试</button>';
  else if (QBV.busy) f = '<button class="btn btn-light" data-act="qbv-stop">停止</button>';
  el.innerHTML = h;
  if (ft) ft.innerHTML = f;
}
UI.act['qbv-copy'] = function () {
  copyText(qSys() + '\n\n' + qbvPrompt(QBV.elig));
};
UI.act['qbv-parse'] = function () {
  var t = ($('#qbvPaste') || {}).value || '';
  if (!t.trim()) {
    UI.toast('先把 AI 的回复粘贴进来');
    return;
  }
  var n = qbvTake(t, QBV.elig);
  QBV.err = n ? '' : '没认出结果，请把 AI 回复的 JSON 整段粘贴进来。';
  QBV.done = !!n;
  renderQBV();
};
UI.act['qbv-retry'] = function () {
  qbvRun();
};
UI.act['qbv-stop'] = function () {
  QBV.stop = true;
  QBV.ctrls.forEach(function (c) {
    try {
      c.abort();
    } catch (e) {}
  });
  QBV.busy = false;
  QBV.done = true;
  renderQBV();
};
UI.chg['qbv-pick'] = function (el) {
  var id = el.getAttribute('data-id');
  QBV.pick[id] = el.checked ? 1 : 0;
  el.closest('.qbv-it').classList.toggle('on', el.checked);
  var sc = $('#qbvBody') ? $('#qbvBody').closest('.modal-body') : null,
    t = sc ? sc.scrollTop : 0;
  renderQBV();
  if (sc) sc.scrollTop = t;
};
UI.act['qbv-ok'] = function () {
  var o = QBV.o,
    p = o.p,
    use = QBV.items.filter(function (q) {
      return QBV.res[q.id] && QBV.pick[q.id];
    }),
    n = 0;
  if (o.mode === 'bpaper') {
    var x = normPaper(deepClone(p));
    x.id = uid('pp');
    x.title = p.title.replace(/（[AB] ?卷）$/, '') + '（B 卷）';
    x.pub = { exam: '', hw: {} };
    x.ct = x.ut = Date.now();
    x.date = todayStr();
    x.items.forEach(function (q, i) {
      q.id = uid('pi');
      q._src = p.items[i].id;
    });
    collections.papers.add(x);
    p = x;
  }
  var touch = {};
  o.ids.forEach(function (id) {
    touch[id] = 1;
  });
  use.forEach(function (orig) {
    var v = QBV.res[orig.id];
    saveToBank([v], '变式');
    var it = normQ(deepClone(v));
    it.qid = v.qid;
    it.id = uid('pi');
    it.score = orig.score;
    for (var i = 0; i < p.items.length; i++)
      if (p.items[i].id === orig.id || p.items[i]._src === orig.id) {
        p.items[i] = it;
        touch[it.id] = 1;
        n++;
        break;
      }
  });
  if (o.mode === 'bpaper')
    p.items.forEach(function (q) {
      touch[q.id] = 1;
    });
  var sh = 0;
  if (o.shuf)
    p.items.forEach(function (q, i) {
      if (!touch[q.id]) return;
      var y = qShuffleOpts(q);
      if (y) {
        p.items[i] = y;
        sh++;
      }
    });
  p.items.forEach(function (q) {
    delete q._src;
  });
  sortItems(p);
  p.ut = Date.now();
  QP.pid = p.id;
  save();
  UI.closeModal();
  UI.go('qpaper');
  UI.toast(
    (o.mode === 'bpaper' ? '生成了「' + p.title + '」：' : '') +
      '换了 ' +
      n +
      ' 道题的数据' +
      (sh ? '，打乱了 ' + sh + ' 道选择题的选项' : '') +
      '。变式题也存进了题库',
    3600,
  );
  if (o.short && o.short.length)
    setTimeout(function () {
      UI.toast(
        '题库里的题不够：' +
          o.short
            .map(function (s) {
              return qtName(s[0]) + '还差 ' + s[1] + ' 道';
            })
            .join('，') +
          '，可以在题库里用「AI 出题」补一些',
        4200,
      );
    }, 3800);
};
/* 出 B 卷：选项打乱（不用 AI） + 其他题换数据（AI） */
UI.act['qp-b'] = function () {
  var p = curPaper(false);
  if (!p || !p.items.length) return;
  var nc = p.items.filter(function (q) {
      return qShuffleOpts(q);
    }).length,
    nv = p.items.filter(qbvOk).length;
  var ready = aiOK();
  QP.b = { shuf: nc > 0, vary: ready };
  QAI.cont.qpb = function () {
    UI.act['qp-b']();
  };
  UI.modal({
    title: '出 B 卷：' + esc(p.title),
    body:
      '<div class="muted" style="font-size:13px;line-height:1.75;margin-bottom:12px">生成一份题型、题量、分值都一样的平行卷，原卷不动。适合分 AB 卷考试，或者讲评后再练一遍。</div>' +
      '<label class="qm-opt d-flex align-items-start mb-2"><input type="checkbox" data-chg="qp-b" data-k="shuf"' +
      (nc ? ' checked' : ' disabled') +
      '><div><b>选择题打乱选项顺序</b><small>' +
      (nc ? nc + ' 道选择题可以打乱，答案跟着调整，不用 AI' : '没有可以打乱的选择题') +
      '</small></div></label>' +
      '<label class="qm-opt d-flex align-items-start mb-2' +
      (ready ? '' : ' off') +
      '"><input type="checkbox" data-chg="qp-b" data-k="vary"' +
      (ready ? ' checked' : ' disabled') +
      '><div><b>同题型换数据</b><small>' +
      nv +
      ' 道题交给 AI 换数字和对象，答案重新算；有配图的题、阅读和作文保留原题' +
      (!ready ? '。要先配置 AI 接口' : AIC.ready() ? '' : '。没配置 API，会给你提示词') +
      '</small></div></label>' +
      (ready ? '' : '<div class="mt-2">' + aiGateHTML('同题型换数据', false, 'qpb') + '</div>'),
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qp-b-go">下一步</button>',
  });
};
UI.chg['qp-b'] = function (el) {
  QP.b[el.getAttribute('data-k')] = el.checked;
};
UI.act['qp-b-go'] = function () {
  var p = curPaper(false),
    o = QP.b;
  if (!o.shuf && !o.vary) {
    UI.toast('至少选一个');
    return;
  }
  UI.closeModal();
  if (o.vary && aiOK()) {
    qBatchVariant({
      p: p,
      ids: p.items.map(function (q) {
        return q.id;
      }),
      mode: 'bpaper',
      shuf: o.shuf,
    });
    return;
  }
  var x = normPaper(deepClone(p)),
    sh = 0;
  x.id = uid('pp');
  x.title = p.title + '（B 卷）';
  x.pub = { exam: '', hw: {} };
  x.ct = x.ut = Date.now();
  x.date = todayStr();
  x.items = x.items.map(function (q) {
    var y = qShuffleOpts(q) || q;
    if (y !== q) sh++;
    y.id = uid('pi');
    return y;
  });
  collections.papers.add(x);
  QP.pid = x.id;
  save();
  UI.go('qpaper');
  UI.toast('生成了「' + x.title + '」，打乱了 ' + sh + ' 道选择题的选项');
};

export { paperToExam, paperToHw };
