import { $, clamp, esc, uid, todayStr, pct, fmtNum } from '../utils/common.js';
import { UI, ICON, downloadFile, copyText } from '../components/shell.js';
import {
  kbIdx,
  kbNames,
  kbPlain,
  kbNode,
  kbQIdx,
  kbAddList,
  kbNextOrd,
  kbPack,
  kbUnpack,
  kbType,
  kbParseCards,
  kbPath,
  kbTreeFromAI,
  kbSub,
  kbPathText,
  KB_TYPES,
  KB_LV,
  KB_FLAGS,
  kbCardsOf,
  kbStats,
  kbNorm,
  kbNormCard,
  kbCardsFromAI,
  kbQsOf,
  kbContext,
  kbKids,
  kbUp,
} from '../stores/knowledge.js';
import { S, save } from '../stores/session.js';
import { kbAddModal, kbOutlineHTML, kbRich, kbDraw, kbCurStats, kbSince } from './knowledge.js';
import { KB } from './knowledge-state.js';
import { kbDemoData } from '../data/knowledge.js';
import { qById, isObj, qErrRate, qtName, QDIFF } from '../stores/questions.js';
import { AIC, tplById } from '../services/assistant.js';
import { qLevel, needAI, QB, newPaper, addToPaper, QP, PRINT_CSS, curPaper, printDoc } from './questions.js';
import { ownName } from '../stores/homeroom.js';
import { parseAIJSON } from '../services/question-parser.js';
import { mathPlain, mathHTML, MX } from '../utils/math.js';
import { fileKind, FILE_MSG, readU8, decodeText, docxExtract } from '../services/office.js';
import { PDF } from '../services/pdf.js';
import { mxPrevSync } from '../components/formula.js';
import { startChat } from './assistant.js';
import { IMG } from '../services/images.js';
import { clsColor } from '../stores/schema.js';
import { rateTone } from './mistakes.js';
/* =========================================================
   知识库 · 工具：选知识点的小窗、搭建体系（粘贴大纲 / 从题库和教学进度生成 / 知识包）、
   AI（生成体系、整理卡片、从资料提炼）、打印知识清单、拿去备课和出题、掌握情况
   ========================================================= */
/* 小窗放到弹窗上面，并且加宽 */
function kbPopFix(w) {
  var p = $('#pop');
  if (!p) return;
  p.style.zIndex = 95;
  if (w) {
    var l = parseFloat(p.style.left) || 0;
    p.style.width = w + 'px';
    p.style.left = clamp(l - (w - 286) / 2, 10, window.innerWidth - w - 10) + 'px';
  }
  var r = p.getBoundingClientRect();
  if (r.bottom > window.innerHeight - 8) p.style.top = Math.max(8, window.innerHeight - r.height - 8) + 'px';
}
/* ---------- 选知识点：at 是按钮或 { x, y }；o.multi 多选，o.not 不能选的，o.top 可以选「最上层」，o.cur 当前的 ---------- */
var KPK = null;
function kbPick(at, o, cb) {
  var x, y;
  if (at && at.getBoundingClientRect) {
    var r = at.getBoundingClientRect();
    x = r.left + r.width / 2;
    y = r.bottom - 6;
  } else {
    x = at ? at.x : window.innerWidth / 2;
    y = at ? at.y : 200;
  }
  KPK = { o: o || {}, cb: cb, q: '', sel: {} };
  (KPK.o.sel || []).forEach(function (id) {
    KPK.sel[id] = 1;
  });
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">' +
      esc(KPK.o.title || '选择知识点') +
      '</div><input class="form-control" placeholder="搜一下" data-inp="kpk-q" style="height:32px;margin-bottom:8px" autocomplete="off"><div class="kpk-list d-flex flex-column scroll" id="kpkList">' +
      kbPickList() +
      '</div>' +
      (KPK.o.multi
        ? '<div class="d-flex align-items-center gap-2 mt-2"><span class="muted" id="kpkN" style="font-size:12px">' +
          (Object.keys(KPK.sel).length ? '已选 ' + Object.keys(KPK.sel).length + ' 个' : '可以选几个') +
          '</span><span class="grow"></span><button class="btn btn-sm btn-primary" data-act="kpk-ok">选好了</button></div>'
        : ''),
    x,
    y,
  );
  kbPopFix(340);
  var cur = $('#kpkList .cur');
  if (cur) cur.scrollIntoView({ block: 'center' });
}
function kbPickList() {
  var I = kbIdx(),
    o = KPK.o,
    q = KPK.q.trim().toLowerCase(),
    h = '';
  if (o.top && !q)
    h += '<button data-act="kpk-pick" data-id=""><span class="t">（最上层：单独成一册）</span></button>';
  I.order.forEach(function (n) {
    if (o.not && o.not[n.id]) return;
    if (q && kbNames(n).join('\n').toLowerCase().indexOf(q) < 0) return;
    h +=
      '<button data-act="kpk-pick" data-id="' +
      n.id +
      '" class="' +
      (KPK.sel[n.id] ? 'on' : '') +
      (o.cur === n.id ? ' cur' : '') +
      '" style="padding-left:' +
      (8 + (q ? 0 : I.depth[n.id] * 14)) +
      'px">' +
      (o.multi ? '<i class="ck"></i>' : '') +
      '<span class="t">' +
      esc(n.name) +
      '</span>' +
      (q && n.pid && I.m[n.pid] ? '<span class="muted p">' + esc(I.m[n.pid].name) + '</span>' : '') +
      '</button>';
  });
  return (
    h ||
    '<div class="muted" style="padding:10px;font-size:12.5px">' +
      (S.kb.nodes.length ? '没有找到' : '知识库还是空的') +
      '</div>'
  );
}
UI.inp['kpk-q'] = function (el) {
  KPK.q = el.value;
  $('#kpkList').innerHTML = kbPickList();
};
UI.act['kpk-pick'] = function (el) {
  var id = el.getAttribute('data-id');
  if (KPK.o.multi) {
    if (KPK.sel[id]) delete KPK.sel[id];
    else KPK.sel[id] = 1;
    el.classList.toggle('on', !!KPK.sel[id]);
    var n = $('#kpkN');
    if (n) n.textContent = '已选 ' + Object.keys(KPK.sel).length + ' 个';
    return;
  }
  var cb = KPK.cb;
  UI.closePop();
  if (cb) cb(id);
};
UI.act['kpk-ok'] = function () {
  var cb = KPK.cb,
    ids = kbIdx()
      .order.filter(function (n) {
        return KPK.sel[n.id];
      })
      .map(function (n) {
        return n.id;
      });
  UI.closePop();
  if (cb) cb(ids);
};
/* 题库那边用：选几个知识点，拿到它们的名称（去掉章节编号） */
function kbPickNames(el, cb) {
  kbPick(el, { title: '从知识库选知识点', multi: true }, function (ids) {
    cb(
      ids.map(function (id) {
        return kbPlain(kbNode(id).name);
      }),
    );
  });
}

/* ---------- 搭建体系 ---------- */
UI.act['kb-build'] = function (el) {
  var r = el.getBoundingClientRect();
  UI.pop(
    '<div class="menu"><button data-act="kb-paste">' +
      ICON.list +
      '粘贴目录大纲</button><button data-act="kb-from">' +
      ICON.layers +
      '从题库、教学进度生成</button><button data-act="kb-ai-digest">' +
      ICON.spark +
      '从资料里提炼卡片（AI）</button><hr>' +
      '<label class="mi">' +
      ICON.up +
      '导入知识包（.json）<input type="file" accept=".json" hidden data-chg="kb-imp"></label><button data-act="kb-exp" data-id="">' +
      ICON.down +
      '导出整个知识库（知识包）</button><hr>' +
      '<button data-act="kb-demo">' +
      ICON.eye +
      '载入示例（八年级上册数学）</button></div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
};
/* 粘贴大纲：可以新建一册，也可以加到已有的册 / 章下面 */
UI.act['kb-paste'] = function () {
  UI.closePop();
  var I = kbIdx(),
    tops = I.order.filter(function (n) {
      return I.depth[n.id] <= 1;
    });
  kbAddModal('', '');
  if (!tops.length) return;
  var b = $('#modalHost .modal-body'),
    d = document.createElement('div');
  d.className = 'field';
  d.innerHTML =
    '<label>加到哪里</label><select class="form-select" data-chg="ka-where"><option value="">新建一册 / 一个模块</option>' +
    tops
      .map(function (n) {
        return (
          '<option value="' + n.id + '">' + (I.depth[n.id] ? '\u3000' : '') + esc(n.name) + ' 的下面</option>'
        );
      })
      .join('') +
    '</select>';
  b.insertBefore(d, b.firstChild);
};
UI.chg['ka-where'] = function (el) {
  UI.modalCtx.pid = el.value;
  var r = $('#kaSub');
  if (r) r.closest('.row2').classList.toggle('hide', !!el.value);
};
/* 从题库的知识点、教学进度的课题生成 */
function kbFromUnits() {
  var out = [],
    ch = {},
    skip = /复习|测试|测验|考试|讲评|机动|总结/;
  S.units.forEach(function (u) {
    if (skip.test(u.name)) return;
    var m = /^(\d+)\.(\d+)/.exec(u.name.trim());
    if (m) {
      if (!ch[m[1]]) {
        ch[m[1]] = 1;
        out.push({ name: '第 ' + m[1] + ' 章', d: 0 });
      }
      out.push({ name: u.name.trim(), d: 1, hrs: u.hours });
    } else
      out.push({
        name: u.name.trim(),
        d: Object.keys(ch).length && !/^第/.test(u.name) ? 1 : 0,
        hrs: u.hours,
      });
  });
  return out;
}
function kbFromTags() {
  var un = kbQIdx().un;
  return Object.keys(un)
    .sort(function (a, b) {
      return un[b] - un[a] || a.localeCompare(b, 'zh');
    })
    .map(function (k) {
      return { name: k, d: 0, n: un[k] };
    });
}
UI.act['kb-from'] = function () {
  UI.closePop();
  var us = kbFromUnits(),
    tg = kbFromTags(),
    I = kbIdx(),
    roots = I.kids[''];
  if (!us.length && !tg.length) {
    UI.toast(
      S.kb.nodes.length
        ? '题库里的知识点都已经在知识体系里了，教学进度里也没有课题'
        : '题库里还没有标知识点的题，教学进度里也没有课题。先用「粘贴目录大纲」吧',
      3600,
    );
    return;
  }
  UI.modal({
    title: '从题库、教学进度生成',
    wide: true,
    body:
      (us.length
        ? '<label class="kb-opt d-flex"><input type="checkbox" id="kfUnits" checked><div><b>教学进度里的 ' +
          us.filter(function (x) {
            return x.d > 0 || !/^第 \d+ 章$/.test(x.name);
          }).length +
          ' 个课题</b><span>按章节排好，带上计划课时；复习、测试这些不算。章的名称先写成「第 14 章」，加进来以后可以改。</span>' +
          kbOutlineHTML(us, 12) +
          '</div></label>'
        : '') +
      (tg.length
        ? '<label class="kb-opt d-flex"><input type="checkbox" id="kfTags" checked><div><b>题库里的 ' +
          tg.length +
          ' 个知识点</b><span>是题目上标过、但知识体系里还没有的。先放进「题库里的知识点」这一组，再用「移动到…」归到各章各节。</span><div class="kb-chips d-flex flex-wrap align-items-center">' +
          tg
            .slice(0, 24)
            .map(function (x) {
              return '<span class="badge kp">' + esc(x.name) + '<b>' + x.n + '</b></span>';
            })
            .join('') +
          (tg.length > 24 ? '<span class="muted">等 ' + tg.length + ' 个</span>' : '') +
          '</div></div></label>'
        : '') +
      '<div class="field mt-3"><label>加到哪里</label><select class="form-select" id="kfWhere"><option value="">新建一册：' +
      esc(kbBookName()) +
      '</option>' +
      roots
        .map(function (n) {
          return (
            '<option value="' +
            n.id +
            '"' +
            (roots.length === 1 ? ' selected' : '') +
            '>' +
            esc(n.name) +
            ' 的下面</option>'
          );
        })
        .join('') +
      '</select></div>',
    foot: '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kb-from-ok">生成</button>',
  });
};
function kbBookName() {
  var st = S.settings;
  return (st.grade || st.stage || '') + (st.teacher.subject || '');
}
function kbEnsureRoot(pid, name) {
  if (pid && kbNode(pid)) return pid;
  return kbAddList('', [
    { name: name || kbBookName() || '我的知识库', d: 0, sub: S.settings.teacher.subject || '' },
  ])[0].id;
}
UI.act['kb-from-ok'] = function () {
  var useU = $('#kfUnits') && $('#kfUnits').checked,
    useT = $('#kfTags') && $('#kfTags').checked;
  if (!useU && !useT) {
    UI.toast('至少勾一项');
    return;
  }
  var pid = kbEnsureRoot($('#kfWhere').value),
    n = 0,
    first = '';
  if (useU) {
    var a = kbAddList(pid, kbFromUnits());
    n += a.length;
    if (a[0]) first = a[0].id;
  }
  if (useT) {
    var g = kbAddList(
      pid,
      [
        {
          name: '题库里的知识点',
          d: 0,
          goal: '从题库的题目上收集来的知识点，还没有归到章节里。用「移动到…」放到合适的位置。',
        },
      ].concat(
        kbFromTags().map(function (x) {
          return { name: x.name, d: 1 };
        }),
      ),
    );
    n += g.length - 1;
    if (!first) first = g[0].id;
  }
  KB.view = 'tree';
  KB.cur = first || pid;
  KB.open[pid] = 1;
  KB.open[KB.cur] = 1;
  S.settings.kbCur = KB.cur;
  save();
  UI.closeModal();
  UI.go('kb');
  UI.toast('已生成 ' + n + ' 个知识点');
};
UI.act['kb-demo'] = function () {
  UI.closePop();
  function run() {
    var d = kbDemoData(uid('k'), qById('dq1') ? 'dq' : '');
    d.nodes[0].ord = kbNextOrd('');
    S.kb.nodes = S.kb.nodes.concat(d.nodes);
    S.kb.cards = S.kb.cards.concat(d.cards);
    KB.view = 'tree';
    KB.cur = '';
    KB.inited = false;
    S.settings.kbCur = '';
    save();
    UI.go('kb');
    UI.toast('已载入示例：八年级上册数学，' + d.nodes.length + ' 个节点、' + d.cards.length + ' 张卡片');
  }
  if (S.kb.nodes.length)
    UI.confirm(
      '载入示例知识库',
      '会在现有的知识库后面加一册「八年级上册」（人教版数学，5 章、70 多张卡片），不影响已有的内容。看完不需要可以整册删掉。',
      '载入',
      run,
    );
  else run();
};
/* 知识包 */
UI.act['kb-exp'] = function (el) {
  var id = el.getAttribute('data-id') || '',
    n = kbNode(id);
  UI.closePop();
  if (!S.kb.nodes.length) return;
  var p = kbPack(id);
  downloadFile(
    '知识包-' +
      String(n ? n.name : (S.settings.teacher.subject || '') + '知识库').replace(/[\\\/:*?"<>|]/g, '_') +
      '-' +
      todayStr() +
      '.json',
    JSON.stringify(p),
    'application/json',
  );
  UI.toast(
    '已导出：' +
      p.nodes.length +
      ' 个节点、' +
      p.cards.length +
      ' 张卡片。发给同事，对方在知识库里「导入知识包」就能用',
    3800,
  );
};
UI.chg['kb-imp'] = function (el) {
  var f = el.files[0];
  el.value = '';
  UI.closePop();
  if (!f) return;
  var rd = new FileReader();
  rd.onload = function () {
    var d = null;
    try {
      d = JSON.parse(rd.result);
    } catch (e) {
      d = null;
    }
    if (d && !d.kbpack && d.kb && Array.isArray(d.kb.nodes))
      d = {
        kbpack: 1,
        name: '备份里的知识库',
        nodes: d.kb.nodes,
        cards: d.kb.cards || [],
        imgs: d.qimg || {},
      }; // 工作台的备份文件：只取里面的知识库
    if (!d || !d.kbpack || !Array.isArray(d.nodes) || !d.nodes.length) {
      UI.toast('这不是知识包文件（要选从知识库里导出的 .json）', 3200);
      return;
    }
    UI.confirm(
      '导入知识包',
      '「' +
        esc(String(d.name || '知识包')) +
        '」里有 ' +
        d.nodes.length +
        ' 个节点、' +
        (d.cards || []).length +
        ' 张卡片。会加在现有知识库的后面，不影响已有的内容。',
      '导入',
      function () {
        var r = kbUnpack(d, '');
        if (!r) {
          UI.toast('导入失败，文件内容不对');
          return;
        }
        KB.view = 'tree';
        KB.cur = r.tops[0] ? r.tops[0].id : '';
        KB.inited = false;
        S.settings.kbCur = KB.cur;
        save();
        UI.go('kb');
        UI.toast('已导入 ' + r.nodes + ' 个节点、' + r.cards + ' 张卡片');
      },
    );
  };
  rd.readAsText(f, 'utf-8');
};

/* ---------- 批量导入卡片：粘贴一段整理好的文字，空行隔开就是一张 ---------- */
UI.act['kb-cards-paste'] = function (el) {
  var id = el.getAttribute('data-id') || KB.cur,
    n = kbNode(id);
  if (!n) return;
  UI.modal({
    title: '批量导入卡片到「' + esc(n.name) + '」',
    wide: true,
    body:
      '<div class="field"><textarea class="form-control" id="kiText" data-inp="ki-text" data-mx style="min-height:200px" placeholder="【公式定理】平方差公式\n(a + b)(a − b) = a² − b²\n说明：两个数的和与这两个数的差的积，等于这两个数的平方差。\n\n【易错】漏掉中间项\n(a + b)² = a² + b²\n正解：(a + b)² = a² + 2ab + b²" autofocus></textarea>' +
      '<div class="hint">每张卡片之间空一行；第一行是标题，前面可以写【概念】【公式定理】【方法】【例题】【易错】【口诀】【考法】【拓展】【教学建议】；「解析、点拨、正解、说明」开头的行算补充内容。从 Word 复制带公式的内容，公式会自动转好。想让 AI 来拆，用「搭建体系 → 从资料里提炼卡片」。</div></div><div id="kiPrev"></div>',
    foot: '<span class="muted" id="kiN" style="margin-right:auto;font-size:12.5px"></span><button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ki-ok">导入</button>',
  });
  UI.modalCtx.nid = id;
};
function kbPrevCard(c, nodeName) {
  var T = kbType(c.type);
  return (
    '<div class="kb-card flat" style="--c:' +
    T.c +
    '"><div class="kb-card-h"><span class="kb-type">' +
    T.t +
    '</span>' +
    (c.title ? '<b>' + esc(c.title) + '</b>' : '') +
    (nodeName
      ? '<span class="grow"></span><span class="muted wb-text-xs">' + esc(nodeName) + '</span>'
      : '') +
    '</div>' +
    (c.body ? '<div class="kb-card-b">' + kbRich(c.body) + '</div>' : '') +
    (c.more ? '<div class="kb-card-m">' + kbRich(c.more) + '</div>' : '') +
    '</div>'
  );
}
UI.inp['ki-text'] = function (el) {
  var list = kbParseCards(el.value),
    pv = $('#kiPrev'),
    n = $('#kiN');
  if (n) n.textContent = list.length ? '认出 ' + list.length + ' 张卡片' : '';
  if (pv)
    pv.innerHTML = list.length
      ? '<div class="kb-prev d-flex flex-column">' +
        list
          .slice(0, 20)
          .map(function (c) {
            return kbPrevCard(c);
          })
          .join('') +
        '</div>'
      : '';
};
UI.act['ki-ok'] = function () {
  var list = kbParseCards($('#kiText').value),
    nid = UI.modalCtx.nid;
  if (!list.length) {
    $('#kiText').focus();
    UI.toast('先把内容粘贴进来');
    return;
  }
  var t = Date.now();
  list.forEach(function (c, i) {
    c.nid = nid;
    c.ct = c.ut = t + i;
    S.kb.cards.push(c);
  });
  save();
  UI.closeModal();
  kbDraw();
  UI.toast('已导入 ' + list.length + ' 张卡片');
};

/* ---------- AI：先配置 API；没配置、选了「改用复制提示词」的，复制提示词再把回复粘回来 ---------- */
var KB_TREE_SPEC =
  '只输出一个 JSON 数组，不要任何解释。每个元素是一章，例如：[{"name":"第十四章 整式的乘法与因式分解","goal":"本章的学习目标，一两句话","children":[{"name":"14.1 整式的乘法","hours":5,"children":[{"name":"同底数幂的乘法","level":"掌握","key":true,"hard":false,"exam":true}]}]}]。字段：name（名称）、hours（建议课时，写在节上）、level（课程标准的要求：了解 / 理解 / 掌握 / 运用，写在知识点上）、key（是不是重点）、hard（是不是难点）、exam（是不是常考）、goal（学习目标，选填）、children（下级）。';
var KB_CARD_SPEC =
  '只输出一个 JSON 数组，不要任何解释。每张卡片一个对象：{"type":"概念","title":"标题","body":"正文","more":"补充","node":"所属知识点的名称"}。type 只能是：概念 / 公式定理 / 方法 / 例题 / 易错 / 口诀 / 考法 / 拓展 / 教学建议。各类型的写法：概念——body 写定义，more 写理解要点或例子；公式定理——body 写公式、定理、法则、性质，more 写适用条件、推导或常用变形；方法——body 写步骤，more 写示例；例题——body 写题目，more 写解答和点拨；易错——body 写典型错误，more 写正解和辨析；口诀——body 写口诀，more 写怎么理解；考法——body 写常见考法，more 写题型、分值和命题方向；拓展——body 写拓展内容或素材；教学建议——body 写教学建议。数学、理化的式子用 $…$ 包起来的 LaTeX 书写（如 $\\frac{a}{b}$、$x^2$、$\\sqrt{2}$、$a \\neq 0$），其他文字不要用 LaTeX；多条内容用 \\n 分行。';
var KG = null;
/* o：{ title, desc, sys, prompt, max, parse(txt) → 数组, item(x) → 一条的预览, list(arr) → 整体预览（给了就不让逐条勾选）, done(arr), doneText } */
function kbGen(o) {
  KG = {
    o: o,
    out: '',
    list: [],
    pick: {},
    busy: false,
    err: '',
    msg: '',
    ctrl: null,
    pasted: '',
    manual: !AIC.ready(),
  };
  var my = KG;
  UI.modal({
    title: o.title,
    wide: true,
    body: '<div id="kgBody"></div>',
    foot: '<div id="kgFoot" style="display:flex;gap:8px;width:100%;justify-content:flex-end;align-items:center"></div>',
    onClose: function () {
      if (my.ctrl)
        try {
          my.ctrl.abort();
        } catch (e) {}
      // 从一个编辑窗口里发起的（o.back）：没用这次的结果就关掉了，回到原来的窗口，写了一半的内容还在
      if (o.back && !my.done) {
        var pg = UI.page;
        setTimeout(function () {
          if (UI.page === pg && !UI.modalCtx) o.back();
        }, 0);
      }
    },
  });
  if (KG.manual) renderKG();
  else runKG();
}
function runKG() {
  KG.busy = true;
  KG.err = '';
  KG.out = '';
  KG.msg = '';
  KG.list = [];
  renderKG();
  var my = KG,
    ctrl = (KG.ctrl = window.AbortController ? new AbortController() : null);
  AIC.ask({
    messages: [
      { role: 'system', content: my.o.sys },
      { role: 'user', content: my.o.prompt },
    ],
    signal: ctrl ? ctrl.signal : null,
    max: my.o.max || 8000,
    temp: 0.4,
    think: false,
    tries: 3,
    onDelta: function (d, full) {
      if (KG !== my) return;
      KG.out = full;
      var b = $('#kgLive');
      if (b) {
        b.textContent = full.slice(-600);
        b.scrollTop = b.scrollHeight;
      }
    },
    check: function (txt) {
      var l = my.o.parse(txt);
      return l && l.length ? l : null;
    },
    onRetry: function (n, e) {
      if (KG !== my) return;
      KG.out = '';
      KG.msg =
        (e && e.status === 429
          ? '请求太频繁，'
          : e && e.cut
            ? '回复太长被截断了，'
            : '这次的回复没认出来，') +
        '自动重新生成（第 ' +
        (n + 1) +
        ' 次）…';
      renderKG();
    },
  })
    .then(function (r) {
      if (KG !== my) return;
      KG.busy = false;
      kgShow(r.val);
    })
    .catch(function (e) {
      if (KG !== my) return;
      KG.busy = false;
      KG.err =
        e && e.abort
          ? ''
          : ((e && e.message) || '生成失败') +
            (e && e.parse ? '\n已经自动重试了 3 次。可以把范围写小一点，再点「重试」。' : '');
      renderKG();
    });
}
function kgShow(list) {
  KG.list = list;
  KG.pick = {};
  list.forEach(function (x, i) {
    KG.pick[i] = 1;
  });
  KG.err = '';
  renderKG();
}
function kgPicked() {
  return KG.o.list
    ? KG.list
    : KG.list.filter(function (x, i) {
        return KG.pick[i];
      });
}
function kgFootHTML() {
  var n = kgPicked().length;
  return (
    '<span class="muted wb-aside-caption">AI 整理的内容请老师过目，存进来以后可以再改</span>' +
    (KG.manual
      ? ''
      : '<button class="btn btn-light" data-act="kg-again">' + ICON.refresh + '重新生成</button>') +
    '<button class="btn btn-primary" data-act="kg-do"' +
    (n ? '' : ' disabled') +
    '>' +
    (KG.o.doneText || '存进知识库') +
    (n ? '（' + n + '）' : '') +
    '</button>'
  );
}
function renderKG() {
  var el = $('#kgBody'),
    ft = $('#kgFoot');
  if (!el || !KG) return;
  var o = KG.o,
    h = '',
    f = '';
  if (o.desc)
    h += '<div class="muted" style="font-size:13px;margin:-2px 0 12px;line-height:1.7">' + o.desc + '</div>';
  if (KG.list.length) {
    h += o.list
      ? o.list(KG.list)
      : '<div class="qg-list d-flex flex-column">' +
        KG.list
          .map(function (x, i) {
            return (
              '<label class="qg-item d-flex' +
              (KG.pick[i] ? ' on' : '') +
              '"><input type="checkbox" data-chg="kg-pick" data-i="' +
              i +
              '"' +
              (KG.pick[i] ? ' checked' : '') +
              '><div class="grow">' +
              o.item(x, i) +
              '</div></label>'
            );
          })
          .join('') +
        '</div>';
    f = kgFootHTML();
  } else if (KG.manual) {
    h +=
      '<div class="qg-steps d-flex flex-column"><div><b>1</b>复制下面的提示词，发给豆包、DeepSeek、Kimi 等任意 AI</div><div><b>2</b>把 AI 的回复整段复制回来，粘贴到下面</div></div>' +
      '<div class="prompt-box" style="max-height:170px">' +
      esc(o.sys + '\n\n' + o.prompt) +
      '</div>' +
      '<textarea class="form-control" id="kgPaste" style="min-height:110px;margin-top:10px" placeholder="' +
      esc(o.pasteTip || '把 AI 回复的内容（以 [ 开头的那一段）粘贴到这里') +
      '">' +
      esc(KG.pasted) +
      '</textarea>' +
      (KG.err ? '<div class="msg-err mt-2">' + esc(KG.err) + '</div>' : '');
    f =
      '<button class="btn btn-light" data-act="kg-set" style="margin-right:auto">配置 API，直接生成</button><button class="btn btn-light" data-act="kg-copy">' +
      ICON.copy +
      '复制提示词</button><button class="btn btn-primary" data-act="kg-parse">识别</button>';
  } else {
    if (KG.busy)
      h +=
        '<div class="qg-run"><span class="spin"></span>' +
        esc(KG.msg || 'AI 正在整理，一般要 20–60 秒…') +
        '</div><pre class="prompt-box" id="kgLive" style="max-height:200px">' +
        esc(KG.out.slice(-600)) +
        '</pre>';
    if (KG.err) h += '<div class="msg-err">' + esc(KG.err).replace(/\n/g, '<br>') + '</div>';
    f = KG.busy
      ? '<button class="btn btn-light" data-act="kg-stop">停止</button>'
      : '<button class="btn btn-light" data-act="kg-set">检查 AI 接口</button><button class="btn btn-primary" data-act="kg-again">' +
        ICON.refresh +
        '重试</button>';
  }
  el.innerHTML = h;
  if (ft) ft.innerHTML = f;
}
UI.act['kg-copy'] = function () {
  copyText(KG.o.sys + '\n\n' + KG.o.prompt);
};
UI.act['kg-parse'] = function () {
  var t = ($('#kgPaste') || {}).value || '';
  KG.pasted = t;
  if (!t.trim()) {
    UI.toast('先把 AI 的回复粘贴进来');
    return;
  }
  var l = KG.o.parse(t);
  if (!l || !l.length) {
    KG.err = KG.o.badTip || '没认出来，请检查粘贴的内容是不是 AI 回复的完整 JSON。';
    renderKG();
    return;
  }
  kgShow(l);
};
UI.act['kg-stop'] = function () {
  if (KG.ctrl)
    try {
      KG.ctrl.abort();
    } catch (e) {}
  KG.busy = false;
  renderKG();
};
UI.act['kg-again'] = function () {
  runKG();
};
UI.chg['kg-pick'] = function (el) {
  var i = el.getAttribute('data-i');
  if (el.checked) KG.pick[i] = 1;
  else delete KG.pick[i];
  el.closest('.qg-item').classList.toggle('on', el.checked);
  var ft = $('#kgFoot');
  if (ft) ft.innerHTML = kgFootHTML();
};
UI.act['kg-do'] = function () {
  var l = kgPicked(),
    cb = KG.o.done;
  if (!l.length) return;
  KG.done = 1;
  UI.closeModal();
  cb(l);
};
UI.act['kg-set'] = function () {
  if (KG) KG.done = 1;
  UI.closeDrawer();
  UI.closeModal();
  UI.go('settings', { sec: 'ai' });
}; // 去设置里配 AI 接口
function kbSys() {
  return (
    '你是一名熟悉中国中小学课程标准和各版本教材的' +
    qLevel() +
    ownName() +
    '教研员，正在帮一线老师整理学科知识库。内容必须准确、规范，用课程标准和教材里的说法；例题的答案要自己验算一遍；拿不准的内容不要写，不编造教材里没有的章节和结论。'
  );
}

/* AI 生成知识体系 */
UI.act['kb-ai-tree'] = function () {
  UI.closePop();
  if (
    !needAI('AI 生成知识体系', false, function () {
      UI.act['kb-ai-tree']();
    })
  )
    return;
  var I = kbIdx(),
    tops = I.order.filter(function (n) {
      return I.depth[n.id] <= 1;
    }),
    cur = kbNode(KB.cur),
    root = cur ? kbPath(cur.id)[0] : null;
  var book = root
    ? [root.ed, root.name, root.sub].filter(Boolean).join(' ')
    : [S.settings.grade || S.settings.stage, S.settings.teacher.subject].filter(Boolean).join(' ');
  UI.modal({
    title: 'AI 生成知识体系',
    wide: true,
    body:
      '<div class="row2"><div class="field"><label>教材和年级<span class="req">*</span></label><input class="form-control" id="ktBook" value="' +
      esc(book) +
      '" placeholder="如：人教版 八年级上册 数学" autofocus></div>' +
      '<div class="field"><label>生成哪一部分<span class="muted fw-normal">（不填就是整册）</span></label><input class="form-control" id="ktScope" placeholder="如：第十四章 整式的乘法与因式分解"></div></div>' +
      '<div class="row2"><div class="field"><label>细到哪一级</label><div class="seg light" id="ktDepth"><button type="button" data-act="chip-one" data-v="2">章 → 节</button><button type="button" class="on" data-act="chip-one" data-v="3">章 → 节 → 知识点</button></div></div>' +
      '<div class="field"><label>加到哪里</label><select class="form-select" id="ktWhere"><option value="">新建一册</option>' +
      tops
        .map(function (n) {
          return (
            '<option value="' +
            n.id +
            '"' +
            (root && tops.length && n.id === root.id ? ' selected' : '') +
            '>' +
            (I.depth[n.id] ? '\u3000' : '') +
            esc(n.name) +
            ' 的下面</option>'
          );
        })
        .join('') +
      '</select></div></div>' +
      '<div class="field"><label>其他要求<span class="muted fw-normal">（选填）</span></label><input class="form-control" id="ktMore" placeholder="如：按 2022 年版课程标准；知识点的名称和教材目录保持一致"></div>' +
      '<div class="msg-warn">AI 记的教材目录不一定准，章节的顺序和名称请对照课本核对一遍。手边有电子版目录的话，用「搭建体系 → 粘贴目录大纲」更可靠。</div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kt-go">' +
      ICON.spark +
      (AIC.ready() ? '开始生成' : '生成提示词') +
      '</button>',
  });
};
UI.act['kt-go'] = function () {
  var book = $('#ktBook').value.trim(),
    scope = $('#ktScope').value.trim(),
    more = $('#ktMore').value.trim(),
    dep = ($('#ktDepth .on') || {}).getAttribute ? $('#ktDepth .on').getAttribute('data-v') : '3',
    where = $('#ktWhere').value;
  if (!book) {
    $('#ktBook').focus();
    UI.toast('写上教材和年级');
    return;
  }
  kbGen({
    title: 'AI 生成知识体系',
    sys: kbSys(),
    max: 8000,
    desc: '「' + esc(book) + '」' + (scope ? ' · ' + esc(scope) : ' · 整册'),
    prompt:
      '请梳理「' +
      book +
      '」' +
      (scope ? '里「' + scope + '」这一部分' : '整册') +
      '的知识体系，按教材的 章 → 节' +
      (dep === '2'
        ? ' 两级组织，不用列到知识点。'
        : ' → 知识点 三级组织，每一节下面列出 3–8 个知识点；知识点的名称要简短、规范，用教材和课程标准里的说法，不要带编号。') +
      '章和节的名称、顺序和教材目录一致（章写成「第十四章 ……」，节写成「14.1 ……」这样带编号的形式）。' +
      (more ? '\n老师的要求：' + more : '') +
      '\n\n' +
      KB_TREE_SPEC,
    parse: function (txt) {
      var l = kbTreeFromAI(parseAIJSON(txt, true));
      return l.length >= 2 ? l : null;
    },
    list: function (l) {
      return (
        '<div class="flabel" style="margin-bottom:6px">一共 ' +
        l.length +
        ' 个，层级是这样的：</div>' +
        kbOutlineHTML(l, 400)
      );
    },
    doneText: '加进知识库',
    done: function (l) {
      var pid =
          where && kbNode(where)
            ? where
            : kbAddList('', [{ name: book, d: 0, sub: S.settings.teacher.subject || '' }])[0].id,
        made = kbAddList(pid, l);
      KB.view = 'tree';
      KB.cur = made[0] ? made[0].id : pid;
      KB.open[pid] = 1;
      kbPath(pid).forEach(function (n) {
        KB.open[n.id] = 1;
      });
      S.settings.kbCur = KB.cur;
      save();
      UI.go('kb');
      UI.toast('已加进知识库：' + made.length + ' 个。接下来可以点开一节，让 AI 整理卡片', 3600);
    },
  });
};

/* AI 整理知识卡片 */
var KA = null;
UI.act['kb-ai-cards'] = function (el) {
  var id = (el && el.getAttribute('data-id')) || KB.cur,
    n = kbNode(id);
  UI.closePop();
  if (!n) return;
  if (
    !needAI('AI 整理知识卡片', false, function () {
      UI.act['kb-ai-cards'](el);
    })
  )
    return;
  var I = kbIdx(),
    pts = kbSub(id).filter(function (x) {
      return x !== id && !I.kids[x].length;
    });
  KA = { id: id, types: { concept: 1, rule: 1, method: 1, example: 1, pitfall: 1, memo: 1 }, size: 'm' };
  UI.modal({
    title: 'AI 整理知识卡片',
    wide: true,
    body:
      '<div class="kb-ai-at d-flex align-items-center">' +
      ICON.kb +
      '<div><b>' +
      esc(n.name) +
      '</b><span>' +
      esc(kbPathText(n.pid)) +
      (pts.length ? ' · 下面有 ' + pts.length + ' 个知识点，AI 会分别整理，卡片自动挂到对应的知识点上' : '') +
      '</span></div></div>' +
      (pts.length > 12
        ? '<div class="msg-warn mb-2">这一部分的知识点比较多，一次整理容易写得太粗。建议点开一节，一节一节地整理。</div>'
        : '') +
      '<div class="field"><label>要哪些类型的卡片</label><div class="chips" id="kaTypes">' +
      KB_TYPES.map(function (t) {
        return (
          '<button type="button" class="' +
          (KA.types[t.id] ? 'on' : '') +
          '" data-act="ka-type" data-v="' +
          t.id +
          '">' +
          t.t +
          '</button>'
        );
      }).join('') +
      '</div></div>' +
      '<div class="row2"><div class="field"><label>详略</label><div class="seg light" id="kaSize"><button type="button" data-act="chip-one" data-v="s">精简</button><button type="button" class="on" data-act="chip-one" data-v="m">标准</button><button type="button" data-act="chip-one" data-v="l">详细</button></div></div>' +
      '<div class="field"><label>结合学情</label><label class="chk" style="height:34px"><input type="checkbox" id="kaWrong" checked>把学生在这里常错的题一起发给 AI</label></div></div>' +
      '<div class="field"><label>其他要求<span class="muted fw-normal">（选填）</span></label><input class="form-control" id="kaMore" placeholder="如：例题用中考真题的风格；易错点结合计算的符号问题"></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="ka-go">' +
      ICON.spark +
      (AIC.ready() ? '开始整理' : '生成提示词') +
      '</button>',
  });
};
UI.act['ka-type'] = function (el) {
  var k = el.getAttribute('data-v');
  KA.types[k] = KA.types[k] ? 0 : 1;
  el.classList.toggle('on', !!KA.types[k]);
};
/* 一个节点的说明文字：路径、要求、下面的知识点、已有的卡片 */
function kbBrief(id) {
  var I = kbIdx(),
    n = I.m[id],
    kids = kbSub(id).filter(function (x) {
      return x !== id;
    }),
    meta = [],
    h = '【知识点】' + kbPathText(id) + '\n';
  if (n.lv) meta.push('课程标准的要求：' + KB_LV[n.lv]);
  KB_FLAGS.forEach(function (f) {
    if (n[f[0]]) meta.push(f[1]);
  });
  if (meta.length) h += meta.join('；') + '\n';
  if (n.goal) h += '学习目标：' + n.goal.replace(/\s+/g, ' ') + '\n';
  if (kids.length)
    h +=
      '它下面的知识点：\n' +
      kids
        .slice(0, 40)
        .map(function (x) {
          var k = I.m[x];
          return (
            new Array(I.depth[x] - I.depth[id]).join('  ') +
            '- ' +
            k.name +
            (k.lv ? '（' + KB_LV[k.lv] + '）' : '')
          );
        })
        .join('\n') +
      '\n';
  var have = kbCardsOf(id, true);
  if (have.length)
    h +=
      '已经有的卡片（不要重复）：' +
      have
        .slice(0, 30)
        .map(function (c) {
          return '[' + kbType(c.type).t + ']' + (c.title || mathPlain(c.body).slice(0, 16));
        })
        .join('；') +
      '\n';
  return h;
}
function kbWrongBrief(id) {
  var st = kbStats().by[id];
  if (!st) return '';
  var bad = st.list
    .filter(function (it) {
      return it.q.stem && it.got < it.full;
    })
    .sort(function (a, b) {
      return b.err - a.err;
    })
    .slice(0, 5);
  if (!bad.length) return '';
  return (
    '学生在这里常错的题（班级批改数据）：\n' +
    bad
      .map(function (it, i) {
        var wa = Object.keys(it.ans)
          .sort(function (a, b) {
            return it.ans[b] - it.ans[a];
          })
          .slice(0, 3);
        return (
          i +
          1 +
          '. ' +
          mathPlain(it.q.stem).replace(/\s+/g, ' ').slice(0, 120) +
          '（正确答案：' +
          mathPlain(it.q.ans || '').slice(0, 40) +
          '；' +
          (isObj(it.q) ? '错误率' : '失分率') +
          ' ' +
          pct(it.err) +
          (wa.length ? '；常见错误答案：' + wa.join('、') : '') +
          '）'
        );
      })
      .join('\n') +
    '\n'
  );
}
/* AI 给的卡片挂到哪个节点：按 node 写的名称在 id 这一部分里找，找不到就挂在 id 上 */
function kbPlaceCards(list, id) {
  var I = kbIdx(),
    map = {};
  kbSub(id).forEach(function (x) {
    kbNames(I.m[x]).forEach(function (nm) {
      var k = kbNorm(nm);
      if (k && !map[k]) map[k] = x;
    });
  });
  var t = Date.now();
  list.forEach(function (c, i) {
    var o = kbNormCard(c);
    o.nid = map[kbNorm(c.node)] || id;
    o.id = uid('kc');
    o.ct = o.ut = t + i;
    o.src = o.src || 'AI 整理';
    S.kb.cards.push(o);
  });
}
UI.act['ka-go'] = function () {
  var id = KA.id,
    n = kbNode(id);
  if (!n) return;
  var types = KB_TYPES.filter(function (t) {
      return KA.types[t.id];
    }),
    size = (
      $('#kaSize .on') || {
        getAttribute: function () {
          return 'm';
        },
      }
    ).getAttribute('data-v'),
    more = $('#kaMore').value.trim(),
    wrong = $('#kaWrong').checked;
  if (!types.length) {
    UI.toast('至少选一种类型');
    return;
  }
  var I = kbIdx(),
    pts = kbSub(id).filter(function (x) {
      return x !== id && !I.kids[x].length;
    });
  var amount = pts.length
    ? '每个知识点整理 ' +
      (size === 's' ? '1–2' : size === 'l' ? '3–5' : '2–3') +
      ' 张最有用的卡片（不必每种类型都有），node 写这张卡片属于哪个知识点（用上面列出的名称）'
    : (size === 's'
        ? '每种类型 1 张，一共不超过 ' + types.length + ' 张'
        : size === 'l'
          ? '每种类型 2–3 张，一共 ' + types.length * 2 + '–' + types.length * 3 + ' 张'
          : '重要的类型 1–2 张，一共 ' + Math.max(4, types.length) + '–' + (types.length + 4) + ' 张') +
      '，node 写「' +
      kbPlain(n.name) +
      '」';
  kbGen({
    title: 'AI 整理知识卡片',
    sys: kbSys(),
    max: 8000,
    desc:
      '「' +
      esc(n.name) +
      '」 · ' +
      types
        .map(function (t) {
          return t.t;
        })
        .join('、'),
    prompt:
      '请为下面的知识点整理知识卡片，老师备课、讲评和学生复习时用。\n\n' +
      kbBrief(id) +
      (wrong ? kbWrongBrief(id) : '') +
      '\n【要求】\n1. 卡片类型只用这几种：' +
      types
        .map(function (t) {
          return t.t;
        })
        .join(' / ') +
      '；' +
      amount +
      '。\n2. 一张卡片只讲一件事，标题简短；正文条理清楚，几条内容分行写。\n3. 易错卡片写学生真实会犯的错（有批改数据的，优先用上面常错的题和错误答案）；例题要典型，解答写出关键步骤。\n4. 适合' +
      qLevel() +
      '学生的水平，不超纲。' +
      (more ? '\n5. 老师的要求：' + more : '') +
      '\n\n' +
      KB_CARD_SPEC,
    parse: function (txt) {
      var l = kbCardsFromAI(parseAIJSON(txt, true));
      return l.length ? l : null;
    },
    item: function (c) {
      return kbPrevCard(c, pts.length ? c.node : '');
    },
    done: function (l) {
      kbPlaceCards(l, id);
      save();
      kbDraw();
      UI.toast('已存进知识库 ' + l.length + ' 张卡片');
    },
  });
};
/* 从资料里提炼卡片：粘贴一段，或者选 Word、PDF、文本文件 */
var KD = null;
function kbReadDoc(f) {
  var kind = fileKind(f);
  if (FILE_MSG[kind] && kind !== 'xls') return Promise.reject(new Error(FILE_MSG[kind]));
  if (kind !== 'docx' && kind !== 'pdf' && kind !== 'txt')
    return Promise.reject(
      new Error('这种文件读不了。支持 Word（.docx）、PDF 和文本文件；图片、扫描件请先转成文字再粘贴。'),
    );
  return readU8(f).then(function (u8) {
    if (kind === 'txt') return decodeText(u8);
    if (kind === 'docx') {
      if (u8[0] === 0xd0 && u8[1] === 0xcf) throw new Error(FILE_MSG.enc);
      return docxExtract(u8).text;
    }
    var pdf = PDF.open(u8),
      tx = pdf.pages
        .filter(function (p) {
          return p.ok;
        })
        .map(function (p) {
          return p.text;
        })
        .join('\n');
    if (!tx.trim()) throw new Error('这个 PDF 里没读出文字（可能是扫描件）。可以把内容复制出来粘贴。');
    return tx;
  });
}
UI.act['kb-ai-digest'] = function () {
  UI.closePop();
  if (!S.kb.nodes.length) {
    UI.toast('先把知识体系搭起来，再往上放卡片');
    return;
  }
  if (
    !needAI('从资料里提炼卡片', false, function () {
      UI.act['kb-ai-digest']();
    })
  )
    return;
  KD = { id: KB.cur && kbNode(KB.cur) ? KB.cur : kbIdx().order[0].id };
  UI.modal({
    title: '从资料里提炼卡片',
    wide: true,
    body:
      '<div class="field"><label>资料内容<span class="req">*</span></label><textarea class="form-control" id="kdText" data-mx style="min-height:190px" placeholder="把知识点总结、教参片段、复习提纲、自己的备课笔记粘贴到这里，AI 拆成一张一张的卡片" autofocus></textarea>' +
      '<div class="hint">也可以<label class="lnk">选一个文件<input type="file" hidden accept=".docx,.pdf,.txt,.md" data-chg="kd-file"></label>（Word .docx、PDF、文本）。<span id="kdMsg"></span></div></div>' +
      '<div class="field"><label>放到哪一部分</label><button type="button" class="form-control kc-node text-start text-nowrap" id="kdNode" data-act="kd-node">' +
      esc(kbPathText(KD.id)) +
      '</button><div class="hint">AI 会把每张卡片挂到这一部分里最合适的知识点上</div></div>',
    foot:
      '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-primary" data-act="kd-go">' +
      ICON.spark +
      (AIC.ready() ? '开始提炼' : '生成提示词') +
      '</button>',
  });
};
UI.act['kd-node'] = function (el) {
  kbPick(el, { title: '放到哪一部分', cur: KD.id }, function (id) {
    KD.id = id;
    $('#kdNode').textContent = kbPathText(id);
  });
};
UI.chg['kd-file'] = function (el) {
  var f = el.files[0],
    msg = $('#kdMsg');
  el.value = '';
  if (!f) return;
  if (msg) msg.textContent = '正在读「' + f.name + '」…';
  kbReadDoc(f).then(
    function (t) {
      var ta = $('#kdText');
      if (ta) {
        ta.value = t.trim();
        mxPrevSync(ta);
      }
      if (msg) msg.textContent = '已读入「' + f.name + '」，' + t.trim().length + ' 字';
    },
    function (e) {
      if (msg) msg.innerHTML = '<span class="dn">' + esc(e.message) + '</span>';
    },
  );
};
UI.act['kd-go'] = function () {
  var text = $('#kdText').value.trim(),
    id = KD.id,
    n = kbNode(id);
  if (!text) {
    $('#kdText').focus();
    UI.toast('先把资料粘贴进来');
    return;
  }
  if (!n) return;
  var I = kbIdx(),
    cut = text.length > 6000,
    names = kbSub(id)
      .slice(0, 80)
      .map(function (x) {
        return I.m[x].name;
      });
  if (cut) text = text.slice(0, 6000);
  kbGen({
    title: '从资料里提炼卡片',
    sys: kbSys(),
    max: 8000,
    desc:
      '放到「' +
      esc(n.name) +
      '」这一部分' +
      (cut ? ' · <span class="dn">资料比较长，这次只取了前 6000 字，后面的可以分几次提炼</span>' : ''),
    prompt:
      '下面是老师的一份教学资料。请把里面的知识内容拆成一张一张的知识卡片：忠实于资料原文，可以整理措辞、纠正明显的笔误，但不要添加资料里没有的内容；和知识无关的文字（通知、页眉、练习的答题区）跳过。\n\n【可以挂的知识点】\n' +
      names
        .map(function (x) {
          return '- ' + x;
        })
        .join('\n') +
      '\n每张卡片的 node 从上面的名称里选一个最合适的。\n\n【资料】\n' +
      mathPlain(text) +
      '\n\n' +
      KB_CARD_SPEC,
    parse: function (txt) {
      var l = kbCardsFromAI(parseAIJSON(txt, true));
      return l.length ? l : null;
    },
    item: function (c) {
      return kbPrevCard(c, c.node);
    },
    done: function (l) {
      l.forEach(function (c) {
        c.src = c.src || '资料提炼';
      });
      kbPlaceCards(l, id);
      save();
      KB.cur = id;
      kbDraw();
      UI.toast('已存进知识库 ' + l.length + ' 张卡片');
    },
  });
};

/* ---------- 用起来：去题库、出题、出练习、拿去备课 ---------- */
UI.act['kb-qbank'] = function (el) {
  var id = el.getAttribute('data-id');
  if (!kbNode(id)) return;
  QB.f = { type: '', kp: '', diff: 0, q: '', sort: QB.f.sort || 'new', kb: id };
  QB.n = 30;
  UI.go('qbank');
};
function kbKpHint(id) {
  var I = kbIdx(),
    n = I.m[id],
    pts = kbSub(id)
      .filter(function (x) {
        return x !== id && !I.kids[x].length;
      })
      .map(function (x) {
        return kbPlain(I.m[x].name);
      });
  return {
    kp: kbPlain(n.name) + (pts.length ? '：' + pts.slice(0, 8).join('、') : ''),
    names: pts.length ? pts : [kbPlain(n.name)],
  };
}
function kbAiQ(id) {
  if (!kbNode(id)) return;
  if (
    !needAI('AI 出题', false, function () {
      kbAiQ(id);
    })
  )
    return;
  UI.act['qb-ai']();
  var h = kbKpHint(id),
    i = $('#qaKp'),
    m = $('#qaMore');
  if (i) i.value = h.kp;
  if (m) m.value = '知识点（points）只用这些名称：' + h.names.slice(0, 10).join('、');
}
UI.act['kb-aiq'] = function (el) {
  kbAiQ(el.getAttribute('data-id'));
};
UI.act['kb-practice'] = function (el) {
  var id = el.getAttribute('data-id'),
    n = kbNode(id);
  if (!n) return;
  var qs = kbQsOf(id);
  if (!qs.length) {
    UI.toast('题库里还没有这个知识点的题，让 AI 先出几道');
    kbAiQ(id);
    return;
  }
  var er = {};
  qs.forEach(function (q) {
    var r = qErrRate(q.id);
    er[q.id] = r ? r.err : -1;
  });
  qs.sort(function (a, b) {
    return er[b.id] - er[a.id] || a.diff - b.diff || b.ct - a.ct;
  });
  var p = newPaper('hw', '巩固练习 · ' + kbPlain(n.name)),
    k = addToPaper(p, qs.slice(0, 12));
  QP.pid = p.id;
  UI.go('qpaper');
  UI.toast(
    '已用题库里这个知识点的 ' +
      k +
      ' 道题组成练习（错得多的排在前面）' +
      (qs.length > 12 ? '，题库里一共 ' + qs.length + ' 道' : ''),
    3600,
  );
};
var KB_PREP = [
  ['lesson', '教', '备课教案'],
  ['guide', '导', '导学案'],
  ['ppt', '课', '课件大纲'],
  ['homework', '练', '分层作业'],
  ['review', '复', '单元复习课'],
  ['shuoke', '说', '说课稿'],
];
UI.act['kb-prep'] = function (el) {
  var id = el.getAttribute('data-id'),
    r = el.getBoundingClientRect();
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">用「' +
      esc(kbNode(id).name) +
      '」的内容备课</div><div class="menu">' +
      KB_PREP.map(function (x) {
        return (
          '<button data-act="kb-prep-go" data-id="' +
          id +
          '" data-t="' +
          x[0] +
          '"><i class="kb-pi fw-semibold d-grid">' +
          x[1] +
          '</i>' +
          x[2] +
          '</button>'
        );
      }).join('') +
      '</div>' +
      '<div class="muted" style="font-size:12px;line-height:1.65;padding:6px 8px 2px">会把这个知识点的学习要求、重难点和卡片内容一起交给 AI 助手，写出来的东西跟着你的知识库走。</div>',
    r.left + r.width / 2,
    r.bottom - 6,
  );
};
UI.act['kb-prep-go'] = function (el) {
  var id = el.getAttribute('data-id'),
    n = kbNode(id),
    t = el.getAttribute('data-t'),
    name = kbPlain(n.name),
    tpl = tplById(t),
    job;
  UI.closePop();
  if (!n) return;
  if (t === 'guide')
    job = {
      title: name + ' · 导学案',
      show: '帮我写一份导学案：《' + name + '》',
      prompt:
        '请为' +
        S.settings.stage +
        (S.settings.grade || '') +
        (S.settings.teacher.subject || '') +
        '《' +
        name +
        '》写一份导学案（1 课时）。结构：一、学习目标（学生能看懂的说法）；二、课前预习（3–4 个引导问题）；三、课堂探究（2–3 个探究活动，每个活动后面有即时练习）；四、当堂检测（5 道题，由易到难，附答案）；五、课后反思（留给学生填）。',
    };
  else
    job = tpl.build({
      topic: name,
      hours: '1 课时（45 分钟）',
      pages: '12 页左右',
      count: '3 题',
      mins: t === 'shuoke' ? '10 分钟' : '20 分钟',
      cls: '',
      useCls: false,
      extra: '',
      exam: '',
    });
  job.ctx = (job.ctx || []).concat([kbContext(id)]);
  job.kb = { nid: id }; // 写好以后「存进知识库」，默认挂回这个知识点
  job.prompt +=
    '\n请以资料里【知识库】的内容为准：知识点的范围、学习要求、重点难点和易错点都按它来，可以直接用里面的例题和口诀，不要超出范围。';
  startChat(job);
};

/* ---------- 打印知识清单 ---------- */
var KP = null;
UI.act['kb-print'] = function (el) {
  var id = (el && el.getAttribute('data-id')) || KB.cur,
    n = kbNode(id);
  UI.closePop();
  if (!n) return;
  KP = {
    id: id,
    ver: 'stu',
    types: {},
    ans: 'in',
    deep: true,
    meta: true,
    title: kbPlain(n.name) + ' 知识清单',
  };
  kpVer('stu');
  UI.modal({
    title: '打印知识清单',
    wide: true,
    body: '<div id="kpBody"></div>',
    foot:
      '<span class="muted" id="kpCount" style="margin-right:auto;font-size:12.5px"></span><button class="btn btn-light" data-act="modal-close">取消</button><button class="btn btn-light" data-act="kp-word">' +
      ICON.doc +
      '导出 Word</button><button class="btn btn-primary" data-act="kp-go">' +
      ICON.print +
      '打印</button>',
  });
  renderKP();
};
function kpVer(v) {
  KP.ver = v;
  KB_TYPES.forEach(function (t) {
    KP.types[t.id] = v === 'tch' || (t.id !== 'teach' && t.id !== 'exam') ? 1 : 0;
  });
}
function kpCards() {
  return kbCardsOf(KP.id, KP.deep).filter(function (c) {
    return KP.types[c.type];
  });
}
function renderKP() {
  var el = $('#kpBody');
  if (!el) return;
  var all = kbCardsOf(KP.id, KP.deep),
    cnt = {},
    hasKids = kbKids(KP.id).length > 0;
  all.forEach(function (c) {
    cnt[c.type] = (cnt[c.type] || 0) + 1;
  });
  el.innerHTML =
    '<div class="field"><label>标题</label><input class="form-control" value="' +
    esc(KP.title) +
    '" data-inp="kp-title"></div>' +
    '<div class="row2"><div class="field"><label>给谁用</label><div class="seg light">' +
    [
      ['stu', '学生版'],
      ['tch', '教师版'],
    ]
      .map(function (x) {
        return (
          '<button type="button" class="' +
          (KP.ver === x[0] ? 'on' : '') +
          '" data-act="kp-ver" data-v="' +
          x[0] +
          '">' +
          x[1] +
          '</button>'
        );
      })
      .join('') +
    '</div><div class="hint">学生版不带教学建议和考法；教师版全带</div></div>' +
    '<div class="field"><label>例题的解答</label><div class="seg light">' +
    [
      ['in', '跟在题后面'],
      ['end', '集中放最后'],
      ['no', '不印'],
    ]
      .map(function (x) {
        return (
          '<button type="button" class="' +
          (KP.ans === x[0] ? 'on' : '') +
          '" data-act="kp-ans" data-v="' +
          x[0] +
          '">' +
          x[1] +
          '</button>'
        );
      })
      .join('') +
    '</div></div></div>' +
    '<div class="field"><label>印哪些内容</label><div class="chips">' +
    KB_TYPES.map(function (t) {
      return (
        '<button type="button" class="' +
        (KP.types[t.id] ? 'on' : '') +
        '" data-act="kp-type" data-v="' +
        t.id +
        '"' +
        (cnt[t.id] ? '' : ' disabled style="opacity:.4"') +
        '>' +
        t.t +
        (cnt[t.id] ? ' ' + cnt[t.id] : '') +
        '</button>'
      );
    }).join('') +
    '</div></div>' +
    '<div class="d-flex flex-wrap" style="gap:18px">' +
    (hasKids
      ? '<label class="chk"><input type="checkbox" data-chg="kp-chk" data-k="deep"' +
        (KP.deep ? ' checked' : '') +
        '>连下级知识点一起印</label>'
      : '') +
    '<label class="chk"><input type="checkbox" data-chg="kp-chk" data-k="meta"' +
    (KP.meta ? ' checked' : '') +
    '>标出学习要求和重点、难点、考点</label></div>';
  var n = kpCards().length,
    c = $('#kpCount');
  if (c) c.textContent = n ? '一共 ' + n + ' 张卡片的内容' : '这个范围里没有可以印的卡片';
}
UI.inp['kp-title'] = function (el) {
  KP.title = el.value;
};
UI.act['kp-ver'] = function (el) {
  kpVer(el.getAttribute('data-v'));
  renderKP();
};
UI.act['kp-ans'] = function (el) {
  KP.ans = el.getAttribute('data-v');
  renderKP();
};
UI.act['kp-type'] = function (el) {
  var k = el.getAttribute('data-v');
  KP.types[k] = KP.types[k] ? 0 : 1;
  renderKP();
};
UI.chg['kp-chk'] = function (el) {
  KP[el.getAttribute('data-k')] = el.checked;
  renderKP();
};
var KB_PRINT_CSS =
  'h2{font-size:16.5px;margin:18px 0 6px;padding-bottom:3px;border-bottom:1.5px solid #111;font-family:"PingFang SC","Microsoft YaHei",sans-serif}h3{font-size:15px;margin:14px 0 4px;font-family:"PingFang SC","Microsoft YaHei",sans-serif}h4{font-size:14px;margin:10px 0 3px;font-family:"PingFang SC","Microsoft YaHei",sans-serif}' +
  '.meta{font-size:12.5px;color:#444;margin:0 0 4px}.meta b{font-weight:400;border:1px solid #777;border-radius:3px;padding:0 4px;margin-right:5px;font-size:11.5px}.goal{font-size:12.5px;color:#444;margin:0 0 6px}' +
  '.kc{margin:0 0 8px;page-break-inside:avoid}.kt{font-weight:700;font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-size:13px}.kc .t{font-weight:700}.kc .b{margin-left:.2em}.kc .m{color:#333;font-size:13px;margin:1px 0 0 1.5em}.kc .ln{margin:0}.kc .li{padding-left:1em;text-indent:-1em}.kc img{max-width:46%;max-height:170px;display:block;margin:5px 0 0 1.5em}.ap{margin-top:20px}';
/* 生成清单。word=true 时公式写成普通文字、图片另存（给导出 Word 用） */
function kbDocHTML(word, imgs) {
  var I = kbIdx(),
    base = I.depth[KP.id],
    ids = KP.deep ? kbSub(KP.id) : [KP.id],
    st = S.settings,
    exNo = 0,
    endList = [],
    h = '';
  var T = word
    ? function (s) {
        return esc(mathPlain(s)).replace(/\n/g, '<br>');
      }
    : function (s) {
        return String(s || '')
          .split('\n')
          .map(function (ln) {
            var m = /^\s*[-•·]\s+/.exec(ln);
            return (
              '<div class="ln' +
              (m ? ' li' : '') +
              '">' +
              (m ? '· ' : '') +
              mathHTML(m ? ln.slice(m[0].length) : ln, { br: false }) +
              '</div>'
            );
          })
          .join('');
      };
  function P(cls, html) {
    return word
      ? '<p class=MsoNormal' +
          (cls === 'm'
            ? ' style="margin-left:21pt;color:#333"'
            : cls === 'meta' || cls === 'goal'
              ? ' style="color:#444;font-size:9.5pt"'
              : '') +
          '>' +
          html +
          '</p>'
      : '<div class="' + cls + '">' + html + '</div>';
  }
  h +=
    (word
      ? '<p class=MsoNormal style="text-align:center;font-size:16pt"><b>' +
        esc(KP.title) +
        '</b></p><p class=MsoNormal style="text-align:center;color:#444">'
      : '<h1>' + esc(KP.title) + '</h1><div class="sub">') +
    esc([st.school, st.grade, (kbPath(KP.id)[0] || {}).sub || ownName()].filter(Boolean).join(' · ')) +
    (KP.ver === 'tch' ? ' · 教师版' : '') +
    (word ? '</p>' : '</div>');
  var keep = {};
  ids.forEach(function (x) {
    if (
      (I.cards[x] || []).some(function (c) {
        return KP.types[c.type];
      })
    )
      Object.keys(kbUp([x])).forEach(function (k) {
        keep[k] = 1;
      });
  });
  ids.forEach(function (x) {
    if (!keep[x]) return;
    var n = I.m[x],
      d = I.depth[x] - base,
      cards = (I.cards[x] || []).filter(function (c) {
        return KP.types[c.type];
      });
    if (d > 0) {
      var tag = d === 1 ? 'h2' : d === 2 ? 'h3' : 'h4';
      h += word
        ? '<p class=MsoNormal style="margin-top:' +
          (d === 1 ? 12 : 8) +
          'pt;font-size:' +
          (d === 1 ? 13 : d === 2 ? 12 : 11) +
          'pt"><b>' +
          esc(n.name) +
          '</b></p>'
        : '<' + tag + '>' + esc(n.name) + '</' + tag + '>';
    }
    if (KP.meta) {
      var mt = [];
      if (n.lv) mt.push(KB_LV[n.lv]);
      KB_FLAGS.forEach(function (f) {
        if (n[f[0]]) mt.push(f[1]);
      });
      if (mt.length || (n.hrs && KP.ver === 'tch'))
        h += P(
          'meta',
          mt
            .map(function (t) {
              return word ? '【' + t + '】' : '<b>' + t + '</b>';
            })
            .join('') + (n.hrs && KP.ver === 'tch' ? ' 建议 ' + fmtNum(n.hrs) + ' 课时' : ''),
        );
      if (n.goal && (KP.ver === 'tch' || d === 0))
        h += P('goal', (I.kids[x].length ? '学习目标：' : '课标要求：') + T(n.goal));
    }
    cards.forEach(function (c) {
      var ty = kbType(c.type),
        isEx = c.type === 'example',
        no = isEx ? ++exNo : 0,
        u = c.img ? IMG.url(c.img) : '',
        im = '';
      if (u && word) {
        if (/^data:image\/(png|jpe?g|gif)/.test(u)) {
          var nm = 'img' + (imgs.length + 1) + '.' + (/png/.test(u) ? 'png' : /gif/.test(u) ? 'gif' : 'jpg');
          imgs.push({ n: nm, u: u });
          im = '<p class=MsoNormal style="margin-left:21pt"><img src="' + nm + '" width="220"></p>';
        }
      } else if (u) im = '<img src="' + u + '">';
      var head =
        (word
          ? '<b>【' + ty.t + (isEx ? ' ' + no : '') + '】</b>'
          : '<span class="kt">【' + ty.t + (isEx ? ' ' + no : '') + '】</span>') +
        (c.title
          ? word
            ? '<b>' + esc(c.title) + '</b>　'
            : '<span class="t">' + esc(c.title) + '</span>　'
          : '');
      var more =
        c.more && (!isEx || KP.ans === 'in')
          ? P('m', (isEx ? (word ? '<b>解答</b>　' : '') : '') + T(c.more))
          : '';
      h += word
        ? '<p class=MsoNormal style="margin-top:4pt">' + head + T(c.body) + '</p>' + im + more
        : '<div class="kc">' + head + '<div class="b">' + T(c.body) + '</div>' + im + more + '</div>';
      if (isEx && c.more && KP.ans === 'end') endList.push({ no: no, c: c });
    });
  });
  if (endList.length) {
    h += word
      ? '<p class=MsoNormal style="margin-top:16pt;font-size:13pt"><b>例题解答</b></p>'
      : '<h2 class="ap">例题解答</h2>';
    endList.forEach(function (x) {
      h += word
        ? '<p class=MsoNormal><b>例 ' + x.no + '</b>　' + T(x.c.more) + '</p>'
        : '<div class="kc"><span class="kt">例 ' +
          x.no +
          '</span><div class="m">' +
          T(x.c.more) +
          '</div></div>';
    });
  }
  return h;
}
UI.act['kp-go'] = function () {
  if (!kpCards().length) {
    UI.toast('这个范围里没有可以印的卡片');
    return;
  }
  var w = window.open('', '_blank');
  if (!w) {
    UI.toast('浏览器拦截了新窗口，请允许弹出窗口');
    return;
  }
  w.document.write(
    '<!doctype html><html><head><meta charset="utf-8"><title>' +
      esc(KP.title) +
      '</title><style>' +
      PRINT_CSS +
      KB_PRINT_CSS +
      '</style></head><body>' +
      kbDocHTML(false) +
      '<div class="foot">Developed by @赛博老爸</div><script>setTimeout(function(){window.print()},400)<\/script></body></html>',
  );
  w.document.close();
};
UI.act['kp-word'] = function () {
  if (!kpCards().length) {
    UI.toast('这个范围里没有可以印的卡片');
    return;
  }
  var imgs = [],
    body = kbDocHTML(true, imgs),
    title = esc(KP.title);
  var html =
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta http-equiv=Content-Type content="text/html; charset=utf-8"><title>' +
    title +
    '</title>' +
    '<!--[if gte mso 9]><xml><w:WordDocument><w:View>Print</w:View><w:Zoom>100</w:Zoom><w:DoNotOptimizeForBrowser/></w:WordDocument></xml><![endif]-->' +
    '<style>@page WordSection1{size:595.3pt 841.9pt;margin:56.7pt 51pt}div.WordSection1{page:WordSection1}p.MsoNormal{margin:0;font-size:10.5pt;line-height:160%;font-family:宋体,SimSun,serif}</style></head><body><div class=WordSection1>' +
    body +
    '</div></body></html>';
  var B = '----=_NextPart_BZR_' + Date.now(),
    loc = 'file:///C:/bzr/',
    b64 = function (s) {
      return btoa(unescape(encodeURIComponent(s))).replace(/.{76}/g, '$&\r\n');
    };
  var mht =
    'MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="' +
    B +
    '"; type="text/html"\r\n\r\n--' +
    B +
    '\r\nContent-Type: text/html; charset="utf-8"\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ' +
    loc +
    'kb.htm\r\n\r\n' +
    b64(html) +
    '\r\n';
  imgs.forEach(function (x) {
    var k = x.u.indexOf(',');
    mht +=
      '--' +
      B +
      '\r\nContent-Type: ' +
      x.u.slice(5, x.u.indexOf(';')) +
      '\r\nContent-Transfer-Encoding: base64\r\nContent-Location: ' +
      loc +
      x.n +
      '\r\n\r\n' +
      x.u.slice(k + 1).replace(/.{76}/g, '$&\r\n') +
      '\r\n';
  });
  mht += '--' + B + '--\r\n';
  downloadFile(String(KP.title).replace(/[\\\/:*?"<>|]/g, '_') + '.doc', mht, 'application/msword');
  UI.toast(
    '已导出 Word，打开后可以接着改' +
      (kpCards().some(function (c) {
        return MX.has(c.body + c.more);
      })
        ? '（公式是文字形式）'
        : ''),
    3200,
  );
};

/* ---------- 「掌握情况」视图：批改数据按知识体系汇总 ---------- */
function kbLearnBarHTML() {
  var cls = S.classes.filter(function (c) {
    return S.marks.some(function (m) {
      return m.cid === c.id && Object.keys(m.rows).length;
    });
  });
  return (
    '<div class="chips"><button class="' +
    (!KB.L.cid ? 'on' : '') +
    '" data-act="kbl-cls" data-c="">全部班级</button>' +
    cls
      .map(function (c) {
        return (
          '<button class="' +
          (KB.L.cid === c.id ? 'on' : '') +
          '" data-act="kbl-cls" data-c="' +
          c.id +
          '"><i class="cdot" style="background:' +
          clsColor(c) +
          '"></i>' +
          esc(c.name) +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="chips">' +
    [
      ['m1', '最近 30 天'],
      ['term', '本学期'],
      ['all', '全部'],
    ]
      .map(function (r) {
        return (
          '<button class="' +
          (KB.L.range === r[0] ? 'on' : '') +
          '" data-act="kbl-range" data-v="' +
          r[0] +
          '">' +
          r[1] +
          '</button>'
        );
      })
      .join('') +
    '</div>'
  );
}
UI.act['kbl-cls'] = function (el) {
  KB.L.cid = el.getAttribute('data-c');
  UI.go('kb');
};
UI.act['kbl-range'] = function (el) {
  KB.L.range = el.getAttribute('data-v');
  UI.go('kb');
};
UI.act['kbl-all'] = function () {
  KB.L.all = !KB.L.all;
  kbDraw();
};
function kbLearnHTML() {
  var I = kbIdx(),
    st = kbCurStats(),
    qi = kbQIdx(),
    since = kbSince();
  var pts = I.order.filter(function (n) {
    return I.depth[n.id] && !I.kids[n.id].length;
  });
  var withQ = pts.filter(function (n) {
      return qi.n[n.id];
    }).length,
    rows = I.order
      .filter(function (n) {
        return st.own[n.id] && st.own[n.id].rate !== null;
      })
      .sort(function (a, b) {
        return st.own[a.id].rate - st.own[b.id].rate;
      });
  var weak = rows.filter(function (n) {
    return st.own[n.id].rate < 0.6;
  }).length;
  var h =
    '<div class="kpis mt-0"><div class="kpi"><div class="k">知识点</div><div class="v num">' +
    pts.length +
    '</div><div class="s muted wb-text-xs">知识体系里最末一级的节点</div></div>' +
    '<div class="kpi"><div class="k">题库里有题的</div><div class="v num">' +
    withQ +
    '<small>/ ' +
    pts.length +
    '</small></div><div class="s muted wb-text-xs">' +
    (pts.length - withQ ? '还有 ' + (pts.length - withQ) + ' 个知识点没有题' : '每个知识点都有题了') +
    '</div></div>' +
    '<div class="kpi"><div class="k">有学情数据的</div><div class="v num">' +
    rows.length +
    '</div><div class="s muted wb-text-xs">' +
    (st.nRows ? '来自 ' + st.nRows + ' 人次的批改' : '批改以后自动统计') +
    '</div></div>' +
    '<div class="kpi"><div class="k">薄弱的知识点</div><div class="v num ' +
    (weak ? 'badc' : '') +
    '">' +
    weak +
    '</div><div class="s muted wb-text-xs">得分率低于 60%</div></div></div>';
  if (!st.nRows)
    h +=
      '<div class="card mt-1"><div class="empty">' +
      (S.marks.length
        ? '这个范围里还没有批改记录，换个班级或时间范围看看'
        : '还没有批改记录。在「批改」里批过作业和试卷以后，每道题会按知识点归到知识体系上，这里就能看到每个知识点、每一章的掌握情况') +
      '</div></div>';
  else {
    // 各章：每一册下面第一级有数据的
    var chs = I.order.filter(function (n) {
      return (I.depth[n.id] === 1 || I.depth[n.id] === 2) && st.by[n.id] && st.by[n.id].rate !== null;
    });
    var cls = !KB.L.cid
        ? S.classes.filter(function (c) {
            return S.marks.some(function (m) {
              return m.cid === c.id && Object.keys(m.rows).length;
            });
          })
        : [],
      per = {};
    if (cls.length > 1)
      cls.forEach(function (c) {
        per[c.id] = kbStats({ cid: c.id, since: since }).own;
      });
    else cls = [];
    h +=
      '<div class="kb-learn"><div class="card"><div class="card-title">各章节掌握情况</div><div class="panel-sub">这一章、这一节里所有批改过的题合在一起算；点一下去看这部分的知识点</div>' +
      (chs.length
        ? '<div class="qw-bars d-flex flex-column gap-2">' +
          chs
            .map(function (n) {
              var s = st.by[n.id];
              return (
                '<button class="qw-bar d-grid align-items-center kb-bar-btn ' +
                rateTone(s.rate) +
                (I.depth[n.id] === 2 ? ' sub' : '') +
                '" data-act="kb-go" data-id="' +
                n.id +
                '" data-tip="' +
                esc(
                  '<b>' +
                    esc(n.name) +
                    '</b><br>得分率 ' +
                    pct(s.rate) +
                    '<br>' +
                    s.list.length +
                    ' 道题，' +
                    s.n +
                    ' 人次作答',
                ) +
                '"><span class="l">' +
                esc(n.name) +
                '</span><span class="b"><i style="width:' +
                Math.round(s.rate * 100) +
                '%"></i></span><span class="v num">' +
                pct(s.rate) +
                '</span></button>'
              );
            })
            .join('') +
          '</div>'
        : '<div class="muted wb-text-sm">批改过的题还没有对上知识体系，看看下面「还没归进知识体系的知识点」</div>') +
      '</div>' +
      '<div class="card"><div class="card-title">最需要补的知识点</div><div class="panel-sub">得分率最低的几个，可以直接出一份巩固练习</div>' +
      (rows.length
        ? rows
            .slice(0, 5)
            .map(function (n) {
              var s = st.own[n.id];
              return (
                '<div class="kb-weak d-flex align-items-center"><button class="nm" data-act="kb-go" data-id="' +
                n.id +
                '">' +
                esc(n.name) +
                '<small class="muted">' +
                esc(kbPathText(n.pid, 1)) +
                '</small></button><b class="num ' +
                rateTone(s.rate) +
                'c">' +
                pct(s.rate) +
                '</b><button class="btn btn-xs btn-light" data-act="kb-practice" data-id="' +
                n.id +
                '">' +
                ICON.shuffle +
                '出练习</button></div>'
              );
            })
            .join('')
        : '<div class="muted wb-text-sm">还没有数据</div>') +
      '</div></div>';
    h +=
      '<div class="tbl-wrap mt-3"><table class="table table-hover kb-tbl"><thead><tr><th>知识点</th><th>学习要求</th><th class="r">批改过的题</th><th class="r">作答人次</th><th style="width:200px">得分率</th>' +
      cls
        .map(function (c) {
          return (
            '<th class="r"><span class="ctag"><i class="cdot" style="background:' +
            clsColor(c) +
            '"></i>' +
            esc(c.name) +
            '</span></th>'
          );
        })
        .join('') +
      '<th></th></tr></thead><tbody>' +
      rows
        .map(function (n) {
          var s = st.own[n.id];
          return (
            '<tr class="click" data-act="kb-go" data-id="' +
            n.id +
            '"><td><div class="kb-tn d-flex align-items-center flex-wrap"><b>' +
            esc(n.name) +
            '</b>' +
            KB_FLAGS.map(function (f) {
              return n[f[0]] ? '<i class="kb-f text-center fw-semibold ' + f[0] + '">' + f[1].charAt(0) + '</i>' : '';
            }).join('') +
            '<span class="muted">' +
            esc(kbPathText(n.pid, 1)) +
            '</span></div></td><td>' +
            (n.lv ? KB_LV[n.lv] : '<span class="muted">—</span>') +
            '</td><td class="r num">' +
            s.list.length +
            '</td><td class="r num">' +
            s.n +
            '</td>' +
            '<td><div class="kb-rate d-flex align-items-center gap-2 ' +
            rateTone(s.rate) +
            '"><i><em style="width:' +
            Math.round(s.rate * 100) +
            '%"></em></i><b class="num">' +
            pct(s.rate) +
            '</b></div></td>' +
            cls
              .map(function (c) {
                var x = per[c.id][n.id];
                return (
                  '<td class="r num ' +
                  (x && x.rate !== null ? rateTone(x.rate) + 'c' : 'muted') +
                  '">' +
                  (x && x.rate !== null ? pct(x.rate) : '—') +
                  '</td>'
                );
              })
              .join('') +
            '<td class="r"><button class="btn btn-xs btn-light" data-act="kb-practice" data-id="' +
            n.id +
            '">出练习</button></td></tr>'
          );
        })
        .join('') +
      '</tbody></table></div>';
  }
  // 没有题、没有数据的知识点
  var noQ = pts.filter(function (n) {
    return !qi.n[n.id];
  });
  if (noQ.length)
    h +=
      '<div class="card mt-3"><div class="kb-sec-h d-flex align-items-center flex-wrap"><div><div class="card-title">题库里还没有题的知识点（' +
      noQ.length +
      ' 个）</div><div class="panel-sub" style="margin:0">点一下去看这个知识点，可以让 AI 出几道题</div></div><span class="grow"></span>' +
      (noQ.length > 24
        ? '<button class="btn btn-xs btn-light" data-act="kbl-all">' +
          (KB.L.all ? '收起' : '全部显示') +
          '</button>'
        : '') +
      '</div><div class="kb-chips d-flex flex-wrap align-items-center mt-2">' +
      noQ
        .slice(0, KB.L.all ? 999 : 24)
        .map(function (n) {
          return (
            '<button class="kb-link d-inline-flex align-items-center" data-act="kb-go" data-id="' + n.id + '">' + esc(n.name) + '</button>'
          );
        })
        .join('') +
      (!KB.L.all && noQ.length > 24 ? '<span class="muted wb-caption">等 ' + noQ.length + ' 个</span>' : '') +
      '</div></div>';
  // 题库里还没归进体系的知识点
  var un = Object.keys(qi.un).sort(function (a, b) {
    return qi.un[b] - qi.un[a];
  });
  if (un.length)
    h +=
      '<div class="card mt-3"><div class="card-title">题库里还没归进知识体系的知识点（' +
      un.length +
      ' 个）</div><div class="panel-sub">这些是题目上标的知识点，知识体系里找不到同名的，所以题目和学情对不上。点一下，把它新建成一个知识点，或者设成已有知识点的别名</div><div class="kb-chips d-flex flex-wrap align-items-center">' +
      un
        .map(function (k) {
          return (
            '<button class="badge kp kb-un" data-act="kb-un" data-k="' +
            esc(k) +
            '">' +
            esc(k) +
            '<b>' +
            qi.un[k] +
            ' 道</b></button>'
          );
        })
        .join('') +
      '</div></div>';
  return h;
}
UI.act['kb-un'] = function (el) {
  var k = el.getAttribute('data-k'),
    r = el.getBoundingClientRect();
  KB.at = { x: r.left + r.width / 2, y: r.bottom - 6 };
  KB.un = k;
  UI.pop(
    '<div class="pop-title fw-semibold mb-2 d-flex align-items-center gap-2">「' +
      esc(k) +
      '」</div><div class="menu"><button data-act="kb-un-new">' +
      ICON.plus +
      '新建成一个知识点（选放在哪儿）</button><button data-act="kb-un-alias">' +
      ICON.link +
      '它就是已有的某个知识点（设成别名）</button><button data-act="kb-un-q">' +
      ICON.layers +
      '去题库看这些题</button></div>',
    KB.at.x,
    KB.at.y,
  );
};
UI.act['kb-un-new'] = function () {
  var k = KB.un;
  kbPick(KB.at, { title: '把「' + k + '」放在哪个下面' }, function (pid) {
    kbAddList(pid, [{ name: k, d: 0 }]);
    KB.open[pid] = 1;
    save();
    kbDraw();
    UI.toast('已新建「' + k + '」，题库里的题对上了');
  });
};
UI.act['kb-un-alias'] = function () {
  var k = KB.un;
  kbPick(KB.at, { title: '「' + k + '」就是哪个知识点' }, function (id) {
    var n = kbNode(id);
    if (!n) return;
    if (n.alias.indexOf(k) < 0) n.alias.push(k);
    n.alias = n.alias.slice(0, 12);
    save();
    kbDraw();
    UI.toast('已设成「' + n.name + '」的别名，题库里的题对上了');
  });
};
UI.act['kb-un-q'] = function () {
  UI.closePop();
  QB.f = { type: '', kp: KB.un, diff: 0, q: '', sort: QB.f.sort || 'new' };
  QB.n = 30;
  UI.go('qbank');
};

/* ---------- 双向细目表：一份试卷考了哪些知识点、各是什么要求、各占多少分（章节和学习要求来自知识库） ---------- */
function kbSpecData(p) {
  var I = kbIdx(),
    rows = [],
    by = {},
    kps = [],
    tot = 0,
    diff = [0, 0, 0, 0];
  p.items.forEach(function (q, i) {
    tot += q.score;
    diff[q.diff] += q.score;
    var tags = q.kp.length ? q.kp : [''],
      share = q.score / tags.length,
      lvMax = 0,
      names = [];
    tags.forEach(function (k) {
      var id = k ? I.kp[kbNorm(k)] || '' : '',
        n = id ? I.m[id] : null,
        key = id || '#' + k,
        b = by[key];
      if (!b) {
        var path = n ? kbPath(id) : [];
        b = by[key] = {
          id: id,
          name: n ? n.name : k || '（没标知识点）',
          lv: n ? n.lv : 0,
          ch: path.length > 2 ? path[1] : null,
          cells: [0, 0, 0, 0, 0],
          nos: [[], [], [], [], []],
          score: 0,
          pos: n ? I.order.indexOf(n) : 100000 + kps.length,
        };
        kps.push(b);
      }
      b.cells[b.lv] += share;
      b.nos[b.lv].push(i + 1);
      b.score += share;
      lvMax = Math.max(lvMax, b.lv);
      names.push(b.name);
    });
    rows.push({ no: i + 1, q: q, names: names, lv: lvMax });
  });
  kps.sort(function (a, b) {
    return a.pos - b.pos;
  });
  return {
    rows: rows,
    kps: kps,
    tot: tot,
    diff: diff,
    noLv: kps.some(function (b) {
      return !b.lv;
    }),
  };
}
function kbSpecTables(p, plain) {
  var d = kbSpecData(p),
    lvs = [1, 2, 3, 4].concat(d.noLv ? [0] : []),
    cur = null,
    A = '',
    B = '',
    sum = [0, 0, 0, 0, 0];
  function pc(v) {
    return d.tot ? Math.round((v / d.tot) * 1000) / 10 + '%' : '—';
  }
  A +=
    '<table class="table table-hover spec"><thead><tr><th>考查内容（知识点）</th>' +
    lvs
      .map(function (l) {
        return '<th class="c">' + (l ? KB_LV[l] : '未设要求') + '</th>';
      })
      .join('') +
    '<th class="r">分值</th><th class="r">占比</th></tr></thead><tbody>';
  d.kps.forEach(function (b) {
    if (b.ch !== cur && (b.ch || cur)) {
      cur = b.ch;
      var sub = 0;
      d.kps.forEach(function (x) {
        if (x.ch === cur) sub += x.score;
      });
      A +=
        '<tr class="ch"><td colspan="' +
        (lvs.length + 1) +
        '">' +
        esc(cur ? cur.name : '知识库里没有的知识点') +
        '</td><td class="r num">' +
        fmtNum(sub) +
        '</td><td class="r num">' +
        pc(sub) +
        '</td></tr>';
    }
    A +=
      '<tr><td>' +
      esc(b.name) +
      '</td>' +
      lvs
        .map(function (l) {
          sum[l] += b.cells[l];
          return (
            '<td class="c">' +
            (b.nos[l].length
              ? '第 ' + b.nos[l].join('、') + ' 题<small>' + fmtNum(b.cells[l]) + ' 分</small>'
              : '') +
            '</td>'
          );
        })
        .join('') +
      '<td class="r num">' +
      fmtNum(b.score) +
      '</td><td class="r num">' +
      pc(b.score) +
      '</td></tr>';
  });
  A +=
    '<tr class="ft"><td>合计</td>' +
    lvs
      .map(function (l) {
        return (
          '<td class="c num">' +
          (sum[l] ? fmtNum(sum[l]) + ' 分<small>' + pc(sum[l]) + '</small>' : '—') +
          '</td>'
        );
      })
      .join('') +
    '<td class="r num">' +
    fmtNum(d.tot) +
    '</td><td class="r num">100%</td></tr></tbody></table>';
  B +=
    '<table class="table table-hover spec"><thead><tr><th class="c">题号</th><th>题型</th><th>考查的知识点</th><th class="c">学习要求</th><th class="c">难度</th><th class="r">分值</th>' +
    (plain ? '' : '<th class="r">以往失分率</th>') +
    '</tr></thead><tbody>' +
    d.rows
      .map(function (r) {
        var e = !plain && r.q.qid ? qErrRate(r.q.qid) : null;
        return (
          '<tr><td class="c num">' +
          r.no +
          '</td><td>' +
          qtName(r.q.type) +
          '</td><td>' +
          esc(r.names.join('、')) +
          '</td><td class="c">' +
          (r.lv ? KB_LV[r.lv] : '—') +
          '</td><td class="c">' +
          QDIFF[r.q.diff] +
          '</td><td class="r num">' +
          fmtNum(r.q.score) +
          '</td>' +
          (plain ? '' : '<td class="r num">' + (e ? pct(e.err) : '—') + '</td>') +
          '</tr>'
        );
      })
      .join('') +
    '</tbody></table>';
  var dsum =
    '共 ' +
    p.items.length +
    ' 题 · 满分 ' +
    fmtNum(d.tot) +
    ' 分 · 考了 ' +
    d.kps.filter(function (b) {
      return b.name !== '（没标知识点）';
    }).length +
    ' 个知识点 · 难度（按分值）：' +
    [1, 2, 3]
      .map(function (k) {
        return QDIFF[k] + ' ' + pc(d.diff[k]);
      })
      .join('，');
  return { A: A, B: B, sum: dsum, d: d, lvs: lvs };
}
UI.act['qp-spec'] = function () {
  var p = curPaper(false);
  if (!p || !p.items.length) return;
  var t = kbSpecTables(p),
    un = t.d.kps.filter(function (b) {
      return !b.id && b.name !== '（没标知识点）';
    }).length,
    noTag = p.items.filter(function (q) {
      return !q.kp.length;
    }).length;
  UI.modal({
    title: '双向细目表',
    wide: true,
    cls: 'qbv-modal',
    body:
      '<div class="spec-h d-flex flex-column"><b>' +
      esc(p.title) +
      '</b><span>' +
      t.sum +
      '</span></div>' +
      (!S.kb.nodes.length
        ? '<div class="msg-warn mb-2">知识库还是空的，所以这里只能按题目上标的知识点列出来。在「知识库」里搭好知识体系、给知识点设上学习要求，细目表就能按章节和「了解 / 理解 / 掌握 / 运用」统计。</div>'
        : un || noTag || t.d.noLv
          ? '<div class="msg-warn mb-2">' +
            [
              noTag ? noTag + ' 道题没有标知识点' : '',
              un ? un + ' 个知识点在知识库里找不到（可以到「知识库 → 掌握情况」里归进去）' : '',
              t.d.noLv && !un ? '有的知识点还没设学习要求' : '',
            ]
              .filter(Boolean)
              .join('；') +
            '。</div>'
          : '') +
      '<div class="flabel" style="margin-bottom:6px">按知识点</div><div class="tbl-wrap">' +
      t.A +
      '</div><div class="flabel" style="margin:16px 0 6px">逐题</div><div class="tbl-wrap">' +
      t.B +
      '</div>',
    foot:
      '<span class="muted wb-aside-caption">一道题标了几个知识点的，分值平均算给它们</span><button class="btn btn-light" data-act="qsp-copy">' +
      ICON.copy +
      '复制到 Excel</button><button class="btn btn-primary" data-act="qsp-print">' +
      ICON.print +
      '打印</button>',
  });
};
UI.act['qsp-print'] = function () {
  var p = curPaper(false);
  if (!p) return;
  var t = kbSpecTables(p, true),
    st = S.settings;
  printDoc(
    p.title + ' 双向细目表',
    '<style>table{width:100%;border-collapse:collapse;font-size:12.5px;margin:6px 0 16px}th,td{border:1px solid #333;padding:4px 7px;text-align:left;vertical-align:middle}th{font-family:"PingFang SC","Microsoft YaHei",sans-serif;font-weight:600;background:#f2f2f2}.c{text-align:center}.r{text-align:right}small{display:block;color:#444;font-size:11px}tr.ch td{font-weight:700;background:#fafafa}tr.ft td{font-weight:700}h3{font-size:14px;margin:12px 0 2px;font-family:"PingFang SC","Microsoft YaHei",sans-serif}</style>' +
      '<h1>' +
      esc(p.title) +
      ' · 双向细目表</h1><div class="sub">' +
      esc([st.school, st.grade, p.sub || ownName()].filter(Boolean).join(' · ')) +
      ' · ' +
      t.sum +
      '</div><h3>一、按知识点</h3>' +
      t.A +
      '<h3>二、逐题</h3>' +
      t.B,
  );
};
UI.act['qsp-copy'] = function () {
  var p = curPaper(false);
  if (!p) return;
  var t = kbSpecTables(p, true),
    d = t.d,
    L = [];
  L.push(
    ['考查内容（知识点）', '所在章节']
      .concat(
        t.lvs.map(function (l) {
          return l ? KB_LV[l] : '未设要求';
        }),
      )
      .concat(['分值', '占比'])
      .join('\t'),
  );
  d.kps.forEach(function (b) {
    L.push(
      [b.name, b.ch ? b.ch.name : '']
        .concat(
          t.lvs.map(function (l) {
            return b.nos[l].length ? '第' + b.nos[l].join('、') + '题（' + fmtNum(b.cells[l]) + '分）' : '';
          }),
        )
        .concat([fmtNum(b.score), d.tot ? Math.round((b.score / d.tot) * 1000) / 10 + '%' : ''])
        .join('\t'),
    );
  });
  L.push('');
  L.push(['题号', '题型', '考查的知识点', '学习要求', '难度', '分值'].join('\t'));
  d.rows.forEach(function (r) {
    L.push(
      [
        r.no,
        qtName(r.q.type),
        r.names.join('、'),
        r.lv ? KB_LV[r.lv] : '',
        QDIFF[r.q.diff],
        fmtNum(r.q.score),
      ].join('\t'),
    );
  });
  copyText(L.join('\n'));
};

export { kbPickNames, kbLearnBarHTML, kbLearnHTML, kbPopFix, kbPick, kbGen, kbReadDoc };
