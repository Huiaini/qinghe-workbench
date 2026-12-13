import { records as collections } from '../stores/collections.js';
import {
  allStudents,
  studentsOf,
  clsOfStu,
  pointsOf,
  clsById,
  curCls,
  stuNmH,
  stuById,
  stuClsName,
} from '../stores/classes.js';
import {
  latestExam,
  rankInfo,
  hwStatsStu,
  exFull,
  stuTrend,
  multiPart,
  exStats,
  thrLine,
  hwOf,
  hwById,
} from '../stores/teaching.js';
import { UI, ICON, stuAva, copyText, parseTable, downloadFile, toCSV } from '../components/shell.js';
import { S, save, reindex } from '../stores/session.js';
import {
  esc,
  $,
  fmtNum,
  pad2,
  deepClone,
  uid,
  $$,
  pct,
  round1,
  fmtShort,
  fmtTime,
  todayStr,
} from '../utils/common.js';
import { clsColor, STU_TAGS, HW_ST, HW_ORDER } from '../stores/schema.js';
import { isHr, HR_TAGS, FAMILY_TYPES } from '../stores/homeroom.js';
import { hrFormHTML, hrReadForm, HR_TABS, hrHeroHTML, hrDrawerTab, recTabHTML } from './profiles.js';
import { openClassForm } from './classes.js';
import { validateStudent, putStudent, removeStudent } from '../stores/students.js';
import { renderClsBar, drawScene, Cls, renderDock } from './classroom.js';
import { CH } from '../components/charts.js';
/* =========================================================
   学生名单 · 只记上课需要的：姓名、学号、性别、标签、备注；详情看本学科成绩、作业、课堂表现
   ========================================================= */
var Stu = { cid: '', tab: 'overview' };

Stu.renderTable = () => UI.client.refreshStudents();
UI.act['stu-cls-edit'] = function () {
  if (clsById(Stu.cid)) openClassForm(Stu.cid);
  else openClassForm(null);
};
UI.act['stu-add'] = function () {
  openStudentForm(null, { cid: UI.page === 'students' ? Stu.cid : (curCls() || {}).id });
};
UI.act['stu-edit'] = function (el, e) {
  e.stopPropagation();
  openStudentForm(stuById(el.getAttribute('data-sid')), {});
};
UI.act['open-stu'] = function (el) {
  var sp = $('#gsearchPop');
  if (sp) sp.innerHTML = '';
  var gi = $('#gsearch');
  if (gi) gi.value = '';
  UI.closeModal();
  UI.closePop();
  openStudent(el.getAttribute('data-sid'));
};

/* ---------- 学生表单 ---------- */
function nextNoIn(c) {
  var max = 0,
    pre = '',
    w = 2;
  (c ? c.students : []).forEach(function (s) {
    var m = String(s.no || '').match(/^(.*?)(\d+)$/);
    if (m && +m[2] > max) {
      max = +m[2];
      pre = m[1];
      w = m[2].length;
    }
  });
  if (!max) return pad2((c ? c.students.length : 0) + 1);
  var n = String(max + 1);
  while (n.length < w) n = '0' + n;
  return pre + n;
}
function openStudentForm(st, opts) {
  if (!S.classes.length) {
    UI.toast('先新建一个班级');
    openClassForm(null);
    return;
  }
  var isNew = !st,
    c0 = st ? clsOfStu(st.id) : clsById(opts.cid) || curCls();
  var d = st
    ? deepClone(st)
    : { id: uid('stu'), name: '', gender: 'M', no: nextNoIn(c0), tags: [], note: '', comments: [] };
  var hrOn = isHr(c0.id),
    tagPool = STU_TAGS.concat(S.settings.hr ? HR_TAGS : []);
  Stu.form = d;
  Stu.formSeat = isNew && opts.seat ? { cid: c0.id, key: opts.seat } : null;
  var body =
    '<div class="row3"><div class="field"><label>姓名<span class="req">*</span></label><input class="form-control" id="fName" value="' +
    esc(d.name) +
    '" autofocus maxlength="20" data-inp="f-name"></div>' +
    '<div class="field"><label>性别</label><div class="seg light" id="fGender"><button type="button" class="' +
    (d.gender !== 'F' ? 'on' : '') +
    '" data-act="f-gender" data-g="M">男生</button><button type="button" class="' +
    (d.gender === 'F' ? 'on' : '') +
    '" data-act="f-gender" data-g="F">女生</button></div></div>' +
    '<div class="field"><label>学号</label><input class="form-control num" id="fNo" value="' +
    esc(d.no) +
    '" data-inp="f-name"></div></div><div class="dup-hint d-flex gap-2 align-items-start hide" id="fDupHint"></div>' +
    '<div class="field"><label>班级</label><select class="form-select" id="fCls" data-chg="f-cls">' +
    S.classes
      .map(function (c) {
        return (
          '<option value="' +
          c.id +
          '"' +
          (c === c0 ? ' selected' : '') +
          '>' +
          esc(c.name) +
          (isHr(c.id) ? '（班主任班）' : '') +
          '</option>'
        );
      })
      .join('') +
    '</select>' +
    (isNew ? '' : '<div class="hint">换班后，这位同学在原班的作业登记不会带过去</div>') +
    '</div>' +
    '<div class="field"><label>标签</label><div class="chips" id="fTags">' +
    tagPool
      .concat(
        d.tags.filter(function (t) {
          return tagPool.indexOf(t) < 0;
        }),
      )
      .map(function (t) {
        return (
          '<button type="button" class="' +
          (d.tags.indexOf(t) >= 0 ? 'on' : '') +
          '" data-act="f-tag" data-t="' +
          esc(t) +
          '">' +
          esc(t) +
          '</button>'
        );
      })
      .join('') +
    '<input class="form-control" id="fTagNew" placeholder="+ 自定义" style="width:96px;height:28px;font-size:12.5px;border-radius:999px" data-key="f-tag-new"></div></div>' +
    '<div class="field"><label>老师备注</label><textarea class="form-control" id="fNote" maxlength="300" placeholder="学习习惯、薄弱点、上课注意事项等，写评语和家长沟通时 AI 会参考">' +
    esc(d.note) +
    '</textarea></div>' +
    (S.settings.hr
      ? '<div id="fHrBox" class="' +
        (hrOn ? '' : 'hide') +
        '"><div class="hr"></div>' +
        hrFormHTML(d) +
        '</div>'
      : '');
  UI.modal({
    title: isNew ? '添加学生' : '编辑 · ' + stuNmH(st),
    body: body,
    wide: hrOn,
    foot:
      (isNew
        ? '<label class="chk me-auto"><input type="checkbox" id="fMore"> 保存后继续添加</label>'
        : '<button class="btn btn-ghost" data-act="stu-del" data-sid="' +
          d.id +
          '" style="margin-right:auto;color:var(--red)">' +
          ICON.trash +
          '删除</button>') +
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="stu-save" data-new="' +
      (isNew ? 1 : 0) +
      '">保存</button>',
  });
  dupHintUpdate();
}
UI.act['f-gender'] = function (el) {
  Stu.form.gender = el.getAttribute('data-g');
  $$('#fGender button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['f-tag'] = function (el) {
  var t = el.getAttribute('data-t'),
    a = Stu.form.tags,
    i = a.indexOf(t);
  if (i >= 0) a.splice(i, 1);
  else a.push(t);
  el.classList.toggle('on', i < 0);
};
UI.key['f-tag-new'] = function (el, e) {
  if (e.key !== 'Enter' || e.isComposing) return;
  e.preventDefault();
  var t = el.value.trim();
  if (!t) return;
  if (Stu.form.tags.indexOf(t) < 0) Stu.form.tags.push(t);
  var b = document.createElement('button');
  b.type = 'button';
  b.className = 'on';
  b.setAttribute('data-act', 'f-tag');
  b.setAttribute('data-t', t);
  b.textContent = t;
  el.parentNode.insertBefore(b, el);
  el.value = '';
};
UI.act['stu-save'] = function (el) {
  var d = Stu.form,
    isNew = el.getAttribute('data-new') === '1';
  d.name = $('#fName').value.trim();
  if (!d.name) {
    $('#fName').focus();
    UI.toast('请填写姓名');
    return;
  }
  d.no = $('#fNo').value.trim();
  d.note = $('#fNote').value.trim();
  var to = clsById($('#fCls').value);
  const error = validateStudent(to, d);
  if (error) {
    $('#fNo').focus();
    UI.toast(error, 3000);
    return;
  }
  if (isHr(to.id)) hrReadForm(d);
  putStudent(to, d, isNew ? null : clsOfStu(d.id), isNew ? Stu.formSeat : null);
  save();
  var more = isNew && $('#fMore') && $('#fMore').checked;
  UI.closeModal();
  UI.toast(isNew ? '已添加 ' + d.name + ' 到 ' + to.name : '已保存');
  refreshAfterChange();
  if (UI.drawerSid === d.id) openStudent(d.id, Stu.tab);
  if (more) {
    openStudentForm(null, { cid: to.id });
    var c = $('#fMore');
    if (c) c.checked = true;
  }
  Stu.formSeat = null;
};
UI.act['stu-del'] = function (el) {
  var st = stuById(el.getAttribute('data-sid'));
  if (!st) return;
  UI.confirm(
    '删除学生',
    '确定删除「' + stuNmH(st) + '」吗？TA 的成绩、作业登记和课堂点评也会一起删除，无法恢复。',
    '删除',
    function () {
      var c = clsOfStu(st.id);
      removeStudent(S, c, st);
      save();
      UI.closeDrawer();
      refreshAfterChange();
      UI.toast('已删除 ' + st.name);
    },
    true,
  );
};
function refreshAfterChange() {
  reindex();
  UI.refreshSide();
  if (UI.page === 'class') {
    renderClsBar();
    drawScene();
    Cls.renderRail();
    renderDock();
  } else if (UI.page === 'students') Stu.renderTable();
  else UI.rerender();
}

/* ---------- 学生详情抽屉 ---------- */
function openStudent(sid, tab) {
  var st = stuById(sid);
  if (!st) return;
  var c = clsOfStu(sid);
  UI.hideCard();
  Stu.tab = tab || (UI.drawerSid === sid ? Stu.tab : 'overview');
  UI.drawerSid = sid;
  var hrS = isHr(c.id),
    tabs = hrS
      ? HR_TABS
      : [
          ['overview', '概览'],
          ['scores', '成绩'],
          ['hw', '作业'],
          ['points', '课堂表现'],
          ['records', '成长记录'],
          ['comments', '评语'],
        ];
  if (
    !tabs.some(function (t) {
      return t[0] === Stu.tab;
    })
  )
    Stu.tab = 'overview';
  var html =
    (hrS
      ? hrHeroHTML(st)
      : '<div class="dr-hero d-flex align-items-center">' +
        stuAva(st, 84) +
        '<div class="wb-min-w-0"><div class="dr-name d-flex align-items-center">' +
        stuNmH(st) +
        '</div>' +
        '<div class="dr-meta"><span class="ctag" style="margin-right:6px"><i class="cdot" style="background:' +
        clsColor(c) +
        '"></i>' +
        esc(c.name) +
        '</span>' +
        esc(st.no || '') +
        ' · ' +
        (st.gender === 'F' ? '女' : '男') +
        '</div>' +
        (st.tags && st.tags.length
          ? '<div class="tags mt-2">' +
            st.tags
              .map(function (t) {
                return '<span class="badge">' + esc(t) + '</span>';
              })
              .join('') +
            '</div>'
          : '') +
        '</div>' +
        '<div class="dr-tools d-flex"><button class="btn btn-sm btn-light" data-act="ai-tpl" data-tpl="comment1" data-sid="' +
        st.id +
        '">' +
        ICON.spark +
        'AI 写学科评语</button><button class="btn btn-sm btn-light" data-act="ai-tpl" data-tpl="parent" data-sid="' +
        st.id +
        '">家长沟通</button><button class="btn btn-sm btn-primary" data-act="stu-edit" data-sid="' +
        st.id +
        '">编辑</button><button class="modal-x ms-auto d-grid" data-act="drawer-close" aria-label="关闭">' +
        ICON.x +
        '</button></div></div>') +
    '<div class="tabs">' +
    tabs
      .map(function (t) {
        return (
          '<button class="' +
          (Stu.tab === t[0] ? 'on' : '') +
          '" data-act="dr-tab" data-tab="' +
          t[0] +
          '" data-sid="' +
          st.id +
          '">' +
          t[1] +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="drawer-body" id="drBody"></div>';
  if (!$('#drawerHost .drawer')) UI.drawer(html);
  else $('#drawerHost .drawer').innerHTML = html;
  renderDrawerBody(st);
}
UI.act['dr-tab'] = function (el) {
  Stu.tab = el.getAttribute('data-tab');
  openStudent(el.getAttribute('data-sid'), Stu.tab);
};
function drChart(fn) {
  var id = 'dch' + Math.random().toString(36).slice(2, 7);
  Stu.dch.push({ id: id, fn: fn });
  return '<div class="chart" id="' + id + '"></div>';
}
function shortExam(n) {
  return String(n).replace('考试', '').replace(/\s+/g, ' ');
}
function renderDrawerBody(st) {
  Stu.dch = [];
  var b = $('#drBody'),
    h = '',
    c = clsOfStu(st.id),
    trend = stuTrend(st.id),
    multi = S.classes.length > 1;
  if (isHr(c.id) && hrDrawerTab(st, b)) {
    Stu.dch.forEach(function (x) {
      var el = document.getElementById(x.id);
      if (el) el.innerHTML = x.fn(Math.max(240, el.clientWidth));
    });
    return;
  }
  if (Stu.tab === 'records') {
    b.innerHTML = recTabHTML(st, false);
    return;
  }
  if (Stu.tab === 'overview') {
    var cur = null,
      prv = null;
    for (var i = trend.length - 1; i >= 0; i--) {
      if (trend[i].total !== null) {
        if (!cur) cur = trend[i];
        else {
          prv = trend[i];
          break;
        }
      }
    }
    var ch = cur && prv ? prv.crank - cur.crank : null,
      hs = hwStatsStu(st.id),
      pts = pointsOf(st.id);
    h +=
      '<div class="kpis"><div class="kpi"><div class="k">' +
      (cur ? esc(cur.ex.name) : '最近考试') +
      '</div><div class="v">' +
      (cur ? fmtNum(cur.total, 1) : '—') +
      '<small>' +
      (cur ? '/ ' + exFull(cur.ex) : '') +
      '</small></div><div class="d">' +
      (cur
        ? '班内第 ' +
          cur.crank +
          ' 名 ' +
          (ch
            ? '<span class="' + (ch > 0 ? 'up' : 'dn') + '">' + (ch > 0 ? '↑' + ch : '↓' + -ch) + '</span>'
            : '')
        : '<span class="muted">暂无成绩</span>') +
      '</div></div>' +
      '<div class="kpi"><div class="k">' +
      (cur && cur.ex.cids.length > 1 ? '平行班总名次' : '得分率') +
      '</div><div class="v">' +
      (cur ? (cur.ex.cids.length > 1 ? cur.rank + '<small>/ ' + cur.n + '</small>' : pct(cur.rate)) : '—') +
      '</div><div class="d muted">' +
      (cur ? '得分率 ' + pct(cur.rate) + ' · 班均 ' + pct(cur.clsRate) : '') +
      '</div></div>' +
      '<div class="kpi"><div class="k">作业上交率</div><div class="v">' +
      (hs.rate === null ? '—' : Math.round(hs.rate * 100) + '<small>%</small>') +
      '</div><div class="d muted">登记 ' +
      hs.n +
      ' 次 · 未交 ' +
      hs.miss +
      ' · 订正 ' +
      hs.redo +
      '</div></div>' +
      '<div class="kpi"><div class="k">课堂积分</div><div class="v">' +
      (pts > 0 ? '+' : '') +
      pts +
      '</div><div class="d muted">' +
      S.points.filter(function (p) {
        return p.sid === st.id;
      }).length +
      ' 次点评</div></div></div>';
    if (trend.length) {
      h +=
        '<div class="grid2"><div class="card"><div class="card-title">得分率走势</div><div class="panel-sub">和本班平均' +
        (multi ? '、平行班平均' : '') +
        '对比</div>' +
        drChart(function (w) {
          var se = [
            {
              name: st.name,
              color: CH.C.s1,
              values: trend.map(function (t) {
                return t.rate === null ? null : t.rate * 100;
              }),
            },
            {
              name: '本班平均',
              color: CH.C.base,
              values: trend.map(function (t) {
                return t.clsRate === undefined ? null : t.clsRate * 100;
              }),
              width: 1.6,
              dot: 3,
            },
          ];
          if (multi)
            se.push({
              name: '平行班平均',
              color: '#d6d5cf',
              values: trend.map(function (t) {
                return t.gradeRate === undefined ? null : t.gradeRate * 100;
              }),
              width: 1.4,
              dot: 2.6,
            });
          return CH.lines(
            se,
            trend.map(function (t) {
              return shortExam(t.ex.name);
            }),
            w,
            {
              h: 210,
              min: 20,
              max: 100,
              fmt: function (v) {
                return Math.round(v) + '%';
              },
              tipFmt: function (v) {
                return round1(v) + '%';
              },
            },
          );
        }) +
        '<div class="legend"><span><i style="background:' +
        CH.C.s1 +
        '"></i>' +
        stuNmH(st) +
        '</span><span><i style="background:' +
        CH.C.base +
        '"></i>本班平均</span>' +
        (multi ? '<span><i style="background:#d6d5cf"></i>平行班平均</span>' : '') +
        '</div></div>';
      var le = null;
      for (var j = trend.length - 1; j >= 0; j--)
        if (multiPart(trend[j].ex) && trend[j].total !== null) {
          le = trend[j].ex;
          break;
        }
      if (le) {
        h +=
          '<div class="card"><div class="card-title">分项得分率</div><div class="panel-sub">' +
          esc(le.name) +
          ' · 和本班平均对比</div>' +
          drChart(function (w) {
            var row = le.scores[st.id] || {},
              cs = exStats(le, c.id);
            var me = le.parts.map(function (p) {
              var v = row[p.name];
              return typeof v === 'number' ? (v / p.full) * 100 : 0;
            });
            return CH.groupBars(
              le.parts.map(function (p) {
                return p.name;
              }),
              [
                { name: st.name, color: CH.C.s1, values: me },
                {
                  name: '本班平均',
                  color: '#c9c8c2',
                  values: cs.parts.map(function (p) {
                    return (p.rate || 0) * 100;
                  }),
                },
              ],
              w,
              {
                h: 210,
                max: 100,
                ref: S.settings.thr.pass,
                fmt: function (v) {
                  return Math.round(v) + '%';
                },
              },
            );
          }) +
          '<div class="legend"><span><i class="sq" style="background:' +
          CH.C.s1 +
          '"></i>' +
          stuNmH(st) +
          '</span><span><i class="sq" style="background:#c9c8c2"></i>本班平均</span></div></div></div>';
      } else
        h +=
          '<div class="card"><div class="card-title">班内名次变化</div><div class="panel-sub">越靠上名次越前</div>' +
          rankChart(trend) +
          '</div></div>';
    }
    h +=
      '<div class="card mt-3"><div class="info-grid d-grid"><div class="k">老师备注</div><div>' +
      (esc(st.note) || '<span class="muted">还没写。点右上角「编辑」可以补充学习习惯、薄弱点等</span>') +
      '</div>' +
      '<div class="k">标签</div><div>' +
      ((st.tags || []).length
        ? st.tags
            .map(function (t) {
              return '<span class="badge me-1">' + esc(t) + '</span>';
            })
            .join('')
        : '<span class="muted">—</span>') +
      '</div></div></div>';
  } else if (Stu.tab === 'scores') {
    if (!trend.length) h += '<div class="empty">还没有考试成绩</div>';
    else {
      h +=
        '<div class="tbl-wrap mt-3"><table class="table table-hover"><thead><tr><th>考试</th><th class="r">成绩</th><th class="r">得分率</th><th class="r">本班平均</th><th class="r">班内名次</th>' +
        (multi ? '<th class="r">平行班名次</th>' : '') +
        '<th>分项</th></tr></thead><tbody>';
      trend
        .slice()
        .reverse()
        .forEach(function (t) {
          var row = t.ex.scores[st.id] || {},
            low = t.total !== null && t.total < thrLine(exFull(t.ex), 'pass'),
            cs = exStats(t.ex, c.id);
          h +=
            '<tr><td><b class="fw-semibold">' +
            esc(t.ex.name) +
            '</b><br><span class="muted num wb-text-xs">' +
            esc(t.ex.date) +
            '</span></td>' +
            '<td class="r num' +
            (low ? ' dn' : '') +
            '">' +
            (t.absent
              ? '<span class="badge amber">缺考</span>'
              : t.total === null
                ? '—'
                : '<b>' +
                  fmtNum(t.total, 1) +
                  '</b><span class="muted wb-fine"> /' +
                  exFull(t.ex) +
                  '</span>') +
            '</td>' +
            '<td class="r num">' +
            pct(t.rate) +
            '</td><td class="r num">' +
            fmtNum(cs.avg, 1) +
            '</td><td class="r num">' +
            (t.crank ? t.crank + '<span class="muted wb-fine"> /' + t.cn + '</span>' : '—') +
            '</td>' +
            (multi
              ? '<td class="r num">' +
                (t.rank ? t.rank + '<span class="muted wb-fine"> /' + t.n + '</span>' : '—') +
                '</td>'
              : '') +
            '<td class="sub" style="font-size:12px">' +
            (multiPart(t.ex)
              ? t.ex.parts
                  .map(function (p) {
                    var v = row[p.name];
                    return (
                      esc(p.name) +
                      ' <span class="num">' +
                      (typeof v === 'number' ? v : '—') +
                      '</span>/' +
                      p.full
                    );
                  })
                  .join('　')
              : '') +
            '</td></tr>';
        });
      h +=
        '</tbody></table></div><div class="muted mt-2" style="font-size:12px">红色为不及格（低于满分的 ' +
        S.settings.thr.pass +
        '%）</div>';
      h +=
        '<div class="card mt-3"><div class="card-title">班内名次变化</div><div class="panel-sub">越靠上名次越前</div>' +
        rankChart(trend) +
        '</div>';
    }
  } else if (Stu.tab === 'hw') {
    var list = hwOf(c.id),
      hs2 = hwStatsStu(st.id);
    h +=
      '<div class="kpis" style="grid-template-columns:repeat(5,1fr)">' +
      [
        ['登记', hs2.n, ''],
        ['已交', hs2.ok, 'up'],
        ['优秀', hs2.good, ''],
        ['需订正', hs2.redo, ''],
        ['未交', hs2.miss, 'dn'],
      ]
        .map(function (x) {
          return (
            '<div class="kpi"><div class="k">' +
            x[0] +
            '</div><div class="v ' +
            x[2] +
            '">' +
            x[1] +
            '</div></div>'
          );
        })
        .join('') +
      '</div>';
    h +=
      '<div class="tbl-wrap">' +
      (list.length
        ? '<table class="table table-hover"><thead><tr><th>布置</th><th>作业</th><th>类型</th><th class="r">情况</th></tr></thead><tbody>' +
          list
            .map(function (x) {
              var v = x.st[st.id];
              return (
                '<tr><td class="num muted">' +
                fmtShort(x.date) +
                '</td><td>' +
                esc(x.title) +
                '</td><td class="sub">' +
                esc(x.kind || '') +
                '</td><td class="r"><button class="badge ' +
                (v ? HW_ST[v].tone : 'gray') +
                '" data-act="dr-hw" data-id="' +
                x.id +
                '" data-sid="' +
                st.id +
                '" title="点击切换">' +
                (v ? HW_ST[v].t : '未登记') +
                '</button></td></tr>'
              );
            })
            .join('') +
          '</tbody></table>'
        : '<div class="empty">这个班还没有布置作业</div>') +
      '</div>';
  } else if (Stu.tab === 'points') {
    var pts2 = S.points.filter(function (p) {
      return p.sid === st.id;
    });
    var plus = {},
      minus = {};
    pts2.forEach(function (p) {
      var o = p.d > 0 ? plus : minus;
      o[p.r] = (o[p.r] || 0) + 1;
    });
    h +=
      '<div class="card mt-3"><div class="card-title mb-2">累计 ' +
      (pointsOf(st.id) > 0 ? '+' : '') +
      pointsOf(st.id) +
      ' 分 <span class="muted fw-normal" style="font-size:12.5px">共 ' +
      pts2.length +
      ' 次点评</span></div>' +
      '<div class="tags">' +
      Object.keys(plus)
        .map(function (k) {
          return '<span class="badge green">' + esc(k) + ' ×' + plus[k] + '</span>';
        })
        .join('') +
      Object.keys(minus)
        .map(function (k) {
          return '<span class="badge red">' + esc(k) + ' ×' + minus[k] + '</span>';
        })
        .join('') +
      '</div></div>';
    h +=
      '<div class="card mt-3">' +
      (pts2.length
        ? '<table class="table table-hover"><tbody>' +
          pts2
            .slice(0, 60)
            .map(function (p) {
              return (
                '<tr><td class="num muted" style="width:110px">' +
                fmtTime(p.t) +
                '</td><td>' +
                esc(p.r) +
                '</td><td class="r num ' +
                (p.d > 0 ? 'up' : 'dn') +
                '"><b>' +
                (p.d > 0 ? '+' : '') +
                p.d +
                '</b></td><td class="r" style="width:50px"><button class="btn btn-xs btn-ghost" data-act="pt-del" data-id="' +
                p.id +
                '" data-sid="' +
                st.id +
                '">撤销</button></td></tr>'
              );
            })
            .join('') +
          '</tbody></table>'
        : '<div class="empty">在课堂页的「课堂点评」模式里点这位同学即可加减分</div>') +
      '</div>';
  } else if (Stu.tab === 'comments') {
    h +=
      '<div class="card mt-3"><div class="card-title mb-2">写一条学科评语</div><textarea class="form-control" id="cmtText" placeholder="可以自己写，也可以点「AI 生成」，生成后保存到这里" style="min-height:96px"></textarea>' +
      '<div class="d-flex gap-2 justify-content-end" style="margin-top:10px"><button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="comment1" data-sid="' +
      st.id +
      '">' +
      ICON.spark +
      'AI 生成</button><button class="btn btn-primary btn-sm" data-act="cmt-add" data-sid="' +
      st.id +
      '">保存评语</button></div></div>';
    var cs2 = (st.comments || []).slice().reverse();
    h +=
      '<div class="mt-3">' +
      (cs2.length
        ? cs2
            .map(function (x) {
              return (
                '<div class="cmt"><div class="cmt-meta d-flex gap-2 mb-1 align-items-center"><span>' +
                esc(x.date) +
                '</span><span class="badge ' +
                (x.src === 'AI' ? 'blue' : 'gray') +
                '">' +
                (x.src === 'AI' ? 'AI 生成' : '手写') +
                '</span><span class="grow"></span><button class="btn btn-xs btn-ghost" data-act="copy-txt" data-t="' +
                esc(x.text) +
                '">' +
                ICON.copy +
                '复制</button><button class="btn btn-xs btn-ghost" data-act="cmt-del" data-id="' +
                x.id +
                '" data-sid="' +
                st.id +
                '">删除</button></div>' +
                esc(x.text) +
                '</div>'
              );
            })
            .join('')
        : '<div class="empty">还没有评语</div>') +
      '</div>';
  }
  b.innerHTML = h;
  Stu.dch.forEach(function (x) {
    var el = document.getElementById(x.id);
    if (el) el.innerHTML = x.fn(Math.max(240, el.clientWidth));
  });
}
function rankChart(trend) {
  return drChart(function (w) {
    var n = Math.max.apply(
      null,
      trend
        .map(function (t) {
          return t.cn || 1;
        })
        .concat([2]),
    );
    return CH.lines(
      [
        {
          name: '班内名次',
          color: CH.C.s1,
          values: trend.map(function (t) {
            return t.crank === null ? null : n - t.crank + 1;
          }),
        },
      ],
      trend.map(function (t) {
        return shortExam(t.ex.name);
      }),
      w,
      {
        h: 200,
        min: 1,
        max: n,
        fmt: function (v) {
          return '第' + Math.round(n - v + 1);
        },
        tipFmt: function (v) {
          return '第 ' + Math.round(n - v + 1) + ' 名';
        },
      },
    );
  });
}
UI.act['dr-hw'] = function (el) {
  var x = hwById(el.getAttribute('data-id')),
    sid = el.getAttribute('data-sid');
  if (!x) return;
  var cur = x.st[sid] || null,
    nx = HW_ORDER[(HW_ORDER.indexOf(cur) + 1) % HW_ORDER.length];
  if (nx) x.st[sid] = nx;
  else delete x.st[sid];
  save();
  openStudent(sid, 'hw');
};
UI.act['pt-del'] = function (el) {
  collections.points.removeWhere((p) => p.id === el.getAttribute('data-id'));
  save();
  openStudent(el.getAttribute('data-sid'), 'points');
  if (UI.page === 'class') {
    drawScene();
    Cls.renderRail();
  }
};
UI.act['cmt-add'] = function (el) {
  var st = stuById(el.getAttribute('data-sid')),
    t = $('#cmtText').value.trim();
  if (!t) {
    $('#cmtText').focus();
    return;
  }
  st.comments.push({ id: uid('c'), text: t, date: todayStr(), src: '手写' });
  save();
  openStudent(st.id, 'comments');
  UI.toast('评语已保存');
};
UI.act['cmt-del'] = function (el) {
  var st = stuById(el.getAttribute('data-sid'));
  st.comments = st.comments.filter(function (c) {
    return c.id !== el.getAttribute('data-id');
  });
  save();
  openStudent(st.id, 'comments');
};
UI.act['copy-txt'] = function (el, e) {
  e.stopPropagation();
  copyText(el.getAttribute('data-t'));
};

/* ---------- 导入导出 ---------- */
var STU_COLS = [
  ['name', ['姓名', '名字', '学生姓名']],
  ['gender', ['性别']],
  ['no', ['学号', '编号', '座号']],
  ['cls', ['班级', '班别']],
  ['tags', ['标签']],
  ['role', ['职务', '班干部']],
  ['note', ['备注', '老师备注', '其他备注']],
  // 下面这些只有导入到班主任班时才用
  ['birthday', ['生日', '出生日期', '出生年月']],
  ['p0name', ['家长姓名', '家长', '联系人', '监护人']],
  ['p0rel', ['关系', '家长关系']],
  ['p0phone', ['家长电话', '联系电话', '电话', '手机']],
  ['family', ['家庭结构', '家庭情况']],
  ['familyNote', ['家庭备注']],
  ['study', ['学习情况']],
  ['personality', ['性格', '性格特长']],
  ['health', ['健康', '健康情况']],
];
UI.act['stu-import'] = function () {
  if (!S.classes.length) {
    UI.toast('先新建一个班级');
    openClassForm(null);
    return;
  }
  var cur = UI.page === 'students' ? clsById(Stu.cid) : curCls();
  UI.modal({
    title: '批量导入学生',
    wide: true,
    body:
      '<div class="row2"><div class="field"><label>导入到</label><select class="form-select" id="impCls">' +
      S.classes
        .map(function (c) {
          return (
            '<option value="' + c.id + '"' + (c === cur ? ' selected' : '') + '>' + esc(c.name) + '</option>'
          );
        })
        .join('') +
      '</select><div class="hint">表里有「班级」列且名字对得上时，按表里的班级分</div></div></div>' +
      '<p style="margin:0 0 10px;color:var(--ink2);line-height:1.7;font-size:13px">在 Excel 里选中名单（第一行是表头），复制后粘贴到下面；也可以选择 CSV 文件。能识别：姓名、性别、学号、班级、标签、职务、备注，只有「姓名」是必需的。' +
      (S.settings.hr
        ? '导入到班主任班时，还能识别生日、家长姓名、关系、家长电话、家庭结构、家庭备注、学习情况、性格、健康。'
        : '') +
      '</p>' +
      '<textarea class="form-control" id="impText" style="min-height:180px;font-family:var(--num);font-size:12.5px" placeholder="学号	姓名	性别&#10;250301	张三	男&#10;250302	李四	女" data-inp="imp-preview"></textarea>' +
      '<div class="d-flex align-items-center" style="gap:10px;margin-top:10px"><label class="btn btn-light btn-sm wb-clickable">' +
      ICON.up +
      '选择 CSV 文件<input type="file" accept=".csv,.txt" hidden data-chg="imp-file"></label><button class="btn btn-ghost btn-sm" data-act="imp-template">下载模板</button><span class="muted" id="impInfo" style="font-size:12.5px;margin-left:auto"></span></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="imp-go">导入</button>',
  });
};
function impParse() {
  var rows = parseTable($('#impText').value);
  if (rows.length < 2) return { rows: [], map: {} };
  var head = rows[0].map(function (h) {
      return h.replace(/[（(][^）)]*[）)]/g, '').replace(/[\s*：:]/g, '');
    }),
    map = {},
    used = {};
  [0, 1].forEach(function (pass) {
    head.forEach(function (hd, i) {
      if (used[i] || !hd) return;
      STU_COLS.forEach(function (c) {
        if (used[i] || map[c[0]] !== undefined) return;
        var hit = c[1].some(function (al) {
          return pass === 0 ? hd === al : hd.indexOf(al) === 0;
        });
        if (hit) {
          map[c[0]] = i;
          used[i] = 1;
        }
      });
    });
  });
  return { rows: rows.slice(1), map: map };
}
UI.inp['imp-preview'] = function () {
  var r = impParse(),
    info = $('#impInfo');
  if (!r.rows.length) {
    info.textContent = '';
    return;
  }
  if (r.map.name === undefined) {
    info.innerHTML = '<span class="dn">没找到「姓名」列，请确认第一行是表头</span>';
    return;
  }
  info.textContent = '识别到 ' + r.rows.length + ' 名学生，' + Object.keys(r.map).length + ' 列信息';
};
UI.chg['imp-file'] = function (el) {
  var f = el.files[0];
  if (!f) return;
  var rd = new FileReader();
  rd.onload = function () {
    $('#impText').value = rd.result;
    UI.inp['imp-preview']();
  };
  rd.readAsText(f, 'utf-8');
};
UI.act['imp-template'] = function () {
  downloadFile(
    '学生名单模板.csv',
    toCSV([
      ['学号', '姓名', '性别', '班级', '标签', '备注'],
      ['250301', '张三', '男', '', '课代表', ''],
    ]),
    'text/csv;charset=utf-8',
  );
};
UI.act['imp-go'] = function () {
  var r = impParse();
  if (r.map.name === undefined) {
    UI.toast('没有识别到「姓名」列');
    return;
  }
  var target = clsById($('#impCls').value),
    added = 0,
    skipped = 0,
    renum = 0,
    byName = {};
  S.classes.forEach(function (c) {
    byName[c.name.replace(/\s/g, '')] = c;
  });
  // 只拿导入前已有的同学判重：名单里两个同名的都会加进来；没带学号的同名行，班里已有几个就跳过几个（重复导入同一份名单不会翻倍）
  var before = {},
    left = {};
  S.classes.forEach(function (c) {
    before[c.id] = c.students.slice();
    left[c.id] = {};
    c.students.forEach(function (s) {
      left[c.id][s.name] = (left[c.id][s.name] || 0) + 1;
    });
  });
  r.rows.forEach(function (row) {
    function g(k) {
      return r.map[k] !== undefined ? (row[r.map[k]] || '').trim() : '';
    }
    var name = g('name').slice(0, 20);
    if (!name) return;
    var c = byName[g('cls').replace(/\s/g, '')] || target,
      no = g('no');
    if (
      no
        ? before[c.id].some(function (s) {
            return s.name === name && String(s.no) === no;
          })
        : left[c.id][name] > 0
    ) {
      if (!no) left[c.id][name]--;
      skipped++;
      return;
    }
    if (
      no &&
      c.students.some(function (s) {
        return String(s.no) === no;
      })
    ) {
      no = '';
      renum++;
    } // 学号已经有人用了：自动换一个，不和别人撞号
    var tags = g('tags')
      ? g('tags')
          .split(/[、,，;；\s]+/)
          .filter(Boolean)
      : [];
    var nx = {
      id: uid('stu'),
      name: name,
      gender: /女|f/i.test(g('gender')) ? 'F' : 'M',
      no: no || nextNoIn(c),
      tags: tags,
      note: g('note'),
      comments: [],
    };
    if (isHr(c.id)) {
      var bd = g('birthday')
          .replace(/[年月\/.]/g, '-')
          .replace(/日/g, ''),
        bp = bd.split('-');
      nx.birthday = bp.length === 3 && +bp[0] ? bp[0] + '-' + pad2(+bp[1]) + '-' + pad2(+bp[2]) : '';
      nx.role = g('role');
      nx.parents =
        g('p0name') || g('p0phone')
          ? [{ name: g('p0name'), rel: g('p0rel') || '家长', phone: g('p0phone'), job: '' }]
          : [];
      var fm = g('family');
      nx.family = FAMILY_TYPES.indexOf(fm) >= 0 ? fm : fm ? '其他' : '双亲家庭';
      nx.familyNote =
        FAMILY_TYPES.indexOf(fm) >= 0 || !fm
          ? g('familyNote')
          : [fm, g('familyNote')].filter(Boolean).join('；');
      nx.study = g('study');
      nx.personality = g('personality');
      nx.health = g('health');
    } else if (g('role'))
      g('role')
        .split(/[、,，;；\s]+/)
        .forEach(function (t) {
          if (t && nx.tags.indexOf(t) < 0) nx.tags.push(t);
        });
    putStudent(c, nx);
    added++;
  });
  save();
  UI.closeModal();
  refreshAfterChange();
  UI.toast(
    '导入 ' +
      added +
      ' 人' +
      (skipped ? '，跳过已在名单里的 ' + skipped + ' 人' : '') +
      (renum ? '，' + renum + ' 人学号和别人重复，已自动换号' : ''),
    renum ? 4000 : 0,
  );
};
UI.act['stu-export'] = function () {
  var rows = [
    [
      '班级',
      '学号',
      '姓名',
      '性别',
      '标签',
      '备注',
      '最近考试',
      '成绩',
      '班内名次',
      '作业上交率',
      '课堂积分',
    ],
  ];
  S.classes.forEach(function (c) {
    var lat = latestExam(c.id),
      ri = lat ? rankInfo(lat) : null;
    studentsOf(c.id).forEach(function (s) {
      var r = ri && ri.m[s.id],
        hs = hwStatsStu(s.id);
      rows.push([
        c.name,
        s.no,
        s.name,
        s.gender === 'F' ? '女' : '男',
        (s.tags || []).join('、'),
        s.note,
        lat ? lat.name : '',
        r ? r.total : '',
        r ? r.crank : '',
        hs.rate === null ? '' : Math.round(hs.rate * 100) + '%',
        pointsOf(s.id),
      ]);
    });
  });
  downloadFile('学生名单-' + todayStr() + '.csv', toCSV(rows), 'text/csv;charset=utf-8');
};

/* 添加 / 编辑学生时，同名提醒 */
function dupHintUpdate() {
  var box = $('#fDupHint');
  if (!box || !Stu.form) return;
  var name = ($('#fName').value || '').trim(),
    cid = $('#fCls') ? $('#fCls').value : '',
    me = Stu.form.id;
  var same = name
    ? allStudents().filter(function (s) {
        return s.name === name && s.id !== me;
      })
    : [];
  if (!same.length) {
    box.classList.add('hide');
    box.innerHTML = '';
    return;
  }
  var inCls = same.filter(function (s) {
      var c = clsOfStu(s.id);
      return c && c.id === cid;
    }),
    outCls = same.filter(function (s) {
      return inCls.indexOf(s) < 0;
    });
  var t = inCls.length
    ? '这个班已经有 ' +
      inCls
        .map(function (s) {
          return '<b>' + esc(s.name) + '</b>（学号 ' + esc(s.no || '未填') + '）';
        })
        .join('、') +
      '。两个人的档案、成绩、点评分开记录，靠学号区分，' +
      (($('#fNo').value || '').trim() ? '保存前确认学号不一样。' : '<b>请填一个学号</b>。')
    : esc(
        outCls
          .map(function (s) {
            return stuClsName(s.id);
          })
          .join('、'),
      ) +
      ' 也有一位 ' +
      esc(name) +
      '，两个人分开记录。';
  box.innerHTML = ICON.users + '<span>' + t + '</span>';
  box.classList.remove('hide');
}
UI.inp['f-name'] = dupHintUpdate;

export { openStudentForm, openStudent, shortExam, Stu, dupHintUpdate, drChart };
