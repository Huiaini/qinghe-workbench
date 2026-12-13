import { updateUnits } from '../stores/progress.js';
import { UI, ICON, downloadFile, toCSV } from '../components/shell.js';
import { sum, esc, fmtShort, todayStr, $ } from '../utils/common.js';
import { S, save } from '../stores/session.js';
import { weekNo, clsById } from '../stores/classes.js';
import { ART } from '../components/art.js';
import { progOf, paceOf } from '../stores/teaching.js';
import { clsColor } from '../stores/schema.js';
/* =========================================================
   教学进度 · 课题清单、各班完成情况、按已上课时推算快慢
   ========================================================= */
UI.register('progress', {
  render: function (main) {
    var total = sum(
      S.units.map(function (u) {
        return +u.hours || 0;
      }),
    );
    var h =
      '<div class="page scroll"><div class="page-head"><div><h1 class="page-title">教学进度</h1><div class="page-desc">' +
      (S.units.length
        ? S.units.length + ' 个课题 · 共 ' + total + ' 课时' + (weekNo() ? ' · 第 ' + weekNo() + ' 周' : '')
        : '列出本学期要讲的课题，就能看各班进度和快慢') +
      '</div></div><div class="grow"></div>' +
      (S.units.length
        ? '<button class="btn btn-light" data-act="pg-export">' + ICON.down + '导出</button>'
        : '') +
      '<button class="btn btn-primary" data-act="pg-edit">' +
      ICON.edit +
      '编辑课题</button></div>';
    if (!S.units.length) {
      main.innerHTML =
        h +
        '<div class="card"><div class="empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '还没有课题。把本学期的章节、课题和计划课时贴进来（可以直接从教学计划里复制），每个班讲完一个就点一下。<div class="mt-3"><button class="btn btn-primary" data-act="pg-edit">' +
        ICON.plus +
        '添加课题</button></div></div></div></div>';
      return;
    }
    if (!S.classes.length) {
      main.innerHTML = h + '<div class="card"><div class="empty">先到设置里添加任教班级</div></div></div>';
      return;
    }
    h +=
      '<div class="pg-cards d-grid mb-3">' +
      S.classes
        .map(function (c) {
          var pr = progOf(c.id),
            pc = paceOf(c.id);
          return (
            '<div class="pg-card"><div class="h"><i class="cdot" style="background:' +
            clsColor(c) +
            '"></i>' +
            esc(c.name) +
            (pc.diff !== null
              ? '<span class="badge ' + pc.tone + '" style="margin-left:auto">' + pc.t + '</span>'
              : '') +
            '</div>' +
            '<div class="big">' +
            pr.done +
            '<small class="muted fw-medium" style="font-size:13px"> / ' +
            pr.n +
            ' 个课题</small></div>' +
            '<div class="prog"><i style="width:' +
            (pr.total ? Math.round((pr.hrs / pr.total) * 100) : 0) +
            '%;background:' +
            clsColor(c) +
            '"></i></div>' +
            '<div class="muted mt-2" style="font-size:12.5px">当前：<span class="text-body">' +
            esc(pr.cur ? pr.cur.name : '已全部完成') +
            '</span></div>' +
            '<div class="muted" style="font-size:12px;margin-top:2px">已上 ' +
            pc.held +
            ' 节正课' +
            (pc.held ? ' · 按计划课时应完成 ' + pc.exp + ' 个课题' : '') +
            '</div></div>'
          );
        })
        .join('') +
      '</div>';
    h +=
      '<div class="card" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">课题清单</div><div class="panel-sub">点格子标记某个班讲完了（默认今天，可以再点一次改日期）。快慢的算法：按课表数出已经上过多少节正课，再按每个课题的计划课时推算「应该讲完几个课题」，和实际完成数比较，仅供参考。</div></div>' +
      '<div class="overflow-auto"><table class="table table-hover pg-tbl"><thead><tr><th style="width:44px">#</th><th>课题</th><th class="r" style="width:60px">课时</th>' +
      S.classes
        .map(function (c) {
          return (
            '<th class="c" style="min-width:120px"><span class="d-inline-flex align-items-center" style="gap:6px"><i class="cdot" style="background:' +
            clsColor(c) +
            '"></i>' +
            esc(c.name) +
            '</span></th>'
          );
        })
        .join('') +
      '</tr></thead><tbody>';
    var curs = {};
    S.classes.forEach(function (c) {
      var pr = progOf(c.id);
      curs[c.id] = pr.cur ? pr.cur.id : null;
    });

    S.units.forEach(function (u, i) {

      var rev = /复习|测验|考试|小结/.test(u.name);
      h +=
        '<tr><td class="num muted">' +
        (i + 1) +
        '</td><td' +
        (rev ? ' class="sub"' : '') +
        '><b style="font-weight:' +
        (rev ? 400 : 500) +
        '">' +
        esc(u.name) +
        '</b></td><td class="r num muted">' +
        u.hours +
        '</td>' +
        S.classes
          .map(function (c) {
            var d = (S.prog[c.id] || {})[u.id];
            var cell = d
              ? '<span class="pg-done d-inline-flex align-items-center gap-1">' +
                ICON.check.replace('width="16" height="16"', 'width="12" height="12"') +
                fmtShort(d) +
                '</span>'
              : curs[c.id] === u.id
                ? '<span class="pg-cur d-inline-flex">进行中</span>'
                : '<span class="pg-todo rounded-circle"></span>';
            return (
              '<td class="pc" data-act="pg-cell" data-u="' +
              u.id +
              '" data-c="' +
              c.id +
              '">' +
              cell +
              '</td>'
            );
          })
          .join('') +
        '</tr>';
    });
    h += '</tbody></table></div></div></div>';
    main.innerHTML = h;
  },
});
UI.act['pg-cell'] = function (el) {
  var uidv = el.getAttribute('data-u'),
    cid = el.getAttribute('data-c'),
    c = clsById(cid),
    u = S.units.filter(function (x) {
      return x.id === uidv;
    })[0];
  if (!S.prog[cid]) S.prog[cid] = {};
  var d = S.prog[cid][uidv];
  if (!d) {
    S.prog[cid][uidv] = todayStr();
    save();
    UI.rerender();
    UI.toast(c.name + ' 完成「' + u.name + '」');
    return;
  }
  UI.modal({
    title: esc(c.name) + ' · ' + esc(u.name),
    body:
      '<div class="field"><label>完成日期</label><input class="form-control" type="date" id="pgDate" value="' +
      d +
      '"></div>',
    foot:
      '<button class="btn btn-ghost" data-act="pg-undo" data-u="' +
      uidv +
      '" data-c="' +
      cid +
      '" style="margin-right:auto;color:var(--red)">标记为未完成</button><button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="pg-date-ok" data-u="' +
      uidv +
      '" data-c="' +
      cid +
      '">保存</button>',
  });
};
UI.act['pg-undo'] = function (el) {
  delete S.prog[el.getAttribute('data-c')][el.getAttribute('data-u')];
  save();
  UI.closeModal();
  UI.rerender();
};
UI.act['pg-date-ok'] = function (el) {
  var v = $('#pgDate').value;
  if (!v) return;
  S.prog[el.getAttribute('data-c')][el.getAttribute('data-u')] = v;
  save();
  UI.closeModal();
  UI.rerender();
};
UI.act['pg-edit'] = function () {
  var txt = S.units
    .map(function (u) {
      return u.name + '\t' + u.hours;
    })
    .join('\n');
  UI.modal({
    title: '编辑课题',
    wide: true,
    body:
      '<p style="margin:0 0 10px;color:var(--ink2);font-size:13px;line-height:1.7">每行一个课题，后面跟计划课时（空格或 Tab 隔开），没写课时按 1 节算。可以直接从教学计划表里复制两列粘贴进来。改名或删除课题后，对应的完成记录也会跟着变。</p>' +
      '<textarea class="form-control" id="pgText" style="min-height:320px;font-size:13px;line-height:1.75" placeholder="11.1 与三角形有关的线段	3&#10;11.2 与三角形有关的角	2&#10;第十一章 复习	1">' +
      esc(txt) +
      '</textarea><div class="muted" id="pgInfo" style="font-size:12.5px;margin-top:8px"></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="pg-save">保存</button>',
  });
};
function parseUnits(t) {
  return String(t || '')
    .split(/\r?\n/)
    .map(function (ln) {
      return ln.trim();
    })
    .filter(Boolean)
    .map(function (ln) {
      var m = ln.match(/^(.*?)[\s,，|]+(\d+(?:\.\d+)?)\s*(课时|节)?$/);
      return m && m[1].trim() ? { name: m[1].trim(), hours: +m[2] } : { name: ln, hours: 1 };
    });
}
UI.act['pg-save'] = function () {
  updateUnits(S, parseUnits($('#pgText').value));
  save();
  UI.closeModal();
  UI.rerender();
  UI.toast('已保存 ' + S.units.length + ' 个课题');
};
UI.act['pg-export'] = function () {
  var rows = [
    ['序号', '课题', '计划课时'].concat(
      S.classes.map(function (c) {
        return c.name + ' 完成日期';
      }),
    ),
  ];
  S.units.forEach(function (u, i) {
    rows.push(
      [i + 1, u.name, u.hours].concat(
        S.classes.map(function (c) {
          return (S.prog[c.id] || {})[u.id] || '';
        }),
      ),
    );
  });
  downloadFile('教学进度-' + todayStr() + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
};
