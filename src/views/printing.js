import { clamp, fmtNum, esc, $ } from '../utils/common.js';
import { PRINT_CSS, optCols, pStem, pImg } from './questions.js';
import {
  OPT_L,
  paperTotal,
  paperMins,
  paperSecs,
  isObj,
  paperById,
  qtName,
  scoreText,
} from '../stores/questions.js';
import { mathHTML, mathPlain, MX } from '../utils/math.js';
import { S, save } from '../stores/session.js';
import { clsById } from '../stores/classes.js';
import { ownName } from '../stores/homeroom.js';
import { UI, ICON, downloadFile } from '../components/shell.js';
import { IMG } from '../services/images.js';
/* =========================================================
   题目管理 · 打印排版：试卷、答题卡、答案与解析先在这里预览再打印
   纸张（A4 / B5 / A3 两栏 / 8 开两栏）、字号、行距、页边距、标题和考生信息、注意事项；
   答题卡的选择题每行几题、填空横线的长短高低、解答题作答框的高度（可以在预览里直接拖）；
   也能导出 Word（.doc）再自己改。设置跟着这份卷子存
   ========================================================= */
var LAY_SIZES = {
  A4: { w: 210, h: 297, t: 'A4' },
  B5: { w: 182, h: 257, t: 'B5 · 16 开' },
  A3: { w: 420, h: 297, t: 'A3 横向两栏', cols: 2 },
  K8: { w: 368, h: 260, t: '8 开横向两栏', cols: 2 },
};
var LAY_FS = [
  [12, '小五'],
  [14, '五号'],
  [16, '小四'],
  [18.7, '四号'],
];
var PL = null;
function layOf(p) {
  var L = p.lay || {},
    ok = function (v, list, d) {
      return list.indexOf(v) >= 0 ? v : d;
    },
    obj = function (o) {
      var r = {};
      if (o && typeof o === 'object')
        Object.keys(o).forEach(function (k) {
          var v = +o[k];
          if (v >= 5 && v <= 400) r[k] = Math.round(v);
        });
      return r;
    };
  return {
    size: LAY_SIZES[L.size] ? L.size : 'A4',
    fs: ok(
      +L.fs,
      LAY_FS.map(function (x) {
        return x[0];
      }),
      14,
    ),
    lh: ok(+L.lh, [1.5, 1.75, 2], 1.75),
    mg: ok(+L.mg, [10, 15, 20], 15),
    title: typeof L.title === 'string' ? L.title : '',
    sub: typeof L.sub === 'string' ? L.sub : '',
    info: typeof L.info === 'string' ? L.info : '班级 姓名 学号' + (p.kind !== 'hw' ? ' 得分' : ''),
    note: typeof L.note === 'string' ? L.note : '',
    snote:
      typeof L.snote === 'string'
        ? L.snote
        : '请用黑色签字笔作答；选择题在对应字母上打 √ 或涂黑；拍照批改时请把整张答题卡拍全、拍正。',
    showScore: L.showScore !== false,
    optCols: ok(+L.optCols, [0, 1, 2, 4], 0),
    blankW: ok(L.blankW, ['s', 'm', 'l'], 'm'),
    space: clamp(+L.space || 1, 0.3, 3),
    sp: obj(L.sp),
    bubN: ok(+L.bubN, [0, 3, 4, 5, 6], 0),
    bubS: ok(L.bubS, ['s', 'm', 'l'], 'm'),
    blankN: ok(+L.blankN, [1, 2, 3], 2),
    blankH: ok(+L.blankH, [7, 9, 11, 13], 9),
    box: clamp(+L.box || 1, 0.3, 3),
    bx: obj(L.bx),
    ruled: !!L.ruled,
  };
}
/* 作答留白（试卷上）和作答框（答题卡上）的高度，单位 mm：默认按分值算，可以整体放大缩小，也可以一题一题改 */
function spaceDef(q) {
  return clamp(Math.round(q.score * 3.2 + 8), 18, q.type === 'write' ? 138 : 74);
}
function boxDef(q) {
  return clamp(Math.round(q.score * 3.4 + 11), 24, q.type === 'write' ? 160 : 80);
}
function spaceMM(q, L) {
  return L.sp[q.id] || Math.round(spaceDef(q) * L.space);
}
function boxMM(q, L) {
  return L.bx[q.id] || Math.round(boxDef(q) * L.box);
}
function blankCount(q) {
  var a = String(q.stem || '').match(/_{2,}|＿{2,}/g),
    b = String(q.ans || '')
      .split(/[;；]|\s{2,}/)
      .filter(Boolean).length;
  return clamp(Math.max(a ? a.length : 1, b, q.parts ? q.parts.length : 1), 1, 6);
}

function printCSS(L, preview) {
  var sz = LAY_SIZES[L.size],
    colW = sz.cols ? (sz.w - L.mg * 2 - 12) / 2 : sz.w - L.mg * 2,
    bub = { s: [22, 14, 10], m: [26, 17, 11], l: [32, 21, 13] }[L.bubS];
  var c =
    '@page{size:' +
    sz.w +
    'mm ' +
    sz.h +
    'mm;margin:' +
    L.mg +
    'mm}' +
    PRINT_CSS.replace(/@page\{[^}]*\}/, '') +
    'body{font-size:' +
    L.fs +
    'px;line-height:' +
    L.lh +
    ';-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    '.blank{min-width:' +
    { s: 16, m: 24, l: 38 }[L.blankW] +
    'mm}.notice{font-size:.86em;color:#333;margin:-4px 0 10px;white-space:pre-wrap}' +
    '.bub{min-width:0}.bub i{width:' +
    bub[0] +
    'px;height:' +
    bub[1] +
    'px;line-height:' +
    (bub[1] - 2) +
    'px;font-size:' +
    bub[2] +
    'px}' +
    '.bubs{display:' +
    (L.bubN ? 'grid;grid-template-columns:repeat(' + L.bubN + ',1fr)' : 'flex;flex-wrap:wrap') +
    ';gap:7px 18px;margin:6px 0 4px}' +
    '.blanks{display:grid;grid-template-columns:repeat(' +
    L.blankN +
    ',1fr);gap:4px 18px;margin:6px 0 4px}.bl{display:flex;align-items:flex-end;gap:4px;min-width:0}.bl .ln{flex:1;border-bottom:1px solid #111;height:' +
    L.blankH +
    'mm;min-width:12mm}.bl small{font-size:.8em;color:#444;align-self:flex-end}' +
    '.box{position:relative;margin:4px 0 10px;padding:3px 8px;display:flex;flex-direction:column}.box .bp{flex:1;border-top:1px dashed #999;padding-top:2px;font-size:.9em;min-height:6mm}.box .bp:first-of-type{border-top:0}' +
    (L.ruled
      ? '.box.ruled{background:repeating-linear-gradient(to bottom,transparent 0,transparent calc(9mm - 1px),#bbb calc(9mm - 1px),#bbb 9mm);background-position:0 8mm}'
      : '') +
    '.space{margin:4px 0 0 1.6em}.q .sc{font-size:.86em;color:#333;margin-right:3px}' +
    (sz.cols ? '.wrap{column-count:2;column-gap:12mm;column-rule:1px dashed #bbb;column-fill:auto}' : '');
  if (preview)
    c +=
      'html{background:#e9e9e6}body{margin:0;padding:18px 0 40px;font-size:' +
      L.fs +
      'px}.wrap{position:relative;background:#fff;width:' +
      colW.toFixed(1) +
      'mm;box-sizing:content-box;padding:' +
      L.mg +
      'mm;margin:0 auto;box-shadow:0 2px 14px rgba(0,0,0,.12);column-count:1!important}' +
      '.rs{position:relative}.rs-h{position:absolute;left:-4px;right:-4px;bottom:-6px;height:12px;cursor:ns-resize;z-index:2}.rs-h::after{content:"";display:block;width:44px;height:5px;border-radius:3px;background:#2f7ff0;margin:3px auto 0;opacity:0;transition:opacity .15s}' +
      '.rs:hover{outline:1px dashed #2f7ff0;outline-offset:1px}.rs:hover .rs-h::after,.rs.drag .rs-h::after{opacity:.9}.rs.drag{outline:1.5px solid #2f7ff0}.rs-tip{position:absolute;right:4px;bottom:4px;font:11px/1.4 sans-serif;color:#fff;background:#2f7ff0;padding:1px 6px;border-radius:4px}' +
      '.pg{position:absolute;left:0;right:0;height:0;border-top:1.5px dashed #e5483b;pointer-events:none}.pg span{position:absolute;right:0;top:-17px;font:11px/1 sans-serif;color:#e5483b;background:#fff;padding:2px 4px}.foot{display:none}';
  return c;
}
function rsH(kind, q, preview) {
  return preview
    ? '<div class="rs-h" data-rs="' + kind + ':' + q.id + '" title="拖动改高度，双击恢复默认"></div>'
    : '';
}
function pOptsL(q, L) {
  if (!q.opts.length) return '';
  return (
    '<div class="opts c' +
    (L.optCols || optCols(q)) +
    '">' +
    q.opts
      .map(function (o, i) {
        return '<div>' + OPT_L[i] + '. ' + mathHTML(o) + '</div>';
      })
      .join('') +
    '</div>'
  );
}
function layHead(p, L, sheet) {
  var st = S.settings,
    cls = p.cids
      .map(function (c) {
        var k = clsById(c);
        return k ? k.name : '';
      })
      .filter(Boolean);
  var sub =
    L.sub ||
    [st.school, st.grade, p.sub || ownName()].filter(Boolean).join(' · ') +
      (p.items.length ? ' · 满分 ' + fmtNum(paperTotal(p)) + ' 分' : '') +
      (p.kind !== 'hw' && p.items.length ? ' · 时间 ' + paperMins(p) + ' 分钟' : '');
  var info = L.info.split(/[\s,，、]+/).filter(Boolean);
  return (
    '<h1>' +
    esc(L.title || p.title) +
    (sheet ? ' · 答题卡' : '') +
    '</h1>' +
    (sub ? '<div class="sub">' + esc(sub) + '</div>' : '') +
    (info.length
      ? '<div class="info">' +
        info
          .map(function (f) {
            return esc(f) + ' <span>' + (f === '班级' && cls.length === 1 ? esc(cls[0]) : '') + '</span>';
          })
          .join('') +
        '</div>'
      : '') +
    ((sheet ? L.snote : L.note) ? '<div class="notice">' + esc(sheet ? L.snote : L.note) + '</div>' : '')
  );
}
/* 正文。preview 时作答框带拖动条 */
function layBody(p, mode, L, preview) {
  var secs = paperSecs(p),
    b = '';
  if (mode === 'answer') {
    b =
      '<h1>' +
      esc(L.title || p.title) +
      ' · 答案与解析</h1><div class="sub">满分 ' +
      fmtNum(paperTotal(p)) +
      ' 分</div>';
    secs.forEach(function (s) {
      b += '<div class="sec">' + s.cn + '、' + s.t + ' <small>（' + s.desc + '）</small></div>';
      var shortA = function (q) {
        return isObj(q) && mathPlain(q.ans).length <= 12 && !q.parts;
      };
      if (
        s.items.every(function (x) {
          return shortA(x.q);
        })
      )
        b +=
          '<div class="ans">' +
          s.items
            .map(function (x) {
              return '<b>' + x.no + '.</b> ' + mathHTML(x.q.ans || '—');
            })
            .join('　 ') +
          '</div>';
      s.items.forEach(function (x) {
        var q = x.q,
          pt = q.parts
            ? '<div class="ana">分值：' +
              q.parts
                .map(function (v, k) {
                  return (
                    (q.type === 'blank' ? '第 ' + (k + 1) + ' 空 ' : '(' + (k + 1) + ') ') + fmtNum(v) + ' 分'
                  );
                })
                .join('；') +
              '</div>'
            : '';
        if (!shortA(q) || q.ana)
          b +=
            '<div class="ans"><b>' +
            x.no +
            '.</b> ' +
            (shortA(q) ? '' : mathHTML(q.ans || '—')) +
            pt +
            (q.ana ? '<div class="ana">' + mathHTML(q.ana) + '</div>' : '') +
            '</div>';
      });
    });
    return b;
  }
  b = layHead(p, L, mode === 'sheet');
  secs.forEach(function (s) {
    b += '<div class="sec">' + s.cn + '、' + s.t + ' <small>（' + s.desc + '）</small></div>';
    if (mode === 'sheet') {
      if (s.type === 'choice' || s.type === 'multi' || s.type === 'judge') {
        b +=
          '<div class="bubs">' +
          s.items
            .map(function (x) {
              var ls =
                x.q.type === 'judge' ? ['对', '错'] : OPT_L.slice(0, Math.max(4, x.q.opts.length)).split('');
              return (
                '<span class="bub"><b>' +
                x.no +
                '.</b>' +
                ls
                  .map(function (Lt) {
                    return '<i>' + Lt + '</i>';
                  })
                  .join('') +
                '</span>'
              );
            })
            .join('') +
          '</div>';
      } else if (s.type === 'blank') {
        b +=
          '<div class="blanks">' +
          s.items
            .map(function (x) {
              var n = blankCount(x.q);
              return (
                '<div class="bl"><b>' +
                x.no +
                '.</b>' +
                (n > 1
                  ? Array.apply(null, { length: n })
                      .map(function (_, k) {
                        return '<small>' + '①②③④⑤⑥'[k] + '</small><span class="ln"></span>';
                      })
                      .join('')
                  : '<span class="ln"></span>') +
                '</div>'
              );
            })
            .join('') +
          '</div>';
      } else
        s.items.forEach(function (x) {
          var q = x.q,
            ps = q.parts && q.parts.length > 1 ? q.parts : null;
          b +=
            '<div class="box rs' +
            (L.ruled ? ' ruled' : '') +
            '" style="height:' +
            boxMM(q, L) +
            'mm" data-qid="' +
            q.id +
            '"><b>' +
            x.no +
            '.（' +
            fmtNum(q.score) +
            ' 分）</b>' +
            (ps
              ? ps
                  .map(function (v, k) {
                    return '<div class="bp" style="flex-grow:' + v + '">(' + (k + 1) + ')</div>';
                  })
                  .join('')
              : '') +
            rsH('bx', q, preview) +
            '</div>';
        });
    } else
      s.items.forEach(function (x) {
        var q = x.q;
        b +=
          '<div class="q"><span class="no">' +
          x.no +
          '.</span>' +
          (L.showScore && !isObj(q) ? '<span class="sc">（' + fmtNum(q.score) + ' 分）</span>' : '') +
          pStem(q) +
          pImg(q) +
          pOptsL(q, L) +
          (isObj(q)
            ? ''
            : '<div class="space rs" style="height:' +
              spaceMM(q, L) +
              'mm" data-qid="' +
              q.id +
              '">' +
              rsH('sp', q, preview) +
              '</div>') +
          '</div>';
      });
  });
  return b;
}
function layDoc(p, mode, L, preview) {
  return (
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
    esc(L.title || p.title) +
    '</title><style>' +
    printCSS(L, preview) +
    '</style></head><body><div class="wrap">' +
    layBody(p, mode, L, preview) +
    '<div class="foot">Developed by @赛博老爸</div></div>' +
    (preview ? '' : '<script>setTimeout(function(){window.print()},400)<\/script>') +
    '</body></html>'
  );
}
/* 直接打印（按这份卷子存的排版） */
function qPrint(p, mode) {
  var w = window.open('', '_blank');
  if (!w) {
    UI.toast('浏览器拦截了新窗口，请允许弹出窗口');
    return;
  }
  w.document.write(layDoc(p, mode, layOf(p), false));
  w.document.close();
}

/* ---------- 排版面板 ---------- */
function qPrintSetup(p, mode) {
  if (!p || !p.items.length) {
    UI.toast('卷子里还没有题');
    return;
  }
  PL = { pid: p.id, mode: mode || 'paper', open: {} };
  UI.modal({
    title: '打印排版 · ' + p.title,
    wide: true,
    cls: 'pl-modal',
    body: '<div class="pl"><div class="pl-set" id="plSet"></div><div class="pl-prev d-flex flex-column"><div class="pl-bar d-flex align-items-center flex-wrap" id="plBar"></div><div class="pl-frame" id="plFrame"><iframe id="plIf" title="打印预览"></iframe></div></div></div>',
    foot:
      '<span class="muted pl-tip">在预览里拖作答框下边可以改高度；设置会跟着这份卷子保存</span><span class="grow"></span><button class="btn btn-light" data-act="pl-word">' +
      ICON.doc +
      '导出 Word</button><button class="btn btn-primary" data-act="pl-print">' +
      ICON.print +
      '打印 / 存 PDF</button>',
    noFocus: true,
    onClose: function () {
      PL = null;
    },
  });
  renderPL();
  plPreview();
}
function plP() {
  return PL && paperById(PL.pid);
}
function plSeg(k, list, cur) {
  return (
    '<div class="seg light pl-seg flex-wrap">' +
    list
      .map(function (x) {
        return (
          '<button type="button" class="' +
          (String(cur) === String(x[0]) ? 'on' : '') +
          '" data-act="pl-set" data-k="' +
          k +
          '" data-v="' +
          x[0] +
          '">' +
          x[1] +
          '</button>'
        );
      })
      .join('') +
    '</div>'
  );
}
function renderPL() {
  var el = $('#plSet'),
    p = plP();
  if (!el || !p) return;
  var L = layOf(p),
    m = PL.mode,
    subj = p.items.filter(function (q) {
      return !isObj(q);
    });
  var h =
    '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">打印什么</div>' +
    plSeg(
      'mode',
      [
        ['paper', '试卷'],
        ['sheet', '答题卡'],
        ['answer', '答案与解析'],
      ],
      m,
    ) +
    '</div>';
  h +=
    '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">纸张</div>' +
    plSeg(
      'size',
      Object.keys(LAY_SIZES).map(function (k) {
        return [k, LAY_SIZES[k].t];
      }),
      L.size,
    ) +
    '</div>';
  h += '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">字号</div>' + plSeg('fs', LAY_FS, L.fs) + '</div>';
  h +=
    '<div class="pl-row d-grid"><div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">行距</div>' +
    plSeg(
      'lh',
      [
        [1.5, '紧凑'],
        [1.75, '标准'],
        [2, '宽松'],
      ],
      L.lh,
    ) +
    '</div><div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">页边距</div>' +
    plSeg(
      'mg',
      [
        [10, '窄'],
        [15, '标准'],
        [20, '宽'],
      ],
      L.mg,
    ) +
    '</div></div>';
  if (m !== 'answer') {
    h +=
      '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">标题</div><input class="form-control" value="' +
      esc(L.title) +
      '" placeholder="' +
      esc(p.title) +
      '" data-inp="pl-t" data-k="title"></div>';
    h +=
      '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">副标题<small>空着就用学校、年级、学科、满分、时间</small></div><input class="form-control" value="' +
      esc(L.sub) +
      '" placeholder="自动" data-inp="pl-t" data-k="sub"></div>';
    h +=
      '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">考生信息<small>用空格隔开，比如加上「考号」「座位号」</small></div><input class="form-control" value="' +
      esc(L.info) +
      '" data-inp="pl-t" data-k="info"></div>';
    h +=
      '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">注意事项<small>' +
      (m === 'sheet' ? '印在答题卡标题下面' : '印在试卷标题下面，不要可以空着') +
      '</small></div><textarea class="form-control" rows="2" data-inp="pl-t" data-k="' +
      (m === 'sheet' ? 'snote' : 'note') +
      '" style="min-height:58px">' +
      esc(m === 'sheet' ? L.snote : L.note) +
      '</textarea></div>';
  }
  if (m === 'paper') {
    h +=
      '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">选择题选项</div>' +
      plSeg(
        'optCols',
        [
          [0, '自动'],
          [4, '一行四个'],
          [2, '一行两个'],
          [1, '一行一个'],
        ],
        L.optCols,
      ) +
      '</div>';
    h +=
      '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">填空题横线</div>' +
      plSeg(
        'blankW',
        [
          ['s', '短'],
          ['m', '中'],
          ['l', '长'],
        ],
        L.blankW,
      ) +
      '</div>';
    if (subj.length)
      h +=
        '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">解答题留白<small>整体放大缩小，' +
        Math.round(L.space * 100) +
        '%</small></div><input type="range" min="30" max="300" step="10" value="' +
        Math.round(L.space * 100) +
        '" data-inp="pl-scale" data-k="space" class="pl-range w-100"></div>';
    h +=
      '<label class="chk pl-sec"><input type="checkbox" data-chg="pl-chk" data-k="showScore"' +
      (L.showScore ? ' checked' : '') +
      '> 解答题题号后面印分值</label>';
  }
  if (m === 'sheet') {
    h +=
      '<div class="pl-row d-grid"><div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">选择题每行</div>' +
      plSeg(
        'bubN',
        [
          [0, '自动'],
          [3, '3'],
          [4, '4'],
          [5, '5'],
          [6, '6'],
        ],
        L.bubN,
      ) +
      '</div><div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">选项框</div>' +
      plSeg(
        'bubS',
        [
          ['s', '小'],
          ['m', '中'],
          ['l', '大'],
        ],
        L.bubS,
      ) +
      '</div></div>';
    h +=
      '<div class="pl-row d-grid"><div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">填空题每行</div>' +
      plSeg(
        'blankN',
        [
          [1, '1 题'],
          [2, '2 题'],
          [3, '3 题'],
        ],
        L.blankN,
      ) +
      '</div><div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">填空书写高度</div>' +
      plSeg(
        'blankH',
        [
          [7, '矮'],
          [9, '中'],
          [11, '高'],
          [13, '特高'],
        ],
        L.blankH,
      ) +
      '</div></div>';
    if (subj.length)
      h +=
        '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">解答题作答框<small>整体放大缩小，' +
        Math.round(L.box * 100) +
        '%</small></div><input type="range" min="30" max="300" step="10" value="' +
        Math.round(L.box * 100) +
        '" data-inp="pl-scale" data-k="box" class="pl-range w-100"></div>';
    h +=
      '<label class="chk pl-sec"><input type="checkbox" data-chg="pl-chk" data-k="ruled"' +
      (L.ruled ? ' checked' : '') +
      '> 作答框里画横线（写字更整齐）</label>';
  }
  if (m !== 'answer' && subj.length) {
    var key = m === 'sheet' ? 'bx' : 'sp';
    h +=
      '<div class="pl-sec"><div class="pl-k fw-semibold d-flex flex-column">逐题调高度<small>单位毫米；也可以在右边直接拖</small></div><div class="pl-qs d-flex flex-column gap-1">' +
      subj
        .map(function (q) {
          var no = p.items.indexOf(q) + 1,
            v = m === 'sheet' ? boxMM(q, L) : spaceMM(q, L),
            own = L[key][q.id];
          return (
            '<div class="pl-q d-flex align-items-center' +
            (own ? ' own' : '') +
            '"><span class="num">' +
            no +
            '.</span><span class="grow">' +
            qtName(q.type) +
            ' · ' +
            scoreText(q) +
            ' 分</span><input class="form-control num" value="' +
            v +
            '" data-inp="pl-h" data-id="' +
            q.id +
            '" aria-label="第 ' +
            no +
            ' 题高度"><span class="muted">mm</span><button type="button" class="btn btn-xs btn-ghost" data-act="pl-h-reset" data-id="' +
            q.id +
            '" title="恢复默认"' +
            (own ? '' : ' disabled') +
            '>' +
            ICON.refresh +
            '</button></div>'
          );
        })
        .join('') +
      '</div></div>';
  }
  h +=
    '<button type="button" class="btn btn-sm btn-ghost pl-reset mt-1" data-act="pl-reset">' +
    ICON.refresh +
    '全部恢复默认</button>';
  var st = el.scrollTop;
  el.innerHTML = h;
  el.scrollTop = st;
}
function plSave(p, L2, now) {
  p.lay = L2;
  p.ut = Date.now();
  save();
  clearTimeout(PL.t);
  PL.t = setTimeout(plPreview, now ? 0 : 260);
}
function plLay(p) {
  return p.lay && typeof p.lay === 'object' ? p.lay : (p.lay = {});
}
UI.act['pl-set'] = function (el) {
  var p = plP(),
    k = el.getAttribute('data-k'),
    v = el.getAttribute('data-v');
  if (k === 'mode') {
    PL.mode = v;
    renderPL();
    plPreview();
    return;
  }
  var L = plLay(p);
  L[k] = /^(size|blankW|bubS)$/.test(k) ? v : +v;
  plSave(p, L, true);
  renderPL();
};
UI.inp['pl-t'] = function (el) {
  var p = plP(),
    L = plLay(p);
  L[el.getAttribute('data-k')] = el.value;
  plSave(p, L);
};
UI.chg['pl-chk'] = function (el) {
  var p = plP(),
    L = plLay(p);
  L[el.getAttribute('data-k')] = el.checked;
  plSave(p, L, true);
};
UI.inp['pl-scale'] = function (el) {
  var p = plP(),
    L = plLay(p),
    k = el.getAttribute('data-k');
  L[k] = +el.value / 100;
  var lab = el.previousElementSibling && el.previousElementSibling.querySelector('small');
  if (lab) lab.textContent = '整体放大缩小，' + el.value + '%';
  plSave(p, L);
  clearTimeout(PL.rt);
  PL.rt = setTimeout(renderPL, 500);
};
UI.inp['pl-h'] = function (el) {
  var p = plP(),
    L = plLay(p),
    k = PL.mode === 'sheet' ? 'bx' : 'sp',
    v = parseFloat(el.value),
    id = el.getAttribute('data-id');
  if (!(v >= 8 && v <= 400)) return;
  L[k] = L[k] && typeof L[k] === 'object' ? L[k] : {};
  L[k][id] = Math.round(v);
  el.closest('.pl-q').classList.add('own');
  var rb = el.closest('.pl-q').querySelector('button');
  if (rb) rb.disabled = false;
  plSave(p, L);
};
UI.act['pl-h-reset'] = function (el) {
  var p = plP(),
    L = plLay(p),
    k = PL.mode === 'sheet' ? 'bx' : 'sp';
  if (L[k]) delete L[k][el.getAttribute('data-id')];
  plSave(p, L, true);
  renderPL();
};
UI.act['pl-reset'] = function () {
  var p = plP();
  p.lay = {};
  p.ut = Date.now();
  save();
  renderPL();
  plPreview();
  UI.toast('排版恢复默认了');
};
UI.act['pl-print'] = function () {
  var p = plP();
  if (p) qPrint(p, PL.mode);
};
UI.act['pl-word'] = function () {
  var p = plP();
  if (p) qExportWord(p, PL.mode);
};

/* 预览：iframe 里排出来，标出大概的分页，作答框可以拖 */
function plPreview() {
  var f = $('#plIf'),
    p = plP();
  if (!f || !p) return;
  var L = layOf(p),
    keep = 0;
  try {
    keep = f.contentWindow.scrollY || 0;
  } catch (e) {}
  f.onload = function () {
    try {
      plAfterLoad(f, p, L);
      f.contentWindow.scrollTo(0, keep);
    } catch (e) {}
  };
  f.srcdoc = layDoc(p, PL.mode, L, true);
}
function plAfterLoad(f, p, L) {
  var d = f.contentDocument,
    w = d.querySelector('.wrap');
  if (!w) return;
  var probe = d.createElement('div');
  probe.style.cssText = 'position:absolute;height:100mm;width:1px;visibility:hidden';
  d.body.appendChild(probe);
  var mm = probe.getBoundingClientRect().height / 100;
  probe.remove();
  var sz = LAY_SIZES[L.size],
    ph = (sz.h - L.mg * 2) * mm,
    pad = L.mg * mm,
    inner = w.scrollHeight - pad * 2,
    n = Math.max(1, Math.ceil(inner / ph - 0.02));
  for (var k = 1; k < n; k++) {
    var g = d.createElement('div');
    g.className = 'pg';
    g.style.top = pad + ph * k + 'px';
    g.innerHTML = '<span>' + (sz.cols ? '约第 ' + (k + 1) + ' 栏' : '约第 ' + (k + 1) + ' 页') + '</span>';
    w.appendChild(g);
  }
  var pages = sz.cols ? Math.ceil(n / 2) : n;
  var bar = $('#plBar');
  if (bar)
    bar.innerHTML =
      '<b>' +
      { paper: '试卷', sheet: '答题卡', answer: '答案与解析' }[PL.mode] +
      '</b><span class="muted">' +
      sz.t +
      ' · 大约 ' +
      pages +
      ' 页' +
      (sz.cols ? '（预览按一栏排，打印时自动分成左右两栏）' : '') +
      '</span>';
  /* 拖作答框下边改高度 */
  d.addEventListener('mousedown', function (e) {
    var hd = e.target.closest && e.target.closest('.rs-h');
    if (!hd) return;
    e.preventDefault();
    var box = hd.parentNode,
      y0 = e.clientY,
      h0 = box.getBoundingClientRect().height,
      rs = hd.getAttribute('data-rs').split(':'),
      tip = d.createElement('span');
    tip.className = 'rs-tip';
    box.appendChild(tip);
    box.classList.add('drag');
    function mv(ev) {
      var hh = Math.max(8 * mm, h0 + ev.clientY - y0);
      box.style.height = hh + 'px';
      tip.textContent = Math.round(hh / mm) + ' mm';
    }
    function up() {
      d.removeEventListener('mousemove', mv);
      d.removeEventListener('mouseup', up);
      box.classList.remove('drag');
      tip.remove();
      var v = Math.round(box.getBoundingClientRect().height / mm),
        Lr = plLay(p);
      Lr[rs[0]] = Lr[rs[0]] && typeof Lr[rs[0]] === 'object' ? Lr[rs[0]] : {};
      Lr[rs[0]][rs[1]] = clamp(v, 8, 400);
      p.lay = Lr;
      p.ut = Date.now();
      save();
      renderPL();
      plPreview();
    }
    d.addEventListener('mousemove', mv);
    d.addEventListener('mouseup', up);
  });
  d.addEventListener('dblclick', function (e) {
    var hd = e.target.closest && e.target.closest('.rs-h');
    if (!hd) return;
    var rs = hd.getAttribute('data-rs').split(':'),
      Lr = plLay(p);
    if (Lr[rs[0]]) delete Lr[rs[0]][rs[1]];
    p.ut = Date.now();
    save();
    renderPL();
    plPreview();
  });
}

/* ---------- 导出 Word：MHT 格式的 .doc，Word 直接打开就能改；题图一起带上，公式写成普通文字 ---------- */
function qExportWord(p, mode) {
  var L = layOf(p),
    imgs = [],
    sz = LAY_SIZES[L.size],
    pt = function (mm) {
      return (mm * 2.835).toFixed(1) + 'pt';
    };
  var T = function (s) {
    return esc(mathPlain(s))
      .replace(/_{2,}|＿{2,}/g, function (m0) {
        return '<u>' + new Array(Math.max(8, m0.length * 2)).join('&nbsp;') + '</u>';
      })
      .replace(/\n/g, '<br>');
  };
  var img = function (q) {
    var u = IMG.url(q.img);
    if (!u || !/^data:image\/(png|jpe?g|gif)/.test(u)) return '';
    var n = 'img' + (imgs.length + 1) + '.' + (/png/.test(u) ? 'png' : /gif/.test(u) ? 'gif' : 'jpg');
    imgs.push({ n: n, u: u });
    return (
      '<p class=MsoNormal style="margin-left:21pt"><img src="' +
      n +
      '" style="max-width:7cm;max-height:5cm" width="220"></p>'
    );
  };
  var secs = paperSecs(p),
    b = '',
    P = function (h, st) {
      return '<p class=MsoNormal' + (st ? ' style="' + st + '"' : '') + '>' + h + '</p>';
    };
  var title = esc(L.title || p.title);
  if (mode === 'answer') {
    b += P('<b>' + title + ' · 答案与解析</b>', 'text-align:center;font-size:16pt');
    secs.forEach(function (s) {
      b += P('<b>' + s.cn + '、' + s.t + '</b>（' + s.desc + '）', 'margin-top:10pt');
      s.items.forEach(function (x) {
        b +=
          P('<b>' + x.no + '.</b> ' + T(x.q.ans || '—')) +
          (x.q.parts
            ? P(
                '分值：' +
                  x.q.parts
                    .map(function (v, k) {
                      return '(' + (k + 1) + ') ' + fmtNum(v) + ' 分';
                    })
                    .join('；'),
                'margin-left:21pt;color:#444',
              )
            : '') +
          (x.q.ana ? P(T(x.q.ana), 'margin-left:21pt;color:#444') : '');
      });
    });
  } else {
    var st = S.settings,
      sub =
        L.sub ||
        [st.school, st.grade, p.sub || ownName()].filter(Boolean).join(' · ') +
          ' · 满分 ' +
          fmtNum(paperTotal(p)) +
          ' 分' +
          (p.kind !== 'hw' ? ' · 时间 ' + paperMins(p) + ' 分钟' : '');
    b +=
      P('<b>' + title + (mode === 'sheet' ? ' · 答题卡' : '') + '</b>', 'text-align:center;font-size:16pt') +
      P(esc(sub), 'text-align:center;color:#444');
    var info = L.info.split(/[\s,，、]+/).filter(Boolean);
    if (info.length)
      b += P(
        info
          .map(function (f) {
            return esc(f) + '<u>' + new Array(14).join('&nbsp;') + '</u>';
          })
          .join('&nbsp;&nbsp;&nbsp;'),
        'text-align:center;margin:6pt 0',
      );
    var nt = mode === 'sheet' ? L.snote : L.note;
    if (nt) b += P(esc(nt), 'color:#333;font-size:9pt');
    secs.forEach(function (s) {
      b += P('<b>' + s.cn + '、' + s.t + '</b>（' + s.desc + '）', 'margin-top:10pt');
      if (mode === 'sheet') {
        if (s.type === 'choice' || s.type === 'multi' || s.type === 'judge') {
          var per = L.bubN || 4,
            rows = [];
          for (var k = 0; k < s.items.length; k += per) rows.push(s.items.slice(k, k + per));
          b +=
            '<table class=MsoNormalTable border=0 cellspacing=0 cellpadding=0 width="100%" style="border-collapse:collapse">' +
            rows
              .map(function (r) {
                return (
                  '<tr>' +
                  r
                    .map(function (x) {
                      var ls =
                        x.q.type === 'judge'
                          ? ['对', '错']
                          : OPT_L.slice(0, Math.max(4, x.q.opts.length)).split('');
                      return (
                        '<td style="padding:3pt">' +
                        P(
                          '<b>' +
                            x.no +
                            '.</b> ' +
                            ls
                              .map(function (Lt) {
                                return '[' + Lt + ']';
                              })
                              .join(' '),
                        ) +
                        '</td>'
                      );
                    })
                    .join('') +
                  '</tr>'
                );
              })
              .join('') +
            '</table>';
        } else if (s.type === 'blank') {
          s.items.forEach(function (x) {
            var n = blankCount(x.q);
            b += P(
              '<b>' +
                x.no +
                '.</b> ' +
                new Array(n + 1).join('<u>' + new Array(36).join('&nbsp;') + '</u>&nbsp;&nbsp;'),
              'line-height:' + pt(L.blankH),
            );
          });
        } else
          s.items.forEach(function (x) {
            var q = x.q,
              ps = q.parts && q.parts.length > 1 ? q.parts : null,
              hmm = boxMM(q, L);
            b +=
              '<table class=MsoNormalTable border=1 cellspacing=0 cellpadding=0 width="100%" style="border-collapse:collapse;border:solid black 1.0pt;margin-bottom:8pt">' +
              (ps
                ? ps
                    .map(function (v, k) {
                      return (
                        '<tr style="height:' +
                        pt((hmm * v) / q.score) +
                        ';mso-height-rule:exactly"><td valign=top style="border:solid black 1.0pt;padding:3pt">' +
                        P(
                          (k ? '' : '<b>' + x.no + '.（' + fmtNum(q.score) + ' 分）</b> ') +
                            '(' +
                            (k + 1) +
                            ')',
                        ) +
                        '</td></tr>'
                      );
                    })
                    .join('')
                : '<tr style="height:' +
                  pt(hmm) +
                  ';mso-height-rule:exactly"><td valign=top style="border:solid black 1.0pt;padding:3pt">' +
                  P('<b>' + x.no + '.（' + fmtNum(q.score) + ' 分）</b>') +
                  '</td></tr>') +
              '</table>';
          });
      } else
        s.items.forEach(function (x) {
          var q = x.q;
          b +=
            P(
              '<b>' +
                x.no +
                '.</b> ' +
                (L.showScore && !isObj(q) ? '（' + fmtNum(q.score) + ' 分）' : '') +
                T(q.stem),
            ) + img(q);
          if (q.opts.length) {
            var cols = L.optCols || optCols(q),
              rows2 = [];
            for (var k2 = 0; k2 < q.opts.length; k2 += cols) rows2.push(q.opts.slice(k2, k2 + cols));
            b +=
              '<table class=MsoNormalTable border=0 cellspacing=0 cellpadding=0 width="100%" style="margin-left:21pt">' +
              rows2
                .map(function (r, ri) {
                  return (
                    '<tr>' +
                    r
                      .map(function (o, ci) {
                        return (
                          '<td style="padding:0 4pt">' + P(OPT_L[ri * cols + ci] + '. ' + T(o)) + '</td>'
                        );
                      })
                      .join('') +
                    '</tr>'
                  );
                })
                .join('') +
              '</table>';
          }
          if (!isObj(q))
            b +=
              '<p class=MsoNormal style="height:' +
              pt(spaceMM(q, L)) +
              ';mso-line-height-rule:exactly;line-height:' +
              pt(spaceMM(q, L)) +
              '">&nbsp;</p>';
        });
    });
  }
  var land = sz.w > sz.h,
    page =
      '@page WordSection1{size:' +
      pt(sz.w) +
      ' ' +
      pt(sz.h) +
      ';margin:' +
      pt(L.mg) +
      ';' +
      (land ? 'mso-page-orientation:landscape;' : '') +
      (sz.cols ? 'mso-columns:2 even 34.0pt;' : '') +
      '}div.WordSection1{page:WordSection1}';
  var html =
    '<html xmlns:v="urn:schemas-microsoft-com:vml" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns:m="http://schemas.microsoft.com/office/2004/12/omml" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><title>' +
    title +
    '</title>' +
    '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->' +
    '<style>' +
    page +
    'p.MsoNormal{margin:0;font-size:' +
    (L.fs * 0.75).toFixed(1) +
    'pt;line-height:' +
    Math.round(L.lh * 100) +
    '%;font-family:宋体,SimSun,serif}table{font-size:' +
    (L.fs * 0.75).toFixed(1) +
    'pt}</style></head><body><div class=WordSection1>' +
    b +
    '</div></body></html>';
  var B = '----=_NextPart_BZR_' + Date.now(),
    loc = 'file:///C:/bzr/',
    b64 = function (s) {
      return btoa(unescape(encodeURIComponent(s))).replace(/.{76}/g, '$&\r\n');
    };
  var mht =
    'MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="' +
    B +
    '"; type="text/html"\r\n\r\n--' +
    B +
    '\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ' +
    loc +
    'paper.htm\r\n\r\n' +
    b64(html) +
    '\r\n';
  imgs.forEach(function (x) {
    var k = x.u.indexOf(',');
    mht +=
      '--' +
      B +
      '\r\nContent-Type: ' +
      x.u.slice(5, x.u.indexOf(';')) +
      '\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ' +
      loc +
      x.n +
      '\r\n\r\n' +
      x.u.slice(k + 1).replace(/.{76}/g, '$&\r\n') +
      '\r\n';
  });
  mht += '--' + B + '--\r\n';
  downloadFile(
    (L.title || p.title) + ({ paper: '', sheet: '-答题卡', answer: '-答案与解析' }[mode] || '') + '.doc',
    mht,
    'application/msword',
  );
  UI.toast(
    '已导出 Word，打开后可以接着改' +
      (p.items.some(function (q) {
        return MX.has(q.stem + q.opts.join('') + q.ans);
      })
        ? '（公式是文字形式）'
        : ''),
    3200,
  );
}

export { qPrintSetup };
