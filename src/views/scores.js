import { records as collections } from '../stores/collections.js';
import { UI, ICON, parseTable, downloadFile, toCSV } from '../components/shell.js';
import { S, save, reindex } from '../stores/session.js';
import {
  byDate,
  hrCls,
  isHrFull,
  exOwn,
  hrSubs,
  isHr,
  hrEntryProgress,
  ownName,
  hrFull,
  hrRank,
  setSub,
  hrVal,
  isHrStu,
} from '../stores/homeroom.js';
import {
  examById,
  exFull,
  multiPart,
  entryProgress,
  rankInfo,
  stuTotal,
  stuAbsent,
} from '../stores/teaching.js';
import { esc, $, fmtNum, $$, deepClone, todayStr, sum, uid } from '../utils/common.js';
import { ART } from '../components/art.js';
import { clsById, curCls, studentsOf, stuNmH } from '../stores/classes.js';
import { clsColor, defaultFull, EXAM_TYPES, PART_PRESETS } from '../stores/schema.js';
/* =========================================================
   成绩录入 · 单科考试、按班录入（可分大题 / 题型）、从 Excel 粘贴、按表头导入
   ========================================================= */
var Sc = { exam: null, cid: null };

UI.register('scores', {
  render: function (main) {
    var exs = S.exams.slice().sort(byDate).reverse();
    if (!Sc.exam || !examById(Sc.exam)) Sc.exam = exs.length ? exs[0].id : null;
    var subj = S.settings.teacher.subject || '本学科',
      hc = hrCls();
    var h =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">成绩录入</h1><div class="page-desc">' +
      esc(subj) +
      ' · 一场考试可以包含几个班，按班分开录；分大题录入可以做试卷分析' +
      (hc ? '；班主任班 ' + esc(hc.name) + ' 还可以录其他科目' : '') +
      '</div></div><div class="grow"></div>' +
      '<button class="btn btn-primary" data-act="exam-new">' +
      ICON.plus +
      '新建考试</button></div>';
    if (!exs.length) {
      h +=
        '<div class="card"><div class="empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '还没有考试。新建一场考试，选好参考班级和满分，就能开始录入。<div class="mt-3"><button class="btn btn-primary" data-act="exam-new">' +
        ICON.plus +
        '新建考试</button></div></div></div></div>';
      main.innerHTML = h;
      return;
    }
    h +=
      '<div class="score-layout"><div class="exam-list d-flex flex-column gap-2">' +
      exs
        .map(function (e) {
          var p = examProgress(e),
            full = isHrFull(e);
          return (
            '<button class="exam-item text-start w-100' +
            (e.id === Sc.exam ? ' on' : '') +
            '" data-act="exam-pick" data-id="' +
            e.id +
            '"><div class="t">' +
            esc(e.name) +
            '<span class="badge gray" style="height:19px;font-size:11px">' +
            esc(e.type || '考试') +
            '</span>' +
            (full
              ? '<span class="badge red" style="height:19px;font-size:11px" title="班主任班录了各科成绩">班主任班全科</span>'
              : '') +
            '</div>' +
            '<div class="m">' +
            esc(e.date) +
            ' · ' +
            (exOwn(e)
              ? e.cids.length +
                ' 个班 · ' +
                esc(subj) +
                ' ' +
                exFull(e) +
                (multiPart(e) ? '（' + e.parts.length + ' 项）' : '') +
                (full
                  ? ' · 班主任班另录 ' +
                    hrSubs(e).filter(function (x) {
                      return !x.own;
                    }).length +
                    ' 科'
                  : '')
              : '只有班主任班 · ' + hrSubs(e).length + ' 科（不含' + esc(subj) + '）') +
            '</div><div class="m">已录 ' +
            p.n +
            '/' +
            p.total +
            '</div><div class="prog"><i style="width:' +
            (p.total ? Math.round((p.n / p.total) * 100) : 0) +
            '%"></i></div></button>'
          );
        })
        .join('') +
      '</div><div id="scGrid"></div></div></div>';
    main.innerHTML = h;
    Sc.renderGrid();
  },
});
/* 录入进度：班主任班按全部科目算，其他班按我教的科目算 */
function examProgress(ex) {
  var n = 0,
    total = 0;
  ex.cids.forEach(function (cid) {
    var p = isHr(cid) && (isHrFull(ex) || !exOwn(ex)) ? hrEntryProgress(ex) : entryProgress(ex, cid);
    n += p.n;
    total += p.total;
  });
  return { n: n, total: total };
}
function clsProgress(ex, cid) {
  return isHr(cid) && (isHrFull(ex) || !exOwn(ex)) ? hrEntryProgress(ex) : entryProgress(ex, cid);
}
Sc.renderGrid = function () {
  var ex = examById(Sc.exam),
    el = $('#scGrid');
  if (!ex || !el) return;
  var cids = ex.cids.filter(function (c) {
    return clsById(c);
  });
  if (cids.indexOf(Sc.cid) < 0) {
    var cc = curCls();
    Sc.cid = cc && cids.indexOf(cc.id) >= 0 ? cc.id : cids[0];
  }
  var ri = rankInfo(ex),
    multi = multiPart(ex),
    many = cids.length > 1;
  var hrMode = isHr(Sc.cid) && (isHrFull(ex) || !exOwn(ex));
  var h =
    '<div class="page-head mb-2"><div><div class="fw-bold" style="font-size:17px">' +
    esc(ex.name) +
    '</div><div class="page-desc">' +
    esc(ex.date) +
    ' · ' +
    esc(ex.type || '') +
    (exOwn(ex)
      ? ' · ' +
        esc(ownName()) +
        ' 满分 ' +
        exFull(ex) +
        (multi
          ? '（' +
            ex.parts
              .map(function (p) {
                return esc(p.name) + ' ' + p.full;
              })
              .join('，') +
            '）'
          : '')
      : '') +
    (isHrFull(ex) ? ' · 班主任班全科满分 ' + hrFull(ex) : '') +
    '</div></div><div class="grow"></div>' +
    '<button class="btn btn-light btn-sm" data-act="exam-edit" data-id="' +
    ex.id +
    '">' +
    ICON.edit +
    '编辑考试</button>' +
    '<button class="btn btn-light btn-sm" data-act="score-import" data-id="' +
    ex.id +
    '">' +
    ICON.up +
    '按表头导入</button>' +
    '<button class="btn btn-light btn-sm" data-act="score-export" data-id="' +
    ex.id +
    '">' +
    ICON.down +
    '导出</button>' +
    '<button class="btn btn-primary btn-sm" data-act="go-analysis" data-exam="' +
    ex.id +
    '" data-cid="" data-scope="' +
    (hrMode ? 'hr' : 'own') +
    '">' +
    ICON.chart +
    '看分析</button></div>';
  if (!cids.length) {
    el.innerHTML =
      h + '<div class="card"><div class="empty">这场考试还没有选参考班级，点「编辑考试」选择</div></div>';
    return;
  }
  if (many)
    h +=
      '<div class="seg light mb-2" id="scTabs">' +
      cids
        .map(function (cid) {
          var c = clsById(cid),
            p = clsProgress(ex, cid);
          return (
            '<button class="' +
            (cid === Sc.cid ? 'on' : '') +
            '" data-act="sc-cls" data-c="' +
            cid +
            '"><i class="cdot" style="background:' +
            clsColor(c) +
            ';margin-right:6px;vertical-align:0"></i>' +
            esc(c.name) +
            (isHr(cid) && isHrFull(ex) ? '<i class="hr-flag fw-bold" style="margin:0 2px 0 4px">全</i>' : '') +
            ' <span class="num" style="opacity:.65;font-size:12px" data-prog="' +
            cid +
            '">' +
            p.n +
            '/' +
            p.total +
            '</span></button>'
          );
        })
        .join('') +
      '</div>';
  if (hrMode) {
    el.innerHTML = h + hrGridHTML(ex, many);
    bindGrid(el);
    return;
  }
  h +=
    '<div class="paste-hint d-flex align-items-center">' +
    ICON.copy +
    '<span>在 Excel 里按学号顺序选中分数区域复制，点一下表格里的起始格子，<span class="kbd">Ctrl</span> + <span class="kbd">V</span> 整块填入。缺考填「缺」，回车跳到下一位同学。</span></div>' +
    '<div class="tbl-wrap" style="max-height:calc(100vh - ' +
    (many ? 300 : 250) +
    'px)"><table class="table table-hover grid-tbl"><thead><tr><th>学号</th><th>姓名</th>' +
    ex.parts
      .map(function (p) {
        return '<th class="c">' + esc(multi ? p.name : '成绩') + ' <small>' + p.full + '</small></th>';
      })
      .join('') +
    (multi ? '<th class="c">总分</th>' : '') +
    '<th class="c">班内名次</th>' +
    (many ? '<th class="c">平行班名次</th>' : '') +
    '</tr></thead><tbody>';
  var list = studentsOf(Sc.cid);
  if (!list.length)
    h +=
      '<tr><td colspan="' +
      (ex.parts.length + 5) +
      '"><div class="empty">这个班还没有学生，先去「学生名单」导入</div></td></tr>';
  list.forEach(function (st, ri2) {
    var row = ex.scores[st.id] || {},
      r = ri.m[st.id];
    h +=
      '<tr data-sid="' +
      st.id +
      '"><td class="num muted">' +
      esc(st.no || '') +
      '</td><td><b class="fw-medium">' +
      stuNmH(st) +
      '</b></td>' +
      ex.parts
        .map(function (p, ci) {
          var v = row[p.name],
            txt = v === null ? '缺' : v === undefined ? '' : v;
          return (
            '<td class="cell"><input class="sc-in' +
            cellCls(v, p.full) +
            '" data-r="' +
            ri2 +
            '" data-c="' +
            ci +
            '" data-sid="' +
            st.id +
            '" data-sub="' +
            esc(p.name) +
            '" data-full="' +
            p.full +
            '" value="' +
            esc(txt) +
            '" inputmode="decimal" aria-label="' +
            esc(st.name + ' ' + p.name) +
            '"></td>'
          );
        })
        .join('') +
      (multi ? '<td class="tot" data-tot="' + st.id + '">' + (r ? fmtNum(r.total, 1) : '') + '</td>' : '') +
      '<td class="rk" data-crk="' +
      st.id +
      '">' +
      (r ? r.crank : '') +
      '</td>' +
      (many ? '<td class="rk" data-rk="' + st.id + '">' + (r ? r.rank : '') + '</td>' : '') +
      '</tr>';
  });
  el.innerHTML = h + '</tbody></table></div>';
  bindGrid(el);
};
function bindGrid(el) {
  var tb = el.querySelector('.grid-tbl');
  if (!tb) return;
  tb.addEventListener('input', onCellInput);
  tb.addEventListener('keydown', onCellKey);
  tb.addEventListener('paste', onCellPaste);
  tb.addEventListener('focusin', function (e) {
    if (e.target.select) e.target.select();
  });
}
/* 班主任班：我教的科目（可分项）+ 其他科目 + 全科总分和名次 */
function hrGridHTML(ex, many) {
  var multi = multiPart(ex),
    own = exOwn(ex),
    subs = hrSubs(ex).filter(function (x) {
      return !x.own;
    }),
    hr = hrRank(ex),
    oi = rankInfo(ex);
  var h =
    '<div class="paste-hint d-flex align-items-center">' +
    ICON.flag +
    '<span>班主任班要录所有科目：' +
    (own ? esc(ownName()) + (multi ? '按分项录' : '') + '和' : '') +
    '其他 ' +
    subs.length +
    ' 科放在一张表里。从 Excel 复制一整块（按学号顺序、科目顺序和这里一样）点起始格子 <span class="kbd">Ctrl</span> + <span class="kbd">V</span> 就能填好。缺考填「缺」。</span></div>' +
    '<div class="tbl-wrap" style="max-height:calc(100vh - ' +
    (many ? 300 : 250) +
    'px)"><table class="table table-hover grid-tbl" data-mode="hr"><thead><tr><th>学号</th><th>姓名</th>';
  var cols = [];
  if (own) {
    if (multi)
      ex.parts.forEach(function (p) {
        cols.push({ k: 'own', name: p.name, full: p.full, label: ownName() + '·' + p.name });
      });
    else cols.push({ k: 'own', name: ex.parts[0].name, full: ex.parts[0].full, label: ownName() });
  }
  subs.forEach(function (sb) {
    cols.push({ k: 'ss', name: sb.name, full: sb.full, label: sb.name });
  });
  h +=
    cols
      .map(function (c) {
        return (
          '<th class="c' +
          (c.k === 'own' ? ' own-col' : '') +
          '">' +
          esc(c.label) +
          ' <small>' +
          c.full +
          '</small></th>'
        );
      })
      .join('') +
    (own && multi ? '<th class="c">' + esc(ownName()) + '合计</th>' : '') +
    '<th class="c">全科总分</th><th class="c">班级名次</th></tr></thead><tbody>';
  var list = studentsOf(Sc.cid);
  if (!list.length)
    h +=
      '<tr><td colspan="' +
      (cols.length + 5) +
      '"><div class="empty">这个班还没有学生，先去「学生名单」导入</div></td></tr>';
  list.forEach(function (st, ri2) {
    var row = ex.scores[st.id] || {},
      srow = (ex.ss || {})[st.id] || {},
      r = hr.m[st.id],
      o = oi.m[st.id];
    h +=
      '<tr data-sid="' +
      st.id +
      '"><td class="num muted">' +
      esc(st.no || '') +
      '</td><td><b class="fw-medium">' +
      stuNmH(st) +
      '</b></td>' +
      cols
        .map(function (c, ci) {
          var v = c.k === 'own' ? row[c.name] : srow[c.name],
            txt = v === null ? '缺' : v === undefined ? '' : v;
          return (
            '<td class="cell' +
            (c.k === 'own' ? ' own-col' : '') +
            '"><input class="sc-in' +
            cellCls(v, c.full) +
            '" data-r="' +
            ri2 +
            '" data-c="' +
            ci +
            '" data-sid="' +
            st.id +
            '" data-k="' +
            c.k +
            '" data-sub="' +
            esc(c.name) +
            '" data-full="' +
            c.full +
            '" value="' +
            esc(txt) +
            '" inputmode="decimal" aria-label="' +
            esc(st.name + ' ' + c.label) +
            '"></td>'
          );
        })
        .join('') +
      (own && multi
        ? '<td class="tot" data-otot="' + st.id + '">' + (o ? fmtNum(o.total, 1) : '') + '</td>'
        : '') +
      '<td class="tot" data-htot="' +
      st.id +
      '">' +
      (r ? fmtNum(r.total, 1) : '') +
      '</td><td class="rk" data-hrk="' +
      st.id +
      '">' +
      (r ? r.rank : '') +
      '</td></tr>';
  });
  return h + '</tbody></table></div>';
}
function putScore(ex, cell, v) {
  if (cell.getAttribute('data-k') === 'ss')
    setSub(ex, cell.getAttribute('data-sid'), cell.getAttribute('data-sub'), v);
  else setScore(ex, cell.getAttribute('data-sid'), cell.getAttribute('data-sub'), v);
}
UI.act['sc-cls'] = function (el) {
  Sc.cid = el.getAttribute('data-c');
  Sc.renderGrid();
};
function cellCls(v, full) {
  if (v === null) return ' miss';
  if (typeof v !== 'number') return '';
  if (v > full || v < 0) return ' bad';
  if (v < (full * S.settings.thr.pass) / 100) return ' low';
  return '';
}
function parseScore(t) {
  t = String(t == null ? '' : t)
    .replace(/[０-９．－]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xfee0);
    })
    .trim();
  if (t === '') return undefined;
  if (/^(缺|缺考|-|—|\/|x|X)$/.test(t)) return null;
  var n = parseFloat(t.replace(/[^\d.\-]/g, ''));
  return isNaN(n) ? undefined : n;
}
function setScore(ex, sid, sub, v) {
  if (!ex.scores[sid]) ex.scores[sid] = {};
  if (v === undefined) delete ex.scores[sid][sub];
  else ex.scores[sid][sub] = v;
}
function onCellInput(e) {
  var t = e.target;
  if (!t.classList.contains('sc-in')) return;
  var ex = examById(Sc.exam),
    v = parseScore(t.value),
    full = +t.getAttribute('data-full');
  putScore(ex, t, v);
  t.className = 'sc-in' + cellCls(v, full);
  save();
  Sc.refreshTotals();
}
Sc.refreshTotals = function () {
  reindex();
  var ex = examById(Sc.exam),
    ri = rankInfo(ex),
    hr = hrRank(ex);
  $$('#scGrid [data-htot]').forEach(function (td) {
    var r = hr.m[td.getAttribute('data-htot')];
    td.textContent = r ? fmtNum(r.total, 1) : '';
  });
  $$('#scGrid [data-hrk]').forEach(function (td) {
    var r = hr.m[td.getAttribute('data-hrk')];
    td.textContent = r ? r.rank : '';
  });
  $$('#scGrid [data-otot]').forEach(function (td) {
    var r = ri.m[td.getAttribute('data-otot')];
    td.textContent = r ? fmtNum(r.total, 1) : '';
  });
  $$('#scGrid [data-tot]').forEach(function (td) {
    var r = ri.m[td.getAttribute('data-tot')];
    td.textContent = r ? fmtNum(r.total, 1) : '';
  });
  $$('#scGrid [data-crk]').forEach(function (td) {
    var r = ri.m[td.getAttribute('data-crk')];
    td.textContent = r ? r.crank : '';
  });
  $$('#scGrid [data-rk]').forEach(function (td) {
    var r = ri.m[td.getAttribute('data-rk')];
    td.textContent = r ? r.rank : '';
  });
  $$('#scGrid [data-prog]').forEach(function (sp) {
    var p = clsProgress(ex, sp.getAttribute('data-prog'));
    sp.textContent = p.n + '/' + p.total;
  });
  var item = $('.exam-item.on .m:nth-of-type(3)'),
    p = examProgress(ex);
  if (item) item.textContent = '已录 ' + p.n + '/' + p.total;
  var bar = $('.exam-item.on .prog i');
  if (bar) bar.style.width = (p.total ? Math.round((p.n / p.total) * 100) : 0) + '%';
};
function cellAt(r, c) {
  return $('#scGrid .sc-in[data-r="' + r + '"][data-c="' + c + '"]');
}
function onCellKey(e) {
  var t = e.target;
  if (!t.classList.contains('sc-in')) return;
  var r = +t.getAttribute('data-r'),
    c = +t.getAttribute('data-c'),
    nx = null;
  if (e.key === 'Enter' || e.key === 'ArrowDown')
    nx = cellAt(r + (e.shiftKey && e.key === 'Enter' ? -1 : 1), c);
  else if (e.key === 'ArrowUp') nx = cellAt(r - 1, c);
  else if (e.key === 'ArrowRight' && t.selectionStart === t.value.length) nx = cellAt(r, c + 1);
  else if (e.key === 'ArrowLeft' && t.selectionStart === 0) nx = cellAt(r, c - 1);
  if (nx) {
    e.preventDefault();
    nx.focus();
  }
}
function onCellPaste(e) {
  var t = e.target;
  if (!t.classList.contains('sc-in')) return;
  var text = (e.clipboardData || window.clipboardData).getData('text');
  if (!/[\t\n]/.test(text.replace(/[\r\n]+$/, ''))) return; // 单个值走默认
  e.preventDefault();
  var rows = parseTable(text, true),
    r0 = +t.getAttribute('data-r'),
    c0 = +t.getAttribute('data-c'),
    ex = examById(Sc.exam),
    n = 0,
    bad = 0;
  rows.forEach(function (row, i) {
    row.forEach(function (val, j) {
      var cell = cellAt(r0 + i, c0 + j);
      if (!cell) return;
      var v = parseScore(val),
        full = +cell.getAttribute('data-full');
      cell.value = v === null ? '缺' : v === undefined ? '' : v;
      putScore(ex, cell, v);
      cell.className = 'sc-in' + cellCls(v, full);
      if (typeof v === 'number' && (v > full || v < 0)) bad++;
      n++;
    });
  });
  save();
  Sc.refreshTotals();
  UI.toast('已填入 ' + n + ' 个分数' + (bad ? '，' + bad + ' 个超出满分已标红' : ''));
}
UI.act['exam-pick'] = function (el) {
  Sc.exam = el.getAttribute('data-id');
  $$('.exam-item').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
  Sc.renderGrid();
};

/* ---------- 新建 / 编辑考试 ---------- */
function examForm(ex) {
  var isNew = !ex,
    st = S.settings,
    full = ex ? exFull(ex) : defaultFull(st.stage, st.teacher.subject);
  var chosen = {},
    hc = hrCls(),
    me = ownName(),
    subs = {};
  if (ex)
    ex.cids.forEach(function (c) {
      chosen[c] = 1;
    });
  else
    S.classes.forEach(function (c) {
      chosen[c.id] = 1;
    });
  if (ex)
    (ex.subs || []).forEach(function (x) {
      subs[x.name] = x.full;
    });
  var pool = S.settings.subjects
    .filter(function (x) {
      return x.name !== me;
    })
    .map(function (x) {
      return { name: x.name, full: subs[x.name] || x.full };
    });
  Object.keys(subs).forEach(function (n) {
    if (
      !pool.some(function (x) {
        return x.name === n;
      })
    )
      pool.push({ name: n, full: subs[n] });
  });
  Sc.form = {
    chosen: chosen,
    subs: subs,
    pool: pool,
    own: ex ? exOwn(ex) : true,
    split: ex ? multiPart(ex) : false,
    parts:
      ex && multiPart(ex)
        ? deepClone(ex.parts)
        : [
            { name: '选择题', full: Math.round(full * 0.25) },
            { name: '填空题', full: Math.round(full * 0.15) },
            { name: '解答题', full: full - Math.round(full * 0.25) - Math.round(full * 0.15) },
          ],
  };
  var body =
    '<div class="row2"><div class="field"><label>考试名称<span class="req">*</span></label><input class="form-control" id="exName" value="' +
    esc(ex ? ex.name : '') +
    '" placeholder="如：第十四章单元测 / 十一月月考" autofocus></div>' +
    '<div class="field"><label>考试日期<span class="req">*</span></label><input class="form-control" type="date" id="exDate" value="' +
    esc(ex ? ex.date : todayStr()) +
    '"></div></div>' +
    '<div class="field"><label>类型</label><div class="chips" id="exType">' +
    EXAM_TYPES.map(function (t) {
      return (
        '<button type="button" class="' +
        ((ex ? ex.type : '单元测') === t ? 'on' : '') +
        '" data-act="ex-type" data-t="' +
        t +
        '">' +
        t +
        '</button>'
      );
    }).join('') +
    '</div></div>' +
    '<div class="field"><label>参考班级</label><div class="chips" id="exCls">' +
    S.classes
      .map(function (c) {
        return (
          '<button type="button" data-act="ex-cls" data-c="' +
          c.id +
          '" class="' +
          (chosen[c.id] ? 'on' : '') +
          '"><i class="cdot" style="background:' +
          clsColor(c) +
          ';margin-right:5px;vertical-align:0"></i>' +
          esc(c.name) +
          '</button>'
        );
      })
      .join('') +
    '</div><div class="hint">几个平行班一起考，分析时可以横向对比</div></div>' +
    (hc
      ? '<div class="field ex-hr' +
        (chosen[hc.id] ? '' : ' hide') +
        '" id="exHrBox"><label>' +
        ICON.flag +
        ' 班主任班 ' +
        esc(hc.name) +
        ' 还要录哪些科目 <span class="muted fw-normal">选填，只在这个班录</span></label>' +
        '<div class="chips" id="exSubs">' +
        pool
          .map(function (x) {
            return (
              '<button type="button" class="' +
              (subs[x.name] ? 'on' : '') +
              '" data-act="ex-sub" data-n="' +
              esc(x.name) +
              '">' +
              esc(x.name) +
              ' <span style="opacity:.6">' +
              x.full +
              '</span></button>'
            );
          })
          .join('') +
        '</div>' +
        '<div class="d-flex mt-2 align-items-center flex-wrap" style="gap:6px"><button type="button" class="btn btn-xs btn-light" data-act="ex-sub-all" data-v="1">全选</button><button type="button" class="btn btn-xs btn-ghost" data-act="ex-sub-all" data-v="0">不选</button><span class="muted" style="font-size:12px;margin-left:6px">满分在 设置 → 成绩线与科目 里改</span></div>' +
        '<label class="chk mt-2"><input type="checkbox" id="exOwn" data-chg="ex-own"' +
        (Sc.form.own ? ' checked' : '') +
        '> 这场考试有我教的' +
        esc(me) +
        '</label>' +
        '<div class="hint">选了其他科目，' +
        esc(hc.name) +
        ' 的成绩表会多出这几列，能算全科总分、名次和各科分析；其他班只录' +
        esc(me) +
        '。不勾「有我教的' +
        esc(me) +
        '」就是只有班主任班参加、只录其他科目的考试。</div></div>'
      : '') +
    '<div id="exOwnBox" class="' +
    (Sc.form.own ? '' : 'hide') +
    '"><div class="row2"><div class="field"><label>' +
    esc(me) +
    '满分</label><input class="form-control num" id="exFull" value="' +
    full +
    '" inputmode="numeric"' +
    (Sc.form.split ? ' disabled' : '') +
    '></div>' +
    '<div class="field"><label>录入方式</label><div class="seg light" id="exSplit"><button type="button" data-act="ex-split" data-v="0" class="' +
    (!Sc.form.split ? 'on' : '') +
    '">只录总分</button><button type="button" data-act="ex-split" data-v="1" class="' +
    (Sc.form.split ? 'on' : '') +
    '">按大题 / 题型录入</button></div></div></div>' +
    '<div id="exParts" class="' +
    (Sc.form.split ? '' : 'hide') +
    '"><div class="field"><label>分项与满分 <span class="muted" id="exPartSum" style="font-weight:400;margin-left:6px"></span></label><div class="sub-list d-flex flex-wrap gap-2" id="exPartList"></div>' +
    '<div class="d-flex flex-wrap align-items-center" style="gap:6px;margin-top:10px"><button type="button" class="btn btn-light btn-sm" data-act="ex-part-add">' +
    ICON.plus +
    '加一项</button><span class="muted" style="font-size:12px;margin-left:6px">常用：</span>' +
    PART_PRESETS.map(function (p, i) {
      return (
        '<button type="button" class="btn btn-xs btn-ghost" data-act="ex-part-preset" data-i="' +
        i +
        '">' +
        esc(p.t) +
        '</button>'
      );
    }).join('') +
    '</div>' +
    '<div class="hint mt-2">按大题录入后，分析页会算出每一项的得分率，方便找薄弱题型' +
    (ex && multiPart(ex) ? '；改名会让这一项已录的分数对不上' : '') +
    '</div></div></div></div>';
  UI.modal({
    title: isNew ? '新建考试' : '编辑考试',
    body: body,
    wide: true,
    foot:
      (isNew
        ? ''
        : '<button class="btn btn-ghost" data-act="exam-del" data-id="' +
          ex.id +
          '" style="margin-right:auto;color:var(--red)">' +
          ICON.trash +
          '删除考试</button>') +
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="exam-save" data-id="' +
      (ex ? ex.id : '') +
      '">' +
      (isNew ? '创建并录入' : '保存') +
      '</button>',
  });
  Sc.renderParts();
}
Sc.renderParts = function () {
  var f = Sc.form,
    el = $('#exPartList');
  if (!el) return;
  el.innerHTML = f.parts
    .map(function (p, i) {
      return (
        '<span class="sub-item d-inline-flex align-items-center"><input value="' +
        esc(p.name) +
        '" data-inp="ex-part-name" data-i="' +
        i +
        '" style="width:84px;text-align:left;padding:0 6px" aria-label="分项名称"><input value="' +
        p.full +
        '" data-inp="ex-part-full" data-i="' +
        i +
        '" aria-label="满分"><button type="button" data-act="ex-part-del" data-i="' +
        i +
        '" aria-label="删除">×</button></span>'
      );
    })
    .join('');
  Sc.partSum();
};
Sc.partSum = function () {
  var s = sum(
    Sc.form.parts.map(function (p) {
      return +p.full || 0;
    }),
  );
  var e = $('#exPartSum');
  if (e) e.textContent = '合计 ' + s + ' 分';
  if (Sc.form.split) {
    var f = $('#exFull');
    if (f) f.value = s;
  }
};
UI.act['ex-type'] = function (el) {
  $$('#exType button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['ex-cls'] = function (el) {
  var c = el.getAttribute('data-c');
  if (Sc.form.chosen[c]) delete Sc.form.chosen[c];
  else Sc.form.chosen[c] = 1;
  el.classList.toggle('on', !!Sc.form.chosen[c]);
  var box = $('#exHrBox');
  if (box && isHr(c)) box.classList.toggle('hide', !Sc.form.chosen[c]);
};
UI.act['ex-sub'] = function (el) {
  var n = el.getAttribute('data-n'),
    x = Sc.form.pool.filter(function (p) {
      return p.name === n;
    })[0];
  if (Sc.form.subs[n]) delete Sc.form.subs[n];
  else Sc.form.subs[n] = x ? x.full : 100;
  el.classList.toggle('on', !!Sc.form.subs[n]);
};
UI.act['ex-sub-all'] = function (el) {
  var on = el.getAttribute('data-v') === '1';
  Sc.form.subs = {};
  if (on)
    Sc.form.pool.forEach(function (p) {
      Sc.form.subs[p.name] = p.full;
    });
  $$('#exSubs button').forEach(function (b) {
    b.classList.toggle('on', on);
  });
};
UI.chg['ex-own'] = function (el) {
  Sc.form.own = el.checked;
  $('#exOwnBox').classList.toggle('hide', !el.checked);
};
UI.act['ex-split'] = function (el) {
  Sc.form.split = el.getAttribute('data-v') === '1';
  $$('#exSplit button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
  $('#exParts').classList.toggle('hide', !Sc.form.split);
  $('#exFull').disabled = Sc.form.split;
  if (Sc.form.split) Sc.partSum();
};
UI.inp['ex-part-name'] = function (el) {
  Sc.form.parts[+el.getAttribute('data-i')].name = el.value.trim();
};
UI.inp['ex-part-full'] = function (el) {
  var v = parseFloat(el.value);
  Sc.form.parts[+el.getAttribute('data-i')].full = v > 0 ? v : 0;
  Sc.partSum();
};
UI.act['ex-part-del'] = function (el) {
  if (Sc.form.parts.length <= 2) {
    UI.toast('至少两项；只要总分就选「只录总分」');
    return;
  }
  Sc.form.parts.splice(+el.getAttribute('data-i'), 1);
  Sc.renderParts();
};
UI.act['ex-part-add'] = function () {
  Sc.form.parts.push({ name: '第' + (Sc.form.parts.length + 1) + '题', full: 10 });
  Sc.renderParts();
};
UI.act['ex-part-preset'] = function (el) {
  var pr = PART_PRESETS[+el.getAttribute('data-i')],
    full = parseFloat($('#exFull').value) || defaultFull(S.settings.stage, S.settings.teacher.subject),
    acc = 0;
  Sc.form.parts = pr.parts.map(function (p, i) {
    var v = i === pr.parts.length - 1 ? full - acc : Math.round(full * p[1]);
    acc += v;
    return { name: p[0], full: v };
  });
  Sc.renderParts();
};
UI.act['exam-new'] = function () {
  if (!S.classes.length) {
    UI.toast('先到设置里添加班级');
    return;
  }
  examForm(null);
};
UI.act['exam-edit'] = function (el) {
  examForm(examById(el.getAttribute('data-id')));
};
UI.act['exam-save'] = function (el) {
  var id = el.getAttribute('data-id'),
    name = $('#exName').value.trim(),
    date = $('#exDate').value;
  if (!name) {
    $('#exName').focus();
    UI.toast('请填写考试名称');
    return;
  }
  if (!date) {
    UI.toast('请选择考试日期');
    return;
  }
  var cids = S.classes
    .filter(function (c) {
      return Sc.form.chosen[c.id];
    })
    .map(function (c) {
      return c.id;
    });
  if (!cids.length) {
    UI.toast('至少选一个班');
    return;
  }
  var hrId = S.settings.hr,
    withHr = !!hrId && cids.indexOf(hrId) >= 0,
    own = !withHr || Sc.form.own;
  var subs = withHr
    ? Sc.form.pool
        .filter(function (p) {
          return Sc.form.subs[p.name];
        })
        .map(function (p) {
          return { name: p.name, full: Sc.form.subs[p.name] };
        })
    : [];
  if (!own) {
    if (!subs.length) {
      UI.toast('不含' + ownName() + '的话，至少选一门其他科目');
      return;
    }
    cids = [hrId];
  }
  var type = ($('#exType .on') || {}).textContent || '其他',
    parts;
  if (!own) parts = id ? examById(id).parts : [{ name: '成绩', full: 100 }];
  else if (Sc.form.split) {
    parts = Sc.form.parts.filter(function (p) {
      return p.name && p.full > 0;
    });
    var names = {};
    if (
      parts.some(function (p) {
        if (names[p.name]) return true;
        names[p.name] = 1;
        return false;
      })
    ) {
      UI.toast('分项名称不能重复');
      return;
    }
    if (parts.length < 2) {
      UI.toast('按大题录入至少要两项');
      return;
    }
  } else {
    var full = parseFloat($('#exFull').value);
    if (!(full > 0)) {
      UI.toast('请填写满分');
      return;
    }
    parts = [{ name: '成绩', full: full }];
  }
  if (id) {
    var ex = examById(id);
    if (multiPart(ex) && parts.length === 1) {
      // 分项改为只录总分：把已录的分项合计成总分
      Object.keys(ex.scores).forEach(function (sid) {
        var t = stuTotal(ex, sid);
        var row = ex.scores[sid];
        if (t !== null) row['成绩'] = t;
        else if (stuAbsent(ex, sid)) row['成绩'] = null;
      });
    }
    ex.name = name;
    ex.date = date;
    ex.type = type;
    ex.cids = cids;
    ex.parts = parts;
    ex.subs = subs;
    if (!ex.ss) ex.ss = {};
    if (own) delete ex.own;
    else ex.own = false;
  } else {
    var nx = {
      id: uid('ex'),
      name: name,
      date: date,
      type: type,
      cids: cids,
      parts: parts,
      scores: {},
      subs: subs,
      ss: {},
    };
    if (!own) nx.own = false;
    collections.exams.add(nx);
    Sc.exam = nx.id;
    Sc.cid = withHr ? hrId : cids[0];
  }
  save();
  UI.closeModal();
  UI.go('scores');
  setTimeout(function () {
    var c = cellAt(0, 0);
    if (c && !id) c.focus();
  }, 50);
};
UI.act['exam-del'] = function (el) {
  var ex = examById(el.getAttribute('data-id'));
  UI.confirm(
    '删除考试',
    '确定删除「' + esc(ex.name) + '」及其全部成绩吗？此操作无法恢复。',
    '删除',
    function () {
      collections.exams.removeWhere((e) => e.id === ex.id);
      Sc.exam = null;
      save();
      UI.go('scores');
      UI.toast('已删除');
    },
    true,
  );
};
UI.act['score-export'] = function (el) {
  var ex = examById(el.getAttribute('data-id')),
    ri = rankInfo(ex),
    multi = multiPart(ex),
    full = isHrFull(ex),
    own = exOwn(ex),
    hr = hrRank(ex);
  var others = full
    ? hrSubs(ex).filter(function (x) {
        return !x.own;
      })
    : [];
  function cell(v) {
    return v === null ? '缺考' : v === undefined ? '' : v;
  }
  var rows = [
    ['班级', '学号', '姓名']
      .concat(
        own && multi
          ? ex.parts.map(function (p) {
              return p.name;
            })
          : [],
      )
      .concat(own ? [ownName(), '班内名次', '平行班名次'] : [])
      .concat(
        others.map(function (x) {
          return x.name;
        }),
      )
      .concat(full ? ['全科总分', '全科名次'] : []),
  ];
  ex.cids.forEach(function (cid) {
    var c = clsById(cid);
    if (!c) return;
    studentsOf(cid).forEach(function (st) {
      var row = ex.scores[st.id] || {},
        r = ri.m[st.id],
        h = isHr(cid) ? hr.m[st.id] : null;
      rows.push(
        [c.name, st.no, st.name]
          .concat(
            own && multi
              ? ex.parts.map(function (p) {
                  return cell(row[p.name]);
                })
              : [],
          )
          .concat(
            own ? [r ? r.total : stuAbsent(ex, st.id) ? '缺考' : '', r ? r.crank : '', r ? r.rank : ''] : [],
          )
          .concat(
            others.map(function (x) {
              return isHr(cid) ? cell(hrVal(ex, st.id, x)) : '';
            }),
          )
          .concat(full ? [h ? h.total : '', h ? h.rank : ''] : []),
      );
    });
  });
  downloadFile(ex.name + '-成绩.csv', toCSV(rows), 'text/csv;charset=utf-8');
};
UI.act['score-import'] = function (el) {
  var ex = examById(el.getAttribute('data-id')),
    multi = multiPart(ex);
  UI.modal({
    title: '按表头导入成绩 · ' + esc(ex.name),
    wide: true,
    body:
      '<p style="margin:0 0 12px;color:var(--ink2);line-height:1.7;font-size:13px">从 Excel 复制带表头的成绩表粘贴进来（列的顺序不限，几个班可以放在一张表里）。需要有「姓名」或「学号」列；' +
      (multi
        ? '分项列名要和考试里的一致：' +
          ex.parts
            .map(function (p) {
              return '<span class="badge gray" style="margin:0 2px">' + esc(p.name) + '</span>';
            })
            .join('')
        : '分数列叫「成绩」「分数」「总分」或「' + esc(S.settings.teacher.subject || '数学') + '」都可以') +
      '。重名的同学请带上学号或「班级」列。</p>' +
      '<textarea class="form-control" id="scImp" style="min-height:200px;font-family:var(--num);font-size:12.5px" placeholder="学号	姓名	' +
      (multi
        ? ex.parts
            .map(function (p) {
              return p.name;
            })
            .join('	')
        : '成绩') +
      '" data-inp="sc-imp-prev"></textarea><div class="muted" id="scImpInfo" style="font-size:12.5px;margin-top:8px"></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="sc-imp-go" data-id="' +
      ex.id +
      '">导入</button>',
  });
};
function scImpParse(ex) {
  var rows = parseTable($('#scImp').value);
  if (rows.length < 2) return null;
  var head = rows[0].map(function (x) {
    return x.replace(/\s/g, '');
  });
  var ni = head.indexOf('姓名'),
    noi = head.indexOf('学号'),
    ci = head.indexOf('班级');
  if (ni < 0) ni = head.indexOf('名字');
  var cols = {};
  if (!exOwn(ex)) {
  } else if (multiPart(ex))
    ex.parts.forEach(function (p) {
      var i = head.indexOf(p.name);
      if (i >= 0) cols[p.name] = i;
    });
  else
    [S.settings.teacher.subject, '成绩', '分数', '得分']
      .concat(isHrFull(ex) ? [] : ['总分'])
      .some(function (k) {
        var i = k ? head.indexOf(k) : -1;
        if (i >= 0) {
          cols[ex.parts[0].name] = i;
          return true;
        }
        return false;
      });
  var ss = {};
  if (isHrFull(ex))
    hrSubs(ex).forEach(function (x) {
      if (!x.own) {
        var i = head.indexOf(x.name);
        if (i >= 0) ss[x.name] = i;
      }
    });
  return { rows: rows.slice(1), ni: ni, noi: noi, ci: ci, cols: cols, ss: ss };
}
function findStuIn(ex, name, no, cname) {
  name = (name || '').trim();
  no = (no || '').trim();
  cname = (cname || '').replace(/\s/g, '');
  var pool = [];
  ex.cids.forEach(function (c) {
    var k = clsById(c);
    if (k && (!cname || k.name.replace(/\s/g, '') === cname)) pool = pool.concat(k.students);
  });
  var byName = name
    ? pool.filter(function (s) {
        return s.name === name;
      })
    : [];
  if (no) {
    // 几个班一起考时，各班学号可能都从 01 开始：学号 + 姓名一起对；只有学号对得上一个人、且这个名字不是别人的，才只认学号
    var byNo = pool.filter(function (s) {
      return String(s.no) === no;
    });
    var both = byNo.filter(function (s) {
      return byName.indexOf(s) >= 0;
    });
    if (both.length === 1) return both[0];
    if (both.length > 1) return null;
    if (byNo.length === 1 && (!name || !byName.length)) return byNo[0];
    if (byNo.length) return null;
  }
  if (byName.length === 1) return byName[0];
  return null; // 重名、学号重复或对不上时不猜，避免写错人
}
UI.inp['sc-imp-prev'] = function () {
  var ex = examById(Sc.exam),
    p = scImpParse(ex),
    info = $('#scImpInfo');
  if (!p) {
    info.textContent = '';
    return;
  }
  if (p.ni < 0 && p.noi < 0) {
    info.innerHTML = '<span class="dn">没找到「姓名」或「学号」列</span>';
    return;
  }
  var matched = 0;
  p.rows.forEach(function (r) {
    if (findStuIn(ex, r[p.ni], r[p.noi], p.ci >= 0 ? r[p.ci] : '')) matched++;
  });
  info.textContent =
    '共 ' +
    p.rows.length +
    ' 行，匹配到 ' +
    matched +
    ' 名学生' +
    (matched < p.rows.length
      ? '（' + (p.rows.length - matched) + ' 行对不上：名字或学号没找到，或者重名 / 学号重复又没写班级）'
      : '') +
    '；识别到的分数列：' +
    (Object.keys(p.cols)
      .map(function (k) {
        return multiPart(ex) ? k : ownName();
      })
      .concat(Object.keys(p.ss))
      .join('、') || '无');
};
UI.act['sc-imp-go'] = function (el) {
  var ex = examById(el.getAttribute('data-id')),
    p = scImpParse(ex);
  if (!p || (p.ni < 0 && p.noi < 0)) {
    UI.toast('没有识别到姓名或学号列');
    return;
  }
  if (!Object.keys(p.cols).length && !Object.keys(p.ss).length) {
    UI.toast('没有识别到分数列');
    return;
  }
  var n = 0,
    miss = [];
  p.rows.forEach(function (r) {
    var st = findStuIn(ex, r[p.ni], r[p.noi], p.ci >= 0 ? r[p.ci] : '');
    if (!st) {
      miss.push(r[p.ni] || r[p.noi]);
      return;
    }
    Object.keys(p.cols).forEach(function (sub) {
      var v = parseScore(r[p.cols[sub]]);
      if (v !== undefined) setScore(ex, st.id, sub, v);
    });
    if (isHrStu(st.id))
      Object.keys(p.ss).forEach(function (sub) {
        var v = parseScore(r[p.ss[sub]]);
        if (v !== undefined) setSub(ex, st.id, sub, v);
      });
    n++;
  });
  save();
  UI.closeModal();
  UI.go('scores');
  UI.toast(
    '导入 ' +
      n +
      ' 名学生的成绩' +
      (miss.length
        ? '，' +
          miss.length +
          ' 行没对上（' +
          miss.slice(0, 4).join('、') +
          (miss.length > 4 ? '等' : '') +
          '）。重名或各班学号重复时，表里带上学号和「班级」列'
        : ''),
    miss.length ? 5000 : 0,
  );
};

export { Sc };
