import { records as collections } from '../stores/collections.js';
import { UI, aiAvatar, ICON, copyText, stuAva, downloadFile } from '../components/shell.js';
import { S, save } from '../stores/session.js';
import {
  AIC,
  TPLS,
  curTopic,
  TPL_CATS,
  teacherContext,
  classContext,
  studentContext,
  examContext,
  tplById,
  Mask,
  sysPrompt,
  commentPrompt,
} from '../services/assistant.js';
import { esc, fmtTime, $, $$, uid, todayStr, fmtNum, pct, round1 } from '../utils/common.js';
import {
  studentsOf,
  stuById,
  stuNmH,
  clsOfStu,
  curCls,
  clsById,
  studentsByNo,
  stuNm,
  weekNo,
  addDays,
  pointsOf,
} from '../stores/classes.js';
import {
  hrCls,
  byDate,
  isHr,
  isHrStu,
  exOwn,
  isHrFull,
  hrPrev,
  hrLatest,
  hrStats,
  age,
  hrTrend,
  hrFull,
  hrSubs,
  hrVal,
  ownName,
  attStu,
  hrRank,
  hrFailCount,
  hrFullExams,
  hrMulti,
} from '../stores/homeroom.js';
import { kbIdx, kbNode, kbContext } from '../stores/knowledge.js';
import { examById, prevExam, examsSorted, rankInfo, hwStatsStu } from '../stores/teaching.js';
import { aiKbSaved } from './handbook.js';
import { kwLogBrief, kwTermContext } from '../stores/handbook.js';
/* ---------- 页面状态 ---------- */
var AIP = {
  tab: 'rec',
  chat: null,
  ctrl: null,
  busy: false,
  ctx: { me: false, cls: '', sid: '', exam: '', kb: '' },
};

UI.register('ai', {
  render: function (main, opts) {
    if (opts && opts.chat) AIP.chat = opts.chat;
    else if (!AIP.busy) AIP.chat = null;
    if (AIP.chat && !chatById(AIP.chat)) AIP.chat = null;
    if (AIP.chat) renderThread(main);
    else renderAIHome(main);
  },
  unmount: function () {},
});
function chatById(id) {
  for (var i = 0; i < S.chats.length; i++) if (S.chats[i].id === id) return S.chats[i];
  return null;
}
function apiPill() {
  var ok = AIC.ready();
  return (
    '<button class="api-pill d-inline-flex align-items-center' +
    (ok ? ' ok' : '') +
    '" data-act="go" data-page="settings" data-sec="ai" title="AI 接口设置"><i></i>' +
    (ok ? esc(AIC.label()) : '未配置 AI 接口 · 生成时可复制提示词') +
    '</button>'
  );
}
function stuOptions(sel, ph) {
  return (
    (ph ? '<option value="">' + ph + '</option>' : '') +
    S.classes
      .map(function (c) {
        return (
          '<optgroup label="' +
          esc(c.name) +
          '">' +
          studentsOf(c.id)
            .map(function (s) {
              return (
                '<option value="' +
                s.id +
                '"' +
                (sel === s.id ? ' selected' : '') +
                '>' +
                esc((ph ? '' : s.no + ' ') + s.name) +
                '</option>'
              );
            })
            .join('') +
          '</optgroup>'
        );
      })
      .join('')
  );
}
function renderAIHome(main) {
  var t = S.settings.teacher,
    hc = hrCls();
  if (AIP.tab === 'hr' && !hc) AIP.tab = 'rec';
  var list = TPLS.filter(function (x) {
    return x.cat !== 'hidden' && (!x.hr || hc) && (AIP.tab === 'rec' ? x.rec : x.cat === AIP.tab);
  });
  var chip =
    'border:0;outline:none;appearance:none;-webkit-appearance:none;padding-right:12px;max-width:180px';
  var clsOpts =
    '<option value="">+ 班级情况</option>' +
    S.classes
      .map(function (c) {
        return (
          '<option value="' +
          c.id +
          '"' +
          (AIP.ctx.cls === c.id ? ' selected' : '') +
          '>' +
          esc(c.name) +
          '</option>'
        );
      })
      .join('');
  var examOpts =
    '<option value="">+ 考试数据</option>' +
    S.exams
      .slice()
      .sort(byDate)
      .reverse()
      .map(function (e) {
        return (
          '<option value="' +
          e.id +
          '"' +
          (AIP.ctx.exam === e.id ? ' selected' : '') +
          '>' +
          esc(e.name) +
          '</option>'
        );
      })
      .join('');
  var KI = kbIdx();
  if (AIP.ctx.kb && !KI.m[AIP.ctx.kb]) AIP.ctx.kb = '';
  var kbOpts =
    '<option value="">+ 知识库</option>' +
    KI.order
      .filter(function (n) {
        return KI.depth[n.id] <= 2;
      })
      .map(function (n) {
        return (
          '<option value="' +
          n.id +
          '"' +
          (AIP.ctx.kb === n.id ? ' selected' : '') +
          '>' +
          new Array(KI.depth[n.id] + 1).join('\u3000') +
          esc(n.name) +
          '</option>'
        );
      })
      .join('');
  main.innerHTML =
    '<div class="ai-page d-flex flex-column"><div class="ai-home scroll"><div class="ai-wrap">' +
    '<div class="ai-hello d-flex align-items-center">' +
    aiAvatar(60) +
    '<div><h1>' +
    esc(t.subject || '') +
    '教学' +
    (hc ? ' · 班主任' : '') +
    '助理</h1><p>' +
    esc(t.name) +
    '，' +
    (hc ? '备课出题、成绩分析、班会和家校沟通、写评语' : '备课、出题、试卷分析、写评语') +
    '都可以交给我 · ' +
    apiPill() +
    '</p></div></div>' +
    '<div class="composer"><textarea id="aiInput" placeholder="直接说要做什么，比如：帮我设计一节「' +
    esc(curTopic() || '平方差公式') +
    '」的导入，5 分钟以内，用生活里的例子" data-key="ai-send"></textarea>' +
    '<div class="composer-bar d-flex align-items-center gap-2 flex-wrap"><button class="ctx-chip d-inline-flex align-items-center' +
    (AIP.ctx.me ? ' on' : '') +
    '" data-act="ctx-me">' +
    (AIP.ctx.me ? ICON.check : ICON.plus) +
    '任教概况</button>' +
    '<select class="ctx-chip d-inline-flex align-items-center' +
    (AIP.ctx.cls ? ' on' : '') +
    '" data-chg="ctx-cls" style="' +
    chip +
    '">' +
    clsOpts +
    '</select>' +
    '<select class="ctx-chip d-inline-flex align-items-center' +
    (AIP.ctx.sid ? ' on' : '') +
    '" data-chg="ctx-sid" style="' +
    chip +
    '">' +
    stuOptions(AIP.ctx.sid, '+ 某位学生') +
    '</select>' +
    '<select class="ctx-chip d-inline-flex align-items-center' +
    (AIP.ctx.exam ? ' on' : '') +
    '" data-chg="ctx-exam" style="' +
    chip +
    '">' +
    examOpts +
    '</select>' +
    (KI.order.length
      ? '<select class="ctx-chip d-inline-flex align-items-center' +
        (AIP.ctx.kb ? ' on' : '') +
        '" data-chg="ctx-kb" style="' +
        chip +
        '" title="把知识库里这一章 / 这一节的知识点和卡片一起发给 AI">' +
        kbOpts +
        '</select>'
      : '') +
    aiDeepChip() +
    '<span class="grow"></span><label class="chk muted wb-text-xs" title="学生姓名会替换成【学生07】这样的编号再发给 AI，结果回来后自动换回真名"><input type="checkbox" data-chg="ai-mask"' +
    (S.settings.ai.mask ? ' checked' : '') +
    '>隐去学生姓名</label>' +
    '<button class="send" data-act="ai-send" aria-label="发送">' +
    ICON.send +
    '</button></div></div>' +
    '<div class="tpl-tabs d-flex">' +
    TPL_CATS.filter(function (c) {
      return c[0] !== 'hr' || hc;
    })
      .map(function (c) {
        return (
          '<button class="' +
          (AIP.tab === c[0] ? 'on' : '') +
          '" data-act="tpl-tab" data-c="' +
          c[0] +
          '">' +
          c[1] +
          '</button>'
        );
      })
      .join('') +
    '</div>' +
    '<div class="tpl-grid">' +
    list
      .map(function (x) {
        return (
          '<button class="tpl" data-act="ai-tpl" data-tpl="' +
          x.id +
          '"><div class="t"><i style="background:' +
          x.color +
          '1a;color:' +
          x.color +
          '">' +
          x.ico +
          '</i>' +
          esc(x.title) +
          '</div><div class="d">' +
          esc(x.desc) +
          '</div></button>'
        );
      })
      .join('') +
    '</div>' +
    (S.chats.length
      ? '<div class="tpl-tabs d-flex"><button class="on" style="cursor:default">最近对话</button></div><div class="mini-list d-flex flex-column">' +
        S.chats
          .slice(0, 8)
          .map(function (c) {
            return (
              '<button class="mini-item d-flex align-items-center w-100 text-start" data-act="open-chat" data-id="' +
              c.id +
              '" style="background:#fff;box-shadow:0 0 0 1px var(--line);margin-bottom:6px;padding:10px 14px"><span class="grow"><b class="fw-semibold">' +
              esc(c.title) +
              '</b></span><span class="r">' +
              fmtTime(c.date) +
              '</span></button>'
            );
          })
          .join('') +
        '</div>'
      : '') +
    '<div class="ai-note text-center mt-2">' +
    ICON.lock.replace(
      'width="14" height="14"',
      'width="12" height="12" style="display:inline;vertical-align:-1px"',
    ) +
    ' 只有你点击发送时，才会把选中的资料发给你配置的 AI 服务</div>' +
    '</div></div></div>';
}
UI.act['tpl-tab'] = function (el) {
  AIP.tab = el.getAttribute('data-c');
  var v = ($('#aiInput') || {}).value || '';
  renderAIHome($('#main'));
  $('#aiInput').value = v;
};
UI.act['ctx-me'] = function () {
  AIP.ctx.me = !AIP.ctx.me;
  var v = $('#aiInput').value;
  renderAIHome($('#main'));
  $('#aiInput').value = v;
};
UI.chg['ctx-cls'] = function (el) {
  AIP.ctx.cls = el.value;
  el.classList.toggle('on', !!el.value);
};
UI.chg['ctx-sid'] = function (el) {
  AIP.ctx.sid = el.value;
  el.classList.toggle('on', !!el.value);
};
UI.chg['ctx-exam'] = function (el) {
  AIP.ctx.exam = el.value;
  el.classList.toggle('on', !!el.value);
};
UI.chg['ctx-kb'] = function (el) {
  AIP.ctx.kb = el.value;
  el.classList.toggle('on', !!el.value);
};
UI.chg['ai-mask'] = function (el) {
  S.settings.ai.mask = el.checked;
  save();
};
UI.key['ai-send'] = function (el, e) {
  if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
    e.preventDefault();
    UI.act['ai-send']();
  }
};
UI.act['ai-send'] = function () {
  var inp = $('#aiInput');
  var text = inp ? inp.value.trim() : '';
  if (!text) {
    if (inp) inp.focus();
    return;
  }
  if (AIP.busy) return;
  if (AIP.chat) {
    followUp(text);
    return;
  }
  var ctx = [];
  if (AIP.ctx.me) ctx.push(teacherContext());
  if (AIP.ctx.cls) {
    ctx.push(classContext(AIP.ctx.cls));
    if (isHr(AIP.ctx.cls)) ctx.push(hrClassContext());
  }
  if (AIP.ctx.sid) {
    var s = stuById(AIP.ctx.sid);
    if (s) ctx.push(isHrStu(s.id) ? hrStudentContext(s) : studentContext(s));
  }
  if (AIP.ctx.exam) {
    var ex = examById(AIP.ctx.exam);
    if (ex && exOwn(ex))
      ctx.push(
        examContext(ex, prevExam(ex), AIP.ctx.cls && ex.cids.indexOf(AIP.ctx.cls) >= 0 ? AIP.ctx.cls : ''),
      );
    if (ex && isHrFull(ex) && (!AIP.ctx.cls || isHr(AIP.ctx.cls))) ctx.push(hrExamContext(ex, hrPrev(ex)));
  }
  if (AIP.ctx.kb && kbNode(AIP.ctx.kb)) ctx.push(kbContext(AIP.ctx.kb));
  startChat({ title: text.slice(0, 26), show: text, prompt: text, ctx: ctx, sid: AIP.ctx.sid || null });
  AIP.ctx = { me: false, cls: '', sid: '', exam: '', kb: '' };
};

/* ---------- 模板表单 ---------- */
function pickItems(cid, preSid) {
  return studentsOf(cid)
    .map(function (s) {
      return (
        '<label><input type="checkbox" value="' +
        s.id +
        '"' +
        (!preSid || preSid === s.id ? ' checked' : '') +
        ' data-chg="pick-count">' +
        stuNmH(s) +
        '</label>'
      );
    })
    .join('');
}
UI.act['ai-tpl'] = function (el) {
  var tpl = tplById(el.getAttribute('data-tpl'));
  if (!tpl) return;
  UI.closeDrawer();
  UI.hideCard();
  var pre = {
    sid: el.getAttribute('data-sid'),
    exam: el.getAttribute('data-exam'),
    cmp: el.getAttribute('data-cmp'),
    cid: el.getAttribute('data-cid'),
  };
  if (pre.sid && !pre.cid) {
    var sc = clsOfStu(pre.sid);
    if (sc) pre.cid = sc.id;
  }
  if (tpl.hr && !pre.cid) pre.cid = S.settings.hr;
  var exs = examsSorted().reverse(),
    cur = curCls();
  var hasPick = tpl.fields.some(function (f) {
    return f[1] === 'students';
  });
  var body = tpl.fields
    .map(function (f) {
      var key = f[0],
        type = f[1],
        label = f[2],
        def = typeof f[3] === 'function' ? f[3]() : f[3],
        ph = f[4] || '',
        req = f[5];
      var lab = '<label>' + label + (req ? '<span class="req">*</span>' : '') + '</label>';
      if (type === 'text')
        return (
          '<div class="field">' +
          lab +
          '<input class="form-control" data-f="' +
          key +
          '" value="' +
          esc(def || '') +
          '" placeholder="' +
          esc(ph) +
          '"></div>'
        );
      if (type === 'textarea')
        return (
          '<div class="field">' +
          lab +
          '<textarea class="form-control" data-f="' +
          key +
          '" placeholder="' +
          esc(ph) +
          '" style="min-height:70px">' +
          esc(def || '') +
          '</textarea></div>'
        );
      if (type === 'select')
        return (
          '<div class="field">' +
          lab +
          '<div class="chips" data-f="' +
          key +
          '" data-sel="1">' +
          def
            .map(function (o, i) {
              return (
                '<button type="button" class="' +
                (i === 0 ? 'on' : '') +
                '" data-act="chip-one">' +
                esc(o) +
                '</button>'
              );
            })
            .join('') +
          '</div></div>'
        );
      if (type === 'check')
        return (
          '<div class="field"><label class="chk"><input type="checkbox" data-f="' +
          key +
          '"' +
          (def ? ' checked' : '') +
          '>' +
          label +
          '</label></div>'
        );
      if (type === 'class' || type === 'class0') {
        if (!S.classes.length)
          return (
            '<div class="field">' +
            lab +
            '<div class="muted wb-text-sm">还没有班级</div><input type="hidden" data-f="' +
            key +
            '" value=""></div>'
          );
        var sel =
          pre.cid !== null && pre.cid !== undefined
            ? pre.cid
            : (type === 'class' || /^(jiangping|notice|review|praise)$/.test(tpl.id)) && cur
              ? cur.id
              : '';
        if (type === 'class' && !clsById(sel)) sel = cur ? cur.id : S.classes[0].id;
        return (
          '<div class="field">' +
          lab +
          '<select class="form-select" data-f="' +
          key +
          '"' +
          (hasPick ? ' data-chg="tpl-cls"' : '') +
          '>' +
          (type === 'class0' ? '<option value="">全部班级</option>' : '') +
          S.classes
            .map(function (c) {
              return (
                '<option value="' +
                c.id +
                '"' +
                (sel === c.id ? ' selected' : '') +
                '>' +
                esc(c.name) +
                '</option>'
              );
            })
            .join('') +
          '</select></div>'
        );
      }
      if (type === 'student')
        return (
          '<div class="field">' +
          lab +
          '<select class="form-select" data-f="' +
          key +
          '">' +
          stuOptions(pre.sid || '') +
          '</select></div>'
        );
      if (type === 'exam' || type === 'exam0') {
        if (!exs.length)
          return (
            '<div class="field">' +
            lab +
            '<div class="muted wb-text-sm">还没有考试数据</div><input type="hidden" data-f="' +
            key +
            '" value=""></div>'
          );
        var sel2 =
          type === 'exam'
            ? pre.exam || exs[0].id
            : pre.cmp !== null && pre.cmp !== undefined
              ? pre.cmp
              : (function () {
                  var e = examById(pre.exam) || exs[0];
                  var p = prevExam(e);
                  return p && tpl.id !== 'review' ? p.id : '';
                })();
        return (
          '<div class="field">' +
          lab +
          '<select class="form-select" data-f="' +
          key +
          '">' +
          (type === 'exam0'
            ? '<option value="">' + (tpl.id === 'review' ? '不参考' : '不对比') + '</option>'
            : '') +
          exs
            .map(function (e) {
              return (
                '<option value="' +
                e.id +
                '"' +
                (sel2 === e.id ? ' selected' : '') +
                '>' +
                esc(e.name) +
                '</option>'
              );
            })
            .join('') +
          '</select></div>'
        );
      }
      if (type === 'students') {
        var pc = clsById(pre.cid) || cur;
        if (tpl.hr) pc = hrCls();
        return (
          '<div class="field">' +
          lab +
          '<div class="d-flex" style="gap:6px;margin-bottom:6px"><button type="button" class="btn btn-xs btn-light" data-act="pick-all" data-v="1">全选</button><button type="button" class="btn btn-xs btn-light" data-act="pick-all" data-v="0">全不选</button><span class="muted ms-auto" style="font-size:12px;align-self:center" id="pickCount"></span></div><div class="pick-grid d-grid" data-f="' +
          key +
          '">' +
          (pc ? pickItems(pc.id, pre.sid) : '') +
          '</div></div>'
        );
      }
      if (/^hr(student|exam0?)$/.test(type)) return hrFieldHTML(type, key, lab, pre);
      return '';
    })
    .join('');
  var ok = AIC.ready();
  UI.modal({
    title:
      '<span class="d-inline-flex align-items-center gap-2"><i style="width:22px;height:22px;border-radius:7px;display:inline-grid;place-items:center;font-style:normal;font-size:12px;background:' +
      tpl.color +
      '1a;color:' +
      tpl.color +
      '">' +
      tpl.ico +
      '</i>' +
      esc(tpl.title) +
      '</span>',
    body:
      body +
      (S.settings.ai.mask
        ? '<div class="muted wb-text-xs">' +
          ICON.lock.replace(
            'width="14" height="14"',
            'width="12" height="12" style="display:inline;vertical-align:-1px"',
          ) +
          ' 学生姓名会先替换成编号再发送，结果回来后自动换回</div>'
        : ''),
    foot:
      '<button class="btn btn-light" data-act="tpl-copy" data-tpl="' +
      tpl.id +
      '">' +
      ICON.copy +
      '复制提示词</button><button class="btn btn-primary" data-act="tpl-go" data-tpl="' +
      tpl.id +
      '"' +
      (ok ? '' : ' title="还没配置 AI 接口，会改为复制提示词"') +
      '>' +
      ICON.spark +
      (ok ? '开始生成' : '生成（复制提示词）') +
      '</button>',
    noFocus: true,
  });
  setTimeout(function () {
    UI.chg['pick-count']();
  }, 30);
};
UI.chg['tpl-cls'] = function (el) {
  var g = $('#modalHost .pick-grid');
  if (g) g.innerHTML = pickItems(el.value);
  UI.chg['pick-count']();
};
UI.act['chip-one'] = function (el) {
  $$('button', el.parentNode).forEach(function (b) {
    b.classList.toggle('on', b === el);
  });
};
UI.act['pick-all'] = function (el) {
  var v = el.getAttribute('data-v') === '1';
  $$('#modalHost .pick-grid input').forEach(function (i) {
    i.checked = v;
  });
  UI.chg['pick-count']();
};
UI.chg['pick-count'] = function () {
  var c = $('#pickCount');
  if (c) c.textContent = '已选 ' + $$('#modalHost .pick-grid input:checked').length + ' 人';
};
function readTplForm(tpl) {
  var v = {},
    miss = null;
  tpl.fields.forEach(function (f) {
    var el = $('#modalHost [data-f="' + f[0] + '"]');
    if (!el) return;
    if (f[1] === 'select') {
      var on = el.querySelector('.on');
      v[f[0]] = on ? on.textContent : f[3][0];
    } else if (f[1] === 'check') v[f[0]] = el.checked;
    else if (f[1] === 'students')
      v[f[0]] = $$('input:checked', el).map(function (i) {
        return i.value;
      });
    else v[f[0]] = (el.value || '').trim();
    if (f[5] && !v[f[0]] && !miss) miss = f[2];
  });
  if (miss) {
    UI.toast('请填写「' + miss + '」');
    return null;
  }
  if (
    tpl.fields.some(function (f) {
      return f[1] === 'exam';
    }) &&
    !v.exam
  ) {
    UI.toast('还没有考试数据，先去「成绩录入」新建一场考试');
    return null;
  }
  if (
    tpl.fields.some(function (f) {
      return f[1] === 'hrexam';
    }) &&
    !v.exam
  ) {
    UI.toast('班主任班还没有全科成绩：新建考试时勾选其他科目，录入后再来');
    return null;
  }
  if (
    tpl.fields.some(function (f) {
      return f[1] === 'hrstudent' && !stuById(v[f[0]]);
    })
  ) {
    UI.toast('班主任班还没有学生');
    return null;
  }
  if (
    tpl.fields.some(function (f) {
      return f[1] === 'student' && !stuById(v[f[0]]);
    })
  ) {
    UI.toast('还没有学生，先导入学生名单');
    return null;
  }
  if (
    tpl.fields.some(function (f) {
      return f[1] === 'class' && !clsById(v[f[0]]);
    })
  ) {
    UI.toast('请先添加班级');
    return null;
  }
  if (v.exam && v.cls && examById(v.exam).cids.indexOf(v.cls) < 0) {
    UI.toast('这个班没有参加这次考试，换一个班或考试');
    return null;
  }
  return v;
}
UI.act['tpl-go'] = function (el) {
  var tpl = tplById(el.getAttribute('data-tpl')),
    v = readTplForm(tpl);
  if (!v) return;
  if (tpl.batch) {
    startBatch(tpl, v);
    return;
  }
  var job = tpl.build(v);
  job.tpl = tpl.id;
  startChat(job);
};
UI.act['tpl-copy'] = function (el) {
  var tpl = tplById(el.getAttribute('data-tpl')),
    v = readTplForm(tpl);
  if (!v) return;
  if (tpl.batch) {
    copyPromptModal(batchCombinedPrompt(tpl, v));
    return;
  }
  copyPromptModal(fullPrompt(tpl.build(v)));
};
function fullPrompt(job) {
  return Mask.apply(sysPrompt() + '\n\n' + (job.ctx || []).join('\n') + '\n' + job.prompt);
}
function userContent(job) {
  return Mask.apply((job.ctx && job.ctx.length ? job.ctx.join('\n') + '\n【任务】\n' : '') + job.prompt);
}
function copyPromptModal(text) {
  UI.modal({
    title: '复制提示词，粘贴到任意 AI 网页版',
    wide: true,
    body:
      '<p style="margin:0 0 10px;color:var(--ink2);font-size:13px;line-height:1.7">还没有配置 AI 接口也没关系：复制下面这段，打开 <b>豆包</b>、<b>DeepSeek</b>、<b>Kimi</b>、<b>通义</b> 等任意一个网页版或 App，粘贴发送即可。' +
      (S.settings.ai.mask ? '学生姓名已替换成编号，拿到结果后对照编号即可。' : '') +
      '</p><div class="prompt-box" id="promptBox">' +
      esc(text) +
      '</div>' +
      (S.settings.ai.mask && /【学生\d+】/.test(text)
        ? '<details style="margin-top:10px;font-size:12.5px;color:var(--ink2)"><summary style="cursor:pointer">查看编号对照表</summary><div style="margin-top:6px;line-height:1.9">' +
          studentsByNo()
            .filter(function (s) {
              return text.indexOf(Mask.code(s)) >= 0;
            })
            .map(function (s) {
              return '<span style="margin-right:12px">' + Mask.code(s) + stuNmH(s) + '</span>';
            })
            .join('') +
          '</div></details>'
        : ''),
    foot:
      '<button class="btn btn-light" data-act="go" data-page="settings" data-sec="ai">配置 API，直接生成</button><button class="btn btn-primary" data-act="copy-prompt">' +
      ICON.copy +
      '复制提示词</button>',
  });
  UI.modalCtx.text = text;
}
UI.act['copy-prompt'] = function () {
  copyText(UI.modalCtx.text);
};

/* ---------- 对话 ---------- */
function busyGuard() {
  if (AIP.busy) {
    UI.toast('上一个任务还在生成，等它写完或先点「停止」');
    return true;
  }
  return false;
}
function startChat(job) {
  if (!AIC.ready()) {
    copyPromptModal(fullPrompt(job));
    return;
  }
  if (busyGuard()) return;
  UI.closeModal();
  var c = {
    id: uid('c'),
    title: job.title || '新对话',
    date: Date.now(),
    tpl: job.tpl || '',
    sid: job.sid || null,
    saveAs: job.saveAs || null,
    kb: job.kb || null,
    msgs: [{ role: 'user', show: job.show, content: userContent(job) }],
  };
  collections.chats.prepend(c);
  save(true);
  UI.renderRecent();
  AIP.chat = c.id;
  UI.closeDrawer();
  UI.go('ai', { chat: c.id });
  runChat(c);
}
function followUp(text) {
  var c = chatById(AIP.chat);
  if (!c || busyGuard()) return;
  c.msgs.push({ role: 'user', show: text, content: Mask.apply(text) });
  $('#aiInput').value = '';
  save(true);
  renderThread($('#main'));
  runChat(c);
}
function runChat(c) {
  var msgs = [{ role: 'system', content: sysPrompt() }].concat(
    c.msgs
      .filter(function (m) {
        return !m.err && !m.batch && (m.role === 'user' || (m.content && m.content.trim()));
      })
      .map(function (m) {
        return { role: m.role, content: m.role === 'assistant' ? Mask.apply(m.content) : m.content };
      }),
  );
  var bot = { role: 'assistant', content: '', streaming: true };
  c.msgs.push(bot);
  AIP.busy = true;
  AIP.ctrl = new AbortController(); // 先标成「正在写」再画：输入框右边才会是「停止」
  renderThread($('#main'));
  var raf = null;
  /* 默认不开深度思考：豆包、DeepSeek 这些模型一想就是十几秒到半分钟，日常问答等不起。要它多想，点输入框旁边的「深度思考」 */
  AIC.ask({
    messages: msgs,
    signal: AIP.ctrl.signal,
    tries: 1,
    think: S.settings.ai.deep ? undefined : false,
    onDelta: function (d, full) {
      bot.content = Mask.restore(full, c.sid);
      if (!raf)
        raf = requestAnimationFrame(function () {
          raf = null;
          updateStreaming(bot);
        });
    },
    onThink: function (n) {
      bot.thinking = n;
      if (!bot.content && !raf)
        raf = requestAnimationFrame(function () {
          raf = null;
          updateStreaming(bot);
        });
    },
  })
    .then(function () {
      delete bot.thinking;
      bot.streaming = false;
      AIP.busy = false;
      c.date = Date.now();
      save();
      if (AIP.chat === c.id && UI.page === 'ai') renderThread($('#main'));
    })
    .catch(function (e) {
      delete bot.thinking;
      bot.streaming = false;
      AIP.busy = false;
      if (!bot.content) {
        bot.err = e.message;
      } else bot.content += '\n\n（' + e.message + '）';
      save();
      if (AIP.chat === c.id && UI.page === 'ai') renderThread($('#main'));
    });
}
function updateStreaming(bot) {
  var el = $('#streamMd');
  if (!el) return;
  el.innerHTML = bot.content ? mdToHtml(bot.content) + '<span class="cursor"></span>' : aiThinkingHTML(bot);
  var th = $('#aiThread');
  if (th && th.scrollHeight - th.scrollTop - th.clientHeight < 180) th.scrollTop = th.scrollHeight;
}
/* 还没出正文：在深度思考就说在想（想了多少字），否则就是一个光标 */
function aiThinkingHTML(bot) {
  return bot.thinking
    ? '<span class="ai-thinking d-inline-flex align-items-center">' + ICON.bulb + '正在深度思考，已经想了 ' + bot.thinking + ' 字…</span>'
    : '<span class="cursor"></span>';
}
function aiDeepChip() {
  return AIC.canThink()
    ? '<button class="ctx-chip d-inline-flex align-items-center think' +
        (S.settings.ai.deep ? ' on' : '') +
        '" data-act="ai-deep" title="打开以后 AI 会先想一想再回答，适合难题，要多等十几秒到半分钟；关着回答快">' +
        ICON.bulb +
        '深度思考</button>'
    : '';
}
UI.act['ai-deep'] = function (el) {
  S.settings.ai.deep = !S.settings.ai.deep;
  save();
  el.classList.toggle('on', !!S.settings.ai.deep);
  UI.toast(S.settings.ai.deep ? '深度思考开了：回答会慢一些，适合难题' : '深度思考关了：回答更快', 1800);
};
UI.act['ai-stop'] = function () {
  if (AIP.ctrl) AIP.ctrl.abort();
};
UI.act['open-chat'] = function (el) {
  AIP.chat = el.getAttribute('data-id');
  UI.go('ai', { chat: AIP.chat });
};
UI.act['ai-home'] = function () {
  AIP.chat = null;
  UI.go('ai');
};
UI.act['chat-del'] = function () {
  var c = chatById(AIP.chat);
  if (!c) return;
  UI.confirm(
    '删除对话',
    '确定删除「' + esc(c.title) + '」吗？',
    '删除',
    function () {
      collections.chats.removeWhere((x) => x.id === c.id);
      AIP.chat = null;
      save();
      UI.renderRecent();
      UI.go('ai');
    },
    true,
  );
};
function renderThread(main) {
  var c = chatById(AIP.chat);
  if (!c) {
    renderAIHome(main);
    return;
  }
  var keepInput = $('#aiInput') ? $('#aiInput').value : '';
  var h =
    '<div class="ai-page d-flex flex-column"><div class="thread-head"><button class="btn btn-ghost btn-sm" data-act="ai-home">' +
    ICON.back +
    '新对话</button><div class="t">' +
    esc(c.title) +
    '</div>' +
    apiPill() +
    '<button class="btn btn-ghost btn-sm" data-act="chat-word">' +
    ICON.doc +
    '导出 Word</button><button class="btn btn-ghost btn-sm btn-icon" data-act="chat-del" title="删除对话" aria-label="删除对话">' +
    ICON.trash +
    '</button></div>' +
    '<div class="ai-thread scroll" id="aiThread"><div class="ai-wrap">';
  c.msgs.forEach(function (m, i) {
    if (m.role === 'user') {
      h += '<div class="msg user"><div class="bubble">' + esc(m.show || m.content) + '</div></div>';
      return;
    }
    h +=
      '<div class="msg bot">' +
      aiAvatar(30) +
      '<div class="body"><div class="who">教学助理' +
      (m.streaming ? ' · 正在写…' : '') +
      '</div>';
    if (m.err)
      h +=
        '<div class="msg-err">' +
        esc(m.err).replace(/\n/g, '<br>') +
        '<div class="mt-2 d-flex" style="gap:6px">' +
        (i === c.msgs.length - 1
          ? '<button class="btn btn-xs btn-primary" data-act="chat-retry">重试</button>'
          : '') +
        '<button class="btn btn-xs btn-light" data-act="go" data-page="settings" data-sec="ai">检查 AI 设置</button><button class="btn btn-xs btn-light" data-act="chat-copy-prompt">改为复制提示词</button></div></div>';
    else if (m.batch) h += batchHTML(c, m);
    else
      h +=
        '<div class="md"' +
        (m.streaming ? ' id="streamMd"' : '') +
        '>' +
        (m.streaming && !m.content
          ? aiThinkingHTML(m)
          : mdToHtml(m.content) + (m.streaming ? '<span class="cursor"></span>' : '')) +
        '</div>';
    if (!m.streaming && !m.err && !m.batch) {
      h +=
        '<div class="msg-tools d-flex gap-1"><button class="btn btn-xs btn-ghost" data-act="msg-copy" data-i="' +
        i +
        '">' +
        ICON.copy +
        '复制</button><button class="btn btn-xs btn-ghost" data-act="msg-word" data-i="' +
        i +
        '">' +
        ICON.doc +
        '导出 Word</button>' +
        (c.saveAs === 'comment' && c.sid
          ? '<button class="btn btn-xs btn-ghost" data-act="msg-save-cmt" data-i="' +
            i +
            '">' +
            ICON.check +
            '保存为评语</button>'
          : '') +
        '<button class="btn btn-xs btn-ghost' +
        (aiKbSaved(m) ? ' saved' : '') +
        '" data-act="msg-kb" data-i="' +
        i +
        '" title="' +
        (aiKbSaved(m) ? '已经存过了，点一下去看' : '把这段内容存进知识库，以后接着改、接着用') +
        '">' +
        ICON.kb +
        (aiKbSaved(m) ? '已存进知识库' : '存进知识库') +
        '</button>' +
        (i === c.msgs.length - 1
          ? '<button class="btn btn-xs btn-ghost" data-act="chat-regen">' + ICON.refresh + '重新生成</button>'
          : '') +
        '</div>';
    }
    h += '</div></div>';
  });
  h +=
    '</div></div><div class="ai-foot"><div class="ai-wrap" style="max-width:820px;margin:0 auto"><div class="composer"><textarea id="aiInput" placeholder="' +
    (c.batchOnly ? '批量任务不支持追问' : '继续追问，比如：再精简一点 / 换成更口语的说法') +
    '" data-key="ai-send"' +
    (c.batchOnly ? ' disabled' : '') +
    '>' +
    esc(keepInput) +
    '</textarea>' +
    '<div class="composer-bar d-flex align-items-center gap-2 flex-wrap">' +
    aiDeepChip() +
    '<span class="muted wb-text-xs">Enter 发送 · Shift + Enter 换行</span><span class="grow"></span>' +
    (AIP.busy
      ? '<button class="btn btn-sm btn-light" data-act="ai-stop">' + ICON.stop + '停止</button>'
      : '<button class="send" data-act="ai-send" aria-label="发送"' +
        (c.batchOnly ? ' disabled' : '') +
        '>' +
        ICON.send +
        '</button>') +
    '</div></div></div></div></div>';
  main.innerHTML = h;
  var th = $('#aiThread');
  if (th) th.scrollTop = th.scrollHeight;
}
UI.act['msg-copy'] = function (el) {
  var c = chatById(AIP.chat);
  copyText(c.msgs[+el.getAttribute('data-i')].content);
};
UI.act['msg-word'] = function (el) {
  var c = chatById(AIP.chat);
  exportWord(c.title, c.msgs[+el.getAttribute('data-i')].content);
};
UI.act['chat-word'] = function () {
  var c = chatById(AIP.chat);
  if (!c) return;
  var md = c.msgs
    .filter(function (m) {
      return m.role === 'assistant' && !m.err;
    })
    .map(function (m) {
      if (m.batch)
        return m.batch.items
          .filter(function (x) {
            return x.text;
          })
          .map(function (x) {
            var s = stuById(x.sid);
            return '### ' + (s ? stuNm(s) : '') + '\n\n' + x.text;
          })
          .join('\n\n');
      return m.content;
    })
    .join('\n\n---\n\n');
  exportWord(c.title, md);
};
UI.act['msg-save-cmt'] = function (el) {
  var c = chatById(AIP.chat),
    s = stuById(c.sid);
  if (!s) return;
  s.comments.push({
    id: uid('c'),
    text: c.msgs[+el.getAttribute('data-i')].content.trim(),
    date: todayStr(),
    src: 'AI',
  });
  save();
  UI.toast('已保存到 ' + stuNm(s) + ' 的评语');
};
UI.act['chat-regen'] = function () {
  var c = chatById(AIP.chat);
  if (!c || AIP.busy) return;
  while (c.msgs.length && c.msgs[c.msgs.length - 1].role === 'assistant') c.msgs.pop();
  if (!c.msgs.length) return;
  runChat(c);
};
UI.act['chat-retry'] = UI.act['chat-regen'];
UI.act['chat-copy-prompt'] = function () {
  var c = chatById(AIP.chat);
  if (!c) return;
  copyPromptModal(
    sysPrompt() +
      '\n\n' +
      c.msgs
        .filter(function (m) {
          return m.role === 'user';
        })
        .map(function (m) {
          return m.content;
        })
        .join('\n\n'),
  );
};

/* ---------- 批量 ---------- */
function batchJobs(tpl, v) {
  if (HR_BATCH[tpl.id]) return HR_BATCH[tpl.id](v);
  if (tpl.id === 'comments')
    return (v.students || []).filter(stuById).map(function (sid) {
      var s = stuById(sid);
      return { sid: sid, prompt: Mask.apply(studentContext(s) + '\n【任务】\n' + commentPrompt(v)) };
    });
  if (tpl.id === 'parent-batch') {
    var ex = examById(v.exam),
      pe = v.cmp ? examById(v.cmp) : ex ? prevExam(ex) : null;
    if (!ex || !pe || pe === ex) return [];
    var a = rankInfo(ex),
      b = rankInfo(pe),
      out = [];
    a.rows.forEach(function (r) {
      var y = b.m[r.sid];
      if (!y || y.cid !== r.cid || y.crank - r.crank > -5) return;
      var s = stuById(r.sid);
      out.push({
        sid: s.id,
        prompt: Mask.apply(
          studentContext(s) +
            '\n【任务】\n我是这位同学的' +
            (S.settings.teacher.subject || '') +
            '老师。TA 在「' +
            ex.name +
            '」中，班内名次比「' +
            pe.name +
            '」退步了 ' +
            (r.crank - y.crank) +
            ' 名。请写一条给家长的' +
            v.channel +
            '：先肯定孩子的优点，再客观说明本学科的变化（不要直接说名次，用分项和作业表现来描述），提出 2 条家里能配合的具体办法，语气尊重温和，250 字以内。只输出正文。',
        ),
      });
    });
    return out;
  }
  return [];
}
function batchCombinedPrompt(tpl, v) {
  var jobs = batchJobs(tpl, v);
  if (!jobs.length) return '（没有符合条件的学生）';
  var head =
    sysPrompt() +
    '\n\n下面有 ' +
    jobs.length +
    ' 位同学的资料，请逐一完成任务，每位同学用「### 【学生编号】」或「### 姓名」作为小标题分隔。\n\n';
  return (
    head +
    jobs
      .map(function (j, i) {
        return '=== 第 ' + (i + 1) + ' 位 ===\n' + j.prompt;
      })
      .join('\n\n')
  );
}
function startBatch(tpl, v) {
  var jobs = batchJobs(tpl, v);
  var isCm = /comments$/.test(tpl.id);
  if (!jobs.length) {
    UI.toast(
      tpl.id === 'hr-parent-batch'
        ? '没有全科名次退步 5 名以上的同学'
        : tpl.id === 'parent-batch'
          ? '没有班内名次退步 5 名以上的同学'
          : '请至少选择一位学生',
    );
    return;
  }
  if (!AIC.ready()) {
    copyPromptModal(batchCombinedPrompt(tpl, v));
    return;
  }
  if (busyGuard()) return;
  UI.closeModal();
  var title =
    tpl.id === 'hr-comments'
      ? hrName() + ' · 期末评语 · ' + jobs.length + ' 人'
      : tpl.id === 'comments'
        ? (clsById(v.cls) ? clsById(v.cls).name + ' · ' : '') + '学科评语 · ' + jobs.length + ' 人'
        : '退步同学家长沟通 · ' + jobs.length + ' 人';
  var c = {
    id: uid('c'),
    title: title,
    date: Date.now(),
    tpl: tpl.id,
    batchOnly: true,
    saveAs: isCm ? 'comment' : null,
    msgs: [
      {
        role: 'user',
        show: isCm
          ? '帮我给 ' +
            jobs.length +
            ' 位同学写' +
            (tpl.id === 'hr-comments' ? '期末评语' : '学科评语') +
            '（' +
            v.style +
            '，' +
            v.len +
            '，' +
            v.person +
            '）'
          : '给' +
            (tpl.id === 'hr-parent-batch' ? '全科' : '') +
            '退步 5 名以上同学的家长写' +
            v.channel +
            '（' +
            jobs.length +
            ' 人）',
        content: '',
      },
      {
        role: 'assistant',
        content: '',
        batch: {
          kind: tpl.id,
          items: jobs.map(function (j) {
            return { sid: j.sid, prompt: j.prompt, text: '', st: 'wait' };
          }),
        },
      },
    ],
  };
  collections.chats.prepend(c);
  save(true);
  UI.renderRecent();
  AIP.chat = c.id;
  UI.go('ai', { chat: c.id });
  runBatch(c);
}
function runBatch(c) {
  var m = c.msgs[1],
    items = m.batch.items,
    i = 0;
  AIP.busy = true;
  AIP.ctrl = new AbortController();
  var ctrl = AIP.ctrl;
  renderThread($('#main'));
  function next() {
    while (i < items.length && items[i].st === 'done') i++;
    if (i >= items.length || ctrl.signal.aborted) {
      AIP.busy = false;
      items.forEach(function (x) {
        if (x.st === 'run') x.st = 'wait';
      });
      save();
      if (AIP.chat === c.id && UI.page === 'ai') renderThread($('#main'));
      return;
    }
    var it = items[i];
    it.st = 'run';
    it.text = '';
    if (AIP.chat === c.id) renderBatchList(c);
    AIC.ask({
      messages: [
        { role: 'system', content: sysPrompt() },
        { role: 'user', content: it.prompt },
      ],
      signal: ctrl.signal,
      tries: 1,
      think: false,
      onDelta: function (d, full) {
        it.text = Mask.restore(full, it.sid);
        var el = document.getElementById('bt-' + it.sid);
        if (el) el.textContent = it.text;
      },
    })
      .then(function () {
        it.st = 'done';
        it.text = it.text.trim();
        save();
        i++;
        next();
      })
      .catch(function (e) {
        it.st = e.abort ? 'wait' : 'err';
        it.err = e.message;
        save();
        if (e.abort) {
          AIP.busy = false;
          if (AIP.chat === c.id && UI.page === 'ai') renderThread($('#main'));
          return;
        }
        i++;
        next();
      });
  }
  next();
}
function batchHTML(c, m) {
  var items = m.batch.items,
    done = items.filter(function (x) {
      return x.st === 'done';
    }).length;
  return (
    '<div class="md" style="padding:14px 16px"><div class="d-flex align-items-center" style="gap:10px;margin-bottom:12px"><b>' +
    (AIP.busy && AIP.chat === c.id ? '正在生成 ' : '已完成 ') +
    done +
    ' / ' +
    items.length +
    '</b><div class="prog" style="flex:1;margin:0"><i style="width:' +
    Math.round((done / items.length) * 100) +
    '%"></i></div>' +
    (!AIP.busy && done < items.length
      ? '<button class="btn btn-xs btn-primary" data-act="batch-resume">继续生成</button>'
      : '') +
    (/comments$/.test(m.batch.kind) && done
      ? '<button class="btn btn-xs btn-primary" data-act="batch-save-all">全部保存到学生</button>'
      : '') +
    '</div><div id="batchList">' +
    batchItems(c, m) +
    '</div></div>'
  );
}
function batchItems(c, m) {
  return m.batch.items
    .map(function (it, k) {
      var s = stuById(it.sid);
      if (!s) return '';
      return (
        '<div class="batch-item mb-2"><div class="h">' +
        stuAva(s, 24) +
        stuNmH(s) +
        '<span class="grow"></span>' +
        (it.st === 'run'
          ? '<span class="badge blue">生成中</span>'
          : it.st === 'wait'
            ? '<span class="badge gray">排队中</span>'
            : it.st === 'err'
              ? '<span class="badge red" title="' + esc(it.err || '') + '">失败</span>'
              : '') +
        (it.st === 'done'
          ? '<button class="btn btn-xs btn-ghost" data-act="bt-copy" data-k="' +
            k +
            '">' +
            ICON.copy +
            '复制</button>' +
            (/comments$/.test(m.batch.kind)
              ? '<button class="btn btn-xs btn-ghost" data-act="bt-save" data-k="' + k + '">保存</button>'
              : '')
          : '') +
        '</div>' +
        '<div class="tx" id="bt-' +
        it.sid +
        '">' +
        esc(it.text || (it.st === 'err' ? it.err : '')) +
        '</div></div>'
      );
    })
    .join('');
}
function renderBatchList(c) {
  var el = $('#batchList');
  if (el) el.innerHTML = batchItems(c, c.msgs[1]);
}
UI.act['batch-resume'] = function () {
  var c = chatById(AIP.chat);
  if (c && !AIP.busy) {
    c.msgs[1].batch.items.forEach(function (x) {
      if (x.st === 'err') x.st = 'wait';
    });
    runBatch(c);
  }
};
UI.act['bt-copy'] = function (el) {
  var c = chatById(AIP.chat);
  copyText(c.msgs[1].batch.items[+el.getAttribute('data-k')].text);
};
UI.act['bt-save'] = function (el) {
  var c = chatById(AIP.chat),
    it = c.msgs[1].batch.items[+el.getAttribute('data-k')],
    s = stuById(it.sid);
  if (!s) return;
  s.comments.push({ id: uid('c'), text: it.text, date: todayStr(), src: 'AI' });
  it.saved = true;
  save();
  UI.toast('已保存到 ' + stuNm(s));
};
UI.act['batch-save-all'] = function () {
  var c = chatById(AIP.chat),
    n = 0;
  c.msgs[1].batch.items.forEach(function (it) {
    var s = stuById(it.sid);
    if (s && it.st === 'done' && !it.saved && it.text) {
      s.comments.push({ id: uid('c'), text: it.text, date: todayStr(), src: 'AI' });
      it.saved = true;
      n++;
    }
  });
  save();
  UI.toast(n ? '已保存 ' + n + ' 条评语' : '都已经保存过了');
};

/* ---------- Markdown 渲染（够用版） ---------- */
function mdInline(s) {
  return s
    .replace(/\x60([^\x60]+)\x60/g, '<code>$1</code>')
    .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
    .replace(/(^|[^*])\*([^*\n]+)\*/g, '$1<i>$2</i>');
}
function mdToHtml(md) {
  var lines = esc(md || '').split('\n'),
    out = [],
    list = null,
    para = [],
    tbl = null;
  function flushP() {
    if (para.length) {
      out.push('<p>' + mdInline(para.join('<br>')) + '</p>');
      para = [];
    }
  }
  function flushL() {
    if (list) {
      out.push(
        '<' +
          list.t +
          (list.start > 1 ? ' start="' + list.start + '"' : '') +
          '>' +
          list.items
            .map(function (x) {
              return '<li>' + mdInline(x) + '</li>';
            })
            .join('') +
          '</' +
          list.t +
          '>',
      );
      list = null;
    }
  }
  function flushT() {
    if (!tbl) return;
    var rows = tbl.filter(function (r) {
      return !/^\s*\|?\s*:?-{2,}/.test(r);
    });
    out.push(
      '<table>' +
        rows
          .map(function (r, i) {
            var cells = r
              .replace(/^\s*\|/, '')
              .replace(/\|\s*$/, '')
              .split('|');
            return (
              '<tr>' +
              cells
                .map(function (c) {
                  return (i === 0 ? '<th>' : '<td>') + mdInline(c.trim()) + (i === 0 ? '</th>' : '</td>');
                })
                .join('') +
              '</tr>'
            );
          })
          .join('') +
        '</table>',
    );
    tbl = null;
  }
  lines.forEach(function (ln) {
    var m;
    if (/^\s*\|.*\|\s*$/.test(ln)) {
      flushP();
      flushL();
      (tbl = tbl || []).push(ln);
      return;
    } else flushT();
    if ((m = ln.match(/^(#{1,4})\s+(.*)$/))) {
      flushP();
      flushL();
      var lv = Math.min(3, m[1].length);
      out.push('<h' + lv + '>' + mdInline(m[2]) + '</h' + lv + '>');
      return;
    }
    if (/^\s*(-{3,}|\*{3,})\s*$/.test(ln)) {
      flushP();
      flushL();
      out.push('<hr>');
      return;
    }
    if ((m = ln.match(/^\s*[-*•]\s+(.*)$/))) {
      flushP();
      if (!list || list.t !== 'ul') {
        flushL();
        list = { t: 'ul', items: [] };
      }
      list.items.push(m[1]);
      return;
    }
    if ((m = ln.match(/^\s*(\d+)[.、)]\s+(.*)$/))) {
      flushP();
      if (!list || list.t !== 'ol') {
        flushL();
        list = { t: 'ol', items: [], start: +m[1] };
      }
      list.items.push(m[2]);
      return;
    } // 编号不是从 1 开始的（讲义里接着上一组题往下排），照原来的号
    if ((m = ln.match(/^\s*&gt;\s?(.*)$/))) {
      flushP();
      flushL();
      out.push('<blockquote>' + mdInline(m[1]) + '</blockquote>');
      return;
    }
    if (!ln.trim()) {
      flushP();
      flushL();
      return;
    }
    flushL();
    para.push(ln);
  });
  flushP();
  flushL();
  flushT();
  return out.join('');
}
function exportWord(title, md) {
  var html =
    '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40"><head><meta charset="utf-8"><title>' +
    esc(title) +
    '</title>' +
    '<style>body{font-family:"宋体",SimSun,"Songti SC",serif;font-size:12pt;line-height:1.8}h1{font-size:18pt;text-align:center}h2{font-size:15pt}h3{font-size:13pt}table{border-collapse:collapse;margin:6pt 0}td,th{border:1px solid #999;padding:4pt 8pt}blockquote{color:#555;border-left:3px solid #ccc;padding-left:8pt}</style></head><body><h1>' +
    esc(title) +
    '</h1>' +
    mdToHtml(md) +
    '</body></html>';
  downloadFile(String(title).replace(/[\\\/:*?"<>|]/g, '_') + '.doc', '﻿' + html, 'application/msword');
}

/* =========================================================
   AI 助手 · 班主任：班会、家长沟通、谈心、期末评语、全科成绩分析、家长会、活动策划、工作总结
   只在设置了班主任班时出现；资料只取班主任班，学生姓名照常可以隐去
   ========================================================= */
function hrIds(c) {
  var m = {};
  (c ? c.students : []).forEach(function (s) {
    m[s.id] = 1;
  });
  return m;
}
function hrClassContext() {
  var c = hrCls();
  if (!c) return '';
  var st = S.settings,
    list = c.students,
    n = list.length,
    boys = list.filter(function (s) {
      return s.gender !== 'F';
    }).length,
    ids = hrIds(c);
  var h =
    '【班主任班概况】' +
    c.name +
    (st.school ? '（' + st.school + '）' : '') +
    '：' +
    n +
    ' 人（男 ' +
    boys +
    '，女 ' +
    (n - boys) +
    '）' +
    (st.term ? '；' + st.term : '') +
    (weekNo() ? '；当前第 ' + weekNo() + ' 周' : '') +
    '\n';
  var cad = list
    .filter(function (s) {
      return s.role;
    })
    .map(function (s) {
      return s.role + ' ' + stuNm(s);
    });
  if (cad.length) h += '班干部：' + cad.join('、') + '\n';
  var board = list.filter(function (s) {
    return s.boarding;
  }).length;
  if (board) h += '住校生：' + board + ' 人\n';
  var fam = {};
  list.forEach(function (s) {
    if (s.family && s.family !== '双亲家庭') fam[s.family] = (fam[s.family] || 0) + 1;
  });
  if (Object.keys(fam).length)
    h +=
      '家庭情况：' +
      Object.keys(fam)
        .map(function (k) {
          return k + ' ' + fam[k] + ' 人';
        })
        .join('、') +
      '\n';
  var tg = {};
  list.forEach(function (s) {
    (s.tags || []).forEach(function (t) {
      if (t !== '住校') tg[t] = (tg[t] || 0) + 1;
    });
  });
  if (Object.keys(tg).length)
    h +=
      '学生标签：' +
      Object.keys(tg)
        .map(function (k) {
          return k + ' ' + tg[k] + ' 人';
        })
        .join('、') +
      '\n';
  var lat = hrLatest();
  if (lat) {
    var es = hrStats(lat);
    if (es.n)
      h +=
        '最近考试：' +
        lat.name +
        '（' +
        lat.date +
        '），' +
        es.subs.length +
        ' 科总分平均 ' +
        fmtNum(es.avg, 1) +
        '/' +
        es.full +
        '，及格率 ' +
        pct(es.pass) +
        '，优秀率 ' +
        pct(es.good) +
        '；各科平均得分率：' +
        es.subs
          .filter(function (s) {
            return s.n;
          })
          .map(function (s) {
            return s.name + ' ' + pct(s.rate);
          })
          .join('、') +
        '\n';
  }
  var since = addDays(todayStr(), -30),
    a = { leave: 0, absent: 0, late: 0 };
  Object.keys(S.attendance).forEach(function (ds) {
    if (ds < since) return;
    var day = S.attendance[ds];
    Object.keys(day).forEach(function (sid) {
      if (ids[sid] && a[day[sid]] !== undefined) a[day[sid]]++;
    });
  });
  if (a.leave + a.absent + a.late)
    h += '近 30 天考勤：请假 ' + a.leave + ' 人次，缺勤 ' + a.absent + ' 人次，迟到 ' + a.late + ' 人次\n';
  var pl = S.points.filter(function (p) {
    return p.cid === c.id && p.t >= Date.now() - 30 * 86400000;
  });
  if (pl.length) {
    var plus = {},
      minus = {};
    pl.forEach(function (p) {
      var o = p.d > 0 ? plus : minus;
      o[p.r] = (o[p.r] || 0) + 1;
    });
    var top = function (o) {
      return Object.keys(o)
        .sort(function (x, y) {
          return o[y] - o[x];
        })
        .slice(0, 4)
        .map(function (k) {
          return k + '(' + o[k] + '次)';
        })
        .join('、');
    };
    h +=
      '近 30 天课堂点评：加分 ' +
      pl.filter(function (p) {
        return p.d > 0;
      }).length +
      ' 次，扣分 ' +
      pl.filter(function (p) {
        return p.d < 0;
      }).length +
      ' 次；常见加分：' +
      (top(plus) || '无') +
      '；常见扣分：' +
      (top(minus) || '无') +
      '\n';
  }
  var recs = S.records
    .filter(function (r) {
      return ids[r.sid];
    })
    .sort(function (x, y) {
      return x.date < y.date ? 1 : -1;
    })
    .slice(0, 6);
  if (recs.length)
    h +=
      '近期班级记录：' +
      recs
        .map(function (r) {
          var s = stuById(r.sid);
          return (
            r.date.slice(5) +
            ' ' +
            (s ? stuNm(s) : '') +
            ' ' +
            r.type +
            '：' +
            String(r.topic || r.text)
              .replace(/\s+/g, ' ')
              .slice(0, 60)
          );
        })
        .join('；') +
      '\n';
  return h;
}
function hrStudentContext(s) {
  var h =
    '【学生档案】姓名：' +
    stuNm(s) +
    '；性别：' +
    (s.gender === 'F' ? '女' : '男') +
    (age(s) !== null ? '；年龄：' + age(s) + ' 岁' : '') +
    (s.role ? '；职务：' + s.role : '') +
    (s.boarding ? '；住校' : '') +
    ((s.tags || []).filter(function (t) {
      return t !== '住校';
    }).length
      ? '；标签：' +
        s.tags
          .filter(function (t) {
            return t !== '住校';
          })
          .join('、')
      : '') +
    '\n';
  if (s.family || s.familyNote)
    h += '家庭：' + (s.family || '') + (s.familyNote ? '；' + s.familyNote : '') + '\n';
  var rels = (s.parents || [])
    .map(function (p) {
      return p.rel;
    })
    .filter(Boolean);
  if (rels.length) h += '主要联系的家长：' + rels.join('、') + '\n';
  if (s.study) h += '学习情况：' + s.study + '\n';
  if (s.personality) h += '性格特长：' + s.personality + '\n';
  if (s.health) h += '健康情况：' + s.health + '\n';
  if (s.note) h += '其他备注：' + s.note + '\n';
  var tr = hrTrend(s.id).filter(function (t) {
    return t.total !== null;
  });
  if (tr.length) {
    h +=
      '全科成绩：' +
      tr
        .map(function (t) {
          return (
            t.ex.name +
            ' 总分 ' +
            fmtNum(t.total, 1) +
            '/' +
            hrFull(t.ex) +
            '，班级第 ' +
            t.rank +
            '/' +
            t.n +
            ' 名'
          );
        })
        .join('；') +
      '\n';
    var le = tr[tr.length - 1].ex,
      st = hrStats(le);
    h +=
      le.name +
      ' 各科：' +
      hrSubs(le)
        .map(function (sb, i) {
          var v = hrVal(le, s.id, sb),
            cs = st.subs[i];
          return (
            sb.name +
            ' ' +
            (v === null ? '缺考' : v === undefined ? '无' : fmtNum(v, 1) + '/' + sb.full) +
            (cs && cs.n ? '（班均 ' + fmtNum(cs.avg, 1) + '）' : '')
          );
        })
        .join('、') +
      '\n';
  }
  var hs = hwStatsStu(s.id);
  if (hs.n)
    h +=
      ownName() +
      '作业（我任教）：登记 ' +
      hs.n +
      ' 次，已交 ' +
      hs.ok +
      '、优秀 ' +
      hs.good +
      '、需订正 ' +
      hs.redo +
      '、未交 ' +
      hs.miss +
      ' 次\n';
  var pts = S.points.filter(function (p) {
    return p.sid === s.id;
  });
  if (pts.length) {
    var plus = {},
      minus = {};
    pts.forEach(function (p) {
      var o = p.d > 0 ? plus : minus;
      o[p.r] = (o[p.r] || 0) + 1;
    });
    h +=
      '课堂点评：累计 ' +
      (pointsOf(s.id) > 0 ? '+' : '') +
      pointsOf(s.id) +
      ' 分；加分：' +
      (Object.keys(plus)
        .map(function (k) {
          return k + plus[k] + '次';
        })
        .join('、') || '无') +
      '；扣分：' +
      (Object.keys(minus)
        .map(function (k) {
          return k + minus[k] + '次';
        })
        .join('、') || '无') +
      '\n';
  }
  var recs = S.records
    .filter(function (r) {
      return r.sid === s.id;
    })
    .sort(function (x, y) {
      return x.date < y.date ? 1 : -1;
    })
    .slice(0, 6);
  if (recs.length)
    h +=
      '成长记录：' +
      recs
        .map(function (r) {
          return r.date + ' ' + r.type + '：' + kwLogBrief(r, 160);
        })
        .join('；') +
      '\n';
  var at = attStu(s.id);
  if (at.leave + at.absent + at.late)
    h += '考勤：请假 ' + at.leave + ' 天，缺勤 ' + at.absent + ' 天，迟到 ' + at.late + ' 次\n';
  return h;
}
function hrExamContext(ex, cx) {
  var c = hrCls(),
    es = hrStats(ex);
  if (!es.n) return '【全科考试数据】' + ex.name + ' 班主任班还没有录入成绩\n';
  var h =
    '【全科考试数据】' +
    ex.name +
    '（' +
    ex.date +
    '），' +
    c.name +
    '，参考 ' +
    es.n +
    ' 人，' +
    es.subs.length +
    ' 科满分 ' +
    es.full +
    '\n';
  h +=
    '总分：平均 ' +
    fmtNum(es.avg, 1) +
    '，最高 ' +
    fmtNum(es.max, 1) +
    '，最低 ' +
    fmtNum(es.min, 1) +
    '，及格率 ' +
    pct(es.pass) +
    '，优秀率 ' +
    pct(es.good) +
    '，标准差 ' +
    fmtNum(es.sd, 1) +
    '（及格线 ' +
    S.settings.thr.pass +
    '%，优秀线 ' +
    S.settings.thr.good +
    '%）\n';
  h +=
    '各科：\n' +
    es.subs
      .filter(function (s) {
        return s.n;
      })
      .map(function (s) {
        return (
          '- ' +
          s.name +
          (s.own ? '（我任教）' : '') +
          '（满分 ' +
          s.full +
          '）：平均 ' +
          fmtNum(s.avg, 1) +
          '，得分率 ' +
          pct(s.rate) +
          '，及格率 ' +
          pct(s.pass) +
          '，优秀率 ' +
          pct(s.good) +
          '，最高 ' +
          s.max +
          '，最低 ' +
          s.min +
          '，不及格 ' +
          s.low +
          ' 人'
        );
      })
      .join('\n') +
    '\n';
  h +=
    '前 5 名：' +
    es.table
      .slice(0, 5)
      .map(function (r) {
        return stuNm(stuById(r.sid)) + ' ' + fmtNum(r.total, 1);
      })
      .join('、') +
    '\n';
  if (cx) {
    var cs = hrStats(cx),
      cm = hrRank(cx).m;
    if (cs.n) {
      h +=
        '与「' +
        cx.name +
        '」相比：平均得分率 ' +
        pct(cs.rate) +
        ' → ' +
        pct(es.rate) +
        '；各科得分率变化：' +
        es.subs
          .filter(function (s) {
            return s.n;
          })
          .map(function (s) {
            var p = cs.subs.filter(function (q) {
              return q.name === s.name;
            })[0];
            return p && p.n
              ? s.name +
                  ' ' +
                  (s.rate - p.rate >= 0 ? '+' : '') +
                  round1((s.rate - p.rate) * 100) +
                  ' 个百分点'
              : s.name + '（上次未考）';
          })
          .join('、') +
        '\n';
      var mv = es.table
        .map(function (r) {
          return { s: stuById(r.sid), ch: cm[r.sid] ? cm[r.sid].rank - r.rank : null, rank: r.rank };
        })
        .filter(function (x) {
          return x.ch !== null;
        });
      var up = mv
          .filter(function (x) {
            return x.ch >= 5;
          })
          .sort(function (a, b) {
            return b.ch - a.ch;
          }),
        dn = mv
          .filter(function (x) {
            return x.ch <= -5;
          })
          .sort(function (a, b) {
            return a.ch - b.ch;
          });
      h +=
        '进步 5 名以上：' +
        (up
          .map(function (x) {
            return stuNm(x.s) + '（↑' + x.ch + '，现第 ' + x.rank + '）';
          })
          .join('、') || '无') +
        '\n';
      h +=
        '退步 5 名以上：' +
        (dn
          .map(function (x) {
            return stuNm(x.s) + '（↓' + -x.ch + '，现第 ' + x.rank + '）';
          })
          .join('、') || '无') +
        '\n';
    }
  }
  var fails = es.table.filter(function (r) {
    return hrFailCount(ex, r.sid) >= 2;
  });
  h +=
    '两科及以上不及格：' +
    fails.length +
    ' 人' +
    (fails.length
      ? '（' +
        fails
          .map(function (r) {
            return stuNm(stuById(r.sid)) + ' ' + hrFailCount(ex, r.sid) + ' 科';
          })
          .join('、') +
        '）'
      : '') +
    '\n';
  return h;
}
function hrCommentPrompt(v) {
  return (
    '请以班主任的身份为这位同学写一段期末评语。风格：' +
    v.style +
    '；字数：' +
    v.len +
    '；人称：' +
    v.person +
    '。\n要求：从档案、各科成绩变化、考勤、课堂点评和成长记录里找 1–2 个具体细节来写，兼顾学习、品行和集体生活，先肯定优点，再用委婉、可操作的方式提出 1 条期望；不要出现排名和分数，不要套话；只输出评语正文，不要标题和其他说明。'
  );
}
function hrName() {
  var c = hrCls();
  return c ? c.name : '本班';
}

/* ---------- 模板（cat: hr，只在有班主任班时显示） ---------- */
var HR_RED = '#e5483b',
  HR_AMBER = '#f2a71b',
  HR_TEAL = '#14b0a6';
TPL_CATS.splice(1, 0, ['hr', '班主任']);
TPLS.push(
  {
    id: 'banhui',
    cat: 'hr',
    hr: 1,
    rec: 1,
    color: HR_TEAL,
    ico: '班',
    title: '班会课方案',
    desc: '主题班会的目标、流程、互动环节和班主任总结，可结合本班情况',
    fields: [
      ['theme', 'text', '班会主题', '', '如：期中考试后的反思与调整', 1],
      ['dur', 'select', '时长', ['40 分钟', '45 分钟', '20 分钟']],
      ['form', 'select', '形式', ['讨论交流', '情景游戏', '演讲分享', '视频引导']],
      ['useClass', 'check', '参考本班情况（成绩、考勤、点评等，已隐去姓名）', true],
    ],
    build: function (v) {
      return {
        title: v.theme + ' · 班会方案',
        show: '帮我设计一节主题班会：' + v.theme + '（' + v.dur + '，' + v.form + '）',
        prompt:
          '请为' +
          hrName() +
          '设计一节主题班会课方案。主题：' +
          v.theme +
          '；时长：' +
          v.dur +
          '；形式以' +
          v.form +
          '为主。\n内容：活动目标、课前准备（含学生分工，可以安排班干部）、活动流程（每个环节写时间、做法和主持词要点）、互动环节设计、班主任总结发言（300 字左右）、课后延伸。',
        ctx: v.useClass ? [hrClassContext()] : [],
      };
    },
  },
  {
    id: 'hr-comments',
    cat: 'hr',
    hr: 1,
    rec: 1,
    color: HR_RED,
    ico: '评',
    title: '期末评语（批量）',
    desc: '读取每位同学的档案、各科成绩、考勤和成长记录，逐个写班主任评语',
    batch: true,
    fields: [
      ['students', 'students', '选择学生'],
      ['style', 'select', '风格', ['温暖鼓励', '客观中肯', '文艺诗意']],
      ['len', 'select', '字数', ['120 字左右', '80 字左右', '180 字左右']],
      ['person', 'select', '人称', ['第二人称「你」', '第三人称「该生」']],
    ],
  },
  {
    id: 'hr-parent',
    cat: 'hr',
    hr: 1,
    rec: 1,
    color: HR_AMBER,
    ico: '谈',
    title: '家长沟通（班主任）',
    desc: '结合孩子的各科成绩、在校表现和考勤，写给家长的微信消息或沟通提纲',
    fields: [
      ['student', 'hrstudent', '学生', '', '', 1],
      [
        'reason',
        'select',
        '沟通事由',
        ['成绩波动', '行为习惯', '人际关系', '情绪与身体', '考勤问题', '作业问题', '表扬进步', '其他'],
      ],
      ['detail', 'textarea', '具体情况', '', '选填：比如最近两周迟到 3 次，上课容易犯困'],
      ['channel', 'select', '沟通方式', ['微信消息', '电话沟通提纲', '面谈提纲']],
    ],
    build: function (v) {
      var s = stuById(v.student);
      return {
        title: stuNm(s) + ' · 家长沟通',
        show:
          '帮我给' +
          stuNm(s) +
          '的家长写' +
          v.channel +
          '，事由：' +
          v.reason +
          (v.detail ? '（' + v.detail + '）' : ''),
        prompt:
          '我是这位同学的班主任，请帮我准备和家长的沟通内容，形式：' +
          v.channel +
          '；事由：' +
          v.reason +
          '。' +
          (v.detail ? '具体情况：' + v.detail + '。' : '') +
          '\n要求：先肯定孩子的优点，再用事实具体说明情况（可以结合各科成绩、考勤、在校表现），提出 2–3 条家校可以一起做的具体办法，语气尊重、不指责家长。微信消息控制在 250 字以内；提纲要分点，并预判家长可能的回应。',
        ctx: [hrStudentContext(s)],
        sid: s.id,
      };
    },
  },
  {
    id: 'talk',
    cat: 'hr',
    hr: 1,
    color: HR_RED,
    ico: '心',
    title: '谈心谈话提纲',
    desc: '为一次个别谈话做准备：开场、倾听、引导与约定',
    fields: [
      ['student', 'hrstudent', '学生', '', '', 1],
      ['topic', 'textarea', '谈话话题', '', '如：最近和同学闹矛盾，情绪低落'],
    ],
    build: function (v) {
      var s = stuById(v.student);
      return {
        title: stuNm(s) + ' · 谈话提纲',
        show: '帮我准备和' + stuNm(s) + '的谈心谈话' + (v.topic ? '：' + v.topic : ''),
        prompt:
          '请帮我准备一次与这位同学的个别谈心谈话。话题：' +
          (v.topic || '近期状态') +
          '。\n给出：谈话目标、合适的时间地点、开场白（2 种）、倾听与提问清单（开放式问题）、可能的情况与应对、最后的小约定和后续跟进方式。语气要像一位信任孩子的班主任。',
        ctx: [hrStudentContext(s)],
        sid: s.id,
      };
    },
  },
  {
    id: 'hr-notice',
    cat: 'hr',
    hr: 1,
    color: HR_AMBER,
    ico: '通',
    title: '家长群通知',
    desc: '放假、活动、缴费等班级通知，清楚礼貌，要点不遗漏',
    fields: [
      ['matter', 'textarea', '通知事项', '', '如：周五下午秋游，需要带午餐和水，回执周四前交', 1],
      ['when', 'text', '时间', ''],
      ['need', 'textarea', '需要家长配合的事', '', '选填'],
    ],
    build: function (v) {
      return {
        title: '家长群通知',
        show: '帮我写一条家长群通知：' + v.matter,
        prompt:
          '请以班主任的身份写一条发在' +
          hrName() +
          '家长微信群里的通知。事项：' +
          v.matter +
          '；时间：' +
          (v.when || '见事项') +
          '；需要家长配合：' +
          (v.need || '无') +
          '。\n要求：开头称呼「各位家长」，分点写清时间、地点、要求，语气礼貌简洁，300 字以内，结尾请家长收到回复。再额外给一个 100 字以内的精简版。',
      };
    },
  },
  {
    id: 'pmeeting',
    cat: 'hr',
    hr: 1,
    color: HR_AMBER,
    ico: '会',
    title: '家长会发言稿',
    desc: '结合本班全科考试数据，写班主任家长会发言',
    fields: [
      ['exam', 'hrexam0', '结合哪次考试'],
      ['mins', 'select', '发言时长', ['15 分钟', '10 分钟', '20 分钟']],
      ['focus', 'textarea', '想强调的事', '', '选填：比如手机管理、作息、期末复习安排'],
    ],
    build: function (v) {
      var ex = v.exam ? examById(v.exam) : null;
      return {
        title: '家长会发言稿',
        show:
          '帮我写家长会发言稿（' +
          v.mins +
          '）' +
          (ex ? '，结合' + ex.name : '') +
          (v.focus ? '，重点：' + v.focus : ''),
        prompt:
          '请写一份班主任家长会发言稿，时长约' +
          v.mins +
          '（按每分钟 200 字估算）。结构：问候与感谢、班级近况、考试情况分析（整体与各科，只说群体数据，不点名批评）、表扬进步（可以点名表扬）、存在的问题、家校配合建议（具体可执行）、结束语。' +
          (v.focus ? '\n重点强调：' + v.focus : ''),
        ctx: [hrClassContext()].concat(ex ? [hrExamContext(ex, hrPrev(ex))] : []),
      };
    },
  },
  {
    id: 'hr-report',
    cat: 'hr',
    hr: 1,
    color: HR_RED,
    ico: '析',
    title: '全科成绩分析',
    desc: '本班整体、各科强弱、进退步和多科不及格名单，附班主任和各科老师的下一步措施',
    fields: [
      ['exam', 'hrexam', '分析哪次考试'],
      ['cmp', 'hrexam0', '对比考试'],
    ],
    build: function (v) {
      var ex = examById(v.exam),
        cx = v.cmp ? examById(v.cmp) : null;
      return {
        title: ex.name + ' · 全科成绩分析',
        show: '帮我写「' + ex.name + '」' + hrName() + '的全科成绩分析' + (cx ? '，对比' + cx.name : ''),
        prompt:
          '请根据考试数据写一份班级全科成绩分析报告（班主任用）。结构：一、总体情况（用表格列出关键指标）；二、各科分析（优势学科与薄弱学科，和上次比的变化）；三、学生层面（进步、退步、两科以上不及格的同学，给出关注建议，不要逐个点评）；四、原因分析（可能的原因，标注需要老师核实）；五、下一步措施（班主任做什么、建议各科老师做什么、需要家长配合什么）。',
        ctx: [hrExamContext(ex, cx)],
      };
    },
  },
  {
    id: 'activity',
    cat: 'hr',
    hr: 1,
    color: HR_TEAL,
    ico: '策',
    title: '活动策划',
    desc: '班级活动策划书，含分工、流程、预算与安全预案',
    fields: [
      ['name', 'text', '活动名称', '', '如：秋季班级趣味运动会', 1],
      ['when', 'text', '时间地点', '', '如：11 月 15 日下午，学校操场'],
      [
        'people',
        'text',
        '参与人数',
        function () {
          var c = hrCls();
          return c ? '全班 ' + c.students.length + ' 人' : '';
        },
      ],
      ['budget', 'text', '预算', '', '选填'],
    ],
    build: function (v) {
      return {
        title: v.name + ' · 策划书',
        show: '帮我写一份活动策划：' + v.name + (v.when ? '（' + v.when + '）' : ''),
        prompt:
          '请为「' +
          v.name +
          '」写一份班级活动策划书。时间地点：' +
          (v.when || '待定') +
          '；参与：' +
          (v.people || '全班') +
          '；预算：' +
          (v.budget || '尽量节省') +
          '。\n包括：活动目的、活动内容与流程（时间表）、人员分工（可以安排班干部）、物资与预算清单、安全预案、宣传与总结方式。',
        ctx: [hrClassContext()],
      };
    },
  },
  {
    id: 'birthday',
    cat: 'hr',
    hr: 1,
    color: HR_RED,
    ico: '生',
    title: '生日祝福',
    desc: '给过生日的同学写一段专属祝福，发在班级群或写在贺卡上',
    fields: [
      ['student', 'hrstudent', '学生', '', '', 1],
      ['style', 'select', '风格', ['温暖', '幽默', '诗意']],
    ],
    build: function (v) {
      var s = stuById(v.student);
      return {
        title: stuNm(s) + ' · 生日祝福',
        show: '帮我给' + stuNm(s) + '写一段生日祝福（' + v.style + '）',
        prompt:
          '这位同学快过生日了，请以班主任的口吻写 3 段不同的生日祝福（' +
          v.style +
          '风格），每段 60 字以内，结合 TA 的特点，不要提成绩排名。',
        ctx: [hrStudentContext(s)],
        sid: s.id,
      };
    },
  },
  {
    id: 'hr-summary',
    cat: 'hr',
    hr: 1,
    color: HR_TEAL,
    ico: '总',
    title: '班主任工作总结 / 计划',
    desc: '根据本学期班级数据，写班主任工作总结或下学期计划',
    fields: [
      ['kind', 'select', '类型', ['学期班主任工作总结', '月度工作总结', '下学期班主任工作计划']],
      ['focus', 'textarea', '想重点写的工作', '', '选填：比如这学期重点抓了作业习惯和家校沟通'],
    ],
    build: function (v) {
      var lat = hrLatest();
      return {
        title: hrName() + ' · ' + v.kind,
        show: '帮我写一份' + v.kind + (v.focus ? '，重点：' + v.focus : ''),
        prompt:
          '请根据下面的班级数据写一份' +
          v.kind +
          '，1500 字左右。结构：班级基本情况、主要工作与成效（班风学风、学业、德育与活动、家校沟通、安全）、存在的问题、下一步措施。数据要引用得具体，但不要罗列学生全名排名。谈心谈话、家访的次数和成果用【本学期的工作记录】里的数字。' +
          (v.focus ? '\n老师希望重点写：' + v.focus : ''),
        kb: { w: 1, dt: /计划/.test(v.kind) ? 'plan' : 'sum' },
        ctx: [hrClassContext()]
          .concat(lat ? [hrExamContext(lat, hrPrev(lat))] : [])
          .concat([kwTermContext()]),
      };
    },
  },
  {
    id: 'hr-comment1',
    cat: 'hidden',
    hr: 1,
    color: HR_RED,
    ico: '评',
    title: '班主任评语',
    desc: '',
    fields: [
      ['student', 'hrstudent', '学生', '', '', 1],
      ['style', 'select', '风格', ['温暖鼓励', '客观中肯', '文艺诗意']],
      ['len', 'select', '字数', ['120 字左右', '80 字左右', '180 字左右']],
      ['person', 'select', '人称', ['第二人称「你」', '第三人称「该生」']],
    ],
    build: function (v) {
      var s = stuById(v.student);
      return {
        title: stuNm(s) + ' · 班主任评语',
        show: '帮我给' + stuNm(s) + '写一段期末评语（' + v.style + '，' + v.len + '）',
        prompt: hrCommentPrompt(v),
        ctx: [hrStudentContext(s)],
        sid: s.id,
        saveAs: 'comment',
      };
    },
  },
  {
    id: 'hr-parent-batch',
    cat: 'hidden',
    hr: 1,
    color: HR_AMBER,
    ico: '谈',
    title: '退步同学家长沟通（全科）',
    desc: '',
    batch: true,
    fields: [
      ['exam', 'hrexam', '考试'],
      ['cmp', 'hrexam0', '和哪次考试比'],
      ['channel', 'select', '沟通方式', ['微信消息', '电话沟通提纲']],
    ],
  },
);
var HR_BATCH = {
  'hr-comments': function (v) {
    return (v.students || []).filter(stuById).map(function (sid) {
      var s = stuById(sid);
      return { sid: sid, prompt: Mask.apply(hrStudentContext(s) + '\n【任务】\n' + hrCommentPrompt(v)) };
    });
  },
  'hr-parent-batch': function (v) {
    var ex = examById(v.exam),
      pe = v.cmp ? examById(v.cmp) : ex ? hrPrev(ex) : null;
    if (!ex || !pe || pe === ex) return [];
    var a = hrRank(ex),
      b = hrRank(pe),
      out = [];
    a.rows.forEach(function (r) {
      var y = b.m[r.sid];
      if (!y || y.rank - r.rank > -5) return;
      var s = stuById(r.sid);
      out.push({
        sid: s.id,
        prompt: Mask.apply(
          hrStudentContext(s) +
            '\n【任务】\n我是这位同学的班主任。TA 在「' +
            ex.name +
            '」中，全科总分的班级名次比「' +
            pe.name +
            '」退步了 ' +
            (r.rank - y.rank) +
            ' 名。请写一条给家长的' +
            v.channel +
            '：先肯定孩子的优点，再客观说明变化（不要直接说名次，用各科得分变化、作业和在校表现来描述），提出 2 条家里能配合的具体办法，语气尊重温和，250 字以内。只输出正文。',
        ),
      });
    });
    return out;
  },
};
/* 模板表单里的班主任专用字段：只列班主任班的学生 / 全科考试 */
function hrFieldHTML(type, key, lab, pre) {
  if (type === 'hrstudent') {
    var hc = hrCls();
    return (
      '<div class="field">' +
      lab +
      '<select class="form-select" data-f="' +
      key +
      '">' +
      (hc
        ? studentsOf(hc.id)
            .map(function (s) {
              return (
                '<option value="' +
                s.id +
                '"' +
                (pre.sid === s.id ? ' selected' : '') +
                '>' +
                esc(s.no + ' ' + s.name) +
                '</option>'
              );
            })
            .join('')
        : '') +
      '</select></div>'
    );
  }
  var hx = hrFullExams().filter(hrMulti).reverse();
  if (!hx.length)
    return (
      '<div class="field">' +
      lab +
      '<div class="muted wb-text-sm">还没有录入全科成绩的考试</div><input type="hidden" data-f="' +
      key +
      '" value=""></div>'
    );
  var base = examById(pre.exam);
  if (!base || !isHrFull(base)) base = hx[0];
  var sel =
    type === 'hrexam' || key !== 'cmp'
      ? base.id
      : pre.cmp !== null && pre.cmp !== undefined
        ? pre.cmp
        : hrPrev(base)
          ? hrPrev(base).id
          : '';
  return (
    '<div class="field">' +
    lab +
    '<select class="form-select" data-f="' +
    key +
    '">' +
    (type === 'hrexam0'
      ? '<option value="">' + (key === 'cmp' ? '不对比' : '不结合考试') + '</option>'
      : '') +
    hx
      .map(function (e) {
        return (
          '<option value="' + e.id + '"' + (sel === e.id ? ' selected' : '') + '>' + esc(e.name) + '</option>'
        );
      })
      .join('') +
    '</select></div>'
  );
}

export { startChat, mdToHtml, exportWord, hrStudentContext, hrClassContext, chatById, AIP, renderThread };
