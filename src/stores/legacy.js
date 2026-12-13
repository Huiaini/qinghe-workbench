import { defaultState, periodsPreset, CLASS_COLORS } from './schema.js';
import { subjectsPreset } from './homeroom.js';
import { normLayout, byNo } from './classes.js';
import { todayStr, uid } from '../utils/common.js';
import { demoState } from '../data/demo.js';
/* ---------- 从 v1.1（单个班主任班）迁移 ---------- */
function looksV11(d) {
  return d && d.settings && Array.isArray(d.students) && !Array.isArray(d.classes);
}
function fromV11(o) {
  var s = defaultState(),
    os = o.settings || {},
    t = os.teacher || {};
  var st = s.settings;
  ['school', 'stage', 'grade', 'term', 'termStart', 'anim', 'lastBackup', 'maskSeq'].forEach(function (k) {
    if (os[k] !== undefined) st[k] = os[k];
  });
  st.teacher = { name: t.name || '老师', gender: t.gender === 'M' ? 'M' : 'F', subject: t.subject || '' };
  if (os.countdown) st.countdown = { label: os.countdown.label || '期末考试', date: os.countdown.date || '' };
  if (os.ai) st.ai = os.ai;
  if (Array.isArray(os.reasons) && os.reasons.length) st.reasons = os.reasons;
  if (Array.isArray(os.subjects) && os.subjects.length)
    st.subjects = os.subjects
      .filter(function (x) {
        return x && x.name;
      })
      .map(function (x) {
        return { name: x.name, full: +x.full > 0 ? +x.full : 100 };
      });
  else st.subjects = subjectsPreset(st.stage);
  st.periods = periodsPreset(st.stage);
  st.boardLeft = os.boardLeft || '';
  st.hrNote = String(os.boardRight || '')
    .split('\n')
    .filter(function (l) {
      return l.trim() && !/^值日/.test(l.trim());
    })
    .join('\n');
  st.onboarded = true;
  var cid = 'c' + Date.now().toString(36);
  var lo = {
    per: [1, 2, 3].indexOf(+os.desk) >= 0 ? +os.desk : 2,
    auto: false,
    groups: +os.cols || +os.pairs || 4,
    rows: +os.rows || 6,
    order: os.seatOrder === 'col' ? 'col' : 'row',
    side: { l: +os.podL || 0, r: +os.podR || 0 },
  };
  var seats = {},
    stus = (o.students || []).filter(function (x) {
      return x && x.id && x.name;
    });
  stus.forEach(function (x) {
    var k = x.seat;
    if (!k) return;
    var m = /^pod([LR])(\d)$/.exec(k);
    seats[x.id] = m ? m[1] + (+m[2] - 1) : k;
    delete x.seat;
    delete x.group;
  });
  stus.forEach(function (x) {
    if (!Array.isArray(x.tags)) x.tags = [];
    if (!Array.isArray(x.comments)) x.comments = [];
    if (!Array.isArray(x.parents)) x.parents = [];
    if (x.note === undefined) x.note = '';
  });
  s.classes = [
    {
      id: cid,
      name: os.className || '我的班级',
      room: os.room || '',
      color: 1,
      students: stus,
      seats: seats,
      layout: normLayout(lo),
    },
  ];
  st.hr = cid;
  st.cur = cid;
  var own = st.teacher.subject;
  s.exams = (o.exams || [])
    .filter(function (e) {
      return e && e.id;
    })
    .map(function (e) {
      var subs = (e.subjects || []).filter(function (x) {
        return x && x.name;
      });
      var mine = own
        ? subs.filter(function (x) {
            return x.name === own;
          })[0]
        : null;
      var nx = {
        id: e.id,
        name: e.name || '考试',
        date: e.date || todayStr(),
        type: e.type || '其他',
        cids: [cid],
        own: !!mine,
        parts: [{ name: '成绩', full: mine ? +mine.full || 100 : 100 }],
        scores: {},
        subs: subs
          .filter(function (x) {
            return x !== mine;
          })
          .map(function (x) {
            return { name: x.name, full: +x.full > 0 ? +x.full : 100 };
          }),
        ss: {},
      };
      Object.keys(e.scores || {}).forEach(function (sid) {
        var row = e.scores[sid] || {};
        if (mine && row[mine.name] !== undefined) nx.scores[sid] = { 成绩: row[mine.name] };
        nx.subs.forEach(function (sb) {
          if (row[sb.name] !== undefined) {
            if (!nx.ss[sid]) nx.ss[sid] = {};
            nx.ss[sid][sb.name] = row[sb.name];
          }
        });
      });
      return nx;
    });
  s.attendance = o.attendance && typeof o.attendance === 'object' ? o.attendance : {};
  s.points = (o.points || [])
    .filter(function (p) {
      return p && p.sid;
    })
    .map(function (p) {
      p.cid = cid;
      return p;
    });
  s.records = Array.isArray(o.records) ? o.records : [];
  s.todos = Array.isArray(o.todos) ? o.todos : [];
  s.chats = Array.isArray(o.chats) ? o.chats : [];
  s.demo = !!o.demo;
  s.from = 'v1.1';
  return s;
}

/* ---------- 两个旧版都用过：任课教师工作台的数据为底，把 v1.1 的班合并进来设为班主任班 ---------- */
function mergeLegacy(base, v) {
  if (v.demo && !base.demo) {
    base.from = 'rk';
    return base;
  }
  if (base.demo && !v.demo) return v;
  if (base.demo && v.demo) {
    var dm = demoState();
    dm.settings.teacher = base.settings.teacher;
    dm.settings.ai = base.settings.ai;
    dm.from = 'demo';
    return dm;
  }
  var vc = v.classes[0],
    st = base.settings,
    vs = v.settings,
    idm = {};
  function nn(x) {
    return String(x || '').replace(/[\s（）()班]/g, '');
  }
  function re(sid) {
    return idm[sid] || sid;
  }
  function remap(o) {
    var n = {};
    Object.keys(o || {}).forEach(function (k) {
      n[re(k)] = o[k];
    });
    return n;
  }
  var target = base.classes.filter(function (c) {
    return nn(c.name) === nn(vc.name);
  })[0];
  if (target) {
    // 同名的班，名单大半对得上才算同一个班
    var names = {};
    target.students.forEach(function (x) {
      names[x.name] = 1;
    });
    var hit = vc.students.filter(function (x) {
      return names[x.name];
    }).length;
    if (!vc.students.length || hit / vc.students.length < 0.5) {
      vc.name = vc.name + '（班主任）';
      target = null;
    }
  }
  if (target) {
    // 每个学生只能对上一次：先按姓名 + 学号对，再按姓名；同名的按学号顺序一一配对，不会把两个人并成一个
    var pool = target.students.slice().sort(byNo);
    function take(x) {
      var c1 = pool.filter(function (m) {
        return m.name === x.name && x.no && String(m.no) === String(x.no);
      });
      var c = c1.length
        ? c1
        : pool.filter(function (m) {
            return m.name === x.name;
          });
      if (!c.length) return null;
      pool.splice(pool.indexOf(c[0]), 1);
      return c[0];
    }
    vc.students
      .slice()
      .sort(byNo)
      .forEach(function (x) {
        var m = take(x);
        if (!m) {
          idm[x.id] = uid('stu');
          x.id = idm[x.id];
          target.students.push(x);
          return;
        }
        idm[x.id] = m.id;
        [
          'birthday',
          'role',
          'family',
          'familyNote',
          'study',
          'personality',
          'health',
          'boarding',
          'no',
          'note',
        ].forEach(function (k) {
          if (x[k] !== undefined && x[k] !== '' && (m[k] === undefined || m[k] === '')) m[k] = x[k];
        });
        if ((!m.parents || !m.parents.length) && (x.parents || []).length) m.parents = x.parents;
        (x.tags || []).forEach(function (t) {
          if ((m.tags || (m.tags = [])).indexOf(t) < 0) m.tags.push(t);
        });
        m.comments = (m.comments || []).concat(x.comments || []);
      });
  } else {
    target = vc;
    vc.students.forEach(function (x) {
      idm[x.id] = uid('stu');
      x.id = idm[x.id];
    });
    vc.seats = remap(vc.seats);
    var used = {};
    base.classes.forEach(function (c) {
      used[(c.color || 0) % CLASS_COLORS.length] = 1;
    });
    for (var ci = 0; ci < CLASS_COLORS.length; ci++)
      if (!used[ci]) {
        vc.color = ci;
        break;
      }
    base.classes.unshift(vc);
  }
  var tid = target.id;
  st.hr = tid;
  st.cur = tid;
  st.subjects = vs.subjects;
  st.hrNote = vs.hrNote;
  st.boardLeft = vs.boardLeft;
  Object.keys(v.attendance).forEach(function (d) {
    var day = base.attendance[d] || (base.attendance[d] = {});
    Object.keys(v.attendance[d]).forEach(function (sid) {
      day[re(sid)] = v.attendance[d][sid];
    });
  });
  v.records.forEach(function (r) {
    r.sid = re(r.sid);
    base.records.push(r);
  });
  v.points.forEach(function (p) {
    p.sid = re(p.sid);
    p.cid = tid;
    base.points.push(p);
  });
  base.todos = base.todos.concat(v.todos);
  base.chats = base.chats.concat(v.chats);
  v.exams.forEach(function (e) {
    var be = base.exams.filter(function (x) {
      return x.name === e.name && (x.cids.indexOf(tid) >= 0 || (x.date === e.date && x.parts.length === 1));
    })[0];
    if (!be) {
      e.id = uid('ex');
      e.cids = [tid];
      e.scores = remap(e.scores);
      e.ss = remap(e.ss);
      base.exams.push(e);
      return;
    }
    if (be.cids.indexOf(tid) < 0) be.cids.push(tid);
    be.subs = be.subs || [];
    be.ss = be.ss || {};
    e.subs.forEach(function (sb) {
      if (
        !be.subs.some(function (q) {
          return q.name === sb.name;
        })
      )
        be.subs.push(sb);
    });
    var ss = remap(e.ss);
    Object.keys(ss).forEach(function (sid) {
      var r = be.ss[sid] || (be.ss[sid] = {});
      Object.keys(ss[sid]).forEach(function (k) {
        r[k] = ss[sid][k];
      });
    });
    if (e.own && be.own !== false && be.parts.length === 1) {
      var sc = remap(e.scores);
      Object.keys(sc).forEach(function (sid) {
        if (!be.scores[sid]) {
          be.scores[sid] = {};
          be.scores[sid][be.parts[0].name] = sc[sid]['成绩'];
        }
      });
    }
  });
  base.from = 'merge';
  return base;
}

export { looksV11, mergeLegacy, fromV11 };
