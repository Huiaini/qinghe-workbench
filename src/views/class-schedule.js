import { CLASS_COLORS } from '../stores/schema.js';
import { ART } from '../components/art.js';
import {
  ownName,
  CTT_EXTRA,
  hrCls,
  cttCell,
  classDay,
  periodState,
  cttFilled,
  classNow,
  periodShort,
  cttOf,
} from '../stores/homeroom.js';
import { S, save } from '../stores/session.js';
import { TT, weekDates, weekTitle, isWeekend } from './timetable.js';
import { esc, todayStr, WEEK, fmtShort, parseDate, $ } from '../utils/common.js';
import { UI, ICON } from '../components/shell.js';
import { dow7, clsById } from '../stores/classes.js';
import { periodById } from '../stores/teaching.js';
/* =========================================================
   课表 · 班级课表（班主任班）：每周固定的全部科目，按日期显示上课进度；
   我自己在这个班的课从「我的课表」自动带入；支持从 Excel / WPS 整表粘贴、打印
   ========================================================= */
var SUB_COLORS = {
  语文: '#e4573d',
  数学: '#2f7be5',
  英语: '#7a5af5',
  物理: '#0f9b8e',
  化学: '#1597c4',
  生物: '#3b9e4f',
  科学: '#3b9e4f',
  道法: '#cf4a6b',
  政治: '#cf4a6b',
  历史: '#b67a1c',
  地理: '#2e9469',
  体育: '#ee8a12',
  音乐: '#d4569c',
  美术: '#c2569c',
  信息: '#5a55d8',
  班会: '#e5483b',
  自习: '#8b9099',
  劳动: '#8a6d3b',
  心理: '#13a6a0',
  阅读: '#b67a1c',
};
function subColor(n) {
  return SUB_COLORS[n] || CLASS_COLORS[ART.hash(String(n)) % CLASS_COLORS.length];
}
function cttChoices() {
  var out = [ownName()];
  (S.settings.subjects || []).forEach(function (s) {
    if (out.indexOf(s.name) < 0) out.push(s.name);
  });
  CTT_EXTRA.forEach(function (x) {
    if (out.indexOf(x) < 0) out.push(x);
  });
  Object.keys(S.ctt[S.settings.hr] || {}).forEach(function (k) {
    var v = S.ctt[S.settings.hr][k];
    if (v && out.indexOf(v) < 0) out.push(v);
  });
  return out;
}
function ttViewSeg() {
  var c = hrCls();
  if (!c) return '';
  return (
    '<div class="seg light tt-view"><button data-act="tt-view" data-v="mine" class="' +
    (TT.view !== 'class' ? 'on' : '') +
    '">我的课表</button><button data-act="tt-view" data-v="class" class="' +
    (TT.view === 'class' ? 'on' : '') +
    '"><i class="hr-flag fw-bold">班</i>' +
    esc(c.name) +
    '</button></div>'
  );
}
UI.act['tt-view'] = function (el) {
  TT.view = el.getAttribute('data-v');
  UI.rerender();
};
function dayOff(ds) {
  return (
    S.changes.filter(function (c) {
      return c.date === ds && c.pid === '*';
    })[0] || null
  );
}
/* 某个日期这个班的课：实际（含调课、停课）+ 每周固定，用来画格子 */
function cttCellView(cid, ds, w, p) {
  var fixed = w <= S.settings.days ? cttCell(cid, w, p.id) : null,
    act = null;
  classDay(cid, ds).forEach(function (x) {
    if (x.pid === p.id) act = x;
  });
  return { fixed: fixed, act: act, off: dayOff(ds) };
}
function cttSlotHTML(v, ds, p) {
  var t = todayStr();
  if (v.off) return v.fixed ? '<div class="slot cancel"><b>' + esc(v.fixed.sub) + '</b></div>' : '';
  if (!v.act) {
    if (v.fixed && v.fixed.mine)
      return '<div class="slot cancel"><b>' + esc(v.fixed.sub) + '</b><span>调走 / 停课</span></div>';
    return '<div class="add-hint">+</div>';
  }
  var a = v.act,
    col = subColor(a.sub),
    stt = ds <= t ? periodState(p, ds) : 'future';
  var moved = a.mine && (!v.fixed || !v.fixed.mine);
  return (
    '<div class="slot ctt-slot' +
    (a.mine ? ' mine' : '') +
    (stt === 'past' ? ' done' : '') +
    (stt === 'now' ? ' now' : '') +
    '" style="border-left-color:' +
    col +
    ';background:' +
    col +
    '14"><b>' +
    esc(a.sub) +
    '</b>' +
    (a.mine ? '<span>我的课</span>' : '') +
    (stt === 'past'
      ? '<i class="ok">✓</i>'
      : stt === 'now'
        ? '<i class="flag" style="background:var(--ink);color:#fff">上课中</i>'
        : moved
          ? '<i class="flag">调</i>'
          : '') +
    '</div>'
  );
}
function cttRender(main) {
  var c = hrCls(),
    cid = c.id,
    st = S.settings,
    dates = weekDates(TT.week),
    t = todayStr();
  var h =
    '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">课表</h1><div class="page-desc">班级课表 · ' +
    weekTitle(TT.week) +
    '</div></div>' +
    '<div class="seg light" style="margin-left:6px"><button data-act="tt-week" data-d="-1" aria-label="上一周">' +
    ICON.back +
    '</button><button data-act="tt-week" data-d="0" class="' +
    (TT.week === (isWeekend() ? 1 : 0) ? 'on' : '') +
    '">' +
    (isWeekend() ? '下周' : '本周') +
    '</button><button data-act="tt-week" data-d="1" aria-label="下一周">' +
    ICON.fwd +
    '</button></div>' +
    ttViewSeg() +
    '<div class="grow"></div><button class="btn btn-light" data-act="ctt-paste">' +
    ICON.clip +
    '从表格粘贴</button><button class="btn btn-light" data-act="ctt-print">' +
    ICON.print +
    '打印</button></div>';
  if (!cttFilled(cid))
    h +=
      '<div class="paste-hint d-flex align-items-center">' +
      ICON.cal +
      '<span>点格子填写 ' +
      esc(c.name) +
      ' 每周的课，你自己在这个班的' +
      esc(ownName()) +
      '课会从「我的课表」自动带进来。手头有 Excel 课表的话，整张复制后点「从表格粘贴」更快。</span></div>';
  h += '<div class="tt-layout"><div class="tt-wrap"><table class="tt ctt"><thead><tr><th class="p-col"></th>';
  for (var i = 0; i < st.days; i++) {
    var ds = dates[i],
      off = dayOff(ds);
    h +=
      '<th class="' +
      (ds === t ? 'today' : '') +
      '" data-act="tt-day" data-date="' +
      ds +
      '" title="设置这天停课或放假">周' +
      WEEK[(i + 1) % 7] +
      '<small>' +
      fmtShort(ds) +
      (off ? ' · ' + esc(off.note || '停课') : '') +
      '</small></th>';
  }
  h += '</tr></thead><tbody>';
  st.periods.forEach(function (p) {
    h += '<tr><th>' + esc(p.name) + '<small>' + esc(p.start) + '–' + esc(p.end) + '</small></th>';
    for (var j = 0; j < st.days; j++) {
      var dd = dates[j],
        v = cttCellView(cid, dd, j + 1, p);
      h +=
        '<td class="' +
        (dd === t ? 'today ' : '') +
        (v.off ? 'off' : '') +
        '" data-act="ctt-cell" data-w="' +
        (j + 1) +
        '" data-pid="' +
        p.id +
        '" data-date="' +
        dd +
        '">' +
        cttSlotHTML(v, dd, p) +
        '</td>';
    }
    h += '</tr>';
  });
  h += '</tbody></table></div><div>';
  // 右侧：今天的进度
  var todayIn = dates.indexOf(t) >= 0 && dow7(parseDate(t)) <= st.days,
    ls = todayIn ? classDay(cid, t) : [];
  h +=
    '<div class="card mb-3"><div class="card-title">' +
    (todayIn ? '今天 · 周' + WEEK[parseDate(t).getDay()] : '今天') +
    '</div>';
  if (ls.length) {
    var done = ls.filter(function (x) {
        return periodState(x.p, t) === 'past';
      }).length,
      now = classNow(cid);
    h +=
      '<div class="panel-sub">' +
      (done === ls.length
        ? '今天的课都上完了'
        : now
          ? '正在上：' + esc(now.p.name) + ' ' + esc(now.sub)
          : '已上 ' + done + ' / ' + ls.length + ' 节') +
      '</div>' +
      '<div class="ctt-bar"><i style="width:' +
      Math.round((done / ls.length) * 100) +
      '%"></i></div><div class="ctt-today d-flex flex-column">' +
      ls
        .map(function (x) {
          var s2 = periodState(x.p, t);
          return (
            '<div class="' +
            s2 +
            (x.mine ? ' mine' : '') +
            '"><span class="pn">' +
            esc(periodShort(x.p.name)) +
            '</span><i class="cdot" style="background:' +
            subColor(x.sub) +
            '"></i><b>' +
            esc(x.sub) +
            '</b><span class="tm">' +
            esc(x.p.start) +
            '</span>' +
            (s2 === 'past' ? '<em>✓</em>' : s2 === 'now' ? '<em class="nw">上课中</em>' : '') +
            '</div>'
          );
        })
        .join('') +
      '</div>';
  } else
    h +=
      '<div class="muted wb-note">' +
      (todayIn && dayOff(t)
        ? '今天' + esc(dayOff(t).note || '停课') + '，没有课。'
        : todayIn
          ? '今天这个班还没有排课，点左边格子填写。'
          : '今天不是上课日。') +
      '</div>';
  h +=
    '<div class="muted" style="font-size:12px;margin-top:12px;line-height:1.7">课堂黑板左侧的「今日课程」每天按星期自动换，上完的课自动打勾。</div></div>';
  // 每周课时
  var cnt = {},
    tot = 0;
  for (var w = 1; w <= st.days; w++)
    st.periods.forEach(function (p) {
      var x = cttCell(cid, w, p.id);
      if (x) {
        cnt[x.sub] = (cnt[x.sub] || 0) + 1;
        tot++;
      }
    });
  var ks = Object.keys(cnt).sort(function (a, b) {
    return cnt[b] - cnt[a];
  });
  h +=
    '<div class="card"><div class="card-title">每周课时</div><div class="panel-sub">按每周固定课表，共 ' +
    tot +
    ' 节</div>' +
    (ks.length
      ? '<div class="ctt-count d-flex flex-wrap">' +
        ks
          .map(function (k) {
            return (
              '<span><i class="cdot" style="background:' +
              subColor(k) +
              '"></i>' +
              esc(k) +
              '<b>' +
              cnt[k] +
              '</b></span>'
            );
          })
          .join('') +
        '</div>'
      : '<div class="muted wb-caption">还没有填写</div>') +
    '</div></div></div></div>';
  main.innerHTML = h;
}

/* ---------- 编辑一个格子 ---------- */
var CTT = { w: 1, pid: '', ds: '' };
UI.act['ctt-cell'] = function (el) {
  var w = +el.getAttribute('data-w'),
    pid = el.getAttribute('data-pid'),
    ds = el.getAttribute('data-date'),
    c = hrCls(),
    p = periodById(pid);
  var my = S.tt[w + '|' + pid];
  if (my && my.cid === c.id && my.kind === '正课') {
    UI.act['tt-cell'](el);
    return;
  } // 我自己的课：直接用「我的课表」的编辑（含调课）
  CTT = { w: w, pid: pid, ds: ds };
  var cur = cttOf(c.id)[w + '|' + pid] || '',
    ch = cttChoices();
  var body =
    '<div class="field"><label>这节上什么课</label><div class="chips ctt-chips">' +
    ch
      .map(function (s) {
        return (
          '<button type="button" data-act="ctt-pick" data-v="' +
          esc(s) +
          '" class="' +
          (s === cur ? 'on' : '') +
          '"><i class="cdot" style="background:' +
          subColor(s) +
          ';margin-right:6px;vertical-align:0"></i>' +
          esc(s) +
          '</button>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="field"><label>其他课程</label><input class="form-control" id="cttCustom" maxlength="8" placeholder="如：综合实践、书法，回车保存" value="' +
    (ch.indexOf(cur) < 0 ? esc(cur) : '') +
    '" data-key="ctt-custom"></div>' +
    '<label class="chk"><input type="checkbox" id="cttCont"' +
    (TT.cont ? ' checked' : '') +
    ' data-chg="ctt-cont"> 连续填写：选好后自动跳到这一天的下一节</label>' +
    (my && my.cid !== c.id
      ? '<div class="hint mt-2">这节你在 ' +
        esc((clsById(my.cid) || {}).name || '别的地方') +
        ' 有' +
        esc(my.kind) +
        '。</div>'
      : '');
  UI.modal({
    title:
      '周' +
      WEEK[w % 7] +
      ' ' +
      esc(p.name) +
      ' <span class="muted fw-normal" style="font-size:13px;margin-left:6px">' +
      esc(c.name) +
      ' · ' +
      p.start +
      '–' +
      p.end +
      '</span>',
    body: body,
    noFocus: true,
    foot:
      (cur
        ? '<button class="btn btn-light" data-act="ctt-pick" data-v="" style="margin-right:auto">清空这一格</button>'
        : '') +
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ctt-custom-ok">保存</button>',
  });
};
UI.chg['ctt-cont'] = function (el) {
  TT.cont = el.checked;
};
function cttSet(v) {
  var c = hrCls(),
    m = cttOf(c.id),
    k = CTT.w + '|' + CTT.pid;
  if (v) m[k] = v;
  else delete m[k];
  save();
  var cont = $('#cttCont') && $('#cttCont').checked;
  UI.closeModal();
  UI.rerender();
  if (cont) {
    var ps = S.settings.periods,
      i = ps
        .map(function (p) {
          return p.id;
        })
        .indexOf(CTT.pid);
    if (i >= 0 && i < ps.length - 1) {
      var td = $('[data-act="ctt-cell"][data-w="' + CTT.w + '"][data-pid="' + ps[i + 1].id + '"]');
      if (td) UI.act['ctt-cell'](td);
    } else if (CTT.w < S.settings.days) {
      var td2 = $('[data-act="ctt-cell"][data-w="' + (CTT.w + 1) + '"][data-pid="' + ps[0].id + '"]');
      if (td2) UI.act['ctt-cell'](td2);
    }
  }
}
UI.act['ctt-pick'] = function (el) {
  cttSet(el.getAttribute('data-v'));
};
UI.act['ctt-custom-ok'] = function () {
  var v = ($('#cttCustom').value || '').trim(),
    on = $('.ctt-chips button.on');
  if (v) cttSet(v);
  else if (on) cttSet(on.getAttribute('data-v'));
  else UI.closeModal();
};
UI.key['ctt-custom'] = function (el, e) {
  if (e.key === 'Enter') {
    e.preventDefault();
    UI.act['ctt-custom-ok']();
  }
};

/* ---------- 从 Excel / WPS 粘贴整张课表 ---------- */
var DAY_CH = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 日: 7, 天: 7 };
function cttParse(text, startIdx) {
  var rows = String(text || '')
    .split(/\r?\n/)
    .filter(function (l) {
      return l.replace(/\s/g, '');
    })
    .map(function (l) {
      return (l.indexOf('\t') >= 0 ? l.split('\t') : l.trim().split(/\s+/)).map(function (x) {
        return x.trim();
      });
    });
  if (!rows.length) return null;
  var ps = S.settings.periods,
    dayCols = null,
    labelCol = false;
  function dayOfCell(x) {
    var m = /(?:周|星期|礼拜)\s*([一二三四五六日天])/.exec(x);
    return m
      ? DAY_CH[m[1]]
      : /^mon/i.test(x)
        ? 1
        : /^tue/i.test(x)
          ? 2
          : /^wed/i.test(x)
            ? 3
            : /^thu/i.test(x)
              ? 4
              : /^fri/i.test(x)
                ? 5
                : 0;
  }
  if (
    rows[0].some(function (x) {
      return dayOfCell(x);
    })
  ) {
    dayCols = {};
    rows[0].forEach(function (x, i) {
      var d = dayOfCell(x);
      if (d) dayCols[i] = d;
    });
    labelCol = !dayCols[0];
    rows = rows.slice(1);
  }
  function periodOf(x) {
    x = String(x || '').replace(/\s/g, '');
    if (!x) return null;
    for (var i = 0; i < ps.length; i++) if (ps[i].name === x || periodShort(ps[i].name) === x) return i;
    var m = /^第?([0-9一二三四五六七八九十]+)节?$/.exec(x);
    if (m) {
      var n = /\d/.test(m[1]) ? +m[1] : '一二三四五六七八九十'.indexOf(m[1]) + 1;
      for (var j = 0; j < ps.length; j++) if (ps[j].name === '第' + n + '节') return j;
    }
    if (/早/.test(x)) {
      for (var k = 0; k < ps.length; k++) if (/早/.test(ps[k].name)) return k;
    }
    if (/课后/.test(x)) {
      for (var q = 0; q < ps.length; q++) if (/课后/.test(ps[q].name)) return q;
    }
    return null;
  }
  if (!dayCols) {
    var hits = rows.filter(function (r) {
      return periodOf(r[0]) !== null;
    }).length;
    labelCol = hits >= Math.max(1, rows.length / 2);
    dayCols = {};
    var ncol =
      Math.max.apply(
        null,
        rows.map(function (r) {
          return r.length;
        }),
      ) - (labelCol ? 1 : 0);
    for (var d = 0; d < Math.min(ncol, 7); d++) dayCols[d + (labelCol ? 1 : 0)] = d + 1;
  }
  var out = [],
    used = {},
    seq = startIdx;
  rows.forEach(function (r) {
    var pi = labelCol ? periodOf(r[0]) : null;
    if (pi === null) {
      while (seq < ps.length && used[seq]) seq++;
      pi = seq < ps.length ? seq : null;
      seq++;
    }
    if (pi === null || used[pi]) return;
    used[pi] = 1;
    var cells = {};
    Object.keys(dayCols).forEach(function (ci) {
      var v = String(r[+ci] || '')
        .split(/[（(\n]/)[0]
        .trim();
      if (/^[-—/\\·.、]+$/.test(v) || /^(无|空)$/.test(v)) v = '';
      cells[dayCols[ci]] = v.slice(0, 8);
    });
    out.push({ pi: pi, cells: cells });
  });
  var days = [];
  Object.keys(dayCols).forEach(function (k) {
    if (days.indexOf(dayCols[k]) < 0) days.push(dayCols[k]);
  });
  days.sort();
  return {
    rows: out.sort(function (a, b) {
      return a.pi - b.pi;
    }),
    days: days,
    labelCol: labelCol,
  };
}
function cttDefaultStart() {
  var ps = S.settings.periods;
  for (var i = 0; i < ps.length; i++) if (ps[i].name === '第1节') return i;
  return 0;
}
UI.act['ctt-paste'] = function () {
  var c = hrCls();
  UI.modal({
    title: '从表格粘贴 ' + esc(c.name) + ' 课表',
    wide: true,
    body:
      '<p style="margin:0 0 10px;color:var(--ink2);font-size:13px;line-height:1.7">在 Excel / WPS 里选中整张课表（带不带「周一…周五」表头、带不带「第1节」那一列都可以），复制后粘贴到下面。格子里括号后面的老师名字会自动去掉。</p>' +
      '<textarea class="form-control" id="cttPaste" rows="7" style="height:auto;font-family:var(--num);font-size:12.5px" placeholder="节次\t周一\t周二\t周三\t周四\t周五&#10;第1节\t语文\t数学\t英语\t语文\t物理&#10;第2节\t数学\t英语\t语文\t历史\t英语" data-inp="ctt-paste-inp"></textarea>' +
      '<div class="row2 mt-2"><div class="field" style="margin:0"><label>没有节次列时，第一行对应</label><select class="form-select" id="cttStart" data-chg="ctt-paste-inp">' +
      S.settings.periods
        .map(function (p, i) {
          return (
            '<option value="' +
            i +
            '"' +
            (i === cttDefaultStart() ? ' selected' : '') +
            '>' +
            esc(p.name) +
            ' ' +
            p.start +
            '</option>'
          );
        })
        .join('') +
      '</select></div><div></div></div>' +
      '<div id="cttPrev" style="margin-top:12px"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ctt-paste-ok" id="cttPasteOk" disabled>导入</button>',
  });
};
UI.inp['ctt-paste-inp'] = function () {
  var r = cttParse($('#cttPaste').value, +$('#cttStart').value),
    box = $('#cttPrev'),
    ok = $('#cttPasteOk');
  if (!r || !r.rows.length || !r.days.length) {
    box.innerHTML = '';
    ok.disabled = true;
    return;
  }
  var ps = S.settings.periods,
    n = 0;
  var h =
    '<table class="table table-hover ctt-prev"><thead><tr><th></th>' +
    r.days
      .map(function (d) {
        return '<th>周' + WEEK[d % 7] + '</th>';
      })
      .join('') +
    '</tr></thead><tbody>' +
    r.rows
      .map(function (row) {
        return (
          '<tr><th>' +
          esc(ps[row.pi].name) +
          '</th>' +
          r.days
            .map(function (d) {
              var v = row.cells[d] || '';
              if (v) n++;
              return (
                '<td>' +
                (v
                  ? '<i class="cdot" style="background:' + subColor(v) + '"></i>' + esc(v)
                  : '<span class="muted">—</span>') +
                '</td>'
              );
            })
            .join('') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table>';
  box.innerHTML =
    '<div class="muted" style="font-size:12.5px;margin-bottom:6px">识别到 ' +
    r.rows.length +
    ' 节 × ' +
    r.days.length +
    ' 天，共 ' +
    n +
    ' 节课。' +
    (r.labelCol ? '按节次列对应。' : '按顺序从「' + esc(ps[+$('#cttStart').value].name) + '」开始对应。') +
    '导入后会覆盖这些格子。</div>' +
    h;
  ok.disabled = !n;
};
UI.chg['ctt-paste-inp'] = UI.inp['ctt-paste-inp'];
UI.act['ctt-paste-ok'] = function () {
  var r = cttParse($('#cttPaste').value, +$('#cttStart').value);
  if (!r) return;
  var c = hrCls(),
    m = cttOf(c.id),
    ps = S.settings.periods,
    n = 0;
  r.rows.forEach(function (row) {
    r.days.forEach(function (d) {
      var k = d + '|' + ps[row.pi].id,
        v = row.cells[d];
      if (v) {
        m[k] = v;
        n++;
      } else delete m[k];
    });
  });
  save();
  UI.closeModal();
  UI.rerender();
  UI.toast('已导入 ' + n + ' 节课');
};

/* ---------- 打印班级课表 ---------- */
UI.act['ctt-print'] = function () {
  var st = S.settings,
    c = hrCls(),
    h = '';
  h +=
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
    esc(c.name) +
    ' 课表</title><style>body{font-family:"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;color:#171717}h1{font-size:22px;text-align:center;margin:0 0 4px}p{text-align:center;color:#777;margin:0 0 16px;font-size:12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cfcfcc;padding:8px 6px;text-align:center;font-size:15px;height:46px}th{background:#f5f5f4;font-size:13px}th small{display:block;color:#888;font-size:11px;font-weight:400}@media print{body{padding:0}}</style></head><body>';
  h +=
    '<h1>' +
    esc(c.name) +
    ' 课程表</h1><p>' +
    esc(st.school || '') +
    ' ' +
    esc(st.term || '') +
    ' · 班主任 ' +
    esc(st.teacher.name) +
    '</p><table><tr><th>节次</th>';
  for (var i = 1; i <= st.days; i++) h += '<th>周' + WEEK[i % 7] + '</th>';
  h += '</tr>';
  st.periods.forEach(function (p) {
    var any = false,
      row = '<tr><th>' + esc(p.name) + '<small>' + p.start + '–' + p.end + '</small></th>';
    for (var d = 1; d <= st.days; d++) {
      var x = cttCell(c.id, d, p.id);
      if (x) any = true;
      row += '<td>' + (x ? esc(x.sub) : '') + '</td>';
    }
    if (any) h += row + '</tr>';
  });
  h += '</table><script>setTimeout(function(){window.print()},300)<\/script></body></html>';
  var w = window.open('', '_blank');
  if (!w) {
    UI.toast('浏览器拦截了新窗口，请允许弹出窗口');
    return;
  }
  w.document.write(h);
  w.document.close();
};

export { cttRender, ttViewSeg };
