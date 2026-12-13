import { S } from '../stores/session.js';
import { round1, fmtNum, esc, pct, fmtShort, $, sum } from '../utils/common.js';
import { exStats, multiPart, thrLine, rankInfo, examsSorted, examById, exFull } from '../stores/teaching.js';
import { clsById, stuById, stuNmH, stuClsName, studentsOf, byNo } from '../stores/classes.js';
import {
  hrFullExams,
  hrStats,
  hrCls,
  ownName,
  isHr,
  hrMulti,
  hrPrev,
  hrSubs,
  exOwn,
  isHrFull,
  hrFailCount,
  hrRank,
  hrFull,
  hrVal,
} from '../stores/homeroom.js';
import { UI, ICON, stuAva } from '../components/shell.js';
import { ART } from '../components/art.js';
import { clsColor } from '../stores/schema.js';
import { Sc } from './scores.js';
import { shortExam } from './students.js';
import { CH } from '../components/charts.js';
/* =========================================================
   成绩分析：分成两块，互不混在一起
   · 班主任班（全科）：各科 + 总分，只看班主任班
   · 我教的科目（单科）：只看自己教的那一科，平行班对比（班主任班也在里面，只算这一科）
   每块先看「总览」（所有考试一张表、趋势、每位同学的历次成绩、需要关注），点某次考试再看这一次的详细分析
   ========================================================= */
var An = { scope: '', exam: '', cmp: null, cid: '', mat: '' };

function heatBg(rate) {
  if (rate === null || rate === undefined) return '';
  var p = S.settings.thr;
  if (rate * 100 >= p.good) return 'background:#dcebfd';
  if (rate * 100 >= (p.pass + p.good) / 2) return 'background:#eef5fe';
  if (rate * 100 >= p.pass) return '';
  if (rate * 100 >= p.low) return 'background:#fdf3df';
  return 'background:#fdecea';
}
function deltaHTML(cur, prev, isPct, label) {
  if (prev === undefined || prev === null || cur === undefined || cur === null)
    return '<div class="d muted">—</div>';
  var v = cur - prev;
  if (Math.abs(v) < 1e-9) return '<div class="d muted">与上次持平</div>';
  return (
    '<div class="d ' +
    (v > 0 ? 'up' : 'dn') +
    '">' +
    (v > 0 ? '↑ ' : '↓ ') +
    (isPct ? round1(Math.abs(v) * 100) + ' 个百分点' : fmtNum(Math.abs(v), 1)) +
    (label ? ' <span class="muted">较' + esc(label) + '</span>' : '') +
    '</div>'
  );
}
function lowDelta(cur, prev) {
  if (prev === null || prev === undefined || cur === undefined) return '<div class="d muted">—</div>';
  var v = cur - prev;
  if (Math.abs(v) < 1e-9) return '<div class="d muted">与上次持平</div>';
  return (
    '<div class="d ' +
    (v < 0 ? 'up' : 'dn') +
    '">' +
    (v < 0 ? '↓ ' : '↑ ') +
    round1(Math.abs(v) * 100) +
    ' 个百分点</div>'
  );
}
function insights(ex, cx, cid) {
  var es = exStats(ex, cid || undefined),
    out = [],
    full = es.full;
  if (!es.n) return out;
  var cs = cx ? exStats(cx, cid || undefined) : null;
  out.push(
    '平均分 <b>' +
      fmtNum(es.avg, 1) +
      '</b>（得分率 ' +
      pct(es.rate) +
      '），及格率 ' +
      pct(es.pass) +
      '，优秀率 ' +
      pct(es.good) +
      (cs && cs.n
        ? '；得分率较「' +
          esc(cx.name) +
          '」' +
          (es.rate >= cs.rate
            ? '<span class="up">提高 ' + round1((es.rate - cs.rate) * 100) + '</span>'
            : '<span class="dn">下降 ' + round1((cs.rate - es.rate) * 100) + '</span>') +
          ' 个百分点'
        : '') +
      '。',
  );
  if (!cid && ex.cids.length > 1) {
    var list = ex.cids
      .map(function (c) {
        return { c: clsById(c), s: exStats(ex, c) };
      })
      .filter(function (x) {
        return x.c && x.s.n;
      })
      .sort(function (a, b) {
        return b.s.avg - a.s.avg;
      });
    if (list.length > 1)
      out.push(
        '平行班里 <b>' +
          esc(list[0].c.name) +
          '</b> 平均分最高（' +
          fmtNum(list[0].s.avg, 1) +
          '），<b>' +
          esc(list[list.length - 1].c.name) +
          '</b> 最低（' +
          fmtNum(list[list.length - 1].s.avg, 1) +
          '），相差 ' +
          fmtNum(list[0].s.avg - list[list.length - 1].s.avg, 1) +
          ' 分。',
      );
  }
  if (multiPart(ex)) {
    var ps = es.parts
      .filter(function (p) {
        return p.rate !== null;
      })
      .sort(function (a, b) {
        return a.rate - b.rate;
      });
    if (ps.length) {
      var weak = ps[0],
        txt = '得分率最低的是 <b>' + esc(weak.name) + '</b>（' + pct(weak.rate) + '）';
      if (!cid && ex.cids.length > 1) {
        var gap = null;
        ex.cids.forEach(function (c) {
          var s = exStats(ex, c),
            p = s.parts.filter(function (q) {
              return q.name === weak.name;
            })[0];
          if (p && p.rate !== null) {
            var d = p.rate - weak.rate;
            if (!gap || d < gap.d) gap = { c: clsById(c), d: d };
          }
        });
        if (gap && gap.d < -0.03)
          txt += '，其中 ' + esc(gap.c.name) + ' 比整体再低 ' + round1(-gap.d * 100) + ' 个百分点';
      }
      out.push(txt + '，讲评课可以重点放在这里。');
    }
  }
  var pl = thrLine(full, 'pass'),
    gl = thrLine(full, 'good'),
    band = full * 0.05;
  var nearPass = es.rows.filter(function (r) {
      return r.total < pl && r.total >= pl - band;
    }).length,
    nearGood = es.rows.filter(function (r) {
      return r.total < gl && r.total >= gl - band;
    }).length;
  if (nearPass || nearGood)
    out.push(
      '临界生：差 ' +
        fmtNum(band, 0) +
        ' 分以内就及格的有 <b>' +
        nearPass +
        '</b> 人，差 ' +
        fmtNum(band, 0) +
        ' 分以内就优秀的有 <b>' +
        nearGood +
        '</b> 人，是最容易提分的一批。',
    );
  if (cx) {
    var b = rankInfo(cx),
      best = null;
    es.rows.forEach(function (r) {
      var y = b.m[r.sid];
      if (y && y.cid === r.cid) {
        var d = y.crank - r.crank;
        if (!best || d > best.d) best = { s: stuById(r.sid), d: d };
      }
    });
    if (best && best.d >= 5)
      out.push(
        '进步最大：<b>' +
          stuNmH(best.s) +
          '</b>' +
          (cid ? '' : '（' + esc(stuClsName(best.s.id)) + '）') +
          '，班内名次上升 ' +
          best.d +
          ' 名，值得当面表扬。',
      );
  }
  if (es.absent) out.push('有 ' + es.absent + ' 人缺考，没有计入统计。');
  return out;
}

/* ---------- 两块的考试清单 ---------- */
function anList(scope) {
  return scope === 'hr' ? hrFullExams() : examsSorted(An.cid || undefined);
}
function anHas(scope, e) {
  return scope === 'hr' ? hrStats(e).n > 0 : exStats(e, An.cid || undefined).n > 0;
}
function anStat(scope, e) {
  return scope === 'hr' ? hrStats(e) : exStats(e, An.cid || undefined);
}
function anPrev(scope, ex) {
  // 往前找最近一次有成绩的考试
  var l = anList(scope),
    i = l.indexOf(ex);
  for (var k = i - 1; k >= 0; k--) if (anHas(scope, l[k])) return l[k];
  return null;
}
function anDefaultScope() {
  var hc = hrCls();
  if (!hc) return 'own';
  if (
    hrFullExams().some(function (e) {
      return hrStats(e).n;
    })
  )
    return 'hr';
  return examsSorted().length ? 'own' : 'hr';
}

UI.register('analysis', {
  render: function (main) {
    var hc = hrCls();
    if (!S.exams.length) {
      main.innerHTML =
        '<div class="page scroll"><div class="page-head"><h1 class="page-title">成绩分析</h1></div><div class="card"><div class="empty">' +
        ART.teacherAvatar(S.settings.teacher, 72, false) +
        '录入至少一场考试后，这里会自动生成分析。<div class="mt-3"><button class="btn btn-primary" data-act="go" data-page="scores">去录入成绩</button></div></div></div></div>';
      return;
    }
    if (An.scope === 'hr' && !hc) An.scope = '';
    if (!An.scope) An.scope = anDefaultScope();
    if (An.cid && (!clsById(An.cid) || An.scope === 'hr')) An.cid = '';
    var scope = An.scope,
      list = anList(scope),
      ex = An.exam ? examById(An.exam) : null;
    if (ex && list.indexOf(ex) < 0) {
      ex = null;
      An.exam = '';
    }
    var data = list.filter(function (e) {
      return anHas(scope, e);
    });
    var h =
      '<div class="page scroll an-page">' +
      anHeadHTML(ex, data) +
      anScopeHTML() +
      (scope === 'own' ? anClsChips() : '') +
      anStripHTML(list, ex);
    if (!data.length)
      h +=
        '<div class="card"><div class="empty">' +
        (scope === 'hr'
          ? esc(hc.name) + '还没有录入各科成绩的考试。新建考试时选上班主任班、勾选其他科目，录完这里就有了。'
          : '这里还没有' + esc(ownName()) + '成绩') +
        '<div class="mt-3"><button class="btn btn-primary" data-act="go" data-page="scores">去录入成绩</button></div></div></div>';
    else if (!ex) h += scope === 'hr' ? hrOverviewHTML(data) : ownOverviewHTML(data);
    else if (!anHas(scope, ex))
      h +=
        '<div class="card"><div class="empty">「' +
        esc(ex.name) +
        '」' +
        (scope === 'hr' ? esc(hc.name) : An.cid ? esc(clsById(An.cid).name) : '') +
        '还没有录入成绩<div class="mt-3"><button class="btn btn-primary" data-act="an-entry" data-exam="' +
        ex.id +
        '">去录入这场考试</button></div></div></div>';
    else h += scope === 'hr' ? hrDetailHTML(ex) : ownDetailHTML(ex, An.cid || undefined);
    main.innerHTML = h + '</div>';
  },
});
function anHeadHTML(ex, data) {
  var hc = hrCls(),
    scope = An.scope,
    desc;
  if (scope === 'hr') desc = esc(hc.name) + ' · 班主任班，看各科成绩和总分';
  else
    desc =
      esc(ownName()) +
      ' · ' +
      (An.cid ? esc(clsById(An.cid).name) : '我教的 ' + S.classes.length + ' 个班') +
      ' · 只算' +
      esc(ownName()) +
      '这一科';
  var last = data[data.length - 1],
    target = ex || last,
    ai = '';
  if (target)
    ai =
      scope === 'hr'
        ? '<button class="btn btn-primary" data-act="ai-tpl" data-tpl="hr-report" data-exam="' +
          target.id +
          '">' +
          ICON.spark +
          'AI 写全科成绩分析</button>'
        : '<button class="btn btn-primary" data-act="ai-tpl" data-tpl="report" data-exam="' +
          target.id +
          '" data-cid="' +
          (An.cid || '') +
          '">' +
          ICON.spark +
          'AI 写试卷分析</button>';
  return (
    '<div class="page-head"><div><h1 class="page-title">成绩分析</h1><div class="page-desc">' +
    desc +
    '</div></div><div class="grow"></div><button class="btn btn-light" data-act="go" data-page="scores">' +
    ICON.edit +
    '成绩录入</button>' +
    ai +
    '</div>'
  );
}
function anScopeHTML() {
  var hc = hrCls();
  if (!hc) return '';
  var nOwn = examsSorted().filter(function (e) {
      return exStats(e).n;
    }).length,
    nHr = hrFullExams().filter(function (e) {
      return hrStats(e).n;
    }).length;
  return (
    '<div class="an-scope d-grid">' +
    '<button class="' +
    (An.scope === 'hr' ? 'on' : '') +
    '" data-act="an-scope" data-v="hr"><i class="hr-flag fw-bold">班</i><span><b>' +
    esc(hc.name) +
    '</b><small>班主任班 · 各科成绩 + 总分 · ' +
    nHr +
    ' 次考试</small></span></button>' +
    '<button class="' +
    (An.scope === 'own' ? 'on' : '') +
    '" data-act="an-scope" data-v="own"><i class="sub-flag d-inline-flex align-items-center justify-content-center fw-bold">' +
    esc(ownName().slice(0, 1)) +
    '</i><span><b>我教的' +
    esc(ownName()) +
    '</b><small>' +
    S.classes.length +
    ' 个班 · 只看' +
    esc(ownName()) +
    ' · ' +
    nOwn +
    ' 次考试</small></span></button></div>'
  );
}
function anClsChips() {
  if (S.classes.length < 2) return '';
  return (
    '<div class="filterbar an-cls"><div class="chips"><button class="' +
    (!An.cid ? 'on' : '') +
    '" data-act="an-cls" data-c="">全部 ' +
    S.classes.length +
    ' 个班</button>' +
    S.classes
      .map(function (k) {
        return (
          '<button class="' +
          (An.cid === k.id ? 'on' : '') +
          '" data-act="an-cls" data-c="' +
          k.id +
          '"><i class="cdot" style="background:' +
          clsColor(k) +
          ';margin-right:6px;vertical-align:0"></i>' +
          esc(k.name) +
          (isHr(k.id) ? '<i class="hr-flag fw-bold" style="margin-left:5px">班</i>' : '') +
          '</button>'
        );
      })
      .join('') +
    '</div></div>'
  );
}
function anStripHTML(list, ex) {
  var scope = An.scope,
    withData = list.filter(function (e) {
      return anHas(scope, e);
    });
  var h =
    '<div class="an-strip d-flex gap-2"><button class="an-card d-flex flex-column align-items-start text-start ov' +
    (!ex ? ' on' : '') +
    '" data-act="an-pick" data-id=""><b>' +
    ICON.chart +
    '总览</b><span>' +
    withData.length +
    ' 次考试放在一起看</span></button>';
  list
    .slice()
    .reverse()
    .forEach(function (e) {
      var has = anHas(scope, e),
        st = has ? anStat(scope, e) : null,
        one = scope === 'hr' && !hrMulti(e);
      var pe = has && !one ? (scope === 'hr' ? hrPrev(e) : anPrev(scope, e)) : null,
        ps = pe ? anStat(scope, pe) : null;
      var d = ps && ps.n ? st.rate - ps.rate : null;
      h +=
        '<button class="an-card d-flex flex-column align-items-start text-start' +
        (ex === e ? ' on' : '') +
        (has ? '' : ' nodata') +
        '" data-act="an-pick" data-id="' +
        e.id +
        '"><b>' +
        esc(e.name) +
        '</b><span>' +
        fmtShort(e.date) +
        ' · ' +
        (has
          ? (scope === 'hr' ? (one ? esc(hrSubs(e)[0].name) + ' ' : '总分 ') : '均分 ') +
            fmtNum(st.avg, 1) +
            (d === null || Math.abs(d) < 0.001
              ? ''
              : ' <em class="' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '↑' : '↓') + '</em>')
          : '未录成绩') +
        '</span></button>';
    });
  return h + '</div>';
}
UI.act['an-scope'] = function (el) {
  An.scope = el.getAttribute('data-v');
  An.exam = '';
  An.cmp = null;
  An.cid = '';
  UI.rerender();
  var m = $('#main .page');
  if (m) m.scrollTop = 0;
};
UI.act['an-cls'] = function (el) {
  An.cid = el.getAttribute('data-c');
  An.cmp = null;
  UI.rerender();
};
UI.act['an-pick'] = function (el) {
  An.exam = el.getAttribute('data-id');
  An.cmp = null;
  UI.rerender();
  var m = $('#main .page');
  if (m) m.scrollTop = 0;
};
UI.chg['an-cmp'] = function (el) {
  An.cmp = el.value;
  UI.rerender();
};
UI.act['an-entry'] = function (el) {
  Sc.exam = el.getAttribute('data-exam');
  Sc.cid = An.scope === 'hr' ? S.settings.hr : An.cid || null;
  UI.go('scores');
};
UI.act['an-mat'] = function (el) {
  An.mat = el.getAttribute('data-v');
  UI.rerender();
};
/* 从成绩录入、课堂跳过来：data-scope 指定哪一块，data-exam 是哪场考试 */
UI.act['go-analysis'] = function (el) {
  var ex = examById(el.getAttribute('data-exam')),
    cid = el.getAttribute('data-cid') || '',
    sc = el.getAttribute('data-scope');
  if (!sc) sc = ex && hrCls() && (!exOwn(ex) || (isHr(cid) && isHrFull(ex))) ? 'hr' : 'own';
  An.scope = sc;
  An.cid = sc === 'own' && clsById(cid) ? cid : '';
  An.exam = ex ? ex.id : '';
  An.cmp = null;
  UI.go('analysis');
};
function anCmpSelect(scope, ex, cx) {
  var opts = anList(scope)
    .filter(function (e) {
      return e !== ex && anHas(scope, e);
    })
    .reverse();
  return (
    '<span class="muted wb-text-sm">对比</span><select class="form-select an-cmp" data-chg="an-cmp" aria-label="对比考试"><option value="">不对比</option>' +
    opts
      .map(function (e) {
        return (
          '<option value="' + e.id + '"' + (cx === e ? ' selected' : '') + '>' + esc(e.name) + '</option>'
        );
      })
      .join('') +
    '</select>'
  );
}
function anCmpOf(scope, ex) {
  if (An.cmp === null || (An.cmp && !examById(An.cmp)) || An.cmp === ex.id) {
    var pe = anPrev(scope, ex);
    An.cmp = pe ? pe.id : '';
  }
  var cx = An.cmp ? examById(An.cmp) : null;
  return cx && anList(scope).indexOf(cx) >= 0 && anHas(scope, cx) ? cx : null;
}
function mvHTML(ch) {
  return ch === null || ch === undefined
    ? '<span class="muted">—</span>'
    : ch === 0
      ? '<span class="muted">0</span>'
      : '<span class="' + (ch > 0 ? 'up' : 'dn') + '">' + (ch > 0 ? '↑' + ch : '↓' + -ch) + '</span>';
}
function anLi(st, right, sub) {
  return (
    '<button class="mini-item d-flex align-items-center w-100 text-start" data-act="open-stu" data-sid="' +
    st.id +
    '" style="background:var(--fill)">' +
    stuAva(st, 26) +
    '<span class="grow">' +
    stuNmH(st) +
    (sub ? ' <span class="muted wb-fine">' + sub + '</span>' : '') +
    '</span><span class="r">' +
    right +
    '</span></button>'
  );
}
function anSec(t, arr, fn, empty, max) {
  max = max || 6;
  return (
    '<div class="flabel" style="margin:16px 0 6px">' +
    t +
    ' <span class="muted fw-normal">' +
    arr.length +
    ' 人</span></div><div class="warn-list d-flex flex-column">' +
    (arr.length
      ? arr.slice(0, max).map(fn).join('') +
        (arr.length > max
          ? '<div class="muted" style="font-size:12px;padding:2px 6px">还有 ' +
            (arr.length - max) +
            ' 人</div>'
          : '')
      : '<div class="muted wb-caption">' + empty + '</div>') +
    '</div>'
  );
}

/* ---------- 我教的科目 · 总览 ---------- */
function ownOverviewHTML(list) {
  var cid = An.cid || undefined,
    thr = S.settings.thr,
    last = list[list.length - 1],
    prev = list.length > 1 ? list[list.length - 2] : null;
  var ls = exStats(last, cid),
    ps = prev ? exStats(prev, cid) : null,
    lab = prev ? shortExam(prev.name) : '';
  var classes = (cid ? [clsById(cid)] : S.classes).filter(Boolean),
    many = classes.length > 1;
  var h =
    '<div class="an-note">最近一次：<b>' +
    esc(last.name) +
    '</b>（' +
    esc(last.date) +
    '）' +
    (prev ? '，和「' + esc(prev.name) + '」比较' : '') +
    '</div>';
  h +=
    '<div class="stat-row d-grid mb-3">' +
    '<div class="kpi"><div class="k">平均分</div><div class="v">' +
    fmtNum(ls.avg, 1) +
    '<small>/ ' +
    ls.full +
    '</small></div>' +
    deltaHTML(ls.rate, ps && ps.n ? ps.rate : null, true, lab) +
    '</div>' +
    '<div class="kpi"><div class="k">及格率</div><div class="v">' +
    pct(ls.pass) +
    '</div>' +
    deltaHTML(ls.pass, ps && ps.n ? ps.pass : null, true) +
    '</div>' +
    '<div class="kpi"><div class="k">优秀率</div><div class="v">' +
    pct(ls.good) +
    '</div>' +
    deltaHTML(ls.good, ps && ps.n ? ps.good : null, true) +
    '</div>' +
    '<div class="kpi"><div class="k">低分率</div><div class="v">' +
    pct(ls.low) +
    '</div>' +
    lowDelta(ls.low, ps && ps.n ? ps.low : null) +
    '</div>' +
    '<div class="kpi"><div class="k">考试次数</div><div class="v">' +
    list.length +
    '</div><div class="d muted">' +
    (cid ? esc(classes[0].name) : classes.length + ' 个班') +
    '</div></div></div>';
  // 历次考试一览
  h +=
    '<div class="card" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">历次考试一览</div><div class="panel-sub">' +
    esc(ownName()) +
    '平均分，格子颜色按得分率（蓝色好，黄色、红色偏低）；点一行看这次考试的详细分析</div></div><div class="overflow-auto"><table class="table table-hover an-ov"><thead><tr><th>考试</th><th>日期</th><th class="r">满分</th>' +
    (many
      ? classes
          .map(function (k) {
            return (
              '<th class="r"><span class="ctag"><i class="cdot" style="background:' +
              clsColor(k) +
              '"></i>' +
              esc(k.name) +
              '</span></th>'
            );
          })
          .join('')
      : '') +
    '<th class="r">' +
    (many ? '合计平均' : '平均分') +
    '</th><th class="r">及格率</th><th class="r">优秀率</th><th class="r">低分率</th><th class="r">参考</th></tr></thead><tbody>' +
    list
      .slice()
      .reverse()
      .map(function (e) {
        var s = exStats(e, cid);
        return (
          '<tr class="click" data-act="an-pick" data-id="' +
          e.id +
          '"><td><b class="fw-semibold">' +
          esc(e.name) +
          '</b></td><td class="num muted">' +
          esc(e.date) +
          '</td><td class="r num">' +
          s.full +
          '</td>' +
          (many
            ? classes
                .map(function (k) {
                  if (e.cids.indexOf(k.id) < 0) return '<td class="r muted">—</td>';
                  var x = exStats(e, k.id);
                  return (
                    '<td class="r num heat" style="' +
                    heatBg(x.n ? x.rate : null) +
                    '">' +
                    (x.n ? fmtNum(x.avg, 1) : '—') +
                    '</td>'
                  );
                })
                .join('')
            : '') +
          '<td class="r num heat" style="' +
          heatBg(s.rate) +
          '"><b>' +
          fmtNum(s.avg, 1) +
          '</b></td><td class="r num">' +
          pct(s.pass) +
          '</td><td class="r num">' +
          pct(s.good) +
          '</td><td class="r num">' +
          pct(s.low) +
          '</td><td class="r num">' +
          s.n +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>';
  // 趋势
  if (list.length > 1) {
    var labs = list.map(function (e) {
      return shortExam(e.name);
    });
    var series = classes.map(function (k) {
      return {
        name: k.name,
        color: clsColor(k),
        values: list.map(function (e) {
          if (e.cids.indexOf(k.id) < 0) return null;
          var s = exStats(e, k.id);
          return s.n ? s.rate * 100 : null;
        }),
      };
    });
    if (many)
      series.push({
        name: '合计平均',
        color: CH.C.base,
        width: 1.6,
        dot: 3,
        values: list.map(function (e) {
          var s = exStats(e);
          return s.n ? s.rate * 100 : null;
        }),
      });
    var allV = [];
    series.forEach(function (x) {
      x.values.forEach(function (v) {
        if (v !== null) allV.push(v);
      });
    });
    var gLo = Math.max(0, Math.floor((Math.min.apply(null, allV) - 4) / 5) * 5),
      gHi = Math.min(100, Math.ceil((Math.max.apply(null, allV) + 4) / 5) * 5);
    h +=
      '<div class="card mt-3"><div class="card-title">历次考试趋势</div><div class="panel-sub">' +
      (many ? '各班' : '') +
      '平均得分率（不同考试满分不同，用得分率比较）</div>' +
      UI.chart(function (w) {
        return CH.lines(series, labs, w, {
          h: 240,
          min: gLo,
          max: gHi,
          fmt: function (v) {
            return Math.round(v) + '%';
          },
          tipFmt: function (v) {
            return round1(v) + '%';
          },
          endLabel: series.length === 1,
        });
      }) +
      '<div class="legend">' +
      series
        .map(function (x) {
          return '<span><i style="background:' + x.color + '"></i>' + esc(x.name) + '</span>';
        })
        .join('') +
      '</div></div>';
  }
  // 每位同学的历次成绩 + 需要关注
  var rows = [];
  classes.forEach(function (k) {
    studentsOf(k.id).forEach(function (st) {
      rows.push({
        st: st,
        k: k,
        v: list.map(function (e) {
          if (e.cids.indexOf(k.id) < 0) return null;
          var r = rankInfo(e).m[st.id];
          return r
            ? { total: r.total, rate: r.total / exFull(e), crank: r.crank, cn: rankInfo(e).cn[k.id] }
            : null;
        }),
      });
    });
  });
  var L = list.length - 1;
  function rk(row, i) {
    return row.v[i] ? row.v[i].crank : null;
  }
  // 一个班：按班内名次；几个班一起看：按最近一次分数从高到低
  rows.sort(function (a, b) {
    var x = a.v[L],
      y = b.v[L];
    if (!x && !y) return byNo(a.st, b.st);
    if (!x) return 1;
    if (!y) return -1;
    return many ? y.total - x.total || x.crank - y.crank : x.crank - y.crank;
  });
  h +=
    '<div class="grid2 an-grid mt-3"><div class="card" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">每位同学的历次成绩</div><div class="panel-sub">' +
    esc(ownName()) +
    '分数，小字是班内名次；点姓名打开学生档案</div></div><div class="book-wrap"><table class="table table-hover book"><thead><tr><th class="sticky">姓名</th>' +
    (many ? '<th>班级</th>' : '') +
    list
      .map(function (e) {
        return '<th class="r" title="' + esc(e.name) + '">' + esc(shortExam(e.name)) + '</th>';
      })
      .join('') +
    '<th class="r">进退</th></tr></thead><tbody>' +
    rows
      .map(function (row) {
        var a = rk(row, L),
          b = L > 0 ? rk(row, L - 1) : null;
        return (
          '<tr class="click" data-act="open-stu" data-sid="' +
          row.st.id +
          '"><td class="sticky"><div class="nm">' +
          stuAva(row.st, 22) +
          stuNmH(row.st) +
          '</div></td>' +
          (many
            ? '<td><span class="ctag"><i class="cdot" style="background:' +
              clsColor(row.k) +
              '"></i>' +
              esc(row.k.name) +
              '</span></td>'
            : '') +
          row.v
            .map(function (x) {
              return x
                ? '<td class="r num heat" style="' +
                    heatBg(x.rate) +
                    '">' +
                    fmtNum(x.total, 1) +
                    '<small class="rk">' +
                    x.crank +
                    '</small></td>'
                : '<td class="r muted">—</td>';
            })
            .join('') +
          '<td class="r num">' +
          mvHTML(a !== null && b !== null ? b - a : null) +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>';
  // 需要关注：跨考试
  var fullPass = function (i) {
    return thr.pass / 100;
  };
  var down2 = rows.filter(function (row) {
    if (L < 2) return false;
    var a = rk(row, L),
      b = rk(row, L - 1),
      c = rk(row, L - 2);
    return a !== null && b !== null && c !== null && a > b && b > c && a - c >= 5;
  });
  var fails = rows.filter(function (row) {
    var tail = row.v.slice(-3).filter(Boolean);
    return (
      tail.length >= 2 &&
      tail.filter(function (x) {
        return x.rate < fullPass();
      }).length >= 2
    );
  });
  var ups = rows
    .map(function (row) {
      var a = rk(row, L),
        b = L > 0 ? rk(row, L - 1) : null;
      return { row: row, d: a !== null && b !== null ? b - a : null };
    })
    .filter(function (x) {
      return x.d !== null && x.d >= 5;
    })
    .sort(function (a, b) {
      return b.d - a.d;
    });
  h +=
    '<div class="card"><div class="card-title">需要关注</div><div class="panel-sub">看最近几次考试，不只看一次</div>' +
    anSec(
      '连续两次退步（累计 5 名以上）',
      down2,
      function (row) {
        return anLi(
          row.st,
          '<span class="dn">' + rk(row, L - 2) + ' → ' + rk(row, L) + ' 名</span>',
          many ? esc(row.k.name) : '',
        );
      },
      L < 2 ? '至少考三次才能看出来' : '没有',
    ) +
    anSec(
      '最近三次里两次以上不及格',
      fails,
      function (row) {
        var t = row.v.slice(-3).filter(Boolean);
        return anLi(
          row.st,
          '<span class="dn">' +
            t.filter(function (x) {
              return x.rate < fullPass();
            }).length +
            ' / ' +
            t.length +
            ' 次</span>',
          many ? esc(row.k.name) : '',
        );
      },
      '没有',
    ) +
    anSec(
      ICON.star + ' 最近一次进步 5 名以上',
      ups,
      function (x) {
        return anLi(x.row.st, '<span class="up">↑ ' + x.d + ' 名</span>', many ? esc(x.row.k.name) : '');
      },
      L < 1 ? '考两次以后能看到' : '暂无',
    ) +
    '<div class="mt-3 d-flex gap-2 flex-wrap"><button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="fudao" data-exam="' +
    last.id +
    '" data-cid="' +
    (An.cid || last.cids[0]) +
    '">' +
    ICON.spark +
    '临界生辅导计划</button></div></div></div>';
  return h;
}

/* ---------- 我教的科目 · 某次考试 ---------- */
function ownDetailHTML(ex, cid) {
  var cx = anCmpOf('own', ex);
  var es = exStats(ex, cid),
    cs = cx ? exStats(cx, cid) : null,
    multi = multiPart(ex),
    many = ex.cids.length > 1 && !cid;
  var full = es.full,
    thr = S.settings.thr,
    cmpLabel = cx ? shortExam(cx.name) : '';
  var h =
    '<div class="an-sub d-flex align-items-center flex-wrap"><div><b>' +
    esc(ex.name) +
    '</b><span class="muted">' +
    esc(ex.date) +
    ' · ' +
    es.n +
    ' 人参考 · 满分 ' +
    full +
    (multi
      ? '（' +
        ex.parts
          .map(function (p) {
            return esc(p.name) + ' ' + p.full;
          })
          .join(' / ') +
        '）'
      : '') +
    '</span></div><div class="grow"></div>' +
    anCmpSelect('own', ex, cx) +
    '</div>';
  h +=
    '<div class="stat-row d-grid mb-3">' +
    '<div class="kpi"><div class="k">平均分</div><div class="v">' +
    fmtNum(es.avg, 1) +
    '<small>/ ' +
    full +
    '</small></div>' +
    deltaHTML(es.rate, cs && cs.n ? cs.rate : null, true, cmpLabel) +
    '</div>' +
    '<div class="kpi"><div class="k">最高 / 最低</div><div class="v">' +
    fmtNum(es.max, 1) +
    '<small>/ ' +
    fmtNum(es.min, 1) +
    '</small></div><div class="d muted">最高：' +
    stuNmH(stuById(es.top.sid)) +
    '</div></div>' +
    '<div class="kpi"><div class="k">及格率 <span class="muted">≥' +
    thr.pass +
    '%</span></div><div class="v">' +
    pct(es.pass) +
    '</div>' +
    deltaHTML(es.pass, cs && cs.n ? cs.pass : null, true) +
    '</div>' +
    '<div class="kpi"><div class="k">优秀率 <span class="muted">≥' +
    thr.good +
    '%</span></div><div class="v">' +
    pct(es.good) +
    '</div>' +
    deltaHTML(es.good, cs && cs.n ? cs.good : null, true) +
    '</div>' +
    '<div class="kpi"><div class="k">低分率 <span class="muted">&lt;' +
    thr.low +
    '%</span></div><div class="v">' +
    pct(es.low) +
    '</div>' +
    lowDelta(es.low, cs && cs.n ? cs.low : null) +
    '</div>' +
    '<div class="kpi"><div class="k">标准差</div><div class="v">' +
    fmtNum(es.sd, 1) +
    '</div><div class="d muted">越小分数越集中</div></div></div>';
  var ins = insights(ex, cx, cid);
  if (ins.length)
    h +=
      '<div class="card insight mb-3"><div class="card-title mb-2">' +
      ICON.spark +
      ' 本次要点</div><ul>' +
      ins
        .map(function (t) {
          return '<li>' + t + '</li>';
        })
        .join('') +
      '</ul></div>';
  var clsList = ex.cids
    .map(function (c) {
      return clsById(c);
    })
    .filter(Boolean);
  var clsData = clsList.filter(function (k) {
    return exStats(ex, k.id).n;
  });
  if (many) {
    var rows = clsList.map(function (k) {
      return { k: k, s: exStats(ex, k.id), p: cx && cx.cids.indexOf(k.id) >= 0 ? exStats(cx, k.id) : null };
    });
    var crows = rows.filter(function (r) {
      return r.s.n;
    });
    var ord = crows.slice().sort(function (a, b) {
      return b.s.avg - a.s.avg;
    });
    h +=
      '<div class="grid2"><div class="card"><div class="card-title">平行班对比</div><div class="panel-sub">平均得分率、及格率、优秀率</div>' +
      UI.chart(function (w) {
        return CH.groupBars(
          ['平均得分率', '及格率', '优秀率', '低分率'],
          crows.map(function (r) {
            return {
              name: r.k.name,
              color: clsColor(r.k),
              values: [r.s.rate * 100, r.s.pass * 100, r.s.good * 100, r.s.low * 100],
            };
          }),
          w,
          {
            h: 250,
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
      '<div class="legend">' +
      crows
        .map(function (r) {
          return (
            '<span><i class="sq" style="background:' + clsColor(r.k) + '"></i>' + esc(r.k.name) + '</span>'
          );
        })
        .join('') +
      '</div></div>';
    h +=
      '<div class="card" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">各班指标</div><div class="panel-sub">点班级名只看这个班</div></div><div class="overflow-auto"><table class="table table-hover"><thead><tr><th>班级</th><th class="r">人数</th><th class="r">平均分</th><th class="r">名次</th><th class="r">最高</th><th class="r">及格率</th><th class="r">优秀率</th><th class="r">低分率</th><th class="r">标准差</th>' +
      (cx ? '<th class="r">得分率变化</th>' : '') +
      '</tr></thead><tbody>' +
      rows
        .map(function (r) {
          var s = r.s,
            dv = r.p && r.p.n && s.n ? (s.rate - r.p.rate) * 100 : null;
          return (
            '<tr class="click" data-act="an-cls" data-c="' +
            r.k.id +
            '"><td><span class="d-inline-flex align-items-center fw-semibold" style="gap:7px"><i class="cdot" style="background:' +
            clsColor(r.k) +
            '"></i>' +
            esc(r.k.name) +
            '</span></td><td class="r num">' +
            s.n +
            (s.absent ? '<span class="muted" style="font-size:11px"> 缺' + s.absent + '</span>' : '') +
            '</td><td class="r num"><b>' +
            fmtNum(s.avg, 1) +
            '</b></td><td class="r num">' +
            (ord.indexOf(r) + 1 || '—') +
            '</td><td class="r num">' +
            fmtNum(s.max, 1) +
            '</td><td class="r num">' +
            pct(s.pass) +
            '</td><td class="r num">' +
            pct(s.good) +
            '</td><td class="r num">' +
            pct(s.low) +
            '</td><td class="r num">' +
            fmtNum(s.sd, 1) +
            '</td>' +
            (cx
              ? '<td class="r num">' +
                (dv === null
                  ? '<span class="muted">—</span>'
                  : '<span class="' +
                    (dv >= 0 ? 'up' : 'dn') +
                    '">' +
                    (dv >= 0 ? '+' : '') +
                    round1(dv) +
                    '</span>') +
                '</td>'
              : '') +
            '</tr>'
          );
        })
        .join('') +
      '<tr><td class="muted">合计</td><td class="r num">' +
      es.n +
      '</td><td class="r num"><b>' +
      fmtNum(es.avg, 1) +
      '</b></td><td></td><td class="r num">' +
      fmtNum(es.max, 1) +
      '</td><td class="r num">' +
      pct(es.pass) +
      '</td><td class="r num">' +
      pct(es.good) +
      '</td><td class="r num">' +
      pct(es.low) +
      '</td><td class="r num">' +
      fmtNum(es.sd, 1) +
      '</td>' +
      (cx
        ? '<td class="r num">' +
          (cs && cs.n
            ? '<span class="' +
              (es.rate >= cs.rate ? 'up' : 'dn') +
              '">' +
              (es.rate >= cs.rate ? '+' : '') +
              round1((es.rate - cs.rate) * 100) +
              '</span>'
            : '—') +
          '</td>'
        : '') +
      '</tr></tbody></table></div></div></div>';
  }
  // 分数段 + 分项
  var bins = 10,
    step = full / bins;
  function countBins(cidX) {
    var cts = [];
    for (var i = 0; i < bins; i++) cts.push(0);
    exStats(ex, cidX).rows.forEach(function (r) {
      cts[Math.min(bins - 1, Math.max(0, Math.floor(r.total / step)))]++;
    });
    return cts;
  }
  var counts = countBins(cid),
    lo = 0;
  while (lo < bins - 1 && counts[lo] === 0) lo++;
  var binLabel = function (k) {
    return Math.round(k * step) + '–' + Math.round((k + 1) * step);
  };
  h +=
    '<div class="grid2 mt-3"><div class="card"><div class="card-title">分数段分布</div><div class="panel-sub">每段 ' +
    fmtNum(step, 0) +
    ' 分，柱上为人数</div>' +
    UI.chart(function (w) {
      var cats = [];
      for (var k = lo; k < bins; k++) cats.push(binLabel(k));
      if (many)
        return CH.groupBars(
          cats,
          clsData.map(function (k2) {
            var c2 = countBins(k2.id);
            return { name: k2.name, color: clsColor(k2), values: c2.slice(lo) };
          }),
          w,
          {
            h: 250,
            fmt: function (v) {
              return String(Math.round(v));
            },
            tipFmt: function (v) {
              return v + ' 人';
            },
          },
        );
      var data = [];
      for (var j = lo; j < bins; j++)
        data.push({
          label: binLabel(j),
          value: counts[j],
          tip: '<b>' + binLabel(j) + ' 分</b><br>' + counts[j] + ' 人（' + pct(counts[j] / es.n) + '）',
          color:
            (j + 1) * step > thrLine(full, 'good')
              ? '#256abf'
              : (j + 1) * step <= thrLine(full, 'pass')
                ? '#9ec5f4'
                : CH.C.s1,
        });
      return CH.bars(data, w, {
        h: 250,
        fmt: function (v) {
          return String(Math.round(v));
        },
      });
    }) +
    (many
      ? '<div class="legend">' +
        clsData
          .map(function (k) {
            return (
              '<span><i class="sq" style="background:' + clsColor(k) + '"></i>' + esc(k.name) + '</span>'
            );
          })
          .join('') +
        '</div>'
      : '<div class="legend"><span><i class="sq" style="background:#9ec5f4"></i>不及格段</span><span><i class="sq" style="background:' +
        CH.C.s1 +
        '"></i>及格段</span><span><i class="sq" style="background:#256abf"></i>优秀段</span></div>') +
    '</div>';
  if (multi) {
    var sets = many ? clsData : [cid ? clsById(cid) : null];
    h +=
      '<div class="card"><div class="card-title">分项得分率</div><div class="panel-sub">每项平均分 ÷ 该项满分；红线为及格线 ' +
      thr.pass +
      '%</div>' +
      UI.chart(function (w) {
        return CH.groupBars(
          ex.parts.map(function (p) {
            return p.name;
          }),
          sets.map(function (k) {
            var s = exStats(ex, k ? k.id : undefined);
            return {
              name: k ? k.name : '全部',
              color: k ? clsColor(k) : CH.C.s1,
              values: s.parts.map(function (p) {
                return (p.rate || 0) * 100;
              }),
            };
          }),
          w,
          {
            h: 250,
            max: 100,
            ref: thr.pass,
            fmt: function (v) {
              return Math.round(v) + '%';
            },
            tipFmt: function (v) {
              return round1(v) + '%';
            },
          },
        );
      }) +
      (many
        ? '<div class="legend">' +
          clsData
            .map(function (k) {
              return (
                '<span><i class="sq" style="background:' + clsColor(k) + '"></i>' + esc(k.name) + '</span>'
              );
            })
            .join('') +
          '</div>'
        : '') +
      '</div></div>';
    h +=
      '<div class="card mt-3" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">分项明细</div><div class="panel-sub">格子颜色：蓝色较好，黄色接近低分，红色是低分</div></div><div class="overflow-auto"><table class="table table-hover"><thead><tr><th>分项</th><th class="r">满分</th><th class="r">平均分</th><th class="r">得分率</th><th class="r">最高</th><th class="r">最低</th><th class="r">零分人数</th>' +
      (many
        ? clsList
            .map(function (k) {
              return '<th class="c">' + esc(k.name) + '</th>';
            })
            .join('')
        : '') +
      '</tr></thead><tbody>' +
      es.parts
        .map(function (p, i) {
          return (
            '<tr><td><b class="fw-semibold">' +
            esc(p.name) +
            '</b></td><td class="r num">' +
            p.full +
            '</td><td class="r num">' +
            fmtNum(p.avg, 1) +
            '</td><td class="r num heat" style="' +
            heatBg(p.rate) +
            '">' +
            pct(p.rate) +
            '</td><td class="r num">' +
            (p.max === null ? '—' : p.max) +
            '</td><td class="r num">' +
            (p.min === null ? '—' : p.min) +
            '</td><td class="r num">' +
            p.zero +
            '</td>' +
            (many
              ? clsList
                  .map(function (k) {
                    var q = exStats(ex, k.id).parts[i];
                    return '<td class="heat" style="' + heatBg(q.rate) + '">' + pct(q.rate) + '</td>';
                  })
                  .join('')
              : '') +
            '</tr>'
          );
        })
        .join('') +
      '</tbody></table></div></div>';
  } else
    h +=
      '<div class="card"><div class="card-title">想看哪类题失分多？</div><div class="panel-sub">下次新建考试时选「按大题 / 题型录入」</div><div style="font-size:13px;line-height:1.85;color:var(--ink2)">把选择题、填空题、解答题（或阅读、作文等）分开录分，这里会算出每一项的得分率，并对比各个班，找出该重点讲评的题型。现有考试也可以在「成绩录入 → 编辑考试」里改成分项录入。</div></div></div>';
  // 排名 + 关注
  var pri = cx ? rankInfo(cx) : null;
  var moves = es.rows.map(function (r) {
    var y = pri && pri.m[r.sid];
    return { r: r, ch: y && y.cid === r.cid ? y.crank - r.crank : null };
  });
  h +=
    '<div class="grid2 mt-3"><div class="card" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">' +
    (cid || !many ? '班内排名' : '平行班总排名') +
    '</div><div class="panel-sub">点姓名打开学生详情' +
    (cx ? '；进退为班内名次变化' : '') +
    '</div></div><div class="overflow-auto" style="max-height:480px"><table class="table table-hover"><thead><tr><th>名次</th><th>姓名</th>' +
    (many ? '<th>班级</th>' : '') +
    (multi
      ? ex.parts
          .map(function (p) {
            return '<th class="r">' + esc(p.name) + '</th>';
          })
          .join('')
      : '') +
    '<th class="r">总分</th>' +
    (many ? '<th class="r">班内</th>' : '') +
    (cx ? '<th class="r">进退</th>' : '') +
    '</tr></thead><tbody>' +
    moves
      .map(function (m) {
        var st = stuById(m.r.sid),
          k = clsById(m.r.cid),
          low = m.r.total < thrLine(full, 'pass');
        return (
          '<tr class="click" data-act="open-stu" data-sid="' +
          st.id +
          '"><td class="num">' +
          (many ? m.r.rank : m.r.crank) +
          '</td><td><div class="nm">' +
          stuAva(st, 22) +
          stuNmH(st) +
          '</div></td>' +
          (many
            ? '<td><span class="ctag"><i class="cdot" style="background:' +
              clsColor(k) +
              '"></i>' +
              esc(k.name) +
              '</span></td>'
            : '') +
          (multi
            ? ex.parts
                .map(function (p) {
                  var v = m.r.subs[p.name];
                  return (
                    '<td class="r num' +
                    (typeof v === 'number' && v < (p.full * thr.pass) / 100 ? ' dn' : '') +
                    '">' +
                    (v === null ? '缺' : v === undefined ? '—' : v) +
                    '</td>'
                  );
                })
                .join('')
            : '') +
          '<td class="r num' +
          (low ? ' dn' : '') +
          '"><b>' +
          fmtNum(m.r.total, 1) +
          '</b></td>' +
          (many ? '<td class="r num">' + m.r.crank + '</td>' : '') +
          (cx ? '<td class="r num">' + mvHTML(m.ch) + '</td>' : '') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>';
  var pl = thrLine(full, 'pass'),
    gl = thrLine(full, 'good'),
    band = full * 0.05;
  var nearPass = es.rows
    .filter(function (r) {
      return r.total < pl && r.total >= pl - band;
    })
    .sort(function (a, b) {
      return b.total - a.total;
    });
  var nearGood = es.rows
    .filter(function (r) {
      return r.total < gl && r.total >= gl - band;
    })
    .sort(function (a, b) {
      return b.total - a.total;
    });
  var lows = es.rows
    .filter(function (r) {
      return r.total < thrLine(full, 'low');
    })
    .sort(function (a, b) {
      return a.total - b.total;
    });
  var ups = moves
    .filter(function (m) {
      return m.ch !== null && m.ch >= 3;
    })
    .sort(function (a, b) {
      return b.ch - a.ch;
    });
  var downs = moves
    .filter(function (m) {
      return m.ch !== null && m.ch <= -5;
    })
    .sort(function (a, b) {
      return a.ch - b.ch;
    });
  function li(r, right) {
    return anLi(stuById(r.sid), right, many ? esc(clsById(r.cid).name) : '');
  }
  h +=
    '<div class="card"><div class="card-title">需要关注</div><div class="panel-sub">' +
    (cx ? '进退步对比「' + esc(cx.name) + '」的班内名次' : '选择对比考试可以看进退步') +
    '</div>' +
    anSec(
      '及格临界（差 ' + fmtNum(band, 0) + ' 分以内）',
      nearPass,
      function (r) {
        return li(r, fmtNum(r.total, 1) + ' · 差 <b>' + fmtNum(pl - r.total, 1) + '</b>');
      },
      '没有',
    ) +
    anSec(
      '优秀临界（差 ' + fmtNum(band, 0) + ' 分以内）',
      nearGood,
      function (r) {
        return li(r, fmtNum(r.total, 1) + ' · 差 <b>' + fmtNum(gl - r.total, 1) + '</b>');
      },
      '没有',
    ) +
    anSec(
      '低分（低于 ' + fmtNum(thrLine(full, 'low'), 0) + ' 分）',
      lows,
      function (r) {
        return li(r, '<span class="dn">' + fmtNum(r.total, 1) + '</span>');
      },
      '没有',
    ) +
    (cx
      ? anSec(
          ICON.star + ' 进步明显',
          ups,
          function (m) {
            return li(m.r, '<span class="up">↑ ' + m.ch + ' 名</span>');
          },
          '暂无',
        ) +
        anSec(
          '退步 5 名以上',
          downs,
          function (m) {
            return li(m.r, '<span class="dn">↓ ' + -m.ch + ' 名</span>');
          },
          '没有明显退步的同学',
        )
      : '') +
    '<div class="mt-3 d-flex gap-2 flex-wrap"><button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="fudao" data-exam="' +
    ex.id +
    '" data-cid="' +
    (cid || ex.cids[0]) +
    '">' +
    ICON.spark +
    '临界生辅导计划</button>' +
    (cx
      ? '<button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="parent-batch" data-exam="' +
        ex.id +
        '" data-cmp="' +
        cx.id +
        '">' +
        ICON.spark +
        '给退步同学家长写消息</button>'
      : '') +
    '</div></div></div>';
  return h;
}

/* =========================================================
   成绩分析 · 班主任班（全科）：只看班主任班，各科成绩 + 总分
   总览：历次考试一览、各科趋势、每位同学的历次成绩（总分 / 任一科）、需要关注
   某次考试：总体指标、本次要点、各科得分率、总分分数段、班级排名、需要关注、各科明细
   ========================================================= */
function hrSubOrder(list) {
  // 我教的科目在前，其他按设置里的顺序
  var names = [];
  list.forEach(function (e) {
    hrSubs(e).forEach(function (s) {
      if (names.indexOf(s.name) < 0) names.push(s.name);
    });
  });
  var order = [ownName()].concat(
    (S.settings.subjects || []).map(function (s) {
      return s.name;
    }),
  );
  return names.sort(function (a, b) {
    var x = order.indexOf(a),
      y = order.indexOf(b);
    return (x < 0 ? 99 : x) - (y < 0 ? 99 : y);
  });
}
function hrSubOf(ex, name) {
  return (
    hrSubs(ex).filter(function (s) {
      return s.name === name;
    })[0] || null
  );
}

function hrOverviewHTML(list) {
  // 总分、名次只看两科及以上的考试（ml）；只考一科的考试在表里和单科视图里照常出现
  var hc = hrCls(),
    ml = list.filter(hrMulti),
    base = ml.length ? ml : list;
  var last = base[base.length - 1],
    prev = base.length > 1 ? base[base.length - 2] : null;
  var ls = hrStats(last),
    ps = prev ? hrStats(prev) : null,
    lab = prev ? shortExam(prev.name) : '';
  var f2 = function (e) {
    return hrStats(e).table.filter(function (r) {
      return hrFailCount(e, r.sid) >= 2;
    }).length;
  };
  var subs = hrSubOrder(list);
  var h =
    '<div class="an-note">最近一次：<b>' +
    esc(last.name) +
    '</b>（' +
    esc(last.date) +
    '，' +
    hrSubs(last).length +
    ' 科）' +
    (prev ? '，和「' + esc(prev.name) + '」比较' : '') +
    '</div>';
  var nf = f2(last),
    pf = prev ? f2(prev) : null;
  h +=
    '<div class="stat-row d-grid mb-3">' +
    '<div class="kpi"><div class="k">总分平均</div><div class="v">' +
    fmtNum(ls.avg, 1) +
    '<small>/ ' +
    ls.full +
    '</small></div>' +
    deltaHTML(ls.rate, ps && ps.n ? ps.rate : null, true, lab) +
    '</div>' +
    '<div class="kpi"><div class="k">及格率</div><div class="v">' +
    pct(ls.pass) +
    '</div>' +
    deltaHTML(ls.pass, ps && ps.n ? ps.pass : null, true) +
    '</div>' +
    '<div class="kpi"><div class="k">优秀率</div><div class="v">' +
    pct(ls.good) +
    '</div>' +
    deltaHTML(ls.good, ps && ps.n ? ps.good : null, true) +
    '</div>' +
    '<div class="kpi"><div class="k">两科及以上不及格</div><div class="v">' +
    nf +
    '<small> 人</small></div>' +
    (pf === null
      ? '<div class="d muted">—</div>'
      : nf === pf
        ? '<div class="d muted">与上次持平</div>'
        : '<div class="d ' +
          (nf < pf ? 'up' : 'dn') +
          '">' +
          (nf < pf ? '↓ 少 ' : '↑ 多 ') +
          Math.abs(nf - pf) +
          ' 人</div>') +
    '</div>' +
    '<div class="kpi"><div class="k">考试次数</div><div class="v">' +
    list.length +
    '</div><div class="d muted">' +
    esc(hc.name) +
    ' · ' +
    ls.n +
    ' 人参考</div></div></div>';
  // 历次考试一览：每科平均分
  h +=
    '<div class="card" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">历次考试一览</div><div class="panel-sub">各科平均分，格子颜色按得分率（蓝色好，黄色、红色偏低）；点一行看这次考试的详细分析</div></div><div class="overflow-auto"><table class="table table-hover an-ov"><thead><tr><th>考试</th><th>日期</th>' +
    subs
      .map(function (n) {
        return (
          '<th class="r">' + esc(n) + (n === ownName() ? '<small class="me">我教</small>' : '') + '</th>'
        );
      })
      .join('') +
    '<th class="r">总分平均</th><th class="r">及格率</th><th class="r">优秀率</th><th class="r">两科不及格</th></tr></thead><tbody>' +
    list
      .slice()
      .reverse()
      .map(function (e) {
        var s = hrStats(e),
          multi = hrMulti(e);
        return (
          '<tr class="click" data-act="an-pick" data-id="' +
          e.id +
          '"><td><b class="fw-semibold">' +
          esc(e.name) +
          '</b>' +
          (multi ? '' : ' <span class="badge gray" style="height:18px;font-size:11px">单科</span>') +
          '</td><td class="num muted">' +
          esc(e.date) +
          '</td>' +
          subs
            .map(function (n) {
              var x = s.subs.filter(function (q) {
                return q.name === n;
              })[0];
              return x && x.n
                ? '<td class="r num heat" style="' + heatBg(x.rate) + '">' + fmtNum(x.avg, 1) + '</td>'
                : '<td class="r muted">—</td>';
            })
            .join('') +
          (multi
            ? '<td class="r num heat" style="' +
              heatBg(s.rate) +
              '"><b>' +
              fmtNum(s.avg, 1) +
              '</b><small class="muted"> /' +
              s.full +
              '</small></td><td class="r num">' +
              pct(s.pass) +
              '</td><td class="r num">' +
              pct(s.good) +
              '</td><td class="r num">' +
              f2(e) +
              '</td>'
            : '<td class="r muted" colspan="4">只考一科，不算总分</td>') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>';
  // 各科趋势
  if (list.length > 1) {
    var labs = list.map(function (e) {
        return shortExam(e.name);
      }),
      stats = list.map(function (e) {
        return hrStats(e);
      });
    var series = ['总分'].concat(subs).map(function (sn) {
      return {
        sn: sn,
        vals: stats.map(function (st) {
          if (sn === '总分') return st.n && hrMulti(st.ex) ? st.rate * 100 : null;
          var x = st.subs.filter(function (q) {
            return q.name === sn;
          })[0];
          return x && x.n ? x.rate * 100 : null;
        }),
      };
    });
    var allV = [];
    series.forEach(function (x) {
      x.vals.forEach(function (v) {
        if (v !== null) allV.push(v);
      });
    });
    var gLo = Math.max(0, Math.floor((Math.min.apply(null, allV) - 4) / 5) * 5),
      gHi = Math.min(100, Math.ceil((Math.max.apply(null, allV) + 4) / 5) * 5);
    h +=
      '<div class="card mt-3"><div class="card-title">各科趋势</div><div class="panel-sub">班级平均得分率，各图纵轴一致（' +
      gLo +
      '%–' +
      gHi +
      '%）便于横向比较；没考的场次留空</div><div class="small-mult">';
    series.forEach(function (se) {
      var lastV = null;
      for (var q = se.vals.length - 1; q >= 0; q--)
        if (se.vals[q] !== null) {
          lastV = se.vals[q];
          break;
        }
      h +=
        '<div class="sm-cell"><div class="t">' +
        esc(se.sn) +
        '<span>' +
        (lastV === null ? '—' : round1(lastV) + '%') +
        '</span></div>' +
        UI.chart(function (w) {
          return CH.lines(
            [
              {
                name: se.sn,
                color: se.sn === '总分' ? CH.C.ink : se.sn === ownName() ? '#256abf' : CH.C.s1,
                values: se.vals,
              },
            ],
            labs,
            w,
            {
              h: 120,
              min: gLo,
              max: gHi,
              ticks: 2,
              ml: 38,
              mr: 10,
              mt: 14,
              mb: 24,
              endLabel: false,
              fmt: function (v) {
                return Math.round(v) + '%';
              },
              tipFmt: function (v) {
                return round1(v) + '%';
              },
            },
          );
        }) +
        '</div>';
    });
    h += '</div></div>';
  }
  // 每位同学的历次成绩：总分或某一科
  if (An.mat && subs.indexOf(An.mat) < 0) An.mat = '';
  var mat = An.mat,
    cols = mat
      ? list.filter(function (e) {
          return hrSubOf(e, mat);
        })
      : base,
    L = cols.length - 1,
    R = base.length - 1;
  var rows = studentsOf(hc.id).map(function (st) {
    return {
      st: st,
      v: cols.map(function (e) {
        var r = hrRank(e).m[st.id];
        if (!mat) return r ? { val: r.total, rate: r.total / hrFull(e), rank: r.rank } : null;
        var sb = hrSubOf(e, mat);
        if (!sb) return null;
        var v = hrVal(e, st.id, sb);
        return typeof v === 'number' ? { val: v, rate: v / sb.full } : v === null ? { absent: true } : null;
      }),
      rk: base.map(function (e) {
        var r = hrRank(e).m[st.id];
        return r ? r.rank : null;
      }),
    };
  });
  // 看总分按名次排；看某一科按这一科最近一次的分数从高到低
  rows.sort(function (a, b) {
    if (mat) {
      var p = a.v[L],
        q = b.v[L],
        pv = p && !p.absent ? p.val : null,
        qv = q && !q.absent ? q.val : null;
      if (pv === null && qv === null) return byNo(a.st, b.st);
      if (pv === null) return 1;
      if (qv === null) return -1;
      return qv - pv;
    }
    var x = a.rk[R],
      y = b.rk[R];
    if (x === null && y === null) return byNo(a.st, b.st);
    if (x === null) return 1;
    if (y === null) return -1;
    return x - y;
  });
  function chg(row) {
    if (!mat) {
      var a = row.rk[R],
        b = R > 0 ? row.rk[R - 1] : null;
      return mvHTML(a !== null && b !== null ? b - a : null);
    }
    var x = row.v[L],
      y = null;
    for (var i = L - 1; i >= 0; i--)
      if (row.v[i] && !row.v[i].absent) {
        y = row.v[i];
        break;
      }
    if (!x || x.absent || !y) return '<span class="muted">—</span>';
    var d = Math.round((x.rate - y.rate) * 1000) / 10;
    return d === 0
      ? '<span class="muted">0</span>'
      : '<span class="' + (d > 0 ? 'up' : 'dn') + '">' + (d > 0 ? '+' : '') + d + '%</span>';
  }
  h +=
    '<div class="grid2 an-grid mt-3"><div class="card" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">每位同学的历次成绩</div><div class="panel-sub">' +
    (mat ? esc(mat) + '分数；变化按得分率算' : '全科总分，小字是班级名次') +
    '；点姓名打开学生档案</div>' +
    '<div class="chips an-mat flex-wrap"><button class="' +
    (!mat ? 'on' : '') +
    '" data-act="an-mat" data-v="">总分</button>' +
    subs
      .map(function (n) {
        return (
          '<button class="' +
          (mat === n ? 'on' : '') +
          '" data-act="an-mat" data-v="' +
          esc(n) +
          '">' +
          esc(n) +
          '</button>'
        );
      })
      .join('') +
    '</div></div>' +
    '<div class="book-wrap"><table class="table table-hover book"><thead><tr><th class="sticky">姓名</th>' +
    cols
      .map(function (e) {
        return '<th class="r" title="' + esc(e.name) + '">' + esc(shortExam(e.name)) + '</th>';
      })
      .join('') +
    '<th class="r">' +
    (mat ? '变化' : '进退') +
    '</th></tr></thead><tbody>' +
    rows
      .map(function (row) {
        return (
          '<tr class="click" data-act="open-stu" data-sid="' +
          row.st.id +
          '"><td class="sticky"><div class="nm">' +
          stuAva(row.st, 22) +
          stuNmH(row.st) +
          '</div></td>' +
          row.v
            .map(function (x) {
              return !x
                ? '<td class="r muted">—</td>'
                : x.absent
                  ? '<td class="r muted">缺</td>'
                  : '<td class="r num heat" style="' +
                    heatBg(x.rate) +
                    '">' +
                    fmtNum(x.val, 1) +
                    (x.rank ? '<small class="rk">' + x.rank + '</small>' : '') +
                    '</td>';
            })
            .join('') +
          '<td class="r num">' +
          chg(row) +
          '</td></tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>';
  // 需要关注
  var down2 = rows.filter(function (row) {
    if (R < 2) return false;
    var a = row.rk[R],
      b = row.rk[R - 1],
      c = row.rk[R - 2];
    return a !== null && b !== null && c !== null && a > b && b > c && a - c >= 5;
  });
  var fl = ls.table
    .map(function (r) {
      return { st: stuById(r.sid), n: hrFailCount(last, r.sid) };
    })
    .filter(function (x) {
      return x.n >= 2;
    })
    .sort(function (a, b) {
      return b.n - a.n;
    });
  var ups = rows
    .map(function (row) {
      var a = row.rk[R],
        b = R > 0 ? row.rk[R - 1] : null;
      return { row: row, d: a !== null && b !== null ? b - a : null };
    })
    .filter(function (x) {
      return x.d !== null && x.d >= 5;
    })
    .sort(function (a, b) {
      return b.d - a.d;
    });
  // 偏科：最近一次里，某一科得分率比自己各科平均低 25 个百分点以上
  var lop = [];
  ls.table.forEach(function (r) {
    var rates = hrSubs(last)
      .map(function (sb) {
        var v = hrVal(last, r.sid, sb);
        return typeof v === 'number' ? { n: sb.name, r: v / sb.full } : null;
      })
      .filter(Boolean);
    if (rates.length < 3) return;
    var avg =
        sum(
          rates.map(function (x) {
            return x.r;
          }),
        ) / rates.length,
      worst = rates.slice().sort(function (a, b) {
        return a.r - b.r;
      })[0];
    if (avg - worst.r >= 0.25) lop.push({ st: stuById(r.sid), n: worst.n, gap: avg - worst.r });
  });
  lop.sort(function (a, b) {
    return b.gap - a.gap;
  });
  h +=
    '<div class="card"><div class="card-title">需要关注</div><div class="panel-sub">看最近几次考试的全科情况</div>' +
    anSec(
      '两科及以上不及格（' + esc(shortExam(last.name)) + '）',
      fl,
      function (x) {
        return anLi(x.st, '<span class="dn">' + x.n + ' 科</span>');
      },
      '没有',
    ) +
    anSec(
      '连续两次退步（累计 5 名以上）',
      down2,
      function (row) {
        return anLi(row.st, '<span class="dn">' + row.rk[R - 2] + ' → ' + row.rk[R] + ' 名</span>');
      },
      R < 2 ? '至少考三次才能看出来' : '没有',
    ) +
    anSec(
      '偏科明显',
      lop,
      function (x) {
        return anLi(x.st, esc(x.n) + ' <span class="dn">低 ' + round1(x.gap * 100) + '%</span>');
      },
      '没有',
    ) +
    anSec(
      ICON.star + ' 最近一次进步 5 名以上',
      ups,
      function (x) {
        return anLi(x.row.st, '<span class="up">↑ ' + x.d + ' 名</span>');
      },
      R < 1 ? '考两次以后能看到' : '暂无',
    ) +
    '<div class="mt-3 d-flex gap-2 flex-wrap"><button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="pmeeting" data-exam="' +
    last.id +
    '">' +
    ICON.spark +
    '家长会发言稿</button><button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="hr-summary">' +
    ICON.spark +
    '班主任工作总结</button></div></div></div>';
  return h;
}

function hrDetailHTML(ex) {
  var cx = anCmpOf('hr', ex),
    es = hrStats(ex),
    cs = cx ? hrStats(cx) : null,
    thr = S.settings.thr,
    one = !hrMulti(ex),
    oneName = one ? hrSubs(ex)[0].name : '';
  if (cx && one !== !hrMulti(cx)) ((cx = null), (cs = null)); // 单科和全科的考试不放在一起比
  var h =
    '<div class="an-sub d-flex align-items-center flex-wrap"><div><b>' +
    esc(ex.name) +
    '</b><span class="muted">' +
    esc(ex.date) +
    ' · ' +
    es.n +
    ' 人参考 · ' +
    es.subs.length +
    ' 科 · 满分 ' +
    es.full +
    '</span></div><div class="grow"></div>' +
    anCmpSelect('hr', ex, cx) +
    '</div>';
  function delta(cur, prev) {
    if (!cs || !cs.n || prev === undefined || prev === null || cur === undefined)
      return '<div class="d muted">—</div>';
    var v = cur - prev;
    if (Math.abs(v) < 1e-9) return '<div class="d muted">与上次持平</div>';
    return (
      '<div class="d ' +
      (v > 0 ? 'up' : 'dn') +
      '">' +
      (v > 0 ? '↑ ' : '↓ ') +
      round1(Math.abs(v) * 100) +
      ' 个百分点 <span class="muted">较' +
      esc(shortExam(cx.name)) +
      '</span></div>'
    );
  }
  h +=
    '<div class="stat-row d-grid mb-3">' +
    '<div class="kpi"><div class="k">' +
    (one ? esc(oneName) + '平均分' : '总分平均') +
    '</div><div class="v">' +
    fmtNum(es.avg, 1) +
    '<small>/ ' +
    es.full +
    '</small></div>' +
    delta(es.rate, cs && cs.rate) +
    '</div>' +
    '<div class="kpi"><div class="k">最高分</div><div class="v">' +
    fmtNum(es.max, 1) +
    '</div><div class="d muted">' +
    stuNmH(stuById(es.table[0].sid)) +
    '</div></div>' +
    '<div class="kpi"><div class="k">及格率 <span class="muted">≥' +
    thr.pass +
    '%</span></div><div class="v">' +
    pct(es.pass) +
    '</div>' +
    delta(es.pass, cs && cs.pass) +
    '</div>' +
    '<div class="kpi"><div class="k">优秀率 <span class="muted">≥' +
    thr.good +
    '%</span></div><div class="v">' +
    pct(es.good) +
    '</div>' +
    delta(es.good, cs && cs.good) +
    '</div>' +
    '<div class="kpi"><div class="k">标准差</div><div class="v">' +
    fmtNum(es.sd, 1) +
    '</div><div class="d muted">越小说明分数越集中</div></div></div>';
  // 本次要点
  var ins = [],
    sorted = es.subs
      .filter(function (s) {
        return s.n;
      })
      .slice()
      .sort(function (a, b) {
        return b.rate - a.rate;
      });
  if (sorted.length > 1)
    ins.push(
      '各科得分率最高的是 <b>' +
        esc(sorted[0].name) +
        '</b>（' +
        pct(sorted[0].rate) +
        '），最低的是 <b>' +
        esc(sorted[sorted.length - 1].name) +
        '</b>（' +
        pct(sorted[sorted.length - 1].rate) +
        '）。',
    );
  var mine = es.subs.filter(function (s) {
    return s.own && s.n;
  })[0];
  if (mine && sorted.length > 1)
    ins.push(
      '你教的' +
        esc(mine.name) +
        '在本班 ' +
        es.subs.length +
        ' 科里排第 <b>' +
        (sorted.indexOf(mine) + 1) +
        '</b>（得分率 ' +
        pct(mine.rate) +
        '）' +
        (exOwn(ex) && ex.cids.length > 1 ? '；和平行班比在上面「我教的' + esc(ownName()) + '」里看' : '') +
        '。',
    );
  if (cs && cs.n) {
    var ch = es.subs
      .map(function (s) {
        var p = cs.subs.filter(function (q) {
          return q.name === s.name;
        })[0];
        return p && p.n && s.n ? { s: s, d: s.rate - p.rate } : null;
      })
      .filter(Boolean)
      .sort(function (a, b) {
        return a.d - b.d;
      });
    if (ch.length && ch[0].d < -0.02)
      ins.push(
        '和「' +
          esc(cx.name) +
          '」比，<b>' +
          esc(ch[0].s.name) +
          '</b> 得分率下降最多（' +
          round1(-ch[0].d * 100) +
          ' 个百分点），可以和任课老师沟通一下。',
      );
  }
  var fails = es.table.filter(function (r) {
    return hrFailCount(ex, r.sid) >= 2;
  });
  if (fails.length) ins.push('有 <b>' + fails.length + '</b> 人两科及以上不及格，名单在右下角「需要关注」。');
  if (ins.length)
    h +=
      '<div class="card insight mb-3"><div class="card-title mb-2">' +
      ICON.spark +
      ' 本次要点</div><ul>' +
      ins
        .map(function (t) {
          return '<li>' + t + '</li>';
        })
        .join('') +
      '</ul></div>';
  h +=
    '<div class="grid2"><div class="card"><div class="card-title">各科平均得分率</div><div class="panel-sub">平均分 ÷ 满分；红线为 ' +
    thr.pass +
    '% 及格线</div>' +
    UI.chart(function (w) {
      return CH.bars(
        es.subs.map(function (s) {
          return {
            label: s.name,
            value: (s.rate || 0) * 100,
            color: s.own ? '#256abf' : undefined,
            tip:
              '<b>' +
              esc(s.name) +
              '</b>（满分 ' +
              s.full +
              '）' +
              (s.own ? '<br>我教的科目' : '') +
              '<br><span class="tk">平均</span> ' +
              fmtNum(s.avg, 1) +
              '<br><span class="tk">最高 / 最低</span> ' +
              s.max +
              ' / ' +
              s.min +
              '<br><span class="tk">及格率</span> ' +
              pct(s.pass) +
              '<br><span class="tk">优秀率</span> ' +
              pct(s.good),
          };
        }),
        w,
        {
          h: 250,
          max: 100,
          ref: thr.pass,
          refLabel: '及格',
          fmt: function (v) {
            return Math.round(v) + '%';
          },
        },
      );
    }) +
    '</div>';
  var bins = 10,
    step = es.full / bins,
    counts = [];
  for (var i = 0; i < bins; i++) counts.push(0);
  es.table.forEach(function (r) {
    counts[Math.min(bins - 1, Math.floor(r.total / step))]++;
  });
  var lo = 0;
  while (lo < bins - 1 && counts[lo] === 0) lo++;
  h +=
    '<div class="card"><div class="card-title">' +
    (one ? '分数段' : '总分分数段') +
    '</div><div class="panel-sub">每段 ' +
    fmtNum(step, 0) +
    ' 分，柱上为人数</div>' +
    UI.chart(function (w) {
      var data = [];
      for (var k = lo; k < bins; k++) {
        var a = Math.round(k * step),
          b = Math.round((k + 1) * step);
        data.push({
          label: a + '–' + b,
          value: counts[k],
          tip: '<b>' + a + '–' + b + ' 分</b><br>' + counts[k] + ' 人（' + pct(counts[k] / es.n) + '）',
          color:
            (k + 1) * step > (es.full * thr.good) / 100
              ? '#256abf'
              : (k + 1) * step <= (es.full * thr.pass) / 100
                ? '#9ec5f4'
                : CH.C.s1,
        });
      }
      return CH.bars(data, w, {
        h: 250,
        fmt: function (v) {
          return String(Math.round(v));
        },
      });
    }) +
    '<div class="legend"><span><i class="sq" style="background:#9ec5f4"></i>不及格段</span><span><i class="sq" style="background:' +
    CH.C.s1 +
    '"></i>及格段</span><span><i class="sq" style="background:#256abf"></i>优秀段</span></div></div></div>';
  // 排名 + 关注
  var cm = cx ? hrRank(cx).m : {},
    sl = hrSubs(ex);
  var moves = es.table.map(function (r) {
    return { r: r, ch: cm[r.sid] ? cm[r.sid].rank - r.rank : null };
  });
  h +=
    '<div class="grid2 mt-3"><div class="card" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">班级排名</div><div class="panel-sub">' +
    (one ? '按' + esc(oneName) + '分数' : '按 ' + sl.length + ' 科总分') +
    '；点姓名打开学生档案</div></div><div class="overflow-auto" style="max-height:480px"><table class="table table-hover"><thead><tr><th>名次</th><th>姓名</th>' +
    sl
      .map(function (s) {
        return '<th class="r">' + esc(s.name) + '</th>';
      })
      .join('') +
    '<th class="r">总分</th>' +
    (cx ? '<th class="r">进退</th>' : '') +
    '</tr></thead><tbody>' +
    moves
      .map(function (m) {
        var st = stuById(m.r.sid);
        return (
          '<tr class="click" data-act="open-stu" data-sid="' +
          st.id +
          '"><td class="num">' +
          m.r.rank +
          '</td><td><div class="nm">' +
          stuAva(st, 22) +
          stuNmH(st) +
          '</div></td>' +
          sl
            .map(function (s) {
              var v = m.r.subs[s.name];
              return (
                '<td class="r num' +
                (typeof v === 'number' && v < (s.full * thr.pass) / 100 ? ' dn' : '') +
                '">' +
                (v === null ? '缺' : v === undefined ? '—' : fmtNum(v, 1)) +
                '</td>'
              );
            })
            .join('') +
          '<td class="r num"><b>' +
          fmtNum(m.r.total, 1) +
          '</b></td>' +
          (cx ? '<td class="r num">' + mvHTML(m.ch) + '</td>' : '') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table></div></div>';
  var ups = moves
    .filter(function (m) {
      return m.ch !== null && m.ch > 0;
    })
    .sort(function (a, b) {
      return b.ch - a.ch;
    });
  var downs = moves
    .filter(function (m) {
      return m.ch !== null && m.ch <= -5;
    })
    .sort(function (a, b) {
      return a.ch - b.ch;
    });
  var fl = es.table
    .map(function (r) {
      return { r: r, n: hrFailCount(ex, r.sid) };
    })
    .filter(function (x) {
      return x.n >= 2;
    })
    .sort(function (a, b) {
      return b.n - a.n;
    });
  h +=
    '<div class="card"><div class="card-title">需要关注</div><div class="panel-sub">' +
    (cx ? '对比「' + esc(cx.name) + '」' : '选择对比考试可看进退步') +
    '</div>' +
    (cx
      ? anSec(
          ICON.star + ' 进步之星',
          ups,
          function (m) {
            return anLi(stuById(m.r.sid), '<span class="up">↑ ' + m.ch + ' 名</span> · 第 ' + m.r.rank);
          },
          '暂无',
          5,
        ) +
        anSec(
          '退步 5 名以上',
          downs,
          function (m) {
            return anLi(stuById(m.r.sid), '<span class="dn">↓ ' + -m.ch + ' 名</span> · 第 ' + m.r.rank);
          },
          '没有明显退步的同学',
        )
      : '') +
    anSec(
      '两科及以上不及格',
      fl,
      function (x) {
        return anLi(stuById(x.r.sid), '<span class="dn">' + x.n + ' 科</span>');
      },
      '没有',
      8,
    ) +
    '<div class="d-flex gap-2 flex-wrap" style="margin-top:14px">' +
    (cx
      ? '<button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="hr-parent-batch" data-exam="' +
        ex.id +
        '" data-cmp="' +
        cx.id +
        '">' +
        ICON.spark +
        '给退步同学家长写消息</button>'
      : '') +
    '<button class="btn btn-light btn-sm" data-act="ai-tpl" data-tpl="pmeeting" data-exam="' +
    ex.id +
    '">' +
    ICON.spark +
    '家长会发言稿</button></div></div></div>';
  // 各科明细
  h +=
    '<div class="card mt-3" style="padding:20px 0 6px"><div style="padding:0 20px"><div class="card-title">各科明细</div><div class="panel-sub">及格 = 满分的 ' +
    thr.pass +
    '%，优秀 = 满分的 ' +
    thr.good +
    '%</div></div><table class="table table-hover"><thead><tr><th>科目</th><th class="r">满分</th><th class="r">平均分</th><th class="r">得分率</th><th class="r">最高</th><th class="r">最低</th><th class="r">及格率</th><th class="r">优秀率</th><th class="r">不及格人数</th>' +
    (cs ? '<th class="r">得分率变化</th>' : '') +
    '</tr></thead><tbody>' +
    es.subs
      .map(function (s) {
        var pss = cs
            ? cs.subs.filter(function (q) {
                return q.name === s.name;
              })[0]
            : null,
          dv = pss && pss.n && s.n ? (s.rate - pss.rate) * 100 : null;
        return (
          '<tr><td><b class="fw-semibold">' +
          esc(s.name) +
          '</b>' +
          (s.own ? ' <span class="badge blue" style="height:18px;font-size:11px">我教</span>' : '') +
          '</td><td class="r num">' +
          s.full +
          '</td><td class="r num">' +
          fmtNum(s.avg, 1) +
          '</td><td class="r num heat" style="' +
          heatBg(s.rate) +
          '">' +
          pct(s.rate) +
          '</td><td class="r num">' +
          (s.max === undefined ? '—' : fmtNum(s.max, 1)) +
          '</td><td class="r num">' +
          (s.min === undefined ? '—' : fmtNum(s.min, 1)) +
          '</td><td class="r num">' +
          pct(s.pass) +
          '</td><td class="r num">' +
          pct(s.good) +
          '</td><td class="r num">' +
          (s.low || 0) +
          '</td>' +
          (cs
            ? '<td class="r num">' +
              (dv === null
                ? '<span class="muted">—</span>'
                : '<span class="' +
                  (dv >= 0 ? 'up' : 'dn') +
                  '">' +
                  (dv >= 0 ? '+' : '') +
                  round1(dv) +
                  '</span>') +
              '</td>'
            : '') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table></div>';
  return h;
}

export { An };
