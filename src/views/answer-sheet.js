import { records as collections } from '../stores/collections.js';
import { UI, ICON, copyText } from '../components/shell.js';
import { curCls, studentsOf, clsById, stuById } from '../stores/classes.js';
import {
  paperById,
  normQ,
  qtOf,
  splitKp,
  isObj,
  QT,
  scoreText,
  applyScore,
  normLetters,
  normJudge,
  rowParts,
  clearParts,
  scoreA,
  normPaper,
  qtByName,
  ensureMark,
  rowTotal,
  paperTotal,
  qtName,
  qParts,
  markOf,
  setPartScore,
} from '../stores/questions.js';
import { QM, qmNum, qmConc, renderQmMain, qmRefreshList, qmCellCls } from './grading.js';
import { deepClone, fmtNum, round1, sum, $, esc, todayStr, clamp } from '../utils/common.js';
import { S, save } from '../stores/session.js';
import { QI_ACCEPT, qShort, saveToBank, parseQRows, qLevel, aiGateHTML } from './questions.js';
import { mxPrevAll, mxBtn } from '../components/formula.js';
import { mathPlain, mathHTML } from '../utils/math.js';
import { ownName } from '../stores/homeroom.js';
import { fileKind, FILE_MSG, readU8, decodeText, xlsxRows, docxExtract } from '../services/office.js';
import { shrinkImage } from '../services/images.js';
import {
  parseKeyRows,
  parseQText,
  looksLikePaper,
  parseKeyText,
  aiList,
  parseAIJSON,
} from '../services/question-parser.js';
import { PDF } from '../services/pdf.js';
import { AIC } from '../services/assistant.js';
import { QAI } from './questions-state.js';
/* ---------- 答案卡：外面的卷子（学校统一卷、练习册）——上传参考答案自动识别，或者按段填；逐题核对后保存 ---------- */
var QK = null;
UI.act['qm-key-new'] = function () {
  var c = curCls();
  QK = {
    title: '',
    cids: c ? [c.id] : [],
    view: 'seg',
    items: [],
    busy: '',
    err: '',
    notes: [],
    vis: [],
    run: null,
    edit: '',
    segs: [
      { from: 1, to: 10, type: 'choice', score: 3, ans: '', kp: '' },
      { from: 11, to: 16, type: 'blank', score: 3, ans: '', kp: '' },
      { from: 17, to: 22, type: 'answer', score: 8, ans: '', kp: '' },
    ],
  };
  qkOpen();
};
UI.act['qm-key-edit'] = function () {
  var p = paperById(QM.pid);
  QK = {
    title: p.title,
    cids: p.cids.slice(),
    view: 'tbl',
    items: p.items.map(function (q) {
      return deepClone(q);
    }),
    busy: '',
    err: '',
    notes: [],
    vis: [],
    run: null,
    edit: p.id,
    segs: [],
  };
  qkOpen();
};
function qkOpen() {
  UI.modal({
    title: QK.edit ? '改答案卡' : '新建答案卡',
    wide: true,
    cls: 'qk-modal',
    body: '<div id="qkBody"></div>',
    foot: '<div id="qkFoot" style="display:flex;gap:8px;width:100%;justify-content:flex-end;align-items:center"></div>',
    noFocus: !!QK.edit,
    onClose: function () {
      if (QK && QK.run) {
        QK.run.stop = true;
        (QK.run.ctrls || []).forEach(function (c) {
          try {
            c.abort();
          } catch (e) {}
        });
      }
    },
  });
  renderQK();
}
function qkSegItems() {
  var items = [];
  QK.segs.forEach(function (sg) {
    var a = sg.from | 0,
      b = sg.to | 0;
    if (!(a >= 1 && b >= a)) return;
    var ans =
      sg.type === 'choice' || sg.type === 'multi' || sg.type === 'judge'
        ? sg.type === 'multi'
          ? String(sg.ans)
              .split(/[\s,，、;；]+/)
              .filter(Boolean)
          : String(sg.ans)
              .replace(/[\s,，、;；]/g, '')
              .split('')
        : String(sg.ans).split(/[\n;；|｜]+/);
    for (var k = a; k <= b; k++)
      items.push(
        normQ({
          type: sg.type,
          stem: '',
          ans: (ans[k - a] || '').trim(),
          score: +sg.score || qtOf(sg.type).def,
          kp: splitKp(sg.kp),
          qid: '',
        }),
      );
  });
  return items;
}
function qkCur() {
  return QK.view === 'tbl' ? QK.items : qkSegItems();
}
function qkSumText() {
  var it = qkCur(),
    noAns = it.filter(function (q) {
      return isObj(q) && !q.ans;
    }).length;
  return (
    '共 ' +
    it.length +
    ' 题，满分 ' +
    fmtNum(
      round1(
        sum(
          it.map(function (q) {
            return q.score;
          }),
        ),
      ),
    ) +
    ' 分' +
    (noAns && QK.view === 'tbl'
      ? '，<span class="dn">' + noAns + ' 道客观题还没填答案</span>'
      : noAns
        ? '，' + noAns + ' 道客观题还没填答案'
        : '') +
    '。'
  );
}
function qkKeep() {
  var t = $('#qkTitle');
  if (t) QK.title = t.value;
}
function renderQK() {
  var el = $('#qkBody'),
    ft = $('#qkFoot');
  if (!el) return;
  var h =
    '<div class="row2"><div class="field"><label>名称<span class="req">*</span></label><input class="form-control" id="qkTitle" value="' +
    esc(QK.title) +
    '" placeholder="如：期中考试 数学 / 练习册 第 14 章" data-inp="qk-title"' +
    (QK.edit ? '' : ' autofocus') +
    '></div><div class="field"><label>班级</label><div class="chips">' +
    S.classes
      .map(function (c) {
        return (
          '<button type="button" class="' +
          (QK.cids.indexOf(c.id) >= 0 ? 'on' : '') +
          '" data-act="qk-cls" data-c="' +
          c.id +
          '">' +
          esc(c.name) +
          '</button>'
        );
      })
      .join('') +
    '</div></div></div>';
  if (QK.busy) h += '<div class="qg-run"><span class="spin"></span>' + esc(QK.busy) + '</div>';
  else if (QK.vis.length) h += qkVisHTML();
  else if (!QK.edit)
    h +=
      '<div class="qk-up d-flex align-items-center" id="qkDrop"><input type="file" id="qkFile" multiple hidden accept="' +
      QI_ACCEPT +
      '" data-chg="qk-files">' +
      ICON.up +
      '<div class="grow"><b>有参考答案的文件？传上来自动识别</b><span>学校发的「参考答案及评分标准」、带答案的试卷都行：Word、PDF、Excel、图片 / 扫描件。题号、题型、分值、答案和评分要点会自动填好，再逐题核对一下。试卷和答案分开的可以一起传。</span></div><label class="btn btn-sm btn-light" for="qkFile">选择文件</label></div>';
  if (QK.err) h += '<div class="msg-err" style="margin:10px 0">' + QK.err + '</div>';
  if (QK.notes.length)
    h +=
      '<div class="muted" style="font-size:12.5px;line-height:1.7;margin:8px 0">' +
      QK.notes.map(esc).join('<br>') +
      '</div>';
  if (QK.view === 'seg') {
    h +=
      '<div class="field"><label>或者一段一段填<span class="muted fw-normal">（第几题到第几题、什么题型、每题几分、答案）</span></label><div class="qk-segs d-flex flex-column align-items-start">' +
      QK.segs
        .map(function (sg, i) {
          var obj = sg.type === 'choice' || sg.type === 'multi' || sg.type === 'judge';
          return (
            '<div class="qk-seg d-flex align-items-center w-100"><span>第</span><input class="form-control num" value="' +
            sg.from +
            '" data-inp="qk-f" data-i="' +
            i +
            '" data-k="from"><span>到</span><input class="form-control num" value="' +
            sg.to +
            '" data-inp="qk-f" data-i="' +
            i +
            '" data-k="to"><span>题</span>' +
            '<select class="form-select" data-chg="qk-type" data-i="' +
            i +
            '">' +
            QT.map(function (t) {
              return (
                '<option value="' +
                t.id +
                '"' +
                (sg.type === t.id ? ' selected' : '') +
                '>' +
                t.t +
                '</option>'
              );
            }).join('') +
            '</select><span>每题</span><input class="form-control num" value="' +
            sg.score +
            '" data-inp="qk-f" data-i="' +
            i +
            '" data-k="score"><span>分</span>' +
            '<input class="form-control grow" value="' +
            esc(sg.ans) +
            '" data-inp="qk-f" data-i="' +
            i +
            '" data-k="ans" placeholder="' +
            (sg.type === 'judge'
              ? '答案，如：对错错对'
              : sg.type === 'multi'
                ? '用空格隔开：AB ACD'
                : obj
                  ? '答案连写：BCADDBACBA'
                  : '答案，用 ; 隔开（选填）') +
            '">' +
            '<input class="form-control" style="width:120px" value="' +
            esc(sg.kp) +
            '" data-inp="qk-f" data-i="' +
            i +
            '" data-k="kp" placeholder="知识点（选填）"><button type="button" class="btn btn-xs btn-ghost" data-act="qk-del" data-i="' +
            i +
            '" aria-label="删除这一段">' +
            ICON.x +
            '</button></div>'
          );
        })
        .join('') +
      '<div class="d-flex gap-2"><button type="button" class="btn btn-xs btn-light" data-act="qk-add">' +
      ICON.plus +
      '再加一段</button><button type="button" class="btn btn-xs btn-ghost" data-act="qk-to-tbl">逐题细改 →</button></div></div></div>';
  } else h += qkTblHTML();
  h +=
    '<div class="muted mt-2" style="font-size:12.5px" id="qkSum">' +
    qkSumText() +
    '填好知识点，错题集就能按知识点统计。</div>';
  el.innerHTML = h;
  mxPrevAll(el);
  var f = '';
  if (QK.vis.length && !QK.busy) f = qkVisFoot();
  else
    f =
      (QK.view === 'tbl' && !QK.edit
        ? '<button class="btn btn-ghost" data-act="qk-to-seg">' + ICON.back + '改回按段填</button>'
        : '') +
      (QK.view === 'tbl' &&
      !QK.edit &&
      QK.items.some(function (q) {
        return q.stem;
      })
        ? '<label class="chk wb-caption"><input type="checkbox" data-chg="qk-bank"' +
          (QK.toBank !== false ? ' checked' : '') +
          '> 有题目的也存进题库（以后能组题、出变式）</label>'
        : '') +
      '<span class="grow"></span>' +
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="qk-save"' +
      (QK.busy ? ' disabled' : '') +
      '>' +
      (QK.edit ? '保存' : '建好，开始批改') +
      '</button>';
  ft.innerHTML = f;
  var z = $('#qkDrop');
  if (z && !z._b) {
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
      qkKeep();
      qkAddFiles(e.dataTransfer.files);
    });
  }
}
function qkTblHTML() {
  return (
    '<div class="tbl-wrap qk-tbl-wrap"><table class="table table-hover qk-tbl"><thead><tr><th style="width:40px">题号</th><th style="width:118px">题型</th><th style="width:62px">分值</th><th>答案</th><th style="width:30%">评分要点 / 解答过程</th><th style="width:118px">知识点</th><th style="width:30px"></th></tr></thead><tbody>' +
    QK.items
      .map(function (q, i) {
        var obj = isObj(q),
          warn = q._miss || (obj && !q.ans);
        return (
          '<tr class="' +
          (warn ? 'warn' : '') +
          '"><td class="num">' +
          (i + 1) +
          '</td><td><select class="form-select" data-chg="qkt" data-i="' +
          i +
          '" data-k="type">' +
          QT.map(function (t) {
            return (
              '<option value="' + t.id + '"' + (q.type === t.id ? ' selected' : '') + '>' + t.t + '</option>'
            );
          }).join('') +
          '</select></td><td><input class="form-control num" value="' +
          scoreText(q) +
          '" data-inp="qkt" data-i="' +
          i +
          '" data-k="score" title="一题几问、每问分值不同的，写成 3+3+4"></td>' +
          '<td><div class="qk-ans d-flex align-items-center"><input class="form-control" id="qkA' +
          i +
          '" value="' +
          esc(q.ans) +
          '" data-inp="qkt" data-i="' +
          i +
          '" data-k="ans" data-mx placeholder="' +
          (q._miss ? '没读到这一题' : obj ? '答案' : '最终答案（选填）') +
          '">' +
          mxBtn('#qkA' + i, '', true) +
          '</div>' +
          (q.stem
            ? '<div class="qk-stem text-nowrap" title="' + esc(mathPlain(q.stem)) + '">' + esc(qShort(q, 46)) + '</div>'
            : '') +
          '</td>' +
          '<td><textarea class="form-control" rows="1" data-inp="qkt" data-i="' +
          i +
          '" data-k="ana" data-mx placeholder="' +
          (obj ? '' : '主观题的评分要点，AI 批改时按这个给分') +
          '">' +
          esc(q.ana) +
          '</textarea></td><td><input class="form-control" value="' +
          esc(q.kp.join('，')) +
          '" data-inp="qkt" data-i="' +
          i +
          '" data-k="kp"></td>' +
          '<td><button type="button" class="btn btn-xs btn-ghost" data-act="qkt-del" data-i="' +
          i +
          '" aria-label="删掉这一题">' +
          ICON.x +
          '</button></td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div><div class="mt-2 d-flex gap-2"><button type="button" class="btn btn-xs btn-light" data-act="qkt-add">' +
    ICON.plus +
    '在最后加一题</button>' +
    (QK.edit ? '' : '') +
    '</div>'
  );
}
function qkSumRefresh() {
  var el = $('#qkSum');
  if (el) el.innerHTML = qkSumText() + '填好知识点，错题集就能按知识点统计。';
}
UI.inp['qk-title'] = function (el) {
  QK.title = el.value;
};
UI.inp['qk-f'] = function (el) {
  var sg = QK.segs[+el.getAttribute('data-i')],
    k = el.getAttribute('data-k');
  sg[k] = k === 'ans' || k === 'kp' ? el.value : parseFloat(el.value) || 0;
  qkSumRefresh();
};
UI.chg['qk-type'] = function (el) {
  var sg = QK.segs[+el.getAttribute('data-i')];
  sg.type = el.value;
  sg.score = qtOf(el.value).def;
  qkKeep();
  renderQK();
};
UI.act['qk-cls'] = function (el) {
  var c = el.getAttribute('data-c'),
    i = QK.cids.indexOf(c);
  if (i >= 0) QK.cids.splice(i, 1);
  else QK.cids.push(c);
  el.classList.toggle('on', i < 0);
};
UI.act['qk-add'] = function () {
  var last = QK.segs[QK.segs.length - 1];
  qkKeep();
  QK.segs.push({
    from: last ? (last.to | 0) + 1 : 1,
    to: last ? (last.to | 0) + 5 : 5,
    type: 'answer',
    score: 10,
    ans: '',
    kp: '',
  });
  renderQK();
};
UI.act['qk-del'] = function (el) {
  qkKeep();
  QK.segs.splice(+el.getAttribute('data-i'), 1);
  renderQK();
};
UI.act['qk-to-tbl'] = function () {
  qkKeep();
  QK.items = qkSegItems();
  QK.view = 'tbl';
  renderQK();
};
UI.chg['qk-bank'] = function (el) {
  QK.toBank = el.checked;
};
UI.act['qk-to-seg'] = function () {
  qkKeep();
  QK.view = 'seg';
  QK.items = [];
  QK.notes = [];
  renderQK();
};
UI.inp['qkt'] = function (el) {
  var q = QK.items[+el.getAttribute('data-i')],
    k = el.getAttribute('data-k'),
    v = el.value;
  if (k === 'score') {
    var ok = applyScore(q, v);
    el.classList.toggle('bad', !ok && v.trim() !== '');
    qkSumRefresh();
  } else if (k === 'kp') q.kp = splitKp(v);
  else if (k === 'ana') q.ana = v;
  else {
    q.ans = v.trim();
    delete q._miss;
    el.closest('tr').classList.toggle('warn', isObj(q) && !q.ans);
  }
};
UI.chg['qkt'] = function (el) {
  var q = QK.items[+el.getAttribute('data-i')];
  q.type = el.value;
  if (q.type === 'choice' || q.type === 'multi') q.ans = normLetters(q.ans) || q.ans;
  if (q.type === 'judge') q.ans = normJudge(q.ans);
  qkKeep();
  renderQK();
};
UI.act['qkt-del'] = function (el) {
  qkKeep();
  QK.items.splice(+el.getAttribute('data-i'), 1);
  renderQK();
};
UI.act['qkt-add'] = function () {
  qkKeep();
  var last = QK.items[QK.items.length - 1];
  QK.items.push(
    normQ({ type: last ? last.type : 'answer', score: last ? last.score : 10, stem: '', ans: '', qid: '' }),
  );
  renderQK();
  var w = $('.qk-tbl-wrap');
  if (w) w.scrollTop = w.scrollHeight;
};
UI.act['qk-save'] = function () {
  qkKeep();
  var title = (QK.title || '').trim(),
    items = qkCur().map(function (q) {
      var x = normQ(q);
      x.qid = q.qid || '';
      if (q.id) x.id = q.id;
      if (x.type === 'choice' || x.type === 'multi') x.ans = normLetters(x.ans) || x.ans;
      if (x.type === 'judge') x.ans = normJudge(x.ans);
      return x;
    });
  if (!title) {
    $('#qkTitle').focus();
    UI.toast('写个名称');
    return;
  }
  if (!items.length) {
    UI.toast('至少要有一道题');
    return;
  }
  if (!QK.cids.length) {
    UI.toast('选一下班级');
    return;
  }
  var p = QK.edit ? paperById(QK.edit) : null;
  if (p) {
    if (p.items.length !== items.length)
      UI.toast('题数变了，已经批的分数会按题号对应，多出来的题需要补批', 3200);
    p.title = title;
    p.cids = QK.cids.slice();
    p.items = items;
    S.marks.forEach(function (m) {
      if (m.pid !== p.id) return;
      Object.keys(m.rows).forEach(function (sid) {
        var r = m.rows[sid];
        p.items.forEach(function (q, i) {
          if (r.p && r.p[i] && !rowParts(q, r, i)) clearParts(r, i);
          if (isObj(q) && r.a[i]) {
            var g = scoreA(p, q, r.a[i]);
            if (g !== null) r.g[i] = g;
          } else if (typeof r.g[i] === 'number' && r.g[i] > q.score) r.g[i] = q.score;
        });
        r.g.length = Math.min(r.g.length, p.items.length);
        r.a.length = Math.min(r.a.length, p.items.length);
      });
    });
  } else {
    var nb = 0;
    if (QK.view === 'tbl' && QK.toBank !== false) {
      var ws = items.filter(function (q) {
        return q.stem;
      });
      if (ws.length) nb = saveToBank(ws, title);
    }
    p = normPaper({
      title: title,
      kind: 'exam',
      key: true,
      sub: ownName(),
      cids: QK.cids.slice(),
      items: items,
      date: todayStr(),
    });
    collections.papers.add(p);
    if (nb)
      setTimeout(function () {
        UI.toast('答案卡建好了，' + nb + ' 道题也存进了题库');
      }, 400);
  }
  p.ut = Date.now();
  save();
  QK = null;
  UI.closeModal();
  QM.pid = p.id;
  if (p.cids.indexOf(QM.cid) < 0) QM.cid = p.cids[0];
  if (!QK) {
  }
  UI.go('qmark');
};
/* 上传参考答案 / 试卷：文字直接解析，扫描件和照片交给 AI */
UI.chg['qk-files'] = function (el) {
  var fs = Array.prototype.slice.call(el.files || []);
  el.value = '';
  qkKeep();
  qkAddFiles(fs);
};
function qkAddFiles(files) {
  files = Array.prototype.slice.call(files || []);
  if (!files.length) return;
  QK.err = '';
  var texts = [],
    msgs = [],
    direct = { papers: [], keys: [] },
    k = 0;
  function next() {
    if (k >= files.length) {
      qkFilesDone(texts, msgs, direct);
      return;
    }
    var f = files[k++],
      kind = fileKind(f);
    QK.busy = '正在读「' + (f.name || '截图') + '」…';
    renderQK();
    var done = function () {
      setTimeout(next, 10);
    };
    if (FILE_MSG[kind] || kind === 'unknown') {
      msgs.push(FILE_MSG[kind] || FILE_MSG.other);
      done();
      return;
    }
    if (kind === 'img') {
      shrinkImage(f, 2000, 0.86)
        .then(
          function (u) {
            QK.vis.push({ name: f.name || '截图', url: u, st: 'wait' });
          },
          function (e) {
            msgs.push(e.message);
          },
        )
        .then(done);
      return;
    }
    readU8(f)
      .then(function (u8) {
        if (kind === 'txt') {
          texts.push(decodeText(u8));
          return;
        }
        if (kind === 'xlsx') {
          var rows = xlsxRows(u8),
            kr = parseKeyRows(rows),
            qr = kr ? null : parseQRows(rows);
          if (kr) direct.keys.push(kr);
          else if (qr && qr.length)
            direct.papers.push(
              qr.map(function (q, i) {
                q.no = i + 1;
                return q;
              }),
            );
          else
            texts.push(
              rows
                .map(function (r) {
                  return r
                    .map(function (c) {
                      return String(c).trim();
                    })
                    .join('\t');
                })
                .join('\n'),
            );
          return;
        }
        if (kind === 'docx') {
          var ex = docxExtract(u8);
          texts.push(ex.text);
          return;
        }
        if (kind === 'pdf') {
          var pdf = PDF.open(u8),
            tx = pdf.pages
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
          if (tx.trim()) texts.push(tx);
          if (pdf.enc && !tx.trim()) {
            msgs.push(
              '「' +
                f.name +
                '」设了权限保护，读不出文字。可以用浏览器打开它「打印」→「另存为 PDF」再上传，或者截图上传。',
            );
            return;
          }
          var pk = 0;
          return (function pg() {
            if (pk >= scan.length) return Promise.resolve();
            var p = scan[pk++];
            QK.busy = '正在取「' + f.name + '」的第 ' + (p.i + 1) + ' 页…';
            renderQK();
            return PDF.pageImage(pdf, p, 2000)
              .then(
                function (u) {
                  QK.vis.push({ name: f.name + ' 第 ' + (p.i + 1) + ' 页', url: u, st: 'wait' });
                },
                function (e) {
                  msgs.push(f.name + '：' + e.message);
                },
              )
              .then(pg);
          })();
        }
      })
      .catch(function (e) {
        msgs.push('「' + f.name + '」读的时候出错了：' + ((e && e.message) || e));
      })
      .then(done);
  }
  next();
}
/* 合并：试卷给题干、题型、分值；答案给答案、评分要点；按题号对上 */
function qkMerge(papers, keys) {
  var byN = {},
    max = 0;
  papers.forEach(function (list) {
    list.forEach(function (q) {
      var n = q.no || 0;
      if (!n) return;
      byN[n] = byN[n] || {};
      byN[n].p = q;
      max = Math.max(max, n);
    });
  });
  keys.forEach(function (list) {
    list.forEach(function (k) {
      if (k.miss) return;
      byN[k.n] = byN[k.n] || {};
      if (!byN[k.n].k || !byN[k.n].k.ans) byN[k.n].k = k;
      max = Math.max(max, k.n);
    });
  });
  var out = [],
    prev = null;
  for (var n = 1; n <= max; n++) {
    var e = byN[n] || {},
      pq = e.p,
      kq = e.k,
      q;
    if (pq) {
      q = normQ(deepClone(pq));
      q.qid = '';
      if (kq) {
        if (kq.ans) q.ans = kq.ans;
        if (kq.ana) q.ana = kq.ana;
        if (kq.score && !(q.score && q.score !== qtOf(q.type).def)) q.score = kq.score;
      }
    } else if (kq)
      q = normQ({
        type: kq.type,
        stem: '',
        ans: kq.ans,
        ana: kq.ana,
        score: kq.score,
        kp: kq.kp || [],
        qid: '',
      });
    else {
      q = normQ({
        type: prev ? prev.type : 'answer',
        stem: '',
        ans: '',
        score: prev ? prev.score : 0,
        qid: '',
      });
      q._miss = 1;
    }
    if (q.type === 'choice' || q.type === 'multi') {
      var L = normLetters(q.ans);
      if (L) q.ans = L;
    }
    if (!isObj(q) && !q.ans && q.ana && q.ana.length < 30 && !/\n/.test(q.ana)) {
      q.ans = q.ana;
      q.ana = '';
    }
    out.push(q);
    prev = q;
  }
  return out;
}
function qkFilesDone(texts, msgs, direct) {
  QK.busy = '';
  var papers = direct ? direct.papers.slice() : [],
    keys = direct ? direct.keys.slice() : [];
  texts.forEach(function (t) {
    var qs = parseQText(t, true);
    if (looksLikePaper(qs)) {
      papers.push(qs);
      var ki = t.search(/\n\s*【?(参考)?答案(及评分标准|与评分标准|与解析|及解析|解析)?】?\s*\n/);
      if (ki >= 0) keys.push(parseKeyText(t.slice(ki)));
    } else keys.push(parseKeyText(t));
  });
  var items = qkMerge(papers, keys);
  if (items.length) {
    QK.items = items;
    QK.view = 'tbl';
    var miss = items.filter(function (q) {
        return q._miss;
      }).length,
      noA = items.filter(function (q) {
        return isObj(q) && !q.ans;
      }).length;
    QK.notes = [
      '认出 ' +
        items.length +
        ' 道题' +
        (papers.length ? '（题干来自试卷）' : '') +
        '，满分 ' +
        fmtNum(
          round1(
            sum(
              items.map(function (q) {
                return q.score;
              }),
            ),
          ),
        ) +
        ' 分。请对一下题号、分值和答案，和试卷上的满分对得上就行。' +
        (miss ? '有 ' + miss + ' 道没读到（标黄的），请补上。' : '') +
        (noA ? noA + ' 道客观题没有答案。' : ''),
    ];
  }
  if (msgs.length) QK.err = msgs.map(esc).join('<br>');
  else if (!items.length && !QK.vis.length)
    QK.err =
      '没认出题号和答案。参考答案要写成「1．B　2．C」「1-5 BCADB」或者「17．（8 分）解：……」这样；也可以截图上传，交给 AI 识别。';
  renderQK();
}
function qkVisPrompt() {
  return (
    '图片是一份' +
    qLevel() +
    ownName() +
    '考试的「参考答案及评分标准」（也可能是带答案的试卷，或者学生用的答题卡样张）。请整理出每道题的标准答案：\n' +
    '1. 按题号从小到大，一题一个对象：{"n": 题号, "type": "选择题/多选题/判断题/填空题/计算题/解答题/作文……", "score": 这题的满分（数字，看大题标题里的「每小题 x 分」或者题号后面的「（x 分）」）, "answer": "标准答案：选择题给字母，判断题给对或错，填空题几个空用；隔开，主观题写最终结果", "points": "主观题的解答过程和评分要点，按步骤写清每步几分"}\n' +
    '2. 大题里的小问合在一道题里，分值加起来。\n3. 照图片原文抄，不要自己解题；图片上没有的题不要编。\n4. 答案和分值分开写：answer 里只写答案，不要带「（3 分）」这样的分值。数学式用普通文字和符号（x²、√2、3/4），不要用 LaTeX。\n只输出一个 JSON 数组，不要任何解释。'
  );
}
function qkVisHTML() {
  var run = QK.run && !QK.run.stop,
    ready = AIC.ready(),
    h =
      '<div class="qi-vis"><div class="qi-vis-h d-flex align-items-center gap-2">' +
      ICON.img +
      '<b>' +
      QK.vis.length +
      ' 张图片 / 扫描页</b><span class="muted">要用能看图的 AI 认出答案</span></div><div class="qm-thumbs d-flex flex-wrap">' +
      QK.vis
        .map(function (x, k) {
          return (
            '<div class="qm-th st-' +
            x.st +
            '" title="' +
            esc(x.msg || x.name) +
            '"><img src="' +
            x.url +
            '" alt="" data-act="qk-vis-view" data-k="' +
            k +
            '"><span class="qm-st text-center text-nowrap">' +
            {
              wait: '待识别',
              run: '<span class="spin"></span>识别中',
              ok: '认出 ' + (x.n || 0) + ' 题',
              err: '出错',
            }[x.st] +
            '</span>' +
            (run
              ? ''
              : '<button class="qm-x rounded-circle d-grid" data-act="qk-vis-rm" data-k="' +
                k +
                '" aria-label="去掉">' +
                ICON.x +
                '</button>') +
            '</div>'
          );
        })
        .join('') +
      '</div>';
  if (run) h += '<div class="qg-run mt-2"><span class="spin"></span>' + esc(QK.run.msg || '') + '</div>';
  else if (!ready && !QAI.prompt)
    h += '<div class="mt-3">' + aiGateHTML('识别图片里的答案', true, 'qk') + '</div>';
  else if (!ready)
    h +=
      '<div class="qg-steps d-flex flex-column mt-3"><div><b>1</b>复制提示词，打开豆包、通义、Kimi 等能看图的 AI</div><div><b>2</b>把这几张图片（或者扫描版 PDF）和提示词一起发过去</div><div><b>3</b>把回复粘贴到下面，点「识别答案」</div></div><div class="prompt-box" style="max-height:110px">' +
      esc(qkVisPrompt()) +
      '</div><textarea class="form-control" id="qkVisPaste" style="min-height:80px;margin-top:8px" placeholder="把 AI 回复的内容（以 [ 开头的那一段）粘贴到这里"></textarea>';
  return h + '</div>';
}
function qkVisFoot() {
  var run = QK.run && !QK.run.stop,
    f =
      '<button class="btn btn-ghost" data-act="qk-vis-clear" style="margin-right:auto"' +
      (run ? ' disabled' : '') +
      '>不用这些图片</button>';
  if (run) return f + '<button class="btn btn-light" data-act="qk-vis-stop">停止</button>';
  if (AIC.ready())
    return (
      f +
      '<button class="btn btn-primary" data-act="qk-vis-go">' +
      ICON.spark +
      '让 AI 识别答案（' +
      QK.vis.length +
      ' 张）</button>'
    );
  if (QAI.prompt)
    return (
      f +
      '<button class="btn btn-light" data-act="qk-vis-copy">' +
      ICON.copy +
      '复制提示词</button><button class="btn btn-primary" data-act="qk-vis-parse">识别答案</button>'
    );
  return f + '<button class="btn btn-light" data-act="modal-close">取消</button>';
}
UI.act['qk-vis-view'] = function (el) {
  var x = QK.vis[+el.getAttribute('data-k')];
  UI.lightbox(x.url, x.name);
};
UI.act['qk-vis-rm'] = function (el) {
  qkKeep();
  QK.vis.splice(+el.getAttribute('data-k'), 1);
  renderQK();
};
UI.act['qk-vis-clear'] = function () {
  qkKeep();
  QK.vis = [];
  renderQK();
};
UI.act['qk-vis-stop'] = function () {
  if (QK.run) {
    QK.run.stop = true;
    (QK.run.ctrls || []).forEach(function (c) {
      try {
        c.abort();
      } catch (e) {}
    });
  }
  QK.vis.forEach(function (x) {
    if (x.st === 'run') x.st = 'wait';
  });
  QK.run = null;
  renderQK();
};
function qkTakeJSON(txt) {
  var arr = aiList(parseAIJSON(txt), ['answers', 'keys', '答案']);
  return arr
    .map(function (x, k) {
      if (!x || typeof x !== 'object') return null;
      var g = function () {
        for (var i = 0; i < arguments.length; i++) {
          var v = x[arguments[i]];
          if (v !== undefined && v !== null && v !== '') return v;
        }
        return '';
      };
      var tp = qtByName(g('type', '题型')) || 'answer',
        ans = g('answer', '答案', 'ans'),
        pts = g('points', '评分要点', 'analysis', '解析');
      if (Array.isArray(ans)) ans = ans.join('；');
      if (Array.isArray(pts)) pts = pts.join('\n');
      ans = String(ans).trim();
      var sc = +g('score', '分值', '满分'),
        tm = ans.match(/\s*[（(]\s*(\d+(?:\.\d+)?)\s*分\s*[)）]\s*$/); // 答案里混进了分值「B（3分）」
      if (tm) {
        ans = ans.slice(0, tm.index).trim();
        if (!sc) sc = +tm[1];
      }
      return {
        n: qmNum(g('n', '题号', 'no')) || k + 1,
        type: tp,
        score: sc || qtOf(tp).def,
        ans: ans,
        ana: String(pts).trim(),
      };
    })
    .filter(Boolean);
}
function qkVisApply(keys) {
  var papers =
    QK.view === 'tbl' &&
    QK.items.some(function (q) {
      return q.stem;
    })
      ? [
          QK.items.map(function (q, i) {
            var x = deepClone(q);
            x.no = i + 1;
            return x;
          }),
        ]
      : [];
  var items = qkMerge(papers, [keys]);
  QK.items = items;
  QK.view = 'tbl';
  QK.notes = [
    '认出 ' +
      items.length +
      ' 道题，满分 ' +
      fmtNum(
        round1(
          sum(
            items.map(function (q) {
              return q.score;
            }),
          ),
        ),
      ) +
      ' 分。AI 认的答案请逐题对一下，特别是主观题的分值。',
  ];
}
UI.act['qk-vis-copy'] = function () {
  copyText(qkVisPrompt());
};
UI.act['qk-vis-parse'] = function () {
  var t = ($('#qkVisPaste') || {}).value || '';
  if (!t.trim()) {
    UI.toast('先把 AI 的回复粘贴进来');
    return;
  }
  var keys = qkTakeJSON(t);
  if (!keys.length) {
    QK.err = '没认出结果，请把 AI 回复的 JSON 整段粘贴进来。';
    renderQK();
    return;
  }
  qkKeep();
  QK.err = '';
  QK.vis = [];
  qkVisApply(keys);
  renderQK();
};
QAI.cont.qk = function () {
  qkKeep();
  renderQK();
};
UI.act['qk-vis-go'] = function () {
  if (!AIC.ready()) return;
  qkKeep();
  var run = (QK.run = { stop: false, ctrls: [], msg: '' }),
    qi = 0,
    keys = [],
    todo = QK.vis.slice(),
    text = qkVisPrompt();
  QK.err = '';
  function next() {
    if (run.stop) return Promise.resolve();
    var x = todo[qi++];
    if (!x) return Promise.resolve();
    x.st = 'run';
    run.msg = '正在识别第 ' + Math.min(qi, todo.length) + ' / ' + todo.length + ' 张…';
    renderQK();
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
        var l = qkTakeJSON(txt);
        return l.length ? l : null;
      },
      onRetry: function (n) {
        if (!run.stop) {
          run.msg = '第 ' + qi + ' 张没认好，自动重试（' + n + '）…';
          renderQK();
        }
      },
    })
      .then(
        function (o) {
          if (run.stop) return;
          var l = o.val;
          x.n = l.length;
          x.st = 'ok';
          keys = keys.concat(l);
        },
        function (e) {
          if (run.stop) return;
          x.st = 'err';
          x.msg = (e && e.message) || '出错了';
          if (e && (e.status === 401 || e.status === 403 || e.status === 404 || e.status === 402)) {
            run.stop = true;
            QK.err = esc(e.message) + '<br>识别图片要用能看图的模型，到「设置 → AI 设置」检查「识图模型」。';
          }
        },
      )
      .then(next);
  }
  var ws = [];
  for (var w = 0; w < Math.min(qmConc(), todo.length); w++) ws.push(next());
  Promise.all(ws).then(function () {
    if (QK.run !== run) return;
    QK.run = null;
    if (keys.length) {
      keys.sort(function (a, b) {
        return a.n - b.n;
      });
      QK.vis = QK.vis.filter(function (x) {
        return x.st !== 'ok';
      });
      qkVisApply(keys);
    }
    renderQK();
  });
  renderQK();
};

/* ---------- 逐份核对：左边看答卷，右边逐题改学生答案和得分，认错人可以改 ---------- */
var QMR = null;
function qmrOrder(p, c, m) {
  var stu = studentsOf(c.id),
    has = function (s) {
      return (
        (m && m.rows[s.id]) ||
        QM.imgs.some(function (x) {
          return x.sid === s.id;
        })
      );
    };
  var l = stu.filter(has);
  return l.length ? l : stu;
}
function qmReview(sid) {
  var p = paperById(QM.pid),
    c = clsById(QM.cid);
  if (!p || !c) return;
  QMR = { sid: sid };
  UI.modal({
    title: '逐份核对',
    wide: true,
    cls: 'qmr-modal',
    body: '<div id="qmrBody"></div>',
    foot: '<div id="qmrFoot" style="display:flex;gap:8px;width:100%;justify-content:flex-end;align-items:center"></div>',
    noFocus: true,
    onClose: function () {
      QMR = null;
      if (UI.page === 'qmark') {
        var sc = $('.page') ? $('.page').scrollTop : 0;
        renderQmMain();
        qmRefreshList();
        if ($('.page')) $('.page').scrollTop = sc;
      }
    },
  });
  renderQMR();
}
function renderQMR() {
  var el = $('#qmrBody'),
    ft = $('#qmrFoot');
  if (!el || !QMR) return;
  var p = paperById(QM.pid),
    c = clsById(QM.cid),
    m = ensureMark(p.id, c.id),
    s = stuById(QMR.sid),
    r = m.rows[QMR.sid],
    imgs = QM.imgs.filter(function (x) {
      return x.sid === QMR.sid;
    });
  var order = qmrOrder(p, c, m),
    k = order.findIndex(function (x) {
      return x.id === QMR.sid;
    }),
    tot = rowTotal(p, r),
    full = paperTotal(p);
  var h =
    '<div class="qmr"><div class="qmr-imgs">' +
    (imgs.length
      ? imgs
          .map(function (x) {
            return (
              '<img src="' + x.url + '" alt="答卷" data-act="qmr-zoom" data-u="' + QM.imgs.indexOf(x) + '">'
            );
          })
          .join('')
      : '<div class="empty" style="padding:40px 16px">' +
        (QM.imgs.length ? '这位同学没有对应的答卷照片' : '答卷照片只在这次批改时保留') +
        '，<br>可以对着纸质答卷改右边的分数。</div>') +
    '</div>';
  h +=
    '<div class="qmr-side d-flex flex-column"><div class="qmr-head d-flex align-items-center gap-2 mb-2"><span class="muted wb-caption">这份答卷是</span><select class="form-select" data-chg="qmr-who" style="height:34px;max-width:170px">' +
    studentsOf(c.id)
      .map(function (x) {
        return (
          '<option value="' +
          x.id +
          '"' +
          (x.id === QMR.sid ? ' selected' : '') +
          '>' +
          esc((x.no ? x.no + ' ' : '') + x.name) +
          (m.rows[x.id] && x.id !== QMR.sid ? ' · 已有分数' : '') +
          '</option>'
        );
      })
      .join('') +
    '</select><span class="grow"></span><div class="qmr-tot"><b class="num">' +
    (tot === null ? '—' : fmtNum(tot)) +
    '</b><small>/ ' +
    fmtNum(full) +
    '</small></div></div>' +
    (r && r.note ? '<div class="qmr-note mb-2 d-flex">' + ICON.spark + esc(r.note) + '</div>' : '') +
    '<div class="qmr-tbl-wrap"><table class="qmr-tbl w-100"><thead><tr><th style="width:34px">题</th><th>标准答案</th><th style="width:36%">学生答案</th><th style="width:96px">得分</th></tr></thead><tbody>' +
    p.items
      .map(function (q, i) {
        var g = r ? r.g[i] : null,
          a = r ? r.a[i] || '' : '',
          obj = isObj(q);
        return (
          '<tr class="' +
          qmCellCls(g, q.score) +
          '"><td class="num">' +
          (i + 1) +
          '</td><td><div class="qmr-key text-nowrap fw-semibold" title="' +
          esc(mathPlain(q.ans || q.ana || '')) +
          '">' +
          (q.ans
            ? mathHTML(q.ans)
            : q.ana
              ? '<span class="qmr-ana fw-normal">' + mathHTML(q.ana.replace(/\s+/g, ' ')) + '</span>'
              : '<span class="muted">没有</span>') +
          '</div><small class="muted">' +
          qtName(q.type) +
          ' · ' +
          fmtNum(q.score) +
          ' 分</small></td>' +
          '<td><input class="form-control" value="' +
          esc(a) +
          '" data-inp="qmr-a" data-i="' +
          i +
          '" placeholder="' +
          (obj ? '改了会自动重新判分' : '') +
          '"></td><td>' +
          (qParts(q)
            ? qmrPartsHTML(q, r, i)
            : '<div class="qmr-g d-flex align-items-center gap-1"><input class="form-control num" value="' +
              (typeof g === 'number' ? fmtNum(g) : '') +
              '" data-inp="qmr-g" data-i="' +
              i +
              '" inputmode="decimal"><span>/ ' +
              fmtNum(q.score) +
              '</span></div>') +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div></div>';
  el.innerHTML = h;
  ft.innerHTML =
    '<span class="muted wb-aside-caption">' +
    (k + 1) +
    ' / ' +
    order.length +
    ' · ' +
    esc(s ? s.name : '') +
    (r && r.rv ? ' · 已核对' : '') +
    '</span><button class="btn btn-light" data-act="qmr-go" data-d="-1"' +
    (k <= 0 ? ' disabled' : '') +
    '>' +
    ICON.back +
    '上一份</button><button class="btn btn-primary" data-act="qmr-go" data-d="1">' +
    (k >= order.length - 1 ? '核对好了' : '核对好了，下一份') +
    '</button>';
}
UI.act['qm-rev'] = function (el) {
  qmReview(el.getAttribute('data-sid'));
};
UI.act['qm-rev-first'] = function () {
  var p = paperById(QM.pid),
    c = clsById(QM.cid),
    m = markOf(p.id, c.id),
    o = qmrOrder(p, c, m);
  if (o.length) qmReview(o[0].id);
};
UI.act['qmr-zoom'] = function (el) {
  var x = QM.imgs[+el.getAttribute('data-u')];
  if (x) UI.lightbox(x.url, x.name);
};
UI.act['qmr-go'] = function (el) {
  var p = paperById(QM.pid),
    c = clsById(QM.cid),
    m = ensureMark(p.id, c.id),
    d = +el.getAttribute('data-d'),
    o = qmrOrder(p, c, m),
    k = o.findIndex(function (x) {
      return x.id === QMR.sid;
    });
  if (d > 0 && m.rows[QMR.sid]) {
    m.rows[QMR.sid].rv = Date.now();
    save();
  }
  var nx = o[k + d];
  if (!nx) {
    if (d > 0) UI.closeModal();
    return;
  }
  QMR.sid = nx.id;
  renderQMR();
  var b = $('.qmr-tbl-wrap');
  if (b) b.scrollTop = 0;
  var im = $('.qmr-imgs');
  if (im) im.scrollTop = 0;
};
function qmrPartsHTML(q, r, i) {
  var a = rowParts(q, r, i),
    g = r ? r.g[i] : null;
  return (
    '<div class="qmr-ps d-flex flex-wrap align-items-center">' +
    q.parts
      .map(function (s, k) {
        var v = a ? a[k] : null;
        return (
          '<label title="第 ' +
          (k + 1) +
          ' 问"><small>(' +
          (k + 1) +
          ')</small><input class="form-control num" value="' +
          (typeof v === 'number' ? fmtNum(v) : '') +
          '" data-inp="qmr-gp" data-i="' +
          i +
          '" data-k="' +
          k +
          '" inputmode="decimal"><span>/' +
          fmtNum(s) +
          '</span></label>'
        );
      })
      .join('') +
    '<div class="qmr-pt text-nowrap">' +
    (typeof g === 'number'
      ? '共 <b>' + fmtNum(g) + '</b>' + (a ? '' : '<small class="muted">（只有总分）</small>')
      : '') +
    ' / ' +
    fmtNum(q.score) +
    '</div></div>'
  );
}
UI.inp['qmr-gp'] = function (el) {
  var p = paperById(QM.pid),
    m = ensureMark(p.id, QM.cid),
    r = qmrRow(p, m),
    i = +el.getAttribute('data-i'),
    k = +el.getAttribute('data-k'),
    q = p.items[i],
    v = el.value.trim(),
    pv = v === '' ? null : parseFloat(v);
  if (pv !== null && isNaN(pv)) return;
  if (!rowParts(q, r, i)) r.g[i] = null;
  setPartScore(q, r, i, k, pv);
  r.at = Date.now();
  m.ut = Date.now();
  var tr = el.closest('tr');
  tr.className = qmCellCls(r.g[i], q.score);
  var pt = tr.querySelector('.qmr-pt');
  if (pt)
    pt.innerHTML =
      (typeof r.g[i] === 'number' ? '共 <b>' + fmtNum(r.g[i]) + '</b>' : '') + ' / ' + fmtNum(q.score);
  save();
  qmrRefreshTot(p, m);
};
function qmrRow(p, m) {
  return m.rows[QMR.sid] || (m.rows[QMR.sid] = { a: [], g: [], src: 'hand', at: Date.now() });
}
function qmrRefreshTot(p, m) {
  var t = $('.qmr-tot b'),
    tot = rowTotal(p, m.rows[QMR.sid]);
  if (t) t.textContent = tot === null ? '—' : fmtNum(tot);
}
UI.inp['qmr-a'] = function (el) {
  var p = paperById(QM.pid),
    m = ensureMark(p.id, QM.cid),
    r = qmrRow(p, m),
    i = +el.getAttribute('data-i'),
    q = p.items[i],
    v = el.value.trim();
  r.a[i] = v;
  r.at = Date.now();
  m.ut = Date.now();
  if (isObj(q)) {
    var g = v ? scoreA(p, q, v) : null;
    if (g !== null || !v) {
      r.g[i] = g;
      var gi = el.closest('tr').querySelector('[data-inp="qmr-g"]');
      if (gi) gi.value = typeof g === 'number' ? fmtNum(g) : '';
      el.closest('tr').className = qmCellCls(g, q.score);
    }
  }
  save();
  qmrRefreshTot(p, m);
};
UI.inp['qmr-g'] = function (el) {
  var p = paperById(QM.pid),
    m = ensureMark(p.id, QM.cid),
    r = qmrRow(p, m),
    i = +el.getAttribute('data-i'),
    q = p.items[i],
    v = el.value.trim(),
    g;
  if (v === '') g = null;
  else {
    g = parseFloat(v);
    if (isNaN(g)) return;
    g = clamp(round1(g), 0, q.score);
  }
  r.g[i] = g;
  r.at = Date.now();
  m.ut = Date.now();
  el.closest('tr').className = qmCellCls(g, q.score);
  save();
  qmrRefreshTot(p, m);
};
/* 认错人了：这份答卷（照片 + 分数）换给另一位同学；那位同学原来有的，换回到这边 */
UI.chg['qmr-who'] = function (el) {
  var p = paperById(QM.pid),
    m = ensureMark(p.id, QM.cid),
    a = QMR.sid,
    b = el.value;
  if (a === b) return;
  var ra = m.rows[a],
    rb = m.rows[b];
  if (ra) m.rows[b] = ra;
  else delete m.rows[b];
  if (rb) m.rows[a] = rb;
  else delete m.rows[a];
  QM.imgs.forEach(function (x) {
    if (x.sid === a) x.sid = '_' + b;
    else if (x.sid === b) x.sid = a;
  });
  QM.imgs.forEach(function (x) {
    if (x.sid === '_' + b) {
      x.sid = b;
      var s2 = stuById(b);
      x.msg = (s2 ? s2.name : '') + ' · ' + fmtNum(rowTotal(p, m.rows[b]) || 0) + ' 分';
    }
  });
  m.ut = Date.now();
  save();
  QMR.sid = b;
  renderQMR();
  var s = stuById(b);
  UI.toast('已改成' + (s ? ' ' + s.name + ' ' : '') + '的答卷' + (rb ? '，原来的分数换给了另一位同学' : ''));
};

export { qmReview };
