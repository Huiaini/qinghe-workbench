import { addDays, stuById, clsOfStu, clsById, stuNmH, stuClsName, stuNm, byNo } from '../stores/classes.js';
import { todayStr, esc, fmtShort, pct, fmtNum, $, fmtMD, deepClone, uid, clamp } from '../utils/common.js';
import { S } from '../stores/session.js';
import { qStats, paperById, qtName, isObj, PAPER_KINDS, OPT_L } from '../stores/questions.js';
import { UI, ICON, copyText, stuAva } from '../components/shell.js';
import { ART } from '../components/art.js';
import { KB } from './knowledge-state.js';
import {
  qShort,
  qTagsHTML,
  qBodyHTML,
  qVariant,
  newPaper,
  addToPaper,
  QP,
  pStem,
  pImg,
  pOpts,
  printDoc,
  aiOK,
  aiGateHTML,
  qGenModal,
  qText,
  qvDone,
  needAI,
} from './questions.js';
import { mathHTML } from '../utils/math.js';
import { AIC } from '../services/assistant.js';
import { QAI } from './questions-state.js';
import { ownName } from '../stores/homeroom.js';
import { startChat } from './assistant.js';
/* =========================================================
   题目管理 · 错题集：按批改结果统计哪些题型、知识点错得多，每位同学错了哪些题；
   一键出巩固练习（原题重做 + 同知识点新题 + AI 变式），回到「组题」打印或布置
   ========================================================= */
var QW = { cid: '', pid: '', range: 'term', tab: 'class', sid: '', basket: {}, n: 12 };
function qwSince() {
  return QW.range === 'm1' ? addDays(todayStr(), -30) : QW.range === 'term' ? S.settings.termStart || '' : '';
}
function qwStats() {
  return qStats({ cid: QW.cid, pid: QW.pid, since: qwSince() });
}
UI.register('qwrong', {
  render: function (main, opts) {
    if (opts && opts.sec && stuById(opts.sec)) {
      QW.tab = 'stu';
      QW.sid = opts.sec;
      QW.cid = clsOfStu(opts.sec).id;
      QW.pid = '';
    }
    if (QW.cid && !clsById(QW.cid)) QW.cid = '';
    if (QW.pid && !paperById(QW.pid)) QW.pid = '';
    var st = qwStats(),
      allSt = qStats();
    var h =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">错题集</h1><div class="page-desc">根据批改结果自动统计：哪些题型、知识点错得多，每位同学错了哪些题</div></div><div class="grow"></div>' +
      (st.nRows
        ? '<button class="btn btn-light" data-act="qw-ai">' +
          ICON.spark +
          'AI 写讲评提纲</button><button class="btn btn-primary" data-act="qw-practice">' +
          ICON.shuffle +
          '一键出巩固练习</button>'
        : '') +
      '</div>';
    if (!allSt.nRows) {
      main.innerHTML =
        h +
        '<div class="card"><div class="empty q-empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '<div class="wb-subtitle">还没有批改记录</div>批改过的作业和试卷会自动汇总到这里：<div class="q-loop d-flex align-items-center justify-content-center gap-2 flex-wrap"><span>' +
        ICON.doc +
        '组题</span>' +
        ICON.fwd +
        '<span>' +
        ICON.camera +
        '批改</span>' +
        ICON.fwd +
        '<span>' +
        ICON.wrong +
        '错题集</span>' +
        ICON.fwd +
        '<span>' +
        ICON.shuffle +
        '再出同类题</span></div><button class="btn btn-primary" data-act="go" data-page="qmark">' +
        ICON.camera +
        '去批改</button></div></div></div>';
      return;
    }
    var cls = S.classes.filter(function (c) {
      return S.marks.some(function (m) {
        return m.cid === c.id && Object.keys(m.rows).length;
      });
    });
    var pps = S.papers
      .filter(function (p) {
        return S.marks.some(function (m) {
          return m.pid === p.id && Object.keys(m.rows).length && (!QW.cid || m.cid === QW.cid);
        });
      })
      .sort(function (a, b) {
        return a.date < b.date ? 1 : -1;
      });
    h +=
      '<div class="filterbar"><div class="seg light"><button class="' +
      (QW.tab === 'class' ? 'on' : '') +
      '" data-act="qw-tab" data-v="class">全班</button><button class="' +
      (QW.tab === 'stu' ? 'on' : '') +
      '" data-act="qw-tab" data-v="stu">每位同学</button></div>' +
      '<div class="chips"><button class="' +
      (!QW.cid ? 'on' : '') +
      '" data-act="qw-cls" data-c="">全部班级</button>' +
      cls
        .map(function (c) {
          return (
            '<button class="' +
            (QW.cid === c.id ? 'on' : '') +
            '" data-act="qw-cls" data-c="' +
            c.id +
            '">' +
            esc(c.name) +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      '<select class="form-select" data-chg="qw-paper" style="max-width:260px"><option value="">全部作业和试卷（' +
      pps.length +
      ' 份）</option>' +
      pps
        .map(function (p) {
          return (
            '<option value="' +
            p.id +
            '"' +
            (QW.pid === p.id ? ' selected' : '') +
            '>' +
            esc(fmtShort(p.date) + ' ' + p.title) +
            '</option>'
          );
        })
        .join('') +
      '</select>' +
      '<div class="chips">' +
      [
        ['m1', '最近 30 天'],
        ['term', '本学期'],
        ['all', '全部'],
      ]
        .map(function (r) {
          return (
            '<button class="' +
            (QW.range === r[0] ? 'on' : '') +
            '" data-act="qw-range" data-v="' +
            r[0] +
            '">' +
            r[1] +
            '</button>'
          );
        })
        .join('') +
      '</div></div>';
    if (!st.nRows) {
      main.innerHTML =
        h +
        '<div class="card"><div class="empty">这个范围里还没有批改记录，换个班级或时间范围看看</div></div></div>';
      return;
    }
    h += QW.tab === 'stu' ? qwStuHTML(st) : qwClassHTML(st);
    main.innerHTML = h + '</div>';
    UI.drawCharts();
  },
});
UI.act['qw-tab'] = function (el) {
  QW.tab = el.getAttribute('data-v');
  UI.go('qwrong');
};
UI.act['qw-kb'] = function () {
  KB.view = 'learn';
  KB.L.cid = QW.cid && clsById(QW.cid) ? QW.cid : '';
  KB.L.range = QW.range;
  UI.go('kb');
};
UI.act['qw-cls'] = function (el) {
  QW.cid = el.getAttribute('data-c');
  QW.sid = '';
  QW.pid = '';
  UI.go('qwrong');
};
UI.chg['qw-paper'] = function (el) {
  QW.pid = el.value;
  UI.go('qwrong');
};
UI.act['qw-range'] = function (el) {
  QW.range = el.getAttribute('data-v');
  UI.go('qwrong');
};

function rateTone(r) {
  return r === null ? '' : r < 0.6 ? 'bad' : r < 0.8 ? 'mid' : 'good';
}
function qwBars(list, label) {
  return (
    '<div class="qw-bars d-flex flex-column gap-2">' +
    list
      .map(function (x) {
        var r = x.rate === null ? 0 : x.rate;
        return (
          '<div class="qw-bar d-grid align-items-center ' +
          rateTone(x.rate) +
          '" data-tip="' +
          esc(
            '<b>' +
              esc(label(x)) +
              '</b><br>得分率 ' +
              pct(x.rate) +
              '<br>' +
              x.n +
              ' 人次作答，错 ' +
              x.wrong +
              ' 人次',
          ) +
          '"><span class="l">' +
          esc(label(x)) +
          '</span><span class="b"><i style="width:' +
          Math.round(r * 100) +
          '%"></i></span><span class="v num">' +
          pct(x.rate) +
          '</span></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
function qwItemTitle(it) {
  return it.q.stem ? qShort(it.q, 60) : '第 ' + (it.i + 1) + ' 题（' + qtName(it.q.type) + '）';
}
function qwClassHTML(st) {
  var kps = st.kps.filter(function (k) {
      return k.k !== '未标知识点';
    }),
    weakT = st.types[0],
    weakK = kps[0];
  var h =
    '<div class="kpis"><div class="kpi"><div class="k">批改人次</div><div class="v num">' +
    st.nRows +
    '</div><div class="s">' +
    st.papers.length +
    ' 份作业 / 试卷</div></div>' +
    '<div class="kpi"><div class="k">平均得分率</div><div class="v num">' +
    pct(st.rate) +
    '</div><div class="s">按每道题的分数算</div></div>' +
    '<div class="kpi"><div class="k">最薄弱的题型</div><div class="v" style="font-size:20px">' +
    (weakT ? qtName(weakT.k) : '—') +
    '</div><div class="s">' +
    (weakT ? '得分率 ' + pct(weakT.rate) : '') +
    '</div></div>' +
    '<div class="kpi"><div class="k">最薄弱的知识点</div><div class="v" style="font-size:20px">' +
    (weakK ? esc(weakK.k) : '—') +
    '</div><div class="s">' +
    (weakK ? '得分率 ' + pct(weakK.rate) : '题目还没标知识点') +
    '</div></div></div>';
  h +=
    '<div class="grid2 mt-3"><div class="card"><div class="kb-sec-h d-flex align-items-center flex-wrap"><div class="card-title">知识点得分率</div><span class="grow"></span>' +
    (S.kb.nodes.length
      ? '<button class="lnk" data-act="qw-kb" style="font-size:12.5px">按知识体系看</button>'
      : '') +
    '</div><div class="panel-sub">从低到高；低于 60% 标红，60%–80% 标黄</div>' +
    (kps.length
      ? qwBars(kps.slice(0, 10), function (x) {
          return x.k;
        })
      : '<div class="muted wb-text-sm">题目还没有标知识点。在题库或答案卡里给题目填上知识点，这里就能按知识点统计</div>') +
    '</div>' +
    '<div class="card"><div class="card-title">题型得分率</div><div class="panel-sub">看看是哪一类题丢分多</div>' +
    qwBars(st.types, function (x) {
      return qtName(x.k);
    }) +
    '</div></div>';
  var items = st.items.filter(function (it) {
      return it.got < it.full;
    }),
    nb = Object.keys(QW.basket).filter(function (k) {
      return QW.basket[k];
    }).length;
  h +=
    '<div class="card mt-3"><div class="d-flex align-items-center flex-wrap" style="gap:10px"><div><div class="card-title">错得最多的题</div><div class="panel-sub" style="margin:0">按失分率排序（客观题就是错误率）；常见错误答案能看出学生错在哪</div></div><span class="grow"></span>' +
    (nb
      ? '<span class="badge blue">练习篮 ' +
        nb +
        ' 道</span><button class="btn btn-sm btn-primary" data-act="qw-basket-go">' +
        ICON.plus +
        '用这些题出练习</button><button class="btn btn-sm btn-ghost" data-act="qw-basket-clear">清空</button>'
      : '<span class="muted wb-caption">点「加入练习」挑题，攒够了一起出一份练习</span>') +
    '</div>';
  h +=
    '<div class="qw-items d-flex flex-column">' +
    items
      .slice(0, QW.n)
      .map(function (it, k) {
        var q = it.q,
          wa = Object.keys(it.ans)
            .sort(function (a, b) {
              return it.ans[b] - it.ans[a];
            })
            .slice(0, 3),
          inB = QW.basket[it.k];
        return (
          '<div class="qw-it d-flex"><div class="qw-rk rounded-circle d-grid fw-bold num">' +
          (k + 1) +
          '</div><div class="grow wb-min-w-0"><div class="q-tags d-flex flex-wrap align-items-center">' +
          qTagsHTML(
            q,
            '<span class="muted q-meta">' +
              esc(it.p.title) +
              ' 第 ' +
              (it.i + 1) +
              ' 题 · ' +
              fmtNum(q.score) +
              ' 分</span>',
          ) +
          '</div>' +
          (q.stem
            ? '<div class="qw-body">' + qBodyHTML(q, false) + '</div>'
            : '<div class="qw-body muted">' + esc(qwItemTitle(it)) + '</div>') +
          '<div class="qw-ans d-flex flex-wrap align-items-center mt-2"><span>正确答案：<b>' +
          mathHTML(q.ans || '—') +
          '</b></span>' +
          (wa.length
            ? '<span>常见错误：' +
              wa
                .map(function (a) {
                  return (
                    '<span class="badge red">' +
                    esc(a.length > 18 ? a.slice(0, 18) + '…' : a) +
                    '<b>' +
                    it.ans[a] +
                    ' 人</b></span>'
                  );
                })
                .join('') +
              '</span>'
            : '') +
          '</div></div>' +
          '<div class="qw-side d-flex flex-column"><div class="qw-err d-flex flex-column"><b class="num">' +
          pct(it.err) +
          '</b><span>' +
          (isObj(q)
            ? '错误率 · 错 ' + it.wrong + ' / ' + it.n + ' 人' + (it.half ? '，半对 ' + it.half : '')
            : '失分率 · 平均 ' +
              fmtNum(it.got / it.n) +
              ' / ' +
              fmtNum(q.score) +
              ' 分，' +
              it.wrong +
              ' 人得分不到 60%') +
          '</span><i><em style="width:' +
          Math.round(it.err * 100) +
          '%"></em></i></div>' +
          '<div class="qw-btns d-flex gap-1 flex-wrap"><button class="btn btn-xs btn-light" data-act="qw-who" data-k="' +
          it.k +
          '">谁错了</button>' +
          (q.stem
            ? '<button class="btn btn-xs btn-light" data-act="qw-var" data-k="' +
              it.k +
              '">' +
              ICON.spark +
              '出变式</button>'
            : '') +
          '<button class="btn btn-xs ' +
          (inB ? 'btn-primary' : 'btn-light') +
          '" data-act="qw-basket" data-k="' +
          it.k +
          '">' +
          (inB ? ICON.check + '已加入' : ICON.plus + '加入练习') +
          '</button></div></div></div>'
        );
      })
      .join('') +
    (items.length > QW.n
      ? '<button class="btn btn-light" style="align-self:center" data-act="qw-more">再看 12 道（共 ' +
        items.length +
        ' 道有人错）</button>'
      : '') +
    (!items.length ? '<div class="muted text-center" style="padding:20px">全对！没有错题</div>' : '') +
    '</div></div>';
  return h;
}
function qwItem(k) {
  var st = qwStats();
  for (var i = 0; i < st.items.length; i++) if (st.items[i].k === k) return st.items[i];
  return null;
}
UI.act['qw-more'] = function () {
  var sc = $('.page').scrollTop;
  QW.n += 12;
  UI.go('qwrong');
  $('.page').scrollTop = sc;
};
UI.act['qw-who'] = function (el) {
  var it = qwItem(el.getAttribute('data-k')),
    r = el.getBoundingClientRect();
  if (!it) return;
  var marks = S.marks.filter(function (m) {
    return m.pid === it.p.id && (!QW.cid || m.cid === QW.cid);
  });
  var rows = it.who
    .map(function (sid) {
      var s = stuById(sid),
        a = '',
        g = null;
      marks.forEach(function (m) {
        var rr = m.rows[sid];
        if (rr) {
          a = rr.a[it.i] || '';
          g = rr.g[it.i];
        }
      });
      return s
        ? '<div class="qw-who-r d-flex gap-2 align-items-center"><span>' +
            stuNmH(s) +
            '</span><span class="muted">' +
            esc(stuClsName(sid)) +
            '</span><span class="grow"></span>' +
            (a ? '<span class="badge red">' + esc(a.length > 14 ? a.slice(0, 14) + '…' : a) + '</span>' : '') +
            '<span class="num">' +
            fmtNum(g) +
            '/' +
            fmtNum(it.q.score) +
            '</span></div>'
        : '';
    })
    .join('');
  if (!it.who.length) {
    UI.toast(isObj(it.q) ? '没有人错' : '没有人得分低于 60%');
    return;
  }
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">' +
      (isObj(it.q) ? '错了的同学' : '得分不到 60% 的同学') +
      '（' +
      it.who.length +
      ' 人）<button class="btn btn-xs btn-ghost" style="margin-left:auto" data-act="qw-who-copy" data-k="' +
      it.k +
      '">' +
      ICON.copy +
      '复制名单</button></div><div class="qw-who d-flex flex-column">' +
      rows +
      '</div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
};
UI.act['qw-who-copy'] = function (el) {
  var it = qwItem(el.getAttribute('data-k'));
  copyText(
    qwItemTitle(it) +
      '\n错了的同学：' +
      it.who
        .map(function (sid) {
          var s = stuById(sid);
          return s ? stuNm(s) : '';
        })
        .filter(Boolean)
        .join('、'),
  );
};
UI.act['qw-var'] = function (el) {
  var it = qwItem(el.getAttribute('data-k'));
  if (it) qVariant(it.q, {});
};
UI.act['qw-basket'] = function (el) {
  var k = el.getAttribute('data-k');
  QW.basket[k] = !QW.basket[k];
  var sc = $('.page').scrollTop;
  UI.go('qwrong');
  $('.page').scrollTop = sc;
};
UI.act['qw-basket-clear'] = function () {
  QW.basket = {};
  var sc = $('.page').scrollTop;
  UI.go('qwrong');
  $('.page').scrollTop = sc;
};
UI.act['qw-basket-go'] = function () {
  var list = Object.keys(QW.basket)
    .filter(function (k) {
      return QW.basket[k];
    })
    .map(function (k) {
      var x = k.split('#'),
        p = paperById(x[0]);
      return p ? p.items[+x[1]] : null;
    })
    .filter(function (q) {
      return q && (q.stem || q.img);
    });
  if (!list.length) {
    UI.toast('篮子里的题都没有题干（答案卡上的题），没法组进练习');
    return;
  }
  var p = newPaper('hw', '错题重做 ' + fmtMD(todayStr()));
  p.cids = QW.cid ? [QW.cid] : p.cids;
  addToPaper(
    p,
    list.map(function (q) {
      var x = deepClone(q);
      x.id = uid('pi');
      return x;
    }),
  );
  QW.basket = {};
  QP.pid = p.id;
  UI.go('qpaper');
  UI.toast('已组成「' + p.title + '」，可以再从左边题库补几道同类题');
};

/* ---------- 每位同学 ---------- */
function qwStuHTML(st) {
  var stus = st.stus.filter(function (u) {
    return stuById(u.sid);
  });
  if (
    !QW.sid ||
    !stus.some(function (u) {
      return u.sid === QW.sid;
    })
  )
    QW.sid = stus[0] ? stus[0].sid : '';
  var cur = stus.filter(function (u) {
    return u.sid === QW.sid;
  })[0];
  var h =
    '<div class="qw-stu"><div class="card qw-stu-list"><div class="d-flex align-items-center gap-2 mb-2"><div class="card-title">按错题数</div><span class="grow"></span><button class="btn btn-xs btn-light" data-act="qw-print-all">' +
    ICON.print +
    '打印全班错题本</button></div>' +
    stus
      .map(function (u) {
        var s = stuById(u.sid);
        return (
          '<button class="mini-item d-flex align-items-center w-100 text-start' +
          (u.sid === QW.sid ? ' on' : '') +
          '" data-act="qw-sid" data-sid="' +
          u.sid +
          '">' +
          stuAva(s, 26) +
          '<span class="grow">' +
          stuNmH(s) +
          (QW.cid
            ? ''
            : '<small class="muted" style="margin-left:6px">' + esc(stuClsName(u.sid)) + '</small>') +
          '</span><span class="num ' +
          rateTone(u.rate) +
          'c">' +
          pct(u.rate) +
          '</span><span class="num muted text-end" style="min-width:42px">错 ' +
          u.wrong.length +
          '</span></button>'
        );
      })
      .join('') +
    '</div><div class="card qw-stu-main">';
  if (!cur) return h + '<div class="empty">没有数据</div></div></div>';
  var s = stuById(cur.sid),
    byKp = {};
  cur.wrong.forEach(function (w) {
    (w.q.kp.length ? w.q.kp : ['未标知识点']).forEach(function (k) {
      byKp[k] = (byKp[k] || 0) + 1;
    });
  });
  var kk = Object.keys(byKp).sort(function (a, b) {
    return byKp[b] - byKp[a];
  });
  h +=
    '<div class="qw-stu-head d-flex align-items-center flex-wrap">' +
    stuAva(s, 44) +
    '<div><div class="fw-bold" style="font-size:17px">' +
    stuNmH(s) +
    '</div><div class="muted wb-caption">' +
    esc(stuClsName(s.id)) +
    ' · 作答 ' +
    cur.n +
    ' 题 · 得分率 ' +
    pct(cur.rate) +
    ' · 错 ' +
    cur.wrong.length +
    ' 题</div></div><span class="grow"></span>' +
    '<button class="btn btn-sm btn-light" data-act="qw-print-one" data-sid="' +
    s.id +
    '">' +
    ICON.print +
    '打印错题本</button><button class="btn btn-sm btn-primary" data-act="qw-stu-practice" data-sid="' +
    s.id +
    '"' +
    (cur.wrong.length ? '' : ' disabled') +
    '>' +
    ICON.shuffle +
    '给 TA 出一份练习</button></div>';
  if (kk.length)
    h +=
      '<div class="qw-kps d-flex flex-wrap align-items-center">错在：' +
      kk
        .slice(0, 8)
        .map(function (k) {
          return (
            '<span class="badge kp">' +
            esc(k) +
            '<b class="fw-medium" style="margin-left:6px;opacity:.75">' +
            byKp[k] +
            ' 题</b></span>'
          );
        })
        .join('') +
      '</div>';
  h +=
    '<div class="qw-wlist d-flex flex-column">' +
    (cur.wrong.length
      ? cur.wrong
          .map(function (w, k) {
            return (
              '<div class="qw-w"><div class="q-tags d-flex flex-wrap align-items-center">' +
              qTagsHTML(
                w.q,
                '<span class="muted q-meta">' +
                  esc(fmtShort(w.p.date) + ' ' + w.p.title) +
                  ' 第 ' +
                  (w.i + 1) +
                  ' 题</span>',
              ) +
              '</div>' +
              (w.q.stem
                ? qBodyHTML(w.q, false)
                : '<div class="muted">' + qtName(w.q.type) + '（答案卡上的题，没有题干）</div>') +
              '<div class="qw-ans d-flex flex-wrap align-items-center mt-2"><span class="mine">TA 的答案：<b>' +
              esc(w.a || '（没作答或没录）') +
              '</b></span><span>正确答案：<b>' +
              mathHTML(w.q.ans || '—') +
              '</b></span><span class="num">得 ' +
              fmtNum(w.g) +
              ' / ' +
              fmtNum(w.q.score) +
              ' 分</span></div></div>'
            );
          })
          .join('')
      : '<div class="empty">这个范围里全对，太棒了</div>') +
    '</div></div></div>';
  return h;
}
UI.act['qw-sid'] = function (el) {
  QW.sid = el.getAttribute('data-sid');
  var l = $('.qw-stu-list'),
    sc = l ? l.scrollTop : 0;
  UI.go('qwrong');
  var l2 = $('.qw-stu-list');
  if (l2) l2.scrollTop = sc;
};
/* 个人练习：TA 错的原题 + 同知识点、同题型的题库题 */
UI.act['qw-stu-practice'] = function (el) {
  var sid = el.getAttribute('data-sid'),
    s = stuById(sid),
    u = qwStats().stus.filter(function (x) {
      return x.sid === sid;
    })[0];
  if (!u) return;
  var redo = u.wrong
    .filter(function (w) {
      return w.q.stem || w.q.img;
    })
    .slice(0, 8)
    .map(function (w) {
      var x = deepClone(w.q);
      x.id = uid('pi');
      return x;
    });
  var used = {};
  u.wrong.forEach(function (w) {
    if (w.q.qid) used[w.q.qid] = 1;
  });
  var extra = [];
  u.wrong.slice(0, 8).forEach(function (w) {
    var c = S.qb.filter(function (q) {
      return (
        !used[q.id] &&
        q.type === w.q.type &&
        q.kp.some(function (k) {
          return w.q.kp.indexOf(k) >= 0;
        })
      );
    });
    if (c.length) {
      var q = c[Math.floor(Math.random() * c.length)];
      used[q.id] = 1;
      extra.push(q);
    }
  });
  if (!redo.length && !extra.length) {
    UI.toast('TA 的错题都是答案卡上的题（没有题干），题库里也没有同类题');
    return;
  }
  var p = newPaper('hw', s.name + ' 的错题练习 ' + fmtMD(todayStr()));
  p.cids = [clsOfStu(sid).id];
  addToPaper(p, redo.concat(extra));
  QP.pid = p.id;
  UI.go('qpaper');
  UI.toast('原题 ' + redo.length + ' 道 + 同类题 ' + extra.length + ' 道，可以直接打印给 TA');
};
/* 打印错题本：每位同学一页，带订正栏 */
function wrongBookHTML(u) {
  var s = stuById(u.sid);
  if (!s || !u.wrong.length) return '';
  return (
    '<div class="page"><div class="wb-head"><b>' +
    esc(s.name) +
    ' 的错题本</b><span>' +
    esc(stuClsName(s.id)) +
    ' · ' +
    esc(s.no || '') +
    ' · ' +
    todayStr() +
    ' · 共 ' +
    u.wrong.length +
    ' 题</span></div>' +
    u.wrong
      .map(function (w, k) {
        var q = w.q;
        return (
          '<div class="q"><span class="no">' +
          (k + 1) +
          '.</span><small>【' +
          qtName(q.type) +
          (q.kp.length ? ' · ' + esc(q.kp.join('、')) : '') +
          '】' +
          esc(w.p.title) +
          ' 第 ' +
          (w.i + 1) +
          ' 题</small><br>' +
          (q.stem ? pStem(q) + pImg(q) + pOpts(q) : '') +
          '<div style="margin:4px 0 0 1.6em;font-size:13px"><span class="mine">我的答案：' +
          esc(w.a || '（空）') +
          '</span>　正确答案：' +
          mathHTML(q.ans || '—') +
          '</div>' +
          (q.ana ? '<div class="ana">解析：' + mathHTML(q.ana) + '</div>' : '') +
          '<div class="lines" style="margin-left:1.6em"><div></div><div></div></div></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
UI.act['qw-print-one'] = function (el) {
  var sid = el.getAttribute('data-sid'),
    u = qwStats().stus.filter(function (x) {
      return x.sid === sid;
    })[0];
  if (!u || !u.wrong.length) {
    UI.toast('没有错题');
    return;
  }
  printDoc(stuById(sid).name + ' 的错题本', wrongBookHTML(u));
};
UI.act['qw-print-all'] = function () {
  var list = qwStats()
    .stus.filter(function (u) {
      return u.wrong.length && stuById(u.sid);
    })
    .sort(function (a, b) {
      return byNo(stuById(a.sid), stuById(b.sid));
    });
  if (!list.length) {
    UI.toast('没有错题');
    return;
  }
  printDoc('错题本（' + list.length + ' 人）', list.map(wrongBookHTML).join(''));
};

/* ---------- 一键出巩固练习 ---------- */
UI.act['qw-practice'] = function () {
  var st = qwStats(),
    kps = st.kps
      .filter(function (k) {
        return k.k !== '未标知识点' && k.rate !== null && k.rate < 0.85;
      })
      .slice(0, 5);
  QW.pr = { redo: true, nRedo: 5, same: true, nSame: 2, ai: false, kind: 'hw', kps: {} };
  kps.forEach(function (k, i) {
    if (i < 3) QW.pr.kps[k.k] = 1;
  });
  renderQwPr(kps);
};
function renderQwPr(kps) {
  var o = QW.pr,
    st = qwStats();
  kps =
    kps ||
    st.kps
      .filter(function (k) {
        return k.k !== '未标知识点' && k.rate !== null && k.rate < 0.85;
      })
      .slice(0, 5);
  var top = st.items
    .filter(function (it) {
      return it.wrong && it.q.stem;
    })
    .slice(0, 3);
  var body =
    '<div class="muted" style="font-size:12.5px;line-height:1.7;margin-bottom:12px">按' +
    (QW.cid ? esc(clsById(QW.cid).name) : '全部班级') +
    (QW.pid ? '「' + esc(paperById(QW.pid).title) + '」' : '') +
    '的错题统计出一份练习，出好后可以在「组题」里换题、调分值，再打印或布置。</div>' +
    '<div class="field"><label>针对哪些薄弱知识点</label>' +
    (kps.length
      ? '<div class="chips">' +
        kps
          .map(function (k) {
            return (
              '<button type="button" class="' +
              (o.kps[k.k] ? 'on' : '') +
              '" data-act="qwp-kp" data-v="' +
              esc(k.k) +
              '">' +
              esc(k.k) +
              ' <span class="num">' +
              pct(k.rate) +
              '</span></button>'
            );
          })
          .join('') +
        '</div>'
      : '<div class="muted wb-caption">没有得分率低于 85% 的知识点（或者题目还没标知识点）</div>') +
    '</div>' +
    '<label class="qm-opt d-flex align-items-start mb-2"><input type="checkbox" data-chg="qwp" data-k="redo"' +
    (o.redo ? ' checked' : '') +
    '><div><b>错得最多的原题重做</b><small>错误率最高的 <span class="stepper sm"><button type="button" data-act="qwp-n" data-k="nRedo" data-d="-1">−</button><b class="num">' +
    o.nRedo +
    '</b><button type="button" data-act="qwp-n" data-k="nRedo" data-d="1">+</button></span> 道（有题干的题）</small></div></label>' +
    '<label class="qm-opt d-flex align-items-start mb-2"><input type="checkbox" data-chg="qwp" data-k="same"' +
    (o.same ? ' checked' : '') +
    '><div><b>从题库挑同类新题</b><small>上面每个知识点挑 <span class="stepper sm"><button type="button" data-act="qwp-n" data-k="nSame" data-d="-1">−</button><b class="num">' +
    o.nSame +
    '</b><button type="button" data-act="qwp-n" data-k="nSame" data-d="1">+</button></span> 道没在这些卷子里出过的题</small></div></label>' +
    '<label class="qm-opt d-flex align-items-start mb-2' +
    (aiOK() ? '' : ' off') +
    '"><input type="checkbox" data-chg="qwp" data-k="ai"' +
    (o.ai && aiOK() ? ' checked' : '') +
    (top.length && aiOK() ? '' : ' disabled') +
    '><div><b>再让 AI 出变式题</b><small>' +
    (!aiOK()
      ? '要先在「设置 → AI 设置」配置好 API'
      : top.length
        ? '针对错得最多的 ' +
          top.length +
          ' 道题，每道换数据出 2 道' +
          (AIC.ready() ? '' : '（没配置 API，会给你提示词）')
        : '错题都没有题干，出不了变式') +
    '</small></div></label>' +
    (aiOK() || !top.length
      ? ''
      : '<div style="margin:-2px 0 10px">' + aiGateHTML('让 AI 出变式题', false, 'qwp') + '</div>') +
    '<div class="field mt-3"><label>出成</label><div class="seg light">' +
    PAPER_KINDS.map(function (k) {
      return (
        '<button type="button" class="' +
        (o.kind === k[0] ? 'on' : '') +
        '" data-act="qwp-kind" data-v="' +
        k[0] +
        '">' +
        k[1] +
        '</button>'
      );
    }).join('') +
    '</div></div>';
  UI.modal({
    title: '一键出巩固练习',
    wide: true,
    body: body,
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qwp-go">' +
      ICON.shuffle +
      '出练习</button>',
    noFocus: true,
  });
  QW.prKps = kps;
}
QAI.cont.qwp = function () {
  renderQwPr(QW.prKps);
};
UI.act['qwp-kp'] = function (el) {
  var k = el.getAttribute('data-v');
  QW.pr.kps[k] = !QW.pr.kps[k];
  renderQwPr(QW.prKps);
};
UI.chg['qwp'] = function (el) {
  QW.pr[el.getAttribute('data-k')] = el.checked;
};
UI.act['qwp-n'] = function (el) {
  var k = el.getAttribute('data-k');
  QW.pr[k] = clamp(QW.pr[k] + +el.getAttribute('data-d'), 1, 10);
  renderQwPr(QW.prKps);
};
UI.act['qwp-kind'] = function (el) {
  QW.pr.kind = el.getAttribute('data-v');
  renderQwPr(QW.prKps);
};
UI.act['qwp-go'] = function () {
  var o = QW.pr,
    st = qwStats(),
    items = [],
    used = {},
    kps = Object.keys(o.kps).filter(function (k) {
      return o.kps[k];
    });
  st.items.forEach(function (it) {
    if (it.q.qid) used[it.q.qid] = 1;
  });
  if (o.redo)
    st.items
      .filter(function (it) {
        return it.got < it.full && (it.q.stem || it.q.img);
      })
      .slice(0, o.nRedo)
      .forEach(function (it) {
        var x = deepClone(it.q);
        x.id = uid('pi');
        items.push(x);
      });
  var short = [];
  if (o.same)
    kps.forEach(function (k) {
      var c = S.qb.filter(function (q) {
        return !used[q.id] && q.kp.indexOf(k) >= 0;
      });
      c.sort(function () {
        return Math.random() - 0.5;
      });
      c.slice(0, o.nSame).forEach(function (q) {
        used[q.id] = 1;
        items.push(q);
      });
      if (c.length < o.nSame) short.push(k);
    });
  if (!aiOK()) o.ai = false;
  if (!items.length && !o.ai) {
    UI.toast(
      aiOK()
        ? '没挑到题：题库里没有这些知识点的其他题，可以勾上「让 AI 出变式题」'
        : '没挑到题：题库里没有这些知识点的其他题。配置好 AI 接口后可以让 AI 出变式题',
      3600,
    );
    return;
  }
  var p = newPaper(
    o.kind,
    '巩固练习' + (kps.length ? ' · ' + kps.slice(0, 2).join('、') : '') + ' ' + fmtMD(todayStr()),
  );
  p.kind = o.kind;
  if (QW.cid) p.cids = [QW.cid];
  else {
    var cs = {};
    S.marks.forEach(function (m) {
      if (!QW.pid || m.pid === QW.pid) cs[m.cid] = 1;
    });
    p.cids = S.classes
      .filter(function (c) {
        return cs[c.id];
      })
      .map(function (c) {
        return c.id;
      });
  }
  addToPaper(p, items);
  QP.pid = p.id;
  UI.closeModal();
  UI.go('qpaper');
  var top = st.items
    .filter(function (it) {
      return it.wrong && it.q.stem;
    })
    .slice(0, 3);
  if (o.ai && top.length) {
    qGenModal({
      title: 'AI 出变式题',
      base: top[0].q,
      prompt:
        '下面是学生错得最多的 ' +
        top.length +
        ' 道' +
        ownName() +
        '题（附错误率和常见错误答案）。请针对每道题出 2 道「换数据」的变式题，考同样的知识和方法，帮学生针对性巩固，一共 ' +
        top.length * 2 +
        ' 道。\n\n' +
        top
          .map(function (it, k) {
            var wa = Object.keys(it.ans)
              .sort(function (a, b) {
                return it.ans[b] - it.ans[a];
              })
              .slice(0, 2);
            return (
              '【第' +
              (k + 1) +
              '题】错误率 ' +
              pct(it.err) +
              (wa.length ? '，常见错误答案：' + wa.join('；') : '') +
              '\n' +
              qText(it.q)
            );
          })
          .join('\n\n'),
      actions: [['paper', '存入题库并加入练习']],
      onDone: function (list) {
        qvDone(list, 'paper', {
          paper: p.id,
          after: function () {
            UI.go('qpaper');
          },
        });
      },
    });
  } else
    UI.toast(
      '出好了 ' +
        items.length +
        ' 道' +
        (short.length
          ? '；' +
            short.join('、') +
            '在题库里的题不够，' +
            (aiOK() ? '可以在「组题」里点题目旁边的变式按钮让 AI 补' : '配置好 AI 接口后可以让 AI 补题')
          : ''),
      3600,
    );
};

/* ---------- AI 讲评提纲 ---------- */
UI.act['qw-ai'] = function () {
  if (
    !needAI('AI 写讲评提纲', false, function () {
      UI.act['qw-ai']();
    })
  )
    return;
  var st = qwStats(),
    cls = QW.cid
      ? clsById(QW.cid).name
      : S.classes
          .filter(function (c) {
            return S.marks.some(function (m) {
              return m.cid === c.id;
            });
          })
          .map(function (c) {
            return c.name;
          })
          .join('、');
  var items = st.items
    .filter(function (it) {
      return it.wrong;
    })
    .slice(0, 8);
  var ctx =
    '【错题统计】' +
    cls +
    (QW.pid ? '，' + paperById(QW.pid).title : '，' + st.papers.length + ' 份作业 / 试卷') +
    '；批改 ' +
    st.nRows +
    ' 人次，平均得分率 ' +
    pct(st.rate) +
    '\n' +
    '题型得分率：' +
    st.types
      .map(function (t) {
        return qtName(t.k) + ' ' + pct(t.rate);
      })
      .join('、') +
    '\n' +
    '知识点得分率（从低到高）：' +
    st.kps
      .slice(0, 10)
      .map(function (k) {
        return k.k + ' ' + pct(k.rate);
      })
      .join('、') +
    '\n' +
    '错得最多的题：\n' +
    items
      .map(function (it, k) {
        var wa = Object.keys(it.ans)
          .sort(function (a, b) {
            return it.ans[b] - it.ans[a];
          })
          .slice(0, 3);
        return (
          k +
          1 +
          '. ' +
          (it.q.stem
            ? it.q.stem.replace(/\s+/g, ' ').slice(0, 120) +
              (it.q.opts.length
                ? ' 选项：' +
                  it.q.opts
                    .map(function (o, i) {
                      return OPT_L[i] + '.' + o;
                    })
                    .join(' ')
                : '')
            : qtName(it.q.type)) +
          '；正确答案：' +
          (it.q.ans || '无') +
          '；错误率 ' +
          pct(it.err) +
          (wa.length
            ? '；常见错误答案：' +
              wa
                .map(function (a) {
                  return a + '（' + it.ans[a] + ' 人）';
                })
                .join('、')
            : '')
        );
      })
      .join('\n');
  startChat({
    title: '错题讲评提纲',
    show: '根据错题集写一份讲评课提纲',
    ctx: [ctx],
    prompt:
      '请根据上面的错题统计，写一份 40 分钟讲评课的提纲：先用两三句话总结整体情况；再按「知识点」把错题归类，每类写清楚学生的典型错误和错因（结合常见错误答案分析），讲解要点，以及 1–2 道课堂上可以当堂练的变式题（附答案）；最后写课后巩固建议。',
  });
};

export { QW, rateTone };
