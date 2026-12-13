import { MX, mathHTML } from '../utils/math.js';
import { UI, ICON } from './shell.js';
import { esc, $, $$ } from '../utils/common.js';

/* ---------- 粘贴：从 Word、网页复制带公式的内容，进任何输入框都把公式转好 ---------- */
function mxInsert(el, text, from, to) {
  var v = el.value,
    a = from == null ? el.selectionStart : from,
    b = to == null ? el.selectionEnd : to;
  if (el.tagName === 'INPUT') text = text.replace(/\s*\n\s*/g, ' ');
  el.value = v.slice(0, a) + text + v.slice(b);
  var p = a + text.length;
  try {
    el.setSelectionRange(p, p);
  } catch (e) {}
  el.dispatchEvent(new Event('input', { bubbles: true }));
}
document.addEventListener('paste', function (e) {
  var t = e.target,
    cd = e.clipboardData;
  if (!t || !cd || e.defaultPrevented) return;
  if (!(t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && /^(text|search|)$/.test(t.type || '')))) return;
  var h = cd.getData('text/html');
  if (!h) return;
  var s = null;
  try {
    s = MX.fromHTML(h);
  } catch (err) {
    s = null;
  }
  if (s === null) return;
  e.preventDefault();
  if (t.id === 'mxeIn') s = s.replace(/^\$+|\$+$/g, '').replace(/\$\s*\$/g, ' ');
  mxInsert(t, s);
  if (t.id !== 'mxeIn') UI.toast(MX.has(s) ? '公式已经转好，下面能看到效果' : '已粘贴');
});

/* ---------- 「插入公式」面板 ---------- */
var MXE_TABS = [
  [
    '常用',
    [
      ['分数', '\\frac{|}{}', '\\frac{a}{b}'],
      ['根号', '\\sqrt{|}', '\\sqrt{x}'],
      ['n 次根', '\\sqrt[|]{}', '\\sqrt[3]{x}'],
      ['上标', '^{|}', 'x^{2}'],
      ['下标', '_{|}', 'x_{1}'],
      ['上下标', '_{|}^{}', 'x_{1}^{2}'],
      ['括号', '\\left(|\\right)', '\\left(x\\right)'],
      ['中括号', '\\left[|\\right]', '\\left[x\\right]'],
      ['绝对值', '\\left||\\right|', '\\left|x\\right|'],
      ['方程组', '\\begin{cases}|\\\\\\end{cases}', '\\begin{cases}x+y=1\\\\x-y=3\\end{cases}'],
      ['度', '^{\\circ}', '30^{\\circ}'],
      ['乘', '\\times ', '\\times'],
      ['除', '\\div ', '\\div'],
      ['正负', '\\pm ', '\\pm'],
      ['小于等于', '\\le ', '\\le'],
      ['大于等于', '\\ge ', '\\ge'],
      ['不等于', '\\ne ', '\\ne'],
      ['约等于', '\\approx ', '\\approx'],
      ['圆周率', '\\pi ', '\\pi'],
    ],
  ],
  [
    '几何',
    [
      ['向量', '\\vec{|}', '\\vec{a}'],
      ['向量 AB', '\\overrightarrow{|}', '\\overrightarrow{AB}'],
      ['线段', '\\overline{|}', '\\overline{AB}'],
      ['弧', '\\overset{\\frown}{|}', '\\overset{\\frown}{AB}'],
      ['角', '\\angle ', '\\angle A'],
      ['三角形', '\\triangle ', '\\triangle ABC'],
      ['垂直', '\\perp ', '\\perp'],
      ['平行', '\\parallel ', '\\parallel'],
      ['全等', '≌', '≌'],
      ['相似', '∽', '∽'],
      ['因为', '\\because ', '\\because'],
      ['所以', '\\therefore ', '\\therefore'],
      ['圆', '\\odot ', '\\odot O'],
      ['sin', '\\sin ', '\\sin\\alpha'],
      ['cos', '\\cos ', '\\cos\\alpha'],
      ['tan', '\\tan ', '\\tan\\alpha'],
    ],
  ],
  [
    '代数',
    [
      ['求和', '\\sum_{|}^{}', '\\sum_{i=1}^{n}'],
      ['积分', '\\int_{|}^{}', '\\int_{a}^{b}'],
      ['极限', '\\lim_{| \\to }', '\\lim_{x\\to 0}'],
      ['对数', '\\log_{|}', '\\log_{a}x'],
      ['lg', '\\lg ', '\\lg x'],
      ['ln', '\\ln ', '\\ln x'],
      ['属于', '\\in ', '\\in'],
      ['不属于', '\\notin ', '\\notin'],
      ['子集', '\\subseteq ', '\\subseteq'],
      ['真子集', '\\subsetneqq ', '\\subsetneqq'],
      ['并集', '\\cup ', '\\cup'],
      ['交集', '\\cap ', '\\cap'],
      ['空集', '\\varnothing ', '\\varnothing'],
      ['无穷', '\\infty ', '\\infty'],
      ['推出', '\\Rightarrow ', '\\Rightarrow'],
      ['等价', '\\Leftrightarrow ', '\\Leftrightarrow'],
      ['矩阵', '\\begin{pmatrix}|&\\\\&\\end{pmatrix}', '\\begin{pmatrix}1&2\\\\3&4\\end{pmatrix}'],
      ['组合数', '\\mathrm{C}_{|}^{}', '\\mathrm{C}_{n}^{k}'],
    ],
  ],
  [
    '物理化学',
    [
      ['Δ', '\\Delta ', '\\Delta'],
      ['速度 v₀', 'v_{0}', 'v_{0}'],
      ['单位', '\\mathrm{|}', '\\mathrm{m/s}'],
      ['Ω', '\\Omega ', '\\Omega'],
      ['μ', '\\mu ', '\\mu'],
      ['λ', '\\lambda ', '\\lambda'],
      ['ρ', '\\rho ', '\\rho'],
      ['ω', '\\omega ', '\\omega'],
      ['反应条件', '\\xrightarrow{|}', '\\xrightarrow{点燃}'],
      ['可逆', '\\rightleftharpoons ', '\\rightleftharpoons'],
      ['气体↑', '\\uparrow ', '\\uparrow'],
      ['沉淀↓', '\\downarrow ', '\\downarrow'],
      ['离子', '^{|+}', '\\mathrm{Fe}^{3+}'],
      ['化学式', '\\mathrm{|}', '\\mathrm{H_{2}O}'],
    ],
  ],
  [
    '希腊字母',
    'alpha beta gamma delta epsilon theta lambda mu pi rho sigma varphi omega Delta Sigma Omega'
      .split(' ')
      .map(function (g) {
        return [g, '\\' + g + ' ', '\\' + g];
      }),
  ],
];
var MXE = null;
/* o: { tex, title, onOk(tex) } */
function mxEditor(o) {
  mxClose();
  MXE = { o: o, tab: 0 };
  var d = document.createElement('div');
  d.id = 'mxe';
  d.className = 'mxe-wrap';
  d.innerHTML =
    '<div class="mxe-mask" data-act="mxe-close"></div><div class="mxe" role="dialog" aria-label="插入公式">' +
    '<div class="modal-head"><div class="modal-title fw-bold">' +
    esc(o.title || '插入公式') +
    '</div><button class="modal-x ms-auto d-grid" data-act="mxe-close" aria-label="关闭">' +
    ICON.x +
    '</button></div>' +
    '<div class="mxe-body"><div class="seg light mxe-tabs flex-wrap">' +
    MXE_TABS.map(function (t, i) {
      return (
        '<button type="button" data-act="mxe-tab" data-i="' +
        i +
        '" class="' +
        (i ? '' : 'on') +
        '">' +
        t[0] +
        '</button>'
      );
    }).join('') +
    '</div>' +
    '<div class="mxe-btns d-grid" id="mxeBtns"></div>' +
    '<div class="mxe-out d-flex align-items-center justify-content-center mb-2" id="mxeOut"></div>' +
    '<textarea class="form-control mxe-in" id="mxeIn" spellcheck="false" placeholder="点上面的按钮，或者直接打：\\frac{1}{2}、x^{2}、\\sqrt{3}；从 Word 复制的公式也可以直接粘贴到这里"></textarea>' +
    '<div class="hint">点按钮插入，预览里的 □ 是要填的空：光标会停在第一个空里，打完按 Tab 跳到下一个空。改好了按「插入」（Ctrl + Enter）。</div></div>' +
    '<div class="modal-foot"><button class="btn btn-light" data-act="mxe-close">取消</button><button class="btn btn-primary" data-act="mxe-ok">' +
    (o.edit ? '改好了' : '插入') +
    '</button></div></div>';
  document.body.appendChild(d);
  var inp = $('#mxeIn');
  inp.value = o.tex || '';
  inp.addEventListener('input', mxePrev);
  inp.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      UI.act['mxe-ok']();
    }
    if (e.key === 'Escape') {
      e.stopPropagation();
      mxClose();
    }
    if (e.key === 'Tab') {
      // 跳到下一个空 {}，到头了回到开头
      e.preventDefault();
      var v = inp.value,
        from = inp.selectionEnd,
        re = /\{\}|\[\]/g,
        m,
        hit = -1;
      re.lastIndex = from;
      m = re.exec(v);
      if (!m) {
        re.lastIndex = 0;
        m = re.exec(v);
      }
      if (m) hit = m.index + 1;
      else hit = v.length;
      inp.setSelectionRange(hit, hit);
    }
  });
  mxeBtns();
  mxePrev();
  setTimeout(function () {
    inp.focus();
    inp.setSelectionRange(inp.value.length, inp.value.length);
  }, 30);
}
function mxClose() {
  var d = $('#mxe');
  if (d) d.remove();
  MXE = null;
}
function mxeBtns() {
  var b = $('#mxeBtns');
  if (!b || !MXE) return;
  b.innerHTML = MXE_TABS[MXE.tab][1]
    .map(function (t, i) {
      return (
        '<button type="button" class="mxe-b d-flex flex-column align-items-center justify-content-center" data-act="mxe-ins" data-i="' +
        i +
        '" title="' +
        esc(t[0]) +
        '">' +
        MX.one(t[2], { small: 1 }) +
        '<small>' +
        esc(t[0]) +
        '</small></button>'
      );
    })
    .join('');
}
function mxePrev() {
  var o = $('#mxeOut'),
    v = ($('#mxeIn') || {}).value || '';
  if (!o) return;
  if (!v.trim()) {
    o.innerHTML = '<span class="muted">公式预览</span>';
    return;
  }
  if (!MX.ok()) {
    o.innerHTML = '<span class="mx-t">' + esc(MX.texPlain(v)) + '</span>';
    return;
  }
  try {
    o.innerHTML = '<span class="mx mx-big">' + MX.toMathML(v, { ph: true }) + '</span>';
  } catch (e) {
    o.textContent = MX.texPlain(v);
  }
}
UI.act['mxe-close'] = function () {
  mxClose();
};
UI.act['mxe-tab'] = function (el) {
  MXE.tab = +el.getAttribute('data-i');
  $$('.mxe-tabs button').forEach(function (b, i) {
    b.classList.toggle('on', i === MXE.tab);
  });
  mxeBtns();
};
UI.act['mxe-ins'] = function (el) {
  var t = MXE_TABS[MXE.tab][1][+el.getAttribute('data-i')],
    ins = t[1],
    inp = $('#mxeIn'),
    a = inp.selectionStart,
    b = inp.selectionEnd,
    sel = inp.value.slice(a, b);
  var k = ins.indexOf('|');
  ins = ins.replace('|', sel);
  inp.value = inp.value.slice(0, a) + ins + inp.value.slice(b);
  var p = k >= 0 ? a + k + sel.length : a + ins.length;
  inp.focus();
  inp.setSelectionRange(p, p);
  mxePrev();
};
UI.act['mxe-ok'] = function () {
  if (!MXE) return;
  var v = (($('#mxeIn') || {}).value || '').trim().replace(/^\$+|\$+$/g, ''),
    cb = MXE.o.onOk;
  mxClose();
  if (cb) cb(v);
};
/* 给一个输入框插公式：光标在已有的 $…$ 里就改这个公式，否则在光标处插入 */
function mxForField(el, title) {
  if (!el) return;
  var v = el.value,
    pos = el.selectionStart == null ? v.length : el.selectionStart,
    end = el.selectionEnd == null ? pos : el.selectionEnd,
    hit = null,
    i = 0;
  MX.split(v).forEach(function (p) {
    var len = p.m ? p.v.length + (p.b ? 4 : 2) : p.v.length;
    if (p.m && pos >= i && pos <= i + len) hit = { a: i, b: i + len, tex: p.v };
    i += len;
  });
  mxEditor({
    tex: hit ? hit.tex : end > pos ? v.slice(pos, end) : '',
    title: title,
    edit: !!hit,
    onOk: function (tex) {
      el.focus();
      if (!tex) {
        if (hit) mxInsert(el, '', hit.a, hit.b);
        return;
      }
      var s = '$' + tex + '$';
      if (hit) mxInsert(el, s, hit.a, hit.b);
      else mxInsert(el, s, pos, end);
    },
  });
}

/* 输入框下面的公式预览：带 data-mx 的框，打字时只要里面有 $…$ 就在下面画出来 */
function mxPrevSync(el) {
  if (!el || !el.parentNode) return;
  var nx = el.nextElementSibling;
  while (nx && nx.classList.contains('mx-btn')) nx = nx.nextElementSibling;
  var has = MX.has(el.value),
    box = nx && nx.classList.contains('mx-prev') ? nx : null;
  if (!has) {
    if (box) box.remove();
    return;
  }
  if (!box) {
    box = document.createElement('div');
    box.className = 'mx-prev';
    var after =
      el.nextElementSibling && el.nextElementSibling.classList.contains('mx-btn')
        ? el.nextElementSibling
        : el;
    after.parentNode.insertBefore(box, after.nextSibling);
  }
  box.innerHTML = '<span class="mx-prev-l me-2">预览</span>' + mathHTML(el.value);
}
function mxPrevAll(root) {
  $$('[data-mx]', root).forEach(mxPrevSync);
}
document.addEventListener('input', function (e) {
  var t = e.target;
  if (t && t.hasAttribute && t.hasAttribute('data-mx')) mxPrevSync(t);
});
var MXF = null; // 最近一次点过的、能插公式的输入框
document.addEventListener('focusin', function (e) {
  var t = e.target;
  if (t && (t.tagName === 'TEXTAREA' || t.tagName === 'INPUT') && t.id !== 'mxeIn') MXF = t;
});
/* 「公式」按钮：sel 是要插到哪个框（几个框都匹配时，插到最近点过的那个） */
function mxBtn(sel, title, iconOnly) {
  return (
    '<button type="button" class="mx-btn' +
    (iconOnly ? ' ic' : '') +
    '" data-act="mx-open" data-for="' +
    esc(sel) +
    '" title="' +
    esc(title || '插入公式：分数、根号、上下标、方程组…') +
    '">' +
    ICON.fx +
    (iconOnly ? '' : '公式') +
    '</button>'
  );
}
UI.act['mx-open'] = function (el) {
  var sel = el.getAttribute('data-for'),
    t = null;
  if (MXF && document.contains(MXF) && sel && MXF.matches(sel)) t = MXF;
  if (!t && sel) t = $(sel);
  if (!t) return;
  mxForField(t);
};

export { mxBtn, mxPrevAll, mxPrevSync };
