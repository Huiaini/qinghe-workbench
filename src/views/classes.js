import { putStudent } from '../stores/students.js';
import { records as collections } from '../stores/collections.js';
import { removeClass } from '../stores/students.js';
import { parseTable, UI, ICON } from '../components/shell.js';
import { S, save, reindex } from '../stores/session.js';
import { CLASS_COLORS } from '../stores/schema.js';
import {
  clsById,
  seatKeys,
  deskLayout,
  seatAssign,
  DESK_PER,
  MAX_GROUPS,
  sameGrid,
  normLayout,
  curCls,
  autoLayout,
} from '../stores/classes.js';
import { $, esc, clamp, uid, pad2 } from '../utils/common.js';
import { viewFlip, pushSeatUndo, Cls, renderClsBar, renderDock, drawScene } from './classroom.js';
import { hrCls, isHr, ownName } from '../stores/homeroom.js';
import { openStudentForm, Stu } from './students.js';
import { renderSetBody } from './settings.js';
import { Hw } from './homework.js';
import { An } from './analysis.js';
/* =========================================================
   班级管理 · 新建班级、班级设置（名称、教室、桌椅排列、入座顺序）、删除班级
   入口：课堂页顶部「+」和「班级设置」、学生名单页、设置 → 我教的班级
   ========================================================= */
var CF = null; // 弹窗表单状态

/* 粘贴的名单：有表头就按表头认列；没有表头就每行找名字、学号、性别 */
function rosterParse(text) {
  var rows = parseTable(text || ''),
    out = [];
  if (!rows.length) return out;
  var head = rows[0].map(function (h) {
    return h.replace(/[\s*：:]/g, '');
  });
  var ni = head.indexOf('姓名');
  if (ni < 0) ni = head.indexOf('名字');
  if (ni >= 0) {
    var noi = head.indexOf('学号'),
      gi = head.indexOf('性别');
    rows.slice(1).forEach(function (r) {
      var n = (r[ni] || '').trim();
      if (n)
        out.push({
          name: n,
          no: noi >= 0 ? (r[noi] || '').trim() : '',
          gender: gi >= 0 && /女/.test(r[gi] || '') ? 'F' : 'M',
        });
    });
    return out;
  }
  rows.forEach(function (r) {
    // 一行里可能是「张三」「01 张三 男」「张三、李四、王五」
    var cells = r.length > 1 ? r : String(r[0] || '').split(/[、，,;；\s]+/);
    var isList =
      r.length === 1 &&
      cells.length > 1 &&
      !cells.some(function (x) {
        return /^\d+$|^[男女]$/.test(x);
      });
    if (isList) {
      cells.forEach(function (n) {
        n = n.trim();
        if (n) out.push({ name: n, no: '', gender: 'M' });
      });
      return;
    }
    var p = { name: '', no: '', gender: 'M' };
    cells.forEach(function (x) {
      x = String(x || '').trim();
      if (!x) return;
      if (/^\d+$/.test(x)) {
        if (!p.no) p.no = x;
      } else if (/^[男女]$/.test(x)) p.gender = x === '女' ? 'F' : 'M';
      else if (!p.name) p.name = x;
    });
    if (p.name) out.push(p);
  });
  return out;
}
function freeColor() {
  var used = {};
  S.classes.forEach(function (c) {
    used[(c.color || 0) % CLASS_COLORS.length] = 1;
  });
  for (var i = 0; i < CLASS_COLORS.length; i++) if (!used[i]) return i;
  return S.classes.length % CLASS_COLORS.length;
}
function cfCount() {
  return CF.cid
    ? (clsById(CF.cid) || { students: [] }).students.length
    : rosterParse(($('#cfRoster') || {}).value).length;
}

/* 缩略教室：深色是有人坐的座位，浅色是空位，按入座顺序填 */
function miniClassHTML(lay, n, filledMap) {
  var tpl = [],
    cells = '',
    filled = filledMap || {},
    keys = seatKeys(lay);
  if (!filledMap) for (var i = 0; i < Math.min(n, keys.length); i++) filled[keys[i]] = 1;
  var sd = lay.side || { l: 0, r: 0 },
    sideL = '',
    sideR = '';
  for (var a = sd.l - 1; a >= 0; a--) sideL += '<i class="sd' + (filled['L' + a] ? ' on' : '') + '"></i>';
  for (var b = 0; b < sd.r; b++) sideR += '<i class="sd' + (filled['R' + b] ? ' on' : '') + '"></i>';
  for (var g = 0; g < lay.groups; g++) {
    for (var s = 0; s < lay.per; s++) tpl.push('14px');
    if (g < lay.groups - 1) tpl.push(lay.per === 1 ? '4px' : '10px');
  }
  for (var r = 0; r < lay.rows; r++)
    for (var g2 = 0; g2 < lay.groups; g2++) {
      for (var s2 = 0; s2 < lay.per; s2++)
        cells += '<i' + (filled[r + '-' + (g2 * lay.per + s2)] ? ' class="on"' : '') + '></i>';
      if (g2 < lay.groups - 1) cells += '<span></span>';
    }
  return (
    '<div class="mini-room d-flex flex-column align-items-center gap-2' +
    (viewFlip() ? ' flip' : '') +
    '"><div class="podium-row d-flex align-items-center gap-2">' +
    (sideL ? '<span class="mini-side d-inline-flex">' + sideL + '</span>' : '') +
    '<div class="podium">讲台</div>' +
    (sideR ? '<span class="mini-side d-inline-flex">' + sideR + '</span>' : '') +
    '</div><div class="mini-class" style="grid-template-columns:' +
    tpl.join(' ') +
    '">' +
    cells +
    '</div></div>'
  );
}
function stepper(k, v, min, max) {
  return (
    '<div class="stepper"><button type="button" data-act="cf-step" data-k="' +
    k +
    '" data-d="-1"' +
    (v <= min ? ' disabled' : '') +
    ' aria-label="减少">−</button><b class="num">' +
    v +
    '</b><button type="button" data-act="cf-step" data-k="' +
    k +
    '" data-d="1"' +
    (v >= max ? ' disabled' : '') +
    ' aria-label="增加">+</button></div>'
  );
}
function renderCfLayout() {
  var box = $('#cfLayout');
  if (!box) return;
  var n = cfCount(),
    lo = CF.lo,
    lay = deskLayout(lo, n),
    filledMap = null,
    c0 = CF.cid ? clsById(CF.cid) : null;
  if (c0) {
    var sm = seatAssign({ students: c0.students, seats: cfSeats(c0) }, lay);
    filledMap = {};
    Object.keys(sm.m).forEach(function (k) {
      filledMap[k] = 1;
    });
  }
  var gLabel = lo.per === 1 ? '列数' : '组数';
  var h =
    '<div class="cf-lay"><div class="cf-ctl">' +
    '<div class="field"><label>每张桌子</label><div class="seg light">' +
    DESK_PER.map(function (d) {
      return (
        '<button type="button" class="' +
        (lo.per === d[0] ? 'on' : '') +
        '" data-act="cf-per" data-v="' +
        d[0] +
        '">' +
        d[1] +
        '</button>'
      );
    }).join('') +
    '</div></div>' +
    '<div class="field"><label>行列</label><div class="seg light"><button type="button" class="' +
    (lo.auto ? 'on' : '') +
    '" data-act="cf-auto" data-v="1">按人数自动排</button><button type="button" class="' +
    (!lo.auto ? 'on' : '') +
    '" data-act="cf-auto" data-v="0">自己设定</button></div></div>';
  if (!lo.auto)
    h +=
      '<div class="row2" style="gap:14px"><div class="field"><label>' +
      gLabel +
      (lo.per === 2 ? '（每组一列同桌）' : lo.per === 3 ? '（每组三人一排）' : '') +
      '</label>' +
      stepper('groups', lo.groups, 1, MAX_GROUPS[lo.per]) +
      '</div><div class="field"><label>排数（前后）</label>' +
      stepper('rows', lo.rows, 1, 12) +
      '</div></div>';
  h +=
    '<div class="field"><label>学生坐哪儿</label><div class="chips">' +
    [
      ['row', '按学号横着排'],
      ['col', '按学号一组一组竖着排'],
    ]
      .map(function (o) {
        return (
          '<button type="button" class="' +
          (lo.order === o[0] ? 'on' : '') +
          '" data-act="cf-order" data-v="' +
          o[0] +
          '">' +
          o[1] +
          '</button>'
        );
      })
      .join('') +
    '</div><div class="hint">横着排：1 号坐第一排最左边，往右依次坐；竖着排：先坐满第一组再坐下一组</div></div>';
  var info =
    lay.rows + ' 排 × ' + lay.cols + ' 个座位 = <b>' + lay.cap + '</b> 个座位 · 学生 <b>' + n + '</b> 人';
  var warn = lay.added
    ? '<div class="cf-warn mt-2 text-center">座位比学生少，教室里会自动加到 ' + lay.rows + ' 排，保证每个人都有座位</div>'
    : !lo.auto && lay.cap - n >= lay.cols * 2
      ? '<div class="cf-tip mt-2 text-center">空座位比较多，可以减少 ' + Math.floor((lay.cap - n) / lay.cols) + ' 排</div>'
      : '';
  h +=
    '<div class="field"><label>讲台两边的座位 <span class="muted fw-normal">默认没有</span></label><div class="side-ctl d-flex align-items-center flex-wrap"><span>左边</span>' +
    stepper('sl', lo.side.l, 0, 2) +
    '<span>右边</span>' +
    stepper('sr', lo.side.r, 0, 2) +
    '</div><div class="hint">比如让上课爱讲话的同学坐到讲台边上。加好后在课堂页「调座位」里把学生拖过去</div></div>';
  if (c0 && Object.keys(c0.seats || {}).length && !sameGrid(c0.layout, lo))
    h +=
      '<div class="cf-warn mt-2 text-center text-start" style="margin-bottom:12px">桌椅排列变了，保存后其他同学会按学号重新入座；讲台两边的同学位置不变</div>';
  h +=
    '</div><div class="cf-prev d-flex flex-column align-items-center justify-content-center">' +
    miniClassHTML(lay, n, filledMap) +
    '<div class="muted text-center" style="font-size:12px;margin-top:10px">' +
    info +
    '</div>' +
    warn +
    '</div></div>';
  box.innerHTML = h;
}
/* 班主任：每个老师最多一个班主任班 */
function cfHrHTML(c) {
  var cur = hrCls(),
    on = c ? isHr(c.id) : false;
  return (
    '<label class="chk cf-hr d-flex align-items-start' +
    (on ? ' on' : '') +
    '"><input type="checkbox" id="cfHr"' +
    (on ? ' checked' : '') +
    ' data-chg="cf-hr"><span><b><i class="hr-flag fw-bold">班</i>我是这个班的班主任</b><small>' +
    (cur && !on
      ? '现在的班主任班是「' + esc(cur.name) + '」，勾选后换成这个班（' + esc(cur.name) + ' 的数据都保留）'
      : '可以录这个班所有科目的成绩，管学生档案、考勤、班级课表和值日；其他班只看' + esc(ownName())) +
    '</small></span></label>'
  );
}
UI.chg['cf-hr'] = function (el) {
  el.closest('.cf-hr').classList.toggle('on', el.checked);
};
function openClassForm(cid) {
  var c = cid ? clsById(cid) : null;
  CF = {
    cid: c ? c.id : null,
    lo: normLayout(c ? c.layout : S.classes[0] && S.classes[S.classes.length - 1].layout),
  };
  if (!c) {
    CF.lo.auto = true;
    CF.lo.side = { l: 0, r: 0 };
  }
  var body =
    '<div class="row2"><div class="field"><label>班级名称<span class="req">*</span></label><input class="form-control" id="cfName" value="' +
    esc(c ? c.name : '') +
    '" placeholder="如：初二（5）班" maxlength="20"' +
    (c ? '' : ' autofocus') +
    '></div>' +
    '<div class="field"><label>教室</label><input class="form-control" id="cfRoom" value="' +
    esc(c ? c.room || '' : '') +
    '" placeholder="选填，排课时自动带上"></div></div>' +
    cfHrHTML(c) +
    '<div class="flabel" style="margin:4px 0 10px">桌椅排列</div><div id="cfLayout"></div>';
  if (c) {
    body +=
      '<div class="hr"></div><div class="field mb-0"><label>学生人数</label><div class="d-flex align-items-center gap-2 flex-wrap"><span class="fw-semibold" style="font-size:15px" class="num">' +
      c.students.length +
      ' 人</span><span class="muted me-auto" style="font-size:12px">人数跟着名单走，加减学生座位会自动调整</span>' +
      '<button type="button" class="btn btn-sm btn-light" data-act="cf-stu" data-to="add">' +
      ICON.userplus +
      '添加学生</button><button type="button" class="btn btn-sm btn-light" data-act="cf-stu" data-to="import">' +
      ICON.up +
      '批量导入</button><button type="button" class="btn btn-sm btn-ghost" data-act="cf-stu" data-to="list">管理名单</button></div></div>';
  } else {
    body +=
      '<div class="hr"></div><div class="field mb-0"><label>学生名单 <span class="muted fw-normal">选填，也可以建好后再导入</span></label><textarea class="form-control" id="cfRoster" data-inp="cf-roster" style="min-height:96px;font-size:13px" placeholder="直接粘贴姓名，一行一个；从 Excel 复制带「学号、姓名、性别」表头的几列也可以"></textarea><div class="hint" id="cfRosterInfo"></div></div>';
  }
  UI.modal({
    title: c ? '班级设置 · ' + esc(c.name) : '新建班级',
    wide: true,
    body: body,
    noFocus: !!c,
    foot:
      (c
        ? '<button class="btn btn-ghost" data-act="cls-del" data-id="' +
          c.id +
          '" style="margin-right:auto;color:var(--red)">' +
          ICON.trash +
          '删除这个班级</button>'
        : '') +
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="cf-save">' +
      (c ? '保存' : '创建班级') +
      '</button>',
  });
  renderCfLayout();
}
UI.act['cls-new'] = function () {
  UI.hideCard();
  UI.closePop();
  openClassForm(null);
};
UI.act['cls-edit'] = function (el) {
  UI.hideCard();
  UI.closePop();
  var id = el.getAttribute('data-cid') || el.getAttribute('data-id') || (curCls() || {}).id;
  if (clsById(id)) openClassForm(id);
  else openClassForm(null);
};
UI.act['cf-per'] = function (el) {
  var v = +el.getAttribute('data-v'),
    lo = CF.lo;
  if (v === lo.per) return;
  if (!lo.auto) lo.groups = clamp(Math.round((lo.groups * lo.per) / v), 1, MAX_GROUPS[v]); // 尽量保持教室宽度差不多
  lo.per = v;
  renderCfLayout();
};
UI.act['cf-auto'] = function (el) {
  var lo = CF.lo,
    auto = el.getAttribute('data-v') === '1';
  if (auto === lo.auto) return;
  if (!auto) {
    var a = autoLayout(cfCount(), lo.per);
    lo.groups = a.groups;
    lo.rows = a.rows;
  }
  lo.auto = auto;
  renderCfLayout();
};
function cfSeats(c) {
  // 改了课桌行列时只保留讲台两边的位置
  var out = {},
    seats = c.seats || {},
    keepGrid = sameGrid(c.layout, CF.lo);
  Object.keys(seats).forEach(function (sid) {
    if (keepGrid || !/-/.test(seats[sid])) out[sid] = seats[sid];
  });
  return out;
}
UI.act['cf-step'] = function (el) {
  var k = el.getAttribute('data-k'),
    lo = CF.lo;
  if (k === 'sl' || k === 'sr') {
    var sk = k === 'sl' ? 'l' : 'r';
    lo.side[sk] = clamp(lo.side[sk] + +el.getAttribute('data-d'), 0, 2);
    renderCfLayout();
    return;
  }
  lo[k] = clamp(lo[k] + +el.getAttribute('data-d'), 1, k === 'rows' ? 12 : MAX_GROUPS[lo.per]);
  renderCfLayout();
};
UI.act['cf-order'] = function (el) {
  CF.lo.order = el.getAttribute('data-v');
  renderCfLayout();
};
UI.inp['cf-roster'] = function () {
  var n = rosterParse($('#cfRoster').value).length,
    inf = $('#cfRosterInfo');
  if (inf) inf.textContent = n ? '识别到 ' + n + ' 名学生' : '';
  clearTimeout(CF.t);
  CF.t = setTimeout(renderCfLayout, 200);
};
UI.act['cf-stu'] = function (el) {
  var to = el.getAttribute('data-to'),
    cid = CF.cid;
  UI.closeModal();
  if (to === 'add') openStudentForm(null, { cid: cid });
  else if (to === 'import') {
    Stu.cid = cid;
    UI.act['stu-import']();
    var s = $('#impCls');
    if (s) s.value = cid;
  } else UI.go('students', { sec: cid });
};
UI.act['cf-save'] = function () {
  var name = $('#cfName').value.trim(),
    room = $('#cfRoom').value.trim();
  if (!name) {
    $('#cfName').focus();
    UI.toast('请填写班级名称');
    return;
  }
  if (
    S.classes.some(function (k) {
      return k.name === name && k.id !== CF.cid;
    })
  ) {
    $('#cfName').focus();
    UI.toast('已经有一个「' + name + '」了');
    return;
  }
  var c;
  if (CF.cid) {
    c = clsById(CF.cid);
    var reseat = Object.keys(c.seats || {}).length && !sameGrid(c.layout, CF.lo);
    if (reseat) {
      pushSeatUndo(c);
      c.seats = cfSeats(c);
    }
    c.name = name;
    c.room = room;
    c.layout = normLayout(CF.lo);
    var hrMsg = cfApplyHr(c);
    UI.toast(hrMsg || (reseat ? '已保存，其他同学已按学号重新入座' : '已保存'));
  } else {
    c = {
      id: uid('c'),
      name: name,
      room: room,
      color: freeColor(),
      students: [],
      seats: {},
      layout: normLayout(CF.lo),
    };
    var list = rosterParse(($('#cfRoster') || {}).value);
    list.forEach(function (p, i) {
      putStudent(c, {
        id: uid('stu'),
        name: p.name.slice(0, 20),
        gender: p.gender,
        no: p.no || pad2(i + 1),
        tags: [],
        note: '',
        comments: [],
      });
    });
    collections.classes.add(c);
    S.settings.cur = c.id;
    cfApplyHr(c);
    UI.toast(
      '已创建 ' +
        name +
        (isHr(c.id) ? '（班主任班）' : '') +
        (list.length ? '，导入 ' + list.length + ' 名学生' : '，接着可以添加学生'),
    );
  }
  save();
  UI.closeModal();
  if (UI.page === 'class') {
    Cls.view.fit = true;
    Cls.entered[c.id] = false;
  }
  afterClassChange(c.id);
};
function cfApplyHr(c) {
  var box = $('#cfHr');
  if (!box) return '';
  if (box.checked && !isHr(c.id)) {
    S.settings.hr = c.id;
    return c.name + ' 已设为班主任班';
  }
  if (!box.checked && isHr(c.id)) {
    S.settings.hr = '';
    if (Cls.mode === 'att') Cls.mode = 'daily';
    return '已取消班主任班，档案、考勤和全科成绩都保留';
  }
  return '';
}
function afterClassChange(focusCid) {
  reindex();
  UI.refreshSide();
  if (UI.page === 'class') {
    if (focusCid && clsById(focusCid)) S.settings.cur = focusCid;
    Cls.view.fit = true;
    Cls.hw = null;
    Cls.exam = null;
    renderClsBar();
    renderDock();
    drawScene();
    Cls.renderRail();
  } else if (UI.page === 'settings') renderSetBody();
  else if (UI.page === 'students') {
    if (focusCid) Stu.cid = focusCid;
    Stu.renderTable();
  } else UI.rerender();
}
UI.act['cls-del'] = function (el) {
  var c = clsById(el.getAttribute('data-id'));
  if (!c) return;
  var hwN = S.hw.filter(function (x) {
      return x.cid === c.id;
    }).length,
    exN = S.exams.filter(function (e) {
      return e.cids.indexOf(c.id) >= 0;
    }).length;
  UI.confirm(
    '删除「' + esc(c.name) + '」',
    '这个班的 <b>' +
      c.students.length +
      '</b> 名学生' +
      (exN ? '、' + exN + ' 场考试里的成绩' : '') +
      (hwN ? '、' + hwN + ' 次作业登记' : '') +
      '、课表安排、教学进度和课堂点评' +
      (isHr(c.id) ? '，以及班主任班的学生档案、考勤、全科成绩、班级课表和值日表' : '') +
      '都会一起删除，<b>无法恢复</b>。<br>其他班级不受影响。删除前可以先到 设置 → 数据与备份 导出一份备份。',
    '确定删除',
    function () {
      removeClass(S, c);
      if (Stu.cid === c.id) Stu.cid = '';
      if (Hw.cid === c.id) Hw.cid = '';
      if (An.cid === c.id) An.cid = '';
      save(true);
      UI.closeModal();
      UI.closeDrawer();
      afterClassChange(S.settings.cur);
      UI.toast('已删除 ' + c.name);
    },
    true,
  );
};

export { openClassForm };
