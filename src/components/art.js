import { hash, groupColor, rng, GROUPS } from '../utils/groups.js';
/*
  教师班主任工作台 v6.0 · 个人工作台系列 第 1 期（任课 + 班主任 + 题目管理 + 知识库 + 备课 + 班级大屏）
  Developed by @赛博老爸
  模块化改编版：双击即可在浏览器打开；数据保存在本机浏览器 localStorage，题目图片在 IndexedDB。
  v2.0 把「任课教师工作台」的多班级、课表、教学进度、作业、单科成绩并了进来，班主任班另有全科成绩、档案、考勤、班级课表和值日表。
  v3.0 新增题目管理（题库、组题、批改、错题集）和教室老师视角。
  v4.0 新增知识库（知识体系 + 知识卡片 + 掌握情况），成绩录入和成绩分析并入「成绩管理」，学生形象换成校服。
  v5.0 新增备课（教案设计 + 互动课件）。
  v6.0 新增班级大屏：投在教室大屏上的展示页，分班级荣誉、成绩汇报、班级事务、工作汇报四类，可以从成绩、课表、作业、值日、工作记录里一键生成。
*/

/* =========================================================
   ART · 教室场景与角色（纯 SVG 字符串，无依赖）
   视觉参考：白色 3D 家具 + 右上方打光的长软阴影 + 黑色扁平角色；学生穿藏青色的运动校服（白翻领、白滚边，左胸的校徽是班级的颜色），老师穿衬衫正装、挂工牌
   ========================================================= */
var ART = (function () {
  var INK = '#171717';

  function r1(v) {
    return Math.round(v * 10) / 10;
  }
  function at(o) {
    var s = '';
    for (var k in o) {
      if (o[k] === undefined || o[k] === null || o[k] === false) continue;
      s += ' ' + k + '="' + o[k] + '"';
    }
    return s;
  }
  function T(name, o, inner) {
    return '<' + name + at(o) + (inner === undefined ? '/>' : '>' + inner + '</' + name + '>');
  }
  function rect(x, y, w, h, rx, fill, extra) {
    var o = { x: r1(x), y: r1(y), width: r1(w), height: r1(h) };
    if (rx) o.rx = rx;
    if (fill) o.fill = fill;
    if (extra) for (var k in extra) o[k] = extra[k];
    return T('rect', o);
  }
  function circ(cx, cy, r, fill, extra) {
    var o = { cx: r1(cx), cy: r1(cy), r: r };
    if (fill) o.fill = fill;
    if (extra) for (var k in extra) o[k] = extra[k];
    return T('circle', o);
  }
  function ell(cx, cy, rx, ry, fill, extra) {
    var o = { cx: r1(cx), cy: r1(cy), rx: rx, ry: ry };
    if (fill) o.fill = fill;
    if (extra) for (var k in extra) o[k] = extra[k];
    return T('ellipse', o);
  }
  function path(d, fill, extra) {
    var o = { d: d };
    if (fill) o.fill = fill;
    if (extra) for (var k in extra) o[k] = extra[k];
    return T('path', o);
  }
  function poly(pts, fill, extra) {
    var o = {
      points: pts
        .map(function (p) {
          return r1(p[0]) + ',' + r1(p[1]);
        })
        .join(' '),
    };
    if (fill) o.fill = fill;
    if (extra) for (var k in extra) o[k] = extra[k];
    return T('polygon', o);
  }
  /* 老师视角时，房间整体转 180°；房间里的文字各自再转回来，保持正着读 */
  var FLIPTXT = false;
  function txt(x, y, s, extra) {
    var o = { x: r1(x), y: r1(y) };
    if (extra) for (var k in extra) o[k] = extra[k];
    if (FLIPTXT) o.transform = 'rotate(180 ' + r1(x) + ' ' + r1(y) + ')';
    return T('text', o, s);
  }
  function escx(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ---------- 布局 ---------- */
  /* extra：根据屏幕宽高比加宽教室两侧（放图书角、生物角等），避免左右大片留白 */
  /* flip：老师视角（讲台在下方，学生面朝镜头，上方是后黑板）。座位坐标统一由 L.pos 给出，调用方不用管视角 */
  function layout(rows, pairs, extra, per, side, flip) {
    per = per || 2;
    var sl = side ? side.l | 0 : 0,
      sr = side ? side.r | 0 : 0,
      ns = Math.max(sl, sr);
    var L = { rows: rows, pairs: pairs, per: per, side: { l: sl, r: sr }, flip: !!flip };
    extra = Math.max(0, Math.round(extra || 0));
    L.DW = 92;
    L.DD = 44;
    L.DF = 10;
    L.LEG = 18;
    L.PAIR = L.DW * per;
    L.AISLE = per === 1 ? 34 : 58;
    L.SIDE = 96;
    L.WT = 16;
    var ae = pairs > 1 ? Math.min(per === 1 ? 24 : 56, Math.floor(extra * (per === 1 ? 0.03 : 0.07))) : 0;
    L.AISLE += ae;
    extra -= ae * (pairs - 1);
    var half = Math.min(320, Math.floor(extra / 2)); // 两侧各最多加宽 320，再宽就留一点边距
    L.SIDEL = L.SIDE + half;
    L.SIDER = L.SIDE + half;
    L.FRONT = 214; // 前墙立面高度
    L.PLAT = (ns ? 136 : 92) + (flip ? 70 : 0); // 讲台地台进深（讲台两边放了课桌时加深；老师视角多留一块站老师的地方，免得被底部工具栏挡住）
    L.ROW = 112; // 行距
    L.gridW = pairs * L.PAIR + (pairs - 1) * L.AISLE;
    // 讲台两边放课桌：讲台地台要够宽，教室不够宽就把两侧加宽
    var pNeed = ns ? 240 + 2 * (44 + ns * L.DW + 20) : 0;
    if (ns && pNeed + 2 * L.WT + 24 > L.gridW + L.SIDEL + L.SIDER + 2 * L.WT) {
      var addW = Math.ceil((pNeed + 24 - L.gridW - L.SIDEL - L.SIDER) / 2);
      L.SIDEL += addW;
      L.SIDER += addW;
    }
    L.W = L.gridW + L.SIDEL + L.SIDER + 2 * L.WT;
    L.pw = Math.max(Math.min(L.gridW + 60, 900), pNeed);
    L.gx0 = L.WT + L.SIDEL;
    L.gx1 = L.gx0 + L.gridW;
    L.row0 = L.FRONT + L.PLAT + 36;
    L.BACK = 96;
    L.H = L.row0 + rows * L.ROW + L.BACK + L.WT;
    L.seatX = function (c) {
      var p = Math.floor(c / per),
        s = c % per;
      return L.gx0 + p * (L.PAIR + L.AISLE) + s * L.DW;
    };
    L.seatY = function (r) {
      return L.row0 + r * L.ROW;
    };
    L.headX = function (c) {
      return L.seatX(c) + L.DW / 2;
    };
    L.headY = function (r) {
      return L.seatY(r) + L.DD + 2;
    };
    // 讲台两边的座位：L0 / R0 紧挨讲桌，往外依次是 L1 / R1
    var lecX = (L.W - 240) / 2;
    L.pos = function (key) {
      var x, y;
      if (key.charAt(0) === 'L' || key.charAt(0) === 'R') {
        var i = +key.slice(1);
        y = L.FRONT + 14;
        x = key.charAt(0) === 'L' ? lecX - 44 - (i + 1) * L.DW : lecX + 240 + 44 + i * L.DW;
      } else {
        var q = key.split('-');
        x = L.seatX(+q[1]);
        y = L.seatY(+q[0]);
      }
      return { x: x, y: y, cx: x + L.DW / 2, cy: y + L.DD + 2 };
    };
    // 老师视角：整间教室绕地面中心转 180°。每个座位占一条 116 高的带子：上面椅背、中间学生、下面课桌
    L.C2 = L.FRONT + L.H - L.WT;
    if (flip) {
      var posN = L.pos;
      L.lecY = L.H - L.WT - L.PLAT + 10;
      L.pos = function (key) {
        var p = posN(key),
          x = L.W - p.x - L.DW,
          side = !/-/.test(key);
        var t = side ? L.lecY - 52 : L.C2 - p.y - 110;
        return { x: x, y: t + 56, cx: x + L.DW / 2, cy: t + 34, t: t };
      };
    }
    return L;
  }

  /* ---------- 公共 defs ---------- */
  function defs() {
    return (
      '<defs>' +
      '<filter id="fxShadow" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="9"/></filter>' +
      '<filter id="fxShadowS" x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.2"/></filter>' +
      '<filter id="fxLight" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="7"/></filter>' +
      '<linearGradient id="gFloor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#efefed"/><stop offset="1" stop-color="#f3f3f1"/></linearGradient>' +
      '<linearGradient id="gWall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f9f9f8"/><stop offset=".8" stop-color="#f1f1ef"/><stop offset="1" stop-color="#e9e9e7"/></linearGradient>' +
      '<linearGradient id="gDeskTop" x1="0" y1="0" x2=".3" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#f5f5f4"/></linearGradient>' +
      '<linearGradient id="gDeskFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e9e9e8"/><stop offset="1" stop-color="#dededc"/></linearGradient>' +
      '<linearGradient id="gChair" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#eeeeed"/></linearGradient>' +
      '<linearGradient id="gChalk" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2d3833"/><stop offset="1" stop-color="#222b27"/></linearGradient>' +
      '<linearGradient id="gScreen" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4b9bff"/><stop offset="1" stop-color="#2a6fe0"/></linearGradient>' +
      '<linearGradient id="gPlat" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f7f7f6"/><stop offset="1" stop-color="#fbfbfa"/></linearGradient>' +
      '<linearGradient id="gLectFace" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f4f4f3"/><stop offset="1" stop-color="#e7e7e5"/></linearGradient>' +
      '<linearGradient id="gWallAO" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".07"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="gWallAOx" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="gWallAOxr" x1="1" y1="0" x2="0" y2="0"><stop offset="0" stop-color="#000" stop-opacity=".05"/><stop offset="1" stop-color="#000" stop-opacity="0"/></linearGradient>' +
      '<linearGradient id="gGlass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#d9e9fb"/><stop offset="1" stop-color="#eef5fd"/></linearGradient>' +
      '<pattern id="pTiles" width="88" height="88" patternUnits="userSpaceOnUse"><path d="M88 0H0V88" fill="none" stroke="#000" stroke-opacity=".03"/></pattern>' +
      '</defs>'
    );
  }

  /* ---------- 校服（运动款）：藏青色外套，袖子浅一档，中间一道白色滚边；白翻领、拉链，左胸一枚班级颜色的校徽 ----------
     整体是深色的，和黑色的小人是一个调子，不抢眼；班级的颜色只留在校徽这一个小点上。
     身体是左右对称的拱形：左下 → 头的正下方 → 右下，两段三次贝塞尔；往里收一圈就是躯干，外面那一圈是袖子 */
  var UNI_BODY = '#28324b',
    UNI_ARM = '#3f4c6c',
    UNI_LINE = '#e9edf4',
    UNI_COLOR = '#2f7ff0';
  var DOME = {
    stu: [
      [-22, 44],
      [-23, 24],
      [-14, 12],
      [0, 12],
    ],
    ava: [
      [-26, 58],
      [-27, 32],
      [-16, 18],
      [0, 18],
    ],
  };
  function mix(a, b, t) {
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  }
  function cut(p, t) {
    var a = mix(p[0], p[1], t),
      b = mix(p[1], p[2], t),
      c = mix(p[2], p[3], t),
      d = mix(a, b, t),
      e = mix(b, c, t),
      f = mix(d, e, t);
    return [
      [p[0], a, d, f],
      [f, e, c, p[3]],
    ];
  }
  function seg(p, t0, t1) {
    return cut(cut(p, t0)[1], (t1 - t0) / (1 - t0))[0];
  }
  function P(a) {
    return r1(a[0]) + ' ' + r1(a[1]);
  }
  function PM(a) {
    return r1(-a[0]) + ' ' + r1(a[1]);
  }
  function domeD(p) {
    return (
      'M' +
      P(p[0]) +
      ' C' +
      P(p[1]) +
      ' ' +
      P(p[2]) +
      ' ' +
      P(p[3]) +
      ' C' +
      PM(p[2]) +
      ' ' +
      PM(p[1]) +
      ' ' +
      PM(p[0]) +
      ' Z'
    );
  }
  /* 拱形往里收一圈（底边不动） */
  function inset(p, k) {
    var bot = p[0][1];
    return p.map(function (a) {
      return [a[0] * k, bot + (a[1] - bot) * k];
    });
  }
  /* 躯干和袖子之间的滚边：沿着收进去的拱形，从下摆画到肩膀，左右各一道 */
  function pipeD(p, t1) {
    var s = seg(p, 0, t1);
    return (
      'M' +
      P(s[0]) +
      ' C' +
      P(s[1]) +
      ' ' +
      P(s[2]) +
      ' ' +
      P(s[3]) +
      ' M' +
      PM(s[0]) +
      ' C' +
      PM(s[1]) +
      ' ' +
      PM(s[2]) +
      ' ' +
      PM(s[3])
    );
  }
  var UNI = {};
  /* 外套本体：p 是身体的拱形，w 是线条的粗细倍数（头像比教室里的小人大一号） */
  function uniBody(p, w) {
    var k = p === DOME.ava ? 'a' : 's';
    if (!UNI[k]) {
      var q = inset(p, 0.8);
      UNI[k] = { arm: domeD(p), body: domeD(q), pipe: pipeD(q, 0.7) };
    }
    var u = UNI[k];
    return (
      path(u.arm, UNI_ARM, { class: 'body' }) +
      path(u.body, UNI_BODY) +
      path(u.pipe, 'none', { stroke: UNI_LINE, 'stroke-width': r1(1.6 * w), 'stroke-linecap': 'round' })
    );
  }
  /* 背面：后领是一弯白边 */
  function uniBack() {
    return (
      '<g class="uni">' +
      uniBody(DOME.stu, 1) +
      path('M-11 14.6 Q0 20.4 11 14.6 L11.8 18.6 Q0 24.6 -11.8 18.6 Z', UNI_LINE) +
      '</g>'
    );
  }
  /* 正面：top 是拱形最高点（领口在它下面一点）；uni 是校徽的颜色 */
  function uniFront(p, uni, top) {
    var w = p === DOME.ava ? 1.18 : 1,
      neck = r1(top + 8 * w),
      k = p === DOME.ava ? 'ca' : 'cs';
    if (!UNI[k]) {
      UNI[k] = {
        zip: 'M0 ' + neck + ' L0 ' + p[0][1],
        // 翻领：两片白色的小三角，领尖朝下
        collar:
          'M' +
          r1(-10.6 * w) +
          ' ' +
          r1(top + 2.4 * w) +
          ' L' +
          r1(-0.45 * w) +
          ' ' +
          neck +
          ' L' +
          r1(-6.8 * w) +
          ' ' +
          r1(top + 12.6 * w) +
          ' Z M' +
          r1(10.6 * w) +
          ' ' +
          r1(top + 2.4 * w) +
          ' L' +
          r1(0.45 * w) +
          ' ' +
          neck +
          ' L' +
          r1(6.8 * w) +
          ' ' +
          r1(top + 12.6 * w) +
          ' Z',
      };
    }
    var u = UNI[k];
    return (
      '<g class="uni">' +
      uniBody(p, w) +
      path(u.zip, 'none', { stroke: UNI_LINE, 'stroke-opacity': 0.5, 'stroke-width': r1(1.1 * w) }) +
      path(u.collar, UNI_LINE) +
      circ(r1(7.6 * w), r1(top + 19.5 * w), r1(2.2 * w), uni, {
        class: 'crest',
        stroke: UNI_LINE,
        'stroke-width': r1(0.8 * w),
      }) +
      '</g>'
    );
  }
  /* 举起来的手：袖子 + 一道滚边 + 手。side = 1 画在右边（背面），-1 画在左边（正面） */
  function sleeveUp(side) {
    var k = side;
    return (
      path('M' + 14 * k + ' 16 C ' + 20 * k + ' 4 ' + 23 * k + ' -10 ' + 22 * k + ' -27', 'none', {
        stroke: UNI_ARM,
        'stroke-width': 8,
        'stroke-linecap': 'round',
      }) +
      path(
        'M' + 16 * k + ' 12 C ' + r1(20.8 * k) + ' 3 ' + r1(23.3 * k) + ' -10 ' + r1(22.6 * k) + ' -24',
        'none',
        { stroke: UNI_LINE, 'stroke-width': 1.5, 'stroke-linecap': 'round' },
      ) +
      circ(22 * k, -33, 5.6, INK)
    );
  }

  /* ---------- 角色：学生（背面坐姿，原点=头部中心） ---------- */
  function studentFigure(st, color, uni) {
    var g = st.gender === 'F';
    uni = uni || UNI_COLOR;
    var v = hash(st.id || st.name) % 3;
    var s = '';
    // 举手的手臂（默认隐藏）
    s += '<g class="arm">' + sleeveUp(1) + '</g>';
    // 身体：校服（背面）
    s += uniBack();
    // 头部
    var head = '';
    if (g) {
      if (v === 0) {
        // 双马尾
        head +=
          ell(-17, 9, 6.2, 10, INK, { transform: 'rotate(28 -17 9)' }) +
          ell(17, 9, 6.2, 10, INK, { transform: 'rotate(-28 17 9)' });
        head += circ(-14.5, 1.5, 2.6, color) + circ(14.5, 1.5, 2.6, color);
      } else if (v === 1) {
        // 波波头
        head += path('M-19 -2 C-21 10 -19 18 -13 20 L13 20 C19 18 21 10 19 -2 Z', INK);
        head += rect(8, -13, 7, 3.2, 1.6, color, { transform: 'rotate(-30 11 -11)' });
      } else {
        // 丸子头
        head += circ(0, -18, 8.5, INK);
        head += rect(-6, -12.5, 12, 3.2, 1.6, color);
      }
    } else {
      head += circ(-16.5, 2, 4.4, INK) + circ(16.5, 2, 4.4, INK); // 耳朵
    }
    head += circ(0, 0, 17, INK);
    if (g) {
      if (v === 0) head += path('M-2 -21 C 2 -26 9 -25 10 -19 C 6 -21 3 -20 -2 -21 Z', INK);
      if (v === 1) head += path('M-17 -4 C -15 -18 15 -18 17 -4 C 9 -12 -9 -12 -17 -4 Z', INK);
    } else {
      if (v === 0) head += path('M-7 -14 L-5 -23 L-1 -16 L3 -25 L5 -15 L10 -21 L9 -12 Z', INK);
      else if (v === 1) head += path('M-12 -12 C -10 -24 6 -27 14 -18 C 8 -19 2 -18 -2 -14 Z', INK);
      else head += path('M-3 -16 C -2 -24 5 -26 8 -22 C 4 -21 2 -19 2 -15 Z', INK);
    }
    // 正脸（回头时显示）
    head +=
      '<g class="face">' +
      ell(-6.6, -0.5, 4.3, 5.1, '#fff') +
      ell(6.6, -0.5, 4.3, 5.1, '#fff') +
      circ(-5.6, 0.4, 2.3, INK) +
      circ(7.6, 0.4, 2.3, INK) +
      ell(-11, 7, 3, 1.7, '#ff8f86', { opacity: '.55' }) +
      ell(11, 7, 3, 1.7, '#ff8f86', { opacity: '.55' }) +
      '</g>';
    s += '<g class="head">' + head + '</g>';
    s +=
      '<g class="zz">' +
      txt(16, -18, 'z', { 'font-size': 11, 'font-weight': 700, fill: '#9a9a9a' }) +
      txt(24, -28, 'z', { 'font-size': 8, 'font-weight': 700, fill: '#b5b5b5' }) +
      '</g>';
    return s;
  }

  /* ---------- 角色：学生（正面坐姿，老师视角用；原点=头部中心，脸一直露着） ---------- */
  function studentFront(st, color, uni) {
    var g = st.gender === 'F';
    uni = uni || UNI_COLOR;
    var v = hash(st.id || st.name) % 3;
    var s = '';
    // 举手：学生的右手在画面左边
    s += '<g class="arm">' + sleeveUp(-1) + '</g>';
    s += uniFront(DOME.stu, uni, 12);
    var head = '';
    if (g) {
      if (v === 0)
        head +=
          ell(-17, 9, 6.2, 10, INK, { transform: 'rotate(28 -17 9)' }) +
          ell(17, 9, 6.2, 10, INK, { transform: 'rotate(-28 17 9)' }) +
          circ(-14.5, 1.5, 2.6, color) +
          circ(14.5, 1.5, 2.6, color);
      else if (v === 1) head += path('M-19 -2 C-21 10 -19 18 -13 20 L13 20 C19 18 21 10 19 -2 Z', INK);
      else head += circ(0, -18, 8.5, INK) + rect(-6, -12.5, 12, 3.2, 1.6, color);
    } else head += circ(-16.5, 2, 4.4, INK) + circ(16.5, 2, 4.4, INK);
    head += circ(0, 0, 17, INK);
    if (g) {
      if (v === 1) head += rect(-15, -13, 7, 3.2, 1.6, color, { transform: 'rotate(30 -11 -11)' });
    } else if (v === 0) head += path('M-7 -14 L-5 -23 L-1 -16 L3 -25 L5 -15 L10 -21 L9 -12 Z', INK);
    else if (v === 1) head += path('M12 -12 C 10 -24 -6 -27 -14 -18 C -8 -19 -2 -18 2 -14 Z', INK);
    else head += path('M3 -16 C 2 -24 -5 -26 -8 -22 C -4 -21 -2 -19 -2 -15 Z', INK);
    head +=
      '<g class="face-f">' +
      ell(-6.6, 1, 4.3, 5.1, '#fff') +
      ell(6.6, 1, 4.3, 5.1, '#fff') +
      '<g class="eyes">' +
      circ(-6.2, 2.2, 2.3, INK) +
      circ(7, 2.2, 2.3, INK) +
      '</g>' +
      ell(-11, 8.5, 3, 1.7, '#ff8f86', { opacity: '.55' }) +
      ell(11, 8.5, 3, 1.7, '#ff8f86', { opacity: '.55' }) +
      '</g>';
    s += '<g class="head">' + head + '</g>';
    s +=
      '<g class="zz">' +
      txt(16, -18, 'z', { 'font-size': 11, 'font-weight': 700, fill: '#9a9a9a' }) +
      txt(24, -28, 'z', { 'font-size': 8, 'font-weight': 700, fill: '#b5b5b5' }) +
      '</g>';
    return s;
  }

  /* ---------- 角色：老师（背影，老师视角站在讲台后面） ---------- */
  function teacherBack(t) {
    var f = t.gender === 'F',
      s = '';
    s +=
      '<g class="t-arm">' +
      path('M30 44 C 42 26 46 8 48 -12', 'none', {
        stroke: INK,
        'stroke-width': 11,
        'stroke-linecap': 'round',
      }) +
      circ(48, -15, 6.5, INK) +
      path('M49 -18 L 62 -72', 'none', { stroke: '#c9a46c', 'stroke-width': 3, 'stroke-linecap': 'round' }) +
      '</g>';
    s += path('M-44 92 C-46 52 -30 26 0 26 C30 26 46 52 44 92 Z', INK);
    // 衬衫领子（从后面看是一圈白边）
    s += path('M-12 23 Q0 30 12 23 L12.5 28.5 Q0 35.5 -12.5 28.5 Z', '#fff');
    var head = '';
    if (f) head += circ(0, -26, 12, INK);
    else head += circ(-22.5, 3, 5.5, INK) + circ(22.5, 3, 5.5, INK);
    head += circ(0, 0, 23, INK);
    if (f) head += rect(-8, -17.5, 16, 4.4, 2.2, '#ef5b4c');
    else
      head += path('M-8 -22 C -2 -26 6 -25 10 -21', 'none', {
        stroke: '#3b3b3a',
        'stroke-width': 1.3,
        'stroke-linecap': 'round',
      });
    s += '<g class="t-head">' + head + '</g>';
    return s;
  }

  /* ---------- 角色：头像（正面，用于卡片） ---------- */
  function avatar(st, size, opts) {
    opts = opts || {};
    var color = opts.color || groupColor(st.group || 0);
    var g = st.gender === 'F';
    var v = hash(st.id || st.name) % 3;
    var s = '';
    s += uniFront(DOME.ava, opts.uni || UNI_COLOR, 18);
    var head = '';
    if (g) {
      if (v === 0) {
        head +=
          ell(-17, 9, 6.2, 10, INK, { transform: 'rotate(28 -17 9)' }) +
          ell(17, 9, 6.2, 10, INK, { transform: 'rotate(-28 17 9)' }) +
          circ(-14.5, 1.5, 2.6, color) +
          circ(14.5, 1.5, 2.6, color);
      } else if (v === 1) {
        head += path('M-19 -2 C-21 10 -19 18 -13 20 L13 20 C19 18 21 10 19 -2 Z', INK);
      } else {
        head += circ(0, -18, 8.5, INK) + rect(-6, -12.5, 12, 3.2, 1.6, color);
      }
    } else {
      head += circ(-16.5, 2, 4.4, INK) + circ(16.5, 2, 4.4, INK);
    }
    head += circ(0, 0, 17, INK);
    if (g) {
      if (v === 1) head += rect(8, -13, 7, 3.2, 1.6, color, { transform: 'rotate(-30 11 -11)' });
    } else {
      if (v === 0) head += path('M-7 -14 L-5 -23 L-1 -16 L3 -25 L5 -15 L10 -21 L9 -12 Z', INK);
      else if (v === 1) head += path('M-12 -12 C -10 -24 6 -27 14 -18 C 8 -19 2 -18 -2 -14 Z', INK);
      else head += path('M-3 -16 C -2 -24 5 -26 8 -22 C 4 -21 2 -19 2 -15 Z', INK);
    }
    head +=
      ell(-6.6, -0.5, 4.3, 5.1, '#fff') +
      ell(6.6, -0.5, 4.3, 5.1, '#fff') +
      circ(-5.6, 0.4, 2.3, INK) +
      circ(7.6, 0.4, 2.3, INK);
    head +=
      ell(-11, 7, 3, 1.7, '#ff8f86', { opacity: '.55' }) + ell(11, 7, 3, 1.7, '#ff8f86', { opacity: '.55' });
    s += head;
    var bg = opts.bg === false ? '' : circ(0, 8, 46, opts.bg || '#f3f3f2');
    return (
      '<svg class="ava" viewBox="-46 -38 92 92" width="' +
      size +
      '" height="' +
      size +
      '" aria-hidden="true">' +
      bg +
      '<g transform="translate(0,6)">' +
      s +
      '</g></svg>'
    );
  }

  /* ---------- 角色：老师（正面站立，原点=头部中心） ---------- */
  function teacherFigure(t) {
    var f = t.gender === 'F';
    var s = '';
    // 指示棒手臂（默认隐藏，点名/讲课时抬起）
    s +=
      '<g class="t-arm">' +
      path('M30 44 C 44 30 52 14 58 -4', 'none', {
        stroke: INK,
        'stroke-width': 11,
        'stroke-linecap': 'round',
      }) +
      circ(59, -7, 6.5, INK) +
      path('M60 -8 L 92 -56', 'none', { stroke: '#c9a46c', 'stroke-width': 3, 'stroke-linecap': 'round' }) +
      '</g>';
    s += path('M-44 92 C-46 52 -30 26 0 26 C30 26 46 52 44 92 Z', INK);
    if (f) {
      // 白衬衫小圆领 + 红色挂绳工牌
      s += path(
        'M0 29 C-5 26.5 -13 24.5 -17 27 C-17.5 34 -9 38.5 0 35 C9 38.5 17.5 34 17 27 C13 24.5 5 26.5 0 29 Z',
        '#fff',
      );
      s += path('M-8.5 34 L0 60 L8.5 34', 'none', {
        stroke: '#ef5b4c',
        'stroke-width': 2.2,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round',
      });
      s +=
        rect(-7, 57, 14, 18, 2.2, '#fff') +
        rect(-7, 57, 14, 4.4, 2.2, '#ef5b4c') +
        rect(-4, 65, 8, 1.6, 0.8, '#d5d5d2') +
        rect(-4, 68.4, 5.5, 1.6, 0.8, '#d5d5d2');
    } else {
      s += path('M-10 26 L0 42 L10 26 Z', '#fff');
      s += path('M-3.6 33 L3.6 33 L5.4 62 L0 69 L-5.4 62 Z', '#2f7ff0');
      s += rect(-28, 58, 13, 17, 2, '#fff') + rect(-28, 58, 13, 4, 2, '#2f7ff0');
    }
    var head = '';
    if (f) {
      // 丸子头：头顶发髻 + 发圈，两侧头发收在耳上
      head += circ(3, -29, 12, INK);
      head += path('M-4 -33 C 0 -40 10 -38 11 -30', 'none', {
        stroke: '#3b3b3a',
        'stroke-width': 1.6,
        'stroke-linecap': 'round',
      });
    } else {
      head += circ(-22.5, 3, 5.5, INK) + circ(22.5, 3, 5.5, INK);
    }
    head += circ(0, 0, 23, INK);
    if (f) {
      head += path('M-20 -10 C -14 -22 6 -26 18 -14', 'none', {
        stroke: '#3b3b3a',
        'stroke-width': 1.4,
        'stroke-linecap': 'round',
      });
      head += rect(-5, -24.5, 16, 4.4, 2.2, '#ef5b4c', { transform: 'rotate(-5 3 -22)' });
      head +=
        circ(-15.5, -14.5, 2.4, '#ffffff', { opacity: '.9' }) +
        circ(-12, -17.5, 2.4, '#ffffff', { opacity: '.9' });
    } else
      head += path('M-18 -12 C -16 -30 12 -36 24 -16 C 22 -22 12 -22 6 -20 C 2 -27 -10 -24 -18 -12 Z', INK);
    head += ell(-8.5, 1, 4.6, 5.4, '#fff') + ell(8.5, 1, 4.6, 5.4, '#fff');
    head += '<g class="t-pupil">' + circ(-8, 2.4, 2.5, INK) + circ(9, 2.4, 2.5, INK) + '</g>';
    if (f) {
      head += path('M-13 -4.5 L-15.5 -7', 'none', {
        stroke: INK,
        'stroke-width': 1.6,
        'stroke-linecap': 'round',
      });
      head += path('M13 -4.5 L15.5 -7', 'none', {
        stroke: INK,
        'stroke-width': 1.6,
        'stroke-linecap': 'round',
      });
      head +=
        ell(-14, 10, 3.4, 2, '#ff8f86', { opacity: '.5' }) +
        ell(14, 10, 3.4, 2, '#ff8f86', { opacity: '.5' });
    } else {
      head += rect(-16, -6, 15, 13, 4, 'none', { stroke: '#fff', 'stroke-width': 1.7 });
      head += rect(1, -6, 15, 13, 4, 'none', { stroke: '#fff', 'stroke-width': 1.7 });
      head += path('M-1 -1 L1 -1', 'none', { stroke: '#fff', 'stroke-width': 1.7 });
    }
    s += '<g class="t-head">' + head + '</g>';
    return s;
  }
  function teacherAvatar(t, size, bg) {
    return (
      '<svg class="ava" viewBox="-60 -50 120 120" width="' +
      size +
      '" height="' +
      size +
      '" aria-hidden="true">' +
      (bg === false ? '' : circ(0, 10, 60, bg || '#f3f3f2')) +
      '<g transform="translate(0,4)">' +
      teacherFigure(t) +
      '</g></svg>'
    );
  }

  /* ---------- 课桌 ---------- */
  var BOOK = ['#efe4d1', '#dbe7f6', '#f2dada', '#dfeee1', '#ebe9e4', '#f6ecc9'];
  var SPINE = ['#cdb894', '#9fbde3', '#dfa9a9', '#a8cdb0', '#c9c6be', '#e2c66e'];
  function deskProps(x, y, W, seed) {
    var R = rng(seed),
      s = '';
    var leftKind = Math.floor(R() * 4),
      rightKind = Math.floor(R() * 4);
    function books(bx, by) {
      var n = 2 + Math.floor(R() * 2),
        out = '';
      for (var i = 0; i < n; i++) {
        var c = Math.floor(R() * BOOK.length);
        var ang = r1((R() - 0.5) * 14);
        var ox = bx + i * 1.6,
          oy = by - i * 2.2;
        out +=
          '<g transform="rotate(' +
          ang +
          ' ' +
          r1(ox + 10) +
          ' ' +
          r1(oy + 13) +
          ')">' +
          rect(ox, oy, 21, 26, 1.5, BOOK[c], { stroke: SPINE[c], 'stroke-width': 0.8 }) +
          rect(ox, oy, 3, 26, 1, SPINE[c]) +
          '</g>';
      }
      return out;
    }
    function openBook(bx, by) {
      return (
        '<g transform="rotate(' +
        r1((R() - 0.5) * 10) +
        ' ' +
        r1(bx + 13) +
        ' ' +
        r1(by + 10) +
        ')">' +
        rect(bx, by, 26, 19, 1.5, '#fff', { stroke: '#dcdcda', 'stroke-width': 0.8 }) +
        path('M' + r1(bx + 13) + ' ' + r1(by + 1) + 'V' + r1(by + 18), 'none', {
          stroke: '#d6d6d3',
          'stroke-width': 0.8,
        }) +
        path(
          'M' +
            r1(bx + 3) +
            ' ' +
            r1(by + 6) +
            'h7M' +
            r1(bx + 3) +
            ' ' +
            r1(by + 10) +
            'h7M' +
            r1(bx + 3) +
            ' ' +
            r1(by + 14) +
            'h5M' +
            r1(bx + 16) +
            ' ' +
            r1(by + 6) +
            'h7M' +
            r1(bx + 16) +
            ' ' +
            r1(by + 10) +
            'h6',
          'none',
          { stroke: '#cfcfcc', 'stroke-width': 0.9 },
        ) +
        '</g>'
      );
    }
    function bottle(bx, by) {
      var caps = ['#2f7ff0', '#e5483b', '#14b0a6', '#f2b01e', '#171717'];
      return (
        circ(bx, by, 6.2, '#eaf3fc', { stroke: '#bcd5ee', 'stroke-width': 0.9 }) +
        circ(bx, by, 3.2, caps[Math.floor(R() * caps.length)])
      );
    }
    function pencil(bx, by) {
      var cs = ['#171717', '#e5483b', '#2f7ff0', '#7a5af5', '#f2b01e'];
      return (
        '<g transform="rotate(' +
        r1((R() - 0.5) * 12) +
        ' ' +
        r1(bx + 11) +
        ' ' +
        r1(by + 4) +
        ')">' +
        rect(bx, by, 22, 7, 3.5, cs[Math.floor(R() * cs.length)]) +
        rect(bx + 3, by + 3, 10, 1.6, 0.8, '#fff', { opacity: '.6' }) +
        '</g>'
      );
    }
    var L = [books, openBook, pencil, books];
    var Rr = [bottle, books, openBook, pencil];
    var lk = L[leftKind];
    if (lk === pencil) s += pencil(x + 5, y + 30);
    else if (lk === openBook) s += openBook(x + 3, y + 19);
    else s += lk(x + 5, y + 15);
    var rk = Rr[rightKind];
    if (rk === bottle) s += bottle(x + W - 13, y + 30);
    else if (rk === pencil) s += pencil(x + W - 27, y + 30);
    else if (rk === openBook) s += openBook(x + W - 29, y + 19);
    else s += rk(x + W - 29, y + 15);
    return s;
  }
  function desk(L, x, y) {
    var W = L.DW,
      D = L.DD,
      F = L.DF,
      G = L.LEG,
      s = '';
    s += rect(x + 4, y + D + F - 2, W - 8, G - 2, 2, '#000', { 'fill-opacity': '.045' });
    s += rect(x + 6, y + D + F - 3, 4, G, 1, '#d2d3d5') + rect(x + W - 10, y + D + F - 3, 4, G, 1, '#d2d3d5');
    s += rect(x + 0.5, y + D - 2, W - 1, F + 2, 2, 'url(#gDeskFace)');
    s += rect(x + 4, y + D + 1, W - 8, F - 4, 1, '#d4d4d2');
    s += rect(x, y, W, D, 3, 'url(#gDeskTop)', { stroke: '#e3e3e1', 'stroke-width': 0.8 });
    return s;
  }
  function chairSeat(cx, cy) {
    return rect(cx - 25, cy + 20, 50, 15, 5, '#f0f0ef', { stroke: '#e0e0de', 'stroke-width': 0.8 });
  }
  function chairBack(cx, cy) {
    return (
      rect(cx - 20, cy + 50, 3.4, 14, 1, '#cfd0d2') +
      rect(cx + 16.6, cy + 50, 3.4, 14, 1, '#cfd0d2') +
      rect(cx - 24, cy + 32, 48, 20, 6, 'url(#gChair)', { stroke: '#dfdfdd', 'stroke-width': 0.8 }) +
      rect(cx - 18, cy + 35, 36, 2.4, 1.2, '#fff')
    );
  }

  /* ---------- 阴影 ---------- */
  function deskShadow(L, x, y) {
    var W = L.DW,
      D = L.DD;
    return poly(
      [
        [x + W - 2, y + 4],
        [x + W - 2, y + D],
        [x + 2, y + D],
        [x - 40, y + D + 50],
        [x + W - 46, y + D + 50],
        [x + W - 30, y + 30],
      ],
      '#000',
      { 'fill-opacity': '.15' },
    );
  }
  function seatShadow(cx, cy) {
    return (
      poly(
        [
          [cx + 24, cy + 34],
          [cx - 24, cy + 34],
          [cx - 58, cy + 76],
          [cx - 12, cy + 76],
        ],
        '#000',
        { 'fill-opacity': '.12' },
      ) + ell(cx - 8, cy + 22, 24, 10, '#000', { 'fill-opacity': '.07' })
    );
  }

  /* ---------- 前墙：黑板 + 智慧屏 + 时钟 ---------- */
  /* back：老师视角时这面墙是后墙，黑板是一整块「后黑板」，中间的倒计时用粉笔写 */
  function chalkStar(x, y, r, c) {
    var pts = [];
    for (var i = 0; i < 10; i++) {
      var a = -Math.PI / 2 + (i * Math.PI) / 5,
        rr = i % 2 ? r * 0.45 : r;
      pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr]);
    }
    return poly(pts, 'none', { stroke: c, 'stroke-width': 1.3, 'stroke-linejoin': 'round', opacity: '.75' });
  }
  function frontWall(L, b, back) {
    var s = '',
      W = L.W;
    s += rect(0, 0, W, L.FRONT, 0, 'url(#gWall)');
    s += rect(0, 0, W, 10, 0, '#ffffff');
    s += rect(0, 10, W, 1, 0, '#e4e4e2');
    s += rect(0, L.FRONT - 8, W, 8, 0, '#e6e6e4');
    s += rect(0, L.FRONT - 8, W, 1, 0, '#dcdcda');
    var BW = Math.min(800, L.gridW + 40),
      BH = 106,
      bx = (W - BW) / 2,
      by = 28;
    var SW = 292;
    var pw = (BW - SW - 16) / 2;
    // 黑板阴影
    s += rect(bx - 4, by + 4, BW + 8, BH + 10, 6, '#000', {
      'fill-opacity': '.10',
      filter: 'url(#fxShadowS)',
    });
    s += rect(bx - 6, by - 6, BW + 12, BH + 12, 5, '#dcdddf');
    s += rect(bx - 6, by - 6, BW + 12, 2, 1, '#eeeeef');
    var sx = bx + pw + 8;
    if (back) {
      // 后黑板：一整块，用粉笔虚线分成三栏，角上画几笔板报装饰
      s += rect(bx, by, BW, BH, 2, 'url(#gChalk)');
      [bx + pw + 4, bx + BW - pw - 4].forEach(function (lx) {
        s += path('M' + r1(lx) + ' ' + (by + 12) + 'V' + (by + BH - 12), 'none', {
          stroke: '#f1f1ec',
          'stroke-opacity': '.28',
          'stroke-width': 1.2,
          'stroke-dasharray': '3 6',
        });
      });
      s += chalkStar(sx + 18, by + 20, 6, '#ffd76e') + chalkStar(sx + SW - 20, by + BH - 18, 5, '#9fd3ff');
      s += path('M' + r1(sx + SW - 40) + ' ' + (by + 16) + 'q6 -6 12 0 q6 6 12 0', 'none', {
        stroke: '#f6b8c8',
        'stroke-width': 1.3,
        opacity: '.7',
        'stroke-linecap': 'round',
      });
    } else {
      // 左板
      s += rect(bx, by, pw, BH, 2, 'url(#gChalk)');
      // 右板
      s += rect(bx + BW - pw, by, pw, BH, 2, 'url(#gChalk)');
      // 智慧屏
      s += rect(sx, by - 2, SW, BH + 4, 4, '#141414');
      s += rect(sx + 5, by + 3, SW - 10, BH - 6, 2, 'url(#gScreen)');
      s += rect(sx + 5, by + 3, SW - 10, (BH - 6) * 0.45, 2, '#fff', { opacity: '.06' });
    }
    // 黑板内容
    var chalk = 'font-family="Kaiti SC, STKaiti, KaiTi, 楷体, serif" fill="#f1f1ec"';
    s +=
      '<g class="board-left' +
      (b.leftAct ? ' board-act' : '') +
      '" ' +
      chalk +
      (b.leftAct ? ' data-sact="' + b.leftAct + '"' : '') +
      '>';
    if (b.leftAct) s += rect(bx, by, pw, BH, 2, 'transparent', { class: 'board-hit' });
    s += txt(bx + 16, by + 24, escx(b.leftTitle || '今日课程'), { 'font-size': 14, opacity: '.95' });
    if (b.leftItems && b.leftItems.length) {
      // 今日课程：两列，按节次从上往下；上完的变淡打勾，正在上的用黄色粉笔
      if (b.leftProg)
        s += txt(bx + pw - 14, by + 24, escx(b.leftProg), {
          'font-size': 11.5,
          opacity: '.6',
          'text-anchor': 'end',
          'font-family': 'inherit',
        });
      var items = b.leftItems.slice(0, 10),
        nr = items.length > 8 ? 5 : 4,
        lh = nr === 5 ? 14.2 : 17,
        fs = nr === 5 ? 11.5 : 12.5,
        colW = (pw - 30) / 2;
      items.forEach(function (it, i) {
        var col = Math.floor(i / nr),
          row = i % nr,
          x = bx + 16 + col * colW,
          y = by + (nr === 5 ? 43 : 47) + row * lh;
        var attr = { 'font-size': fs, class: 'lsn-' + it.st };
        if (it.st === 'past') attr.opacity = '.36';
        else if (it.st === 'now') {
          attr.fill = '#ffd76e';
          attr['font-weight'] = 700;
        } else attr.opacity = '.86';
        if (it.mine && it.st !== 'now') attr.fill = '#bfe0ff';
        s += txt(x, y, escx(it.t) + (it.st === 'past' ? ' ✓' : ''), attr);
        if (it.st === 'now') s += rect(x - 9, y - 9, 4, 10, 2, '#ffd76e');
      });
    } else
      (b.leftLines || []).slice(0, 4).forEach(function (ln, i) {
        s += txt(bx + 16, by + 47 + i * 17, escx(ln), { 'font-size': 12.5, opacity: '.78' });
      });
    s += '</g>';
    var rx0 = bx + BW - pw + 16;
    s +=
      '<g class="board-right' +
      (b.rightAct ? ' board-act' : '') +
      '" ' +
      chalk +
      (b.rightAct ? ' data-sact="' + b.rightAct + '"' : '') +
      '>';
    if (b.rightAct) s += rect(bx + BW - pw, by, pw, BH, 2, 'transparent', { class: 'board-hit' });
    s += txt(rx0, by + 24, escx(b.rightTitle || '值日'), { 'font-size': 14, opacity: '.95' });
    (b.rightLines || []).slice(0, 4).forEach(function (ln, i) {
      s += txt(rx0, by + 47 + i * 17, escx(ln), { 'font-size': 12.5, opacity: '.78' });
    });
    s += '</g>';
    // 智慧屏内容（后黑板上用粉笔字：数字是黄色粉笔）
    var cxs = sx + SW / 2;
    s +=
      '<g class="screen' +
      (back ? ' chalk' : '') +
      '" ' +
      (back ? chalk : 'font-family="inherit" fill="#fff"') +
      ' text-anchor="middle">';
    s += txt(cxs, by + 26, escx(b.screenTop || ''), {
      'font-size': back ? 12.5 : 12,
      opacity: '.85',
      class: 'scr-top',
      fill: back ? '#f6c3d0' : null,
    });
    if (b.days !== undefined && b.days !== null) {
      s += txt(
        cxs - 26,
        by + 74,
        escx(b.countText !== undefined ? b.countText : '距' + (b.countLabel || '期末')),
        { 'font-size': 13, opacity: '.92', 'text-anchor': 'end', class: 'scr-lbl' },
      );
      s += txt(cxs, by + 79, escx(String(b.days)), {
        'font-size': 40,
        'font-weight': 700,
        'letter-spacing': '-1',
        class: 'scr-num',
        fill: back ? '#ffd76e' : null,
      });
      s += txt(cxs + 30, by + 74, escx(b.unit || '天'), {
        'font-size': 13,
        opacity: '.92',
        'text-anchor': 'start',
        class: 'scr-unit',
      });
    }
    s += txt(cxs, by + 97, escx(b.screenBottom || ''), {
      'font-size': 10.5,
      opacity: '.7',
      class: 'scr-bot',
    });
    s += '</g>';
    if (back) s += txt(W / 2, by + BH + 36, '后黑板', { class: 'zone-lbl', 'text-anchor': 'middle' });
    // 粉笔槽
    s += rect(bx - 4, by + BH + 6, BW + 8, 6, 2, '#d3d4d6');
    s +=
      rect(bx + 40, by + BH + 6.8, 16, 3.4, 1.7, '#fbfbfb') +
      rect(bx + 62, by + BH + 6.8, 12, 3.4, 1.7, '#f6c9cf') +
      rect(bx + 80, by + BH + 6.8, 13, 3.4, 1.7, '#f4e3a1');
    s +=
      rect(bx + BW - 80, by + BH + 4.5, 30, 6.5, 1.5, '#6b6f73') +
      rect(bx + BW - 80, by + BH + 4.5, 30, 2.4, 1, '#9a9ea2');
    // 两侧墙面：宽的时候放「本周之星」「本月寿星」展板，窄的时候只放公约纸和时钟
    var segL = bx - 6,
      segR = W - (bx + BW + 6);
    function paper(px, py) {
      return (
        '<g transform="rotate(-3 ' +
        r1(px + 22) +
        ' ' +
        r1(py + 28) +
        ')">' +
        rect(px + 2, py + 3, 44, 58, 1, '#000', { 'fill-opacity': '.08', filter: 'url(#fxShadowS)' }) +
        rect(px, py, 44, 58, 1, '#fff') +
        rect(px + 8, py + 9, 28, 3, 1, '#e5483b', { opacity: '.85' }) +
        rect(px + 7, py + 19, 30, 1.6, 0.8, '#d5d5d3') +
        rect(px + 7, py + 25, 26, 1.6, 0.8, '#d5d5d3') +
        rect(px + 7, py + 31, 30, 1.6, 0.8, '#d5d5d3') +
        rect(px + 7, py + 37, 22, 1.6, 0.8, '#d5d5d3') +
        rect(px + 7, py + 43, 28, 1.6, 0.8, '#d5d5d3') +
        circ(px + 22, py + 2, 2.2, '#2f7ff0') +
        '</g>'
      );
    }
    function clock(clx, cly) {
      var c = circ(clx + 2, cly + 4, 23, '#000', { 'fill-opacity': '.08', filter: 'url(#fxShadowS)' });
      c += circ(clx, cly, 23, '#fff', { stroke: '#dadad8', 'stroke-width': 2.5 });
      for (var i = 0; i < 12; i++) {
        var a = (i * Math.PI) / 6;
        c += T('line', {
          x1: r1(clx + Math.sin(a) * 17),
          y1: r1(cly - Math.cos(a) * 17),
          x2: r1(clx + Math.sin(a) * (i % 3 === 0 ? 13.5 : 15)),
          y2: r1(cly - Math.cos(a) * (i % 3 === 0 ? 13.5 : 15)),
          stroke: '#9a9a98',
          'stroke-width': i % 3 === 0 ? 1.6 : 1,
        });
      }
      c +=
        '<g class="clock" data-cx="' +
        r1(clx) +
        '" data-cy="' +
        r1(cly) +
        '">' +
        T('line', {
          class: 'clock-h',
          x1: r1(clx),
          y1: r1(cly),
          x2: r1(clx),
          y2: r1(cly - 9),
          stroke: INK,
          'stroke-width': 2.4,
          'stroke-linecap': 'round',
        }) +
        T('line', {
          class: 'clock-m',
          x1: r1(clx),
          y1: r1(cly),
          x2: r1(clx),
          y2: r1(cly - 14),
          stroke: INK,
          'stroke-width': 1.6,
          'stroke-linecap': 'round',
        }) +
        circ(clx, cly, 2, '#e5483b') +
        '</g>';
      return c;
    }
    // 展板：白底卡片 + 标题 + 最多 3 行名字
    function board(x, y, w, title, color, rows, act) {
      var h = 112,
        g = '<g class="wall-board"' + (act ? ' data-sact="' + act + '"' : '') + '>';
      g += rect(x + 3, y + 5, w, h, 6, '#000', { 'fill-opacity': '.09', filter: 'url(#fxShadowS)' });
      g += rect(x, y, w, h, 6, '#ffffff', { stroke: '#e3e3e1', 'stroke-width': 0.8 });
      g += rect(x, y, w, 4, 2, color);
      g += txt(x + 14, y + 26, escx(title), { 'font-size': 13, 'font-weight': 700, fill: '#2a2a29' });
      if (!rows.length) g += txt(x + 14, y + 56, '暂时还没有', { 'font-size': 11.5, fill: '#a8a8a5' });
      rows.slice(0, 3).forEach(function (r, i) {
        var yy = y + 40 + i * 23;
        g += rect(x + 10, yy, w - 20, 19, 9.5, '#f5f5f4');
        g += circ(x + 21, yy + 9.5, 5, i === 0 ? color : '#d9d9d6');
        g += txt(x + 32, yy + 13.5, escx(r[0]), { 'font-size': 11.5, 'font-weight': 600, fill: '#2a2a29' });
        if (r[1])
          g += txt(x + w - 16, yy + 13.5, escx(r[1]), {
            'font-size': 10.5,
            fill: '#8b8a85',
            'text-anchor': 'end',
          });
      });
      return g + '</g>';
    }
    if (segL >= 260) {
      var bwL = Math.min(210, segL - 110);
      s += board(
        segL - 90 - bwL,
        26,
        bwL,
        b.lTitle || '本周之星',
        '#f2b01e',
        (b.stars || []).map(function (x) {
          return [x.name, x.pts];
        }),
        'pt-board',
      );
      s += paper(segL - 72, 40);
    } else if (segL > 70) s += paper(segL / 2 - 22, 46);
    if (segR >= 260) {
      var bwR = Math.min(210, segR - 110);
      s += clock(bx + BW + 6 + 52, 72);
      s += board(
        bx + BW + 6 + 96,
        26,
        bwR,
        b.rTitle || '本月寿星',
        b.rColor || '#e5483b',
        (b.bdays || []).map(function (x) {
          return [x.name, x.date];
        }),
        b.rAct || null,
      );
    } else if (segR > 60) s += clock(bx + BW + 6 + segR / 2, 70);
    return s;
  }

  /* ---------- 讲台 ---------- */
  function podium(L, t) {
    var s = '',
      W = L.W;
    var pw = L.pw || Math.min(L.gridW + 60, 900),
      px = (W - pw) / 2,
      py = L.FRONT,
      ph = L.PLAT - 8;
    // 地台
    s += rect(px, py, pw, ph, 0, 'url(#gPlat)');
    s += rect(px, py, pw, 1, 0, '#e8e8e6');
    s += rect(px, py + ph, pw, 8, 0, '#e4e4e2');
    s += rect(px, py + ph, pw, 1, 0, '#d9d9d7');
    s += poly(
      [
        [px + pw, py + ph + 8],
        [px, py + ph + 8],
        [px - 18, py + ph + 34],
        [px + pw - 18, py + ph + 34],
      ],
      '#000',
      { 'fill-opacity': '.07', filter: 'url(#fxShadow)' },
    );
    // 作业筐（讲台左边放了课桌就挪到最左，放不下就不画）
    var hx = px + 60,
      hy = py + 22,
      showB = true;
    if (L.side && L.side.l) {
      hx = px + 14;
      showB = (W - 240) / 2 - 44 - L.side.l * L.DW - px >= 92;
    }
    if (showB) {
      s += rect(hx - 8, hy + 10, 70, 46, 6, '#000', { 'fill-opacity': '.07', filter: 'url(#fxShadowS)' });
      s += rect(hx, hy, 70, 46, 5, '#ffffff', { stroke: '#dcdcda', 'stroke-width': 0.9 });
      s += rect(hx + 5, hy + 5, 60, 36, 3, '#f1f1ef');
      s += rect(hx + 9, hy + 9, 24, 28, 1.5, '#dbe7f6', {
        stroke: '#9fbde3',
        'stroke-width': 0.7,
        transform: 'rotate(-6 ' + (hx + 21) + ' ' + (hy + 23) + ')',
      });
      s += rect(hx + 32, hy + 8, 24, 28, 1.5, '#f6ecc9', {
        stroke: '#e2c66e',
        'stroke-width': 0.7,
        transform: 'rotate(5 ' + (hx + 44) + ' ' + (hy + 22) + ')',
      });
      s += rect(hx + 20, hy + 11, 24, 28, 1.5, '#ffffff', { stroke: '#d5d5d3', 'stroke-width': 0.7 });
    }
    // 讲桌
    var lw = 240,
      lx = (W - lw) / 2,
      ly = py + 12,
      ld = 46,
      lf = 30;
    var tx = W / 2 - 34,
      ty = ly - 52;
    s +=
      '<g class="teacher" transform="translate(' +
      r1(tx) +
      ',' +
      r1(ty) +
      ') scale(1.2)">' +
      '<rect x="-60" y="-50" width="120" height="110" fill="transparent"/><g class="t-in">' +
      teacherFigure(t) +
      '</g></g>';
    s += poly(
      [
        [lx + lw, ly + 6],
        [lx + lw, ly + ld + lf],
        [lx, ly + ld + lf],
        [lx - 40, ly + ld + lf + 34],
        [lx + lw - 40, ly + ld + lf + 34],
        [lx + lw - 26, ly + 40],
      ],
      '#000',
      { 'fill-opacity': '.12', filter: 'url(#fxShadow)' },
    );
    s += rect(lx, ly + ld - 2, lw, lf + 2, 2, 'url(#gLectFace)', { stroke: '#e1e1df', 'stroke-width': 0.8 });
    // 讲桌铭牌
    s += rect(lx + lw / 2 - 58, ly + ld + 6, 116, 18, 9, '#ffffff', {
      stroke: '#dcdcda',
      'stroke-width': 0.8,
    });
    s += txt(lx + lw / 2, ly + ld + 19, escx(t.label || ''), { class: 'plate', 'text-anchor': 'middle' });
    s += rect(lx, ly, lw, ld, 3, 'url(#gDeskTop)', { stroke: '#e1e1df', 'stroke-width': 0.8 });
    // 桌面物件：笔记本电脑（看到的是屏幕背面）、作业本、马克杯、粉笔盒
    s += rect(lx + 156, ly + 7, 60, 33, 3, '#e4e5e7', { stroke: '#d1d2d4', 'stroke-width': 0.8 });
    s += circ(lx + 186, ly + 23, 4, '#cfd0d3');
    s += rect(lx + 16, ly + 12, 30, 26, 1.5, '#dbe7f6', {
      stroke: '#9fbde3',
      'stroke-width': 0.8,
      transform: 'rotate(-4 ' + (lx + 31) + ' ' + (ly + 25) + ')',
    });
    s += rect(lx + 20, ly + 9, 30, 26, 1.5, '#efe4d1', { stroke: '#cdb894', 'stroke-width': 0.8 });
    s += rect(lx + 24, ly + 6, 30, 26, 1.5, '#f2dada', {
      stroke: '#dfa9a9',
      'stroke-width': 0.8,
      transform: 'rotate(3 ' + (lx + 39) + ' ' + (ly + 19) + ')',
    });
    s +=
      circ(lx + 132, ly + 26, 8.5, '#ffffff', { stroke: '#d7d7d5', 'stroke-width': 1 }) +
      circ(lx + 132, ly + 26, 6, '#8a5a3c') +
      circ(lx + 132, ly + 26, 6, 'none', { stroke: '#2f7ff0', 'stroke-width': 1.2 });
    s +=
      rect(lx + 70, ly + 18, 22, 15, 1.5, '#fff', { stroke: '#d7d7d5', 'stroke-width': 0.8 }) +
      rect(lx + 73, ly + 21, 3, 9, 1, '#f1f1ec') +
      rect(lx + 78, ly + 21, 3, 9, 1, '#f6c9cf') +
      rect(lx + 83, ly + 21, 3, 9, 1, '#f4e3a1') +
      rect(lx + 88, ly + 21, 2, 9, 1, '#cfe3f7');
    return s;
  }

  /* ---------- 讲台（老师视角）：地台在最下面，讲桌朝向学生，老师背对镜头站在讲桌后 ---------- */
  function podiumFlip(L) {
    var s = '',
      W = L.W,
      pw = L.pw || Math.min(L.gridW + 60, 900),
      px = (W - pw) / 2,
      ph = L.PLAT - 8,
      py = L.H - L.WT - ph;
    s += rect(px, py, pw, ph, 0, 'url(#gPlat)');
    s += rect(px, py, pw, 2, 0, '#e4e4e2') + rect(px, py + 2, pw, 1, 0, '#efefed');
    var lw = 240,
      lx = (W - lw) / 2,
      ly = L.lecY,
      ld = 46,
      lf = 30;
    // 讲桌阴影（光从右上来，落在左下）
    s += poly(
      [
        [lx + lw, ly + 6],
        [lx + lw, ly + ld + lf],
        [lx, ly + ld + lf],
        [lx - 34, ly + ld + lf + 26],
        [lx + lw - 34, ly + ld + lf + 26],
        [lx + lw - 20, ly + 40],
      ],
      '#000',
      { 'fill-opacity': '.10', filter: 'url(#fxShadow)' },
    );
    s += rect(lx, ly + ld - 2, lw, lf + 2, 2, 'url(#gLectFace)', { stroke: '#e1e1df', 'stroke-width': 0.8 });
    s +=
      rect(lx + 14, ly + ld + 8, 64, 3, 1.5, '#d9d9d7') +
      rect(lx + lw - 78, ly + ld + 8, 64, 3, 1.5, '#d9d9d7');
    s += rect(lx, ly, lw, ld, 3, 'url(#gDeskTop)', { stroke: '#e1e1df', 'stroke-width': 0.8 });
    // 桌面：作业本、粉笔盒、马克杯、打开的笔记本电脑（屏幕朝老师）
    s += rect(lx + 16, ly + 10, 30, 26, 1.5, '#dbe7f6', {
      stroke: '#9fbde3',
      'stroke-width': 0.8,
      transform: 'rotate(4 ' + (lx + 31) + ' ' + (ly + 23) + ')',
    });
    s += rect(lx + 20, ly + 8, 30, 26, 1.5, '#efe4d1', { stroke: '#cdb894', 'stroke-width': 0.8 });
    s +=
      rect(lx + 70, ly + 16, 22, 15, 1.5, '#fff', { stroke: '#d7d7d5', 'stroke-width': 0.8 }) +
      rect(lx + 73, ly + 19, 3, 9, 1, '#f1f1ec') +
      rect(lx + 78, ly + 19, 3, 9, 1, '#f6c9cf') +
      rect(lx + 83, ly + 19, 3, 9, 1, '#f4e3a1');
    s +=
      circ(lx + 112, ly + 24, 8.5, '#ffffff', { stroke: '#d7d7d5', 'stroke-width': 1 }) +
      circ(lx + 112, ly + 24, 6, '#8a5a3c');
    s +=
      rect(lx + 150, ly + 4, 64, 30, 3, '#2b2f36') +
      rect(lx + 153, ly + 7, 58, 24, 1.5, 'url(#gScreen)') +
      rect(lx + 146, ly + 33, 72, 9, 2, '#e4e5e7', { stroke: '#d1d2d4', 'stroke-width': 0.8 });
    // 铭牌放在讲桌右侧（中间被老师挡住）
    s += rect(lx + lw - 118, ly + ld + 6, 112, 18, 9, '#ffffff', { stroke: '#dcdcda', 'stroke-width': 0.8 });
    return { base: s, plateX: lx + lw - 62, plateY: ly + ld + 19 };
  }
  function teacherFlip(L, t, pod) {
    var s = txt(pod.plateX, pod.plateY, escx(t.label || ''), { class: 'plate', 'text-anchor': 'middle' });
    var tx = L.W / 2 - 40,
      ty = L.H - 106;
    s +=
      '<g clip-path="url(#clipRoom)"><g class="teacher back" transform="translate(' +
      r1(tx) +
      ',' +
      r1(ty) +
      ') scale(1.2)">' +
      '<rect x="-60" y="-60" width="120" height="110" fill="transparent"/><g class="t-in">' +
      teacherBack(t) +
      '</g></g></g>';
    return s;
  }

  /* ---------- 房间：地板、墙体、窗、门、后排陈设 ---------- */
  function room(L) {
    var s = '',
      W = L.W,
      H = L.H,
      WT = L.WT;
    s += rect(WT, L.FRONT, W - 2 * WT, H - L.FRONT - WT, 0, 'url(#gFloor)');
    s += rect(WT, L.FRONT, W - 2 * WT, H - L.FRONT - WT, 0, 'url(#pTiles)');
    // 窗户投下的光斑
    var nwin = Math.max(3, L.rows - 2),
      span = (H - L.FRONT - 160) / nwin;
    var lights = '';
    for (var i = 0; i < nwin; i++) {
      var y1 = L.FRONT + 120 + i * span,
        y2 = y1 + span * 0.62,
        xw = W - WT;
      lights += poly(
        [
          [xw, y1],
          [xw, y2],
          [xw - 300, y2 + 120],
          [xw - 300, y1 + 120],
        ],
        '#fff',
        { 'fill-opacity': '.75' },
      );
    }
    s += '<g filter="url(#fxLight)">' + lights + '</g>';
    // 墙根暗角
    s += rect(WT, L.FRONT, W - 2 * WT, 26, 0, 'url(#gWallAO)');
    s += rect(WT, L.FRONT, 22, H - L.FRONT - WT, 0, 'url(#gWallAOx)');
    s += rect(W - WT - 22, L.FRONT, 22, H - L.FRONT - WT, 0, 'url(#gWallAOxr)');
    // 左右墙 + 后墙
    s +=
      rect(0, L.FRONT - 2, WT, H - L.FRONT + 2, 0, '#fcfcfb') +
      rect(WT - 1, L.FRONT, 1, H - L.FRONT - WT, 0, '#e2e2e0');
    s +=
      rect(W - WT, L.FRONT - 2, WT, H - L.FRONT + 2, 0, '#fcfcfb') +
      rect(W - WT, L.FRONT, 1, H - L.FRONT - WT, 0, '#e2e2e0');
    s += rect(0, H - WT, W, WT, 0, '#fcfcfb') + rect(WT, H - WT, W - 2 * WT, 1, 0, '#e2e2e0');
    // 右墙窗户
    for (var j = 0; j < nwin; j++) {
      var wy = L.FRONT + 120 + j * span;
      s += rect(W - WT + 3, wy, WT - 6, span * 0.62, 1, 'url(#gGlass)', {
        stroke: '#c9dcf1',
        'stroke-width': 0.8,
      });
      s += rect(W - WT + 3, wy + span * 0.31 - 1, WT - 6, 2, 0, '#c9dcf1');
    }
    // 左墙前门、后门
    function door(y) {
      // 门洞 + 门垫（俯视）
      return (
        rect(0, y, WT, 70, 0, '#f0f0ee') +
        rect(0, y, WT, 2, 0, '#d9d9d7') +
        rect(0, y + 68, WT, 2, 0, '#d9d9d7') +
        rect(WT + 6, y + 12, 26, 46, 4, '#e9e9e6', { stroke: '#dededb', 'stroke-width': 0.8 }) +
        rect(WT + 10, y + 16, 18, 38, 2, 'none', {
          stroke: '#dcdcd9',
          'stroke-width': 0.8,
          'stroke-dasharray': '2 2',
        })
      );
    }
    s += door(L.FRONT + 6);
    s += door(H - WT - 150);
    // 后墙储物柜
    var lockN = Math.floor((W - 2 * WT - 360) / 58),
      lw = 54,
      lx0 = (W - lockN * 58) / 2 + 2,
      ly = H - WT - 40;
    s += poly(
      [
        [lx0 + lockN * 58, ly],
        [lx0, ly],
        [lx0 - 30, ly + 30],
        [lx0 + lockN * 58 - 30, ly + 30],
      ],
      '#000',
      { 'fill-opacity': '.05', filter: 'url(#fxShadow)' },
    );
    for (var k = 0; k < lockN; k++) {
      var x = lx0 + k * 58;
      s += rect(x, ly, lw, 38, 3, '#ffffff', { stroke: '#e1e1df', 'stroke-width': 0.8 });
      s += rect(x + lw / 2 - 6, ly + 8, 12, 3, 1.5, '#d6d6d4');
      s += rect(x + 6, ly + 26, 10, 6, 1, ['#f3d9d6', '#dbe7f6', '#f6ecc9', '#dcefe9'][k % 4]);
    }
    // 绿植
    function plant(cx, cy, r) {
      return (
        ell(cx - 8, cy + 10, r + 4, r * 0.5, '#000', { 'fill-opacity': '.08', filter: 'url(#fxShadowS)' }) +
        circ(cx, cy, r * 0.62, '#efe9df', { stroke: '#ddd4c5', 'stroke-width': 1 }) +
        ell(cx - r * 0.35, cy - r * 0.2, r * 0.55, r * 0.32, '#5fb276', {
          transform: 'rotate(-30 ' + r1(cx - r * 0.35) + ' ' + r1(cy - r * 0.2) + ')',
        }) +
        ell(cx + r * 0.38, cy - r * 0.1, r * 0.55, r * 0.3, '#3f9a5e', {
          transform: 'rotate(25 ' + r1(cx + r * 0.38) + ' ' + r1(cy - r * 0.1) + ')',
        }) +
        ell(cx, cy + r * 0.38, r * 0.5, r * 0.28, '#7cc48a', {
          transform: 'rotate(80 ' + r1(cx) + ' ' + r1(cy + r * 0.38) + ')',
        }) +
        ell(cx + r * 0.05, cy - r * 0.45, r * 0.42, r * 0.26, '#8fd09c', {
          transform: 'rotate(-80 ' + r1(cx + r * 0.05) + ' ' + r1(cy - r * 0.45) + ')',
        }) +
        circ(cx, cy, r * 0.14, '#2f7d4c')
      );
    }
    function shade(x, y, w, h, rx, op) {
      return rect(x - 12, y + 12, w + 4, h + 2, rx || 6, '#000', {
        'fill-opacity': op || '.08',
        filter: 'url(#fxShadow)',
      });
    }
    function cabinet(x, y, w, h) {
      return (
        shade(x, y, w, h, 4, '.08') +
        rect(x, y, w, h, 3, '#ffffff', { stroke: '#e1e1df', 'stroke-width': 0.8 })
      );
    }
    var BOOKC = [
      '#e5483b',
      '#2f7ff0',
      '#f2b01e',
      '#14b0a6',
      '#7a5af5',
      '#ebe9e4',
      '#dbe7f6',
      '#f2dada',
      '#dfeee1',
    ];
    function shelfV(x, y, w, h) {
      var g = cabinet(x, y, w, h);
      for (var m = 0; m * 9 + 12 < h; m++) {
        var len = Math.min(w - 10, 16 + (hash('v' + x + y + m) % Math.max(4, w - 20)));
        g += rect(x + 5, y + 6 + m * 9, len, 6, 1, BOOKC[(m * 7 + Math.round(x)) % BOOKC.length], {
          opacity: m % 3 === 0 ? '.9' : '.55',
        });
      }
      return g;
    }
    function shelfH(x, y, w, h) {
      var g = cabinet(x, y, w, h);
      for (var m = 0; m * 9 + 12 < w; m++) {
        var len = Math.min(h - 10, 14 + (hash('h' + x + y + m) % Math.max(4, h - 18)));
        g += rect(x + 6 + m * 9, y + 5, 6, len, 1, BOOKC[(m * 5 + Math.round(y)) % BOOKC.length], {
          opacity: m % 3 === 1 ? '.9' : '.55',
        });
      }
      return g;
    }
    function rug(x, y, w, h, fill, line) {
      return (
        rect(x, y, w, h, Math.min(28, h / 2), fill, { stroke: line, 'stroke-width': 1 }) +
        rect(x + 8, y + 8, w - 16, h - 16, Math.min(22, h / 2 - 8), 'none', {
          stroke: line,
          'stroke-width': 1,
          'stroke-dasharray': '3 5',
        })
      );
    }
    function beanbag(bx, by, c, cs) {
      return (
        ell(bx - 7, by + 9, 20, 16, '#000', { 'fill-opacity': '.08', filter: 'url(#fxShadowS)' }) +
        ell(bx, by, 19, 16, c, { stroke: cs, 'stroke-width': 1 }) +
        ell(bx - 3, by - 4, 9, 6, '#fff', { opacity: '.5' })
      );
    }
    function roundTable(cx, cy, r) {
      return (
        circ(cx - 9, cy + 11, r + 1, '#000', { 'fill-opacity': '.09', filter: 'url(#fxShadow)' }) +
        circ(cx, cy, r, '#ffffff', { stroke: '#e0e0de', 'stroke-width': 0.9 })
      );
    }
    function zoneLabel(x, y, t) {
      return txt(x, y, t, { class: 'zone-lbl', 'text-anchor': 'middle' });
    }
    // 卫生角的值日牌：今天值日的同学，点开是整周的值日表
    function dutyCard(x, y, w, du) {
      var names = du.names || [],
        two = w >= 128,
        per = two ? 2 : 1,
        max = two ? 6 : 3,
        shown = names.slice(0, names.length > max ? max - 1 : max);
      var rows = Math.max(1, Math.ceil((shown.length + (names.length > max ? 1 : 0)) / per)),
        h = 38 + rows * 21 + 6;
      var g = '<g class="wall-board duty-board" data-sact="duty-open">';
      g += rect(x + 3, y + 5, w, h, 6, '#000', { 'fill-opacity': '.09', filter: 'url(#fxShadowS)' });
      g += rect(x, y, w, h, 6, '#ffffff', { stroke: '#e3e3e1', 'stroke-width': 0.8 });
      g += rect(x, y, w, 4, 2, '#14b0a6');
      g += txt(x + (w < 84 ? w / 2 : 12), y + 24, '今日值日', {
        'font-size': w < 84 ? 11.5 : 12.5,
        'font-weight': 700,
        fill: '#2a2a29',
        'text-anchor': w < 84 ? 'middle' : 'start',
      });
      if (w >= 112)
        g += txt(x + w - 10, y + 24, escx(du.day || ''), {
          'font-size': 10.5,
          fill: '#8b8a85',
          'text-anchor': 'end',
        });
      if (!names.length)
        g += txt(x + w / 2, y + 50, du.set ? '今天没安排' : '点这里排', {
          'font-size': 10.5,
          fill: '#a8a8a5',
          'text-anchor': 'middle',
        });
      var cw = (w - 20 - (per - 1) * 6) / per;
      shown.forEach(function (n, i) {
        var cx = x + 10 + (i % per) * (cw + 6),
          cy = y + 34 + Math.floor(i / per) * 21;
        g +=
          rect(cx, cy, cw, 17, 8.5, i === 0 ? '#e3f5f2' : '#f5f5f4') +
          txt(cx + cw / 2, cy + 12.4, escx(n), {
            'font-size': 10.5,
            'font-weight': i === 0 ? 700 : 500,
            fill: '#2a2a29',
            'text-anchor': 'middle',
          });
      });
      if (names.length > max) {
        var k = shown.length,
          mx = x + 10 + (k % per) * (cw + 6),
          my = y + 34 + Math.floor(k / per) * 21;
        g +=
          rect(mx, my, cw, 17, 8.5, '#f5f5f4') +
          txt(mx + cw / 2, my + 12.4, '+' + (names.length - shown.length) + ' 人', {
            'font-size': 10.5,
            fill: '#8b8a85',
            'text-anchor': 'middle',
          });
      }
      return g + '</g>';
    }
    var gx0 = L.gx0,
      gx1 = L.gx1;
    var lx0 = WT + 8,
      lx1 = gx0 - 70,
      zl = lx1 - lx0;
    var rx1 = W - WT - 8,
      rx0 = gx1 + 70,
      zr = rx1 - rx0;
    var y0 = L.row0 - 6,
      y1 = H - WT - 64,
      zh = y1 - y0;
    // 饮水机 + 前角绿植（右前）
    var wx = W - WT - 92,
      wy2 = L.FRONT + 22;
    s += rect(wx - 6, wy2 + 6, 34, 34, 4, '#000', { 'fill-opacity': '.08', filter: 'url(#fxShadowS)' });
    s += rect(wx, wy2, 32, 32, 4, '#ffffff', { stroke: '#dededc', 'stroke-width': 0.8 });
    s +=
      circ(wx + 16, wy2 + 16, 11, '#cfe3f7', { stroke: '#a9c9ec', 'stroke-width': 1 }) +
      circ(wx + 16, wy2 + 16, 4.5, '#2f7ff0', { opacity: '.85' });
    s += plant(W - WT - 40, L.FRONT + 46, 20);
    if (zl < 130) {
      // 窄布局：书架缩在左后
      s += shelfV(WT + 18, H - WT - 132, 50, 120);
      var gx = WT + 34,
        gy = H - WT - 186;
      s += circ(gx + 3, gy + 4, 12, '#000', { 'fill-opacity': '.08', filter: 'url(#fxShadowS)' });
      s +=
        circ(gx, gy, 12, '#e9e9e7', { stroke: '#d4d4d2', 'stroke-width': 1 }) + circ(gx, gy, 8.5, '#d9d9d7');
    } else {
      // —— 左侧上：图书角 ——
      var bandA = zh * 0.5,
        ay = y0;
      s += shelfV(lx0, ay, 42, bandA - 30);
      if (zl >= 220) s += shelfH(lx0 + 52, ay, Math.min(zl - 60, 220), 40);
      var rgW = Math.min(zl - 60, 290),
        rgH = Math.min(bandA - (zl >= 220 ? 92 : 44), 220);
      var rgX = lx0 + 56 + (zl - 60 - rgW) / 2,
        rgY = ay + (zl >= 220 ? 56 : 8) + (bandA - (zl >= 220 ? 92 : 44) - rgH) / 2;
      s += rug(rgX, rgY, rgW, rgH, '#f3f1ed', '#e6e1d8');
      var tcx = rgX + rgW / 2,
        tcy = rgY + rgH / 2,
        tr = Math.min(30, rgW * 0.16);
      function readTable() {
        return (
          roundTable(tcx, tcy, tr) +
          '<g transform="rotate(-12 ' +
          r1(tcx - 4) +
          ' ' +
          r1(tcy) +
          ')">' +
          rect(tcx - 18, tcy - 9, 26, 18, 1.5, '#fff', { stroke: '#d8d8d5', 'stroke-width': 0.8 }) +
          T('line', {
            x1: r1(tcx - 5),
            y1: r1(tcy - 8),
            x2: r1(tcx - 5),
            y2: r1(tcy + 8),
            stroke: '#d6d6d3',
            'stroke-width': 0.8,
          }) +
          '</g>' +
          circ(tcx + 13, tcy + 10, 5.5, '#fff', { stroke: '#d7d7d5', 'stroke-width': 1 }) +
          circ(tcx + 13, tcy + 10, 3.6, '#8a5a3c')
        );
      }
      var bags = [
        [-1, -0.55, '#dbe7f6', '#b9cfec'],
        [1, -0.5, '#f6ecc9', '#e6d394'],
        [-0.85, 0.7, '#f3d9d6', '#e3b6b0'],
        [0.9, 0.65, '#dcefe9', '#a9d5c5'],
      ];
      var ox = Math.min(rgW / 2 - 28, tr + 40),
        oy = Math.min(rgH / 2 - 24, tr + 20);
      if (rgW >= 250 && rgH >= 180) {
        // 双人小沙发靠在地毯上沿
        var sfW = 120,
          sfX = tcx - sfW / 2,
          sfY = rgY + 14;
        s += rect(sfX - 8, sfY + 10, sfW + 4, 36, 10, '#000', {
          'fill-opacity': '.08',
          filter: 'url(#fxShadowS)',
        });
        s +=
          rect(sfX, sfY, sfW, 38, 10, '#ffffff', { stroke: '#dcdcda', 'stroke-width': 0.9 }) +
          rect(sfX + 6, sfY + 12, sfW / 2 - 9, 22, 6, '#f1f1ef') +
          rect(sfX + sfW / 2 + 3, sfY + 12, sfW / 2 - 9, 22, 6, '#f1f1ef');
        s +=
          rect(sfX + 14, sfY + 15, 18, 12, 4, '#f6ecc9') +
          rect(sfX + sfW - 32, sfY + 15, 18, 12, 4, '#dbe7f6');
        tcy += 22;
        bags = [
          [-1, 0.75, '#dbe7f6', '#b9cfec'],
          [1, 0.75, '#f6ecc9', '#e6d394'],
          [-1.25, -0.1, '#f3d9d6', '#e3b6b0'],
          [1.25, -0.1, '#dcefe9', '#a9d5c5'],
        ];
      }
      s += readTable();
      bags.slice(0, rgW >= 170 ? 4 : 3).forEach(function (p) {
        s += beanbag(tcx + p[0] * ox, tcy + p[1] * oy * 1.4, p[2], p[3]);
      });
      if (rgW >= 200) {
        s +=
          circ(rgX + rgW - 22, rgY + rgH - 22, 11, '#fff', { stroke: '#dcdcda', 'stroke-width': 1 }) +
          circ(rgX + rgW - 22, rgY + rgH - 22, 5, '#ffe7a3');
      }
      s += zoneLabel(rgX + rgW / 2, rgY + rgH + 20, '图书角');
      // —— 左侧中：荣誉展柜 ——
      var by2 = ay + bandA + 8,
        bh2 = Math.min(150, zh * 0.24);
      s += cabinet(lx0, by2, 42, bh2);
      s +=
        circ(lx0 + 21, by2 + 22, 11, '#cfe3f7', { stroke: '#8fb7e6', 'stroke-width': 1 }) +
        path('M' + (lx0 + 14) + ' ' + (by2 + 18) + 'q5 -4 9 1 q3 5 8 1', 'none', {
          stroke: '#5fb276',
          'stroke-width': 2.2,
          'stroke-linecap': 'round',
        });
      for (var tp = 0; tp < 3 && by2 + 52 + tp * 30 < by2 + bh2 - 6; tp++) {
        var ty = by2 + 52 + tp * 30;
        s +=
          circ(lx0 + 21, ty, 9, '#f6d37a', { stroke: '#d9ad3c', 'stroke-width': 1 }) +
          circ(lx0 + 21, ty, 4, '#e9bd4f') +
          rect(lx0 + 9, ty - 2, 4, 5, 2, '#d9ad3c') +
          rect(lx0 + 29, ty - 2, 4, 5, 2, '#d9ad3c');
      }
      if (zl >= 180) {
        // 墙边奖状（平放的展示台）
        var cw = Math.min(zl - 70, 150);
        s += cabinet(lx0 + 56, by2 + 8, cw, 52);
        for (var cq = 0; cq * 46 + 40 < cw; cq++)
          s +=
            rect(lx0 + 64 + cq * 46, by2 + 14, 38, 40, 2, '#fff7f0', {
              stroke: '#e8b9a3',
              'stroke-width': 1.2,
            }) +
            rect(lx0 + 70 + cq * 46, by2 + 22, 26, 3, 1, '#e5483b', { opacity: '.8' }) +
            circ(lx0 + 83 + cq * 46, by2 + 42, 5, '#f2c14e');
        s += zoneLabel(lx0 + 56 + cw / 2, by2 + 78, '荣誉展柜');
      }
      // —— 左侧下：卫生角 ——
      var gyy = Math.max(by2 + bh2 + 40, y1 - 120),
        gxx = lx0 + 18;
      if (gyy + 40 < H - WT - 150 || gyy < y1) {
        s +=
          circ(gxx + 3, gyy + 4, 13, '#000', { 'fill-opacity': '.08', filter: 'url(#fxShadowS)' }) +
          circ(gxx, gyy, 13, '#e9e9e7', { stroke: '#d4d4d2', 'stroke-width': 1 }) +
          circ(gxx, gyy, 9, '#d9d9d7');
        s +=
          circ(gxx + 31, gyy + 4, 13, '#000', { 'fill-opacity': '.08', filter: 'url(#fxShadowS)' }) +
          circ(gxx + 28, gyy, 13, '#dbe7f6', { stroke: '#a9c3e6', 'stroke-width': 1 }) +
          circ(gxx + 28, gyy, 9, '#c6d9f2');
        s += T('line', {
          x1: gxx + 52,
          y1: gyy - 20,
          x2: gxx + 60,
          y2: gyy + 38,
          stroke: '#c9a46c',
          'stroke-width': 3,
          'stroke-linecap': 'round',
        });
        s += path('M' + (gxx + 52) + ' ' + (gyy + 36) + 'l15 -2 l4 17 l-21 3 z', '#e8d6a8', {
          stroke: '#d6bf86',
          'stroke-width': 0.8,
        });
        s +=
          T('line', {
            x1: gxx + 74,
            y1: gyy - 18,
            x2: gxx + 78,
            y2: gyy + 34,
            stroke: '#9fb4c9',
            'stroke-width': 3,
            'stroke-linecap': 'round',
          }) + ell(gxx + 78, gyy + 38, 10, 6, '#e6ecf2', { stroke: '#c5d2df', 'stroke-width': 1 });
        s += zoneLabel(gxx + 40, gyy + 64, '卫生角');
        var dw = Math.min(156, zl - 112);
        if (L.duty && dw >= 58) {
          if (L.flip) {
            // 房间转了 180°，值日牌整张转回来，保持正着读
            FLIPTXT = false;
            var dcy =
              gyy -
              34 +
              (38 +
                Math.max(
                  1,
                  Math.ceil(Math.min((L.duty.names || []).length, dw >= 128 ? 6 : 3) / (dw >= 128 ? 2 : 1)),
                ) *
                  21 +
                6) /
                2;
            s +=
              '<g transform="rotate(180 ' +
              r1(gxx + 100 + dw / 2) +
              ' ' +
              r1(dcy) +
              ')">' +
              dutyCard(gxx + 100, gyy - 34, dw, L.duty) +
              '</g>';
            FLIPTXT = true;
          } else s += dutyCard(gxx + 100, gyy - 34, dw, L.duty);
        } else if (zl >= 200) s += plant(lx1 - 30, gyy + 4, 24);
      }
    }
    if (zr >= 130) {
      // —— 右侧上：作业收纳架（按科目分格） ——
      var subs = (L.subjects || ['语文', '数学', '英语', '物理', '道法', '历史']).slice(0, 6);
      var hwW = Math.min(zr - 64, 40 + subs.length * 34),
        hwX = rx0 + Math.max(0, (zr - 56 - hwW) / 2),
        hwY = y0;
      if (hwW >= 120) {
        var cell = (hwW - 12) / subs.length;
        s += cabinet(hwX, hwY, hwW, 62);
        subs.forEach(function (nm, i) {
          var cx2 = hwX + 6 + i * cell;
          s += rect(cx2 + 2, hwY + 6, cell - 4, 50, 2, '#f4f4f3');
          var n = 1 + (hash(nm) % 3);
          for (var q = 0; q < n; q++)
            s += rect(
              cx2 + 6 + q * 1.5,
              hwY + 12 + q * 2,
              cell - 12,
              20,
              1.5,
              ['#dbe7f6', '#f6ecc9', '#f3d9d6', '#dfeee1'][(i + q) % 4],
              { stroke: '#d3d3d0', 'stroke-width': 0.6 },
            );
          s += txt(cx2 + cell / 2, hwY + 50, escx(nm.slice(0, 2)), {
            'font-size': 9.5,
            fill: '#8b8a85',
            'text-anchor': 'middle',
          });
        });
        s += zoneLabel(hwX + hwW / 2, hwY + 82, '作业收纳');
      }
      // —— 右侧中：生物角（窗下矮柜：鱼缸 + 多肉） ——
      var cbW = 46,
        cbX = rx1 - cbW,
        cbY = y0 + 8,
        cbH = Math.min(zh * 0.56, 330);
      s += cabinet(cbX, cbY, cbW, cbH);
      var tkY = cbY + 92,
        tkH = Math.min(96, cbH * 0.34);
      // 柜子上方：观察记录板 + 小盆栽
      s +=
        rect(cbX + 8, cbY + 10, 30, 38, 2, '#fff', { stroke: '#d8d8d5', 'stroke-width': 0.8 }) +
        rect(cbX + 17, cbY + 7, 12, 5, 2, '#9a9ea2') +
        rect(cbX + 12, cbY + 19, 22, 1.6, 0.8, '#d5d5d3') +
        rect(cbX + 12, cbY + 25, 18, 1.6, 0.8, '#d5d5d3') +
        rect(cbX + 12, cbY + 31, 22, 1.6, 0.8, '#d5d5d3') +
        path('M' + (cbX + 13) + ' ' + (cbY + 40) + 'l4 3 l7 -7', 'none', {
          stroke: '#5fb276',
          'stroke-width': 1.6,
          'stroke-linecap': 'round',
        });
      s +=
        circ(cbX + cbW / 2, cbY + 68, 11, '#efe9df', { stroke: '#ddd4c5', 'stroke-width': 0.9 }) +
        ell(cbX + cbW / 2 - 4, cbY + 66, 6, 3.5, '#5fb276', {
          transform: 'rotate(-30 ' + (cbX + cbW / 2 - 4) + ' ' + (cbY + 66) + ')',
        }) +
        ell(cbX + cbW / 2 + 4, cbY + 67, 6, 3.5, '#7cc48a', {
          transform: 'rotate(30 ' + (cbX + cbW / 2 + 4) + ' ' + (cbY + 67) + ')',
        });
      s += rect(cbX + 5, tkY, cbW - 10, tkH, 3, '#d7ebfb', { stroke: '#9cc6ec', 'stroke-width': 1.2 });
      s += rect(cbX + 8, tkY + 3, cbW - 16, tkH - 6, 2, '#bfe0f8', { opacity: '.8' });
      s += path(
        'M' +
          (cbX + 13) +
          ' ' +
          (tkY + tkH - 4) +
          'q3 -16 -1 -26 M' +
          (cbX + 31) +
          ' ' +
          (tkY + tkH - 4) +
          'q-3 -12 2 -20',
        'none',
        { stroke: '#4fa968', 'stroke-width': 2, 'stroke-linecap': 'round' },
      );
      [
        [0.35, 0.3, '#f28c38'],
        [0.62, 0.58, '#e5483b'],
        [0.4, 0.78, '#f2b01e'],
      ].forEach(function (f) {
        var fx = cbX + 6 + (cbW - 12) * f[0],
          fy = tkY + tkH * f[1];
        s +=
          '<g class="fish">' +
          ell(fx, fy, 4.5, 2.6, f[2]) +
          path('M' + r1(fx + 4) + ' ' + r1(fy) + 'l4 -3 v6 z', f[2]) +
          circ(fx - 2.2, fy - 0.6, 0.7, '#171717') +
          '</g>';
      });
      for (var pz = 0; pz < 4; pz++) {
        var py = tkY + tkH + 24 + pz * 32;
        if (py + 12 > cbY + cbH) break;
        s += circ(cbX + cbW / 2, py, 11, '#efe9df', { stroke: '#ddd4c5', 'stroke-width': 0.9 });
        s += path(
          'M' + (cbX + cbW / 2) + ' ' + (py - 8) + 'l3 6 l6 -1 l-4 5 l3 6 l-8 -3 l-8 3 l3 -6 l-4 -5 l6 1 z',
          ['#7cc48a', '#5fb276', '#8fd09c', '#4fa968'][pz],
        );
      }
      if (zr >= 170) {
        s += plant(cbX - 40, tkY + tkH / 2, 30);
        s +=
          ell(cbX - 30, tkY + tkH + 40, 9, 6, '#cfe3f7', { stroke: '#8fb7e6', 'stroke-width': 1 }) +
          T('line', {
            x1: r1(cbX - 22),
            y1: r1(tkY + tkH + 38),
            x2: r1(cbX - 12),
            y2: r1(tkY + tkH + 30),
            stroke: '#8fb7e6',
            'stroke-width': 2.2,
            'stroke-linecap': 'round',
          });
      }
      s += zoneLabel(cbX - (zr >= 170 ? 40 : 6), tkY + tkH + 78, '生物角');
      // —— 右侧：体育器材筐 ——
      var tBand = y1 - (cbY + cbH) - 20;
      if (tBand >= 250) {
        var eqX = rx1 - 76,
          eqY = cbY + cbH + 30;
        s += cabinet(eqX, eqY, 70, 52);
        s += rect(eqX + 4, eqY + 4, 62, 44, 3, '#f1f1ef');
        s +=
          circ(eqX + 20, eqY + 22, 12, '#f08a3c', { stroke: '#c96a24', 'stroke-width': 1 }) +
          path('M' + (eqX + 8) + ' ' + (eqY + 22) + 'h24M' + (eqX + 20) + ' ' + (eqY + 10) + 'v24', 'none', {
            stroke: '#a85618',
            'stroke-width': 1,
          });
        s +=
          circ(eqX + 47, eqY + 26, 11, '#ffffff', { stroke: '#cfcfcc', 'stroke-width': 1 }) +
          path('M' + (eqX + 47) + ' ' + (eqY + 21) + 'l4.5 3.2 l-1.7 5.3 h-5.6 l-1.7 -5.3 z', '#2a2a29');
        s += ell(eqX + 38, eqY + 40, 9, 4, 'none', { stroke: '#2f7ff0', 'stroke-width': 2 });
        s += zoneLabel(eqX + 35, eqY + 72, '器材筐');
      }
      // —— 右侧下：谈心角 ——
      if (zr >= 170 && tBand >= 120) {
        var tw = Math.min(zr - 20, 230),
          th = Math.min(tBand >= 250 ? tBand - 120 : tBand - 20, 170),
          tx0 = rx0 + (zr - tw) / 2 + 6,
          ty0 = y1 - th;
        s += rug(tx0, ty0, tw, th, '#f1f4f8', '#dfe5ee');
        var tcx2 = tx0 + tw / 2,
          tcy2 = ty0 + th / 2;
        s += roundTable(tcx2, tcy2, 22);
        s +=
          circ(tcx2 - 7, tcy2 - 4, 4.5, '#fff', { stroke: '#d7d7d5', 'stroke-width': 1 }) +
          circ(tcx2 + 8, tcy2 + 4, 4.5, '#fff', { stroke: '#d7d7d5', 'stroke-width': 1 }) +
          rect(tcx2 - 5, tcy2 + 8, 10, 6, 1.5, '#dbe7f6');
        [-1, 1].forEach(function (dx) {
          var chx = tcx2 + dx * 46;
          s += rect(chx - 20, tcy2 - 6, 30, 30, 8, '#000', {
            'fill-opacity': '.07',
            filter: 'url(#fxShadowS)',
          });
          s += rect(chx - 15, tcy2 - 15, 30, 30, 8, '#ffffff', { stroke: '#dcdcda', 'stroke-width': 0.9 });
          s += rect(chx + (dx > 0 ? 9 : -15), tcy2 - 15, 6, 30, 3, '#ececea');
        });
        if (tw >= 200) s += plant(tx0 + tw - 22, ty0 + 24, 16);
        s += zoneLabel(tcx2, ty0 + th - 14, '谈心角');
      } else s += plant(W - WT - 44, H - WT - 70, 26);
    } else {
      s += plant(W - WT - 44, H - WT - 70, 26);
    }
    return s;
  }

  /* ---------- 整个场景 ---------- */
  /* data: { rows, pairs(组数), per(每桌人数), side:{l,r}(讲台两边的座位数), seats: {"r-c" | "L0" | "R1": student}, teacher, board, views, seatNos, emptyCls } */
  function seatG(L, key, data) {
    var p = L.pos(key),
      st = data.seats[key],
      x = p.x,
      y = p.y,
      cx = p.cx,
      cy = p.cy,
      s = '';
    var v = (st && data.views && data.views[st.id]) || {},
      side = !/-/.test(key);
    var cls =
      'seat' +
      (st ? ' has' : ' empty') +
      (side ? ' side' : '') +
      (v.cls ? ' ' + v.cls : '') +
      (!st && data.emptyCls ? ' ' + data.emptyCls : '');
    s += '<g class="' + cls + '" data-seat="' + key + '"' + (st ? ' data-sid="' + st.id + '"' : '') + '>';
    s += rect(x + 2, y - 6, L.DW - 4, L.ROW - 4, 10, 'transparent', { class: 'hit' });
    s += '<g class="desk-g">' + desk(L, x, y);
    if (v.tint) s += rect(x, y, L.DW, L.DD, 3, v.tint, { class: 'tint' });
    s += deskProps(x, y, L.DW, hash(key + (st ? st.id : '')));
    s += '</g>';
    if (st)
      s += txt(
        cx,
        y + 12.5,
        escx(st.name) + (v.tag ? '<tspan class="dtag" dx="2">' + escx(v.tag) + '</tspan>' : ''),
        { class: 'lbl', 'text-anchor': 'middle' },
      );
    s += chairSeat(cx, cy);
    if (st) {
      var color = v.color || groupColor(st.group || 0);
      s +=
        '<g class="stu" transform="translate(' +
        r1(cx) +
        ',' +
        r1(cy) +
        ')"><g class="stu-in">' +
        studentFigure(st, color, v.uni || data.uni) +
        '</g></g>';
    } else {
      s +=
        '<g class="add" transform="translate(' +
        r1(cx) +
        ',' +
        r1(cy) +
        ')">' +
        circ(0, 2, 16, '#fff', { stroke: '#c9c9c7', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }) +
        path('M-6 2H6M0 -4V8', 'none', {
          stroke: '#9a9a98',
          'stroke-width': 1.6,
          'stroke-linecap': 'round',
        }) +
        '</g>';
    }
    s += chairBack(cx, cy);
    if (v.badge) {
      var bw = Math.max(26, v.badge.length * 7 + 12);
      s +=
        '<g class="seat-badge ' +
        (v.badgeTone || '') +
        '" transform="translate(' +
        r1(x + L.DW - bw - 2) +
        ',' +
        r1(y - 15) +
        ')">' +
        rect(0, 0, bw, 17, 8.5, null, { class: 'badge-bg' }) +
        txt(bw / 2, 12.2, escx(v.badge), { 'text-anchor': 'middle', class: 'badge-tx' }) +
        '</g>';
    }
    if (v.chip) {
      s +=
        '<g class="chip ' +
        (v.chipTone || '') +
        '" transform="translate(' +
        r1(cx) +
        ',' +
        r1(cy - 2) +
        ')">' +
        rect(-17, -10, 34, 20, 10, null, { class: 'chip-bg' }) +
        txt(0, 4.4, escx(v.chip), { 'text-anchor': 'middle', class: 'chip-tx' }) +
        '</g>';
    }
    if (data.seatNos) {
      var no = side
        ? key.charAt(0) === 'L'
          ? '讲台左'
          : '讲台右'
        : +key.split('-')[0] + 1 + '-' + (+key.split('-')[1] + 1);
      s += txt(x + 6, y + L.DD - 5, no, { class: 'seatno' });
    }
    return s + '</g>';
  }
  /* 老师视角的一个座位：椅背在上，学生正脸，课桌在下（挡住学生的下半身） */
  function seatGF(L, key, data) {
    var p = L.pos(key),
      st = data.seats[key],
      x = p.x,
      y = p.y,
      cx = p.cx,
      cy = p.cy,
      t = p.t,
      s = '';
    var v = (st && data.views && data.views[st.id]) || {},
      side = !/-/.test(key);
    var cls =
      'seat' +
      (st ? ' has' : ' empty') +
      (side ? ' side' : '') +
      (v.cls ? ' ' + v.cls : '') +
      (!st && data.emptyCls ? ' ' + data.emptyCls : '');
    s += '<g class="' + cls + '" data-seat="' + key + '"' + (st ? ' data-sid="' + st.id + '"' : '') + '>';
    s += rect(x + 2, t - 2, L.DW - 4, L.ROW - 4, 10, 'transparent', { class: 'hit' });
    s +=
      rect(cx - 24, t + 14, 48, 24, 7, 'url(#gChair)', { stroke: '#dfdfdd', 'stroke-width': 0.8 }) +
      rect(cx - 18, t + 17, 36, 2.4, 1.2, '#fff');
    if (st) {
      var color = v.color || groupColor(st.group || 0);
      s +=
        '<g class="stu" transform="translate(' +
        r1(cx) +
        ',' +
        r1(cy) +
        ')"><g class="stu-in">' +
        studentFront(st, color, v.uni || data.uni) +
        '</g></g>';
    } else {
      s +=
        '<g class="add" transform="translate(' +
        r1(cx) +
        ',' +
        r1(cy) +
        ')">' +
        circ(0, 2, 16, '#fff', { stroke: '#c9c9c7', 'stroke-width': 1.2, 'stroke-dasharray': '3 3' }) +
        path('M-6 2H6M0 -4V8', 'none', {
          stroke: '#9a9a98',
          'stroke-width': 1.6,
          'stroke-linecap': 'round',
        }) +
        '</g>';
    }
    s += '<g class="desk-g">' + desk(L, x, y);
    if (v.tint) s += rect(x, y, L.DW, L.DD, 3, v.tint, { class: 'tint' });
    s += deskProps(x, y, L.DW, hash(key + (st ? st.id : '')));
    s += '</g>';
    if (st)
      s += txt(
        cx,
        y + 26,
        escx(st.name) + (v.tag ? '<tspan class="dtag" dx="2">' + escx(v.tag) + '</tspan>' : ''),
        { class: 'lbl', 'text-anchor': 'middle' },
      );
    if (v.badge) {
      var bw = Math.max(26, v.badge.length * 7 + 12);
      s +=
        '<g class="seat-badge ' +
        (v.badgeTone || '') +
        '" transform="translate(' +
        r1(x + L.DW - bw - 2) +
        ',' +
        r1(y + L.DD - 4) +
        ')">' +
        rect(0, 0, bw, 17, 8.5, null, { class: 'badge-bg' }) +
        txt(bw / 2, 12.2, escx(v.badge), { 'text-anchor': 'middle', class: 'badge-tx' }) +
        '</g>';
    }
    if (v.chip) {
      s +=
        '<g class="chip ' +
        (v.chipTone || '') +
        '" transform="translate(' +
        r1(cx) +
        ',' +
        r1(cy - 2) +
        ')">' +
        rect(-17, -10, 34, 20, 10, null, { class: 'chip-bg' }) +
        txt(0, 4.4, escx(v.chip), { 'text-anchor': 'middle', class: 'chip-tx' }) +
        '</g>';
    }
    if (data.seatNos) {
      var no = side
        ? key.charAt(0) === 'L'
          ? '讲台左'
          : '讲台右'
        : +key.split('-')[0] + 1 + '-' + (+key.split('-')[1] + 1);
      s += txt(x + 6, y + L.DD - 5, no, { class: 'seatno' });
    }
    return s + '</g>';
  }
  function scene(data) {
    var L = layout(data.rows, data.pairs, data.extra, data.per, data.side, data.flip);
    L.subjects = data.subjects;
    L.duty = data.duty || null;
    var cols = data.pairs * (data.per || 2),
      sideKeys = [],
      gridKeys = [],
      k,
      r;
    for (k = 0; k < L.side.l; k++) sideKeys.push('L' + k);
    for (k = 0; k < L.side.r; k++) sideKeys.push('R' + k);
    for (r = 0; r < data.rows; r++) for (k = 0; k < cols; k++) gridKeys.push(r + '-' + k);
    var out =
      '<svg class="scene-svg' +
      (L.flip ? ' flip' : '') +
      '" viewBox="0 0 ' +
      L.W +
      ' ' +
      L.H +
      '" width="' +
      L.W +
      '" height="' +
      L.H +
      '" xmlns="http://www.w3.org/2000/svg">' +
      defs();
    if (L.flip) {
      // 老师视角：房间转 180°（窗户、门、图书角都跟着换到对面），上方换成后黑板，讲台和老师在最下面
      out +=
        '<defs><clipPath id="clipRoom"><rect x="0" y="0" width="' +
        L.W +
        '" height="' +
        L.H +
        '"/></clipPath></defs>';
      FLIPTXT = true;
      try {
        out +=
          '<g class="room-r" transform="rotate(180 ' +
          r1(L.W / 2) +
          ' ' +
          r1(L.C2 / 2) +
          ')">' +
          room(L) +
          '</g>';
      } finally {
        FLIPTXT = false;
      }
      out +=
        rect(0, L.H - L.WT, L.W, L.WT, 0, '#fcfcfb') +
        rect(L.WT, L.H - L.WT, L.W - 2 * L.WT, 1, 0, '#e2e2e0');
      out += frontWall(L, data.board || {}, true);
      var pod = podiumFlip(L);
      out += pod.base;
      var shF = '';
      sideKeys.concat(gridKeys).forEach(function (key) {
        var p = L.pos(key);
        shF += deskShadow(L, p.x, p.y);
      });
      out += '<g filter="url(#fxShadow)">' + shF + '</g>';
      for (r = data.rows - 1; r >= 0; r--) {
        var rowF = '';
        for (k = cols - 1; k >= 0; k--) rowF += seatGF(L, r + '-' + k, data);
        out += '<g class="row">' + rowF + '</g>';
      }
      if (sideKeys.length)
        out +=
          '<g class="row side-row">' +
          sideKeys
            .map(function (key) {
              return seatGF(L, key, data);
            })
            .join('') +
          '</g>';
      out += teacherFlip(L, data.teacher || {}, pod);
      out += txt(L.W - L.WT - 10, L.H - 4.5, 'Developed by @赛博老爸', { class: 'wm', 'text-anchor': 'end' });
      out += '<g class="fx-layer"></g></svg>';
      return { svg: out, L: L };
    }
    out += room(L);
    out += frontWall(L, data.board || {});
    out += podium(L, data.teacher || {});
    // 阴影层
    var sh = '';
    sideKeys.concat(gridKeys).forEach(function (key) {
      var p = L.pos(key);
      sh += deskShadow(L, p.x, p.y) + seatShadow(p.cx, p.cy);
    });
    out += '<g filter="url(#fxShadow)">' + sh + '</g>';
    // 讲台两边的座位先画（离镜头最远），再逐行画课桌 + 学生
    if (sideKeys.length)
      out +=
        '<g class="row side-row">' +
        sideKeys
          .map(function (key) {
            return seatG(L, key, data);
          })
          .join('') +
        '</g>';
    for (r = 0; r < data.rows; r++) {
      var rowS = '';
      for (k = 0; k < cols; k++) rowS += seatG(L, r + '-' + k, data);
      out += '<g class="row">' + rowS + '</g>';
    }
    out += txt(L.W - L.WT - 10, L.H - 4.5, 'Developed by @赛博老爸', { class: 'wm', 'text-anchor': 'end' });
    out += '<g class="fx-layer"></g>';
    out += '</svg>';
    return { svg: out, L: L };
  }

  return {
    INK: INK,
    GROUPS: GROUPS,
    groupColor: groupColor,
    layout: layout,
    scene: scene,
    avatar: avatar,
    teacherAvatar: teacherAvatar,
    hash: hash,
    rng: rng,
    fig: { back: studentFigure, front: studentFront, teacher: teacherFigure, teacherBack: teacherBack },
  };
})();

export { ART };
