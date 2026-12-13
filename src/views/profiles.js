import { records as collections } from '../stores/collections.js';
import { esc, $, $$, todayStr, fmtShort, fmtNum, fmtMD, round1, uid } from '../utils/common.js';
import { ICON, UI, stuAva } from '../components/shell.js';
import {
  FAMILY_TYPES,
  ROLES,
  isHr,
  age,
  RECORD_TYPES,
  ATT,
  hrTrend,
  hrFull,
  ownName,
  daysToBirthday,
  hrSubs,
  hrStats,
  hrVal,
  attStu,
  hrExams,
  isHrFull,
  hrRank,
} from '../stores/homeroom.js';
import { Stu, dupHintUpdate, openStudent, shortExam, drChart } from './students.js';
import { clsOfStu, deskLayout, seatAssign, stuNmH, pointsOf } from '../stores/classes.js';
import { seatName } from './classroom.js';
import { clsColor } from '../stores/schema.js';
import { KW_TALK, KW_VISIT, kwLogLabels, kwLogFull } from '../stores/handbook.js';
import { KB } from './knowledge-state.js';
import { kwDraw } from './handbook.js';
import { S, save } from '../stores/session.js';
import { hwStatsStu, stuTrend, exFull, rankInfo } from '../stores/teaching.js';
import { CH } from '../components/charts.js';
/* =========================================================
   班主任班的学生档案 · 表单里的档案字段（生日、职务、家庭、联系人、学习与健康）、
   档案抽屉的概览 / 档案 / 全科成绩 / 成长记录
   ========================================================= */

/* ---------- 表单：班主任班才显示的档案字段 ---------- */
function hrFormHTML(d) {
  var ps = (d.parents || []).slice();
  while (ps.length < 2) ps.push({ name: '', rel: ps.length ? '父亲' : '母亲', phone: '', job: '' });
  function pf(i) {
    var p = ps[i];
    return (
      '<div class="row3" style="grid-template-columns:1.1fr .8fr 1.2fr 1fr"><div class="field"><label>' +
      (i === 0 ? '主要联系人' : '其他联系人') +
      '</label><input class="form-control" id="fP' +
      i +
      'n" value="' +
      esc(p.name) +
      '" placeholder="姓名"></div>' +
      '<div class="field"><label>关系</label><input class="form-control" id="fP' +
      i +
      'r" value="' +
      esc(p.rel) +
      '" list="relList"></div>' +
      '<div class="field"><label>电话</label><input class="form-control num" id="fP' +
      i +
      'p" value="' +
      esc(p.phone) +
      '" inputmode="tel"></div>' +
      '<div class="field"><label>职业</label><input class="form-control" id="fP' +
      i +
      'j" value="' +
      esc(p.job || '') +
      '"></div></div>'
    );
  }
  return (
    '<div class="hr-form-head d-flex align-items-center gap-2 fw-bold">' +
    ICON.flag +
    '班主任班档案<span class="muted">只有班主任班的同学需要填，写评语、家长沟通时 AI 会参考</span></div>' +
    '<div class="row3"><div class="field"><label>生日</label><input class="form-control" type="date" id="fBday" value="' +
    esc(d.birthday || '') +
    '"></div>' +
    '<div class="field"><label>职务</label><input class="form-control" id="fRole" value="' +
    esc(d.role || '') +
    '" list="roleList" placeholder="如：班长、数学课代表"></div>' +
    '<div class="field"><label>住宿</label><div class="seg light" id="fBoard"><button type="button" class="' +
    (!d.boarding ? 'on' : '') +
    '" data-act="f-board" data-v="0">走读</button><button type="button" class="' +
    (d.boarding ? 'on' : '') +
    '" data-act="f-board" data-v="1">住校</button></div></div></div>' +
    '<div class="row2"><div class="field"><label>家庭结构</label><select class="form-select" id="fFam">' +
    FAMILY_TYPES.map(function (t) {
      return '<option' + ((d.family || '双亲家庭') === t ? ' selected' : '') + '>' + t + '</option>';
    }).join('') +
    '</select></div><div></div></div>' +
    pf(0) +
    pf(1) +
    '<div class="field"><label>家庭备注</label><textarea class="form-control" id="fFamNote" maxlength="500" placeholder="家庭氛围、监护人、沟通习惯等">' +
    esc(d.familyNote || '') +
    '</textarea></div>' +
    '<div class="field"><label>学习情况</label><textarea class="form-control" id="fStudy" maxlength="500" placeholder="学习习惯、优势和薄弱学科、课堂表现">' +
    esc(d.study || '') +
    '</textarea></div>' +
    '<div class="row2"><div class="field"><label>性格与特长</label><textarea class="form-control" id="fPers" maxlength="300">' +
    esc(d.personality || '') +
    '</textarea></div>' +
    '<div class="field"><label>健康情况</label><textarea class="form-control" id="fHealth" maxlength="300" placeholder="过敏、视力、病史、体育课注意事项">' +
    esc(d.health || '') +
    '</textarea></div></div>' +
    '<datalist id="roleList">' +
    ROLES.map(function (r) {
      return '<option value="' + r + '">';
    }).join('') +
    '</datalist>' +
    '<datalist id="relList"><option value="母亲"><option value="父亲"><option value="祖母"><option value="祖父"><option value="外祖母"><option value="外祖父"><option value="其他监护人"></datalist>'
  );
}
function hrReadForm(d) {
  if (!$('#fBday')) return;
  d.birthday = $('#fBday').value;
  d.role = $('#fRole').value.trim();
  d.family = $('#fFam').value;
  d.familyNote = $('#fFamNote').value.trim();
  d.study = $('#fStudy').value.trim();
  d.personality = $('#fPers').value.trim();
  d.health = $('#fHealth').value.trim();
  d.parents = [0, 1]
    .map(function (i) {
      return {
        name: $('#fP' + i + 'n').value.trim(),
        rel: $('#fP' + i + 'r').value.trim(),
        phone: $('#fP' + i + 'p').value.trim(),
        job: $('#fP' + i + 'j').value.trim(),
      };
    })
    .filter(function (p) {
      return p.name || p.phone;
    });
  if (!Array.isArray(d.tags)) d.tags = [];
  if (d.boarding && d.tags.indexOf('住校') < 0) d.tags.push('住校');
  if (!d.boarding)
    d.tags = d.tags.filter(function (t) {
      return t !== '住校';
    });
}
UI.act['f-board'] = function (el) {
  Stu.form.boarding = el.getAttribute('data-v') === '1';
  $$('#fBoard button').forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.chg['f-cls'] = function (el) {
  var box = $('#fHrBox');
  if (box) box.classList.toggle('hide', !isHr(el.value));
  var m = $('#modalHost .modal');
  if (m) m.classList.toggle('wide', isHr(el.value));
  if (typeof dupHintUpdate === 'function') dupHintUpdate();
};

/* ---------- 抽屉：班主任班同学 ---------- */
var HR_TABS = [
  ['overview', '概览'],
  ['profile', '档案'],
  ['scores', '成绩'],
  ['hw', '作业'],
  ['points', '课堂表现'],
  ['records', '成长记录'],
  ['comments', '评语'],
];
function stuSeatText(st) {
  var c = clsOfStu(st.id);
  if (!c) return '';
  var lay = deskLayout(c.layout, c.students.length),
    k = seatAssign(c, lay).of[st.id];
  return k ? seatName(k) : '未排座';
}
function hrHeroHTML(st) {
  var c = clsOfStu(st.id),
    ag = age(st);
  return (
    '<div class="dr-hero d-flex align-items-center">' +
    stuAva(st, 84) +
    '<div class="wb-min-w-0"><div class="dr-name d-flex align-items-center">' +
    stuNmH(st) +
    (st.role ? '<span class="badge gray wb-text-xs">' + esc(st.role) + '</span>' : '') +
    '</div>' +
    '<div class="dr-meta"><span class="ctag" style="margin-right:6px"><i class="cdot" style="background:' +
    clsColor(c) +
    '"></i>' +
    esc(c.name) +
    '<i class="hr-flag fw-bold" style="margin-left:4px">班</i></span>' +
    esc(st.no || '') +
    ' · ' +
    (st.gender === 'F' ? '女' : '男') +
    (ag !== null ? ' · ' + ag + ' 岁' : '') +
    ' · ' +
    stuSeatText(st) +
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
    '<div class="dr-tools d-flex"><button class="btn btn-sm btn-light" data-act="ai-tpl" data-tpl="hr-comment1" data-sid="' +
    st.id +
    '">' +
    ICON.spark +
    'AI 写评语</button><button class="btn btn-sm btn-light" data-act="ai-tpl" data-tpl="hr-parent" data-sid="' +
    st.id +
    '">家长沟通</button><button class="btn btn-sm btn-primary" data-act="stu-edit" data-sid="' +
    st.id +
    '">编辑档案</button><button class="modal-x ms-auto d-grid" data-act="drawer-close" aria-label="关闭">' +
    ICON.x +
    '</button></div></div>'
  );
}
/* 一条成长记录。del：档案的「成长记录」页里，写全了的谈话、家访把各栏都列出来，可以补全、编辑、删除；别处只显示两行 */
function recHTML(r, del) {
  var log = r.type === KW_TALK || r.type === KW_VISIT,
    L = log ? kwLogLabels(r.type) : null,
    visit = r.type === KW_VISIT;
  var meta = log
    ? [visit ? r.way : r.place, visit && r.whom ? '对象：' + r.whom : ''].filter(Boolean).join(' · ')
    : '';
  var h =
    '<div class="tl-item t-' +
    esc(r.type) +
    '"><div class="tl-top d-flex gap-2 align-items-center"><span class="num">' +
    esc(r.date) +
    '</span><span class="badge gray">' +
    esc(r.type) +
    '</span>' +
    (meta && del ? '<span>' + esc(meta) + '</span>' : '') +
    (del
      ? (log
          ? '<button class="tl-edit ms-auto" data-act="kw-log-edit" data-id="' +
            r.id +
            '">' +
            (kwLogFull(r) ? '编辑' : '补全') +
            '</button>'
          : '') +
        '<button class="del" data-act="rec-del" data-id="' +
        r.id +
        '" data-sid="' +
        r.sid +
        '">删除</button>'
      : '') +
    '</div>';
  if (!del)
    return (
      h +
      '<div class="tl-txt clamp">' +
      (r.topic ? '<b>' + esc(r.topic) + '</b>　' : '') +
      esc(r.text) +
      '</div></div>'
    );
  if (r.topic) h += '<div class="tl-topic fw-semibold">' + esc(r.topic) + '</div>';
  h += '<div class="tl-txt">' + esc(r.text).replace(/\n/g, '<br>') + '</div>';
  if (log && (r.fb || r.next))
    h +=
      '<dl class="tl-dl d-grid">' +
      (r.fb ? '<dt>' + L.fb + '</dt><dd>' + esc(r.fb).replace(/\n/g, '<br>') + '</dd>' : '') +
      (r.next ? '<dt>' + L.next + '</dt><dd>' + esc(r.next).replace(/\n/g, '<br>') + '</dd>' : '') +
      '</dl>';
  return h + '</div>';
}
/* 档案抽屉开着的时候改了成长记录：抽屉重画；后面要是工作手册，也跟着重画 */
function recChanged(sid) {
  openStudent(sid, 'records');
  if (UI.page === 'kb' && KB.view === 'work') kwDraw();
}
/* 「成长记录」这一页：记一条、时间线；班主任班多一块考勤。别的班的同学也有这一页（任课老师的谈话也记在这里） */
function recTabHTML(st, hr) {
  var h =
    '<div class="card mt-3"><div class="card-title mb-2">新增记录</div><div class="row3" style="grid-template-columns:120px 150px 1fr"><div class="field"><label>类型</label><select class="form-select" id="recType">' +
    RECORD_TYPES.map(function (t) {
      return '<option>' + t + '</option>';
    }).join('') +
    '</select></div>' +
    '<div class="field"><label>日期</label><input class="form-control" type="date" id="recDate" value="' +
    todayStr() +
    '"></div><div class="field"><label>内容</label><input class="form-control" id="recText" placeholder="例如：主动帮同学讲题，课上表扬" data-key="rec-add"></div></div>' +
    '<div class="rec-add-f d-flex align-items-center gap-2 flex-wrap"><span class="muted">要写完整的：</span><button class="btn btn-light btn-sm" data-act="kw-log-new" data-t="talk" data-sid="' +
    st.id +
    '" data-from="stu">' +
    ICON.chat +
    '谈心谈话记录</button><button class="btn btn-light btn-sm" data-act="kw-log-new" data-t="visit" data-sid="' +
    st.id +
    '" data-from="stu">' +
    ICON.home +
    '家访记录</button><span class="grow"></span><button class="btn btn-primary btn-sm" data-act="rec-add" data-sid="' +
    st.id +
    '">添加记录</button></div></div>';
  var recs = S.records
    .filter(function (r) {
      return r.sid === st.id;
    })
    .sort(function (a, b) {
      return a.date < b.date ? 1 : -1;
    });
  h +=
    '<div class="card mt-3"><div class="card-title mb-2">成长时间线</div>' +
    (recs.length
      ? '<div class="timeline">' +
        recs
          .map(function (r) {
            return recHTML(r, true);
          })
          .join('') +
        '</div>'
      : '<div class="empty">' +
        (hr
          ? '还没有记录。谈话、家访、获奖都可以记在这里，写期末评语时 AI 会参考。'
          : '还没有记录。和这位同学谈过话、和家长沟通过，都可以记在这里。') +
        '</div>') +
    (recs.some(function (r) {
      return r.type === KW_TALK || r.type === KW_VISIT;
    })
      ? '<div class="muted" style="font-size:12.5px;margin-top:6px">谈话和家访的记录，在「知识库 → 工作手册」里可以按班汇总、看还有谁没谈过，打印成记录表。</div>'
      : '') +
    '</div>';
  if (!hr) return h;
  var days = Object.keys(S.attendance)
    .filter(function (k) {
      return S.attendance[k][st.id];
    })
    .sort()
    .reverse();
  if (days.length)
    h +=
      '<div class="card mt-3"><div class="card-title mb-2">考勤记录</div><div class="tags">' +
      days
        .slice(0, 30)
        .map(function (k) {
          var v = S.attendance[k][st.id];
          return '<span class="badge ' + ATT[v].tone + '">' + fmtShort(k) + ' ' + ATT[v].t + '</span>';
        })
        .join('') +
      '</div></div>';
  return h;
}
/* 返回 true 表示这个标签页由班主任档案画好了 */
function hrDrawerTab(st, b) {
  var h = '',
    tab = Stu.tab,
    trend = hrTrend(st.id);
  if (tab === 'overview') {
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
    var ch = cur && prv ? prv.rank - cur.rank : null,
      pts = pointsOf(st.id),
      hs = hwStatsStu(st.id);
    var mk = todayStr().slice(0, 7),
      n = { leave: 0, absent: 0, late: 0 };
    Object.keys(S.attendance).forEach(function (k) {
      if (k.indexOf(mk) === 0) {
        var v = S.attendance[k][st.id];
        if (v) n[v]++;
      }
    });
    var mine = stuTrend(st.id)
      .filter(function (t) {
        return t.total !== null;
      })
      .pop();
    h +=
      '<div class="kpis" style="grid-template-columns:repeat(5,1fr)"><div class="kpi"><div class="k">' +
      (cur ? esc(shortExam(cur.ex.name)) + ' 总分' : '全科总分') +
      '</div><div class="v">' +
      (cur ? fmtNum(cur.total, 1) : '—') +
      '<small>' +
      (cur ? '/ ' + hrFull(cur.ex) : '') +
      '</small></div><div class="d">' +
      (cur
        ? '班级第 ' +
          cur.rank +
          ' 名 ' +
          (ch
            ? '<span class="' + (ch > 0 ? 'up' : 'dn') + '">' + (ch > 0 ? '↑' + ch : '↓' + -ch) + '</span>'
            : '')
        : '<span class="muted">还没有全科成绩</span>') +
      '</div></div>' +
      '<div class="kpi"><div class="k">' +
      esc(ownName()) +
      '</div><div class="v">' +
      (mine ? fmtNum(mine.total, 1) : '—') +
      '<small>' +
      (mine ? '/ ' + exFull(mine.ex) : '') +
      '</small></div><div class="d muted">' +
      (mine ? esc(shortExam(mine.ex.name)) + ' · 班内第 ' + mine.crank + ' 名' : '暂无成绩') +
      '</div></div>' +
      '<div class="kpi"><div class="k">本月考勤</div><div class="v">' +
      (n.leave + n.absent + n.late === 0 ? '全勤' : n.leave + n.absent + '<small>天未到</small>') +
      '</div><div class="d muted">请假 ' +
      n.leave +
      ' · 缺勤 ' +
      n.absent +
      ' · 迟到 ' +
      n.late +
      '</div></div>' +
      '<div class="kpi"><div class="k">积分 · 作业</div><div class="v">' +
      (pts > 0 ? '+' : '') +
      pts +
      '</div><div class="d muted">作业上交 ' +
      (hs.rate === null ? '—' : Math.round(hs.rate * 100) + '%') +
      '</div></div>' +
      '<div class="kpi"><div class="k">生日</div><div class="v" style="font-size:19px">' +
      (st.birthday ? fmtMD(st.birthday) : '—') +
      '</div><div class="d muted">' +
      (daysToBirthday(st) === null
        ? '未填写'
        : daysToBirthday(st) === 0
          ? '就是今天'
          : daysToBirthday(st) + ' 天后') +
      '</div></div></div>';
    if (trend.length) {
      var le = cur ? cur.ex : trend[trend.length - 1].ex;
      h +=
        '<div class="grid2"><div class="card"><div class="card-title">总分得分率</div><div class="panel-sub">全科 · 和班级平均对比</div>' +
        drChart(function (w) {
          return CH.lines(
            [
              {
                name: st.name,
                color: CH.C.s1,
                values: trend.map(function (t) {
                  return t.rate === null ? null : t.rate * 100;
                }),
              },
              {
                name: '班级平均',
                color: CH.C.base,
                values: trend.map(function (t) {
                  return t.clsRate === undefined ? null : t.clsRate * 100;
                }),
                width: 1.6,
                dot: 3,
              },
            ],
            trend.map(function (t) {
              return shortExam(t.ex.name);
            }),
            w,
            {
              h: 210,
              min: 30,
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
        '"></i>班级平均</span></div></div>';
      h +=
        '<div class="card"><div class="card-title">学科画像</div><div class="panel-sub">' +
        esc(le.name) +
        ' 各科得分率</div>' +
        drChart(function (w) {
          var subs = hrSubs(le),
            st2 = hrStats(le);
          return CH.radar(
            subs.map(function (s) {
              return s.name;
            }),
            [
              {
                name: '班级平均',
                color: CH.C.base,
                values: st2.subs.map(function (x) {
                  return x.rate || 0;
                }),
                fill: false,
              },
              {
                name: st.name,
                color: CH.C.s1,
                values: subs.map(function (s) {
                  var v = hrVal(le, st.id, s);
                  return typeof v === 'number' ? v / s.full : 0;
                }),
              },
            ],
            w,
            { h: 210 },
          );
        }) +
        '<div class="legend"><span><i style="background:' +
        CH.C.s1 +
        '"></i>' +
        stuNmH(st) +
        '</span><span><i style="background:' +
        CH.C.base +
        '"></i>班级平均</span></div></div></div>';
    }
    h +=
      '<div class="card mt-3"><div class="info-grid d-grid">' +
      '<div class="k">学习情况</div><div>' +
      (esc(st.study) || '<span class="muted">未填写</span>') +
      '</div>' +
      '<div class="k">性格特长</div><div>' +
      (esc(st.personality) || '<span class="muted">未填写</span>') +
      '</div>' +
      '<div class="k">家庭情况</div><div>' +
      (esc([st.family, st.familyNote].filter(Boolean).join(' · ')) || '<span class="muted">未填写</span>') +
      '</div>' +
      (st.health ? '<div class="k">健康</div><div>' + esc(st.health) + '</div>' : '') +
      (st.note ? '<div class="k">老师备注</div><div>' + esc(st.note) + '</div>' : '') +
      '</div></div>';
    var recent = S.records
      .filter(function (r) {
        return r.sid === st.id;
      })
      .sort(function (a, b) {
        return a.date < b.date ? 1 : -1;
      })
      .slice(0, 3);
    if (recent.length)
      h +=
        '<div class="card mt-3"><div class="card-title mb-2">最近记录</div><div class="timeline">' +
        recent
          .map(function (r) {
            return recHTML(r);
          })
          .join('') +
        '</div></div>';
  } else if (tab === 'profile') {
    var ps = st.parents || [],
      at = attStu(st.id);
    h +=
      '<div class="card mt-3"><div class="card-title mb-2">基本信息</div><div class="info-grid d-grid">' +
      '<div class="k">姓名</div><div>' +
      stuNmH(st) +
      '</div><div class="k">学号</div><div class="num">' +
      esc(st.no || '—') +
      '</div>' +
      '<div class="k">性别</div><div>' +
      (st.gender === 'F' ? '女' : '男') +
      '</div><div class="k">生日</div><div>' +
      (esc(st.birthday) || '—') +
      '</div>' +
      '<div class="k">职务</div><div>' +
      (esc(st.role) || '—') +
      '</div><div class="k">座位</div><div>' +
      stuSeatText(st) +
      '</div>' +
      '<div class="k">住宿</div><div>' +
      (st.boarding ? '住校' : '走读') +
      '</div><div class="k">本学期考勤</div><div>请假 ' +
      at.leave +
      ' 天 · 缺勤 ' +
      at.absent +
      ' 天 · 迟到 ' +
      at.late +
      ' 次</div></div></div>' +
      '<div class="card mt-3"><div class="card-title mb-2">家庭与联系人</div><div class="info-grid d-grid"><div class="k">家庭结构</div><div>' +
      esc(st.family || '—') +
      '</div>' +
      ps
        .map(function (p, i) {
          return (
            '<div class="k">' +
            (i === 0 ? '主要联系人' : '其他联系人') +
            '</div><div>' +
            esc(p.name) +
            ' <span class="muted">' +
            esc(p.rel) +
            (p.job ? ' · ' + esc(p.job) : '') +
            '</span> <span class="num">' +
            esc(p.phone) +
            '</span>' +
            (p.phone
              ? ' <button class="btn btn-xs btn-ghost" data-act="copy-txt" data-t="' +
                esc(p.phone) +
                '">' +
                ICON.copy +
                '</button>'
              : '') +
            '</div>'
          );
        })
        .join('') +
      '<div class="k">家庭备注</div><div>' +
      (esc(st.familyNote) || '—') +
      '</div></div></div>' +
      '<div class="card mt-3"><div class="card-title mb-2">学习与成长</div><div class="info-grid d-grid">' +
      '<div class="k">学习情况</div><div>' +
      (esc(st.study) || '—') +
      '</div><div class="k">性格特长</div><div>' +
      (esc(st.personality) || '—') +
      '</div>' +
      '<div class="k">健康情况</div><div>' +
      (esc(st.health) || '—') +
      '</div><div class="k">老师备注</div><div>' +
      (esc(st.note) || '—') +
      '</div></div></div>' +
      '<div class="text-end" style="margin-top:14px"><button class="btn btn-primary" data-act="stu-edit" data-sid="' +
      st.id +
      '">' +
      ICON.edit +
      '编辑档案</button></div>';
  } else if (tab === 'scores') {
    var exs = hrExams();
    if (!exs.length) h += '<div class="empty">还没有考试成绩</div>';
    else {
      var names = [];
      exs.forEach(function (e) {
        hrSubs(e).forEach(function (s) {
          if (names.indexOf(s.name) < 0) names.push(s.name);
        });
      });
      h +=
        '<div class="tbl-wrap mt-3"><table class="table table-hover"><thead><tr><th>考试</th>' +
        names
          .map(function (s) {
            return '<th class="c">' + esc(s) + '</th>';
          })
          .join('') +
        '<th class="c">总分</th><th class="c">班级名次</th></tr></thead><tbody>';
      exs
        .slice()
        .reverse()
        .forEach(function (e) {
          var subs = hrSubs(e),
            full = isHrFull(e),
            rk = full ? hrRank(e).m[st.id] : rankInfo(e).m[st.id],
            thr = S.settings.thr.pass / 100;
          h +=
            '<tr><td><b class="fw-semibold">' +
            esc(e.name) +
            '</b><br><span class="muted num wb-text-xs">' +
            esc(e.date) +
            (full ? '' : ' · 只考' + esc(ownName())) +
            '</span></td>' +
            names
              .map(function (nm) {
                var sb = subs.filter(function (x) {
                  return x.name === nm;
                })[0];
                if (!sb) return '<td class="c muted">—</td>';
                var v = hrVal(e, st.id, sb);
                if (v === null) return '<td class="c"><span class="badge amber">缺考</span></td>';
                if (typeof v !== 'number') return '<td class="c muted">—</td>';
                return '<td class="c num' + (v < sb.full * thr ? ' dn' : '') + '">' + fmtNum(v, 1) + '</td>';
              })
              .join('') +
            '<td class="c num"><b>' +
            (rk ? fmtNum(rk.total, 1) : '—') +
            '</b></td><td class="c num">' +
            (rk ? (full ? rk.rank : rk.crank) : '—') +
            '</td></tr>';
        });
      h +=
        '</tbody></table></div><div class="muted mt-2" style="font-size:12px">红色为不及格（低于满分的 ' +
        S.settings.thr.pass +
        '%）；只考' +
        esc(ownName()) +
        '的小测，名次按' +
        esc(ownName()) +
        '算</div>';
      if (trend.length > 1)
        h +=
          '<div class="card mt-3"><div class="card-title">全科名次变化</div><div class="panel-sub">越靠上名次越前</div>' +
          drChart(function (w) {
            var n = Math.max.apply(
              null,
              trend
                .map(function (t) {
                  return t.n || 1;
                })
                .concat([2]),
            );
            return CH.lines(
              [
                {
                  name: '名次',
                  color: CH.C.s1,
                  values: trend.map(function (t) {
                    return t.rank === null ? null : n - t.rank + 1;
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
          }) +
          '</div>';
    }
  } else if (tab === 'records') {
    h += recTabHTML(st, true);
  } else return false;
  b.innerHTML = h;
  return true;
}
UI.act['rec-add'] = function (el) {
  var sid = el.getAttribute('data-sid') || UI.drawerSid,
    t = $('#recText').value.trim();
  if (!t) {
    $('#recText').focus();
    return;
  }
  collections.records.add({
    id: uid('r'),
    sid: sid,
    type: $('#recType').value,
    text: t,
    date: $('#recDate').value || todayStr(),
  });
  save();
  recChanged(sid);
  UI.toast('已记录');
};
UI.key['rec-add'] = function (el, e) {
  if (e.key === 'Enter' && !e.isComposing)
    UI.act['rec-add']({
      getAttribute: function () {
        return UI.drawerSid;
      },
    });
};
UI.act['rec-del'] = function (el) {
  collections.records.removeWhere((r) => r.id === el.getAttribute('data-id'));
  save();
  recChanged(el.getAttribute('data-sid'));
};

export { hrFormHTML, hrReadForm, HR_TABS, hrHeroHTML, hrDrawerTab, recTabHTML, recChanged };
