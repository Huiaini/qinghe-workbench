import { records as collections } from '../stores/collections.js';
import { dow7, weekNo, clsById, addDays } from '../stores/classes.js';
import { S, save } from '../stores/session.js';
import { todayStr, fmtMD, esc, WEEK, fmtShort, parseDate, $, uid, $$, deepClone } from '../utils/common.js';
import { slotTitle, lessonState, activeOn, lessonsOn, weeklyCount, periodById } from '../stores/teaching.js';
import { clsColor, SLOT_KINDS, CLASS_KINDS } from '../stores/schema.js';
import { UI, ICON, downloadFile } from '../components/shell.js';
import { hrCls } from '../stores/homeroom.js';
import { cttRender, ttViewSeg } from './class-schedule.js';
/* =========================================================
   课表 · 每周固定课表、按周查看、调课 / 代课 / 停课、课时统计、打印、导出到手机日历
   ========================================================= */
var TT = { week: null, cell: null, view: 'mine', cont: true };
function isWeekend() {
  return dow7(new Date()) > S.settings.days;
}
function weekDates(off) {
  var n = new Date();
  n = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  var mon = new Date(n.getFullYear(), n.getMonth(), n.getDate() - (dow7(n) - 1) + off * 7),
    out = [];
  for (var i = 0; i < 7; i++)
    out.push(todayStr(new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i)));
  return out;
}
function weekTitle(off) {
  var ds = weekDates(off),
    wk = weekNo(ds[0]);
  var lb = off === 0 ? '本周' : off === 1 ? '下周' : off === -1 ? '上周' : '';
  return (
    (lb ? lb + ' · ' : '') +
    (wk ? '第 ' + wk + ' 周 · ' : '') +
    fmtMD(ds[0]) +
    ' – ' +
    fmtMD(ds[S.settings.days - 1])
  );
}
function slotHTML(e, ds) {
  if (!e) return '<div class="add-hint">+</div>';
  if (e.cancelled) {
    return (
      '<div class="slot cancel"><b>' +
      esc(slotTitle(e.base)) +
      '</b><span>' +
      esc((e.off || e.change || {}).note || '停课') +
      '</span><i class="flag" style="background:var(--fill);color:var(--ink2)">停</i></div>'
    );
  }
  var sl = e.slot,
    c = sl.cid ? clsById(sl.cid) : null,
    col = c ? clsColor(c) : '#c9c9c6';
  var sub = [sl.kind !== '正课' ? sl.kind : '', sl.room, c ? '' : '', sl.note && c ? sl.note : '']
    .filter(Boolean)
    .join(' · ');
  var now = ds === todayStr() && lessonState(e) === 'now';
  return (
    '<div class="slot' +
    (c ? '' : ' muted-slot') +
    (now ? ' now' : '') +
    '" style="border-left-color:' +
    col +
    ';background:' +
    (c ? col + '14' : '') +
    '"><b>' +
    esc(slotTitle(sl)) +
    '</b>' +
    (sub ? '<span>' + esc(sub) + '</span>' : '') +
    (e.changed ? '<i class="flag">' + (e.base ? '调' : '加') + '</i>' : '') +
    '</div>'
  );
}
UI.register('timetable', {
  render: function (main) {
    if (TT.week === null) TT.week = isWeekend() ? 1 : 0;
    if (TT.view === 'class' && hrCls()) {
      cttRender(main);
      return;
    }
    var st = S.settings,
      dates = weekDates(TT.week),
      t = todayStr();
    var showDays = st.days;
    for (var k = st.days; k < 7; k++) if (activeOn(dates[k]).length) showDays = k + 1;
    var h =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">课表</h1><div class="page-desc">' +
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
      '<div class="grow"></div><button class="btn btn-light" data-act="go" data-page="settings" data-sec="periods">' +
      ICON.timer +
      '作息时间</button>' +
      '<button class="btn btn-light" data-act="tt-print">' +
      ICON.print +
      '打印课表</button><button class="btn btn-primary" data-act="tt-ics" title="导出 .ics 文件，导入手机或电脑日历，每节课前提醒">' +
      ICON.cal +
      '导出到日历</button></div>';
    if (!S.classes.length)
      h +=
        '<div class="paste-hint d-flex align-items-center">' +
        ICON.room +
        '<span>还没有添加任教班级。先到 <a href="#" data-act="go" data-page="settings" data-sec="classes">设置 → 我教的班级</a> 添加，再回来排课。</span></div>';
    else if (!Object.keys(S.tt).length)
      h +=
        '<div class="paste-hint d-flex align-items-center">' +
        ICON.cal +
        '<span>点任意格子排课：选班级、选「每周都这样」就是固定课表；以后临时调课，选「只改这一次」。</span></div>';
    h += '<div class="tt-layout"><div class="tt-wrap"><table class="tt"><thead><tr><th class="p-col"></th>';
    for (var i = 0; i < showDays; i++) {
      var ds = dates[i],
        off = S.changes.filter(function (c) {
          return c.date === ds && c.pid === '*';
        })[0];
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
      for (var j = 0; j < showDays; j++) {
        var dd = dates[j],
          es = lessonsOn(dd),
          e = null;
        es.forEach(function (x) {
          if (x.pid === p.id) e = x;
        });
        var off2 = es.length && es[0].off;
        h +=
          '<td class="' +
          (dd === t ? 'today ' : '') +
          (off2 ||
          S.changes.some(function (c) {
            return c.date === dd && c.pid === '*';
          })
            ? 'off'
            : '') +
          '" data-act="tt-cell" data-date="' +
          dd +
          '" data-pid="' +
          p.id +
          '">' +
          slotHTML(e, dd) +
          '</td>';
      }
      h += '</tr>';
    });
    h += '</tbody></table></div>';
    // 右侧：课时统计 + 调课记录
    h +=
      '<div><div class="card mb-3"><div class="card-title">课时统计</div><div class="panel-sub">每周固定 / 这一周实际</div>';
    if (S.classes.length) {
      var wkAct = {};
      dates.forEach(function (ds) {
        activeOn(ds).forEach(function (e) {
          if (e.slot.cid && e.slot.kind === '正课') wkAct[e.slot.cid] = (wkAct[e.slot.cid] || 0) + 1;
        });
      });
      var tot1 = 0,
        tot2 = 0;
      h +=
        '<table class="table table-hover"><tbody>' +
        S.classes
          .map(function (c) {
            var a = weeklyCount(c.id, '正课'),
              b = wkAct[c.id] || 0,
              other = weeklyCount(c.id) - a;
            tot1 += a;
            tot2 += b;
            return (
              '<tr><td><span class="d-inline-flex align-items-center" style="gap:7px"><i class="cdot" style="background:' +
              clsColor(c) +
              '"></i>' +
              esc(c.name) +
              '</span></td><td class="r num">' +
              a +
              ' 节' +
              (other ? '<span class="muted wb-fine"> +' + other + '</span>' : '') +
              '</td><td class="r num ' +
              (b < a ? 'dn' : b > a ? 'up' : '') +
              '">' +
              b +
              '</td></tr>'
            );
          })
          .join('') +
        '<tr><td class="muted">合计正课</td><td class="r num"><b>' +
        tot1 +
        '</b></td><td class="r num"><b>' +
        tot2 +
        '</b></td></tr></tbody></table>';
      var other2 = 0;
      Object.keys(S.tt).forEach(function (k) {
        var sl = S.tt[k];
        if (sl && !sl.cid && +k.split('|')[0] <= st.days) other2++;
      });
      if (other2)
        h +=
          '<div class="muted mt-2" style="font-size:12px">另有教研、值班等事务 ' +
          other2 +
          ' 项 / 周</div>';
    } else h += '<div class="muted wb-caption">还没有班级</div>';
    h += '</div>';
    var chg = S.changes.slice().sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
    h +=
      '<div class="card"><div class="card-title">调课与停课记录</div><div class="panel-sub">只影响当天，每周固定课表不变</div>';
    if (!chg.length)
      h += '<div class="muted wb-caption">还没有。点课表格子，选「只改这一次」即可调课、代课或停课。</div>';
    else
      h +=
        '<div class="chg-list d-flex flex-column">' +
        chg
          .slice(0, TT.allChg ? 200 : 10)
          .map(function (c) {
            var p = c.pid === '*' ? null : periodById(c.pid),
              cl = c.cid ? clsById(c.cid) : null;
            var what =
              c.pid === '*' ? '全天停课' : c.act === 'cancel' ? '停课' : cl ? cl.name : c.kind || '事务';
            var past = c.date < todayStr();
            return (
              '<div class="chg' +
              (past ? ' past' : '') +
              '"><div class="d"><b>' +
              fmtMD(c.date) +
              '</b><span>周' +
              WEEK[parseDate(c.date).getDay()] +
              (p ? ' · ' + esc(p.name) : '') +
              '</span></div><div class="grow"><span class="badge ' +
              (c.act === 'cancel' ? 'gray' : 'amber') +
              '">' +
              esc(what) +
              '</span>' +
              (c.note ? ' <span class="muted wb-text-xs">' + esc(c.note) + '</span>' : '') +
              '</div><button class="x" data-act="chg-del" data-id="' +
              c.id +
              '" title="撤销这条调整" aria-label="撤销">×</button></div>'
            );
          })
          .join('') +
        '</div>' +
        (chg.length > 10 && !TT.allChg
          ? '<button class="btn btn-xs btn-ghost" data-act="chg-all" style="margin-top:6px">显示全部 ' +
            chg.length +
            ' 条</button>'
          : '');
    h += '</div></div></div></div>';
    main.innerHTML = h;
  },
});
UI.act['tt-week'] = function (el) {
  var d = +el.getAttribute('data-d');
  TT.week = d === 0 ? (isWeekend() ? 1 : 0) : TT.week + d;
  UI.rerender();
};
UI.act['chg-all'] = function () {
  TT.allChg = true;
  UI.rerender();
};
UI.act['chg-del'] = function (el) {
  collections.changes.removeWhere((c) => c.id === el.getAttribute('data-id'));
  save();
  UI.rerender();
  UI.toast('已撤销');
};

/* ---------- 某一天停课 / 放假 ---------- */
UI.act['tt-day'] = function (el) {
  var ds = el.getAttribute('data-date'),
    off = S.changes.filter(function (c) {
      return c.date === ds && c.pid === '*';
    })[0];
  var d = parseDate(ds),
    lbl = fmtMD(ds) + ' 周' + WEEK[d.getDay()];
  if (off) {
    UI.confirm(
      '恢复上课',
      lbl + ' 目前标记为「' + esc(off.note || '停课') + '」。恢复后这天按课表正常上课。',
      '恢复上课',
      function () {
        collections.changes.removeWhere((c) => c === off);
        save();
        UI.rerender();
      },
    );
    return;
  }
  UI.modal({
    title: lbl + ' 全天停课',
    body:
      '<p style="margin:0 0 12px;color:var(--ink2);font-size:13px;line-height:1.7">比如放假、运动会、考试。这天的课会显示为停课，不计入已上课时。</p>' +
      '<div class="field"><label>原因</label><input class="form-control" id="dayNote" placeholder="如：秋季运动会" autofocus></div><div class="chips">' +
      ['放假', '运动会', '考试', '研学', '其他活动']
        .map(function (x) {
          return '<button type="button" data-act="day-note" data-t="' + x + '">' + x + '</button>';
        })
        .join('') +
      '</div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="day-off-ok" data-date="' +
      ds +
      '">设为停课</button>',
  });
};
UI.act['day-note'] = function (el) {
  $('#dayNote').value = el.getAttribute('data-t');
};
UI.act['day-off-ok'] = function (el) {
  collections.changes.add({
    id: uid('chg'),
    date: el.getAttribute('data-date'),
    pid: '*',
    act: 'cancel',
    note: $('#dayNote').value.trim() || '停课',
  });
  save();
  UI.closeModal();
  UI.rerender();
};

/* ---------- 编辑一个格子 ---------- */
UI.act['tt-cell'] = function (el) {
  var ds = el.getAttribute('data-date'),
    pid = el.getAttribute('data-pid'),
    p = periodById(pid);
  var d = parseDate(ds),
    w = dow7(d),
    key = w + '|' + pid;
  var e = null;
  lessonsOn(ds).forEach(function (x) {
    if (x.pid === pid) e = x;
  });
  var base = w <= S.settings.days ? S.tt[key] || null : null,
    once =
      S.changes.filter(function (c) {
        return c.date === ds && c.pid === pid;
      })[0] || null;
  var shown = e ? e.slot || null : base;
  var who = shown ? shown.cid || '_' : '';
  TT.cell = {
    ds: ds,
    pid: pid,
    key: key,
    base: base,
    once: once,
    who: who,
    kind: shown ? shown.kind : '正课',
    scope: once || w > S.settings.days ? 'once' : 'week',
    move: false,
  };
  var body =
    '<div class="field"><label>安排</label><div class="chips" id="ttWho"><button type="button" data-act="tt-who" data-v="" class="' +
    (who === '' ? 'on' : '') +
    '">空</button>' +
    S.classes
      .map(function (c) {
        return (
          '<button type="button" data-act="tt-who" data-v="' +
          c.id +
          '" class="' +
          (who === c.id ? 'on' : '') +
          '"><i class="cdot" style="background:' +
          clsColor(c) +
          ';margin-right:5px;vertical-align:0"></i>' +
          esc(c.name) +
          '</button>'
        );
      })
      .join('') +
    '<button type="button" data-act="tt-who" data-v="_" class="' +
    (who === '_' ? 'on' : '') +
    '">教研 / 值班等事务</button></div></div>' +
    '<div id="ttDetail" class="' +
    (who === '' ? 'hide' : '') +
    '"><div class="field"><label>类型</label><div class="chips" id="ttKind">' +
    SLOT_KINDS.map(function (k) {
      return (
        '<button type="button" data-act="tt-kind" data-v="' +
        k +
        '" class="' +
        (TT.cell.kind === k ? 'on' : '') +
        '">' +
        k +
        '</button>'
      );
    }).join('') +
    '</div></div>' +
    '<div class="row2"><div class="field"><label>教室 / 地点</label><input class="form-control" id="ttRoom" value="' +
    esc(shown ? shown.room || '' : '') +
    '" placeholder="选填，如：博学楼 203"></div><div class="field"><label>备注</label><input class="form-control" id="ttNote" value="' +
    esc(shown ? shown.note || '' : '') +
    '" placeholder="选填，如：代王老师上课"></div></div></div>' +
    '<div class="field"><label>适用范围</label><div class="seg light" id="ttScope"><button type="button" data-act="tt-scope" data-v="week" class="' +
    (TT.cell.scope === 'week' ? 'on' : '') +
    '"' +
    (w > S.settings.days ? ' disabled' : '') +
    '>每周都这样（固定课表）</button><button type="button" data-act="tt-scope" data-v="once" class="' +
    (TT.cell.scope === 'once' ? 'on' : '') +
    '">只改 ' +
    fmtMD(ds) +
    ' 这一次</button></div>' +
    (once
      ? '<div class="hint">这一格在 ' +
        fmtMD(ds) +
        ' 有临时调整' +
        (once.note ? '（' + esc(once.note) + '）' : '') +
        '，每周固定是：' +
        (base ? esc(slotTitle(base)) : '空') +
        '</div>'
      : '') +
    '</div>' +
    (e && e.slot
      ? '<div class="hr"></div><button type="button" class="btn btn-sm btn-light" data-act="tt-move-open">' +
        ICON.shuffle +
        '把这节课调到别的时间…</button><div id="ttMove" class="hide" style="margin-top:12px"><div class="row2"><div class="field"><label>调到哪天</label><input class="form-control" type="date" id="mvDate" value="' +
        ds +
        '" data-chg="mv-check"></div><div class="field"><label>第几节</label><select class="form-select" id="mvPid" data-chg="mv-check">' +
        S.settings.periods
          .map(function (q) {
            return (
              '<option value="' +
              q.id +
              '"' +
              (q.id === pid ? ' selected' : '') +
              '>' +
              esc(q.name) +
              ' ' +
              q.start +
              '</option>'
            );
          })
          .join('') +
        '</select></div></div><div id="mvInfo" class="muted" style="font-size:12.5px"></div></div>'
      : '');
  UI.modal({
    title:
      '周' +
      WEEK[d.getDay()] +
      ' ' +
      esc(p.name) +
      ' <span class="muted fw-normal" style="font-size:13px;margin-left:6px">' +
      fmtMD(ds) +
      ' · ' +
      p.start +
      '–' +
      p.end +
      '</span>',
    body: body,
    wide: true,
    noFocus: true,
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="tt-save">保存</button>',
  });
};
UI.act['tt-who'] = function (el) {
  TT.cell.who = el.getAttribute('data-v');
  $$('#ttWho button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
  $('#ttDetail').classList.toggle('hide', TT.cell.who === '');
  if (TT.cell.who === '_' && CLASS_KINDS.indexOf(TT.cell.kind) >= 0)
    UI.act['tt-kind']($('#ttKind [data-v="教研"]'));
  if (TT.cell.who && TT.cell.who !== '_' && CLASS_KINDS.indexOf(TT.cell.kind) < 0)
    UI.act['tt-kind']($('#ttKind [data-v="正课"]'));
  var c = clsById(TT.cell.who),
    r = $('#ttRoom');
  if (c && c.room && r && !r.value) r.value = c.room;
};
UI.act['tt-kind'] = function (el) {
  if (!el) return;
  TT.cell.kind = el.getAttribute('data-v');
  $$('#ttKind button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['tt-scope'] = function (el) {
  TT.cell.scope = el.getAttribute('data-v');
  $$('#ttScope button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['tt-move-open'] = function () {
  TT.cell.move = !TT.cell.move;
  $('#ttMove').classList.toggle('hide', !TT.cell.move);
  UI.chg['mv-check']();
};
UI.chg['mv-check'] = function () {
  var ds = $('#mvDate').value,
    pid = $('#mvPid').value,
    info = $('#mvInfo');
  if (!info) return;
  if (!ds) {
    info.textContent = '请选择日期';
    return;
  }
  if (ds === TT.cell.ds && pid === TT.cell.pid) {
    info.textContent = '选一个不同的时间';
    return;
  }
  var t = null;
  lessonsOn(ds).forEach(function (x) {
    if (x.pid === pid && x.slot) t = x;
  });
  info.innerHTML = t
    ? '那个时间原本是「' +
      esc(slotTitle(t.slot)) +
      '」。<label class="chk mt-2"><input type="checkbox" id="mvSwap" checked> 两节课对调（把「' +
      esc(slotTitle(t.slot)) +
      '」换到这里）</label>'
    : '那个时间是空的，会把这节课挪过去。';
};
function slotFromForm() {
  var w = TT.cell.who;
  if (!w) return null;
  return {
    cid: w === '_' ? '' : w,
    kind: TT.cell.kind || '正课',
    room: ($('#ttRoom').value || '').trim(),
    note: ($('#ttNote').value || '').trim(),
  };
}
function sameSlot(a, b) {
  if (!a || !b) return !a && !b;
  return (
    a.cid === b.cid &&
    a.kind === b.kind &&
    (a.room || '') === (b.room || '') &&
    (a.note || '') === (b.note || '')
  );
}
function setOnce(ds, pid, slot, note) {
  collections.changes.removeWhere((c) => c.date === ds && c.pid === pid);
  var d = parseDate(ds),
    w = dow7(d),
    base = w <= S.settings.days ? S.tt[w + '|' + pid] || null : null;
  if (sameSlot(slot, base)) return;
  if (!slot) {
    if (base)
      collections.changes.add({ id: uid('chg'), date: ds, pid: pid, act: 'cancel', note: note || '' });
    return;
  }
  collections.changes.add({
    id: uid('chg'),
    date: ds,
    pid: pid,
    act: 'set',
    cid: slot.cid,
    kind: slot.kind,
    room: slot.room,
    note: slot.note || note || '',
  });
}
UI.act['tt-save'] = function () {
  var cl = TT.cell,
    slot = slotFromForm();
  if (cl.move && $('#mvDate')) {
    var ds2 = $('#mvDate').value,
      pid2 = $('#mvPid').value;
    if (!ds2 || (ds2 === cl.ds && pid2 === cl.pid)) {
      UI.toast('请选择一个不同的时间');
      return;
    }
    var src = null;
    lessonsOn(cl.ds).forEach(function (x) {
      if (x.pid === cl.pid) src = x;
    });
    var tgt = null;
    lessonsOn(ds2).forEach(function (x) {
      if (x.pid === pid2 && x.slot) tgt = x;
    });
    var swap = $('#mvSwap') && $('#mvSwap').checked && tgt;
    var mv = deepClone(slot || src.slot),
      p1 = periodById(cl.pid),
      p2 = periodById(pid2);
    mv.note = '由 ' + fmtMD(cl.ds) + ' ' + p1.name + ' 调来';
    setOnce(ds2, pid2, mv);
    if (swap) {
      var back = deepClone(tgt.slot);
      back.note = '由 ' + fmtMD(ds2) + ' ' + p2.name + ' 调来';
      setOnce(cl.ds, cl.pid, back);
    } else setOnce(cl.ds, cl.pid, null, '调到 ' + fmtMD(ds2) + ' ' + p2.name);
    save();
    UI.closeModal();
    UI.rerender();
    UI.toast(swap ? '已对调两节课' : '已调到 ' + fmtMD(ds2) + ' ' + p2.name);
    return;
  }
  if (cl.scope === 'week') {
    if (slot) S.tt[cl.key] = slot;
    else delete S.tt[cl.key];
    collections.changes.removeWhere((c) => c.date === cl.ds && c.pid === cl.pid);
    UI.toast(slot ? '已写入每周固定课表' : '已从固定课表移除');
  } else {
    setOnce(cl.ds, cl.pid, slot);
    UI.toast('已调整 ' + fmtMD(cl.ds) + ' 这一次');
  }
  save();
  UI.closeModal();
  UI.rerender();
};

/* ---------- 打印 ---------- */
UI.act['tt-print'] = function () {
  var st = S.settings,
    t = st.teacher,
    h = '';
  h +=
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
    esc(t.name) +
    ' 课表</title><style>body{font-family:"PingFang SC","Microsoft YaHei",sans-serif;padding:24px;color:#171717}h1{font-size:20px;text-align:center;margin:0 0 4px}p{text-align:center;color:#777;margin:0 0 16px;font-size:12px}table{border-collapse:collapse;width:100%}th,td{border:1px solid #cfcfcc;padding:8px 6px;text-align:center;font-size:13px;height:42px}th{background:#f5f5f4}td small,th small{display:block;color:#888;font-size:11px;font-weight:400}@media print{body{padding:0}}</style></head><body>';
  h +=
    '<h1>' +
    esc(t.name) +
    ' · ' +
    esc(t.subject || '') +
    ' 课表</h1><p>' +
    esc(st.school || '') +
    ' ' +
    esc(st.term || '') +
    ' · 打印于 ' +
    todayStr() +
    '</p><table><tr><th>节次</th>';
  for (var i = 1; i <= st.days; i++) h += '<th>周' + WEEK[i % 7] + '</th>';
  h += '</tr>';
  st.periods.forEach(function (p) {
    h += '<tr><th>' + esc(p.name) + '<small>' + p.start + '–' + p.end + '</small></th>';
    for (var d = 1; d <= st.days; d++) {
      var sl = S.tt[d + '|' + p.id];
      h +=
        '<td>' +
        (sl
          ? esc(slotTitle(sl)) +
            '<small>' +
            esc([sl.kind !== '正课' ? sl.kind : '', sl.room].filter(Boolean).join(' · ')) +
            '</small>'
          : '') +
        '</td>';
    }
    h += '</tr>';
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

/* ---------- 导出 .ics（导入手机或电脑日历，每节课前 10 分钟提醒） ---------- */
function icsEsc(s) {
  return String(s || '')
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\n/g, '\\n');
}
function icsDT(ds, hm) {
  return ds.replace(/-/g, '') + 'T' + hm.replace(':', '') + '00';
}
UI.act['tt-ics'] = function () {
  var st = S.settings,
    end = st.termEnd || st.countdown.date,
    from = todayStr() > st.termStart ? todayStr() : st.termStart;
  if (!parseDate(end) || end < from) {
    UI.toast('请先到 设置 → 个人信息 填写学期结束日期');
    return;
  }
  var L = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//cyberdad//rk-workbench//CN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:' + icsEsc((st.teacher.subject || '') + '课表'),
    'X-WR-TIMEZONE:Asia/Shanghai',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Shanghai',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0800',
    'TZOFFSETTO:+0800',
    'TZNAME:CST',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];
  var stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, ''),
    n = 0;
  function ev(ds, p, sl, rrule, ex, uidk) {
    L.push(
      'BEGIN:VEVENT',
      'UID:' + uidk + '-' + Date.now().toString(36) + '@rk-workbench',
      'DTSTAMP:' + stamp,
      'DTSTART;TZID=Asia/Shanghai:' + icsDT(ds, p.start),
      'DTEND;TZID=Asia/Shanghai:' + icsDT(ds, p.end),
      'SUMMARY:' +
        icsEsc(
          slotTitle(sl) +
            (sl.cid ? ' ' + (st.teacher.subject || '') : '') +
            (sl.kind !== '正课' && sl.cid ? '（' + sl.kind + '）' : ''),
        ),
    );
    if (sl.room) L.push('LOCATION:' + icsEsc(sl.room));
    if (sl.note) L.push('DESCRIPTION:' + icsEsc(sl.note));
    if (rrule) L.push(rrule);
    if (ex && ex.length) L.push('EXDATE;TZID=Asia/Shanghai:' + ex.join(','));
    L.push(
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      'DESCRIPTION:' + icsEsc(slotTitle(sl)),
      'TRIGGER:-PT10M',
      'END:VALARM',
      'END:VEVENT',
    );
    n++;
  }
  Object.keys(S.tt).forEach(function (k) {
    var w = +k.split('|')[0],
      p = periodById(k.split('|')[1]),
      sl = S.tt[k];
    if (!p || !sl || w > st.days) return;
    var ds = from;
    while (dow7(parseDate(ds)) !== w) ds = addDays(ds, 1);
    if (ds > end) return;
    var ex = [];
    S.changes.forEach(function (c) {
      if (c.date >= ds && c.date <= end && dow7(parseDate(c.date)) === w && (c.pid === '*' || c.pid === p.id))
        ex.push(icsDT(c.date, p.start));
    });
    ev(
      ds,
      p,
      sl,
      'RRULE:FREQ=WEEKLY;UNTIL=' + end.replace(/-/g, '') + 'T155959Z',
      ex,
      'w' + k.replace('|', '-'),
    );
  });
  S.changes.forEach(function (c) {
    if (c.act !== 'set' || c.date < from) return;
    var p = periodById(c.pid);
    if (!p) return;
    if (
      S.changes.some(function (x) {
        return x.date === c.date && x.pid === '*';
      })
    )
      return;
    ev(c.date, p, { cid: c.cid, kind: c.kind || '正课', room: c.room, note: c.note }, null, null, 'c' + c.id);
  });
  L.push('END:VCALENDAR');
  if (!n) {
    UI.toast('课表还是空的，先排好课再导出');
    return;
  }
  downloadFile((st.teacher.name || '我') + '的课表.ics', L.join('\r\n'), 'text/calendar;charset=utf-8');
  UI.modal({
    title: '课表已导出',
    body:
      '<p style="margin:0;color:var(--ink2);line-height:1.8;font-size:13.5px">已生成 ' +
      n +
      ' 组日程（每周重复，直到 ' +
      fmtMD(end) +
      '），每节课前 10 分钟提醒，调课和停课也已经算进去。<br><b class="text-body">苹果手机</b>：把文件发到微信「文件传输助手」或邮箱，在手机上打开，选「添加全部」。<br><b class="text-body">安卓手机 / 电脑</b>：用系统日历、Outlook 或 Google 日历「导入」这个文件。<br>以后课表改了，删掉旧日历再导入一次即可。</p>',
    foot: '<button class="btn btn-primary" data-act="modal-close">知道了</button>',
  });
};

export { TT, weekDates, weekTitle, isWeekend };
