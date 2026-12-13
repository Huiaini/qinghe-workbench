import { pad2, uid, clamp, daysBetween, parseDate, todayStr, deepClone } from '../utils/common.js';
import { kbId, kbSplit, kbPick1 } from './knowledge.js';
import { plainCJK, aiList } from '../services/question-parser.js';
import { S } from './session.js';
import { stuById, clsOfStu, stuNm, clsById, allStudents } from './classes.js';
import { IMG } from '../services/images.js';
import { VERSION } from '../config/app.js';
/* =========================================================
   知识库 · 工作手册（数据层）：教学以外的事——谈心谈话、家访、计划总结、评优评先、职称、比赛、教研、行政事务……
   S.kb.wcats  资料的分类  [{ id, name, ord, memo }]
   S.kb.work   条目        [{ id, cid, kind, title, body, items[{ t, on }], due, done, tags[], star, url, img, src, ct, ut }]
     kind：note 要点 / flow 流程（body 一行一步）/ list 清单（items 逐项打勾，body 是说明）/ tpl 模板
           doc 文稿（成篇的文字，body 是 Markdown；dt = plan 计划 / sum 总结 的放在「计划总结」里，另有 term 学期）
           rec 成果（不属于哪个分类，另有 date 时间、rk 类别、lv 级别、org 颁发单位、res 等级）
   谈心谈话、家访记录不另存一份：就是学生档案里的成长记录（S.records，type 是「谈话」「家访」），
   在原来的 { id, sid, type, text, date } 上多了几个选填的字段：topic 缘由 / 目的、place 地点、way 家访方式、whom 家访对象、fb 学生或家长的反馈、next 后续跟进
   ========================================================= */
var KW_KINDS = [
  { id: 'note', t: '要点', c: '#2f7ff0', d: '要求、条件、注意事项，分条记下来' },
  { id: 'flow', t: '流程', c: '#14b0a6', d: '一步一步怎么办，一行写一步' },
  { id: 'list', t: '清单', c: '#e58a00', d: '要准备、要交的东西，一行一项，可以逐项打勾' },
  { id: 'tpl', t: '模板', c: '#7a5af5', d: '常用的稿子、提纲和说法，用的时候复制' },
  { id: 'doc', t: '文稿', c: '#3ea35c', d: '计划、总结、发言稿、方案这类成篇的文字' },
];
var KW_DTS = { plan: '计划', sum: '总结' };
var KW_REC = { id: 'rec', t: '成果', c: '#e5483b', d: '获得的荣誉、比赛、公开课、论文、课题' };
var KW_KM = {};
KW_KINDS.concat([KW_REC]).forEach(function (x, i) {
  x.i = i;
  KW_KM[x.id] = x;
});
var KW_RKS = ['荣誉称号', '教学比赛', '公开课', '论文著作', '课题项目', '指导学生', '培训进修', '其他'];
var KW_LVS = ['', '校级', '区县级', '市级', '省级', '国家级'];
function kwKind(id) {
  return KW_KM[id] || KW_KM.note;
}
function kwKindByName(t) {
  t = String(t || '').trim();
  if (KW_KM[t]) return t;
  var hit = KW_KINDS.concat([KW_REC]).filter(function (k) {
    return k.t === t;
  })[0];
  if (hit) return hit.id;
  return /清单|材料|物品/.test(t)
    ? 'list'
    : /流程|步骤|节点|日程|时间安排/.test(t)
      ? 'flow'
      : /模板|范文|样稿|提纲|话术/.test(t)
        ? 'tpl'
        : /文稿|计划|总结|发言|方案|报告/.test(t)
          ? 'doc'
          : /成果|荣誉|获奖/.test(t)
            ? 'rec'
            : /要点|要求|条件|须知|注意/.test(t)
              ? 'note'
              : '';
}
/* 日期的写法放宽：2025、2025-6、2025.06.18、2025年6月、20250618 都认，存成 2025 / 2025-06 / 2025-06-18 */
function kwDate(s) {
  var m = /(\d{4})\s*[-\/.年]?\s*(\d{1,2})?\s*[-\/.月]?\s*(\d{1,2})?/.exec(
    String(s === undefined || s === null ? '' : s),
  );
  if (!m) return '';
  var y = +m[1],
    mo = m[2] ? +m[2] : 0,
    d = m[3] ? +m[3] : 0;
  if (y < 1970 || y > 2100) return '';
  if (mo < 1 || mo > 12) return String(y);
  if (d < 1 || d > 31) return y + '-' + pad2(mo);
  return y + '-' + pad2(mo) + '-' + pad2(d);
}
function kwDateText(s) {
  var p = String(s || '').split('-');
  return !p[0] ? '' : p[0] + ' 年' + (p[1] ? ' ' + +p[1] + ' 月' + (p[2] ? ' ' + +p[2] + ' 日' : '') : '');
}
function kwNormCat(c, i) {
  c = c && typeof c === 'object' ? c : {};
  return {
    id: kbId(c.id) || uid('wc'),
    name: String(c.name || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 20),
    ord: +c.ord || (i || 0) + 1,
    memo: String(c.memo || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 80),
  };
}
function kwNormItem(x) {
  x = x && typeof x === 'object' ? x : {};
  var kind = KW_KM[x.kind] ? x.kind : kwKindByName(x.kind) || 'note';
  var o = {
    id: kbId(x.id) || uid('wi'),
    cid: kbId(x.cid),
    kind: kind,
    title: plainCJK(x.title).replace(/\s+/g, ' ').trim().slice(0, 80),
    body: plainCJK(Array.isArray(x.body) ? x.body.join('\n') : x.body).trim(),
    tags: (Array.isArray(x.tags) ? x.tags : kbSplit(x.tags))
      .map(function (t) {
        return String(t).trim();
      })
      .filter(Boolean)
      .slice(0, 8),
    star: x.star ? 1 : 0,
    ct: +x.ct || Date.now(),
    ut: +x.ut || +x.ct || Date.now(),
  };
  if (kind === 'list') {
    var src = Array.isArray(x.items) ? x.items : null;
    if (!src) {
      src = o.body.split('\n');
      o.body = '';
    } // 没有单独给清单项的：正文一行一项
    o.items = src
      .map(function (it) {
        var obj = it && typeof it === 'object',
          t = plainCJK(obj ? (it.t !== undefined ? it.t : it.text || it.name || '') : it)
            .replace(/^\s*(?:[-•·*]|\[[ xX✓√]?\]|[☐☑□■]|\d+[.、．)）])\s*/, '')
            .replace(/\s+/g, ' ')
            .trim()
            .slice(0, 200);
        return t ? { t: t, on: obj && it.on ? 1 : 0 } : null;
      })
      .filter(Boolean)
      .slice(0, 80);
  }
  if (kind === 'rec') {
    o.cid = '';
    o.date = kwDate(x.date);
    o.rk = KW_RKS.indexOf(x.rk) >= 0 ? x.rk : '其他';
    o.lv = clamp(Math.round(+x.lv) || 0, 0, 5);
    o.org = String(x.org || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 40);
    o.res = String(x.res || '')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 30);
  } else {
    var due = kwDate(x.due);
    if (due.length === 10) {
      o.due = due;
      if (x.done) o.done = 1;
    }
  }
  if (kind === 'doc') {
    if (KW_DTS[x.dt]) {
      o.dt = x.dt;
      o.cid = '';
    }
    if (x.term) o.term = String(x.term).replace(/\s+/g, ' ').trim().slice(0, 30);
  }
  var url = String(x.url || '').trim();
  if (/^https?:\/\/[^\s"'<>]+$/i.test(url)) o.url = url.slice(0, 300); // 只收网址，别的协议不要
  if (kbId(x.img)) o.img = kbId(x.img);
  if (x.src) o.src = String(x.src).replace(/\s+/g, ' ').trim().slice(0, 60);
  return o;
}
function kwHas(x) {
  return !!(x.title || x.body || (x.items && x.items.length));
}
/* 备份、老数据进来时整理一遍（kbMigrate 里调用） */
function kwMigrate(k) {
  var cats = (Array.isArray(k.wcats) ? k.wcats : [])
      .filter(function (c) {
        return c && String(c.name || '').trim();
      })
      .map(kwNormCat),
    m = {},
    seen = {};
  cats = cats.filter(function (c) {
    if (m[c.id]) return false;
    m[c.id] = c;
    return true;
  });
  var items = (Array.isArray(k.work) ? k.work : []).map(kwNormItem).filter(kwHas);
  items = items.filter(function (x) {
    if (seen[x.id]) return false;
    seen[x.id] = 1;
    return true;
  });
  items.forEach(function (x) {
    if (x.kind !== 'rec' && !m[x.cid]) x.cid = '';
  }); // 分类没了的：放进「未分类」
  return { wcats: cats, work: items };
}
function kwStore() {
  var k = S.kb;
  if (!Array.isArray(k.wcats)) k.wcats = [];
  if (!Array.isArray(k.work)) k.work = [];
  return k;
}
function kwCats() {
  return kwStore()
    .wcats.slice()
    .sort(function (a, b) {
      return a.ord - b.ord || a.name.localeCompare(b.name, 'zh');
    });
}
function kwCat(id) {
  return (
    kwStore().wcats.filter(function (c) {
      return c.id === id;
    })[0] || null
  );
}
function kwItem(id) {
  return (
    kwStore().work.filter(function (x) {
      return x.id === id;
    })[0] || null
  );
}
/* 资料：分类里的要点、流程、清单、模板、文稿（成果、计划总结各有各的地方，不算在里面） */
function kwDocs() {
  return kwStore().work.filter(function (x) {
    return x.kind !== 'rec' && !x.dt;
  });
}
/* 计划总结：新的在前 */
function kwPlans() {
  return kwStore()
    .work.filter(function (x) {
      return x.kind === 'doc' && x.dt;
    })
    .sort(function (a, b) {
      return b.ut - a.ut;
    });
}
/* 成果：新的在前。years > 0 只要最近几年的（按自然年算，今年算第一年） */
function kwRecs(years, rk) {
  var from = years > 0 ? new Date().getFullYear() - years + 1 : 0;
  return kwStore()
    .work.filter(function (x) {
      return x.kind === 'rec' && (!from || !x.date || +x.date.slice(0, 4) >= from) && (!rk || x.rk === rk);
    })
    .sort(function (a, b) {
      return (b.date || '').localeCompare(a.date || '') || b.ct - a.ct;
    });
}
function kwItemsOf(cid) {
  return kwDocs()
    .filter(function (x) {
      return x.cid === cid;
    })
    .sort(function (a, b) {
      return a.ct - b.ct;
    });
}
function kwNextOrd() {
  var m = 0;
  kwStore().wcats.forEach(function (c) {
    if (c.ord > m) m = c.ord;
  });
  return m + 1;
}
function kwAddCat(name, memo) {
  name = String(name || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 20);
  if (!name) return null;
  var hit = kwStore().wcats.filter(function (c) {
    return c.name === name;
  })[0];
  if (hit) return hit;
  var c = kwNormCat({ name: name, memo: memo, ord: kwNextOrd() });
  S.kb.wcats.push(c);
  return c;
}
/* 截止日期：还有几天 */
function kwDueInfo(x) {
  if (!x || !x.due) return null;
  var d = daysBetween(parseDate(todayStr()), parseDate(x.due));
  return {
    d: d,
    done: !!x.done,
    text: x.done
      ? '已办'
      : d === 0
        ? '今天截止'
        : d === 1
          ? '明天截止'
          : d > 0
            ? '还有 ' + d + ' 天'
            : '过了 ' + -d + ' 天',
    tone: x.done ? 'done' : d < 0 ? 'late' : d <= 3 ? 'soon' : d <= 14 ? 'near' : 'far',
  };
}
/* 近期要办：有截止日期、还没办的，按日期排 */
function kwUpcoming() {
  return kwDocs()
    .filter(function (x) {
      return x.due && !x.done;
    })
    .sort(function (a, b) {
      return a.due.localeCompare(b.due) || a.ct - b.ct;
    });
}
/* 流程：一行一步。「环节：要做的事」拆成标题和说明；「注：」开头的行是整个流程的备注 */
function kwSteps(body) {
  var steps = [],
    notes = [];
  String(body || '')
    .split('\n')
    .forEach(function (ln) {
      ln = ln.trim();
      if (!ln) return;
      if (/^(注|备注|说明|提示)\s*[:：]/.test(ln) || /^※/.test(ln)) {
        notes.push(ln.replace(/^※\s*/, ''));
        return;
      }
      ln = ln.replace(
        /^(?:第\s*[一二三四五六七八九十\d]+\s*步\s*[:：、.．]?|\d+\s*[.、．)）]|[①-⑳]|[-•·*])\s*/,
        '',
      );
      var m = /^(.{1,18}?)(?:：|:(?!\d))\s*(.+)$/.exec(ln);
      steps.push(m ? { t: m[1].trim(), d: m[2].trim() } : { t: ln, d: '' });
    });
  return { steps: steps, notes: notes };
}
function kwHay(x) {
  return (
    kwKind(x.kind).t +
    '\n' +
    x.title +
    '\n' +
    x.body +
    '\n' +
    (x.items || [])
      .map(function (i) {
        return i.t;
      })
      .join('\n') +
    '\n' +
    x.tags.join(' ') +
    '\n' +
    (x.org || '') +
    ' ' +
    (x.res || '') +
    ' ' +
    (x.rk || '') +
    ' ' +
    (x.src || '')
  ).toLowerCase();
}
/* 一条资料的纯文字：复制、打印、交给 AI 时用 */
function kwText(x) {
  var h = '【' + kwKind(x.kind).t + '】' + x.title;
  if (x.kind === 'rec')
    return (
      h +
      '\n' +
      [
        x.date ? '时间：' + kwDateText(x.date) : '',
        '类别：' + x.rk,
        x.lv ? '级别：' + KW_LVS[x.lv] : '',
        x.res ? '等级：' + x.res : '',
        x.org ? '颁发单位：' + x.org : '',
      ]
        .filter(Boolean)
        .join('；') +
      (x.body ? '\n' + x.body : '')
    );
  if (x.due) h += '（截止 ' + x.due + (x.done ? '，已办' : '') + '）';
  if (x.kind === 'list')
    return (
      h +
      (x.body ? '\n' + x.body : '') +
      '\n' +
      x.items
        .map(function (it) {
          return (it.on ? '☑ ' : '☐ ') + it.t;
        })
        .join('\n')
    );
  if (x.kind === 'flow') {
    var f = kwSteps(x.body);
    return (
      h +
      '\n' +
      f.steps
        .map(function (s, i) {
          return i + 1 + '. ' + s.t + (s.d ? '：' + s.d : '');
        })
        .join('\n') +
      (f.notes.length ? '\n' + f.notes.join('\n') : '')
    );
  }
  if (x.kind === 'doc') return x.title + '\n\n' + x.body;
  return h + (x.body ? '\n' + x.body : '');
}
function kwRecLine(x) {
  return (
    (x.date ? kwDateText(x.date) + '　' : '') +
    x.title +
    '（' +
    [x.rk, x.lv ? KW_LVS[x.lv] : '', x.res, x.org].filter(Boolean).join('，') +
    '）'
  );
}
/* 交给 AI 的资料：一个分类 / 几条资料 / 成果记录 */
function kwContext(items, title, max) {
  max = max || 5000;
  var h = '【' + (title || '工作资料') + '】\n';
  items.forEach(function (x) {
    if (h.length <= max) h += kwText(x) + '\n\n';
  });
  if (h.length > max) h = h.slice(0, max) + '\n……（内容较多，后面的省略了）\n';
  return h;
}
function kwRecContext(years) {
  var l = kwRecs(years || 0);
  if (!l.length) return '';
  return (
    '【我的成果记录' +
    (years ? '（近 ' + years + ' 年）' : '') +
    '】\n' +
    l
      .slice(0, 80)
      .map(function (x) {
        return '- ' + kwRecLine(x) + (x.body ? '：' + x.body.replace(/\s*\n\s*/g, '；').slice(0, 120) : '');
      })
      .join('\n') +
    '\n'
  );
}

/* ---------- 谈心谈话、家访记录：数据就是学生档案里的成长记录（S.records） ---------- */
var KW_TALK = '谈话',
  KW_VISIT = '家访';
var KW_WAYS = ['入户家访', '电话家访', '视频家访', '家长到校'];
function kwTermStart() {
  return S.settings.termStart || '';
}
/* o：{ cid 班级, since 起始日期, q 搜索 } */
function kwLogs(type, o) {
  o = o || {};
  var q = (o.q || '').trim().toLowerCase();
  return S.records
    .filter(function (r) {
      if (r.type !== type) return false;
      var s = stuById(r.sid);
      if (!s) return false;
      if (o.cid && clsOfStu(r.sid).id !== o.cid) return false;
      if (o.since && r.date < o.since) return false;
      if (q && (stuNm(s) + '\n' + kwLogText(r)).toLowerCase().indexOf(q) < 0) return false;
      return true;
    })
    .sort(function (a, b) {
      return a.date < b.date ? 1 : a.date > b.date ? -1 : 0;
    });
}
function kwLog(id) {
  return (
    S.records.filter(function (r) {
      return r.id === id;
    })[0] || null
  );
}
/* 一条记录压成一两句话（交给 AI 的学生情况里用）：缘由 + 内容，后面带上后续跟进 */
function kwLogBrief(r, n) {
  var t = String(r.text || '')
    .replace(/\s+/g, ' ')
    .trim();
  if (r.topic && t.indexOf(r.topic) !== 0) t = r.topic + '。' + t;
  if (n && t.length > n) t = t.slice(0, n) + '…';
  return t + (r.next ? '（后续：' + String(r.next).replace(/\s+/g, ' ').trim().slice(0, 60) + '）' : '');
}
/* 写全了没有：只有一句话的是随手记的 */
function kwLogFull(r) {
  return !!(r.topic || r.fb || r.next);
}
/* 覆盖面：这个范围里谈过（访过）几位同学，还有谁没有 */
function kwLogCover(type, cid, since) {
  var done = {},
    n = 0;
  kwLogs(type, { cid: cid, since: since }).forEach(function (r) {
    done[r.sid] = (done[r.sid] || 0) + 1;
    n++;
  });
  var stus = cid ? (clsById(cid) ? clsById(cid).students : []) : allStudents();
  return {
    n: n,
    stu: Object.keys(done).length,
    total: stus.length,
    none: stus.filter(function (s) {
      return !done[s.id];
    }),
    by: done,
  };
}
function kwLogLabels(type) {
  return type === KW_VISIT
    ? {
        name: '家访记录',
        topic: '家访目的',
        text: '交流内容',
        fb: '家长的意见和建议',
        next: '达成的共识和后续跟进',
        verb: '家访',
      }
    : {
        name: '谈心谈话记录',
        topic: '谈话缘由',
        text: '谈话内容',
        fb: '学生的表现和态度',
        next: '后续跟进',
        verb: '谈话',
      };
}
function kwLogText(r) {
  var L = kwLogLabels(r.type),
    s = stuById(r.sid),
    c = s ? clsOfStu(r.sid) : null;
  return (
    L.name +
    '\n学生：' +
    (s ? stuNm(s) : '') +
    (c ? '（' + c.name + '）' : '') +
    '　时间：' +
    r.date +
    (r.type === KW_VISIT
      ? (r.way ? '　方式：' + r.way : '') + (r.whom ? '　对象：' + r.whom : '')
      : r.place
        ? '　地点：' + r.place
        : '') +
    '\n' +
    (r.topic ? L.topic + '：' + r.topic + '\n' : '') +
    L.text +
    '：' +
    (r.text || '') +
    (r.fb ? '\n' + L.fb + '：' + r.fb : '') +
    (r.next ? '\n' + L.next + '：' + r.next : '')
  );
}
function kwNormLog(r) {
  var o = {
    id: kbId(r.id) || uid('r'),
    sid: r.sid,
    type: r.type === KW_VISIT ? KW_VISIT : KW_TALK,
    text: String(r.text || '').trim(),
    date: kwDate(r.date).length === 10 ? kwDate(r.date) : todayStr(),
  };
  ['topic', 'place', 'way', 'whom', 'fb', 'next'].forEach(function (k) {
    var v = String(r[k] || '').trim();
    if (v) o[k] = v.slice(0, k === 'fb' || k === 'next' ? 1000 : 80);
  });
  if (o.type === KW_VISIT) delete o.place;
  else {
    delete o.way;
    delete o.whom;
  }
  return o;
}
/* 这个学期的工作数据，写计划、总结时交给 AI */
function kwTermContext() {
  var since = kwTermStart(),
    h = '【本学期的工作记录】\n',
    t = kwLogCover(KW_TALK, '', since),
    v = kwLogCover(KW_VISIT, '', since);
  h +=
    '谈心谈话：' +
    t.n +
    ' 人次，谈过 ' +
    t.stu +
    ' 名学生' +
    (t.n
      ? '；主要话题：' +
        kwLogs(KW_TALK, { since: since })
          .map(function (r) {
            return r.topic || r.text.slice(0, 16);
          })
          .filter(Boolean)
          .slice(0, 8)
          .join('、')
      : '') +
    '\n';
  h +=
    '家访：' +
    v.n +
    ' 次，涉及 ' +
    v.stu +
    ' 名学生的家庭' +
    (v.n
      ? '；方式：' +
        KW_WAYS.map(function (w) {
          var k = kwLogs(KW_VISIT, { since: since }).filter(function (r) {
            return r.way === w;
          }).length;
          return k ? w + ' ' + k + ' 次' : '';
        })
          .filter(Boolean)
          .join('、')
      : '') +
    '\n';
  var recs = kwRecs(0).filter(function (x) {
    return !since || !x.date || x.date >= since.slice(0, 7);
  });
  if (recs.length) h += '本学期的成果：' + recs.slice(0, 12).map(kwRecLine).join('；') + '\n';
  return h;
}

/* ---------- 资料包：一个分类或全部资料存成一个文件，发给同事导入。成果是个人的，不放进去 ---------- */
function kwPack(cid) {
  var cats = kwCats().filter(function (c) {
      return !cid || c.id === cid;
    }),
    set = {},
    imgs = {};
  cats.forEach(function (c) {
    set[c.id] = 1;
  });
  var items = kwDocs()
    .filter(function (x) {
      return set[x.cid];
    })
    .sort(function (a, b) {
      return a.ct - b.ct;
    })
    .map(function (x) {
      var o = deepClone(x);
      delete o.star;
      delete o.done;
      if (o.items)
        o.items.forEach(function (it) {
          it.on = 0;
        });
      if (o.img && IMG.url(o.img)) imgs[o.img] = IMG.url(o.img);
      return o;
    });
  return {
    workpack: 1,
    app: '教师班主任工作台',
    v: VERSION,
    name: cid && cats[0] ? cats[0].name : '工作资料',
    at: Date.now(),
    cats: cats.map(function (c) {
      return { id: c.id, name: c.name, memo: c.memo };
    }),
    items: items,
    imgs: imgs,
  };
}
/* 把资料包里的分类和条目整理成可以直接放进 S.kb 的样子：同名的分类合并，一模一样的条目跳过。纯函数，示例数据也用它 */
function kwMerge(d, cats0, items0, mkId, putImg) {
  var out = { wcats: [], work: [], skip: 0 },
    byName = {},
    idm = {},
    ord = 0,
    t = Date.now(),
    has = {};
  if (!d || !Array.isArray(d.items)) return out;
  cats0.forEach(function (c) {
    byName[c.name] = c;
    if (c.ord > ord) ord = c.ord;
  });
  items0.forEach(function (x) {
    has[x.cid + '\n' + x.kind + '\n' + x.title] = 1;
  });
  (Array.isArray(d.cats) ? d.cats : []).forEach(function (c) {
    var n = kwNormCat(c);
    if (!n.name || !c || !c.id) return;
    if (!byName[n.name]) {
      n.id = mkId('wc');
      n.ord = ++ord;
      byName[n.name] = n;
      out.wcats.push(n);
    } else if (!byName[n.name].memo && n.memo) byName[n.name].memo = n.memo;
    idm[c.id] = byName[n.name].id;
  });
  d.items.forEach(function (x, i) {
    if (!x || x.kind === 'rec' || !idm[x.cid]) return;
    var o = kwNormItem(Object.assign({}, x, { id: mkId('wi'), cid: idm[x.cid], ct: t + i, ut: t + i }));
    if (!kwHas(o)) return;
    var key = o.cid + '\n' + o.kind + '\n' + o.title;
    if (has[key]) {
      out.skip++;
      return;
    }
    has[key] = 1;
    if (o.img) {
      var u = d.imgs && d.imgs[o.img],
        nid =
          typeof u === 'string' &&
          /^data:image\/(png|jpe?g|gif|webp);base64,[A-Za-z0-9+\/=]+$/.test(u) &&
          putImg
            ? putImg(u)
            : '';
      if (nid) o.img = nid;
      else delete o.img;
    }
    out.work.push(o);
  });
  return out;
}
function kwUnpack(d) {
  var k = kwStore(),
    r = kwMerge(d, k.wcats, k.work, uid, function (u) {
      var id = uid('img');
      IMG.put(id, u);
      return id;
    });
  r.wcats.forEach(function (c) {
    k.wcats.push(c);
  });
  r.work.forEach(function (x) {
    k.work.push(x);
  });
  return { cats: r.wcats.length, items: r.work.length, skip: r.skip };
}
/* AI 整理出来的条目 */
function kwFromAI(j) {
  return aiList(j, ['items', 'entries', '资料', '条目'])
    .map(function (o) {
      if (!o || typeof o !== 'object') return null;
      var kind = kwKindByName(kbPick1(o, ['kind', 'type', '类型'])),
        items = kbPick1(o, ['items', 'list', '清单', '材料']),
        body = kbPick1(o, ['body', 'content', '内容', '正文', 'steps', '步骤']);
      if (Array.isArray(body))
        body = body
          .map(function (b) {
            return b && typeof b === 'object'
              ? (b.t || b.name || b.title || '') + (b.d || b.desc ? '：' + (b.d || b.desc) : '')
              : b;
          })
          .join('\n');
      if (!kind) kind = Array.isArray(items) && items.length ? 'list' : 'note';
      if (kind === 'rec') kind = 'note';
      var x = kwNormItem({
        kind: kind,
        title: kbPick1(o, ['title', '标题', 'name']),
        body: body,
        items: kind === 'list' ? (Array.isArray(items) ? items : undefined) : undefined,
        due: kbPick1(o, ['due', 'deadline', '截止', '截止日期']),
        tags: kbPick1(o, ['tags', '标签']) || [],
      });
      x.cat = String(kbPick1(o, ['cat', 'category', '分类']) || '').trim();
      return kwHas(x) ? x : null;
    })
    .filter(Boolean);
}

export {
  kwMigrate,
  KW_TALK,
  KW_VISIT,
  kwNormItem,
  kwMerge,
  kwLogLabels,
  kwLogFull,
  kwTermContext,
  kwLogBrief,
  kwDocs,
  kwCat,
  kwTermStart,
  kwCats,
  kwUpcoming,
  kwDueInfo,
  kwPlans,
  kwLogs,
  kwRecs,
  kwItemsOf,
  kwStore,
  kwHay,
  kwKind,
  kwSteps,
  KW_DTS,
  kwItem,
  kwText,
  kwAddCat,
  KW_KINDS,
  kwLogCover,
  kwLog,
  kwLogText,
  KW_WAYS,
  kwNormLog,
  KW_RKS,
  kwDateText,
  KW_LVS,
  kwDate,
  kwUnpack,
  kwPack,
  kwFromAI,
  kwContext,
  kwRecContext,
};
