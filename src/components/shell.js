import { brandMark } from '../config/shared.js';
import { S, reindex, save } from '../stores/session.js';
import { esc, $, $$, clamp } from '../utils/common.js';
import { allStudents, stuClsName } from '../stores/classes.js';
import { ART } from './art.js';
import { stuColor, uniColor } from '../stores/schema.js';
import { hrCls } from '../stores/homeroom.js';
import { lockNow } from '../services/lock.js';
/* =========================================================
   UI · 外壳、路由、弹窗、抽屉、提示、事件委托
   ========================================================= */
import { ICON } from './icons.js';
var UI = {
  page: null,
  pages: {},
  act: {},
  inp: {},
  chg: {},
  charts: [],
  register: function (name, def) {
    this.pages[name] = def;
  },

  /* ---------- 外壳 ---------- */
  shell() {
    UI.client.show();
  },
  renderRecent() {
    UI.refreshSide();
  },
  refreshSide() {
    UI.client.refresh();
  },
  go(page, opts) {
    return UI.client.navigate(page, opts);
  },
  prepareView() {
    reindex();
  },
  leave() {
    UI.pages[UI.page]?.unmount?.();
  },
  enter(page, opts) {
    UI.hideCard();
    UI.closePop();
    UI.page = page;
    UI.opts = opts || {};
    const def = UI.pages[page] || {};
    var app = $('#app');
    app.classList.toggle('with-rail', !!def.rail);
    app.classList.remove('rail-open');
    UI.charts = [];
    def.render?.($('#main'), UI.opts);
    if (def.rail) def.rail($('#rail'));
    else $('#rail').innerHTML = '';
    if (def.mount) def.mount(UI.opts);
    UI.drawCharts();
    updateFsBtn();
  },
  rerender: function () {
    UI.go(UI.page, UI.opts);
  },

  /* ---------- 弹窗 ---------- */
  modal: function (o) {
    UI.closeModal();
    var host = $('#modalHost');
    host.innerHTML =
      '<div class="mask" data-act="modal-mask"></div><div class="modal' +
      (o.wide ? ' wide' : '') +
      (o.cls ? ' ' + o.cls : '') +
      '" role="dialog" aria-modal="true">' +
      '<div class="modal-head"><div class="modal-title fw-bold">' +
      o.title +
      '</div><button class="modal-x ms-auto d-grid" data-act="modal-close" aria-label="关闭">' +
      ICON.x +
      '</button></div>' +
      '<div class="modal-body">' +
      o.body +
      '</div>' +
      (o.foot === false
        ? ''
        : '<div class="modal-foot">' +
          (o.foot || '<button class="btn btn-light" data-act="modal-close">取消</button>') +
          '</div>') +
      '</div>';
    UI.modalCtx = o;
    if (o.mount) o.mount(host);
    var f = host.querySelector('[autofocus]') || host.querySelector('.form-control');
    if (f && !o.noFocus)
      setTimeout(function () {
        f.focus();
      }, 30);
  },
  /* 看大图：盖在弹窗上面，点一下关掉 */
  lightbox: function (url, title) {
    var d = document.createElement('div');
    d.className = 'lightbox';
    d.innerHTML =
      '<div class="lb-bar d-flex align-items-center justify-content-between"><span>' +
      esc(title || '') +
      '</span><button class="modal-x ms-auto d-grid" aria-label="关闭">' +
      ICON.x +
      '</button></div><div class="lb-body d-flex align-items-start justify-content-center"><img src="' +
      url +
      '" alt=""></div>';
    d.addEventListener('click', function (e) {
      if (e.target.tagName !== 'IMG' || e.target.classList.contains('z')) {
        d.remove();
      } else e.target.classList.add('z');
    });
    document.body.appendChild(d);
  },
  closeModal: function () {
    var h = $('#modalHost');
    if (h) h.innerHTML = '';
    var c = UI.modalCtx;
    UI.modalCtx = null;
    if (c && c.onClose) c.onClose();
  },
  confirm: function (title, msg, okText, onOk, danger) {
    UI.modal({
      title: title,
      body: '<p style="margin:4px 0 8px;color:var(--ink2);line-height:1.7">' + msg + '</p>',
      foot:
        '<button class="btn btn-light" data-act="modal-close">取消</button><button class="btn ' +
        (danger ? 'btn-danger' : 'btn-primary') +
        '" data-act="confirm-ok">' +
        (okText || '确定') +
        '</button>',
      noFocus: true,
    });
    UI.modalCtx.onOk = onOk;
  },
  drawer: function (html) {
    var host = $('#drawerHost');
    host.innerHTML =
      '<div class="mask" data-act="drawer-close"></div><div class="drawer" role="dialog">' + html + '</div>';
  },
  closeDrawer: function () {
    var h = $('#drawerHost');
    if (h) h.innerHTML = '';
    UI.drawerSid = null;
  },
  toast: function (msg, ms) {
    var t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    ms = ms || 1700;
    setTimeout(function () {
      t.style.transition = 'opacity .3s';
      t.style.opacity = '0';
    }, ms);
    setTimeout(function () {
      t.remove();
    }, ms + 400);
  },

  /* ---------- 悬浮卡 ---------- */
  showCard: function (html, anchor) {
    var c = $('#hcard');
    c.innerHTML = html;
    c.classList.remove('above', 'below');
    var r = anchor.getBoundingClientRect();
    var cw = 300,
      ch = c.offsetHeight || 260;
    var x = r.left + r.width / 2 - cw / 2;
    x = clamp(x, 12, window.innerWidth - cw - 12);
    var below = r.bottom + ch + 16 < window.innerHeight;
    var y = below ? r.bottom + 10 : r.top - ch - 10;
    if (!below && y < 8) {
      y = 8;
    }
    c.style.left = x + 'px';
    c.style.top = y + 'px';
    c.style.setProperty('--ax', clamp(r.left + r.width / 2 - x, 20, cw - 20) + 'px');
    c.classList.add(below ? 'below' : 'above');
    c.classList.add('on');
  },
  hideCard: function () {
    var c = $('#hcard');
    if (c) c.classList.remove('on');
  },
  pop: function (html, x, y) {
    UI.closePop();
    var p = document.createElement('div');
    p.className = 'pop';
    p.id = 'pop';
    p.innerHTML = html;
    document.body.appendChild(p);
    var w = p.offsetWidth,
      h = p.offsetHeight;
    p.style.left = clamp(x - w / 2, 10, window.innerWidth - w - 10) + 'px';
    p.style.top = (y + h + 20 > window.innerHeight ? y - h - 14 : y + 14) + 'px';
  },
  closePop: function () {
    var p = $('#pop');
    if (p) p.remove();
  },

  /* ---------- 图表注册（渲染后按容器宽度绘制） ---------- */
  chart: function (fn) {
    var id = 'ch' + UI.charts.length;
    UI.charts.push({ id: id, fn: fn });
    return '<div class="chart" id="' + id + '"></div>';
  },
  drawCharts: function () {
    UI.charts.forEach(function (c) {
      var el = document.getElementById(c.id);
      if (el) el.innerHTML = c.fn(Math.max(240, el.clientWidth));
    });
  },
};

/* 兼容已有的分组折叠偏好。 */
function navClosed(key) {
  var st = S.settings;
  return key === 'q' ? st.navQ === 'closed' : !!(st.navC && st.navC[key]);
}
export function toggleGroup(key, open) {
  const st = S.settings;
  if (key === 'q') st.navQ = open ? '' : 'closed';
  else {
    if (!st.navC || typeof st.navC !== 'object') st.navC = {};
    if (open) delete st.navC[key];
    else st.navC[key] = 1;
  }
  save();
}
export function sidebar() {
  const teacher = S.settings.teacher;
  return {
    subtitle: brandSub(),
    profile: meSub(),
    name: teacher.name,
    avatar: ART.teacherAvatar(teacher, 32),
    total: allStudents().length,
    demo: !!S.demo,
    chats: S.chats.slice(0, 6).map(({ id, title }) => ({ id, title })),
    navClosed,
  };
}
function aiAvatar(size) {
  return (
    '<svg class="ava" viewBox="-24 -24 48 48" width="' +
    size +
    '" height="' +
    size +
    '" aria-hidden="true"><circle r="24" fill="#171717"/>' +
    '<circle cx="0" cy="-1" r="11" fill="#fff"/><path d="M-5 -10 L-3 -15 L0 -11 L3 -16 L5 -10 Z" fill="#fff"/>' +
    '<ellipse cx="-4" cy="-1" rx="2.6" ry="3.1" fill="#171717"/><ellipse cx="4" cy="-1" rx="2.6" ry="3.1" fill="#171717"/>' +
    '<path d="M-10 10 Q0 15 10 10 L11 15 Q0 20 -11 15 Z" fill="#2f7ff0"/></svg>'
  );
}
function stuAva(st, size) {
  return ART.avatar(st, size, { color: stuColor(st), uni: uniColor(st) });
}
function brandSub() {
  var h = hrCls();
  return h
    ? h.name + ' · 班主任'
    : (S.settings.teacher.subject || '任课') + ' · ' + S.classes.length + ' 个班';
}
function meSub() {
  var t = S.settings.teacher,
    h = hrCls();
  return (h ? '班主任 · ' : '') + (t.subject || '') + '老师 · ' + S.classes.length + ' 个班';
}

/* ---------- 事件委托 ---------- */
document.addEventListener('click', function (e) {
  var el = e.target.closest('[data-act]');
  if (!el) {
    if (!e.target.closest('#pop') && !e.target.closest('.seat')) UI.closePop();
    if (!e.target.closest('.search')) {
      var sp = $('#gsearchPop');
      if (sp) sp.innerHTML = '';
    }
    return;
  }
  var name = el.getAttribute('data-act');
  var fn = UI.act[name];
  if (fn) {
    if (el.tagName === 'A') e.preventDefault();
    fn(el, e);
  }
});
document.addEventListener('input', function (e) {
  var el = e.target.closest('[data-inp]');
  if (!el) return;
  var fn = UI.inp[el.getAttribute('data-inp')];
  if (fn) fn(el, e);
});
document.addEventListener('change', function (e) {
  var el = e.target.closest('[data-chg]');
  if (!el) return;
  var fn = UI.chg[el.getAttribute('data-chg')];
  if (fn) fn(el, e);
});
document.addEventListener('keydown', function (e) {
  if (e.key === 'Escape') {
    if ($('#pop')) {
      UI.closePop();
      return;
    }
    if ($('#modalHost').innerHTML) {
      UI.closeModal();
      return;
    }
    if ($('#drawerHost').innerHTML) {
      UI.closeDrawer();
      return;
    }
    var pc = $('#pickCard');
    if (pc && (pc.innerHTML || UI.isPicking?.())) {
      UI.act['pick-close']();
      return;
    }
  }
  var el = e.target.closest && e.target.closest('[data-key]');
  if (!el) return;
  var fn = UI.key && UI.key[el.getAttribute('data-key')];
  if (fn) fn(el, e);
});
UI.key = {};

/* 图表提示 */
document.addEventListener('mousemove', function (e) {
  var tip = $('#tip');
  if (!tip) return;
  var el = e.target.closest && e.target.closest('[data-tip]');
  if (!el) {
    tip.classList.remove('on');
    return;
  }
  tip.innerHTML = el.getAttribute('data-tip');
  var w = tip.offsetWidth,
    h = tip.offsetHeight;
  var x = e.clientX + 14,
    y = e.clientY - h - 12;
  if (x + w > window.innerWidth - 8) x = e.clientX - w - 14;
  if (y < 8) y = e.clientY + 18;
  tip.style.left = x + 'px';
  tip.style.top = y + 'px';
  tip.classList.add('on');
});

var resizeT = null;
window.addEventListener('resize', function () {
  clearTimeout(resizeT);
  resizeT = setTimeout(function () {
    UI.drawCharts();
    var def = UI.pages[UI.page];
    if (def && def.resize) def.resize();
  }, 120);
});

/* 全屏：整个工作台（左侧菜单、右侧概况一起）进入浏览器全屏 */
function isFull() {
  return !!(document.fullscreenElement || document.webkitFullscreenElement);
}
function updateFsBtn() {
  var b = $('#fsBtn');
  if (!b) return;
  var on = isFull();
  b.innerHTML = on ? ICON.unfull + '退出全屏' : ICON.fit + '全屏';
  b.title = on ? '退出全屏（Esc）' : '全屏显示整个工作台（适合投屏上课）';
}
UI.act['fullscreen'] = function () {
  var el = document.documentElement;
  try {
    if (isFull()) {
      (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      return;
    }
    var req = el.requestFullscreen || el.webkitRequestFullscreen;
    if (!req) {
      UI.toast('当前浏览器不支持网页全屏，可以按 F11');
      return;
    }
    var p = req.call(el);
    if (p && p.catch)
      p.catch(function () {
        UI.toast('浏览器没有允许全屏，可以按 F11');
      });
  } catch (e) {
    UI.toast('浏览器没有允许全屏，可以按 F11');
  }
};
['fullscreenchange', 'webkitfullscreenchange'].forEach(function (ev) {
  document.addEventListener(ev, function () {
    updateFsBtn();
    UI.hideCard();
    setTimeout(function () {
      var def = UI.pages[UI.page];
      if (def && def.resize) def.resize();
    }, 120);
  });
});

/* 通用动作 */
UI.act['go'] = function (el) {
  var p = el.getAttribute('data-page'),
    def = UI.pages[p];
  UI.closeDrawer();
  UI.closeModal();
  if (p === UI.page && def && def.home && el.closest('.nav')) def.home(); // 已经在这一页，又点了左边的菜单：回到这一页的首页
  UI.go(p, { sec: el.getAttribute('data-sec') || null });
};
UI.act['lock'] = function () {
  // 退出前确认一次：避免误点把正在编辑的内容打断
  UI.confirm(
    '退出并锁定？',
    '退出后这台设备需要重新输入秘钥才能打开，已保存的数据不受影响。在共用电脑上用完，建议退出再离开。',
    '退出',
    function () {
      lockNow();
    },
    false,
  );
};
UI.act['modal-close'] = function () {
  UI.closeModal();
};
UI.act['modal-mask'] = function () {
  UI.closeModal();
};
UI.act['drawer-close'] = function () {
  UI.closeDrawer();
};
UI.act['confirm-ok'] = function () {
  var c = UI.modalCtx;
  UI.lastConfirm = {};
  $$('#modalHost input[type="checkbox"][id]').forEach(function (x) {
    UI.lastConfirm[x.id] = x.checked;
  });
  UI.closeModal();
  if (c && c.onOk) c.onOk();
};
UI.act['toggle-rail'] = function () {
  $('#app').classList.toggle('rail-open');
};

/* 全局搜索 */
UI.inp['gsearch'] = function (el) {
  var q = el.value.trim(),
    pop = $('#gsearchPop');
  if (!q) {
    pop.innerHTML = '';
    return;
  }
  var res = allStudents()
    .filter(function (s) {
      return s.name.indexOf(q) >= 0 || String(s.no).indexOf(q) >= 0;
    })
    .slice(0, 8);
  pop.innerHTML =
    '<div class="search-pop">' +
    (res.length
      ? res
          .map(function (s, i) {
            return (
              '<button data-act="open-stu" data-sid="' +
              s.id +
              '" class="' +
              (i === 0 ? 'on' : '') +
              '">' +
              stuAva(s, 24) +
              '<span>' +
              esc(s.name) +
              '</span><span class="muted ms-auto text-nowrap" style="font-size:12px">' +
              esc((s.no ? s.no + ' · ' : '') + stuClsName(s.id)) +
              '</span></button>'
            );
          })
          .join('')
      : '<div class="muted" style="padding:8px 10px;font-size:12.5px">没有找到「' + esc(q) + '」</div>') +
    '</div>';
};
UI.key['gsearch'] = function (el, e) {
  if (e.key === 'Enter') {
    var b = $('#gsearchPop .search-pop button');
    if (b) b.click();
  }
};

/* 下载工具 */
function downloadFile(name, content, type) {
  var blob =
    content instanceof Blob ? content : new Blob([content], { type: type || 'text/plain;charset=utf-8' });
  var a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(function () {
    URL.revokeObjectURL(a.href);
    a.remove();
  }, 500);
}
function copyText(t) {
  function fallback() {
    var ta = document.createElement('textarea');
    ta.value = t;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try {
      document.execCommand('copy');
      UI.toast('已复制');
    } catch (e) {
      UI.toast('复制失败，请手动选择复制');
    }
    ta.remove();
  }
  if (navigator.clipboard && window.isSecureContext) {
    navigator.clipboard.writeText(t).then(function () {
      UI.toast('已复制');
    }, fallback);
  } else fallback();
}
function csvCell(v) {
  v = v == null ? '' : String(v);
  return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v;
}
function toCSV(rows) {
  return (
    '﻿' +
    rows
      .map(function (r) {
        return r.map(csvCell).join(',');
      })
      .join('\r\n')
  );
}
function parseTable(text, keepEmpty) {
  // 支持 Excel 复制（Tab 分隔）与 CSV；正确处理带引号、带换行的单元格
  text = String(text || '')
    .replace(/^﻿/, '')
    .replace(/\r\n?/g, '\n');
  var d = text.indexOf('\t') >= 0 ? '\t' : ',';
  var rows = [],
    row = [],
    cur = '',
    q = false;
  for (var i = 0; i < text.length; i++) {
    var ch = text[i];
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cur += '"';
          i++;
        } else q = false;
      } else cur += ch;
      continue;
    }
    if (ch === '"' && cur.trim() === '') {
      q = true;
      cur = '';
      continue;
    }
    if (ch === d) {
      row.push(cur.trim());
      cur = '';
      continue;
    }
    if (ch === '\n') {
      row.push(cur.trim());
      rows.push(row);
      row = [];
      cur = '';
      continue;
    }
    cur += ch;
  }
  if (cur !== '' || row.length) {
    row.push(cur.trim());
    rows.push(row);
  }
  function blank(r) {
    return r.every(function (c) {
      return c === '';
    });
  }
  while (rows.length && blank(rows[rows.length - 1])) rows.pop();
  // 粘贴成绩时保留空行（空单元格），否则后面的分数会错位
  return keepEmpty
    ? rows
    : rows.filter(function (r) {
        return !blank(r);
      });
}

export { UI, ICON, stuAva, downloadFile, toCSV, copyText, parseTable, aiAvatar, brandMark };
