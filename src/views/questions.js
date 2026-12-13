import { records as collections } from '../stores/collections.js';
import { mathHTML, mathPlain, MX } from '../utils/math.js';
import {
  OPT_L,
  QDIFF,
  qtName,
  paperById,
  papersSorted,
  normPaper,
  qById,
  normQ,
  sortItems,
  QT,
  allKps,
  scoreText,
  isObj,
  qtOf,
  normLetters,
  applyScore,
  splitKp,
  qUsage,
  qErrRate,
  normJudge,
  diffOf,
  qtByName,
} from '../stores/questions.js';
import { IMG, shrinkImage } from '../services/images.js';
import { esc, fmtMD, todayStr, deepClone, uid, $, fmtNum, pct, $$ } from '../utils/common.js';
import { curCls } from '../stores/classes.js';
import { ownName } from '../stores/homeroom.js';
import { S, save } from '../stores/session.js';
import { UI, ICON, copyText, parseTable } from '../components/shell.js';
import { mxBtn, mxPrevAll } from '../components/formula.js';
import { kbPickNames } from './knowledge-tools.js';
import { AIC } from '../services/assistant.js';
import { QAI } from './questions-state.js';
import {
  Q_JSON_SPEC,
  aiList,
  parseAIJSON,
  aiToQ,
  qToBlank,
  qToJudges,
  splitOpts,
  guessType,
  parseQText,
} from '../services/question-parser.js';
import { kbNode, kbSubSet, kbIdx, kbNorm } from '../stores/knowledge.js';
import { ART } from '../components/art.js';
import { progOf } from '../stores/teaching.js';
import {
  fileKind,
  FILE_MSG,
  readU8,
  decodeText,
  xlsxRows,
  docxExtract,
  docxImgData,
} from '../services/office.js';
import { PDF } from '../services/pdf.js';
import { qmConc } from './grading.js';
/* =========================================================
   题目管理 · 题库页，以及几个页面共用的部件：题目卡片、题目编辑、AI 出题 / 变式、打印
   ========================================================= */
var QB = { f: { type: '', kp: '', diff: 0, q: '', sort: 'new' }, n: 30, sel: {} };

/* ---------- 题目的显示 ---------- */
function qStemHTML(q) {
  return mathHTML(q.stem, { blank: 'q-blank' });
}
function optCols(q) {
  var mx = Math.max.apply(
    null,
    q.opts.map(function (o) {
      return mathPlain(o).length + (MX.has(o) ? 2 : 0);
    }),
  );
  return mx <= 9 ? 4 : mx <= 20 ? 2 : 1;
}
function qOptsHTML(q) {
  if (!q.opts.length) return '';
  return (
    '<div class="q-opts d-grid c' +
    optCols(q) +
    '">' +
    q.opts
      .map(function (o, i) {
        return '<div><b>' + OPT_L[i] + '.</b> ' + mathHTML(o) + '</div>';
      })
      .join('') +
    '</div>'
  );
}
function qImgHTML(q) {
  if (!q.img) return '';
  var u = IMG.url(q.img);
  return u
    ? '<img class="q-img" src="' + u + '" alt="题图">'
    : '<div class="q-img miss">' +
        (IMG.loaded ? '图片丢失了，可以在编辑里重新上传' : '图片加载中…') +
        '</div>';
}
function qDiffHTML(d) {
  return '<span class="q-diff d-inline-flex align-items-center d' + d + '" title="难度：' + QDIFF[d] + '"><i></i><i></i><i></i></span>';
}
function qTagsHTML(q, extra) {
  return (
    '<span class="badge gray">' +
    qtName(q.type) +
    '</span>' +
    qDiffHTML(q.diff) +
    q.kp
      .map(function (k) {
        return '<span class="badge kp">' + esc(k) + '</span>';
      })
      .join('') +
    (extra || '')
  );
}
function qAnsHTML(q) {
  return (
    '<div class="q-ans d-flex gap-2 mt-2"><b>答案</b><span>' +
    (q.ans ? mathHTML(q.ans) : '<span class="muted">（还没填答案）</span>') +
    '</span>' +
    (q.ana ? '</div><div class="q-ans d-flex gap-2 mt-2 ana"><b>解析</b><span>' + mathHTML(q.ana) + '</span>' : '') +
    '</div>'
  );
}
function qBodyHTML(q, showAns) {
  return (
    '<div class="q-stem">' +
    qStemHTML(q) +
    '</div>' +
    qImgHTML(q) +
    qOptsHTML(q) +
    (showAns ? qAnsHTML(q) : '')
  );
}
function qShort(q, n) {
  var t = mathPlain(q.stem || '').replace(/\s+/g, ' ');
  n = n || 40;
  return t.length > n ? t.slice(0, n) + '…' : t;
}

/* ---------- 当前在组的试卷：题库、错题集里「加入试卷」都加到这份 ---------- */
var QP = { pid: '', f: { type: '', kp: '', diff: 0, q: '', fresh: false }, show: false };
function curPaper(create) {
  var p = paperById(QP.pid);
  if (!p) {
    var list = papersSorted().filter(function (x) {
      return !x.key;
    });
    p = list[0] || null;
    if (p) QP.pid = p.id;
  }
  if (!p && create) p = newPaper('hw');
  return p;
}
function newPaper(kind, title) {
  var c = curCls(),
    p = normPaper({
      title:
        title || (kind === 'hw' ? '课后练习' : kind === 'quiz' ? '小测' : '测试卷') + ' ' + fmtMD(todayStr()),
      kind: kind || 'hw',
      sub: ownName(),
      cids: c ? [c.id] : [],
      date: todayStr(),
    });
  collections.papers.add(p);
  QP.pid = p.id;
  save();
  return p;
}
function addToPaper(p, qs) {
  var have = {};
  p.items.forEach(function (x) {
    if (x.qid) have[x.qid] = 1;
  });
  var n = 0;
  qs.forEach(function (q) {
    if (q.id && qById(q.id) && have[q.id]) return;
    var it = deepClone(q);
    it.qid = qById(q.id) ? q.id : q.qid || '';
    it.id = uid('pi');
    p.items.push(normQ(it));
    n++;
  });
  sortItems(p);
  p.ut = Date.now();
  save();
  return n;
}

/* ---------- 题目编辑 ---------- */
var QE = null;
function qEdit(q, onSave, title) {
  QE = { q: normQ(q ? deepClone(q) : { type: 'choice', sub: ownName() }), onSave: onSave };
  if (q && q.qid !== undefined) QE.q.qid = q.qid;
  if (!q) QE.q.opts = ['', '', '', ''];
  UI.modal({
    title: title || (q ? '编辑题目' : '新建题目'),
    wide: true,
    body: '<div id="qeBody" class="qe"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qe-save">保存</button>',
    mount: function (host) {
      host.querySelector('#qeBody').addEventListener('paste', function (e) {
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
        qeSetImg(it.getAsFile());
      });
    },
  });
  renderQE();
}
function renderQE() {
  var el = $('#qeBody');
  if (!el) return;
  var q = QE.q,
    choice = q.type === 'choice' || q.type === 'multi',
    h = '';
  h +=
    '<div class="field"><label>题型</label><div class="chips">' +
    QT.map(function (t) {
      return (
        '<button type="button" class="' +
        (q.type === t.id ? 'on' : '') +
        '" data-act="qe-type" data-v="' +
        t.id +
        '">' +
        t.t +
        '</button>'
      );
    }).join('') +
    '</div></div>';
  h +=
    '<div class="field"><label class="mx-lab d-flex align-items-center gap-1">题干<span class="req">*</span>' +
    mxBtn('#qeStem') +
    '</label><textarea class="form-control" id="qeStem" data-inp="qe-f" data-k="stem" data-mx style="min-height:96px" placeholder="' +
    (q.type === 'blank'
      ? '如：分解因式：x² − 5x + 6 = ____。（空用 ____ 表示）'
      : q.type === 'judge'
        ? '如：(a + b)² = a² + b²。（  ）'
        : '如：下列计算正确的是（  ）') +
    '">' +
    esc(q.stem) +
    '</textarea>' +
    '<div class="hint">分数、根号、上下标、方程组等点右上角「公式」插入；从 Word 复制带公式的题直接粘贴，公式会自动转好。有图的题：截图后直接在这里 Ctrl+V 粘贴，或者<label class="lnk">上传图片<input type="file" accept="image/*" hidden data-chg="qe-img"></label>。</div>' +
    (q.img
      ? '<div class="qe-img d-flex align-items-end mt-2">' +
        qImgHTML(q) +
        '<button class="btn btn-xs btn-light" data-act="qe-img-del">' +
        ICON.trash +
        '去掉图片</button></div>'
      : '') +
    '</div>';
  if (choice) {
    h +=
      '<div class="field"><label class="mx-lab d-flex align-items-center gap-1">选项和答案<span class="muted fw-normal">（点字母设为正确答案' +
      (q.type === 'multi' ? '，可以选几个' : '') +
      '）</span>' +
      mxBtn('.qe-opt .form-control', '插到光标所在的选项') +
      '</label><div class="qe-opts d-flex flex-column align-items-start">' +
      q.opts
        .map(function (o, i) {
          var on = q.ans.indexOf(OPT_L[i]) >= 0;
          return (
            '<div class="qe-opt"><button type="button" class="qe-l fw-bold' +
            (on ? ' on' : '') +
            '" data-act="qe-ans-l" data-l="' +
            OPT_L[i] +
            '" title="设为正确答案">' +
            OPT_L[i] +
            '</button><div class="grow qe-opt-in"><input class="form-control" value="' +
            esc(o) +
            '" data-inp="qe-opt" data-i="' +
            i +
            '" data-mx placeholder="选项 ' +
            OPT_L[i] +
            '"></div>' +
            (q.opts.length > 2
              ? '<button type="button" class="btn btn-xs btn-ghost" data-act="qe-opt-del" data-i="' +
                i +
                '" aria-label="删除这个选项">' +
                ICON.x +
                '</button>'
              : '') +
            '</div>'
          );
        })
        .join('') +
      (q.opts.length < 8
        ? '<button type="button" class="btn btn-xs btn-light" data-act="qe-opt-add">' +
          ICON.plus +
          '加一个选项</button>'
        : '') +
      '</div></div>';
  } else if (q.type === 'judge') {
    h +=
      '<div class="field"><label>答案</label><div class="seg light">' +
      ['对', '错']
        .map(function (v) {
          return (
            '<button type="button" class="' +
            (q.ans === v ? 'on' : '') +
            '" data-act="qe-judge" data-v="' +
            v +
            '">' +
            v +
            '</button>'
          );
        })
        .join('') +
      '</div></div>';
  } else {
    h +=
      '<div class="field"><label class="mx-lab d-flex align-items-center gap-1">答案' +
      (q.type === 'blank'
        ? '<span class="muted fw-normal">（几个空用 ； 隔开；有几种写法都算对用「或」连接）</span>'
        : '') +
      mxBtn('#qeAns') +
      '</label><textarea class="form-control" id="qeAns" data-inp="qe-f" data-k="ans" data-mx style="min-height:' +
      (q.type === 'blank' ? 44 : 70) +
      'px" placeholder="' +
      (q.type === 'blank' ? '如：(x − 2)(x − 3)' : '完整答案或答题要点，AI 批改时会照着给分') +
      '">' +
      esc(q.ans) +
      '</textarea></div>';
  }
  h +=
    '<div class="field"><label class="mx-lab d-flex align-items-center gap-1">解析 / 评分要点<span class="muted fw-normal">（选填，打印答案和 AI 批改主观题时会用到）</span>' +
    mxBtn('#qeAna') +
    '</label><textarea class="form-control" id="qeAna" data-inp="qe-f" data-k="ana" data-mx style="min-height:56px">' +
    esc(q.ana) +
    '</textarea></div>';
  var kps = allKps(q.sub)
    .filter(function (k) {
      return q.kp.indexOf(k) < 0;
    })
    .slice(0, 6);
  h +=
    '<div class="row3"><div class="field"><label class="mx-lab d-flex align-items-center gap-1">知识点' +
    (S.kb.nodes.length
      ? '<button type="button" class="lnk kb-pick-btn ms-auto fw-normal" data-act="qe-kp-kb">从知识库选</button>'
      : '') +
    '</label><input class="form-control" id="qeKp" value="' +
    esc(q.kp.join('，')) +
    '" data-inp="qe-kp" placeholder="如：完全平方公式">' +
    (kps.length
      ? '<div class="chips sm mt-2">' +
        kps
          .map(function (k) {
            return (
              '<button type="button" data-act="qe-kp-add" data-v="' + esc(k) + '">+ ' + esc(k) + '</button>'
            );
          })
          .join('') +
        '</div>'
      : '') +
    '</div>' +
    '<div class="field"><label>难度</label><div class="seg light">' +
    [1, 2, 3]
      .map(function (d) {
        return (
          '<button type="button" class="' +
          (q.diff === d ? 'on' : '') +
          '" data-act="qe-diff" data-v="' +
          d +
          '">' +
          QDIFF[d] +
          '</button>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="row2" style="gap:10px"><div class="field"><label>分值</label><input class="form-control num" value="' +
    scoreText(q) +
    '" data-inp="qe-f" data-k="score" title="一题几问、每问分值不同的，写成 3+3+4"' +
    (isObj(q) && q.type !== 'blank' ? '' : ' placeholder="如 10 或 3+3+4"') +
    '></div><div class="field"><label>学科</label><input class="form-control" value="' +
    esc(q.sub) +
    '" data-inp="qe-f" data-k="sub"></div></div></div>';
  el.innerHTML = h;
  mxPrevAll(el);
}
UI.act['qe-type'] = function (el) {
  var q = QE.q,
    t = el.getAttribute('data-v'),
    was = q.type;
  q.type = t;
  if (q.score === qtOf(was).def && !q.parts) q.score = qtOf(t).def;
  if (q.parts && (t === 'choice' || t === 'multi' || t === 'judge')) {
    delete q.parts;
  }
  if ((t === 'choice' || t === 'multi') && q.opts.length < 2) q.opts = ['', '', '', ''];
  if (t === 'choice') q.ans = normLetters(q.ans).slice(0, 1);
  else if (t === 'multi') q.ans = normLetters(q.ans);
  else if (was === 'choice' || was === 'multi' || (t === 'judge' && ['对', '错'].indexOf(q.ans) < 0))
    q.ans = '';
  renderQE();
};
UI.inp['qe-f'] = function (el) {
  var k = el.getAttribute('data-k');
  if (k === 'score') {
    var ok = applyScore(QE.q, el.value);
    el.classList.toggle('bad', !ok && el.value.trim() !== '');
    return;
  }
  QE.q[k] = el.value;
};
UI.inp['qe-kp'] = function (el) {
  QE.q.kp = splitKp(el.value);
};
UI.inp['qe-opt'] = function (el) {
  QE.q.opts[+el.getAttribute('data-i')] = el.value;
};
UI.act['qe-opt-add'] = function () {
  QE.q.opts.push('');
  renderQE();
};
UI.act['qe-opt-del'] = function (el) {
  var i = +el.getAttribute('data-i'),
    q = QE.q;
  q.opts.splice(i, 1);
  q.ans = q.ans
    .split('')
    .filter(function (L) {
      return OPT_L.indexOf(L) !== i;
    })
    .map(function (L) {
      var k = OPT_L.indexOf(L);
      return k > i ? OPT_L[k - 1] : L;
    })
    .join('');
  renderQE();
};
UI.act['qe-ans-l'] = function (el) {
  var q = QE.q,
    L = el.getAttribute('data-l');
  if (q.type === 'multi') q.ans = q.ans.indexOf(L) >= 0 ? q.ans.replace(L, '') : normLetters(q.ans + L);
  else q.ans = L;
  renderQE();
};
UI.act['qe-judge'] = function (el) {
  QE.q.ans = el.getAttribute('data-v');
  renderQE();
};
UI.act['qe-diff'] = function (el) {
  QE.q.diff = +el.getAttribute('data-v');
  renderQE();
};
UI.act['qe-kp-add'] = function (el) {
  var k = el.getAttribute('data-v');
  if (QE.q.kp.indexOf(k) < 0) QE.q.kp.push(k);
  renderQE();
};
UI.act['qe-kp-kb'] = function (el) {
  kbPickNames(el, function (names) {
    names.forEach(function (k) {
      if (QE.q.kp.indexOf(k) < 0) QE.q.kp.push(k);
    });
    QE.q.kp = QE.q.kp.slice(0, 6);
    renderQE();
  });
};
UI.chg['qe-img'] = function (el) {
  var f = el.files[0];
  if (f) qeSetImg(f);
  el.value = '';
};
UI.act['qe-img-del'] = function () {
  QE.q.img = '';
  renderQE();
};
function qeSetImg(f) {
  shrinkImage(f, 900, 0.85).then(
    function (d) {
      var id = uid('qi');
      IMG.put(id, d);
      QE.q.img = id;
      renderQE();
      UI.toast('已加上题图');
    },
    function (e) {
      UI.toast(e.message, 3500);
    },
  );
}
UI.act['qe-save'] = function () {
  var q = QE.q;
  q.stem = String(q.stem || '').trim();
  q.opts = q.opts.map(function (o) {
    return String(o).trim();
  });
  if (!q.stem && !q.img) {
    UI.toast('请填写题干');
    var t = $('#qeStem');
    if (t) t.focus();
    return;
  }
  if (q.type === 'choice' || q.type === 'multi') {
    if (q.opts.filter(Boolean).length < 2) {
      UI.toast('选择题至少要两个选项');
      return;
    }
    if (
      q.opts.some(function (o) {
        return !o;
      })
    ) {
      UI.toast('有空着的选项，填上或者点 × 删掉');
      return;
    }
    if (!q.ans) {
      UI.toast('点选项前面的字母，设好正确答案');
      return;
    }
  }
  var cb = QE.onSave,
    out = normQ(q);
  out.qid = q.qid;
  UI.closeModal();
  if (cb) cb(out);
};

/* ---------- 题目管理里的 AI 功能（出题、整理、识图、换数据、批改、讲评）：默认要先配置 API；
   实在没条件配置的，在提示条的「其他方式」菜单里改用复制提示词（这次打开工作台期间有效） ---------- */

function aiOK() {
  return AIC.ready() || QAI.prompt;
}
function aiGateHTML(what, vision, key) {
  return (
    '<div class="ai-gate d-flex align-items-center">' +
    ICON.spark +
    '<div class="grow"><b>' +
    esc(what) +
    '要先配置 AI 接口</b><span>到「设置 → AI 设置」填好服务地址、模型和 API Key' +
    (vision ? '，识别图片还要一个能看图的「识图模型」' : '') +
    '，配好就能直接用。</span></div>' +
    (key
      ? '<button class="btn btn-sm btn-ghost ai-more" data-act="ai-more" data-k="' +
        key +
        '">其他方式' +
        ICON.chevron +
        '</button>'
      : '') +
    '<button class="btn btn-sm btn-primary" data-act="go" data-page="settings" data-sec="ai">去配置</button></div>'
  );
}
UI.act['ai-more'] = function (el) {
  var r = el.getBoundingClientRect();
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">没条件配置 API？</div><div class="menu"><button data-act="ai-prompt" data-k="' +
      el.getAttribute('data-k') +
      '">' +
      ICON.copy +
      '改用复制提示词</button></div><div class="muted" style="font-size:12px;line-height:1.65;padding:6px 8px 2px">工作台给你写好提示词，复制给豆包、Kimi 等 AI 的网页版或 App，再把回复粘贴回来。这次打开工作台期间，题目管理里的 AI 功能都按这个方式用。</div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
  var p = $('#pop');
  if (p) p.style.zIndex = 95;
};
UI.act['ai-prompt'] = function (el) {
  var f = QAI.cont[el.getAttribute('data-k')];
  UI.closePop();
  QAI.prompt = true;
  if (f) f();
};
/* 入口检查：配置了 API 或者已经选了提示词方式就放行；否则弹提示，选了「改用复制提示词」后接着做 cont */
function needAI(what, vision, cont) {
  if (aiOK()) return true;
  QAI.cont.modal = function () {
    UI.closeModal();
    if (cont) cont();
  };
  UI.modal({
    title: '先配置 AI 接口',
    body: aiGateHTML(what, vision, cont ? 'modal' : ''),
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button>',
  });
  return false;
}

/* ---------- AI 出题 / 变式：用配置好的 API 生成；选了提示词方式的，复制提示词再把回复粘回来 ---------- */
var QG = null;
function qLevel() {
  var st = S.settings;
  return st.grade && st.grade.indexOf(st.stage.slice(0, 1)) === 0 ? st.grade : st.stage + (st.grade || '');
}
function qSys() {

  return (
    '你是一名经验丰富的中国' +
    qLevel() +
    ownName() +
    '老师，擅长命题和编写变式题。要求：题目符合课程标准和学生水平；题干表述严谨，答案唯一且正确；计算题、应用题先自己验算一遍再给答案；不出偏题怪题；不涉及任何真实学生信息。'
  );
}
function qGenModal(o) {
  if (
    !o.list &&
    !needAI(o.title || 'AI 出题', false, function () {
      qGenModal(o);
    })
  )
    return;
  QG = {
    o: o,
    out: '',
    list: [],
    busy: false,
    err: '',
    ctrl: null,
    pick: {},
    pasted: '',
    manual: !o.list && !AIC.ready(),
  };
  UI.modal({
    title: o.title || 'AI 出题',
    wide: true,
    body: '<div id="qgBody"></div>',
    foot: '<div id="qgFoot" style="display:flex;gap:8px;width:100%;justify-content:flex-end"></div>',
    onClose: function () {
      if (QG && QG.ctrl)
        try {
          QG.ctrl.abort();
        } catch (e) {}
    },
  });
  if (o.list) {
    QG.list = o.list;
    o.list.forEach(function (q, i) {
      QG.pick[i] = 1;
    });
    renderQG();
    return;
  }
  if (QG.manual) renderQG();
  else runQG();
}
function qgListFoot() {
  var o = QG.o,
    f = '',
    n = Object.keys(QG.pick).filter(function (k) {
      return QG.pick[k];
    }).length,
    acts = o.actions || [['bank', '存入题库']];
  f +=
    '<span class="muted me-auto" style="align-self:center;font-size:12.5px">' +
    (o.list ? '' : 'AI 出的题请老师过目，答案不对可以存进来后再改') +
    '</span>';
  if (!o.list && !QG.manual)
    f += '<button class="btn btn-light" data-act="qg-again">' + ICON.refresh + '重新生成</button>';
  acts.forEach(function (a, k) {
    f +=
      '<button class="btn ' +
      (k === acts.length - 1 ? 'btn-primary' : 'btn-light') +
      '" data-act="qg-do" data-a="' +
      a[0] +
      '"' +
      (n ? '' : ' disabled') +
      '>' +
      a[1] +
      (n ? '（' + n + ' 道）' : '') +
      '</button>';
  });
  return f;
}
function qgPrompt() {
  return QG.o.prompt + '\n\n' + Q_JSON_SPEC;
}
/* AI 出题：关掉深度思考、留足输出长度；回复认不出（格式不对、被截断）自动再要一次，最多 3 次 */
function qgList(txt) {
  return aiList(parseAIJSON(txt))
    .map(function (x) {
      return aiToQ(x, QG && QG.o.base);
    })
    .filter(Boolean);
}
function runQG() {
  QG.busy = true;
  QG.err = '';
  QG.out = '';
  QG.msg = '';
  renderQG();
  var my = QG,
    ctrl = (QG.ctrl = window.AbortController ? new AbortController() : null);
  AIC.ask({
    messages: [
      { role: 'system', content: qSys() },
      { role: 'user', content: qgPrompt() },
    ],
    signal: ctrl ? ctrl.signal : null,
    max: 8000,
    temp: 0.6,
    think: false,
    tries: 3,
    onDelta: function (d, full) {
      if (QG !== my) return;
      QG.out = full;
      var b = $('#qgLive');
      if (b) {
        b.textContent = full.slice(-600);
        b.scrollTop = b.scrollHeight;
      }
    },
    check: function (txt) {
      var l = qgList(txt);
      return l.length ? l : null;
    },
    onRetry: function (n, e) {
      if (QG !== my) return;
      QG.out = '';
      QG.msg =
        (e && e.status === 429
          ? '请求太频繁，'
          : e && e.cut
            ? '回复太长被截断了，'
            : '这次的回复没认出题目，') +
        '自动重新生成（第 ' +
        (n + 1) +
        ' 次）…';
      renderQG();
    },
  })
    .then(function (o) {
      if (QG !== my) return;
      QG.busy = false;
      qgShow(o.val);
    })
    .catch(function (e) {
      if (QG !== my) return;
      QG.busy = false;
      QG.err =
        e && e.abort
          ? ''
          : ((e && e.message) || '生成失败') +
            (e && e.parse ? '\n已经自动重试了 3 次。可以把知识点写得具体一点、少出几道，再点「重试」。' : '');
      renderQG();
    });
}
function qgShow(list) {
  var want = QG.o.want;
  QG.list = list;
  QG.pick = {};
  list.forEach(function (q, i) {
    QG.pick[i] = 1;
  });
  QG.note =
    want && list.length < want
      ? 'AI 这次只出了 ' + list.length + ' 道（要的是 ' + want + ' 道），可以先存这几道，再点「重新生成」补。'
      : '';
  renderQG();
}
function qgTake(txt) {
  var list = qgList(txt);
  if (!list.length) {
    QG.err = QG.manual
      ? '没认出题目，请检查粘贴的内容是不是 AI 回复的完整 JSON。'
      : '没认出 AI 回复里的题目，点「重试」再生成一次。';
    renderQG();
    return;
  }
  qgShow(list);
}
function renderQG() {
  var el = $('#qgBody'),
    ft = $('#qgFoot');
  if (!el || !QG) return;
  var o = QG.o,
    h = '',
    f = '';
  if (o.desc)
    h += '<div class="muted" style="font-size:13px;margin:-2px 0 12px;line-height:1.7">' + o.desc + '</div>';
  if (QG.list.length) {
    h +=
      '<div class="qg-list d-flex flex-column">' +
      QG.list
        .map(function (q, i) {
          return (
            '<label class="qg-item d-flex' +
            (QG.pick[i] ? ' on' : '') +
            '"><input type="checkbox" data-chg="qg-pick" data-i="' +
            i +
            '"' +
            (QG.pick[i] ? ' checked' : '') +
            '><div class="grow"><div class="q-tags d-flex flex-wrap align-items-center">' +
            qTagsHTML(q, '<span class="muted wb-text-xs">' + fmtNum(q.score) + ' 分</span>') +
            '</div>' +
            qBodyHTML(q, true) +
            '</div></label>'
          );
        })
        .join('') +
      '</div>';
    if (QG.note) h = '<div class="msg-warn mb-2">' + esc(QG.note) + '</div>' + h;
    f = qgListFoot();
  } else if (QG.manual) {
    h +=
      '<div class="qg-steps d-flex flex-column"><div><b>1</b>复制下面的提示词，发给豆包、DeepSeek、Kimi 等任意 AI</div><div><b>2</b>把 AI 的回复整段复制回来，粘贴到下面</div></div>' +
      '<div class="prompt-box" style="max-height:170px">' +
      esc(qSys() + '\n\n' + qgPrompt()) +
      '</div>' +
      '<textarea class="form-control" id="qgPaste" style="min-height:110px;margin-top:10px" placeholder="把 AI 回复的内容（以 [ 开头的那一段）粘贴到这里">' +
      esc(QG.pasted) +
      '</textarea>' +
      (QG.err ? '<div class="msg-err mt-2">' + esc(QG.err) + '</div>' : '');
    f +=
      '<button class="btn btn-light" data-act="go" data-page="settings" data-sec="ai" style="margin-right:auto">配置 API，直接生成</button><button class="btn btn-light" data-act="qg-copy">' +
      ICON.copy +
      '复制提示词</button><button class="btn btn-primary" data-act="qg-parse">识别题目</button>';
  } else {
    if (QG.busy)
      h +=
        '<div class="qg-run"><span class="spin"></span>' +
        esc(QG.msg || 'AI 正在出题，一般要 10–40 秒…') +
        '</div><pre class="prompt-box" id="qgLive" style="max-height:200px">' +
        esc(QG.out.slice(-600)) +
        '</pre>';
    if (QG.err) h += '<div class="msg-err">' + esc(QG.err).replace(/\n/g, '<br>') + '</div>';
    f += QG.busy
      ? '<button class="btn btn-light" data-act="qg-stop">停止</button>'
      : '<button class="btn btn-light" data-act="go" data-page="settings" data-sec="ai">检查 AI 接口</button><button class="btn btn-primary" data-act="qg-again">' +
        ICON.refresh +
        '重试</button>';
  }
  el.innerHTML = h;
  if (ft) ft.innerHTML = f;
}
UI.act['qg-copy'] = function () {
  copyText(qSys() + '\n\n' + qgPrompt());
};
UI.act['qg-parse'] = function () {
  var t = ($('#qgPaste') || {}).value || '';
  QG.pasted = t;
  if (!t.trim()) {
    UI.toast('先把 AI 的回复粘贴进来');
    return;
  }
  qgTake(t);
};
UI.act['qg-stop'] = function () {
  if (QG.ctrl)
    try {
      QG.ctrl.abort();
    } catch (e) {}
  QG.busy = false;
  renderQG();
};
UI.act['qg-again'] = function () {
  QG.list = [];
  runQG();
};
UI.chg['qg-pick'] = function (el) {
  var i = el.getAttribute('data-i');
  if (el.checked) QG.pick[i] = 1;
  else delete QG.pick[i];
  el.closest('.qg-item').classList.toggle('on', el.checked);
  var ft = $('#qgFoot');
  if (ft) ft.innerHTML = qgListFoot();
};
UI.act['qg-do'] = function (el) {
  var a = el.getAttribute('data-a'),
    list = QG.list.filter(function (q, i) {
      return QG.pick[i];
    });
  if (!list.length) return;
  var cb = QG.o.onDone;
  UI.closeModal();
  if (cb) cb(list, a);
};
/* 存进题库（AI 题、导入题、变式题都走这里） */
function saveToBank(list, src) {
  var t = Date.now();
  list.forEach(function (q, i) {
    var x = normQ(q);
    x.id = uid('q');
    delete x.qid;
    x.src = x.src || src || '';
    x.ct = t + i;
    collections.qb.add(x);
    q.qid = x.id;
  });
  save();
  return list.length;
}

/* ---------- 变式：换数据 / 换题型 / 换情境 / 同类新题；选择题能直接转成填空、判断 ---------- */
var QV = null;
function qVariant(q, ctx) {
  QV = { q: q, ctx: ctx || {}, mode: 'data', to: q.type === 'choice' ? 'blank' : 'choice', n: 3 };
  UI.modal({
    title: '出变式题',
    wide: true,
    body: '<div id="qvBody"></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qv-go">' +
      ICON.spark +
      (AIC.ready() || !QAI.prompt ? '让 AI 出题' : '生成提示词') +
      '</button>',
  });
  renderQV();
}
function renderQV() {
  var q = QV.q,
    h =
      '<div class="qv-src"><div class="q-tags d-flex flex-wrap align-items-center">' +
      qTagsHTML(q) +
      '</div>' +
      qBodyHTML(q, true) +
      (q.img
        ? '<div class="muted" style="font-size:12px;margin-top:6px">这道题有图，AI 只看文字出题；有图的题建议选「换数据」或「同类新题」</div>'
        : '') +
      '</div>';
  var modes = [
    ['data', '换数据', '题型和考法不变，换数字、换字母，答案重新算'],
    ['type', '换题型', '同一个知识点，换成别的题型来考'],
    ['scene', '换情境', '换一个生活情境或说法，考同一个方法'],
    ['new', '同类新题', '同一个知识点，出难度相近的新题'],
  ];
  QAI.cont.qv = function () {
    qVariant(QV.q, QV.ctx);
  };
  if (!aiOK()) h += '<div class="mt-3">' + aiGateHTML('让 AI 出变式题', false, 'qv') + '</div>';
  h +=
    '<div class="field mt-3"><label>怎么变</label><div class="qv-modes">' +
    modes
      .map(function (m) {
        return (
          '<button type="button" class="' +
          (QV.mode === m[0] ? 'on' : '') +
          '" data-act="qv-mode" data-v="' +
          m[0] +
          '"><b>' +
          m[1] +
          '</b><small>' +
          m[2] +
          '</small></button>'
        );
      })
      .join('') +
    '</div></div>';
  if (QV.mode === 'type')
    h +=
      '<div class="field"><label>换成</label><div class="chips">' +
      QT.filter(function (t) {
        return t.id !== q.type && ['choice', 'judge', 'blank', 'calc', 'answer', 'short'].indexOf(t.id) >= 0;
      })
        .map(function (t) {
          return (
            '<button type="button" class="' +
            (QV.to === t.id ? 'on' : '') +
            '" data-act="qv-to" data-v="' +
            t.id +
            '">' +
            t.t +
            '</button>'
          );
        })
        .join('') +
      '</div></div>';
  h +=
    '<div class="field"><label>出几道</label><div class="chips">' +
    [1, 2, 3, 5]
      .map(function (n) {
        return (
          '<button type="button" class="' +
          (QV.n === n ? 'on' : '') +
          '" data-act="qv-n" data-v="' +
          n +
          '">' +
          n +
          ' 道</button>'
        );
      })
      .join('') +
    '</div></div>';
  var b = qToBlank(q),
    j = qToJudges(q);
  if (b || j)
    h +=
      '<div class="qv-quick d-flex gap-2 align-items-center flex-wrap"><span>不用 AI，直接转换：</span>' +
      (b
        ? '<button class="btn btn-sm btn-light" data-act="qv-quick" data-v="blank">选择题 → 填空题</button>'
        : '') +
      (j
        ? '<button class="btn btn-sm btn-light" data-act="qv-quick" data-v="judge">拆成 ' +
          j.length +
          ' 道判断题</button>'
        : '') +
      '</div>';
  $('#qvBody').innerHTML = h;
}
UI.act['qv-mode'] = function (el) {
  QV.mode = el.getAttribute('data-v');
  renderQV();
};
UI.act['qv-to'] = function (el) {
  QV.to = el.getAttribute('data-v');
  renderQV();
};
UI.act['qv-n'] = function (el) {
  QV.n = +el.getAttribute('data-v');
  renderQV();
};
function qText(q) {
  return (
    '【题型】' +
    qtName(q.type) +
    '\n【题干】' +
    q.stem +
    (q.opts.length
      ? '\n【选项】' +
        q.opts
          .map(function (o, i) {
            return OPT_L[i] + '. ' + o;
          })
          .join('  ')
      : '') +
    '\n【答案】' +
    (q.ans || '（未给）') +
    (q.ana ? '\n【解析】' + q.ana : '') +
    (q.kp.length ? '\n【知识点】' + q.kp.join('、') : '') +
    '\n【难度】' +
    QDIFF[q.diff]
  );
}
function qvActions(ctx) {
  return ctx.paper
    ? [
        ['bank', '只存入题库'],
        ['paper', '加入试卷'],
      ]
    : [
        ['paper', '存入题库并加入组题'],
        ['bank', '存入题库'],
      ];
}
function qvDone(list, a, ctx) {
  var n = saveToBank(list, '变式');
  if (a === 'paper') {
    var p = ctx.paper ? paperById(ctx.paper) : curPaper(true);
    var k = addToPaper(
      p,
      list.map(function (q) {
        var x = deepClone(q);
        x.id = q.qid;
        return x;
      }),
    );
    UI.toast('已存入题库，并加入「' + p.title + '」' + k + ' 道');
  } else UI.toast('已存入题库 ' + n + ' 道');
  if (ctx.after) ctx.after();
  else UI.rerender();
}
UI.act['qv-quick'] = function (el) {
  var v = el.getAttribute('data-v'),
    q = QV.q,
    ctx = QV.ctx,
    list = v === 'blank' ? [qToBlank(q)] : qToJudges(q);
  UI.closeModal();
  qGenModal({
    title: v === 'blank' ? '选择题 → 填空题' : '选择题拆成判断题',
    desc: '按原题的选项和答案直接转换，不用 AI。',
    list: list,
    actions: qvActions(ctx),
    onDone: function (l, a) {
      qvDone(l, a, ctx);
    },
  });
};
UI.act['qv-go'] = function () {
  if (
    !needAI('让 AI 出变式题', false, function () {
      qVariant(QV.q, QV.ctx);
    })
  )
    return;
  var q = QV.q,
    n = QV.n,
    ctx = QV.ctx,
    how = {
      data:
        '请出 ' +
        n +
        ' 道「换数据」的变式题：题型、考法、难度和原题一样，只换数字、字母或具体对象，答案要重新计算。',
      type:
        '请出 ' +
        n +
        ' 道考同一个知识点的' +
        qtName(QV.to) +
        '（把原题改编成' +
        qtName(QV.to) +
        '），难度相近。',
      scene:
        '请出 ' +
        n +
        ' 道「换情境」的变式题：考同一个知识和方法，换一个学生熟悉的生活情境或不同的表述方式，难度相近。',
      new: '请围绕原题的知识点出 ' + n + ' 道同类新题，题型可以和原题相同，难度相近，避免和原题雷同。',
    }[QV.mode];
  UI.closeModal();
  qGenModal({
    title: 'AI 出变式题',
    base: q,
    prompt: '下面是一道' + ownName() + '原题：\n' + qText(q) + '\n\n' + how,
    actions: qvActions(ctx),
    onDone: function (l, a) {
      qvDone(l, a, ctx);
    },
  });
};

/* ---------- 打印：试卷 / 答题卡 / 答案与解析 ---------- */
var PRINT_CSS =
  '@page{size:A4;margin:16mm 15mm}*{box-sizing:border-box}body{font-family:"Songti SC","SimSun","Noto Serif CJK SC",serif;color:#111;font-size:14px;line-height:1.75;margin:0}' +
  'math{font-family:math,"Cambria Math","STIX Two Math","Latin Modern Math","Times New Roman",serif;font-size:1.06em}.mx-b{display:block;text-align:center;margin:4px 0}mtd{padding:1px 0}' +
  'h1{font-size:20px;text-align:center;margin:0 0 4px;font-family:"PingFang SC","Microsoft YaHei",sans-serif}.sub{text-align:center;font-size:12.5px;color:#444;margin-bottom:10px}' +
  '.info{display:flex;justify-content:center;gap:26px;font-size:13.5px;margin:8px 0 14px}.info span{display:inline-block;min-width:90px;border-bottom:1px solid #111}' +
  '.sec{font-weight:700;margin:16px 0 6px;font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:14.5px}.sec small{font-weight:400;color:#444;font-size:12.5px}' +
  '.q{margin:0 0 10px;page-break-inside:avoid}.q .no{font-weight:700;margin-right:4px}.opts{display:grid;gap:2px 16px;margin:4px 0 0 1.6em}.c4{grid-template-columns:repeat(4,1fr)}.c2{grid-template-columns:repeat(2,1fr)}.c1{grid-template-columns:1fr}' +
  '.blank{display:inline-block;min-width:90px;border-bottom:1px solid #111;margin:0 2px}.space{border:0;margin:4px 0 0 1.6em}.q img{max-width:46%;max-height:180px;display:block;margin:6px 0 0 1.6em}' +
  '.ans{margin:0 0 8px;page-break-inside:avoid}.ans b{font-family:"PingFang SC","Microsoft YaHei",sans-serif}.ana{color:#444;font-size:13px;margin-left:1.6em}' +
  '.sheet-row{display:flex;flex-wrap:wrap;gap:6px 22px;margin:6px 0 4px}.bub{display:inline-flex;align-items:center;gap:5px;font-size:13px;min-width:150px}.bub i{display:inline-block;width:26px;height:16px;border:1.2px solid #111;border-radius:3px;text-align:center;font-style:normal;font-size:11px;line-height:14px}' +
  '.box{border:1.2px solid #111;border-radius:4px;margin:4px 0 10px;padding:4px 8px;font-size:12.5px;page-break-inside:avoid}.lines{margin:4px 0 8px}.lines div{border-bottom:1px solid #999;height:30px}.foot{margin-top:18px;text-align:center;font-size:10px;color:#999}' +
  '.page{page-break-after:always}.page:last-child{page-break-after:auto}.wb-head{display:flex;justify-content:space-between;align-items:baseline;border-bottom:2px solid #111;padding-bottom:4px;margin-bottom:10px}.wb-head b{font-size:17px;font-family:"PingFang SC","Microsoft YaHei",sans-serif}.mine{color:#b3261e}';
function printDoc(title, body) {
  var w = window.open('', '_blank');
  if (!w) {
    UI.toast('浏览器拦截了新窗口，请允许弹出窗口');
    return;
  }
  w.document.write(
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
      esc(title) +
      '</title><style>' +
      PRINT_CSS +
      '</style></head><body>' +
      body +
      '<div class="foot">Developed by @赛博老爸</div><script>setTimeout(function(){window.print()},400)<\/script></body></html>',
  );
  w.document.close();
}
function pStem(q) {
  return mathHTML(q.stem, { blank: 'blank' });
}
function pOpts(q) {
  if (!q.opts.length) return '';
  return (
    '<div class="opts c' +
    optCols(q) +
    '">' +
    q.opts
      .map(function (o, i) {
        return '<div>' + OPT_L[i] + '. ' + mathHTML(o) + '</div>';
      })
      .join('') +
    '</div>'
  );
}
function pImg(q) {
  var u = IMG.url(q.img);
  return u ? '<img src="' + u + '">' : '';
}
/* 打印（试卷、答题卡、答案与解析）在 qprint.js：先预览排版再打印 */

/* ---------- 题库页 ---------- */
UI.register('qbank', {
  render: function (main) {
    var f = QB.f,
      use = qUsage(),
      all = S.qb;
    if (f.kb && !kbNode(f.kb)) f.kb = '';
    var kbSet = f.kb ? kbSubSet(f.kb) : null,
      KI = kbSet ? kbIdx() : null; // 从知识库点过来：这个知识点（连下级）的题
    var list = all.filter(function (q) {
      if (
        kbSet &&
        !q.kp.some(function (k) {
          return kbSet[KI.kp[kbNorm(k)]];
        })
      )
        return false;
      if (f.type && q.type !== f.type) return false;
      if (f.diff && q.diff !== f.diff) return false;
      if (f.kp && q.kp.indexOf(f.kp) < 0) return false;
      if (f.q && (q.stem + ' ' + q.kp.join(' ') + ' ' + q.ans).indexOf(f.q) < 0) return false;
      return true;
    });
    var er = {};
    if (f.sort === 'err')
      list.forEach(function (q) {
        var r = qErrRate(q.id);
        er[q.id] = r ? r.err : -1;
      });
    list.sort(
      f.sort === 'err'
        ? function (a, b) {
            return er[b.id] - er[a.id];
          }
        : f.sort === 'less'
          ? function (a, b) {
              return (use[a.id] ? use[a.id].n : 0) - (use[b.id] ? use[b.id].n : 0) || b.ct - a.ct;
            }
          : function (a, b) {
              return b.ct - a.ct;
            },
    );
    var usedN = all.filter(function (q) {
        return use[q.id];
      }).length,
      cp = curPaper(false);
    var h =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">题库</h1><div class="page-desc">' +
      (all.length
        ? '共 ' + all.length + ' 道题 · ' + allKps().length + ' 个知识点 · 出过卷的 ' + usedN + ' 道'
        : '把平时用的题攒在这里，组题时直接挑') +
      '</div></div><div class="grow"></div>' +
      '<button class="btn btn-light" data-act="qb-import">' +
      ICON.up +
      '导入题目</button><button class="btn btn-light" data-act="qb-ai">' +
      ICON.spark +
      'AI 出题</button><button class="btn btn-primary" data-act="qb-new">' +
      ICON.plus +
      '新建题目</button></div>';
    if (!all.length) {
      main.innerHTML =
        h +
        '<div class="card"><div class="empty q-empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '<div class="wb-subtitle">题库还是空的</div>三种方法把题放进来：<div class="q-ways d-grid"><button data-act="qb-import"><b>' +
        ICON.up +
        '粘贴导入</b>从 Word、网页复制一整套题，自动拆成一道一道</button><button data-act="qb-ai"><b>' +
        ICON.spark +
        'AI 出题</b>说清知识点和题型，AI 先出一批</button><button data-act="qb-new"><b>' +
        ICON.edit +
        '手动新建</b>一道一道录，可以带图</button></div></div></div></div>';
      return;
    }
    var kps = allKps(),
      types = QT.filter(function (t) {
        return all.some(function (q) {
          return q.type === t.id;
        });
      });
    h +=
      '<div class="filterbar q-filter flex-wrap"><div class="chips"><button class="' +
      (!f.type ? 'on' : '') +
      '" data-act="qb-f" data-k="type" data-v="">全部题型</button>' +
      types
        .map(function (t) {
          return (
            '<button class="' +
            (f.type === t.id ? 'on' : '') +
            '" data-act="qb-f" data-k="type" data-v="' +
            t.id +
            '">' +
            t.t +
            ' <span class="num">' +
            all.filter(function (q) {
              return q.type === t.id;
            }).length +
            '</span></button>'
          );
        })
        .join('') +
      '</div>' +
      '<div class="chips">' +
      [0, 1, 2, 3]
        .map(function (d) {
          return (
            '<button class="' +
            (f.diff === d ? 'on' : '') +
            '" data-act="qb-f" data-k="diff" data-v="' +
            d +
            '">' +
            (d ? QDIFF[d] : '全部难度') +
            '</button>'
          );
        })
        .join('') +
      '</div>' +
      (f.kb
        ? '<span class="badge blue kb-fchip gap-1 pe-1" title="从知识库点过来的：只看这个知识点（连下级）的题">' +
          ICON.kb.replace('width="16" height="16"', 'width="13" height="13"') +
          esc(kbNode(f.kb).name) +
          '<button data-act="qb-kb-x" aria-label="取消这个筛选">' +
          ICON.x +
          '</button></span>'
        : '') +
      '<select class="form-select" data-chg="qb-kp" style="max-width:200px"><option value="">全部知识点</option>' +
      kps
        .map(function (k) {
          return '<option' + (f.kp === k ? ' selected' : '') + '>' + esc(k) + '</option>';
        })
        .join('') +
      '</select>' +
      '<input class="form-control" placeholder="搜题干、知识点" value="' +
      esc(f.q) +
      '" data-inp="qb-q" style="max-width:180px;height:34px"></div>';
    var sortSel =
      '<select class="form-select" data-chg="qb-sort" style="width:auto;height:30px;font-size:12.5px;margin-left:auto">' +
      [
        ['new', '最新加入的在前'],
        ['err', '失分率高的在前'],
        ['less', '用得少的在前'],
      ]
        .map(function (x) {
          return (
            '<option value="' + x[0] + '"' + (f.sort === x[0] ? ' selected' : '') + '>' + x[1] + '</option>'
          );
        })
        .join('') +
      '</select>';
    var nsel = Object.keys(QB.sel).filter(function (k) {
      return QB.sel[k] && qById(k);
    }).length;
    h +=
      '<div class="q-bulk d-flex gap-2 align-items-center' +
      (nsel ? ' on' : '') +
      '">' +
      (nsel
        ? '已选 <b class="num">' +
          nsel +
          '</b> 道<button class="btn btn-sm btn-primary" data-act="qb-sel-paper">' +
          ICON.plus +
          '加入' +
          (cp ? '「' + esc(cp.title) + '」' : '新试卷') +
          '</button><button class="btn btn-sm btn-light" data-act="qb-sel-kp">设知识点</button><button class="btn btn-sm btn-light" data-act="qb-sel-del" style="color:var(--red)">删除</button><button class="btn btn-sm btn-ghost" data-act="qb-sel-none">取消选择</button>'
        : '<span class="muted">勾选题目可以一起加入试卷、设知识点；共找到 ' +
          list.length +
          ' 道</span><button class="btn btn-sm btn-ghost" data-act="qb-sel-all">全选这 ' +
          Math.min(list.length, QB.n) +
          ' 道</button>') +
      sortSel +
      '</div>';
    h +=
      '<div class="q-list d-flex flex-column">' +
      (list.length
        ? list
            .slice(0, QB.n)
            .map(function (q) {
              var u = use[q.id],
                r = qErrRate(q.id);
              return (
                '<div class="q-card d-flex' +
                (QB.sel[q.id] ? ' sel' : '') +
                '"><label class="q-chk"><input type="checkbox" data-chg="qb-sel" data-id="' +
                q.id +
                '"' +
                (QB.sel[q.id] ? ' checked' : '') +
                ' aria-label="选择这道题"></label><div class="grow">' +
                '<div class="q-top d-flex align-items-start"><div class="q-tags d-flex flex-wrap align-items-center">' +
                qTagsHTML(
                  q,
                  '<span class="muted q-meta">' +
                    fmtNum(q.score) +
                    ' 分' +
                    (u ? ' · 出过 ' + u.n + ' 次' : '') +
                    (r
                      ? ' · <span class="' + (r.err >= 0.4 ? 'dn' : '') + '">失分率 ' + pct(r.err) + '</span>'
                      : '') +
                    (q.src ? ' · ' + esc(q.src) : '') +
                    '</span>',
                ) +
                '</div>' +
                '<div class="q-act d-flex gap-1 align-items-center"><button class="btn btn-xs btn-primary" data-act="qb-add" data-id="' +
                q.id +
                '">' +
                ICON.plus +
                '加入试卷</button><button class="btn btn-xs btn-light" data-act="qb-var" data-id="' +
                q.id +
                '">' +
                ICON.spark +
                '出变式</button><button class="btn btn-xs btn-ghost" data-act="qb-edit" data-id="' +
                q.id +
                '" title="编辑" aria-label="编辑">' +
                ICON.edit +
                '</button><button class="btn btn-xs btn-ghost" data-act="qb-del" data-id="' +
                q.id +
                '" title="删除" aria-label="删除" style="color:var(--red)">' +
                ICON.trash +
                '</button></div></div>' +
                qBodyHTML(q, false) +
                '<details class="q-det"><summary>答案与解析</summary>' +
                qAnsHTML(q) +
                '</details></div></div>'
              );
            })
            .join('') +
          (list.length > QB.n
            ? '<button class="btn btn-light" style="align-self:center" data-act="qb-more">再显示 30 道（还有 ' +
              (list.length - QB.n) +
              ' 道）</button>'
            : '')
        : '<div class="card"><div class="empty">没有符合条件的题</div></div>') +
      '</div></div>';
    main.innerHTML = h;
  },
});
UI.act['qb-f'] = function (el) {
  var k = el.getAttribute('data-k'),
    v = el.getAttribute('data-v');
  QB.f[k] = k === 'diff' ? +v : v;
  QB.n = 30;
  UI.go('qbank');
};
UI.chg['qb-kp'] = function (el) {
  QB.f.kp = el.value;
  QB.n = 30;
  UI.go('qbank');
};
UI.act['qb-kb-x'] = function () {
  QB.f.kb = '';
  QB.n = 30;
  UI.go('qbank');
};
UI.chg['qb-sort'] = function (el) {
  QB.f.sort = el.value;
  UI.go('qbank');
};
UI.inp['qb-q'] = function (el) {
  QB.f.q = el.value.trim();
  clearTimeout(QB.t);
  QB.t = setTimeout(function () {
    var pos = el.selectionStart;
    UI.go('qbank');
    var n = $('[data-inp="qb-q"]');
    if (n) {
      n.focus();
      try {
        n.setSelectionRange(pos, pos);
      } catch (e) {}
    }
  }, 350);
};
UI.act['qb-more'] = function () {
  var sc = $('.page').scrollTop;
  QB.n += 30;
  UI.go('qbank');
  $('.page').scrollTop = sc;
};
function qbKeep(fn) {
  var p = $('.page'),
    sc = p ? p.scrollTop : 0;
  fn();
  var p2 = $('.page');
  if (p2) p2.scrollTop = sc;
}
UI.chg['qb-sel'] = function (el) {
  var id = el.getAttribute('data-id');
  if (el.checked) QB.sel[id] = 1;
  else delete QB.sel[id];
  qbKeep(function () {
    UI.go('qbank');
  });
};
UI.act['qb-sel-none'] = function () {
  QB.sel = {};
  qbKeep(function () {
    UI.go('qbank');
  });
};
UI.act['qb-sel-all'] = function () {
  $$('[data-chg="qb-sel"]').forEach(function (c) {
    QB.sel[c.getAttribute('data-id')] = 1;
  });
  qbKeep(function () {
    UI.go('qbank');
  });
};
function qbSelected() {
  return Object.keys(QB.sel)
    .filter(function (k) {
      return QB.sel[k];
    })
    .map(qById)
    .filter(Boolean);
}
UI.act['qb-sel-paper'] = function () {
  var p = curPaper(true),
    n = addToPaper(p, qbSelected());
  QB.sel = {};
  UI.toast(n ? '已加入「' + p.title + '」' + n + ' 道，去「组题」里排版打印' : '这些题已经在试卷里了');
  qbKeep(function () {
    UI.go('qbank');
  });
};
UI.act['qb-sel-del'] = function () {
  var list = qbSelected();
  UI.confirm(
    '删除 ' + list.length + ' 道题',
    '只从题库删除；已经组进试卷、批改过的题不受影响。',
    '删除',
    function () {
      var ids = {};
      list.forEach(function (q) {
        ids[q.id] = 1;
      });
      collections.qb.removeWhere((q) => ids[q.id]);
      QB.sel = {};
      save();
      IMG.gc();
      UI.go('qbank');
    },
    true,
  );
};
UI.act['qb-sel-kp'] = function () {
  var list = qbSelected();
  UI.modal({
    title: '给 ' + list.length + ' 道题设知识点',
    body:
      '<div class="field"><label class="mx-lab d-flex align-items-center gap-1">知识点' +
      (S.kb.nodes.length
        ? '<button type="button" class="lnk kb-pick-btn ms-auto fw-normal" data-act="qb-kp-kb">从知识库选</button>'
        : '') +
      '</label><input class="form-control" id="qbKpAll" placeholder="如：完全平方公式；几个用逗号隔开" autofocus></div><label class="chk"><input type="checkbox" id="qbKpRep"> 替换原来的知识点（不勾就是追加）</label>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qb-sel-kp-ok">确定</button>',
  });
};
UI.act['qb-kp-kb'] = function (el) {
  kbPickNames(el, function (names) {
    var i = $('#qbKpAll');
    if (i && names.length) i.value = (i.value.trim() ? i.value.trim() + '，' : '') + names.join('，');
  });
};
UI.act['qb-sel-kp-ok'] = function () {
  var ks = splitKp($('#qbKpAll').value),
    rep = $('#qbKpRep').checked;
  if (!ks.length) {
    $('#qbKpAll').focus();
    return;
  }
  qbSelected().forEach(function (q) {
    q.kp = (rep ? ks : q.kp.concat(ks))
      .filter(function (k, i, a) {
        return a.indexOf(k) === i;
      })
      .slice(0, 6);
  });
  save();
  UI.closeModal();
  qbKeep(function () {
    UI.go('qbank');
  });
  UI.toast('已设好');
};
UI.act['qb-new'] = function () {
  qEdit(null, function (q) {
    saveToBank([q], '手动录入');
    UI.toast('已存入题库');
    if (UI.page === 'qbank') UI.go('qbank');
  });
};
UI.act['qb-edit'] = function (el) {
  var q = qById(el.getAttribute('data-id'));
  if (!q) return;
  qEdit(q, function (nq) {
    var i = S.qb.indexOf(q);
    nq.id = q.id;
    nq.ct = q.ct;
    nq.src = q.src;
    delete nq.qid;
    S.qb[i] = nq;
    save();
    IMG.gc();
    qbKeep(function () {
      UI.go('qbank');
    });
    UI.toast('已保存。已经组进试卷的题不会跟着变');
  });
};
UI.act['qb-del'] = function (el) {
  var q = qById(el.getAttribute('data-id'));
  if (!q) return;
  UI.confirm(
    '删除这道题',
    esc(qShort(q, 60)) + '<br>只从题库删除；已经组进试卷、批改过的题不受影响。',
    '删除',
    function () {
      collections.qb.removeWhere((x) => x === q);
      delete QB.sel[q.id];
      save();
      IMG.gc();
      qbKeep(function () {
        UI.go('qbank');
      });
    },
    true,
  );
};
UI.act['qb-add'] = function (el) {
  var q = qById(el.getAttribute('data-id')),
    p = curPaper(true),
    n = addToPaper(p, [q]);
  UI.toast(
    n ? '已加入「' + p.title + '」，现在 ' + p.items.length + ' 道题' : '这道题已经在「' + p.title + '」里了',
  );
};
UI.act['qb-var'] = function (el) {
  var q = qById(el.getAttribute('data-id'));
  if (q) qVariant(q, {});
};

/* ---------- AI 出题 ---------- */
var QA = { type: 'choice', n: 5, diff: 2 };
UI.act['qb-ai'] = function () {
  if (
    !needAI('AI 出题', false, function () {
      UI.act['qb-ai']();
    })
  )
    return;
  var pr = curCls() ? progOf(curCls().id) : null,
    cur = pr && pr.cur ? pr.cur.name.replace(/^[\d.]+\s*/, '') : '';
  var kps = allKps().slice(0, 12);
  UI.modal({
    title: 'AI 出题',
    wide: true,
    body:
      '<div class="field"><label class="mx-lab d-flex align-items-center gap-1"><span>考哪些知识点<span class="req">*</span></span>' +
      (S.kb.nodes.length
        ? '<button type="button" class="lnk kb-pick-btn ms-auto fw-normal" data-act="qa-kp-kb">从知识库选</button>'
        : '') +
      '</label><input class="form-control" id="qaKp" value="' +
      esc(cur) +
      '" placeholder="如：因式分解 —— 提公因式法、公式法" autofocus>' +
      (kps.length
        ? '<div class="chips sm mt-2">' +
          kps
            .map(function (k) {
              return (
                '<button type="button" data-act="qa-kp" data-v="' + esc(k) + '">+ ' + esc(k) + '</button>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '</div>' +
      '<div class="field"><label>题型</label><div class="chips" id="qaType">' +
      QT.filter(function (t) {
        return t.id !== 'other';
      })
        .map(function (t) {
          return (
            '<button type="button" class="' +
            (QA.type === t.id ? 'on' : '') +
            '" data-act="qa-type" data-v="' +
            t.id +
            '">' +
            t.t +
            '</button>'
          );
        })
        .join('') +
      '</div></div>' +
      '<div class="row2"><div class="field"><label>数量</label><div class="chips" id="qaN">' +
      [3, 5, 8, 10]
        .map(function (n) {
          return (
            '<button type="button" class="' +
            (QA.n === n ? 'on' : '') +
            '" data-act="qa-n" data-v="' +
            n +
            '">' +
            n +
            ' 道</button>'
          );
        })
        .join('') +
      '</div></div>' +
      '<div class="field"><label>难度</label><div class="seg light" id="qaDiff">' +
      [1, 2, 3]
        .map(function (d) {
          return (
            '<button type="button" class="' +
            (QA.diff === d ? 'on' : '') +
            '" data-act="qa-diff" data-v="' +
            d +
            '">' +
            QDIFF[d] +
            '</button>'
          );
        })
        .join('') +
      '</div></div></div>' +
      '<div class="field"><label>其他要求<span class="muted fw-normal">（选填）</span></label><input class="form-control" id="qaMore" placeholder="如：贴近生活情境；不要出含参数的题；照人教版八上的难度"></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qa-go">' +
      ICON.spark +
      (AIC.ready() ? '开始出题' : '生成提示词') +
      '</button>',
  });
};
UI.act['qa-kp'] = function (el) {
  var i = $('#qaKp');
  i.value = (i.value.trim() ? i.value.trim() + '、' : '') + el.getAttribute('data-v');
};
UI.act['qa-kp-kb'] = function (el) {
  kbPickNames(el, function (names) {
    var i = $('#qaKp');
    if (i && names.length) i.value = (i.value.trim() ? i.value.trim() + '、' : '') + names.join('、');
  });
};
UI.act['qa-type'] = function (el) {
  QA.type = el.getAttribute('data-v');
  $$('#qaType button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['qa-n'] = function (el) {
  QA.n = +el.getAttribute('data-v');
  $$('#qaN button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['qa-diff'] = function (el) {
  QA.diff = +el.getAttribute('data-v');
  $$('#qaDiff button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['qa-go'] = function () {
  var kp = $('#qaKp').value.trim(),
    more = $('#qaMore').value.trim();
  if (!kp) {
    $('#qaKp').focus();
    UI.toast('写上要考的知识点');
    return;
  }

  UI.closeModal();
  qGenModal({
    title: 'AI 出题',
    want: QA.n,
    base: { sub: ownName(), kp: splitKp(kp), diff: QA.diff, type: QA.type, score: qtOf(QA.type).def },
    prompt:
      '请给' +
      qLevel() +
      '学生出 ' +
      QA.n +
      ' 道' +
      ownName() +
      qtName(QA.type) +
      '，考查知识点：' +
      kp +
      '；难度：' +
      QDIFF[QA.diff] +
      '。' +
      (more ? '其他要求：' + more + '。' : '') +
      '题与题之间不要雷同，覆盖不同的考法。',
    actions: [
      ['paper', '存入题库并加入组题'],
      ['bank', '存入题库'],
    ],
    onDone: function (list, a) {
      qvDone(list, a, {});
    },
  });
};

/* ---------- 导入题目：上传文件（Word / Excel / PDF / 图片）、粘贴文字，或者让 AI 整理 ---------- */
var QI = null;
function qiReset() {
  QI = {
    tab: 'file',
    text: '',
    list: [],
    pick: {},
    kp: '',
    diff: 0,
    busy: '',
    err: '',
    notes: [],
    vis: [],
    run: null,
    files: [],
    fail: null,
  };
}
qiReset();
UI.act['qb-import'] = function () {
  qiReset();
  QAI.cont.qi = function () {
    QI.text = ($('#qiText') || {}).value || QI.text;
    renderQI();
  };
  UI.modal({
    title: '导入题目',
    wide: true,
    body: '<div id="qiBody"></div>',
    foot: '<div id="qiFoot" style="display:flex;gap:8px;width:100%;justify-content:flex-end;align-items:center"></div>',
    onClose: function () {
      if (QI.run) {
        QI.run.stop = true;
        (QI.run.ctrls || []).forEach(function (c) {
          try {
            c.abort();
          } catch (e) {}
        });
      }
    },
  });
  renderQI();
};
var QI_SAMPLE =
  '一、选择题（每小题 3 分）\n1. 下列计算正确的是（  ）\nA. a²·a³ = a⁶   B. (a²)³ = a⁵   C. (2a)³ = 6a³   D. a⁶ ÷ a² = a⁴\n二、填空题（每小题 3 分）\n2. 分解因式：x² − 4 = ____。\n三、解答题\n3. 解方程：3/(x − 1) = 2/x\n\n参考答案\n1. D  2. (x + 2)(x − 2)  3. x = −2';
var QI_ACCEPT = '.docx,.xlsx,.xlsm,.pdf,.txt,.md,.csv,.tsv,.doc,.xls,.wps,.et,image/*';
function qiPicked() {
  return Object.keys(QI.pick).filter(function (k) {
    return QI.pick[k];
  }).length;
}
function renderQI() {
  var el = $('#qiBody'),
    ft = $('#qiFoot');
  if (!el) return;
  var h = '',
    f = '';
  if (!QI.list.length) {
    h +=
      '<div class="seg light mb-2">' +
      [
        ['file', ICON.up + '上传文件'],
        ['paste', '粘贴文字'],
        ['ai', '让 AI 整理'],
      ]
        .map(function (t) {
          return (
            '<button class="' +
            (QI.tab === t[0] ? 'on' : '') +
            '" data-act="qi-tab" data-v="' +
            t[0] +
            '">' +
            t[1] +
            '</button>'
          );
        })
        .join('') +
      '</div>';
    if (QI.tab === 'file') {
      if (QI.busy) h += '<div class="qg-run"><span class="spin"></span>' + esc(QI.busy) + '</div>';
      else if (QI.vis.length) h += qiVisHTML();
      else {
        h +=
          '<div class="qi-drop" id="qiDrop"><input type="file" id="qiFile" multiple hidden accept="' +
          QI_ACCEPT +
          '" data-chg="qi-files"><div class="qi-drop-tip d-flex flex-column align-items-center text-center">' +
          ICON.up +
          '<b>把题库文件拖到这里，或<label class="lnk" for="qiFile">点这里选择</label></b><span>可以一次选多个文件，也可以 Ctrl+V 粘贴截图</span><div class="qi-fmts d-flex flex-wrap justify-content-center mt-1"><i>Word .docx</i><i>Excel .xlsx</i><i>PDF</i><i>图片 / 扫描件</i><i>文本 .txt</i></div></div></div>' +
          '<div class="muted" style="font-size:12.5px;line-height:1.75;margin-top:10px">文件只在这台电脑的浏览器里读取，不会上传。Word 里的自动编号、上下标和公式（MathType、Word 自带公式）会转成文字，题目里的配图会挂到对应的题上；有文字的 PDF 直接读；扫描件和照片要用能看图的 AI 识别。Excel 第一行写表头：题型、题干、选项A…选项D、答案、解析、知识点、难度、分值。</div>';
        if (QI.fail)
          h +=
            '<div class="msg-err mt-2">' +
            QI.fail.msg +
            (QI.fail.text
              ? '<div class="mt-2 d-flex gap-2"><button class="btn btn-sm btn-light" data-act="qi-fail-ai">' +
                ICON.spark +
                '交给 AI 整理</button><button class="btn btn-sm btn-ghost" data-act="qi-fail-see">看看读出来的文字</button></div>'
              : '') +
            '</div>';
      }
      f += '<button class="btn btn-light" data-act="modal-close">取消</button>';
      if (QI.vis.length && !QI.busy) f = qiVisFoot();
    } else {
      h +=
        QI.tab === 'paste'
          ? '<div class="muted mb-2" style="font-size:12.5px;line-height:1.75">从 Word、网页里把整套题复制过来粘贴。认得「1.」这样的题号、「A.」选项、「答案：」「解析：」，也认得最后统一给的「参考答案 1-5 BCADB」。也可以从 Excel 粘贴，第一行写表头：题型、题干、选项A…选项D、答案、解析、知识点、难度、分值。<button class="lnk" data-act="qi-sample">看一个例子</button></div>'
          : '<div class="muted mb-2" style="font-size:12.5px;line-height:1.75">格式比较乱（比如从图片识别出来的文字、题号选项混在一起）的，交给 AI 整理成标准格式。</div>' +
            (aiOK()
              ? AIC.ready()
                ? ''
                : '<div class="muted" style="font-size:12.5px;margin:-4px 0 8px">没配置 API：点下面的按钮生成提示词，复制给任意 AI，再把回复粘回来。</div>'
              : '<div class="mb-2">' + aiGateHTML('让 AI 整理', false, 'qi') + '</div>');
      h +=
        '<div class="mx-bar d-flex align-items-center"><span class="muted">从 Word 复制带公式的题，公式会自动转好；也可以手动插入</span><button type="button" class="mx-btn" data-act="mx-open" data-for="#qiText">' +
        ICON.fx +
        '插入公式</button></div>';
      h +=
        '<textarea class="form-control" id="qiText" style="min-height:240px" placeholder="把题目粘贴到这里">' +
        esc(QI.text) +
        '</textarea>';
      if (QI.err) h += '<div class="msg-err mt-2">' + esc(QI.err) + '</div>';
      f +=
        '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qi-parse"' +
        (QI.tab === 'ai' && !aiOK() ? ' disabled' : '') +
        '>' +
        (QI.tab === 'ai' ? ICON.spark + (AIC.ready() ? '让 AI 整理' : '生成提示词') : '识别题目') +
        '</button>';
    }
  } else {
    var n = qiPicked(),
      nImg = QI.list.filter(function (q) {
        return q._img;
      }).length,
      nEq = QI.list.filter(function (q) {
        return /〔(公式|图)〕/.test(q.stem + q.opts.join('') + q.ans);
      }).length,
      nAI = QI.list.filter(function (q) {
        return /^（AI 解答）/.test(q.ana);
      }).length;
    h +=
      '<div class="muted" style="font-size:12.5px;margin-bottom:10px;line-height:1.7">认出 <b class="text-body">' +
      QI.list.length +
      '</b> 道题' +
      (nImg ? '，' + nImg + ' 道带配图' : '') +
      '。核对一下题型和答案，有问题可以直接改；导入后也能再编辑。' +
      (nEq
        ? '<br><span class="dn">有 ' +
          nEq +
          ' 道题里的公式或图片没能转成文字（标着〔公式〕〔图〕），导入后请打开改一下。</span>'
        : '') +
      (nAI
        ? '<br><span style="color:#a86c00">有 ' + nAI + ' 道题原文没给答案，是 AI 解的，请重点核对。</span>'
        : '') +
      QI.notes
        .map(function (t) {
          return '<br>' + esc(t);
        })
        .join('') +
      '</div>';
    if (QI.vis.length) h += qiVisHTML(true);
    h +=
      '<div class="tbl-wrap" style="max-height:340px"><table class="table table-hover qi-tbl"><thead><tr><th style="width:30px"></th><th style="width:118px">题型</th><th>题目</th><th style="width:170px">答案</th><th style="width:64px">分值</th></tr></thead><tbody>' +
      QI.list
        .map(function (q, i) {
          var warn = /〔(公式|图)〕/.test(q.stem + q.opts.join('') + q.ans),
            ai = /^（AI 解答）/.test(q.ana);
          return (
            '<tr class="' +
            (QI.pick[i] ? '' : 'off') +
            '"><td><input type="checkbox" data-chg="qi-pick" data-i="' +
            i +
            '"' +
            (QI.pick[i] ? ' checked' : '') +
            '></td><td><select class="form-select" style="height:30px;font-size:12.5px;width:104px" data-chg="qi-type" data-i="' +
            i +
            '">' +
            QT.map(function (t) {
              return (
                '<option value="' +
                t.id +
                '"' +
                (q.type === t.id ? ' selected' : '') +
                '>' +
                t.t +
                '</option>'
              );
            }).join('') +
            '</select></td>' +
            '<td><div class="qi-row d-flex gap-2 align-items-start">' +
            (q._img ? '<img class="qi-thumb" src="' + q._img + '" alt="配图">' : '') +
            '<div class="grow"><div class="qi-stem' +
            (MX.has(q.stem) ? ' qi-stem-mx' : '') +
            '">' +
            (MX.has(q.stem) ? mathHTML(q.stem) : esc(qShort(q, 70))) +
            '</div><div class="muted wb-fine">' +
            [
              q.opts.length ? q.opts.length + ' 个选项' : '',
              q._img ? '带配图' : '',
              warn ? '<span class="dn">有没转成文字的公式</span>' : '',
              ai ? '<span style="color:#a86c00">答案是 AI 解的</span>' : '',
            ]
              .filter(Boolean)
              .join(' · ') +
            '</div></div></div></td><td><input class="form-control' +
            (q.ans ? '' : ' warn') +
            '" style="height:30px;font-size:12.5px" value="' +
            esc(q.ans) +
            '" data-inp="qi-ans" data-i="' +
            i +
            '" placeholder="没找到答案"></td><td><input class="form-control num" style="height:30px;font-size:12.5px" value="' +
            q.score +
            '" data-inp="qi-score" data-i="' +
            i +
            '"></td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>';
    h +=
      '<div class="row3 mt-3"><div class="field"><label>统一的知识点<span class="muted fw-normal">（只补没写知识点的题）</span></label><input class="form-control" id="qiKp" value="' +
      esc(QI.kp) +
      '" placeholder="如：整式的乘法"></div><div class="field"><label>难度</label><div class="seg light" id="qiDiff">' +
      [
        [0, '不改'],
        [1, '基础'],
        [2, '中档'],
        [3, '较难'],
      ]
        .map(function (d) {
          return (
            '<button type="button" class="' +
            (QI.diff === d[0] ? 'on' : '') +
            '" data-act="qi-diff" data-v="' +
            d[0] +
            '">' +
            d[1] +
            '</button>'
          );
        })
        .join('') +
      '</div></div><div class="field"><label>来源</label><input class="form-control" id="qiSrc" value="' +
      esc(QI.src || '导入 ' + fmtMD(todayStr())) +
      '"></div></div>';
    f +=
      '<button class="btn btn-light" data-act="qi-back">' +
      ICON.back +
      '重新导入</button><button class="btn btn-primary" data-act="qi-go"' +
      (n ? '' : ' disabled') +
      '>导入 ' +
      n +
      ' 道题</button>';
  }
  el.innerHTML = h;
  ft.innerHTML = f;
  qiBindDrop();
}
function qiBindDrop() {
  var z = $('#qiDrop');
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
    qiAddFiles(e.dataTransfer.files);
  });
  z.addEventListener('click', function (e) {
    if (e.target.closest('label, input, button, img, a, [data-act]')) return;
    var f = $('#qiFile');
    if (f) f.click();
  });
}
function qiPaste(e) {
  if (!QI || !$('#qiDrop')) return;
  var files = Array.prototype.filter
    .call((e.clipboardData && e.clipboardData.items) || [], function (x) {
      return x.kind === 'file';
    })
    .map(function (x) {
      return x.getAsFile();
    })
    .filter(Boolean);
  if (files.length) {
    e.preventDefault();
    qiAddFiles(files);
  }
}
document.addEventListener('paste', qiPaste);
UI.chg['qi-files'] = function (el) {
  var fs = Array.prototype.slice.call(el.files || []);
  el.value = '';
  qiAddFiles(fs);
};
UI.act['qi-tab'] = function (el) {
  QI.text = ($('#qiText') || {}).value || QI.text;
  QI.tab = el.getAttribute('data-v');
  QI.err = '';
  renderQI();
};
UI.act['qi-sample'] = function () {
  QI.text = QI_SAMPLE;
  renderQI();
};
UI.act['qi-back'] = function () {
  QI.list = [];
  QI.pick = {};
  QI.notes = [];
  QI.fail = null;
  renderQI();
};
UI.act['qi-fail-ai'] = function () {
  QI.text = QI.fail.text;
  QI.fail = null;
  QI.tab = 'ai';
  renderQI();
};
UI.act['qi-fail-see'] = function () {
  QI.text = QI.fail.text;
  QI.fail = null;
  QI.tab = 'paste';
  renderQI();
};
UI.chg['qi-pick'] = function (el) {
  var i = el.getAttribute('data-i');
  if (el.checked) QI.pick[i] = 1;
  else delete QI.pick[i];
  el.closest('tr').classList.toggle('off', !el.checked);
  var n = qiPicked(),
    b = $('[data-act="qi-go"]');
  if (b) {
    b.disabled = !n;
    b.textContent = '导入 ' + n + ' 道题';
  }
};
UI.chg['qi-type'] = function (el) {
  var q = QI.list[+el.getAttribute('data-i')];
  q.type = el.value;
  if (q.type === 'judge') q.ans = normJudge(q.ans);
};
UI.inp['qi-ans'] = function (el) {
  QI.list[+el.getAttribute('data-i')].ans = el.value.trim();
  el.classList.toggle('warn', !el.value.trim());
};
UI.inp['qi-score'] = function (el) {
  var v = parseFloat(el.value);
  if (v > 0) QI.list[+el.getAttribute('data-i')].score = v;
};
UI.act['qi-diff'] = function (el) {
  QI.diff = +el.getAttribute('data-v');
  $$('#qiDiff button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
/* 表格（Excel / Word 表格 / 粘贴的 Tab 文本）：表头在前三行里 */
function parseQRows(rows) {
  rows = (rows || []).filter(function (r) {
    return (
      r &&
      r.some(function (c) {
        return String(c || '').trim();
      })
    );
  });
  var hi = -1,
    hd = null;
  for (var k = 0; k < Math.min(3, rows.length); k++) {
    var h0 = rows[k].map(function (x) {
      return String(x || '').replace(/\s/g, '');
    });
    if (
      h0.some(function (x) {
        return /^(题干|题目|试题)$/.test(x);
      })
    ) {
      hi = k;
      hd = h0;
      break;
    }
  }
  if (hi < 0) return null;
  var col = function (re) {
    for (var i = 0; i < hd.length; i++) if (re.test(hd[i])) return i;
    return -1;
  };
  var cStem = col(/^(题干|题目|试题)$/),
    cType = col(/^题型$/),
    cAns = col(/^(答案|正确答案|参考答案)$/),
    cAna = col(/^(解析|分析|评分要点|答案解析)$/),
    cKp = col(/^(知识点|考点)$/),
    cDiff = col(/^难度$/),
    cScore = col(/^(分值|分数|满分)$/),
    cOpts = col(/^选项$/);
  var cO = [];
  hd.forEach(function (x, i) {
    if (/^选项?[A-H]$/.test(x)) cO.push(i);
  });
  return rows
    .slice(hi + 1)
    .map(function (r) {
      var g = function (i) {
        return i >= 0 ? String(r[i] === undefined || r[i] === null ? '' : r[i]).trim() : '';
      };
      var opts = cO.length
        ? cO.map(g).filter(Boolean)
        : cOpts >= 0
          ? g(cOpts)
              .split(/[|｜\n]/)
              .map(function (x) {
                return x.replace(/^[A-H]\s*[.．、:：)）]\s*/, '').trim();
              })
              .filter(Boolean)
          : [];
      var q = {
        stem: g(cStem),
        opts: opts,
        ans: g(cAns),
        ana: g(cAna),
        kp: g(cKp),
        diff: cDiff >= 0 ? diffOf(g(cDiff)) : 2,
        score: cScore >= 0 ? parseFloat(g(cScore)) || 0 : 0,
      };
      if (!opts.length && q.stem) {
        var cut = q.stem.search(/\s[A]\s*[.．、:：)）]/);
        if (cut > 0) {
          var o2 = splitOpts(q.stem.slice(cut + 1));
          if (o2 && o2.length >= 2) {
            q.opts = o2;
            q.stem = q.stem.slice(0, cut).trim();
          }
        }
      }
      q.type =
        (cType >= 0 && qtByName(g(cType))) || guessType({ opts: q.opts, ans: q.ans || '', stem: q.stem });
      var o = normQ(q);
      if (!q.score) o.score = qtOf(o.type).def;
      return o;
    })
    .filter(function (q) {
      return q.stem;
    });
}
function parseQTable(text) {
  return parseQRows(parseTable(text));
}
/* 文字 → 题目；〔图N〕记号换成挂在题上的配图 */
function qiFromText(text, imgs) {
  var list = (text.indexOf('\t') >= 0 && parseQTable(text)) || parseQText(text);
  if (imgs)
    list.forEach(function (q) {
      var ks = [],
        all = [q.stem, q.ans, q.ana].concat(q.opts).join('\n');
      all.replace(/〔图(\d+)〕/g, function (a, k) {
        if (imgs[k - 1]) ks.push(+k);
        return a;
      });
      var best = 0,
        ba = -1;
      ks.forEach(function (k) {
        var im = imgs[k - 1],
          a = (im.w || 1) * (im.h || 1);
        if (im.url && a > ba) {
          ba = a;
          best = k;
        }
      });
      if (best) {
        q._img = imgs[best - 1].url;
      }
      var fix = function (t) {
        return String(t || '')
          .replace(/〔图(\d+)〕/g, function (a, k) {
            return +k === best ? '' : '〔图〕';
          })
          .replace(/[ \t]{2,}$/gm, '')
          .trim();
      };
      q.stem = fix(q.stem);
      q.ans = fix(q.ans);
      q.ana = fix(q.ana);
      q.opts = q.opts.map(fix);
    });
  return list;
}
function qiAdd(list, note) {
  var base = QI.list.length;
  list.forEach(function (q, i) {
    QI.list.push(q);
    QI.pick[base + i] = 1;
  });
  if (note) QI.notes.push(note);
}
/* 读文件：一个一个来 */
function qiAddFiles(files) {
  files = Array.prototype.slice.call(files || []);
  if (!files.length) return;
  QI.fail = null;
  QI.tab = 'file';
  var texts = [],
    k = 0;
  function next() {
    if (k >= files.length) {
      qiFilesDone(texts);
      return;
    }
    var f = files[k++],
      kind = fileKind(f);
    QI.busy =
      '正在读「' +
      (f.name || '截图') +
      '」' +
      (files.length > 1 ? '（' + k + ' / ' + files.length + '）' : '') +
      '…';
    renderQI();
    var done = function () {
      setTimeout(next, 10);
    };
    if (FILE_MSG[kind] || kind === 'unknown') {
      texts.push({ name: f.name, msg: FILE_MSG[kind] || FILE_MSG.other });
      done();
      return;
    }
    if (kind === 'img') {
      shrinkImage(f, 2000, 0.86).then(
        function (u) {
          QI.vis.push({ name: f.name || '截图', url: u, st: 'wait' });
          done();
        },
        function (e) {
          texts.push({ name: f.name, msg: e.message });
          done();
        },
      );
      return;
    }
    readU8(f)
      .then(function (u8) {
        if (kind === 'txt') {
          var t = decodeText(u8);
          texts.push({ name: f.name, list: qiFromText(t), text: t });
          return;
        }
        if (kind === 'xlsx') {
          var rows = xlsxRows(u8),
            l = parseQRows(rows),
            t2 = rows
              .map(function (r) {
                return r
                  .filter(function (c) {
                    return String(c).trim();
                  })
                  .join('  ');
              })
              .join('\n');
          texts.push({ name: f.name, list: l || parseQText(t2), text: t2 });
          return;
        }
        if (kind === 'docx') {
          if (u8[0] === 0xd0 && u8[1] === 0xcf) {
            texts.push({ name: f.name, msg: FILE_MSG.enc });
            return;
          }
          var ex = docxExtract(u8);
          return Promise.all(
            ex.imgs.map(function (im) {
              return docxImgData(ex.zip, im).then(function (u) {
                im.url = u;
              });
            }),
          ).then(function () {
            var l2 = [];
            ex.banks.forEach(function (rows) {
              l2 = l2.concat(parseQRows(rows) || []);
            });
            l2 = l2.concat(qiFromText(ex.text, ex.imgs));
            var w = ex.warn,
              nt = [];
            if (w.eq)
              nt.push(
                '「' +
                  f.name +
                  '」里有 ' +
                  w.eq +
                  ' 个公式已经转好（简单的写成 x²、h₀，分数、根号这类显示成公式），请顺手看一眼有没有转错。',
              );
            if (w.mathImg || w.wmf || w.eqFail)
              nt.push(
                '「' +
                  f.name +
                  '」里有 ' +
                  (w.mathImg + w.wmf + w.eqFail) +
                  ' 处公式是图片或读不出的格式，标成了〔公式〕。',
              );
            texts.push({ name: f.name, list: l2, text: ex.text, note: nt.join('') });
          });
        }
        if (kind === 'pdf') {
          var pdf = PDF.open(u8);
          if (
            pdf.enc &&
            !pdf.pages.some(function (p) {
              return p.ok;
            })
          ) {
            texts.push({
              name: f.name,
              msg:
                '「' +
                esc(f.name) +
                '」设了权限保护，读不出文字。可以用浏览器或 WPS 打开它，选「打印」→「另存为 PDF」，再上传新存的文件；或者截图上传。',
            });
            return;
          }
          var tx = pdf.pages
              .filter(function (p) {
                return p.ok;
              })
              .map(function (p) {
                return p.text;
              })
              .join('\n'),
            scan = pdf.pages.filter(function (p) {
              return !p.ok && p.img;
            });
          if (tx.trim()) texts.push({ name: f.name, list: qiFromText(tx), text: tx });
          if (!scan.length) {
            if (!tx.trim())
              texts.push({
                name: f.name,
                msg: '「' + esc(f.name) + '」里没读出文字，也没找到扫描图片。可以截图后上传。',
              });
            return;
          }
          var pk = 0;
          return (function pg() {
            if (pk >= scan.length) return Promise.resolve();
            var p = scan[pk++];
            QI.busy = '正在取「' + f.name + '」的第 ' + (p.i + 1) + ' 页…';
            renderQI();
            return PDF.pageImage(pdf, p, 2000)
              .then(
                function (u) {
                  QI.vis.push({ name: f.name + ' 第 ' + (p.i + 1) + ' 页', url: u, st: 'wait' });
                },
                function (e) {
                  texts.push({
                    name: f.name,
                    msg: '「' + esc(f.name) + '」第 ' + (p.i + 1) + ' 页：' + esc(e.message),
                  });
                },
              )
              .then(pg);
          })();
        }
      })
      .catch(function (e) {
        var m = String((e && e.message) || e);
        texts.push({
          name: f.name,
          msg:
            m === 'zip' || m === 'nodoc'
              ? '「' + esc(f.name) + '」打不开，可能文件坏了或者加了密码。'
              : '「' + esc(f.name) + '」读的时候出错了：' + esc(m),
        });
      })
      .then(done);
  }
  next();
}
function qiFilesDone(res) {
  QI.busy = '';
  var got = 0,
    msgs = [],
    txt = [];
  res.forEach(function (r) {
    if (r.msg) {
      msgs.push(r.msg);
      return;
    }
    if (r.list && r.list.length) {
      qiAdd(r.list, r.note);
      got += r.list.length;
    } else if (r.text && r.text.trim()) {
      txt.push(r.text);
      msgs.push('「' + esc(r.name) + '」读出了文字，但没认出题号（题目要有「1.」「2.」这样的编号）。');
    }
  });
  if (got && msgs.length)
    QI.notes = QI.notes.concat(
      msgs.map(function (m) {
        return m.replace(/<[^>]+>/g, '');
      }),
    );
  if (!got && !QI.vis.length) QI.fail = { msg: msgs.join('<br>') || '没读出题目。', text: txt.join('\n\n') };
  renderQI();
}
/* ---------- 扫描件 / 照片：交给能看图的 AI ---------- */
function qiVisPrompt() {
  return (
    '图片是' +
    qLevel() +
    ownName() +
    '试卷或练习的一页（扫描件或照片）。请把这一页上的题目一道一道整理出来：\n' +
    '1. 题干和选项照原文抄，不要改写，不要漏题，也不要自己加题；大题里的小问合在一道题里。\n' +
    '2. 页面上印了答案的照抄；没有答案的，请你给出正确答案，并在 analysis 的开头写「（AI 解答）」。\n' +
    '3. 题目配了图形或表格的，在题干最后写「（附图）」。\n' +
    '4. 看不清的字用 □ 代替。不要抄页眉、页脚、学校名称、考生信息和手写的作答。\n\n' +
    Q_JSON_SPEC
  );
}
function qiVisHTML(inline) {
  var ready = AIC.ready(),
    run = QI.run && !QI.run.stop,
    h =
      '<div class="qi-vis"><div class="qi-vis-h d-flex align-items-center gap-2">' +
      ICON.img +
      '<b>' +
      QI.vis.length +
      ' 张图片 / 扫描页</b><span class="muted">要用能看图的 AI 识别出题目</span></div><div class="qm-thumbs d-flex flex-wrap">' +
      QI.vis
        .map(function (x, k) {
          return (
            '<div class="qm-th st-' +
            x.st +
            '" title="' +
            esc(x.msg || x.name) +
            '"><img src="' +
            x.url +
            '" alt="" data-act="qi-vis-view" data-k="' +
            k +
            '"><span class="qm-st text-center text-nowrap">' +
            {
              wait: '待识别',
              run: '<span class="spin"></span>识别中',
              ok: '认出 ' + (x.n || 0) + ' 道',
              err: '出错',
            }[x.st] +
            '</span>' +
            (run
              ? ''
              : '<button class="qm-x rounded-circle d-grid" data-act="qi-vis-rm" data-k="' +
                k +
                '" aria-label="去掉">' +
                ICON.x +
                '</button>') +
            '</div>'
          );
        })
        .join('') +
      '</div>';
  if (run) h += '<div class="qg-run mt-2"><span class="spin"></span>' + esc(QI.run.msg || '') + '</div>';
  else if (!ready && !QAI.prompt)
    h += '<div class="mt-3">' + aiGateHTML('识别图片和扫描件', true, 'qi') + '</div>';
  else if (!ready)
    h +=
      '<div class="qg-steps d-flex flex-column mt-3"><div><b>1</b>复制下面的提示词，打开豆包、通义、Kimi 等能看图的 AI（网页版或 App）</div><div><b>2</b>把这些图片（扫描版 PDF 可以直接发文件）和提示词一起发过去</div><div><b>3</b>把 AI 的回复粘贴到下面，点「识别题目」</div></div><div class="prompt-box" style="max-height:120px">' +
      esc(qiVisPrompt()) +
      '</div><textarea class="form-control" id="qiVisPaste" style="min-height:90px;margin-top:8px" placeholder="把 AI 回复的内容（以 [ 开头的那一段）粘贴到这里"></textarea>';
  if (QI.err) h += '<div class="msg-err mt-2">' + esc(QI.err) + '</div>';
  if (inline)
    h +=
      '<div class="d-flex gap-2 justify-content-end" style="margin-top:10px">' +
      qiVisFoot(true) +
      '</div>';
  return h + '</div>';
}
function qiVisFoot(inline) {
  var run = QI.run && !QI.run.stop,
    ready = AIC.ready(),
    f =
      '<button class="btn btn-ghost' +
      (inline ? ' btn-sm' : '') +
      '" data-act="qi-vis-clear" style="margin-right:auto"' +
      (run ? ' disabled' : '') +
      '>' +
      (inline ? '不要这些图片' : '换别的文件') +
      '</button>';
  if (inline)
    return (
      f +
      (run
        ? '<button class="btn btn-sm btn-light" data-act="qi-vis-stop">停止</button>'
        : ready
          ? '<button class="btn btn-sm btn-primary" data-act="qi-vis-go">' +
            ICON.spark +
            '让 AI 识别（' +
            QI.vis.filter(function (x) {
              return x.st !== 'ok';
            }).length +
            ' 张）</button>'
          : QAI.prompt
            ? '<button class="btn btn-sm btn-light" data-act="qi-vis-copy">' +
              ICON.copy +
              '复制提示词</button><button class="btn btn-sm btn-primary" data-act="qi-vis-parse">识别题目</button>'
            : '')
    );
  if (run) return f + '<button class="btn btn-light" data-act="qi-vis-stop">停止</button>';
  if (ready)
    return (
      f +
      '<button class="btn btn-primary" data-act="qi-vis-go">' +
      ICON.spark +
      '让 AI 识别（' +
      QI.vis.filter(function (x) {
        return x.st !== 'ok';
      }).length +
      ' 张）</button>'
    );
  if (QAI.prompt)
    return (
      f +
      '<button class="btn btn-light" data-act="go" data-page="settings" data-sec="ai">配置 API，直接识别</button><button class="btn btn-light" data-act="qi-vis-copy">' +
      ICON.copy +
      '复制提示词</button><button class="btn btn-primary" data-act="qi-vis-parse">识别题目</button>'
    );
  return f + '<button class="btn btn-light" data-act="modal-close">取消</button>';
}
UI.act['qi-vis-view'] = function (el) {
  var x = QI.vis[+el.getAttribute('data-k')];
  UI.lightbox(x.url, x.name);
};
UI.act['qi-vis-rm'] = function (el) {
  QI.vis.splice(+el.getAttribute('data-k'), 1);
  renderQI();
};
UI.act['qi-vis-clear'] = function () {
  QI.vis = [];
  QI.err = '';
  renderQI();
};
UI.act['qi-vis-stop'] = function () {
  if (QI.run) {
    QI.run.stop = true;
    (QI.run.ctrls || []).forEach(function (c) {
      try {
        c.abort();
      } catch (e) {}
    });
  }
  QI.vis.forEach(function (x) {
    if (x.st === 'run') x.st = 'wait';
  });
  QI.run = null;
  renderQI();
};
UI.act['qi-vis-copy'] = function () {
  copyText(qiVisPrompt());
};
UI.act['qi-vis-parse'] = function () {
  var t = ($('#qiVisPaste') || {}).value || '';
  if (!t.trim()) {
    UI.toast('先把 AI 的回复粘贴进来');
    return;
  }
  var list = qiTakeJSON(t);
  if (!list.length) {
    QI.err = '没认出题目，请把 AI 回复的 JSON 整段粘贴进来。';
    renderQI();
    return;
  }
  QI.err = '';
  QI.vis = [];
  qiAdd(list);
  renderQI();
};
function qiTakeJSON(txt, src) {
  var arr = aiList(parseAIJSON(txt));
  return arr
    .map(function (x) {
      var q = aiToQ(x, { sub: ownName(), kp: [], diff: 2 });
      if (q) {
        q.src = src || '';
        if (!q.score) q.score = qtOf(q.type).def;
      }
      return q;
    })
    .filter(Boolean);
}
UI.act['qi-vis-go'] = function () {
  if (!AIC.ready()) return;
  var todo = QI.vis.filter(function (x) {
    return x.st !== 'ok';
  });
  if (!todo.length) return;
  var run = (QI.run = { stop: false, ctrls: [], msg: '', ok: 0, n: 0 }),
    qi = 0,
    text = qiVisPrompt();
  QI.err = '';
  function next() {
    if (run.stop) return Promise.resolve();
    var x = todo[qi++];
    if (!x) return Promise.resolve();
    x.st = 'run';
    run.msg = '正在识别第 ' + Math.min(qi, todo.length) + ' / ' + todo.length + ' 张，一张一般要 20–60 秒…';
    renderQI();
    var ctrl = window.AbortController ? new AbortController() : null;
    if (ctrl) run.ctrls.push(ctrl);
    return AIC.ask({
      messages: AIC.visionMsgs(text, [x.url]),
      signal: ctrl ? ctrl.signal : null,
      max: 8000,
      model: AIC.vmodel(),
      temp: 0.1,
      think: false,
      tries: 3,
      check: function (txt) {
        var l = qiTakeJSON(txt);
        return l.length ? l : null;
      },
      onRetry: function (n) {
        if (!run.stop) {
          run.msg = '第 ' + qi + ' 张没识别好，自动重试（' + n + '）…';
          renderQI();
        }
      },
    })
      .then(
        function (o) {
          if (run.stop) return;
          var l = o.val;
          x.n = l.length;
          x.list = l;
          x.st = 'ok';
          run.ok++;
        },
        function (e) {
          if (run.stop) return;
          x.st = 'err';
          x.msg = (e && e.message) || '出错了';
          if (e && (e.status === 401 || e.status === 403 || e.status === 404 || e.status === 402)) {
            run.stop = true;
            QI.err = e.message + '\n识别图片要用能看图的模型，到「设置 → AI 设置」检查「识图模型」。';
          } else if (e && e.status === 400)
            QI.err =
              '模型返回了错误：' +
              (e.message || '') +
              '。可能是这个模型不能看图，到「设置 → AI 设置」换一个识图模型试试。';
        },
      )
      .then(next);
  }
  var ws = [];
  for (var w = 0; w < Math.min(qmConc(), todo.length); w++) ws.push(next());
  Promise.all(ws).then(function () {
    if (QI.run !== run) return;
    QI.run = null;
    QI.vis.forEach(function (x) {
      if (x.st === 'run') x.st = 'wait';
    });
    var ok = QI.vis.filter(function (x) {
      return x.st === 'ok';
    });
    ok.forEach(function (x) {
      qiAdd(x.list);
    });
    QI.vis = QI.vis.filter(function (x) {
      return x.st !== 'ok';
    });
    renderQI();
    if (!ok.length && !QI.err)
      UI.toast(
        '没识别出题目，可以再试一次；还不行的话到「设置 → AI 设置」点「测试识图」检查一下识图模型',
        4200,
      );
  });
  renderQI();
};
UI.act['qi-parse'] = function () {
  var t = ($('#qiText') || {}).value || '';
  QI.text = t;
  QI.err = '';
  if (!t.trim()) {
    UI.toast('先把题目粘贴进来');
    return;
  }
  if (QI.tab === 'ai') {
    if (!aiOK()) return;
    UI.closeModal();
    qGenModal({
      title: 'AI 整理题目',
      desc: '把粘贴的内容整理成一道一道的题，原题不改写。',
      base: { sub: ownName(), kp: [], diff: 2 },
      prompt:
        '下面是从试卷或资料里复制出来的' +
        ownName() +
        '题目，格式比较乱。请把它整理成一道一道的题：保留原题的题干、选项和答案，不要改写题目内容，不要自己加题；如果原文里有答案就照抄，没有答案的请你给出正确答案，并在解析开头写「（AI 解答）」；解析可以简要补上；顺便判断每道题的知识点和难度。\n\n【原文】\n' +
        t.slice(0, 12000),
      actions: [
        ['paper', '存入题库并加入组题'],
        ['bank', '存入题库'],
      ],
      onDone: function (list, a) {
        list.forEach(function (q) {
          q.src = '导入 ' + fmtMD(todayStr());
        });
        qvDone(list, a, {});
      },
    });
    return;
  }
  var list = qiFromText(t);
  if (!list.length) {
    QI.err = '没认出题目：题目要有「1.」「2.」这样的题号。格式比较乱的话，可以切到「让 AI 整理」。';
    renderQI();
    return;
  }
  qiAdd(list);
  renderQI();
};
UI.act['qi-go'] = function () {
  var kp = splitKp(($('#qiKp') || {}).value || ''),
    src = (($('#qiSrc') || {}).value || '').trim(),
    list = QI.list.filter(function (q, i) {
      return QI.pick[i];
    });
  list.forEach(function (q) {
    if (!q.kp.length && kp.length) q.kp = kp.slice();
    if (QI.diff) q.diff = QI.diff;
    q.src = src;
    if (q._img) {
      var id = uid('qi');
      IMG.put(id, q._img);
      q.img = id;
      delete q._img;
    }
  });
  var n = saveToBank(list, src);
  UI.closeModal();
  UI.toast('已导入 ' + n + ' 道题');
  if (UI.page === 'qbank') UI.go('qbank');
};

export {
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
  PRINT_CSS,
  optCols,
  pStem,
  pImg,
  qShort,
  QI_ACCEPT,
  parseQRows,
  pOpts,
  printDoc,
  QB,
};
