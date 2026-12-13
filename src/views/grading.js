import { records as collections } from '../stores/collections.js';
import { AIC, presetOf } from '../services/assistant.js';
import { S, save } from '../stores/session.js';
import {
  paperById,
  papersSorted,
  kindName,
  markOf,
  markStat,
  isObj,
  paperTotal,
  paperSecs,
  normRules,
  MULTI_RULES,
  rescorePaper,
  qParts,
  scoreText,
  qtName,
  rowTotal,
  rowDone,
  rowParts,
  ensureMark,
  setPartScore,
  scoreA,
  rulesText,
  clearParts,
} from '../stores/questions.js';
import { UI, ICON, copyText } from '../components/shell.js';
import { ART } from '../components/art.js';
import { esc, $, fmtNum, pct, fmtTime, deepClone, round1, $$, sum, clamp, uid } from '../utils/common.js';
import { clsById, studentsOf, stuNmH, stuById } from '../stores/classes.js';
import { clsColor } from '../stores/schema.js';
import { examById, hwById } from '../stores/teaching.js';
import { QP, qShort, aiGateHTML, needAI } from './questions.js';
import { QW } from './mistakes.js';
import { qPrintSetup } from './printing.js';
import { IMG, shrinkImage } from '../services/images.js';
import { mathPlain } from '../utils/math.js';
import { QAI } from './questions-state.js';
import { fileKind, readU8 } from '../services/office.js';
import { PDF } from '../services/pdf.js';
import { qmReview } from './answer-sheet.js';
import { ownName } from '../stores/homeroom.js';
import { parseAIJSON } from '../services/question-parser.js';
import { paperToExam, paperToHw } from './papers.js';
/* =========================================================
   题目管理 · 批改：拍照 / 扫描交给 AI 批改，或者在表格里手动录（选择题可以按答案自动判分）；
   批完一键导入「成绩录入」或登记到「作业」。照片只在这次批改时用，不保存
   ========================================================= */
var QM = { pid: '', cid: '', imgs: [], per: 1, run: null, ansMode: false, unk: [] };

/* ---------- 识图模型 ---------- */
/* 没单独填识图模型：通义、智谱、Ollama 的默认模型不能看图，用这家默认的识图模型（接口地址没改过时） */
AIC.vmodel = function () {
  var a = S.settings.ai,
    v = (a.vmodel || '').trim(),
    pr = presetOf(a.provider);
  if (v) return v;
  if (
    pr.vmodel &&
    pr.id === a.provider &&
    String(a.base || '').replace(/\/+$/, '') === pr.base.replace(/\/+$/, '')
  )
    return pr.vmodel;
  return a.model;
};
AIC.visionMsgs = function (text, urls) {
  var a = S.settings.ai;
  if (AIC.isClaude())
    return [
      {
        role: 'user',
        content: urls
          .map(function (u) {
            var k = u.indexOf(',');
            return {
              type: 'image',
              source: { type: 'base64', media_type: u.slice(5, u.indexOf(';')), data: u.slice(k + 1) },
            };
          })
          .concat([{ type: 'text', text: text }]),
      },
    ];
  var raw = a.provider === 'glm' || /bigmodel\.cn/.test(a.base || ''); // 智谱的示例里直接传 base64，不带 data: 前缀
  return [
    {
      role: 'user',
      content: urls
        .map(function (u) {
          return { type: 'image_url', image_url: { url: raw ? u.slice(u.indexOf(',') + 1) : u } };
        })
        .concat([{ type: 'text', text: text }]),
    },
  ];
};

function qmPaper() {
  var p = paperById(QM.pid);
  if (!p) {
    var withM = S.marks.slice().sort(function (a, b) {
      return b.ut - a.ut;
    })[0];
    p = withM ? paperById(withM.pid) : papersSorted()[0] || null;
    QM.pid = p ? p.id : '';
  }
  if (p && (!QM.cid || p.cids.indexOf(QM.cid) < 0)) {
    var mk = S.marks
      .filter(function (m) {
        return m.pid === p.id;
      })
      .sort(function (a, b) {
        return b.ut - a.ut;
      })[0];
    QM.cid = mk && p.cids.indexOf(mk.cid) >= 0 ? mk.cid : p.cids[0] || '';
  }
  return p;
}
UI.register('qmark', {
  render: function (main, opts) {
    if (opts && opts.sec && paperById(opts.sec)) {
      QM.pid = opts.sec;
      QM.cid = '';
    }
    var p = qmPaper();
    var h =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">批改</h1><div class="page-desc">答卷拍照或扫描后交给 AI 批改，也可以直接在表格里录分；批完一键导入成绩，错题自动进「错题集」</div></div><div class="grow"></div>' +
      '<button class="btn btn-light" data-act="qm-key-new">' +
      ICON.doc +
      '新建答案卡</button><button class="btn btn-primary" data-act="go" data-page="qpaper">' +
      ICON.plus +
      '去组题</button></div>';
    if (!p) {
      main.innerHTML =
        h +
        '<div class="card"><div class="empty q-empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '<div class="wb-subtitle">还没有可以批改的卷子</div>批改要先知道每道题的答案和分值：<div class="q-ways d-grid"><button data-act="go" data-page="qpaper"><b>' +
        ICON.doc +
        '用组题出的卷子</b>在「组题」里组好卷，答案和分值都在里面</button><button data-act="qm-key-new"><b>' +
        ICON.clip +
        '外面的试卷：建答案卡</b>学校统一发的卷子、练习册，填上每题答案和分值就能批</button></div></div></div></div>';
      return;
    }
    h +=
      '<div class="qm-layout"><div class="qm-list">' +
      qmListHTML(p) +
      '</div><div id="qmMain" class="qm-main d-flex flex-column"></div></div></div>';
    main.innerHTML = h;
    renderQmMain();
  },
  mount: function () {
    document.addEventListener('paste', qmPaste);
  },
  unmount: function () {
    document.removeEventListener('paste', qmPaste);
    if (QM.run) QM.run.stop = true;
  },
});
function qmListHTML(cur) {
  return papersSorted()
    .filter(function (p) {
      return p.items.length;
    })
    .slice(0, 30)
    .map(function (p) {
      var cids = p.cids.length ? p.cids : [];
      return (
        '<div class="qm-grp"><div class="qm-grp-t d-flex align-items-center fw-semibold text-nowrap" title="' +
        esc(p.title) +
        '">' +
        (p.key
          ? '<span class="badge gray">答案卡</span>'
          : '<span class="badge ' +
            (p.kind === 'hw' ? 'gray' : p.kind === 'quiz' ? 'blue' : 'red') +
            '">' +
            kindName(p.kind) +
            '</span>') +
        '<span class="grow qm-grp-n">' +
        esc(p.title) +
        '</span><button class="qm-grp-x d-grid" data-act="qm-del-paper" data-p="' +
        p.id +
        '" title="删除' +
        (p.key ? '这张答案卡' : '这份卷子') +
        '和批改记录" aria-label="删除">' +
        ICON.trash +
        '</button></div>' +
        (cids.length
          ? cids
              .map(function (cid) {
                var c = clsById(cid);
                if (!c) return '';
                var m = markOf(p.id, cid),
                  st = markStat(p, m, cid),
                  on = p === cur && cid === QM.cid;
                var tag =
                  m && m.imp.at
                    ? '<span class="up">已导入</span>'
                    : st.done
                      ? '<span style="color:#a86c00">待导入</span>'
                      : '<span class="muted">未批</span>';
                return (
                  '<button class="qm-it d-flex gap-2 align-items-center w-100 text-start' +
                  (on ? ' on' : '') +
                  '" data-act="qm-pick" data-p="' +
                  p.id +
                  '" data-c="' +
                  cid +
                  '"><i class="cdot" style="background:' +
                  clsColor(c) +
                  '"></i><span class="grow">' +
                  esc(c.name) +
                  '</span><span class="num muted">' +
                  st.done +
                  '/' +
                  st.n +
                  '</span>' +
                  tag +
                  '</button>'
                );
              })
              .join('')
          : '<button class="qm-it d-flex gap-2 align-items-center w-100 text-start" data-act="qm-pick" data-p="' +
            p.id +
            '" data-c=""><span class="muted grow">还没选班级</span></button>') +
        '</div>'
      );
    })
    .join('');
}
UI.act['qm-pick'] = function (el) {
  if (QM.run && !QM.run.stop) {
    UI.toast('正在批改，先等它批完或点「停止」');
    return;
  }
  QM.pid = el.getAttribute('data-p');
  QM.cid = el.getAttribute('data-c');
  QM.imgs = [];
  QM.unk = [];
  UI.go('qmark');
};

function renderQmMain() {
  var el = $('#qmMain'),
    p = paperById(QM.pid);
  if (!el || !p) return;
  var c = clsById(QM.cid),
    m = c ? markOf(p.id, c.id) : null;
  var h = qmHeadHTML(p, c, m);
  if (!c) {
    el.innerHTML = h;
    return;
  }
  h += qmPhotoHTML(p);
  if (QM.unk.length) h += qmUnkHTML(c);
  h +=
    '<div class="card qm-gridp"><div class="d-flex align-items-center flex-wrap" style="gap:10px;margin-bottom:10px"><div class="card-title">逐题得分</div><span class="muted wb-caption">每格填这道题的得分；Enter 跳到下一位同学。表头三行：题号 · <span style="color:#1d9a57">标准答案</span> · 分值</span><span class="grow"></span>' +
    (p.items.some(isObj)
      ? '<label class="chk"><input type="checkbox" data-chg="qm-ans-mode"' +
        (QM.ansMode ? ' checked' : '') +
        '> 客观题按答案录（输入 ABCD / 对错 / 填空答案，自动判分）</label>'
      : '') +
    '</div>' +
    '<div class="tbl-wrap qm-wrap">' +
    qmGridHTML(p, c, m) +
    '</div><div class="muted mt-2" style="font-size:12px">点学生姓名可以逐份核对：左边看答卷，右边改答案和得分。</div></div>';
  el.innerHTML = h;
  qmBindDrop();
}
function qmRefreshHead() {
  var o = $('.qm-head'),
    p = paperById(QM.pid),
    c = clsById(QM.cid);
  if (!o || !p) return;
  var d = document.createElement('div');
  d.innerHTML = qmHeadHTML(p, c, c ? markOf(p.id, c.id) : null);
  o.replaceWith(d.firstChild);
}
function qmHeadHTML(p, c, m) {
  var st = markStat(p, m, QM.cid),
    full = paperTotal(p);
  var h =
    '<div class="card qm-head"><div class="d-flex align-items-start flex-wrap" style="gap:12px"><div class="wb-min-w-0"><div class="qm-title fw-bold">' +
    esc(p.title) +
    '</div><div class="page-desc">' +
    (p.key ? '答案卡' : kindName(p.kind)) +
    ' · ' +
    p.items.length +
    ' 题 · 满分 ' +
    fmtNum(full) +
    ' 分 · ' +
    paperSecs(p)
      .map(function (s) {
        return s.t + ' ' + s.items.length;
      })
      .join('、') +
    '</div></div><span class="grow"></span>' +
    (p.key
      ? '<button class="btn btn-sm btn-light" data-act="qm-key-edit">' + ICON.edit + '改答案卡</button>'
      : '<button class="btn btn-sm btn-ghost" data-act="go-paper" data-id="' +
        p.id +
        '">' +
        ICON.doc +
        '看试卷</button>') +
    '<button class="btn btn-sm btn-light" data-act="qm-rules">' +
    ICON.gear +
    '评分规则</button><button class="btn btn-sm btn-light" data-act="qm-print-sheet">' +
    ICON.print +
    '打印答题卡</button><button class="btn btn-sm btn-ghost qm-more" data-act="qm-more" title="删除、清空" aria-label="更多">' +
    ICON.trash +
    '</button></div>' +
    '<div class="chips mt-3">' +
    p.cids
      .map(function (cid) {
        var k = clsById(cid);
        return k
          ? '<button class="' +
              (cid === QM.cid ? 'on' : '') +
              '" data-act="qm-pick" data-p="' +
              p.id +
              '" data-c="' +
              cid +
              '"><i class="cdot" style="background:' +
              clsColor(k) +
              ';margin-right:5px;vertical-align:0"></i>' +
              esc(k.name) +
              '</button>'
          : '';
      })
      .join('') +
    '<button data-act="qm-add-cls">' +
    ICON.plus +
    '其他班</button></div>';
  if (!c) return h + '<div class="muted" style="margin-top:12px;font-size:13px">先选一个班</div></div>';
  h +=
    '<div class="kpis qm-kpis"><div class="kpi"><div class="k">已批完</div><div class="v num">' +
    st.done +
    '<small>/ ' +
    st.n +
    ' 人</small></div>' +
    (st.part ? '<div class="s">还有 ' + st.part + ' 人没批完</div>' : '') +
    '</div>' +
    '<div class="kpi"><div class="k">平均分</div><div class="v num">' +
    (st.avg === null ? '—' : fmtNum(st.avg)) +
    '<small>/ ' +
    fmtNum(full) +
    '</small></div><div class="s">得分率 ' +
    pct(st.rate) +
    '</div></div>' +
    '<div class="kpi qm-imp d-flex flex-column align-items-start"><div class="k">导入成绩</div>' +
    (m && m.imp.at
      ? '<div class="s up" style="margin:4px 0 6px">' +
        fmtTime(m.imp.at) +
        ' 导入过' +
        (m.imp.exam && examById(m.imp.exam) ? '，在「成绩录入」' : '') +
        (m.imp.hw && hwById(m.imp.hw) ? '，在「作业」' : '') +
        '</div>'
      : '<div class="s" style="margin:4px 0 6px">' +
        (st.done ? '批完的分数还没导入' : '批完后一键导入') +
        '</div>') +
    '<button class="btn btn-sm btn-primary" data-act="qm-import"' +
    (st.done ? '' : ' disabled') +
    '>' +
    ICON.up +
    (m && m.imp.at ? '重新导入' : '导入成绩') +
    '</button>' +
    (st.done
      ? '<button class="btn btn-sm btn-ghost" data-act="go-wrong" data-p="' +
        p.id +
        '" data-c="' +
        c.id +
        '">看错题</button>'
      : '') +
    '</div></div></div>';
  return h;
}
UI.act['go-paper'] = function (el) {
  QP.pid = el.getAttribute('data-id');
  UI.go('qpaper');
};
UI.act['go-wrong'] = function (el) {
  QW.pid = el.getAttribute('data-p');
  QW.cid = el.getAttribute('data-c');
  QW.tab = 'class';
  UI.go('qwrong');
};
UI.act['qm-print-sheet'] = function () {
  qPrintSetup(paperById(QM.pid), 'sheet');
};

/* ---------- 删除：整份卷子 / 答案卡、一个班的批改记录 ---------- */
UI.act['qm-more'] = function (el) {
  var p = paperById(QM.pid),
    c = clsById(QM.cid),
    m = c ? markOf(p.id, c.id) : null,
    r = el.getBoundingClientRect(),
    n = m ? Object.keys(m.rows).length : 0;
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">删除</div><div class="menu">' +
      (c
        ? '<button data-act="qm-del-cls" data-m="clear"' +
          (n ? '' : ' disabled') +
          '>' +
          ICON.refresh +
          '清空' +
          esc(c.name) +
          '的分数，重新批</button>'
        : '') +
      (c
        ? '<button data-act="qm-del-cls" data-m="rm">' +
          ICON.x +
          '从这份卷子里去掉' +
          esc(c.name) +
          '</button>'
        : '') +
      '<button data-act="qm-del-paper" data-p="' +
      p.id +
      '" style="color:var(--red)">' +
      ICON.trash +
      '删除整份' +
      (p.key ? '答案卡' : '卷子') +
      '</button></div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
};
/* 删除时可以顺手把已经导入的成绩也删掉：「成绩录入」里只删这几个班的分数，整场考试没人了才删考试；「作业」整条删掉 */
function qmImpHTML(ms) {
  var ex = 0,
    hw = 0;
  ms.forEach(function (m) {
    if (m.imp.exam && examById(m.imp.exam)) ex++;
    if (m.imp.hw && hwById(m.imp.hw)) hw++;
  });
  if (!ex && !hw) return '';
  return (
    '<label class="chk align-items-start" style="margin-top:6px"><input type="checkbox" id="qmDelImp" style="margin-top:3px"><span>同时删掉已经导入的' +
    (ex ? '「成绩录入」里的分数' : '') +
    (ex && hw ? '和' : '') +
    (hw ? '「作业」登记' : '') +
    '<br><small class="muted">不勾的话，那边的成绩和作业记录都留着</small></span></label>'
  );
}
function qmDropImp(p, ms) {
  ms.forEach(function (m) {
    var ex = examById(m.imp.exam),
      c = clsById(m.cid);
    if (ex && c) {
      c.students.forEach(function (s) {
        delete ex.scores[s.id];
      });
      ex.cids = ex.cids.filter(function (x) {
        return x !== c.id;
      });
      if (!ex.cids.length) {
        collections.exams.removeWhere((e) => e === ex);
        if (p.pub.exam === ex.id) p.pub.exam = '';
      }
    }
    if (m.imp.hw && hwById(m.imp.hw)) {
      var hid = m.imp.hw;
      collections.hw.removeWhere((h) => h.id === hid);
      Object.keys(p.pub.hw).forEach(function (k) {
        if (p.pub.hw[k] === hid) delete p.pub.hw[k];
      });
    }
    m.imp = { exam: '', hw: '', at: 0 };
  });
}
UI.act['qm-del-paper'] = function (el) {
  UI.closePop();
  var p = paperById(el.getAttribute('data-p'));
  if (!p) return;
  if (QM.run && !QM.run.stop && QM.pid === p.id) {
    UI.toast('正在批改，先等它批完或点「停止」');
    return;
  }
  var ms = S.marks.filter(function (m) {
      return m.pid === p.id;
    }),
    done = ms.filter(function (m) {
      return Object.keys(m.rows).length;
    }).length;
  UI.confirm(
    '删除「' + esc(p.title) + '」',
    (p.key ? '答案卡' : '这份卷子') +
      (done ? '和 ' + done + ' 个班的批改记录' : '') +
      '会一起删掉，错题集里也不再统计它。' +
      (p.key ? '' : '要是还想留着卷子，只删批改记录，用右上角菜单里的「清空分数」。') +
      qmImpHTML(ms),
    '删除',
    function () {
      var drop = UI.lastConfirm && UI.lastConfirm.qmDelImp;
      if (drop) qmDropImp(p, ms);
      collections.papers.removeWhere((x) => x === p);
      collections.marks.removeWhere((m) => m.pid === p.id);
      if (QP.pid === p.id) QP.pid = '';
      if (QM.pid === p.id) {
        QM.pid = '';
        QM.cid = '';
        QM.imgs = [];
        QM.unk = [];
      }
      save();
      IMG.gc();
      UI.go('qmark');
      UI.toast('已删除' + (drop ? '，导入的成绩也删了' : ''));
    },
    true,
  );
};
UI.act['qm-del-cls'] = function (el) {
  UI.closePop();
  var mode = el.getAttribute('data-m'),
    p = paperById(QM.pid),
    c = clsById(QM.cid),
    m = markOf(p.id, c.id),
    ms = m ? [m] : [];
  var rm = mode === 'rm',
    n = m ? Object.keys(m.rows).length : 0;
  UI.confirm(
    rm ? '从「' + esc(p.title) + '」里去掉' + esc(c.name) : '清空' + esc(c.name) + '的分数',
    (n ? esc(c.name) + '已经批的 ' + n + ' 位同学的分数会删掉' + (rm ? '' : '，可以重新批') + '。' : '') +
      (rm ? '卷子本身留着，以后可以再点「其他班」加回来。' : '') +
      qmImpHTML(ms),
    rm ? '去掉' : '清空',
    function () {
      var drop = UI.lastConfirm && UI.lastConfirm.qmDelImp;
      if (drop) qmDropImp(p, ms);
      if (m) {
        if (rm) collections.marks.removeWhere((x) => x === m);
        else {
          m.rows = {};
          m.ut = Date.now();
        }
      }
      if (rm) {
        p.cids = p.cids.filter(function (x) {
          return x !== c.id;
        });
        QM.cid = p.cids[0] || '';
      }
      QM.imgs = [];
      QM.unk = [];
      p.ut = Date.now();
      save();
      UI.go('qmark');
      UI.toast(rm ? '已去掉' + c.name : '已清空，可以重新批');
    },
    true,
  );
};

/* ---------- 评分规则 ---------- */
UI.act['qm-rules'] = function () {
  var p = paperById(QM.pid),
    R = normRules(p.rules),
    hasM = p.items.some(function (q) {
      return q.type === 'multi';
    }),
    hasB = p.items.some(function (q) {
      return (
        q.type === 'blank' &&
        String(q.ans)
          .split(/[;；]|\s{2,}/)
          .filter(Boolean).length > 1
      );
    }),
    mq = p.items.filter(function (q) {
      return q.type === 'multi';
    });
  QM.rules = deepClone(R);
  var body =
    '<div class="field"><label>多选题' +
    (hasM ? '' : '<span class="muted fw-normal">（这份卷子没有多选题）</span>') +
    '</label><div class="qr-opts d-flex flex-column">' +
    MULTI_RULES.map(function (x) {
      return (
        '<label class="qr-opt d-flex align-items-center"><input type="radio" name="qrM" value="' +
        x[0] +
        '" data-chg="qr-f" data-k="multi"' +
        (R.multi === x[0] ? ' checked' : '') +
        '><span><b>' +
        x[1] +
        '</b><small>' +
        {
          half: '如 6 分的题，少选得 3 分',
          fixed: '少选统一得这个分',
          each: '新高考的给法：正确答案两个时每个 3 分，三个时每个 2 分（6 分题）',
          zero: '少选、错选都是 0 分',
        }[x[0]] +
        '</small></span>' +
        (x[0] === 'fixed'
          ? '<input class="form-control num" id="qrMp" value="' +
            (R.mp ? fmtNum(R.mp) : mq[0] ? fmtNum(round1(mq[0].score / 2)) : '2') +
            '" data-inp="qr-mp" style="width:64px;height:30px"><span class="muted">分</span>'
          : '') +
        '</label>'
      );
    }).join('') +
    '</div><div class="hint">有错选都是 0 分。</div></div>' +
    '<div class="field"><label>填空题（一题有几个空）' +
    (hasB ? '' : '<span class="muted fw-normal">（这份卷子没有多空的填空题）</span>') +
    '</label><div class="qr-opts d-flex flex-column">' +
    '<label class="qr-opt d-flex align-items-center"><input type="radio" name="qrB" value="each" data-chg="qr-f" data-k="blank"' +
    (R.blank === 'each' ? ' checked' : '') +
    '><span><b>按空给分</b><small>对几个空得几个空的分。每空分值不一样的，在分值里写成 2+3</small></span></label>' +
    '<label class="qr-opt d-flex align-items-center"><input type="radio" name="qrB" value="all" data-chg="qr-f" data-k="blank"' +
    (R.blank === 'all' ? ' checked' : '') +
    '><span><b>全对才得分</b><small>有一个空错就是 0 分</small></span></label></div></div>' +
    '<div class="field"><label>主观题 AI 给分精确到</label><div class="seg light"><button type="button" class="' +
    (R.step === 0.5 ? 'on' : '') +
    '" data-act="qr-step" data-v="0.5">0.5 分</button><button type="button" class="' +
    (R.step === 1 ? 'on' : '') +
    '" data-act="qr-step" data-v="1">1 分（整数）</button></div><div class="hint">一题有几问、每问分值不同的（步骤分），在答案卡或组题里把分值写成 3+3+4，表格里每问一格。</div></div>';
  UI.modal({
    title: '评分规则 · ' + p.title,
    body: body,
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qr-ok">保存</button>',
  });
};
UI.chg['qr-f'] = function (el) {
  QM.rules[el.getAttribute('data-k')] = el.value;
};
UI.inp['qr-mp'] = function (el) {
  var v = parseFloat(el.value);
  QM.rules.mp = v > 0 ? round1(v) : 0;
  var r = $('input[name="qrM"][value="fixed"]');
  if (r && !r.checked) {
    r.checked = true;
    QM.rules.multi = 'fixed';
  }
};
UI.act['qr-step'] = function (el) {
  QM.rules.step = +el.getAttribute('data-v');
  $$('[data-act="qr-step"]').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['qr-ok'] = function () {
  var p = paperById(QM.pid),
    R = QM.rules;
  if (R.multi === 'fixed' && !(R.mp > 0)) {
    UI.toast('写一下少选得几分');
    var i = $('#qrMp');
    if (i) i.focus();
    return;
  }
  p.rules = normRules(R);
  p.ut = Date.now();
  var n = rescorePaper(p);
  save();
  UI.closeModal();
  renderQmMain();
  qmRefreshList();
  UI.toast('评分规则已保存' + (n ? '，已批的 ' + n + ' 个客观题分数按新规则重算了' : ''), 3000);
};
UI.act['qm-add-cls'] = function (el) {
  var p = paperById(QM.pid),
    r = el.getBoundingClientRect(),
    rest = S.classes.filter(function (c) {
      return p.cids.indexOf(c.id) < 0;
    });
  if (!rest.length) {
    UI.toast('你教的班都已经加上了');
    return;
  }
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">再批哪个班</div><div class="menu">' +
      rest
        .map(function (c) {
          return (
            '<button data-act="qm-add-cls-ok" data-c="' +
            c.id +
            '"><i class="cdot" style="background:' +
            clsColor(c) +
            '"></i>' +
            esc(c.name) +
            '</button>'
          );
        })
        .join('') +
      '</div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
};
UI.act['qm-add-cls-ok'] = function (el) {
  var p = paperById(QM.pid),
    c = el.getAttribute('data-c');
  UI.closePop();
  if (p.cids.indexOf(c) < 0) p.cids.push(c);
  p.ut = Date.now();
  save();
  QM.cid = c;
  QM.imgs = [];
  UI.go('qmark');
};

/* ---------- 表格 ---------- */
function qmCellCls(g, full) {
  return typeof g !== 'number' ? '' : g >= full ? 'ok' : g <= 0 ? 'zero' : 'part';
}
function qmCols(p) {
  var cols = [];
  p.items.forEach(function (q, i) {
    var ps = qParts(q);
    if (ps)
      ps.forEach(function (s, k) {
        cols.push({ i: i, k: k, full: s });
      });
    else cols.push({ i: i, k: -1, full: q.score });
  });
  return cols;
}
function qmGridHTML(p, c, m) {
  var secs = paperSecs(p),
    stu = studentsOf(c.id),
    errN = {},
    cols = qmCols(p),
    span = {};
  cols.forEach(function (x) {
    span[x.i] = (span[x.i] || 0) + 1;
  });
  if (m)
    p.items.forEach(function (q, i) {
      var n = 0,
        w = 0;
      stu.forEach(function (s) {
        var r = m.rows[s.id];
        if (r && typeof r.g[i] === 'number') {
          n++;
          if (r.g[i] < q.score) w++;
        }
      });
      errN[i] = n ? w + '/' + n : '';
    });
  var h =
    '<table class="qm-tbl"><thead><tr><th rowspan="2" class="sk">学号</th><th rowspan="2" class="sk2">姓名</th><th rowspan="2" class="r">总分</th>' +
    secs
      .map(function (s) {
        return (
          '<th colspan="' +
          sum(
            s.items.map(function (x) {
              return span[x.i];
            }),
          ) +
          '" class="sec">' +
          s.cn +
          '、' +
          s.t +
          '</th>'
        );
      })
      .join('') +
    '</tr><tr>' +
    cols
      .map(function (cl) {
        var q = p.items[cl.i],
          i = cl.i;
        if (cl.k >= 0)
          return (
            '<th class="qh qpt' +
            (cl.k === 0 ? ' qpt0' : '') +
            '" data-tip="' +
            esc(
              '第 ' +
                (i + 1) +
                ' 题第 ' +
                (cl.k + 1) +
                ' 问 · ' +
                fmtNum(cl.full) +
                ' 分（这题共 ' +
                fmtNum(q.score) +
                ' 分：' +
                scoreText(q) +
                '）',
            ) +
            '"><b>' +
            (i + 1) +
            '</b><small class="qa">(' +
            (cl.k + 1) +
            ')</small><small class="qs">' +
            fmtNum(cl.full) +
            '分</small></th>'
          );
        var tip =
          '第 ' +
          (i + 1) +
          ' 题 · ' +
          qtName(q.type) +
          ' · ' +
          fmtNum(q.score) +
          ' 分' +
          (q.ans ? '<br>答案：' + esc(mathPlain(q.ans).slice(0, 40)) : '') +
          (q.stem ? '<br>' + esc(qShort(q, 40)) : '') +
          (errN[i] ? '<br>错 ' + errN[i] : '');
        var an = isObj(q) && q.ans ? mathPlain(q.ans) : '';
        return (
          '<th class="qh" data-tip="' +
          esc(tip) +
          '"><b>' +
          (i + 1) +
          '</b><small class="qa' +
          (an ? '' : ' none') +
          '">' +
          (an ? esc(an.length > 5 ? an.slice(0, 4) + '…' : an) : isObj(q) ? '未填' : '主观') +
          '</small><small class="qs">' +
          fmtNum(q.score) +
          '分</small></th>'
        );
      })
      .join('') +
    '</tr></thead><tbody>';
  stu.forEach(function (s, ri) {
    var r = m && m.rows[s.id],
      tot = rowTotal(p, r),
      done = rowDone(p, r);
    h +=
      '<tr data-sid="' +
      s.id +
      '"><td class="sk num muted">' +
      esc(s.no || '') +
      '</td><td class="sk2"><button class="qm-nm" data-act="qm-rev" data-sid="' +
      s.id +
      '" title="逐份核对' +
      (r && r.rv ? '（已核对）' : '') +
      '">' +
      stuNmH(s) +
      '</button>' +
      (r && r.rv ? '<span class="qm-rv d-inline-flex" title="已核对">' + ICON.check + '</span>' : '') +
      (r
        ? '<span class="qm-src ' +
          r.src +
          '" title="' +
          (r.src === 'ai' ? 'AI 批改' : '手动录入') +
          (r.note ? '：' + esc(r.note) : '') +
          '">' +
          (r.src === 'ai' ? 'AI' : '手') +
          '</span>'
        : '') +
      '</td><td class="r num qm-tot fw-bold' +
      (done ? '' : ' part') +
      '">' +
      (tot === null ? '' : fmtNum(tot)) +
      '</td>';
    cols.forEach(function (cl, ci) {
      var i = cl.i,
        q = p.items[i];
      if (cl.k >= 0) {
        var pa = rowParts(q, r, i),
          pv = pa ? pa[cl.k] : null,
          only = !pa && r && typeof r.g[i] === 'number' && cl.k === 0; // AI 只给了这题总分：显示在第 1 问那格，提示拆开
        h +=
          '<td class="qc qpt' +
          (cl.k === 0 ? ' qpt0' : '') +
          ' ' +
          (only ? qmCellCls(r.g[i], q.score) + ' tot' : qmCellCls(pv, cl.full)) +
          '"' +
          (only ? ' data-tip="这题只有总分 ' + fmtNum(r.g[i]) + '，改任意一问就按每问重新记"' : '') +
          '><input class="qm-in text-center" value="' +
          (only ? fmtNum(r.g[i]) : typeof pv === 'number' ? fmtNum(pv) : '') +
          '" data-inp="qm-cell" data-key="qm-cell" data-sid="' +
          s.id +
          '" data-i="' +
          i +
          '" data-k="' +
          cl.k +
          '" data-c="' +
          ci +
          '" data-r="' +
          ri +
          '" inputmode="decimal" aria-label="' +
          esc(s.name) +
          ' 第 ' +
          (i + 1) +
          ' 题第 ' +
          (cl.k + 1) +
          ' 问"></td>';
        return;
      }
      var g = r ? r.g[i] : null,
        a = r ? r.a[i] || '' : '',
        am = QM.ansMode && isObj(q);
      h +=
        '<td class="qc ' +
        qmCellCls(g, q.score) +
        '"' +
        (a && !am ? ' data-tip="学生答：' + esc(a) + '"' : '') +
        '><input class="qm-in text-center' +
        (am ? ' am' : '') +
        '" value="' +
        esc(am ? a : typeof g === 'number' ? fmtNum(g) : '') +
        '" data-inp="qm-cell" data-key="qm-cell" data-sid="' +
        s.id +
        '" data-i="' +
        i +
        '" data-c="' +
        ci +
        '" data-r="' +
        ri +
        '" inputmode="' +
        (am ? 'text' : 'decimal') +
        '" aria-label="' +
        esc(s.name) +
        ' 第 ' +
        (i + 1) +
        ' 题"></td>';
    });
    h += '</tr>';
  });
  return h + '</tbody></table>';
}
UI.chg['qm-ans-mode'] = function (el) {
  QM.ansMode = el.checked;
  var w = $('.qm-wrap'),
    sl = w ? w.scrollLeft : 0,
    p = paperById(QM.pid),
    c = clsById(QM.cid);
  w.innerHTML = qmGridHTML(p, c, markOf(p.id, c.id));
  $('.qm-wrap').scrollLeft = sl;
};
UI.inp['qm-cell'] = function (el) {
  var p = paperById(QM.pid),
    sid = el.getAttribute('data-sid'),
    i = +el.getAttribute('data-i'),
    q = p.items[i],
    m = ensureMark(p.id, QM.cid);
  var r = m.rows[sid] || (m.rows[sid] = { a: [], g: [], src: 'hand', at: Date.now() });
  var v = el.value.trim(),
    g,
    k = el.getAttribute('data-k');
  if (k !== null) {
    // 一题几问：记这一问
    var pv = v === '' ? null : parseFloat(v);
    if (pv !== null && isNaN(pv)) return;
    if (!rowParts(q, r, i) && typeof r.g[i] === 'number') r.g[i] = null;
    setPartScore(q, r, i, +k, pv);
    if (pv !== null && pv > q.parts[+k]) el.value = fmtNum(q.parts[+k]);
    $$('td.qpt input[data-sid="' + sid + '"][data-i="' + i + '"]').forEach(function (x) {
      var kk = +x.getAttribute('data-k'),
        a2 = rowParts(q, r, i),
        v2 = a2 ? a2[kk] : null;
      if (x !== el) x.value = typeof v2 === 'number' ? fmtNum(v2) : '';
      x.parentNode.className = 'qc qpt' + (kk === 0 ? ' qpt0' : '') + ' ' + qmCellCls(v2, q.parts[kk]);
      x.parentNode.removeAttribute('data-tip');
    });
  } else {
    if (el.classList.contains('am')) {
      r.a[i] = v;
      g = v ? scoreA(p, q, v) : null;
      if (g === null && v) g = r.g[i];
    } else {
      if (v === '') g = null;
      else {
        g = parseFloat(v);
        if (isNaN(g)) return;
        g = clamp(round1(g), 0, q.score);
      }
    }
    r.g[i] = typeof g === 'number' ? g : null;
  }
  if (r.src !== 'ai') r.src = 'hand';
  r.at = Date.now();
  m.ut = Date.now();
  if (
    !r.g.some(function (x) {
      return typeof x === 'number';
    }) &&
    !r.a.some(Boolean)
  )
    delete m.rows[sid];
  save();
  var td = el.parentNode;
  if (k === null) td.className = 'qc ' + qmCellCls(r.g[i], q.score);
  var tr = td.parentNode,
    tt = tr.querySelector('.qm-tot'),
    tot = rowTotal(p, m.rows[sid]);
  if (tt) {
    tt.textContent = tot === null ? '' : fmtNum(tot);
    tt.classList.toggle('part', !rowDone(p, m.rows[sid]));
  }
  clearTimeout(QM.rt);
  QM.rt = setTimeout(function () {
    var l = $('.qm-list');
    if (l) l.innerHTML = qmListHTML(p);
    qmRefreshHead();
  }, 500);
};
UI.key['qm-cell'] = function (el, e) {
  var r = +el.getAttribute('data-r'),
    i = +el.getAttribute('data-c'),
    nx = null;
  if (e.key === 'Enter' || e.key === 'ArrowDown')
    nx = $('.qm-in[data-r="' + (r + 1) + '"][data-c="' + i + '"]');
  else if (e.key === 'ArrowUp') nx = $('.qm-in[data-r="' + (r - 1) + '"][data-c="' + i + '"]');
  else if (e.key === 'ArrowRight' && el.selectionStart === el.value.length)
    nx = $('.qm-in[data-r="' + r + '"][data-c="' + (i + 1) + '"]');
  else if (e.key === 'ArrowLeft' && el.selectionStart === 0)
    nx = $('.qm-in[data-r="' + r + '"][data-c="' + (i - 1) + '"]');
  if (nx) {
    e.preventDefault();
    nx.focus();
    nx.select();
  }
};

/* ---------- 拍照 / 扫描 ---------- */
function qmPhotoHTML(p) {
  var ready = AIC.ready(),
    n = QM.imgs.length,
    groups = Math.ceil(n / QM.per),
    done = QM.imgs.filter(function (x) {
      return x.st === 'ok';
    }).length,
    running = QM.run && !QM.run.stop;
  var h =
    '<div class="card qm-photo"><div class="d-flex align-items-center flex-wrap" style="gap:10px"><div class="card-title">' +
    ICON.camera +
    ' 拍照 / 扫描，交给 AI 批改</div><span class="grow"></span>' +
    '<span class="muted wb-caption">每位同学</span><div class="seg light sm">' +
    [1, 2, 3, 4]
      .map(function (k) {
        return (
          '<button class="' +
          (QM.per === k ? 'on' : '') +
          '" data-act="qm-per" data-v="' +
          k +
          '"' +
          (running ? ' disabled' : '') +
          '>' +
          k +
          ' 张</button>'
        );
      })
      .join('') +
    '</div></div>';
  h +=
    '<div class="qm-drop" id="qmDrop"><input type="file" accept="image/*,.pdf" multiple hidden id="qmFile" data-chg="qm-files">' +
    (n
      ? ''
      : '<div class="qm-drop-tip d-flex flex-column align-items-center justify-content-center text-center">' +
        ICON.img +
        '<b>把答卷照片或扫描件拖到这里，或<label class="lnk" for="qmFile">点这里选择</label></b><span>手机拍的照片用微信 / QQ 传到电脑；学校扫描仪扫出来的多页 PDF 直接放进来，一页一张；截图可以 Ctrl+V 粘贴。按学号顺序放，批起来最快</span></div>') +
    (n
      ? '<div class="qm-thumbs d-flex flex-wrap">' +
        QM.imgs
          .map(function (x, k) {
            var g = Math.floor(k / QM.per),
              first = k % QM.per === 0,
              s = x.sid ? stuById(x.sid) : null;
            return (
              '<div class="qm-th st-' +
              x.st +
              (first ? ' first' : '') +
              '" title="' +
              esc(x.msg || x.name) +
              '">' +
              (first && QM.per > 1 ? '<span class="qm-g">第 ' + (g + 1) + ' 份</span>' : '') +
              '<img src="' +
              x.url +
              '" alt="" data-act="qm-view" data-k="' +
              k +
              '"><span class="qm-st text-center text-nowrap">' +
              {
                wait: '待批',
                run: '<span class="spin"></span>批改中',
                ok: s ? esc(s.name) : '已批',
                err: '出错',
                unk: '没认出',
              }[x.st] +
              '</span>' +
              (running
                ? ''
                : '<button class="qm-x rounded-circle d-grid" data-act="qm-rm" data-k="' +
                  k +
                  '" aria-label="去掉这张">' +
                  ICON.x +
                  '</button>') +
              '</div>'
            );
          })
          .join('') +
        (running ? '' : '<label class="qm-th add" for="qmFile">' + ICON.plus + '<span>再加</span></label>') +
        '</div>'
      : '') +
    '</div>';
  if (!ready && !QAI.prompt)
    h += '<div class="mt-3">' + aiGateHTML('拍照 / 扫描批改', true, 'qm') + '</div>';
  h += '<div class="qm-photo-foot d-flex gap-2 align-items-center flex-wrap">';
  if (n)
    h +=
      '<span class="muted wb-caption">' +
      n +
      ' 张照片 · 按每人 ' +
      QM.per +
      ' 张算是 ' +
      groups +
      ' 位同学' +
      (done ? ' · 已批 ' + done + ' 张' : '') +
      '</span>';
  else if (!ready && QAI.prompt)
    h +=
      '<span class="muted wb-caption">现在是复制提示词的方式：点「复制提示词批改」，连同答卷照片一起发给能看图的 AI，再把结果粘贴回来。</span>';
  else
    h +=
      '<span class="muted wb-caption">照片里的姓名、字迹会发给你在设置里配置的 AI 服务；介意的话可以让学生只写学号。照片批完不保存。</span>';
  h += '<span class="grow"></span>';
  if (running)
    h +=
      '<span class="muted wb-caption"><span class="spin"></span>' +
      esc(QM.run.msg || '') +
      '</span><button class="btn btn-sm btn-light" data-act="qm-stop">停止</button>';
  else {
    if (n) h += '<button class="btn btn-sm btn-ghost" data-act="qm-clear">清空照片</button>';
    if (done)
      h += '<button class="btn btn-sm btn-light" data-act="qm-rev-first">' + ICON.check + '逐份核对</button>';
    if (!ready && QAI.prompt)
      h +=
        '<button class="btn btn-sm btn-primary" data-act="qm-prompt">' + ICON.copy + '复制提示词批改</button>';
    else
      h +=
        '<button class="btn btn-sm btn-primary" data-act="qm-go"' +
        (QM.imgs.some(function (x) {
          return x.st !== 'ok';
        })
          ? ''
          : ' disabled') +
        '>' +
        ICON.spark +
        '开始 AI 批改' +
        (n
          ? '（' +
            Math.ceil(
              QM.imgs.filter(function (x) {
                return x.st !== 'ok';
              }).length / QM.per,
            ) +
            ' 份）'
          : '') +
        '</button>';
  }
  return h + '</div></div>';
}
function qmRefreshPhoto() {
  var o = $('.qm-photo');
  if (!o) return;
  var d = document.createElement('div');
  d.innerHTML = qmPhotoHTML(paperById(QM.pid));
  o.replaceWith(d.firstChild);
  qmBindDrop();
}
function qmBindDrop() {
  var z = $('#qmDrop');
  if (!z || z._b) return;
  z._b = 1;
  z.addEventListener('dragover', function (e) {
    e.preventDefault();
    z.classList.add('over');
  });
  z.addEventListener('dragleave', function () {
    z.classList.remove('over');
  });
  z.addEventListener('drop', function (e) {
    e.preventDefault();
    z.classList.remove('over');
    qmAddFiles(e.dataTransfer.files);
  });
  z.addEventListener('click', function (e) {
    if (e.target === z || e.target.closest('.qm-drop-tip')) {
      if (!e.target.closest('label')) $('#qmFile').click();
    }
  });
}
function qmPaste(e) {
  if (UI.page !== 'qmark' || $('#modalHost').innerHTML) return;
  var files = Array.prototype.filter
    .call((e.clipboardData && e.clipboardData.items) || [], function (x) {
      return x.type && x.type.indexOf('image') === 0;
    })
    .map(function (x) {
      return x.getAsFile();
    });
  if (files.length) {
    e.preventDefault();
    qmAddFiles(files);
  }
}
UI.chg['qm-files'] = function (el) {
  qmAddFiles(el.files);
  el.value = '';
};
function qmAddFiles(files) {
  if (QM.run && !QM.run.stop) {
    UI.toast('正在批改，批完再加照片；也可以先点「停止」');
    return;
  }
  if (QM.reading) {
    UI.toast('上一批照片还在读取，稍等一下');
    return;
  }
  var all = Array.prototype.slice.call(files || []),
    list = all.filter(function (f) {
      var k = fileKind(f);
      return k === 'img' || k === 'pdf';
    });
  if (!list.length) {
    UI.toast('只能放图片（JPG / PNG）或扫描出来的 PDF');
    return;
  }
  list.sort(function (a, b) {
    return String(a.name || '').localeCompare(String(b.name || ''), 'zh', { numeric: true });
  });
  var bad = 0,
    msgs = [];
  function one(f) {
    if (fileKind(f) !== 'pdf')
      return shrinkImage(f, 1800, 0.85).then(
        function (u) {
          return [{ id: uid('im'), url: u, name: f.name || '截图', st: 'wait' }];
        },
        function () {
          bad++;
          return [];
        },
      );
    return readU8(f).then(
      function (u8) {
        var pdf = PDF.open(u8),
          pages = pdf.pages.filter(function (p) {
            return p.img;
          }),
          out = [],
          k = 0;
        if (!pages.length) {
          msgs.push('「' + f.name + '」里没有扫描图片（可能是电子版 PDF），请打印出来作答后再扫描，或截图');
          return [];
        }
        if (pages.length < pdf.pages.length)
          msgs.push('「' + f.name + '」有 ' + (pdf.pages.length - pages.length) + ' 页不是扫描图片，跳过了');
        var o = $('.qm-photo-foot .muted');
        return (function next() {
          if (k >= pages.length) return out;
          var p = pages[k++];
          if (o) o.textContent = '正在取「' + f.name + '」第 ' + k + ' / ' + pages.length + ' 页…';
          return PDF.pageImage(pdf, p, 1800)
            .then(
              function (u) {
                out.push({
                  id: uid('im'),
                  url: u,
                  name: f.name.replace(/\.pdf$/i, '') + ' 第' + (p.i + 1) + '页',
                  st: 'wait',
                });
              },
              function (e) {
                bad++;
                msgs.push(f.name + ' 第 ' + (p.i + 1) + ' 页：' + e.message);
              },
            )
            .then(next);
        })();
      },
      function () {
        bad++;
        return [];
      },
    );
  }
  var res = [],
    i = 0,
    tip = function (t) {
      var o = $('.qm-photo-foot .muted');
      if (o) o.textContent = t;
    };
  QM.reading = true;
  (function next() {
    if (i >= list.length) {
      QM.reading = false;
      QM.imgs = QM.imgs.concat(res);
      qmRefreshPhoto();
      if (res.length && !msgs.length && !bad)
        UI.toast(
          '加进 ' +
            res.length +
            ' 张，共 ' +
            QM.imgs.length +
            ' 张' +
            (QM.per === 1 && res.length > 1 ? '。一位同学有几张答卷的，先在右上角选「每位同学 n 张」' : ''),
          3600,
        );
      if (msgs.length) UI.toast(msgs.join('；'), 5200);
      else if (bad)
        UI.toast(
          bad + ' 张图片打不开（苹果手机的 HEIC 照片请改成 JPG，或在相机设置里选「兼容性最佳」）',
          4200,
        );
      return;
    }
    if (list.length > 1 && fileKind(list[i]) !== 'pdf')
      tip('正在读取第 ' + (i + 1) + ' / ' + list.length + ' 张照片…');
    one(list[i++]).then(
      function (arr) {
        res = res.concat(arr);
        next();
      },
      function () {
        bad++;
        next();
      },
    );
  })();
}
UI.act['qm-per'] = function (el) {
  QM.per = +el.getAttribute('data-v');
  qmRefreshPhoto();
};
UI.act['qm-rm'] = function (el) {
  QM.imgs.splice(+el.getAttribute('data-k'), 1);
  qmRefreshPhoto();
};
UI.act['qm-clear'] = function () {
  QM.imgs = [];
  QM.unk = [];
  renderQmMain();
};
UI.act['qm-view'] = function (el) {
  var x = QM.imgs[+el.getAttribute('data-k')];
  if (x.st === 'ok' && x.sid && stuById(x.sid) && !(QM.run && !QM.run.stop)) {
    qmReview(x.sid);
    return;
  }
  UI.lightbox(x.url, x.name + (x.msg ? ' · ' + x.msg : ''));
};
UI.act['qm-stop'] = function () {
  if (QM.run) {
    QM.run.stop = true;
    (QM.run.ctrls || []).forEach(function (c) {
      try {
        c.abort();
      } catch (e) {}
    });
  }
  QM.imgs.forEach(function (x) {
    if (x.st === 'run') x.st = 'wait';
  });
  QM.run = null;
  renderQmMain();
};

/* ---------- 给 AI 的批改说明 ---------- */
function qmKeyText(p) {
  return p.items
    .map(function (q, i) {
      var ps = qParts(q),
        t =
          '第' +
          (i + 1) +
          '题（' +
          qtName(q.type) +
          '，' +
          fmtNum(q.score) +
          '分' +
          (ps
            ? '，分 ' +
              ps.length +
              ' 问：' +
              ps
                .map(function (s, k) {
                  return '第' + (k + 1) + '问' + fmtNum(s) + '分';
                })
                .join('、')
            : q.type === 'blank' && q.parts
              ? '，每空分值：' + q.parts.map(fmtNum).join('、')
              : '') +
          '）';
      if (q.stem && !isObj(q)) t += '题目：' + q.stem.replace(/\s+/g, ' ').slice(0, 160) + '；';
      if (!isObj(q) && !q.ans && q.ana)
        t += '参考答案及评分要点：' + q.ana.replace(/\s+/g, ' ').slice(0, 400);
      else {
        t +=
          (isObj(q) ? '答案：' : '参考答案：') +
          (q.ans ||
            (q.stem
              ? '（没有给，请按题目要求判断）'
              : '（没有提供，请看答卷上印的这道题，按作答是否正确、过程是否完整给分）'));
        if (!isObj(q) && q.ana) t += '；评分要点：' + q.ana.replace(/\s+/g, ' ').slice(0, 300);
      }
      return t;
    })
    .join('\n');
}
function qmPromptText(p, many) {
  return (
    '你在批改' +
    (S.settings.stage || '') +
    ownName() +
    (p.key ? '试卷' : kindName(p.kind)) +
    '的答卷照片。' +
    (many ? '照片里有多位学生的答卷，按顺序每位学生 ' + QM.per + ' 张。' : '这几张照片是同一位学生的答卷。') +
    '\n' +
    '试卷：' +
    p.title +
    '，共 ' +
    p.items.length +
    ' 题，满分 ' +
    fmtNum(paperTotal(p)) +
    ' 分。每题的标准答案和分值：\n' +
    qmKeyText(p) +
    '\n\n批改要求：\n' +
    '1. 先找到答卷上写的学号和姓名，看不清就留空字符串。\n' +
    '2. 逐题找出学生写的最终答案，照原样抄下来；看不清写 "?"，没作答写 ""。题号以答卷上印的为准。\n' +
    (p.key
      ? '   这是学校统一印的答题卡：选择题、判断题如果是涂卡（填涂方框）的，以涂黑的选项为准，涂得很淡或者擦过的要看清楚；主观题看对应题号框里写的内容，写到框外的也要看。\n'
      : '') +
    '3. 选择题、判断题和标准答案一致得满分，否则 0 分；' +
    rulesText(p.rules, p) +
    '；填空题和标准答案等价的（写法不同但意思或数学上相同）也算对。\n' +
    '4. 计算题、解答题等主观题按参考答案和评分要点给步骤分，' +
    (normRules(p.rules).step === 1 ? '只给整数分' : '可以是 0.5 的倍数') +
    '，不超过这题的分值；只写结果没有过程的酌情扣分。' +
    (p.items.some(qParts)
      ? '分几问的题，每一问分别给分，写在 parts 里（按顺序的数组，每问不超过这一问的分值），score 是几问加起来。'
      : '') +
    '\n' +
    '5. 数学式用普通文字和符号写（x²、√2、3/4、≥），不要用 LaTeX。只输出 JSON，不要任何解释，也不要用代码块：' +
    (many ? '一个数组，每位学生一个对象 [' : '') +
    '{"no":"学号","name":"姓名","items":[{"n":1,"ans":"学生答案","score":得分' +
    (p.items.some(qParts) ? '（分几问的题再加 "parts":[每问得分]）' : '') +
    '}],"comment":"一句话点评，指出主要问题"}' +
    (many ? ', ...]' : '') +
    '\n' +
    '6. items 要包含全部 ' +
    p.items.length +
    ' 道题，n 是题号（数字）。照片上没有的题（比如在另一张答卷上）ans 写 "-"、score 写 null，不要当成没作答。'
  );
}
UI.act['qm-prompt'] = function () {
  var p = paperById(QM.pid),
    t = qmPromptText(p, true);
  UI.modal({
    title: '复制提示词，在 AI 网页版里批改',
    wide: true,
    body:
      '<div class="qg-steps d-flex flex-column"><div><b>1</b>复制下面的提示词，打开豆包、通义、Kimi 等能看图的 AI（网页版或 App）</div><div><b>2</b>把答卷照片一起发过去（按学号顺序，每位同学 ' +
      QM.per +
      ' 张）</div><div><b>3</b>把 AI 回复的结果粘贴回来，点「填进表格」</div></div>' +
      '<div class="prompt-box" style="max-height:180px">' +
      esc(t) +
      '</div><textarea class="form-control" id="qmPaste" style="min-height:110px;margin-top:10px" placeholder="把 AI 回复的内容粘贴到这里（以 [ 开头的那一段）"></textarea>',
    foot:
      '<button class="btn btn-light" data-act="qm-prompt-copy">' +
      ICON.copy +
      '复制提示词</button><button class="btn btn-primary" data-act="qm-paste-go">填进表格</button>',
  });
  UI.modalCtx.text = t;
};
UI.act['qm-prompt-copy'] = function () {
  copyText(UI.modalCtx.text);
};
UI.act['qm-paste-go'] = function () {
  var t = $('#qmPaste').value,
    arr = qmRes(parseAIJSON(t));
  if (!arr.length) {
    UI.toast('没认出结果，请把 AI 回复的 JSON 整段粘贴进来');
    return;
  }
  var p = paperById(QM.pid),
    m = ensureMark(p.id, QM.cid),
    ok = 0;
  arr.forEach(function (res) {
    var s = qmApply(p, m, res);
    if (s) ok++;
    else QM.unk.push({ res: res, imgs: [] });
  });
  save();
  UI.closeModal();
  renderQmMain();
  qmRefreshList();
  UI.toast(
    '填进 ' +
      ok +
      ' 位同学' +
      (arr.length - ok ? '，' + (arr.length - ok) + ' 份没认出是谁，在上面手动对应一下' : ''),
    3200,
  );
};
QAI.cont.qm = function () {
  renderQmMain();
};
function qmRefreshList() {
  var l = $('.qm-list'),
    p = paperById(QM.pid);
  if (l && p) l.innerHTML = qmListHTML(p);
}
/* 按学号、姓名把 AI 认出来的答卷对应到学生 */
function qmMatch(c, no, name) {
  no = String(no || '').replace(/\s/g, '');
  name = String(name || '').replace(/[\s?？]/g, '');
  var st = c.students,
    hit;
  if (no && no !== '?') {
    hit = st.filter(function (s) {
      return String(s.no || '') === no;
    });
    if (hit.length === 1) return hit[0];
    if (no.length >= 2) {
      hit = st.filter(function (s) {
        return String(s.no || '').slice(-no.length) === no;
      });
      if (hit.length === 1) return hit[0];
    }
  }
  if (name) {
    hit = st.filter(function (s) {
      return s.name === name;
    });
    if (hit.length === 1) return hit[0];
    if (name.length >= 2 && !hit.length) {
      hit = st.filter(function (s) {
        return s.name.indexOf(name) >= 0 || name.indexOf(s.name) >= 0;
      });
      if (hit.length === 1) return hit[0];
    }
  }
  return null;
}
/* ---------- AI 回的批改结果统一成 { no, name, items: [{ n, ans, score }], comment } ----------
   各家模型写法五花八门：外面包一层 {"students": [...]}、{"result": {...}}；直接给题目数组；
   items 写成 {"1": "A", "2": "C"}；键名中英文混用（学号 / 姓名 / 题号 / 学生答案 / 得分） */
var QMK = {
  no: ['no', '学号', 'studentNo', 'student_no', 'stuNo', 'sno', '考号', 'number', 'id'],
  name: ['name', '姓名', 'studentName', 'student_name', '学生姓名', '学生', 'student'],
  items: [
    'items',
    'answers',
    '题目',
    '各题',
    '小题',
    '答题',
    '作答',
    'questions',
    'details',
    'detail',
    'results',
    'result',
    'list',
    'scores',
    '得分情况',
  ],
  n: ['n', '题号', 'no', 'num', 'number', 'q', 'qno', 'index', '序号', 'id', 'question'],
  ans: [
    'ans',
    'answer',
    '学生答案',
    '作答',
    '答案',
    'student_answer',
    'studentAnswer',
    'value',
    'a',
    'response',
  ],
  score: ['score', '得分', '分数', 'points', 'point', 'got', 'mark', 'marks', 's'],
  parts: ['parts', '小问', '各问', '分问', 'steps', 'sub', 'subs', 'part_scores', 'partScores'],
  note: ['comment', '点评', '评语', 'remark', 'summary', 'feedback'],
};
function qmPick(o, ks) {
  for (var i = 0; i < ks.length; i++) {
    var v = o[ks[i]];
    if (v !== undefined && v !== null && v !== '') return v;
  }
  return undefined;
}
function qmStr(v) {
  return v == null || typeof v === 'object' ? '' : String(v).trim();
}
function qmIsItem(x) {
  return (
    !!x &&
    typeof x === 'object' &&
    !Array.isArray(x) &&
    !qmItemsOf(x) &&
    (qmPick(x, QMK.ans) !== undefined || qmPick(x, QMK.score) !== undefined || x.score === null)
  );
}
function qmItemsOf(o) {
  for (var i = 0; i < QMK.items.length; i++) {
    var v = o[QMK.items[i]];
    if (
      Array.isArray(v) &&
      v.length &&
      v.every(function (x) {
        return (x && typeof x === 'object') || typeof x === 'string' || typeof x === 'number';
      }) &&
      !v.some(function (x) {
        return x && typeof x === 'object' && qmItemsOf(x);
      })
    )
      return v.map(function (x, k) {
        return x && typeof x === 'object' ? x : { n: k + 1, ans: x };
      });
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      var ks = Object.keys(v);
      if (
        !ks.length ||
        !ks.every(function (k) {
          return /\d/.test(k);
        })
      )
        continue;
      var sc = /score|得分/.test(QMK.items[i]);
      return ks.map(function (k) {
        var x = v[k];
        if (x && typeof x === 'object') {
          var y = {};
          Object.keys(x).forEach(function (kk) {
            y[kk] = x[kk];
          });
          if (y.n === undefined) y.n = k;
          return y;
        }
        return sc ? { n: k, score: x } : { n: k, ans: x };
      });
    }
  }
  return null;
}
function qmNum(v) {
  var m = String(v == null ? '' : v).match(/\d+/);
  return m ? +m[0] : NaN;
}
function qmRes(j) {
  if (!j || typeof j !== 'object') return [];
  if (Array.isArray(j)) {
    if (j.length && j.every(qmIsItem)) return [{ no: '', name: '', items: j, comment: '', _n: 1 }];
    return j.reduce(function (a, x) {
      return a.concat(qmRes(x));
    }, []);
  }
  if (j._n) return [j];
  var its = qmItemsOf(j);
  if (its) {
    var st =
      j.student && typeof j.student === 'object' && !Array.isArray(j.student)
        ? j.student
        : j.info && typeof j.info === 'object'
          ? j.info
          : j;
    return [
      {
        no: qmStr(qmPick(st, QMK.no)),
        name: qmStr(qmPick(st, QMK.name)),
        items: its.map(function (it, k) {
          var n = qmNum(qmPick(it, QMK.n)),
            pt = qmPick(it, QMK.parts);
          return {
            n: isNaN(n) ? k + 1 : n,
            ans: qmPick(it, QMK.ans),
            score: qmPick(it, QMK.score),
            parts: Array.isArray(pt)
              ? pt.map(function (x) {
                  var v = parseFloat(x && typeof x === 'object' ? qmPick(x, QMK.score) : x);
                  return isNaN(v) ? null : v;
                })
              : null,
          };
        }),
        comment: qmStr(qmPick(j, QMK.note)),
        _n: 1,
      },
    ];
  }
  var ks = Object.keys(j);
  for (var i = 0; i < ks.length; i++) {
    var v = j[ks[i]];
    if (v && typeof v === 'object') {
      var r = qmRes(v);
      if (r.length) return r;
    }
  }
  return [];
}
/* 一张一张批出来的几份结果合成一份：姓名学号取认出来的那张，每道题取有作答的那张 */
function qmMergeRes(list) {
  var r = { no: '', name: '', items: [], comment: '', _n: 1 },
    by = {},
    blank = function (it) {
      var a = qmStr(it && it.ans);
      return !it || (a === '' && !(parseFloat(it.score) > 0)) || /^[-—–－\/]$/.test(a);
    };
  list.forEach(function (x) {
    if (!x) return;
    if (!r.no && x.no) r.no = x.no;
    if (!r.name && x.name) r.name = x.name;
    if (x.comment) r.comment = r.comment ? r.comment + '；' + x.comment : x.comment;
    x.items.forEach(function (it) {
      if (!by[it.n] || (blank(by[it.n]) && !blank(it))) by[it.n] = it;
    });
  });
  r.items = Object.keys(by)
    .map(function (k) {
      return by[k];
    })
    .sort(function (a, b) {
      return a.n - b.n;
    });
  return r;
}
/* 写进表格。同一位同学分几张、几次批的（第 2 页单独拍的），只补上这次认出来的题，不会用空白盖掉上一张的结果 */
function qmApply(p, m, res, sid) {
  res = qmRes(res)[0];
  if (!res) return null;
  var c = clsById(m.cid),
    s = sid ? stuById(sid) : qmMatch(c, res.no, res.name);
  if (!s) return null;
  var r = { a: [], g: [], src: 'ai', at: Date.now() },
    old = m.rows[s.id],
    got = 0;
  if (old) {
    r.a = old.a.slice();
    r.g = old.g.slice();
    if (old.rv) r.rv = old.rv;
    if (old.p) r.p = deepClone(old.p);
  }
  res.items.forEach(function (it) {
    var i = it.n - 1,
      q = p.items[i];
    if (!q) return;
    var a = qmStr(it.ans),
      v = parseFloat(it.score),
      none =
        /^[-—–－\/]$|^(无此题|不在本页|本页没有|没有这题|不在这张)$/.test(a) ||
        (a === '' && it.score === null);
    if (a === '?' || a === '？') a = '';
    if (none) return; // 这张照片上没有这道题
    var had = old && (old.a[i] || (typeof old.g[i] === 'number' && old.g[i] > 0));
    if (had && a === '' && !(v > 0)) return;
    r.a[i] = a;
    got++;
    var ps = qParts(q);
    if (
      ps &&
      it.parts &&
      it.parts.length === ps.length &&
      it.parts.some(function (x) {
        return typeof x === 'number';
      })
    ) {
      clearParts(r, i);
      it.parts.forEach(function (x, k) {
        setPartScore(q, r, i, k, typeof x === 'number' ? x : 0);
      });
      return;
    }
    clearParts(r, i);
    var auto = isObj(q) && q.type !== 'blank' ? scoreA(p, q, a) : null;
    r.g[i] =
      auto !== null ? auto : !isNaN(v) ? clamp(round1(v), 0, q.score) : isObj(q) ? scoreA(p, q, a) : null;
    if (!isObj(q) && typeof r.g[i] === 'number' && normRules(p.rules).step === 1) r.g[i] = Math.round(r.g[i]);
  });
  if (!got && !old) return null;
  if (res.comment)
    r.note =
      (old && old.note && old.note !== res.comment && old.at > Date.now() - 600000 ? old.note + '；' : '') +
      res.comment.slice(0, 120);
  else if (old && old.note) r.note = old.note;
  m.rows[s.id] = r;
  m.ut = Date.now();
  return s;
}
/* 没认出是谁的答卷，猜一个：照片上没写名字的，多半是上一张那位同学的第 2 页；
   写了但对不上的，按学号顺序猜是上一位后面还没批的同学 */
function qmGuess(c, u) {
  var k = u.imgs && u.imgs.length ? QM.imgs.indexOf(u.imgs[0]) : -1,
    stu = studentsOf(c.id),
    m = markOf(QM.pid, c.id),
    prev = null;
  for (var i = k - 1; i >= 0; i--) {
    var x = QM.imgs[i];
    if (x.st === 'ok' && x.sid) {
      prev = stuById(x.sid);
      break;
    }
    if (x.st === 'unk' && x.guess) {
      prev = stuById(x.guess);
      break;
    }
  }
  var r = u.res || {};
  if (prev && !r.no && !r.name)
    return { s: prev, why: '照片上没写姓名，可能是上一张（' + prev.name + '）的后一页' };
  var start = prev
    ? stu.indexOf(
        stu.filter(function (s) {
          return s.id === prev.id;
        })[0],
      ) + 1
    : 0;
  for (var j = Math.max(0, start); j < stu.length; j++)
    if (
      !(m && m.rows[stu[j].id]) &&
      !QM.unk.some(function (v) {
        return v !== u && v.pick === stu[j].id;
      })
    )
      return { s: stu[j], why: prev ? '按顺序排在 ' + prev.name + ' 后面' : '按学号顺序' };
  return null;
}
function qmUnkHTML(c) {
  QM.unk.forEach(function (u) {
    u.pick = '';
  });
  var gs = QM.unk.map(function (u) {
    var g = qmGuess(c, u);
    u.pick = g ? g.s.id : '';
    if (u.imgs && u.imgs[0]) u.imgs[0].guess = u.pick;
    return g;
  });
  return (
    '<div class="card qm-unk"><div class="d-flex align-items-center mb-2" style="gap:10px"><div class="card-title">' +
    QM.unk.length +
    ' 份没认出是谁 <span class="muted fw-normal" style="font-size:12.5px">看一下照片，选上是哪位同学</span></div><span class="grow"></span>' +
    (gs.some(Boolean)
      ? '<button class="btn btn-sm btn-light" data-act="qm-unk-all">' + ICON.check + '都按建议对应</button>'
      : '') +
    '</div>' +
    QM.unk
      .map(function (u, k) {
        var r = u.res || {},
          sc = (r.items || []).reduce(function (a, it) {
            var v = parseFloat(it && it.score);
            return a + (isNaN(v) ? 0 : v);
          }, 0),
          g = gs[k];
        return (
          '<div class="qm-unk-it d-flex align-items-center flex-wrap">' +
          (u.imgs || [])
            .map(function (im) {
              return '<img src="' + im.url + '" data-act="qm-unk-view" data-k="' + k + '">';
            })
            .join('') +
          '<span>AI 认到：' +
          (r.no || r.name
            ? '学号「' + esc(r.no || '') + '」姓名「' + esc(r.name || '') + '」'
            : '没写学号和姓名') +
          '，约 ' +
          fmtNum(sc) +
          ' 分' +
          (g ? '<br><small class="muted">' + esc(g.why) + '</small>' : '') +
          '</span><span class="grow"></span><select class="form-select" style="height:32px;max-width:200px" id="qmUnk' +
          k +
          '"><option value="">选择学生</option>' +
          studentsOf(c.id)
            .map(function (s) {
              return (
                '<option value="' +
                s.id +
                '"' +
                (g && g.s.id === s.id ? ' selected' : '') +
                '>' +
                esc((s.no ? s.no + ' ' : '') + s.name) +
                '</option>'
              );
            })
            .join('') +
          '</select><button class="btn btn-sm btn-primary" data-act="qm-unk-ok" data-k="' +
          k +
          '">确定</button><button class="btn btn-sm btn-ghost" data-act="qm-unk-skip" data-k="' +
          k +
          '">不要了</button></div>'
        );
      })
      .join('') +
    '</div>'
  );
}
UI.act['qm-unk-view'] = function (el) {
  var u = QM.unk[+el.getAttribute('data-k')];
  UI.modal({
    title: '这份答卷',
    wide: true,
    body: (u.imgs || [])
      .map(function (im) {
        return '<img src="' + im.url + '" style="width:100%;border-radius:10px;margin-bottom:8px">';
      })
      .join(''),
    foot: false,
  });
};
UI.act['qm-unk-ok'] = function (el) {
  var k = +el.getAttribute('data-k'),
    sid = $('#qmUnk' + k).value;
  if (!sid) {
    UI.toast('先选是哪位同学');
    return;
  }
  var p = paperById(QM.pid),
    m = ensureMark(p.id, QM.cid),
    u = QM.unk[k];
  qmApply(p, m, u.res, sid);
  (u.imgs || []).forEach(function (im) {
    im.st = 'ok';
    im.sid = sid;
    im.msg = stuById(sid).name;
  });
  QM.unk.splice(k, 1);
  save();
  renderQmMain();
  qmRefreshList();
};
UI.act['qm-unk-all'] = function () {
  var p = paperById(QM.pid),
    m = ensureMark(p.id, QM.cid),
    n = 0;
  QM.unk.forEach(function (u, k) {
    var sel = $('#qmUnk' + k),
      sid = sel ? sel.value : u.pick;
    if (!sid) return;
    qmApply(p, m, u.res, sid);
    (u.imgs || []).forEach(function (im) {
      im.st = 'ok';
      im.sid = sid;
      im.msg = stuById(sid).name;
    });
    u.done = 1;
    n++;
  });
  QM.unk = QM.unk.filter(function (u) {
    return !u.done;
  });
  save();
  renderQmMain();
  qmRefreshList();
  UI.toast('对应好 ' + n + ' 份' + (QM.unk.length ? '，还有 ' + QM.unk.length + ' 份要手动选' : ''));
};
UI.act['qm-unk-skip'] = function (el) {
  QM.unk.splice(+el.getAttribute('data-k'), 1);
  renderQmMain();
};

/* ---------- AI 批改：一次批一位同学（他的几张照片一起发）----------
   出错自动重试（限流、网络抖动、回复格式不对、被截断）；免费额度、本地模型一次只批一份，其他两份同时批 */
function qmConc() {
  var a = S.settings.ai,
    b = String(a.base || '');
  return a.provider === 'glm' ||
    a.provider === 'ollama' ||
    a.provider === 'custom' ||
    /bigmodel|localhost|127\.0\.0\.1/.test(b)
    ? 1
    : 2;
}
UI.act['qm-go'] = function () {
  if (
    !needAI('拍照 / 扫描批改', true, function () {
      renderQmMain();
    })
  )
    return;
  if (!AIC.ready()) return;
  if (QM.reading) {
    UI.toast('照片还在读取，稍等一下');
    return;
  }
  var p = paperById(QM.pid),
    c = clsById(QM.cid);
  if (!p || !c) return;
  var groups = [];
  for (var k = 0; k < QM.imgs.length; k += QM.per) groups.push(QM.imgs.slice(k, k + QM.per));
  groups = groups.filter(function (g) {
    return g.some(function (x) {
      return x.st !== 'ok';
    });
  });
  if (!groups.length) return;
  var run = (QM.run = { stop: false, ctrls: [], msg: '', done: 0, total: groups.length, ok: 0, bad: 0 }),
    m = ensureMark(p.id, c.id),
    text = qmPromptText(p, false),
    qi = 0;
  QM.unk = QM.unk.filter(function (u) {
    return !u.imgs || !u.imgs.length;
  });
  groups.forEach(function (g) {
    g.forEach(function (x) {
      x.st = 'wait';
      x.msg = '';
      x.guess = '';
    });
  });
  function check(txt) {
    var r = qmRes(parseAIJSON(txt));
    return r.length && r[0].items.length ? r : null;
  }
  /* 一位同学几张答卷：先一起发；模型一次只收一张图的（返回 400），改成一张一张批，再合成一份 */
  function ask1(urls, no, sig) {
    return AIC.ask({
      messages: AIC.visionMsgs(text, urls),
      signal: sig,
      max: 8000,
      model: AIC.vmodel(),
      temp: 0.1,
      think: false,
      tries: 3,
      check: check,
      onRetry: function (n, e) {
        if (run.stop) return;
        run.msg =
          '第 ' + no + ' 份' + (e && e.status === 429 ? '被限流了' : '没批好') + '，自动重试（' + n + '）…';
        qmRefreshPhoto();
      },
    }).then(function (o) {
      return o.val[0];
    });
  }
  function byPage(g, no, sig) {
    var out = [];
    return g
      .reduce(function (pr, x) {
        return pr.then(function () {
          return ask1([x.url], no, sig).then(function (r) {
            out.push(r);
          });
        });
      }, Promise.resolve())
      .then(function () {
        return qmMergeRes(out);
      });
  }
  function grade(g, no, sig) {
    if (g.length > 1 && run.single) return byPage(g, no, sig);
    return ask1(
      g.map(function (x) {
        return x.url;
      }),
      no,
      sig,
    ).catch(function (e) {
      if (g.length > 1 && e && e.status === 400 && !run.stop) {
        run.single = true;
        return byPage(g, no, sig);
      }
      throw e;
    });
  }
  function next() {
    if (run.stop) return Promise.resolve();
    var g = groups[qi++];
    if (!g) return Promise.resolve();
    var no = qi;
    g.forEach(function (x) {
      x.st = 'run';
      x.msg = '';
    });
    run.msg = '正在批第 ' + Math.min(no, run.total) + ' / ' + run.total + ' 份';
    qmRefreshPhoto();
    var ctrl = window.AbortController ? new AbortController() : null;
    if (ctrl) run.ctrls.push(ctrl);
    return grade(g, no, ctrl ? ctrl.signal : null)
      .then(
        function (j) {
          if (run.stop) return;
          var s = qmApply(p, m, j);
          if (s) {
            g.forEach(function (x) {
              x.st = 'ok';
              x.sid = s.id;
              x.msg = s.name + ' · ' + fmtNum(rowTotal(p, m.rows[s.id])) + ' 分';
            });
            run.ok++;
          } else {
            g.forEach(function (x) {
              x.st = 'unk';
              x.msg = '没认出是谁';
            });
            QM.unk.push({ res: j, imgs: g });
          }
          save();
        },
        function (e) {
          if (run.stop) return;
          g.forEach(function (x) {
            x.st = 'err';
            x.msg = (e && e.message) || '出错了';
          });
          run.bad++;
          run.lastErr = e && e.message;
          if (
            e &&
            (e.status === 401 ||
              e.status === 403 ||
              e.status === 404 ||
              e.status === 402 ||
              (e.status === 400 &&
                /image|图片|图像|vision|视觉|multimodal|多模态|content type|image_url/i.test(
                  e.message || '',
                )))
          ) {
            run.stop = true;
            run.fatal = e.message;
            (run.ctrls || []).forEach(function (cc) {
              try {
                cc.abort();
              } catch (x) {}
            });
          }
        },
      )
      .then(function () {
        run.done++;
        if (!run.stop) qmRefreshPhoto();
        return next();
      });
  }
  var ws = [];
  for (var w = 0; w < Math.min(qmConc(), groups.length); w++) ws.push(next());
  Promise.all(ws).then(function () {
    if (QM.run !== run) return;
    QM.run = null;
    QM.imgs.forEach(function (x) {
      if (x.st === 'run') x.st = 'wait';
    });
    var sc = $('.page') ? $('.page').scrollTop : 0;
    renderQmMain();
    qmRefreshList();
    if ($('.page')) $('.page').scrollTop = sc;
    if (run.fatal)
      UI.modal({
        title: 'AI 批改没法继续',
        body:
          '<p style="white-space:pre-line;line-height:1.7;color:var(--ink2)">' +
          esc(run.fatal) +
          '</p><p class="muted wb-note">批改要用能看图的模型。到「设置 → AI 设置」检查「识图模型」，点「测试识图」看看能不能用。</p>',
        foot: '<button class="btn btn-light" data-act="modal-close">知道了</button><button class="btn btn-primary" data-act="go" data-page="settings" data-sec="ai">去设置</button>',
      });
    else if (run.bad && !run.ok && !QM.unk.length)
      UI.modal({
        title: '这几份没批成',
        body:
          '<p style="white-space:pre-line;line-height:1.7;color:var(--ink2)">已经自动重试过了，还是不行：<br>' +
          esc(run.lastErr || '') +
          '</p><p class="muted wb-note">照片太糊、反光或者拍歪了，AI 会认不出；重新拍清楚一点再试。连续出错的话，到「设置 → AI 设置」点「测试识图」检查一下。</p>',
        foot: '<button class="btn btn-light" data-act="modal-close">知道了</button>',
      });
    else
      UI.toast(
        '批完 ' +
          run.ok +
          ' 份' +
          (QM.unk.length ? '，' + QM.unk.length + ' 份没认出是谁（下面可以一键对应）' : '') +
          (run.bad ? '，' + run.bad + ' 份没批成（点照片看原因，再点一次「开始 AI 批改」只批这几份）' : '') +
          '。主观题的分数请过目一下',
        5200,
      );
  });
  qmRefreshPhoto();
};

/* ---------- 导入成绩 ---------- */
UI.act['qm-import'] = function () {
  var p = paperById(QM.pid),
    c = clsById(QM.cid),
    m = markOf(p.id, c.id),
    st = markStat(p, m, c.id),
    ex = examById(p.pub.exam),
    hw = hwById(p.pub.hw[c.id]);
  var toEx = p.kind !== 'hw',
    toHw = p.kind === 'hw';
  QM.imp = { ex: toEx, hw: toHw, miss: true };
  var body =
    '<div style="font-size:13.5px;line-height:1.8;margin-bottom:12px">' +
    esc(c.name) +
    '有 <b>' +
    st.done +
    '</b> 位同学批完了' +
    (st.n - st.done ? '，另外 ' + (st.n - st.done) + ' 位没批完或没有答卷，不导入' : '') +
    '。</div>' +
    '<label class="qm-opt d-flex align-items-start mb-2"><input type="checkbox" data-chg="qm-imp" data-k="ex"' +
    (toEx ? ' checked' : '') +
    '><div><b>写进「成绩录入」</b><small>' +
    (ex ? '写进已有的考试「' + esc(ex.name) + '」' : '新建一场考试「' + esc(p.title) + '」') +
    '，按题型分项：' +
    paperSecs(p)
      .map(function (s) {
        return s.t + ' ' + fmtNum(s.score);
      })
      .join('、') +
    '。成绩分析、学生档案里都能看到</small></div></label>' +
    '<label class="qm-opt d-flex align-items-start mb-2"><input type="checkbox" data-chg="qm-imp" data-k="hw"' +
    (toHw ? ' checked' : '') +
    '><div><b>登记到「作业」</b><small>' +
    (hw ? '登记到「' + esc(hw.title) + '」' : '新建一次作业「' + esc(p.title) + '」') +
    '：得分率 85% 以上记「优秀」，60% 以上记「已交」，低于 60% 记「需订正」</small><label class="chk" style="margin-top:6px;font-size:12.5px"><input type="checkbox" data-chg="qm-imp" data-k="miss" checked> 没有答卷的同学记为「未交」</label></div></label>';
  UI.modal({
    title: '导入成绩',
    body: body,
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qm-import-ok">导入</button>',
  });
};
UI.chg['qm-imp'] = function (el) {
  QM.imp[el.getAttribute('data-k')] = el.checked;
};
UI.act['qm-import-ok'] = function () {
  var o = QM.imp;
  if (!o.ex && !o.hw) {
    UI.toast('至少选一个');
    return;
  }
  var p = paperById(QM.pid),
    c = clsById(QM.cid),
    m = markOf(p.id, c.id),
    secs = paperSecs(p),
    n = 0,
    msg = [];
  if (o.ex) {
    var ex = paperToExam(
      p,
      p.cids.indexOf(c.id) >= 0 ? [c.id] : [c.id],
      p.kind === 'exam' ? '月考' : p.kind === 'quiz' ? '单元测' : '其他',
    );
    c.students.forEach(function (s) {
      var r = m.rows[s.id];
      if (!rowDone(p, r)) return;
      var row = (ex.scores[s.id] = ex.scores[s.id] || {});
      secs.forEach(function (sc) {
        if (
          ex.parts.some(function (x) {
            return x.name === sc.t;
          })
        )
          row[sc.t] = round1(
            sum(
              sc.items.map(function (x) {
                return r.g[x.i];
              }),
            ),
          );
      });
      n++;
    });
    m.imp.exam = ex.id;
    msg.push('「成绩录入 · ' + ex.name + '」');
  }
  if (o.hw) {
    var h = paperToHw(p, c.id, p.date, ''),
      full = paperTotal(p);
    c.students.forEach(function (s) {
      var r = m.rows[s.id];
      if (rowDone(p, r)) {
        var rt = full ? rowTotal(p, r) / full : 0;
        h.st[s.id] = rt >= 0.85 ? 'good' : rt >= 0.6 ? 'ok' : 'redo';
      } else if (o.miss && !r) h.st[s.id] = 'miss';
    });
    m.imp.hw = h.id;
    msg.push('「作业 · ' + h.title + '」');
  }
  m.imp.at = Date.now();
  p.ut = Date.now();
  save();
  UI.closeModal();
  UI.go('qmark');
  UI.toast('已导入' + msg.join('和') + (o.ex ? '，' + n + ' 位同学' : ''), 3000);
};

export { QM, qmConc, qmNum, renderQmMain, qmRefreshList, qmCellCls };
