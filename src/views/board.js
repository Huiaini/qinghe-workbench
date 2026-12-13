import { records as collections } from '../stores/collections.js';
import { S, save } from '../stores/session.js';
import { CW } from '../courseware/registry.js';
import { ASSET } from '../services/assets.js';
import { deepClone, uid } from '../utils/common.js';
import { hnMetaDefault } from '../stores/materials.js';
/* =========================================================
   班级大屏：投在教室大屏上的展示页，分四类——班级荣誉（表彰）、成绩汇报、班级事务（课程表、作业、值日、通知）、工作汇报（向学校汇报一个月的工作）
   一套 = S.honor 里的一项：{ id, title, meta: { cls, exam, foot, theme, bg, veil, tone, illus, hide }, scenes: [{ id, type, title, p }], src: { mode, ex, cid }, srcD: { cid, ds }, srcW: { cid, ym }, auto, ct, ut }
   页面画在课件的舞台上、用课件的放映器（cw-rt-core.js）；模板和画风在 cw-rt-honor.js、cw-rt-honor2.js
   数可以自己填，也可以从工作台里直接取：成绩（班级均分、各科第一、进步之星……）、课程表、作业、值日表、谈话家访记录、课堂点评、考勤
   ========================================================= */
var HN = { ed: null, play: null, io: null, th: 'water', gen: null, bg: null, cat: 'all', newCat: 'honor' };
/* 四类模板：tag 是新建时「考试 / 主题」的默认值 */
var HN_CATS = [
  {
    id: 'honor',
    name: '班级荣誉',
    ico: '🏆',
    tag: '期中考试',
    title: '期中考试荣誉展示',
    desc: '考完试表扬：第一名、各科第一、进步之星、光荣榜',
    types: [
      'hn-cover',
      'hn-moment',
      'hn-top',
      'hn-subs',
      'hn-prog',
      'hn-break',
      'hn-roll',
      'hn-model',
      'hn-group',
      'hn-goal',
    ],
  },
  {
    id: 'score',
    name: '成绩汇报',
    ico: '📊',
    tag: '成绩汇报',
    title: '期中考试成绩汇报',
    desc: '家长会、年级会上汇报全班成绩；也能给每位同学做一张成绩寄语卡',
    types: ['hn-class', 'hn-grade', 'hn-dist', 'hn-reach', 'hn-letter'],
  },
  {
    id: 'daily',
    name: '班级事务',
    ico: '🗓️',
    tag: '日常展示',
    title: '班级日常展示',
    desc: '课程表、作业、值日、倒计时、通知、放假返校，每天挂在大屏上',
    types: [
      'hn-tt',
      'hn-hw',
      'hn-hwk',
      'hn-duty',
      'hn-count',
      'hn-week',
      'hn-notice',
      'hn-holiday',
      'hn-back',
    ],
  },
  {
    id: 'work',
    name: '工作汇报',
    ico: '🗂️',
    tag: '月度工作汇报',
    title: '月度工作汇报',
    desc: '向学校汇报一个月的班主任工作：家校沟通、学生关怀、常规、安全、活动',
    types: ['hn-wsum', 'hn-wroutine', 'hn-whome', 'hn-wcare', 'hn-wsafe', 'hn-wact'],
  },
];
var HN_ORDER = [].concat.apply(
  [],
  HN_CATS.map(function (c) {
    return c.types;
  }),
);
/* 按考试一键生成时列出来的页（表彰 + 成绩汇报） */
var HN_EXAM = [
  'hn-cover',
  'hn-moment',
  'hn-class',
  'hn-grade',
  'hn-top',
  'hn-subs',
  'hn-prog',
  'hn-break',
  'hn-roll',
  'hn-dist',
  'hn-reach',
  'hn-model',
  'hn-group',
  'hn-goal',
  'hn-letter',
];
/* 按考试一键生成时，哪些页要自己填名单（默认不勾） */
function hnCat(t) {
  for (var i = 0; i < HN_CATS.length; i++) if (HN_CATS[i].types.indexOf(t) >= 0) return HN_CATS[i];
  return HN_CATS[0];
}
function hnCatById(id) {
  return (
    HN_CATS.filter(function (c) {
      return c.id === id;
    })[0] || HN_CATS[0]
  );
}
function hnById(id) {
  for (var i = 0; i < S.honor.length; i++) if (S.honor[i].id === id) return S.honor[i];
  return null;
}
function hnTouch(d) {
  d.ut = Date.now();
  save();
}
/* 放映、预览用的一页：把整套共用的信息塞进 p._m */
function hnMeta(d, i) {
  var m = Object.assign({}, d.meta);
  m.pg = i + 1;
  m.n = d.scenes.length;
  return m;
}
function hnScene(d, i) {
  var s = d.scenes[i];
  if (!s) return null;
  var p = Object.assign({}, s.p);
  p._m = hnMeta(d, i);
  return { id: s.id, type: s.type, title: s.title || (CW.types[s.type] || {}).name || '', p: p };
}
function hnPlayData(d) {
  return {
    title: d.title,
    scenes: d.scenes.map(function (s, i) {
      return hnScene(d, i);
    }),
  };
}
function hnEnv(extra) {
  var e = { host: true, asset: ASSET.url };
  if (extra)
    Object.keys(extra).forEach(function (k) {
      e[k] = extra[k];
    });
  return e;
}
/* meta：这一套的班级、考试。封面的小字、寄语卡的班级和考试是那一页自己的栏，新加页面时先按这一套填好，之后在那一页改 */
function hnTpl(type, meta) {
  var d = CW.types[type],
    pr = d.presets[0];
  var p = deepClone(pr.p);
  delete p._m;
  if (meta && type === 'hn-cover' && meta.cls) p.kicker = meta.cls;
  if (meta && type === 'hn-letter') {
    p.cls = meta.cls || '';
    p.exam = meta.exam || '';
  }
  return { id: uid('sc'), type: type, title: d.name, p: p };
}
function hnCreate(title, meta, scenes) {
  var d = {
    id: uid('hn'),
    title: title || '班级大屏',
    meta: Object.assign(hnMetaDefault(), meta || {}),
    scenes: scenes || [],
    auto: 0,
    ct: Date.now(),
    ut: Date.now(),
  };
  collections.honor.add(d);
  save();
  return d;
}

export {
  hnTpl,
  hnCat,
  hnById,
  hnScene,
  HN,
  HN_CATS,
  hnCatById,
  HN_ORDER,
  hnCreate,
  HN_EXAM,
  hnEnv,
  hnTouch,
  hnPlayData,
};
