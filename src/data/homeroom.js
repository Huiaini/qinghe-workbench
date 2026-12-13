import { rng, hash } from '../utils/groups.js';
import { subjectsPreset, splitEven } from '../stores/homeroom.js';
import { pad2, clamp, todayStr } from '../utils/common.js';
import { byNo } from '../stores/classes.js';
/* ---------- 示例数据：初二（3）班是班主任班 ---------- */
function addDemoHomeroom(s) {
  const birthYear = new Date().getFullYear() - 14;
  var R = rng(20261104);
  function pick(a) {
    return a[Math.floor(R() * a.length)];
  }
  function gauss() {
    var u = 1 - R(),
      v = R();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
  }
  var st = s.settings,
    c = s.classes.filter(function (k) {
      return k.id === 'c3';
    })[0];
  if (!c) return;
  st.hr = 'c3';
  st.subjects = subjectsPreset('初中');
  st.hrNote = '周五前交秋游安全回执';
  var own = st.teacher.subject || '数学';
  // 用最近一次考试的数学成绩估计每个人的学习水平，让档案、各科成绩和数学对得上
  var lastEx = s.exams[s.exams.length - 1],
    lvl = {};
  c.students.forEach(function (x) {
    var row = lastEx.scores[x.id] || {},
      t = 0,
      n = 0;
    lastEx.parts.forEach(function (p) {
      if (typeof row[p.name] === 'number') {
        t += row[p.name] / p.full;
        n++;
      }
    });
    lvl[x.id] = n ? t / n : 0.7;
  });
  var SUR =
    '王李张刘陈杨赵黄周吴徐孙胡朱高林何郭马罗梁宋郑谢韩唐冯于董萧程曹袁邓许傅沈曾彭吕苏卢蒋蔡贾丁魏薛叶'.split(
      '',
    );
  var DADS = '建国 志强 海涛 晓东 立新 伟 军 磊 勇 斌 浩 鹏'.split(' ');
  var MOMS = '丽 静 敏 燕 芳 娟 霞 婷 红梅 晓燕 秀英 慧'.split(' ');
  var JOBS = [
    '工程师',
    '个体经营',
    '教师',
    '医生',
    '公务员',
    '销售',
    '工人',
    '司机',
    '会计',
    '自由职业',
    '务农',
    '企业职员',
  ];
  var PERS = [
    '开朗大方，乐于助人',
    '内向安静，做事认真细致',
    '活泼好动，集体荣誉感强',
    '有主见，组织能力强',
    '心思细腻，比较敏感',
    '幽默风趣，人缘好',
    '踏实稳重，责任心强',
    '好胜心强，不服输',
  ];
  var HEALTH = ['', '', '', '', '轻度近视，已配眼镜', '对花生过敏', '有哮喘史，体育课需注意', '', ''];
  var today = new Date();
  c.students.forEach(function (x, i) {
    var sur = x.name.charAt(0),
      a = (lvl[x.id] - 0.72) / 0.12;
    var by = R() < 0.72 ? birthYear : birthYear + 1,
      bm = by === birthYear ? 9 + Math.floor(R() * 4) : 1 + Math.floor(R() * 8),
      bd = 1 + Math.floor(R() * 28);
    x.birthday = by + '-' + pad2(bm) + '-' + pad2(bd);
    var fam = R() < 0.74 ? '双亲家庭' : pick(['单亲家庭', '隔代抚养', '父母在外务工', '重组家庭']);
    var parents = [];
    if (fam !== '隔代抚养' && fam !== '父母在外务工') {
      if (fam !== '单亲家庭' || R() < 0.3)
        parents.push({
          name: sur + pick(DADS),
          rel: '父亲',
          phone: '1380000' + pad2(Math.floor(R() * 100)) + pad2(Math.floor(R() * 100)),
          job: pick(JOBS),
        });
      parents.push({
        name: pick(SUR) + pick(MOMS),
        rel: '母亲',
        phone: '1390000' + pad2(Math.floor(R() * 100)) + pad2(Math.floor(R() * 100)),
        job: pick(JOBS),
      });
    } else {
      var gp = pick([
        ['奶奶', '祖母'],
        ['爷爷', '祖父'],
        ['外婆', '外祖母'],
      ]);
      parents.push({
        name: (gp[0] === '外婆' ? pick(SUR) : sur) + gp[0],
        rel: gp[1],
        phone: '1370000' + pad2(Math.floor(R() * 100)) + pad2(Math.floor(R() * 100)),
        job: '退休',
      });
      if (fam === '父母在外务工')
        parents.push({
          name: sur + pick(DADS),
          rel: '父亲',
          phone: '1380000' + pad2(Math.floor(R() * 100)) + pad2(Math.floor(R() * 100)),
          job: '在外务工',
        });
    }
    x.parents = parents;
    x.family = fam;
    x.familyNote = {
      双亲家庭: pick([
        '父母都很重视学习，每周会主动沟通一次',
        '家庭氛围好，周末常带孩子参加户外活动',
        '父母工作较忙，平时主要是妈妈辅导作业',
        '二孩家庭，有一个上小学的妹妹',
        '家长配合度高，家长群里回复及时',
      ]),
      单亲家庭: '跟随妈妈生活，妈妈工作时间长，孩子比较独立',
      隔代抚养: '父母在外地工作，由奶奶照顾，作业主要靠自觉',
      父母在外务工: '父母在外省务工，春节回家，平时跟爷爷奶奶生活',
      重组家庭: '重组家庭，与继父关系还在磨合，需要多关心情绪',
    }[fam];
    if (fam === '父母在外务工' && x.tags.indexOf('留守') < 0) x.tags.push('留守');
    if (fam === '单亲家庭' && x.tags.indexOf('单亲') < 0) x.tags.push('单亲');
    x.boarding = R() < 0.18;
    if (x.boarding) x.tags.push('住校');
    if (R() < 0.12) x.tags.push(pick(['体育特长', '文艺特长']));
    x.study =
      a > 0.9
        ? pick([
            '学习主动，思维活跃，作业质量高',
            '成绩稳定在前列，理科是强项',
            '自主学习能力强，可以带动小组同学',
          ])
        : a > -0.4
          ? pick([
              '基础扎实，偶有粗心，需要加强错题整理',
              '上课认真但不太敢举手发言',
              '文科较好，理科计算容易失分',
              '学习态度端正，成绩有上升空间',
            ])
          : pick([
              '学习习惯还在养成，上课容易走神，需多鼓励',
              '基础比较薄弱，英语单词积累不够',
              '作业偶尔拖欠，需要家校配合督促',
            ]);
    x.personality = pick(PERS);
    x.health = pick(HEALTH);
    x.role = '';
  });
  function sampleBirthday(date, year) {
    const month = date.getMonth();
    return (
      year +
      '-' +
      pad2(month + 1) +
      '-' +
      pad2(Math.min(date.getDate(), new Date(year, month + 1, 0).getDate()))
    );
  }
  c.students[3].birthday = sampleBirthday(today, birthYear);
  var d2 = new Date(today.getTime() + 3 * 86400000);
  c.students[11].birthday = sampleBirthday(d2, birthYear + 1);
  // 班干部
  var byA = c.students.slice().sort(function (p, q) {
    return lvl[q.id] - lvl[p.id];
  });
  var rep = c.students.filter(function (x) {
    return x.tags.indexOf('课代表') >= 0;
  })[0];
  if (rep) rep.role = own + '课代表';
  [
    '班长',
    '学习委员',
    '副班长',
    '语文课代表',
    '英语课代表',
    '物理课代表',
    '纪律委员',
    '体育委员',
    '文艺委员',
    '劳动委员',
  ].forEach(function (rl, k) {
    var cand = byA[(k * 3 + 1) % byA.length];
    if (!cand.role) cand.role = rl;
  });
  c.students.forEach(function (x) {
    if (x.role === '体育委员' && x.tags.indexOf('体育特长') < 0) x.tags.push('体育特长');
  });
  // 其他科目成绩：只在班主任班录
  var base = { 语文: 0.79, 英语: 0.75, 物理: 0.72, 道法: 0.82, 历史: 0.8, 生物: 0.8 };
  s.exams.forEach(function (ex, ei) {
    var names = ei < 2 ? ['语文', '英语', '生物', '道法', '历史'] : ['语文', '英语', '物理', '道法', '历史'];
    ex.subs = names
      .filter(function (n) {
        return n !== own;
      })
      .map(function (n) {
        return { name: n, full: /语文|英语/.test(n) ? 120 : 100 };
      });
    ex.ss = {};
    c.students.forEach(function (x) {
      var row = {},
        a = (lvl[x.id] - 0.72) / 0.12,
        tilt = ((hash(x.id) % 7) - 3) / 100;
      ex.subs.forEach(function (sb, si) {
        var p = clamp(base[sb.name] + 0.075 * a + (si % 2 ? tilt : -tilt) + 0.04 * gauss(), 0.3, 0.98);
        row[sb.name] = Math.round(p * sb.full * 2) / 2;
      });
      ex.ss[x.id] = row;
    });
  });
  var ab = s.exams[3].ss[c.students[20].id];
  if (ab) ab['英语'] = null;
  // 考勤
  var tday = todayStr();
  s.attendance[tday] = {};
  s.attendance[tday][c.students[7].id] = 'leave';
  s.attendance[tday][c.students[30].id] = 'late';
  for (var dd = 1; dd < 20; dd++) {
    var dt = new Date(today.getTime() - dd * 86400000);
    if (dt.getDay() === 0 || dt.getDay() === 6) continue;
    var rec = {};
    if (R() < 0.6) rec[pick(c.students).id] = pick(['leave', 'late', 'leave', 'absent']);
    if (R() < 0.3) rec[pick(c.students).id] = 'late';
    s.attendance[todayStr(dt)] = rec;
  }
  // 成长记录
  [
    [5, '谈话', '期中前感冒请假两天，返校后主动找各科老师补齐笔记，状态已恢复'],
    [0, '表扬', '主动帮助同学讲解数学错题，在班会上提出表扬'],
    [9, '家访', '家访：奶奶反映晚上玩手机时间偏长，约定每天 9 点交手机'],
    [2, '获奖', '校运会 400 米第二名'],
    [14, '谈话', '最近上课注意力不集中，谈话后表示愿意调整作息'],
    [21, '提醒', '连续两次作业未按时提交，已与家长电话沟通'],
    [6, '获奖', '区作文比赛二等奖'],
    [17, '表扬', '主动承担黑板报设计，排版和配色很用心'],
  ].forEach(function (rc, k) {
    s.records.push({
      id: 'r' + k,
      sid: c.students[(k * 7 + 3) % c.students.length].id,
      type: rc[1],
      text: rc[2],
      date: todayStr(new Date(today.getTime() - rc[0] * 86400000)),
    });
  });
  // 班级课表：我自己的数学课由课表自动带入，其余格子是其他科目
  var CT = {
    1: ['语文', null, '语文', '英语', '物理', '道法', '体育', '历史', '自习'],
    2: ['英语', '语文', '英语', '物理', null, '地理', '生物', '音乐', '自习'],
    3: ['语文', '英语', '语文', '历史', '体育', '物理', '美术', null, '自习'],
    4: ['英语', '物理', '语文', '英语', '道法', null, '信息', '体育', '自习'],
    5: ['语文', '英语', '历史', null, '语文', '生物', '地理', '班会', ''],
  };
  var ctt = cttOfState(s, 'c3');
  Object.keys(CT).forEach(function (w) {
    CT[w].forEach(function (sub, i) {
      if (sub) ctt[w + '|p' + i] = sub;
    });
  });
  // 值日表：按学号分成 5 组，周一到周五轮
  var parts = splitEven(c.students.slice().sort(byNo), 5),
    du = {};
  for (var w = 1; w <= 5; w++)
    du[w] = parts[w - 1].map(function (x) {
      return x.id;
    });
  s.duty.c3 = du;
  s.todos.unshift({ id: 't0', text: '周五前收齐 3 班秋游安全回执', done: false });
}
function cttOfState(s, cid) {
  if (!s.ctt[cid]) s.ctt[cid] = {};
  return s.ctt[cid];
}

export { addDemoHomeroom };
