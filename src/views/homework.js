import { records as collections } from '../stores/collections.js';
import { UI, ICON, stuAva, downloadFile, toCSV } from '../components/shell.js';
import { clsById, studentsOf, stuNmH, stuById, curCls, addDays } from '../stores/classes.js';
import { S, save } from '../stores/session.js';
import { hwById, hwCount, hwOf, nextLesson, progOf } from '../stores/teaching.js';
import { esc, fmtShort, $, fmtMD, pct, $$, todayStr, uid } from '../utils/common.js';
import { ART } from '../components/art.js';
import { clsColor, HW_ST, HW_ORDER, HW_KINDS } from '../stores/schema.js';
import { paperById } from '../stores/questions.js';
import { CH } from '../components/charts.js';
import { QM } from './grading.js';
import { Cls, drawScene, renderDock } from './classroom.js';
/* =========================================================
   作业 · 布置、逐个登记（已交 / 优秀 / 需订正 / 未交）、未交名单、完成率统计
   ========================================================= */
var Hw = { cid: '', sel: null };

UI.register('homework', {
  render: function (main, opts) {
    const requested = opts?.assignment && hwById(opts.assignment);
    if (opts?.all) {
      Hw.cid = "";
      Hw.sel = null;
    } else if (requested && clsById(requested.cid)) {
      Hw.cid = requested.cid;
      Hw.sel = requested.id;
    } else if (opts && opts.sec && clsById(opts.sec)) {
      Hw.cid = opts.sec;
      Hw.sel = null;
    }
    if (Hw.cid && !clsById(Hw.cid)) Hw.cid = '';
    var list = S.hw
      .filter(function (h) {
        return !Hw.cid || h.cid === Hw.cid;
      })
      .sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : (b.ct || 0) - (a.ct || 0);
      });
    if (!hwById(Hw.sel) || (Hw.cid && hwById(Hw.sel).cid !== Hw.cid))
      Hw.sel = list.length ? list[0].id : null;
    var unchecked = S.hw.filter(function (h) {
      return hwCount(h).checked === 0;
    }).length;
    var h =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">作业</h1><div class="page-desc">共布置 ' +
      S.hw.length +
      ' 次' +
      (unchecked ? ' · <span style="color:#a86c00">' + unchecked + ' 次还没检查</span>' : '') +
      '</div></div><div class="grow"></div>' +
      '<button class="btn btn-light" data-act="hw-export">' +
      ICON.down +
      '导出记录</button><button class="btn btn-primary" data-act="hw-new" data-cid="' +
      (Hw.cid || '') +
      '">' +
      ICON.plus +
      '布置作业</button></div>';
    h +=
      '<div class="filterbar"><div class="chips"><button class="' +
      (!Hw.cid ? 'on' : '') +
      '" data-act="hw-filter" data-c="">全部班级</button>' +
      S.classes
        .map(function (c) {
          return (
            '<button class="' +
            (Hw.cid === c.id ? 'on' : '') +
            '" data-act="hw-filter" data-c="' +
            c.id +
            '">' +
            esc(c.name) +
            '</button>'
          );
        })
        .join('') +
      '</div></div>';
    if (!list.length) {
      main.innerHTML =
        h +
        '<div class="card"><div class="empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '还没有布置作业。布置后可以在这里或课堂页的「作业检查」里逐个登记，随时复制未交名单发给课代表。<div class="mt-3"><button class="btn btn-primary" data-act="hw-new" data-cid="' +
        (Hw.cid || '') +
        '">' +
        ICON.plus +
        '布置作业</button></div></div></div></div>';
      return;
    }
    h +=
      '<div class="hw-layout"><div class="exam-list d-flex flex-column gap-2 overflow-auto" style="max-height:calc(100vh - 210px);padding:2px">' +
      list
        .slice(0, 120)
        .map(function (x) {
          var k = hwCount(x),
            c = clsById(x.cid);
          return (
            '<button class="exam-item text-start w-100' +
            (x.id === Hw.sel ? ' on' : '') +
            '" data-act="hw-pick" data-id="' +
            x.id +
            '"><div class="t" style="font-size:13.5px">' +
            esc(x.title) +
            '</div>' +
            '<div class="m d-flex align-items-center" style="gap:6px"><i class="cdot" style="background:' +
            clsColor(c) +
            '"></i>' +
            esc(c ? c.name : '') +
            ' · ' +
            fmtShort(x.date) +
            (x.due ? ' → ' + fmtShort(x.due) : '') +
            '<span class="ms-auto">' +
            (!k.checked
              ? '<span class="badge amber" style="height:18px;font-size:11px">未检查</span>'
              : k.none
                ? '<span class="muted">已登记 ' + k.checked + '/' + k.total + '</span>'
                : k.miss
                  ? '<span class="dn">未交 ' + k.miss + '</span>'
                  : '<span class="up">全交</span>') +
            '</span></div>' +
            '<div class="prog"><i style="width:' +
            Math.round((k.total ? k.checked / k.total : 0) * 100) +
            '%;background:' +
            (k.checked === k.total ? 'var(--ink)' : '#9a9a97') +
            '"></i></div></button>'
          );
        })
        .join('') +
      '</div><div id="hwDetail"></div></div>';
    h += '</div>';
    main.innerHTML = h;
    renderHwDetail();
  },
});
function renderHwDetail() {
  var el = $('#hwDetail'),
    x = hwById(Hw.sel);
  if (!el || !x) return;
  var c = clsById(x.cid),
    k = hwCount(x);
  var hh =
    '<div class="card"><div class="d-flex align-items-start flex-wrap" style="gap:12px"><div class="wb-min-w-0"><div class="fw-bold" style="font-size:17px">' +
    esc(x.title) +
    '</div>' +
    '<div class="page-desc d-flex gap-2 align-items-center flex-wrap" style="margin-top:3px"><span class="ctag"><i class="cdot" style="background:' +
    clsColor(c) +
    '"></i>' +
    esc(c.name) +
    '</span><span class="badge gray">' +
    esc(x.kind || '作业') +
    '</span>' +
    fmtMD(x.date) +
    ' 布置' +
    (x.due ? ' · ' + fmtMD(x.due) + ' 交' : '') +
    '</div>' +
    (x.note ? '<div class="sub" style="font-size:13px;margin-top:6px">' + esc(x.note) + '</div>' : '') +
    '</div><div class="grow"></div>' +
    (x.paper && paperById(x.paper)
      ? '<button class="btn btn-sm btn-light" data-act="hw-mark" data-id="' +
        x.id +
        '">' +
        ICON.camera +
        '批改这份作业</button>'
      : '') +
    '<button class="btn btn-sm btn-ghost" data-act="hw-edit" data-id="' +
    x.id +
    '">' +
    ICON.edit +
    '编辑</button><button class="btn btn-sm btn-light" data-act="hw-copy-miss" data-id="' +
    x.id +
    '">' +
    ICON.copy +
    '复制未交名单</button>' +
    (k.none
      ? '<button class="btn btn-sm btn-primary" data-act="hw-rest-ok" data-id="' + x.id + '">其余都已交</button>'
      : '') +
    '</div>';
  hh +=
    '<div class="hw-sum d-flex gap-2 flex-wrap"><span class="badge gray">共 ' +
    k.total +
    ' 人</span><span class="badge green">已交 ' +
    k.ok +
    '</span><span class="badge blue">优秀 ' +
    k.good +
    '</span><span class="badge amber">需订正 ' +
    k.redo +
    '</span><span class="badge red">未交 ' +
    k.miss +
    '</span>' +
    (k.none
      ? '<span class="badge" style="background:#fff;box-shadow:0 0 0 1px var(--line2) inset;color:var(--ink2)">未登记 ' +
        k.none +
        '</span>'
      : '') +
    '<span class="muted ms-auto" style="font-size:12px;align-self:center">点学生切换：未登记 → 已交 → 优秀 → 需订正 → 未交</span></div>';
  hh +=
    '<div class="hw-grid d-grid gap-2">' +
    studentsOf(c.id)
      .map(function (s) {
        var v = x.st[s.id];
        return (
          '<button class="hw-stu' +
          (v ? ' st-' + v : '') +
          '" data-act="hw-cycle" data-id="' +
          x.id +
          '" data-sid="' +
          s.id +
          '" title="' +
          esc(s.no + ' ' + s.name) +
          '">' +
          stuAva(s, 26) +
          '<span class="n">' +
          stuNmH(s) +
          '</span>' +
          (v ? '<span class="s badge ' + HW_ST[v].tone + '">' + HW_ST[v].s + '</span>' : '') +
          '</button>'
        );
      })
      .join('') +
    '</div>';
  hh +=
    '<div class="d-flex gap-2 flex-wrap" style="margin-top:14px"><span class="muted" style="font-size:12px;align-self:center">批量：</span>' +
    ['ok', 'good', 'miss']
      .map(function (v) {
        return (
          '<button class="btn btn-xs btn-light" data-act="hw-all" data-id="' +
          x.id +
          '" data-v="' +
          v +
          '">全部' +
          HW_ST[v].t +
          '</button>'
        );
      })
      .join('') +
    '<button class="btn btn-xs btn-light" data-act="hw-all" data-id="' +
    x.id +
    '" data-v="">全部清空</button>' +
    '<button class="btn btn-xs btn-ghost" data-act="hw-del" data-id="' +
    x.id +
    '" style="margin-left:auto;color:var(--red)">' +
    ICON.trash +
    '删除这次作业</button></div></div>';
  // 本班统计
  var all = hwOf(c.id)
    .filter(function (q) {
      return hwCount(q).checked;
    })
    .slice(0, 12)
    .reverse();
  if (all.length >= 2) {
    var miss = {};
    hwOf(c.id).forEach(function (q) {
      Object.keys(q.st).forEach(function (sid) {
        if (q.st[sid] === 'miss') miss[sid] = (miss[sid] || 0) + 1;
      });
    });
    var often = Object.keys(miss)
      .filter(function (k2) {
        return miss[k2] >= 2 && stuById(k2);
      })
      .sort(function (a, b) {
        return miss[b] - miss[a];
      });
    hh +=
      '<div class="grid2 mt-3"><div class="card"><div class="card-title">' +
      esc(c.name) +
      ' · 最近作业上交率</div><div class="panel-sub">已交（含优秀、需订正）÷ 已登记人数</div>' +
      UI.chart(function (w) {
        return CH.bars(
          all.map(function (q) {
            var kk = hwCount(q);
            return {
              label: fmtShort(q.date),
              value: Math.round(kk.rate * 1000) / 10,
              tip:
                '<b>' +
                esc(q.title) +
                '</b><br>' +
                fmtMD(q.date) +
                '<br><span class="tk">上交率</span> ' +
                pct(kk.rate) +
                '<br><span class="tk">未交</span> ' +
                kk.miss +
                ' 人',
              color: q.id === x.id ? CH.C.ink : clsColor(c),
            };
          }),
          w,
          {
            h: 210,
            max: 100,
            fmt: function (v) {
              return Math.round(v) + '%';
            },
            valueLabels: all.length <= 8,
          },
        );
      }) +
      '</div><div class="card"><div class="card-title">经常不交的同学</div><div class="panel-sub">本学期累计未交 2 次及以上</div><div class="warn-list d-flex flex-column">' +
      (often.length
        ? often
            .slice(0, 8)
            .map(function (sid) {
              var s = stuById(sid);
              return (
                '<button class="mini-item d-flex align-items-center w-100 text-start" data-act="open-stu" data-sid="' +
                sid +
                '" style="background:var(--fill)">' +
                stuAva(s, 26) +
                '<span class="grow">' +
                stuNmH(s) +
                '</span><span class="r"><span class="dn">未交 ' +
                miss[sid] +
                ' 次</span></span></button>'
              );
            })
            .join('')
        : '<div class="muted wb-caption">没有，大家都挺自觉</div>') +
      '</div>' +
      (often.length
        ? '<div class="mt-3"><button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="parent" data-sid="' +
          often[0] +
          '">' +
          ICON.spark +
          '给家长写沟通消息</button></div>'
        : '') +
      '</div></div>';
  }
  el.innerHTML = hh;
  UI.drawCharts();
}
UI.act['hw-mark'] = function (el) {
  var x = hwById(el.getAttribute('data-id'));
  QM.pid = x.paper;
  QM.cid = x.cid;
  QM.imgs = [];
  UI.go('qmark');
};
UI.act['hw-filter'] = function (el) {
  Hw.cid = el.getAttribute('data-c');
  Hw.sel = null;
  UI.go('homework');
};
UI.act['hw-pick'] = function (el) {
  Hw.sel = el.getAttribute('data-id');
  $$('.hw-layout .exam-item').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
  UI.charts = [];
  renderHwDetail();
};
UI.act['hw-cycle'] = function (el) {
  var x = hwById(el.getAttribute('data-id')),
    sid = el.getAttribute('data-sid');
  if (!x) return;
  var cur = x.st[sid] || null,
    nx = HW_ORDER[(HW_ORDER.indexOf(cur) + 1) % HW_ORDER.length];
  if (nx) x.st[sid] = nx;
  else delete x.st[sid];
  save();
  el.className = 'hw-stu' + (nx ? ' st-' + nx : '');
  var sp = el.querySelector('.s');
  if (sp) sp.remove();
  if (nx) {
    var t = document.createElement('span');
    t.className = 's tag ' + HW_ST[nx].tone;
    t.textContent = HW_ST[nx].s;
    el.appendChild(t);
  }
  clearTimeout(Hw.t);
  Hw.t = setTimeout(function () {
    if (UI.page === 'homework') {
      var sc = $('.page').scrollTop;
      UI.go('homework');
      var p = $('.page');
      if (p) p.scrollTop = sc;
    }
  }, 900);
};
UI.act['hw-all'] = function (el) {
  var x = hwById(el.getAttribute('data-id')),
    v = el.getAttribute('data-v');
  if (!x) return;
  clsById(x.cid).students.forEach(function (s) {
    if (v) x.st[s.id] = v;
    else delete x.st[s.id];
  });
  save();
  UI.go('homework');
};
UI.act['hw-del'] = function (el) {
  var x = hwById(el.getAttribute('data-id'));
  UI.confirm(
    '删除作业',
    '确定删除「' + esc(x.title) + '」和它的登记记录吗？',
    '删除',
    function () {
      collections.hw.removeWhere((q) => q === x);
      Hw.sel = null;
      save();
      UI.go('homework');
    },
    true,
  );
};
UI.act['hw-export'] = function () {
  var rows = [['班级', '布置日期', '截止', '作业', '类型', '学号', '姓名', '情况']];
  S.hw
    .slice()
    .sort(function (a, b) {
      return a.date < b.date ? -1 : 1;
    })
    .forEach(function (x) {
      var c = clsById(x.cid);
      if (!c) return;
      studentsOf(c.id).forEach(function (s) {
        var v = x.st[s.id];
        rows.push([
          c.name,
          x.date,
          x.due || '',
          x.title,
          x.kind || '',
          s.no,
          s.name,
          v ? HW_ST[v].t : '未登记',
        ]);
      });
    });
  downloadFile('作业登记-' + todayStr() + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
};

/* ---------- 布置 / 编辑 ---------- */
function hwForm(x, cid) {
  var isNew = !x,
    chosen = {};
  if (x) chosen[x.cid] = 1;
  else if (cid && clsById(cid)) chosen[cid] = 1;
  else if (curCls()) chosen[curCls().id] = 1;
  Hw.form = { chosen: chosen, kind: x ? x.kind : '书面作业' };
  var next = '';
  if (!x) {
    var c0 = clsById(Object.keys(chosen)[0]);
    var nl = c0 ? nextLesson(c0.id, true) : null;
    next = nl ? nl.ds : addDays(todayStr(), 1);
  }
  var pr = !x && Object.keys(chosen)[0] ? progOf(Object.keys(chosen)[0]) : null;
  var sug = pr && pr.cur ? pr.cur.name.split(' ')[0] : '';
  var body =
    '<div class="field"><label>作业内容<span class="req">*</span></label><input class="form-control" id="hwTitle" value="' +
    esc(x ? x.title : '') +
    '" placeholder="如：练习册 P32–33 / 课时作业 ' +
    esc(sug || '14.2') +
    '" maxlength="60" autofocus>' +
    (isNew && sug
      ? '<div class="chips mt-2">' +
        [
          '课时作业 ' + sug,
          '练习册 ' + sug,
          '课本习题 ' + sug,
          '预习 ' + (pr.next ? pr.next.name.split(' ')[0] : ''),
          '错题订正',
        ]
          .filter(function (t) {
            return !/ $/.test(t);
          })
          .map(function (t) {
            return '<button type="button" data-act="hw-sug" data-t="' + esc(t) + '">' + esc(t) + '</button>';
          })
          .join('') +
        '</div>'
      : '') +
    '</div>' +
    '<div class="field"><label>班级' +
    (isNew ? '（可多选，一次布置给几个班）' : '') +
    '</label><div class="chips" id="hwCls">' +
    S.classes
      .map(function (c) {
        return (
          '<button type="button" data-act="hw-cls" data-c="' +
          c.id +
          '" class="' +
          (chosen[c.id] ? 'on' : '') +
          '"' +
          (isNew ? '' : ' disabled') +
          '><i class="cdot" style="background:' +
          clsColor(c) +
          ';margin-right:5px;vertical-align:0"></i>' +
          esc(c.name) +
          '</button>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="field"><label>类型</label><div class="chips" id="hwKind">' +
    HW_KINDS.map(function (k) {
      return (
        '<button type="button" data-act="hw-kind" data-v="' +
        k +
        '" class="' +
        (Hw.form.kind === k ? 'on' : '') +
        '">' +
        k +
        '</button>'
      );
    }).join('') +
    '</div></div>' +
    '<div class="row2"><div class="field"><label>布置日期</label><input class="form-control" type="date" id="hwDate" value="' +
    esc(x ? x.date : todayStr()) +
    '"></div><div class="field"><label>上交日期</label><input class="form-control" type="date" id="hwDue" value="' +
    esc(x ? x.due || '' : next) +
    '"><div class="hint">' +
    (isNew ? '默认是这个班下一次上课' : '') +
    '</div></div></div>' +
    '<div class="field"><label>要求 / 备注</label><input class="form-control" id="hwNote" value="' +
    esc(x ? x.note || '' : '') +
    '" placeholder="选填，会写在教室右侧黑板上"></div>';
  UI.modal({
    title: isNew ? '布置作业' : '编辑作业',
    body: body,
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="hw-save" data-id="' +
      (x ? x.id : '') +
      '">' +
      (isNew ? '布置' : '保存') +
      '</button>',
  });
}
UI.act['hw-new'] = function (el) {
  UI.hideCard();
  hwForm(null, el.getAttribute('data-cid') || (UI.page === 'homework' ? Hw.cid : ''));
};
UI.act['hw-edit'] = function (el) {
  hwForm(hwById(el.getAttribute('data-id')));
};
UI.act['hw-sug'] = function (el) {
  $('#hwTitle').value = el.getAttribute('data-t');
  var t = el.getAttribute('data-t');
  var k = /练习册/.test(t) ? '练习册' : /预习/.test(t) ? '预习' : /订正/.test(t) ? '订正' : '书面作业';
  UI.act['hw-kind']($('#hwKind [data-v="' + k + '"]'));
};
UI.act['hw-cls'] = function (el) {
  var c = el.getAttribute('data-c');
  if (Hw.form.chosen[c]) delete Hw.form.chosen[c];
  else Hw.form.chosen[c] = 1;
  el.classList.toggle('on', !!Hw.form.chosen[c]);
};
UI.act['hw-kind'] = function (el) {
  if (!el) return;
  Hw.form.kind = el.getAttribute('data-v');
  $$('#hwKind button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['hw-save'] = function (el) {
  var title = $('#hwTitle').value.trim();
  if (!title) {
    $('#hwTitle').focus();
    UI.toast('请填写作业内容');
    return;
  }
  var id = el.getAttribute('data-id'),
    date = $('#hwDate').value || todayStr(),
    due = $('#hwDue').value || '',
    note = $('#hwNote').value.trim();
  if (id) {
    var x = hwById(id);
    x.title = title;
    x.kind = Hw.form.kind;
    x.date = date;
    x.due = due;
    x.note = note;
  } else {
    var cids = S.classes
      .filter(function (c) {
        return Hw.form.chosen[c.id];
      })
      .map(function (c) {
        return c.id;
      });
    if (!cids.length) {
      UI.toast('请选择班级');
      return;
    }
    var ct = Date.now();
    cids.forEach(function (cid, i) {
      var d2 = due;
      if (i > 0 || !d2) {
        var nl = nextLesson(cid, true);
        if (nl && cids.length > 1) d2 = nl.ds;
      }
      var nx = {
        id: uid('hw'),
        cid: cid,
        title: title,
        kind: Hw.form.kind,
        date: date,
        due: d2,
        note: note,
        st: {},
        ct: ct,
      };
      collections.hw.add(nx);
      if (i === 0) {
        Hw.sel = nx.id;
        Cls.hw = nx.id;
      }
    });
    UI.toast('已布置给 ' + cids.length + ' 个班');
  }
  save();
  UI.closeModal();
  if (UI.page === 'class') {
    drawScene();
    renderDock();
    Cls.renderRail();
  } else if (UI.page === 'homework') UI.go('homework');
  else UI.rerender();
};

export { Hw };
