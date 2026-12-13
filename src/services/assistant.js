import { S, save } from '../stores/session.js';
import {
  allStudents,
  studentsByNo,
  stuNm,
  weekNo,
  clsById,
  addDays,
  stuById,
  clsOfStu,
  pointsOf,
  curCls,
} from '../stores/classes.js';
import { pad2, fmtNum, pct, todayStr, avg, round1 } from '../utils/common.js';
import { hrCls, isHrStu } from '../stores/homeroom.js';
import {
  weeklyCount,
  progOf,
  paceOf,
  latestExam,
  exStats,
  clsRankIn,
  multiPart,
  hwOf,
  hwCount,
  stuTrend,
  exFull,
  hwStatsStu,
  rankInfo,
  thrLine,
  examById,
  prevExam,
} from '../stores/teaching.js';
import { kwTermContext } from '../stores/handbook.js';
/* =========================================================
   AI 教学助理 · 多家接口、流式输出、模板、隐私脱敏、批量评语、无 API 复制提示词
   ========================================================= */
var AI_PRESETS = [
  {
    id: 'deepseek',
    name: 'DeepSeek',
    base: 'https://api.deepseek.com',
    model: 'deepseek-flash',
    site: 'platform.deepseek.com',
    hint: '需要更强的推理可以把模型改成 deepseek-v4-pro',
  },
  {
    id: 'qwen',
    name: '通义千问（阿里云百炼）',
    base: 'https://dashscope.aliyuncs.com/compatible-mode/v1',
    model: 'qwen-plus',
    vmodel: 'qwen3-vl-plus',
    site: 'bailian.console.aliyun.com',
  },
  {
    id: 'kimi',
    name: 'Kimi（月之暗面）',
    base: 'https://api.moonshot.cn/v1',
    model: 'kimi-k3',
    site: 'platform.moonshot.cn',
  },
  {
    id: 'glm',
    name: '智谱 GLM',
    base: 'https://open.bigmodel.cn/api/paas/v4',
    model: 'glm-4-flash',
    vmodel: 'glm-4.6v-flash',
    site: 'open.bigmodel.cn',
    hint: 'glm-4-flash 是免费模型，也可以换成控制台里的其他模型',
  },
  {
    id: 'doubao',
    name: '豆包（火山方舟）',
    base: 'https://ark.cn-beijing.volces.com/api/v3',
    model: 'doubao-seed-evolving',
    site: 'console.volcengine.com/ark',
    hint: 'doubao-seed-evolving 会自动指向最新的豆包 Seed 模型，能看图，拍照批改不用另配识图模型；也可以填控制台里别的模型 ID 或推理接入点 ID。模型要先在方舟控制台开通',
  },
  {
    id: 'silicon',
    name: '硅基流动',
    base: 'https://api.siliconflow.cn/v1',
    model: 'deepseek-ai/DeepSeek-V3',
    site: 'cloud.siliconflow.cn',
  },
  {
    id: 'openai',
    name: 'OpenAI',
    base: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    site: 'platform.openai.com',
  },
  {
    id: 'claude',
    name: 'Claude（Anthropic）',
    base: 'https://api.anthropic.com/v1',
    model: 'claude-sonnet-5-5',
    site: 'console.anthropic.com',
  },
  {
    id: 'ollama',
    name: 'Ollama 本地模型',
    base: 'http://localhost:11434/v1',
    model: 'qwen2.5:7b',
    vmodel: 'qwen2.5vl:7b',
    site: 'ollama.com',
    hint: '本地运行无需 Key；需设置环境变量 OLLAMA_ORIGINS=* 允许网页访问',
  },
  {
    id: 'custom',
    name: '自定义（OpenAI 兼容接口）',
    base: '',
    model: '',
    site: '',
    hint: '任何兼容 /chat/completions 的服务都可以，比如 one-api、new-api 中转',
  },
];
function presetOf(id) {
  for (var i = 0; i < AI_PRESETS.length; i++) if (AI_PRESETS[i].id === id) return AI_PRESETS[i];
  return AI_PRESETS[AI_PRESETS.length - 1];
}

/* 火山方舟这类平台，模型要先在控制台「开通」才能调；「没开通」和「模型名不对」它都报 404，分开说清楚。
   认得出来就返回一句人话，认不出来返回空（照原来的办法按状态码说） */
function aiErrHint(text) {
  var t = String(text || ''),
    m = t.match(/not activated the model\s+([\w.\-:\/]+?)\.?(\s|$)/i);
  if (m || /ModelNotOpen/i.test(t))
    return (
      '这个模型还没开通' + (m ? '：' + m[1] : '') + '。到火山方舟控制台的「开通管理」里开通它，再回来试。'
    );
  if (/InvalidEndpointOrModel|does not exist or you do not have access/i.test(t))
    return '模型名不对，或者这个模型已经下线了。到服务商控制台的模型列表里核对一下模型名。';
  if (/AccountOverdue|Arrearage|InsufficientBalance|insufficient[ _]?(balance|quota)/i.test(t))
    return '账户余额不足或者欠费了，到服务商后台看看。';
  return '';
}
function tempOf(a) {
  var t = parseFloat(a.temp);
  return isNaN(t) ? 0.7 : Math.max(0, Math.min(1.5, t));
}
var AIC = {
  ready: function () {
    var a = S.settings.ai;
    return !!(a.base && a.model && (a.key || /localhost|127\.0\.0\.1/.test(a.base)));
  },
  isClaude: function () {
    var a = S.settings.ai;
    return a.provider === 'claude' || /anthropic\.com/.test(a.base);
  },
  label: function () {
    var a = S.settings.ai;
    return presetOf(a.provider).name.replace(/（.*）/, '') + ' · ' + (a.model || '未填模型');
  },
  /* temp：这次调用的温度（批改、识别用低温度更稳）；info：回填 finish（结束原因）、reasoning（思考过程字数） */
  stream: function (messages, onDelta, signal, maxTokens, model, temp, info) {
    info = info || {};
    var a = S.settings.ai,
      base = String(a.base || '').replace(/\/+$/, '');
    var req, url;
    if (AIC.isClaude()) {
      var sys = messages
        .filter(function (m) {
          return m.role === 'system';
        })
        .map(function (m) {
          return m.content;
        })
        .join('\n\n');
      url = base + '/messages';
      req = {
        method: 'POST',
        signal: signal,
        headers: {
          'content-type': 'application/json',
          'x-api-key': a.key,
          'anthropic-version': '2023-06-01',
          'anthropic-dangerous-direct-browser-access': 'true',
        },
        body: JSON.stringify({
          model: model || a.model,
          max_tokens: maxTokens || 4096,
          system: sys,
          stream: true,
          temperature: Math.min(1, temp != null ? temp : tempOf(a)),
          messages: messages.filter(function (m) {
            return m.role !== 'system';
          }),
        }),
      };
    } else {
      url = base + '/chat/completions';
      var hd = { 'Content-Type': 'application/json' };
      if (a.key) hd.Authorization = 'Bearer ' + a.key;
      var body = {
        model: model || a.model,
        messages: messages,
        stream: true,
        temperature: temp != null ? temp : tempOf(a),
      };
      if (maxTokens) body.max_tokens = maxTokens;
      if (info.think === false) {
        var nt = AIC.noThink();
        Object.keys(nt).forEach(function (k) {
          body[k] = nt[k];
          info.thinkSent = true;
        });
      }
      req = { method: 'POST', signal: signal, headers: hd, body: JSON.stringify(body) };
    }
    var full = '';
    function push(t) {
      if (t) {
        full += t;
        onDelta(t, full);
      }
    }
    return fetch(url, req)
      .then(function (res) {
        if (!res.ok)
          return res.text().then(function (t) {
            throw AIC.httpErr(res.status, t);
          });
        var ct = res.headers.get('content-type') || '';
        if (ct.indexOf('application/json') >= 0) {
          return res.json().then(function (j) {
            if (j.error) throw AIC.httpErr(400, JSON.stringify(j));
            var c0 = j.choices && j.choices[0],
              t = c0 && c0.message ? c0.message.content : j.content && j.content[0] ? j.content[0].text : '';
            if (c0) {
              info.finish = c0.finish_reason;
              if (c0.message && c0.message.reasoning_content)
                info.reasoning = c0.message.reasoning_content.length;
            }
            if (j.stop_reason === 'max_tokens') info.finish = 'length';
            push(t || '');
            return full;
          });
        }
        var reader = res.body.getReader(),
          dec = new TextDecoder('utf-8'),
          buf = '';
        function pump() {
          return reader.read().then(function (r) {
            if (r.done) return full;
            buf += dec.decode(r.value, { stream: true });
            var lines = buf.split('\n');
            buf = lines.pop();
            lines.forEach(function (ln) {
              ln = ln.trim();
              if (ln.indexOf('data:') !== 0) return;
              var p = ln.slice(5).trim();
              if (!p || p === '[DONE]') return;
              try {
                var j = JSON.parse(p);
                if (j.error) throw AIC.httpErr(400, JSON.stringify(j.error));
                if (j.type === 'content_block_delta' && j.delta) push(j.delta.text || '');
                else if (j.type === 'message_delta' && j.delta && j.delta.stop_reason === 'max_tokens')
                  info.finish = 'length';
                else if (j.choices && j.choices[0]) {
                  var c = j.choices[0],
                    dl = c.delta || {};
                  if (dl.reasoning_content || dl.reasoning) {
                    info.reasoning =
                      (info.reasoning || 0) + String(dl.reasoning_content || dl.reasoning).length;
                    if (info.onThink) info.onThink(info.reasoning);
                  }
                  var ct = dl.content;
                  if (Array.isArray(ct))
                    ct = ct
                      .map(function (x) {
                        return (x && x.text) || '';
                      })
                      .join('');
                  push(ct || '');
                  if (c.finish_reason) info.finish = c.finish_reason;
                }
              } catch (e) {
                if (e && e.isAI) throw e;
              }
            });
            return pump();
          });
        }
        return pump();
      })
      .catch(function (e) {
        if (e && e.isAI) throw e;
        if (e && e.name === 'AbortError') {
          var ab = new Error('已停止生成');
          ab.isAI = true;
          ab.abort = true;
          throw ab;
        }
        var ne = new Error(
          '连不上 AI 服务。常见原因：① 网络不通或地址填错；② 这家服务不允许网页直接调用（跨域限制）。可以换 DeepSeek、Kimi 等试试，或运行开源包里的 ai-proxy.js 做本地中转。',
        );
        ne.isAI = true;
        throw ne;
      });
  },
  /* 出题、批改、识别这类要输出 JSON 的活，关掉「深度思考」：
     DeepSeek、智谱等默认先想一大段，会把输出额度用光，结果被截断或者干脆是空的 */
  noThink: function () {
    var a = S.settings.ai,
      b = String(a.base || ''),
      pv = a.provider;
    if (AIC.ntBad) return {};
    if (
      /deepseek\.com|bigmodel\.cn|volces\.com|moonshot\./.test(b) ||
      ((pv === 'deepseek' || pv === 'glm' || pv === 'doubao' || pv === 'kimi') &&
        !/localhost|127\.0\.0\.1:(?!8787)/.test(b))
    )
      return { thinking: { type: 'disabled' } };
    if (/dashscope|aliyuncs\.com|siliconflow/.test(b) || pv === 'qwen' || pv === 'silicon')
      return { enable_thinking: false };
    return {};
  },
  /* 这家服务的「深度思考」能不能关：能关的，对话框旁边才给开关 */
  canThink: function () {
    for (var k in AIC.noThink()) return true;
    return false;
  },
  /* 带重试的调用：check 认不出结果、限流（429）、服务出错（5xx）、网络抖动都会自动再试；
     max_tokens 超过模型上限被拒时自动调小，回复被截断时自动调大，不认「关闭思考」参数的服务自动去掉再试 */
  ask: function (o) {
    var tries = o.tries || 3,
      k = 0,
      max = o.max,
      extra = 0,
      info0 = {};
    function stopped() {
      var ab = new Error('已停止生成');
      ab.isAI = true;
      ab.abort = true;
      return ab;
    }
    function once() {
      k++;
      var info = (info0 = { think: o.think, onThink: o.onThink });
      return AIC.stream(o.messages, o.onDelta || function () {}, o.signal, max, o.model, o.temp, info)
        .then(function (txt) {
          var v = o.check ? o.check(txt, info) : txt;
          if (v) return { txt: txt, val: v, info: info };
          var why = !String(txt || '').trim()
            ? info.reasoning
              ? '模型只输出了思考过程，没给出结果'
              : 'AI 没有回复内容'
            : info.finish === 'length'
              ? 'AI 的回复太长，被截断了'
              : 'AI 的回复格式不对：' + String(txt).slice(0, 60);
          var e = new Error(why);
          e.isAI = true;
          e.parse = true;
          e.txt = txt;
          e.cut = info.finish === 'length';
          throw e;
        })
        .catch(function (e) {
          if (e && e.abort) throw e;
          if (o.signal && o.signal.aborted) throw stopped();
          var st = e && e.status,
            em = (e && e.message) || '';
          if (
            st === 400 &&
            max > 2048 &&
            extra < 4 &&
            /max_tokens|max_new_tokens|max_completion|maximum|too large|exceed|range|超过|超出|最大|范围/i.test(
              em,
            )
          ) {
            extra++;
            max = max > 4096 ? 4096 : 2048;
            return once();
          }
          if (
            st === 400 &&
            info0.thinkSent &&
            extra < 4 &&
            /think|unrecogni|unknown|not support|unsupported|extra|invalid|参数/i.test(em)
          ) {
            extra++;
            AIC.ntBad = true;
            return once();
          }
          if (e.cut && max && max < 16000 && k < tries) {
            max = Math.min(16000, max * 2);
          }
          var retry = k < tries && (e.parse || st === 429 || st >= 500 || (!st && !e.abort));
          if (!retry) throw e;
          if (o.onRetry) o.onRetry(k, e);
          var wait = st === 429 ? 3000 * k : 1000 * k;
          return new Promise(function (r) {
            setTimeout(r, wait);
          }).then(function () {
            if (o.signal && o.signal.aborted) throw stopped();
            return once();
          });
        });
    }
    return once();
  },
  httpErr: function (status, text) {
    var msg = '',
      detail = '',
      known = aiErrHint(text);
    try {
      var j = JSON.parse(text);
      detail = (j.error && (j.error.message || j.error.msg)) || j.message || '';
    } catch (e) {
      detail = String(text || '').slice(0, 160);
    }
    if (known) {
      msg = known;
      detail = '';
    } else if (status === 401 || status === 403) msg = 'API Key 无效或没有权限，请到「设置 → AI 设置」检查。';
    else if (status === 404) msg = '接口地址或模型名不对，请检查 Base URL 和模型名称。';
    else if (status === 429) msg = '请求太频繁或额度用完了，稍后再试，或到服务商后台看看余额。';
    else if (status === 402) msg = '账户余额不足，请到服务商后台充值。';
    else if (status >= 500) msg = 'AI 服务暂时出错（' + status + '），稍后再试。';
    else msg = '请求被拒绝（' + status + '）。';
    var e = new Error(msg + (detail ? '\n服务返回：' + detail : ''));
    e.isAI = true;
    e.status = status;
    return e;
  },
};

/* ---------- 脱敏：学生姓名替换为占位符，结果回来再还原 ---------- */
var Mask = {
  // 每个学生分配一个固定编号（增删学生、改学号都不会变），保证历史对话里的编号始终对得上
  ensure: function () {
    var seq = S.settings.maskSeq || 0,
      changed = false;
    allStudents().forEach(function (s) {
      if (s.mk) seq = Math.max(seq, s.mk);
    });
    studentsByNo().forEach(function (s) {
      if (!s.mk) {
        s.mk = ++seq;
        changed = true;
      }
    });
    if (changed || S.settings.maskSeq !== seq) {
      S.settings.maskSeq = seq;
      save();
    }
  },
  code: function (s) {
    Mask.ensure();
    return '【学生' + pad2(s.mk) + '】';
  },
  // 重名的同学：资料里写的是「姓名（学号）」，按这个整体替换成各自的编号，两个人不会被当成一个人；
  // 单独出现的重名姓名（比如老师自己输入的）没法判断是谁，统一换成学号最小那位的编号，至少不会把真名发出去
  build: function () {
    Mask.ensure();
    var fwd = [],
      back = {},
      bare = {};
    studentsByNo().forEach(function (s) {
      var code = '【学生' + pad2(s.mk) + '】',
        lab = stuNm(s);
      fwd.push([lab, code]);
      back[pad2(s.mk)] = { name: s.name, label: lab, sid: s.id };
      if (lab !== s.name && !bare[s.name]) {
        bare[s.name] = 1;
        fwd.push([s.name, code]);
      }
    });
    fwd.sort(function (a, b) {
      return b[0].length - a[0].length;
    });
    return { fwd: fwd, back: back };
  },
  apply: function (t) {
    if (!S.settings.ai.mask || !t) return t;
    var m = Mask.build();
    m.fwd.forEach(function (p) {
      if (p[0]) t = t.split(p[0]).join(p[1]);
    });
    return t;
  },
  // sid：这段内容写的是哪位同学（单人评语、批量评语），TA 的编号还原成不带学号的姓名；其他重名同学还原成「姓名（学号）」
  restore: function (t, sid) {
    if (!t) return t;
    var b = Mask.build().back;
    return t.replace(/[【\[]学生(\d{1,3})[】\]]/g, function (all, n) {
      var x = b[pad2(+n)];
      return x ? (x.sid === sid ? x.name : x.label) : all;
    });
  },
};

/* ---------- 上下文：只把老师选中的资料发给 AI ---------- */
function sysPrompt() {
  var st = S.settings,
    t = st.teacher,
    subj = t.subject || '本学科';
  var hc = hrCls();
  return (
    '你是一名经验丰富、温和务实的中国中小学' +
    subj +
    '教学助理' +
    (hc ? '和班主任助理' : '') +
    '，熟悉' +
    subj +
    '课程标准、教材、命题和学情分析，也懂' +
    (hc ? '班级管理、德育活动' : '课堂管理') +
    '与家校沟通。\n' +
    '写作要求：\n1. 使用简体中文，具体、专业、能直接落地，避免空话套话和夸张表述；\n2. 用 Markdown 组织内容（标题、列表、必要时用表格），老师可以直接复制使用；\n' +
    '3. 只依据老师提供的信息，不编造具体事实、成绩、奖项或数据；信息不够时用「（可补充：……）」提示老师；\n' +
    '4. 涉及学生时以成长和鼓励为导向，不贴标签，不公开排名羞辱学生，注意保护隐私；\n' +
    '5. 资料里「【学生07】」这样的占位符代表某位学生，请原样保留，不要改写，也不要替换成其他名字。\n' +
    '当前老师：' +
    t.name +
    '，' +
    (st.school ? st.school + ' ' : '') +
    st.stage +
    (st.grade || '') +
    ' ' +
    subj +
    '任课老师' +
    (S.classes.length
      ? '，任教 ' +
        S.classes
          .map(function (c) {
            return c.name;
          })
          .join('、')
      : '') +
    (hc ? '，同时是 ' + hc.name + ' 的班主任' : '') +
    '。'
  );
}
function teacherContext() {
  var st = S.settings,
    h = '【任教概况】\n';
  h +=
    (st.school ? '学校：' + st.school + '；' : '') +
    '学段：' +
    st.stage +
    (st.grade ? '；年级：' + st.grade : '') +
    '；学科：' +
    (st.teacher.subject || '') +
    (st.term ? '；' + st.term : '') +
    (weekNo() ? '；当前第 ' + weekNo() + ' 周' : '') +
    '\n';
  h +=
    '任教班级：' +
    S.classes
      .map(function (c) {
        return c.name + ' ' + c.students.length + ' 人（每周 ' + weeklyCount(c.id, '正课') + ' 节）';
      })
      .join('；') +
    '\n';
  if (S.units.length)
    h +=
      '教学进度：' +
      S.classes
        .map(function (c) {
          var p = progOf(c.id),
            pc = paceOf(c.id);
          return (
            c.name +
            ' 已完成 ' +
            p.done +
            '/' +
            p.n +
            ' 个课题，当前「' +
            (p.cur ? p.cur.name : '全部完成') +
            '」' +
            (pc.diff !== null ? '（' + pc.t + '）' : '')
          );
        })
        .join('；') +
      '\n';
  return h;
}
function tagSummary(c) {
  var m = {};
  c.students.forEach(function (s) {
    (s.tags || []).forEach(function (t) {
      (m[t] = m[t] || []).push(stuNm(s));
    });
  });
  return Object.keys(m)
    .map(function (k) {
      return k + '：' + m[k].join('、');
    })
    .join('；');
}
function classContext(cid) {
  var c = clsById(cid);
  if (!c) return '';
  var n = c.students.length,
    boys = c.students.filter(function (s) {
      return s.gender !== 'F';
    }).length;
  var h =
    '【班级情况】' +
    c.name +
    '：' +
    n +
    ' 人（男 ' +
    boys +
    '，女 ' +
    (n - boys) +
    '）；每周 ' +
    weeklyCount(c.id, '正课') +
    ' 节' +
    (S.settings.teacher.subject || '') +
    '课\n';
  var tg = tagSummary(c);
  if (tg) h += '学生标签：' + tg + '\n';
  if (S.units.length) {
    var p = progOf(c.id),
      pc = paceOf(c.id);
    h +=
      '教学进度：已完成 ' +
      p.done +
      '/' +
      p.n +
      ' 个课题，上一个「' +
      (p.last ? p.last.name : '无') +
      '」，当前「' +
      (p.cur ? p.cur.name : '全部完成') +
      '」' +
      (pc.diff !== null ? '，按已上课时看' + pc.t : '') +
      '\n';
  }
  var lat = latestExam(c.id);
  if (lat) {
    var es = exStats(lat, c.id),
      cr = clsRankIn(lat, c.id);
    if (es.n) {
      h +=
        '最近考试：' +
        lat.name +
        '（' +
        lat.date +
        '），本班平均 ' +
        fmtNum(es.avg, 1) +
        '/' +
        es.full +
        '（得分率 ' +
        pct(es.rate) +
        '），及格率 ' +
        pct(es.pass) +
        '，优秀率 ' +
        pct(es.good) +
        '，低分率 ' +
        pct(es.low) +
        (lat.cids.length > 1
          ? '；平行班平均分 ' + fmtNum(exStats(lat).avg, 1) + '，本班第 ' + cr.r + '/' + cr.n
          : '') +
        '\n';
      if (multiPart(lat))
        h +=
          '分项得分率：' +
          es.parts
            .map(function (p) {
              return p.name + ' ' + pct(p.rate);
            })
            .join('、') +
          '\n';
    }
  }
  var hws = hwOf(c.id).filter(function (x) {
    return hwCount(x).checked && x.date >= addDays(todayStr(), -21);
  });
  if (hws.length) {
    var rate = avg(
        hws.map(function (x) {
          return hwCount(x).rate;
        }),
      ),
      miss = {};
    hwOf(c.id).forEach(function (x) {
      Object.keys(x.st).forEach(function (sid) {
        if (x.st[sid] === 'miss') miss[sid] = (miss[sid] || 0) + 1;
      });
    });
    var often = Object.keys(miss)
      .filter(function (k) {
        return miss[k] >= 2 && stuById(k);
      })
      .sort(function (a, b) {
        return miss[b] - miss[a];
      })
      .slice(0, 6);
    h +=
      '近 3 周作业：登记 ' +
      hws.length +
      ' 次，平均上交率 ' +
      pct(rate) +
      (often.length
        ? '；累计未交较多：' +
          often
            .map(function (k) {
              return stuNm(stuById(k)) + '（' + miss[k] + ' 次）';
            })
            .join('、')
        : '') +
      '\n';
  }
  var since = Date.now() - 30 * 86400000,
    pl = S.points.filter(function (p) {
      return p.cid === c.id && p.t >= since;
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
        .sort(function (a, b) {
          return o[b] - o[a];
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
  return h;
}
function studentContext(s) {
  var c = clsOfStu(s.id);
  var h =
    '【学生情况】姓名：' +
    stuNm(s) +
    '；性别：' +
    (s.gender === 'F' ? '女' : '男') +
    '；班级：' +
    c.name +
    ((s.tags || []).length ? '；标签：' + s.tags.join('、') : '') +
    '\n';
  if (s.note) h += '老师备注：' + s.note + '\n';
  var tr = stuTrend(s.id).filter(function (t) {
    return t.total !== null || t.absent;
  });
  if (tr.length) {
    h +=
      '成绩：' +
      tr
        .map(function (t) {
          return (
            t.ex.name +
            ' ' +
            (t.absent
              ? '缺考'
              : fmtNum(t.total, 1) +
                '/' +
                exFull(t.ex) +
                '（班内第 ' +
                t.crank +
                '/' +
                t.cn +
                ' 名，班均得分率 ' +
                pct(t.clsRate) +
                '）')
          );
        })
        .join('；') +
      '\n';
    var le = null;
    for (var i = tr.length - 1; i >= 0; i--)
      if (multiPart(tr[i].ex) && tr[i].total !== null) {
        le = tr[i].ex;
        break;
      }
    if (le) {
      var row = le.scores[s.id] || {},
        cs = exStats(le, c.id);
      h +=
        le.name +
        ' 分项：' +
        le.parts
          .map(function (p, j) {
            var v = row[p.name];
            return (
              p.name +
              ' ' +
              (typeof v === 'number' ? v : '—') +
              '/' +
              p.full +
              '（班均 ' +
              fmtNum(cs.parts[j].avg, 1) +
              '）'
            );
          })
          .join('、') +
        '\n';
    }
  }
  var hs = hwStatsStu(s.id);
  if (hs.n)
    h +=
      '作业：登记 ' +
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
  return h;
}
function examContext(ex, cx, cid) {
  var es = exStats(ex, cid || undefined);
  if (!es.n) return '【考试数据】' + ex.name + ' 还没有录入成绩\n';
  var full = es.full,
    scope = cid
      ? clsById(cid).name
      : ex.cids
          .map(function (c) {
            var k = clsById(c);
            return k ? k.name : '';
          })
          .join('、');
  var h =
    '【考试数据】' +
    ex.name +
    '（' +
    ex.date +
    '，' +
    (ex.type || '') +
    '），' +
    (S.settings.teacher.subject || '') +
    '，满分 ' +
    full +
    (multiPart(ex)
      ? '（' +
        ex.parts
          .map(function (p) {
            return p.name + ' ' + p.full;
          })
          .join('、') +
        '）'
      : '') +
    '；统计范围：' +
    scope +
    '，参考 ' +
    es.n +
    ' 人' +
    (es.absent ? '，缺考 ' + es.absent + ' 人' : '') +
    '\n';
  h +=
    '整体：平均 ' +
    fmtNum(es.avg, 1) +
    '（得分率 ' +
    pct(es.rate) +
    '），最高 ' +
    fmtNum(es.max, 1) +
    '，最低 ' +
    fmtNum(es.min, 1) +
    '，及格率 ' +
    pct(es.pass) +
    '，优秀率 ' +
    pct(es.good) +
    '，低分率 ' +
    pct(es.low) +
    '，标准差 ' +
    fmtNum(es.sd, 1) +
    '（及格线 ' +
    S.settings.thr.pass +
    '%，优秀线 ' +
    S.settings.thr.good +
    '%，低分线 ' +
    S.settings.thr.low +
    '%）\n';
  if (ex.cids.length > 1) {
    h +=
      '各班：\n' +
      ex.cids
        .map(function (c) {
          var k = clsById(c),
            s = exStats(ex, c),
            p = cx && cx.cids.indexOf(c) >= 0 ? exStats(cx, c) : null;
          return k && s.n
            ? '- ' +
                k.name +
                '：' +
                s.n +
                ' 人，平均 ' +
                fmtNum(s.avg, 1) +
                '，及格率 ' +
                pct(s.pass) +
                '，优秀率 ' +
                pct(s.good) +
                '，低分率 ' +
                pct(s.low) +
                (p && p.n
                  ? '，得分率较上次 ' +
                    (s.rate >= p.rate ? '+' : '') +
                    round1((s.rate - p.rate) * 100) +
                    ' 个百分点'
                  : '')
            : '';
        })
        .filter(Boolean)
        .join('\n') +
      '\n';
  }
  if (multiPart(ex)) {
    h +=
      '分项得分率：\n' +
      es.parts
        .map(function (p, i) {
          return (
            '- ' +
            p.name +
            '（' +
            p.full +
            ' 分）：' +
            (cid ? '' : '整体 ') +
            pct(p.rate) +
            '，零分 ' +
            p.zero +
            ' 人' +
            (!cid && ex.cids.length > 1
              ? '；' +
                ex.cids
                  .map(function (c) {
                    var k = clsById(c);
                    return k ? k.name + ' ' + pct(exStats(ex, c).parts[i].rate) : '';
                  })
                  .filter(Boolean)
                  .join('、')
              : '')
          );
        })
        .join('\n') +
      '\n';
  }
  if (cx) {
    var cs = exStats(cx, cid || undefined),
      pri = rankInfo(cx);
    if (cs.n) {
      h +=
        '与「' +
        cx.name +
        '」相比：平均得分率 ' +
        pct(cs.rate) +
        ' → ' +
        pct(es.rate) +
        '，及格率 ' +
        pct(cs.pass) +
        ' → ' +
        pct(es.pass) +
        '，优秀率 ' +
        pct(cs.good) +
        ' → ' +
        pct(es.good) +
        '\n';
      var mv = es.rows
        .map(function (r) {
          var y = pri.m[r.sid];
          return { s: stuById(r.sid), r: r, ch: y && y.cid === r.cid ? y.crank - r.crank : null };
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
        '班内名次进步 5 名以上：' +
        (up
          .map(function (x) {
            return stuNm(x.s) + '（↑' + x.ch + '）';
          })
          .join('、') || '无') +
        '\n';
      h +=
        '班内名次退步 5 名以上：' +
        (dn
          .map(function (x) {
            return stuNm(x.s) + '（↓' + -x.ch + '）';
          })
          .join('、') || '无') +
        '\n';
    }
  }
  var pl = thrLine(full, 'pass'),
    gl = thrLine(full, 'good'),
    band = full * 0.05;
  var np = es.rows.filter(function (r) {
      return r.total < pl && r.total >= pl - band;
    }),
    ng = es.rows.filter(function (r) {
      return r.total < gl && r.total >= gl - band;
    }),
    lw = es.rows.filter(function (r) {
      return r.total < thrLine(full, 'low');
    });
  h +=
    '及格临界（差 ' +
    fmtNum(band, 0) +
    ' 分以内）：' +
    (np
      .map(function (r) {
        return stuNm(stuById(r.sid)) + ' ' + r.total;
      })
      .join('、') || '无') +
    '\n';
  h +=
    '优秀临界（差 ' +
    fmtNum(band, 0) +
    ' 分以内）：' +
    (ng
      .map(function (r) {
        return stuNm(stuById(r.sid)) + ' ' + r.total;
      })
      .join('、') || '无') +
    '\n';
  h +=
    '低分：' +
    (lw
      .map(function (r) {
        return stuNm(stuById(r.sid)) + ' ' + r.total;
      })
      .join('、') || '无') +
    '\n';
  return h;
}

/* ---------- 模板 ---------- */
function curTopic() {
  var c = curCls();
  var p = c ? progOf(c.id) : null;
  return p && p.cur ? p.cur.name : '';
}
function lastTopic() {
  var c = curCls();
  var p = c ? progOf(c.id) : null;
  return p && p.last ? p.last.name : curTopic();
}
var TPL_CATS = [
  ['rec', '推荐'],
  ['teach', '教学备课'],
  ['eval', '测评分析'],
  ['home', '家校沟通'],
  ['grow', '学生评价'],
  ['research', '教研与总结'],
];
var TPLS = [
  {
    id: 'lesson',
    cat: 'teach',
    rec: 1,
    color: '#2f7ff0',
    ico: '教',
    title: '备课教案',
    desc: '输入课题，生成教学目标、重难点、教学过程、板书和分层作业，可参考班级学情',
    fields: [
      ['topic', 'text', '课题', curTopic, '如：14.2 乘法公式（第 1 课时）', 1],
      ['hours', 'select', '课时', ['1 课时（45 分钟）', '2 课时', '复习课', '公开课']],
      ['cls', 'class', '参考哪个班的学情'],
      ['useCls', 'check', '把这个班的进度、成绩、作业情况一起发给 AI（已隐去姓名）', true],
      ['extra', 'textarea', '其他要求', '', '选填：比如要有小组合作环节，或者用某个生活情境导入'],
    ],
    build: function (v) {
      return {
        title: v.topic + ' · 教案',
        show: '帮我写一份教案：《' + v.topic + '》，' + v.hours + (v.extra ? '\n要求：' + v.extra : ''),
        prompt:
          '请为' +
          S.settings.stage +
          (S.settings.grade || '') +
          (S.settings.teacher.subject || '') +
          '《' +
          v.topic +
          '》写一份完整教案（' +
          v.hours +
          '）。\n结构：一、教材与学情分析；二、教学目标（核心素养导向）；三、教学重难点；四、教学准备；五、教学过程（导入、新授、练习、小结、作业，每个环节写清时间、教师活动、学生活动和设计意图，用表格呈现）；六、板书设计；七、分层作业（基础、提高、拓展）；八、课后反思提示。' +
          (v.extra ? '\n老师的要求：' + v.extra : ''),
        ctx: v.useCls && v.cls ? [classContext(v.cls)] : [],
      };
    },
  },
  {
    id: 'ppt',
    cat: 'teach',
    color: '#2f7ff0',
    ico: '课',
    title: '课件大纲',
    desc: '按页列出课件结构、每页要点、互动设计和配图建议',
    fields: [
      ['topic', 'text', '课题', curTopic, '如：14.2 乘法公式', 1],
      ['pages', 'select', '页数', ['12 页左右', '8 页左右', '16 页左右', '20 页左右']],
    ],
    build: function (v) {
      return {
        title: v.topic + ' · 课件大纲',
        show: '帮我设计《' + v.topic + '》的课件大纲，' + v.pages,
        prompt:
          '请为' +
          S.settings.stage +
          (S.settings.teacher.subject || '') +
          '《' +
          v.topic +
          '》设计课件大纲，' +
          v.pages +
          '。每页写：页标题、要点（不超过 4 条）、互动或提问设计、配图建议。最后给出 3 条讲课节奏提醒。',
      };
    },
  },
  {
    id: 'homework',
    cat: 'teach',
    rec: 1,
    color: '#2f7ff0',
    ico: '练',
    title: '分层作业',
    desc: '基础、提高、拓展三层作业，附参考答案、讲评要点和适合的学生',
    fields: [
      ['topic', 'text', '知识点', curTopic, '如：平方差公式与完全平方公式', 1],
      ['count', 'select', '每层题量', ['3 题', '5 题', '2 题']],
      ['mins', 'select', '预计完成时间', ['20 分钟', '30 分钟', '15 分钟', '40 分钟']],
    ],
    build: function (v) {
      return {
        title: v.topic + ' · 分层作业',
        show: '帮我出「' + v.topic + '」的分层作业，每层 ' + v.count + '，' + v.mins,
        prompt:
          '请为' +
          S.settings.stage +
          (S.settings.grade || '') +
          (S.settings.teacher.subject || '') +
          '「' +
          v.topic +
          '」设计分层作业：基础层、提高层、拓展层各 ' +
          v.count +
          '，整体完成时间约 ' +
          v.mins +
          '，题目贴近生活、难度梯度清晰，符合「双减」要求。每层后面给出参考答案和简短讲评要点，最后说明每层适合哪类同学、怎么安排。',
      };
    },
  },
  {
    id: 'shuoke',
    cat: 'teach',
    color: '#2f7ff0',
    ico: '说',
    title: '说课稿',
    desc: '说教材、说学情、说教法学法、说教学过程、说板书，适合教研和比赛',
    fields: [
      ['topic', 'text', '课题', curTopic, '', 1],
      ['mins', 'select', '时长', ['10 分钟', '15 分钟', '20 分钟']],
    ],
    build: function (v) {
      return {
        title: v.topic + ' · 说课稿',
        show: '帮我写《' + v.topic + '》的说课稿（' + v.mins + '）',
        prompt:
          '请为' +
          S.settings.stage +
          (S.settings.teacher.subject || '') +
          '《' +
          v.topic +
          '》写一份说课稿，时长约 ' +
          v.mins +
          '（按每分钟 200 字估算）。结构：说教材、说学情、说教学目标与重难点、说教法学法、说教学过程（突出设计意图）、说板书、说评价与反思。语言口语化，便于现场讲。',
      };
    },
  },
  {
    id: 'review',
    cat: 'teach',
    rec: 1,
    color: '#2f7ff0',
    ico: '复',
    title: '单元复习课',
    desc: '知识结构梳理、典型例题、易错点和分层练习，可结合上次考试的薄弱项',
    fields: [
      ['topic', 'text', '复习范围', '', '如：第十三章 轴对称', 1],
      ['exam', 'exam0', '参考哪次考试的得分情况'],
      ['cls', 'class0', '针对哪个班'],
    ],
    build: function (v) {
      var ex = v.exam ? examById(v.exam) : null;
      return {
        title: v.topic + ' · 复习课',
        show: '帮我设计「' + v.topic + '」的复习课' + (ex ? '，参考' + ex.name : ''),
        prompt:
          '请设计一节「' +
          v.topic +
          '」单元复习课。包括：知识结构图（用多级列表表示）、核心方法归纳、3–4 道典型例题（含思路点拨）、学生常见易错点及纠正办法、课堂分层练习和课后巩固作业。' +
          (ex ? '\n请结合考试数据里得分率偏低的题型和临界生情况，调整复习重点。' : ''),
        ctx: ex ? [examContext(ex, null, v.cls)] : [],
      };
    },
  },
  {
    id: 'report',
    cat: 'eval',
    rec: 1,
    color: '#e5483b',
    ico: '析',
    title: '试卷分析报告',
    desc: '整体情况、平行班对比、分项得分率、学生分层和下一步教学措施',
    fields: [
      ['exam', 'exam', '分析哪次考试'],
      ['cmp', 'exam0', '对比考试'],
      ['cls', 'class0', '统计范围'],
    ],
    build: function (v) {
      var ex = examById(v.exam),
        cx = v.cmp ? examById(v.cmp) : null;
      return {
        title: ex.name + ' · 试卷分析',
        show:
          '帮我写「' +
          ex.name +
          '」的' +
          (S.settings.teacher.subject || '') +
          '试卷分析' +
          (v.cls ? '（' + clsById(v.cls).name + '）' : '') +
          (cx ? '，对比' + cx.name : ''),
        prompt:
          '请根据考试数据写一份' +
          (S.settings.teacher.subject || '') +
          '学科试卷分析报告，用于教研组质量分析。结构：一、考试基本情况（用表格列出关键指标' +
          (v.cls ? '' : '，含各班对比') +
          '）；二、试题与得分分析（按分项/题型说明得分率高低，推测失分原因，标注需要老师核实的推断）；三、学生层面分析（优秀、临界、低分三类学生的特点与人数，不要逐个点评学生）；四、教学反思（哪些知识和能力没落实）；五、下一步措施（课堂教学、作业设计、分层辅导，写成可执行的清单）。',
        ctx: [examContext(ex, cx, v.cls)],
      };
    },
  },
  {
    id: 'jiangping',
    cat: 'eval',
    rec: 1,
    color: '#e5483b',
    ico: '讲',
    title: '试卷讲评课',
    desc: '按得分率安排讲评顺序，设计错因分析、变式训练和订正要求',
    fields: [
      ['exam', 'exam', '讲评哪次考试'],
      ['cls', 'class0', '给哪个班讲'],
      [
        'wrong',
        'textarea',
        '典型错题（选填）',
        '',
        '可以写几道题号和学生常见错法，比如：第 18 题，很多人漏掉 a≠0 的条件',
      ],
    ],
    build: function (v) {
      var ex = examById(v.exam);
      return {
        title: ex.name + ' · 讲评课',
        show: '帮我设计「' + ex.name + '」的试卷讲评课' + (v.cls ? '（' + clsById(v.cls).name + '）' : ''),
        prompt:
          '请设计一节试卷讲评课（45 分钟）。要求：先用 3 分钟反馈整体情况（只说群体数据，不公开排名），按得分率从低到高确定讲评重点；对重点题型做错因分类（审题、概念、计算、表达等）；每类配 1–2 道变式练习；安排学生互讲或小组订正环节；最后给出订正要求和课后巩固练习。' +
          (v.wrong ? '\n老师提供的典型错题：' + v.wrong : ''),
        ctx: [examContext(ex, null, v.cls)],
      };
    },
  },
  {
    id: 'fudao',
    cat: 'eval',
    rec: 1,
    color: '#e5483b',
    ico: '辅',
    title: '临界生辅导计划',
    desc: '按考试数据找出临界生、低分学生，生成分组辅导安排和每周跟进表',
    fields: [
      ['exam', 'exam', '依据哪次考试'],
      ['cls', 'class', '哪个班'],
      ['focus', 'select', '重点对象', ['及格临界生', '优秀临界生', '低分学生', '三类都要']],
      ['weeks', 'select', '计划周期', ['4 周', '2 周', '6 周', '到期末']],
    ],
    build: function (v) {
      var ex = examById(v.exam),
        c = clsById(v.cls);
      return {
        title: c.name + ' · 辅导计划',
        show: '帮我做' + c.name + '的' + v.focus + '辅导计划（' + v.weeks + '），依据' + ex.name,
        prompt:
          '请根据考试数据，为这个班制定一份' +
          v.weeks +
          '的' +
          (S.settings.teacher.subject || '') +
          '分层辅导计划，重点对象：' +
          v.focus +
          '。\n包括：辅导对象名单与分组（按薄弱点分，不按名次分）、每组的目标分数和关键知识点、每周安排（利用课后服务、早读、作业面批等现有时间，用表格）、作业和练习怎么分层、如何跟踪效果（小测频率和记录方式）、需要家长配合的一两件事。',
        ctx: [examContext(ex, null, c.id), classContext(c.id)],
      };
    },
  },
  {
    id: 'parent',
    cat: 'home',
    rec: 1,
    color: '#f2a71b',
    ico: '谈',
    title: '家长沟通',
    desc: '针对某位同学本学科的情况，写给家长的微信消息或通话提纲',
    fields: [
      ['student', 'student', '学生', '', '', 1],
      ['reason', 'select', '沟通事由', ['成绩波动', '作业问题', '课堂表现', '学习方法', '表扬进步', '其他']],
      ['detail', 'textarea', '具体情况', '', '选填：比如最近三次作业没交，上课容易走神'],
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
          '我是这位同学的' +
          (S.settings.teacher.subject || '') +
          '老师' +
          (isHrStu(s.id) ? '（也是 TA 的班主任，这次主要谈本学科）' : '（不是班主任）') +
          '，请帮我准备和家长的沟通内容，形式：' +
          v.channel +
          '；事由：' +
          v.reason +
          '。' +
          (v.detail ? '具体情况：' + v.detail + '。' : '') +
          '\n要求：先肯定孩子的优点，再用事实具体说明本学科的情况，提出 2–3 条家里能做、操作简单的办法（比如检查哪类作业、怎么复习），语气尊重、不指责家长。微信消息控制在 250 字以内；提纲要分点，并预判家长可能的回应。',
        ctx: [studentContext(s)],
        sid: s.id,
      };
    },
  },
  {
    id: 'notice',
    cat: 'home',
    color: '#f2a71b',
    ico: '通',
    title: '学科通知',
    desc: '考试安排、资料购买、假期作业等发给家长群或学生的通知',
    fields: [
      [
        'matter',
        'textarea',
        '通知事项',
        '',
        '如：下周三第十四章单元测，范围 14.1–14.3，请督促孩子整理错题',
        1,
      ],
      ['cls', 'class0', '发给哪个班'],
      ['need', 'textarea', '需要家长配合的事', '', '选填'],
    ],
    build: function (v) {
      return {
        title: (S.settings.teacher.subject || '') + '学科通知',
        show: '帮我写一条学科通知：' + v.matter,
        prompt:
          '请以' +
          (S.settings.teacher.subject || '') +
          '老师的身份写一条发在' +
          (v.cls ? clsById(v.cls).name : '') +
          '家长群的通知。事项：' +
          v.matter +
          '；需要家长配合：' +
          (v.need || '无') +
          '。\n要求：开头称呼「各位家长」，分点写清时间、内容和要求，语气礼貌简洁，250 字以内，结尾请家长收到回复。再给一个 80 字以内的精简版。',
      };
    },
  },
  {
    id: 'comments',
    cat: 'grow',
    rec: 1,
    color: '#7a5af5',
    ico: '评',
    title: '学科评语（批量）',
    desc: '读取每位同学的成绩、作业和课堂表现，逐个写本学科的学习评价',
    batch: true,
    fields: [
      ['cls', 'class', '班级'],
      ['students', 'students', '选择学生'],
      ['style', 'select', '风格', ['温暖鼓励', '客观中肯', '简洁明了']],
      ['len', 'select', '字数', ['80 字左右', '50 字左右', '120 字左右']],
      ['person', 'select', '人称', ['第二人称「你」', '第三人称「该生」']],
    ],
  },
  {
    id: 'praise',
    cat: 'grow',
    color: '#7a5af5',
    ico: '赞',
    title: '进步表扬语',
    desc: '根据两次考试的名次变化，给进步的同学各写一句当面或贴墙的表扬',
    fields: [
      ['exam', 'exam', '这次考试'],
      ['cmp', 'exam0', '和哪次比'],
      ['cls', 'class0', '哪个班'],
    ],
    build: function (v) {
      var ex = examById(v.exam),
        cx = v.cmp ? examById(v.cmp) : prevExam(ex);
      return {
        title: ex.name + ' · 进步表扬',
        show: '帮我给「' + ex.name + '」里进步的同学写表扬语',
        prompt:
          '请根据考试数据里「班内名次进步 5 名以上」的同学，给每人写一句 30 字以内的表扬语，具体、真诚，可以用在课堂表扬或者作业本批语上，不要提具体排名数字。最后再写一段 100 字左右、在全班面前说的鼓励话。',
        ctx: [examContext(ex, cx, v.cls)],
      };
    },
  },
  {
    id: 'fansi',
    cat: 'research',
    rec: 1,
    color: '#14b0a6',
    ico: '思',
    title: '教学反思',
    desc: '记录一节课的亮点、问题和改进办法，结合班级学情',
    fields: [
      ['topic', 'text', '课题', lastTopic, '', 1],
      ['cls', 'class', '哪个班的课'],
      ['what', 'textarea', '课堂情况', '', '比如：例 2 讲得太快，有一半同学没跟上；小组讨论环节气氛很好', 1],
      ['len', 'select', '篇幅', ['500 字左右', '300 字左右', '800 字左右']],
    ],
    build: function (v) {
      var c = clsById(v.cls);
      return {
        title: v.topic + ' · 教学反思',
        show: '帮我写《' + v.topic + '》的教学反思（' + c.name + '）：' + v.what,
        prompt:
          '请根据老师描述的课堂情况，写一篇《' +
          v.topic +
          '》教学反思，' +
          v.len +
          '。结构：教学亮点、存在问题及原因、改进措施（具体到下节课怎么做）。用第一人称，真实具体，不要空话。\n课堂情况：' +
          v.what,
        ctx: [classContext(c.id)],
      };
    },
  },
  {
    id: 'summary',
    cat: 'research',
    color: '#14b0a6',
    ico: '总',
    title: '教学工作总结',
    desc: '结合各班进度、成绩和作业数据，写学期教学总结或计划',
    fields: [
      ['kind', 'select', '类型', ['学期教学工作总结', '期中教学小结', '下学期教学计划']],
      ['focus', 'textarea', '想重点写的工作', '', '选填：比如这学期重点抓了分层作业和错题本'],
    ],
    build: function (v) {
      var lat = latestExam();
      return {
        title: (S.settings.teacher.subject || '') + v.kind,
        show: '帮我写一份' + v.kind + (v.focus ? '，重点：' + v.focus : ''),
        prompt:
          '请根据下面的任教数据写一份' +
          (S.settings.teacher.subject || '') +
          v.kind +
          '，1500 字左右。结构：基本情况（任教班级、课时、进度）、主要工作与成效（课堂教学、作业设计与批改、分层辅导、考试成绩与平行班对比）、存在的问题、下一步打算。数据要引用得具体，但不要罗列学生个人排名。' +
          (v.focus ? '\n老师希望重点写：' + v.focus : ''),
        kb: { w: 1, dt: /计划/.test(v.kind) ? 'plan' : 'sum' },
        ctx: [teacherContext()]
          .concat(
            S.classes.map(function (c) {
              return classContext(c.id);
            }),
          )
          .concat(lat ? [examContext(lat, prevExam(lat))] : [])
          .concat([kwTermContext()]),
      };
    },
  },
  {
    id: 'comment1',
    cat: 'hidden',
    color: '#7a5af5',
    ico: '评',
    title: '学科评语',
    desc: '',
    fields: [
      ['student', 'student', '学生', '', '', 1],
      ['style', 'select', '风格', ['温暖鼓励', '客观中肯', '简洁明了']],
      ['len', 'select', '字数', ['80 字左右', '50 字左右', '120 字左右']],
      ['person', 'select', '人称', ['第二人称「你」', '第三人称「该生」']],
    ],
    build: function (v) {
      var s = stuById(v.student);
      return {
        title: stuNm(s) + ' · 学科评语',
        show:
          '帮我给' +
          stuNm(s) +
          '写一段' +
          (S.settings.teacher.subject || '') +
          '学科评语（' +
          v.style +
          '，' +
          v.len +
          '）',
        prompt: commentPrompt(v),
        ctx: [studentContext(s)],
        sid: s.id,
        saveAs: 'comment',
      };
    },
  },
  {
    id: 'parent-batch',
    cat: 'hidden',
    color: '#f2a71b',
    ico: '谈',
    title: '退步同学家长沟通',
    desc: '',
    batch: true,
    fields: [
      ['exam', 'exam', '考试'],
      ['cmp', 'exam0', '和哪次考试比'],
      ['channel', 'select', '沟通方式', ['微信消息', '电话沟通提纲']],
    ],
  },
];
function tplById(id) {
  for (var i = 0; i < TPLS.length; i++) if (TPLS[i].id === id) return TPLS[i];
  return null;
}
function commentPrompt(v) {
  return (
    '请以' +
    (S.settings.teacher.subject || '') +
    '老师的身份，为这位同学写一段本学科的学习评价。风格：' +
    v.style +
    '；字数：' +
    v.len +
    '；人称：' +
    v.person +
    '。\n要求：从成绩变化、分项表现、作业和课堂表现里找 1–2 个具体细节来写，先肯定优点，再给 1 条具体可做的学习建议；不要出现排名和分数，不要套话；只输出评语正文，不要标题和其他说明。'
  );
}

export {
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
  presetOf,
  aiErrHint,
  AI_PRESETS,
};
