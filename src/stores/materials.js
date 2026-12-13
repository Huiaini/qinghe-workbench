import { subjKey } from '../config/subjects.js';
import { uid, clamp } from '../utils/common.js';
import { mmDefault, mmFollow } from '../config/multimedia.js';

function cwMigrate(s) {
  if (!Array.isArray(s.cw)) s.cw = [];
  s.cw = s.cw.filter(function (c) {
    return c && c.id;
  });
  s.cw.forEach(function (c) {
    c.title = String(c.title || '未命名课件');
    c.sub = subjKey(c.sub);
    if (!Array.isArray(c.scenes)) c.scenes = [];
    c.scenes = c.scenes.filter(function (x) {
      return x && x.type;
    });
    c.scenes.forEach(function (x) {
      if (!x.id) x.id = uid('sc');
      if (!x.p || typeof x.p !== 'object') x.p = {};
      x.title = String(x.title || '');
    });
    if (!c.ct) c.ct = Date.now();
    if (!c.ut) c.ut = c.ct;
  });
  var d = mmDefault(),
    m = s.settings.mm && typeof s.settings.mm === 'object' ? s.settings.mm : {};
  s.settings.mm = {};
  Object.keys(d).forEach(function (k) {
    s.settings.mm[k] = Object.assign({}, d[k], m[k] || {});
  });
  /* 早先的默认值是图像、视频各填一家，语音用浏览器的；现在默认都跟着「AI 设置」里的那一个 API 走。单独填过 Key、改过地址的不动 */
  if (s.settings.mmv !== 2) {
    [
      ['img', 'ark'],
      ['video', 'ark'],
      ['tts', 'browser'],
      ['asr', 'browser'],
    ].forEach(function (x) {
      var c = s.settings.mm[x[0]],
        pr = mmFollow(x[0], x[1]);
      if (c.provider !== x[1] || c.key || (pr && c.base && c.base !== pr.base)) return;
      c.provider = 'main';
      c.model = pr && c.model && c.model !== pr.model ? c.model : '';
      c.base = '';
    });
    s.settings.mmv = 2;
  }
  Object.keys(d).forEach(function (k) {
    var c = s.settings.mm[k];
    if (
      c.provider !== 'main' &&
      c.provider !== 'browser' &&
      !mmFollow(k, c.provider) &&
      c.provider !== 'custom'
    )
      c.provider = 'main';
  });
  /* 早先默认的 Seedream 4.5 方舟已经下线了：还是它的，换成现在的默认模型 */
  if (s.settings.mm.img.model === 'doubao-seedream-4-5-251128')
    s.settings.mm.img.model = s.settings.mm.img.provider === 'main' ? '' : mmFollow('img', 'ark').model;
  return s;
}

function hnMetaDefault() {
  return { cls: '', exam: '', foot: '', theme: 'water', bg: '', veil: 0.25, tone: 'light', hide: false };
}
function honorMigrate(s) {
  if (!Array.isArray(s.honor)) s.honor = [];
  s.honor = s.honor.filter(function (d) {
    return d && d.id && Array.isArray(d.scenes);
  });
  s.honor.forEach(function (d) {
    d.meta = Object.assign(hnMetaDefault(), d.meta || {});
    if (!d.title) d.title = '班级大屏';
    d.scenes = d.scenes.filter(function (x) {
      return x && x.type;
    });
    d.scenes.forEach(function (x) {
      if (!x.id) x.id = uid('sc');
      if (!x.p || typeof x.p !== 'object') x.p = {};
      delete x.p._m;
    });
    if (!d.ut) d.ut = Date.now();
  });
}

var PP_ST = { draft: ['草稿', ''], ready: ['备好了', 'green'], done: ['上完了', 'blue'] };

/* 早先教学设计分成九栏，现在合成一栏「教学要点」：老数据按这张表拼成一段 */
var PP_OLD = [
  ['goals', '学习目标'],
  ['key', '教学重点'],
  ['hard', '教学难点'],
  ['analysis', '教材分析'],
  ['learners', '学情分析'],
  ['method', '教法学法'],
  ['prepare', '课前准备'],
  ['board', '板书设计'],
  ['homework', '作业'],
];

function prepMigrate(s) {
  if (!Array.isArray(s.prep)) s.prep = [];
  s.prep = s.prep.filter(function (p) {
    return p && p.id;
  });
  s.prep.forEach(function (p) {
    p.title = String(p.title || '未命名');
    p.sub = subjKey(p.sub);
    if (p.notes === undefined) {
      var d = p.design && typeof p.design === 'object' ? p.design : {};
      p.notes = PP_OLD.filter(function (f) {
        return d[f[0]];
      })
        .map(function (f) {
          return '【' + f[1] + '】\n' + d[f[0]];
        })
        .join('\n\n');
    }
    delete p.design;
    if (!Array.isArray(p.segs)) p.segs = [];
    p.segs = p.segs.filter(Boolean);
    p.segs.forEach(function (g) {
      if (!g.id) g.id = uid('sg');
      g.m = Math.max(0, +g.m || 0);
      g.n = String(g.n || '');
      g.t = [String(g.t || ''), g.s ? '学生：' + g.s : '', g.why ? '意图：' + g.why : '']
        .filter(Boolean)
        .join('\n');
      delete g.s;
      delete g.why;
    });
    ['notes', 'handout', 'answer', 'reflect', 'kind', 'uid', 'cwId'].forEach(function (k) {
      p[k] = String(p[k] || '');
    });
    p.mins = clamp(+p.mins || 45, 20, 120);
    if (!PP_ST[p.st]) p.st = 'draft';
    if (!p.ct) p.ct = Date.now();
    if (!p.ut) p.ut = p.ct;
  });
  return s;
}

export { cwMigrate, prepMigrate, honorMigrate, hnMetaDefault, PP_ST, PP_OLD };
