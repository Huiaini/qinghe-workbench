import { uid, deepClone } from '../utils/common.js';
import { CW } from '../courseware/registry.js';
import { prepMigrate } from '../stores/materials.js';
/* ---------- 示例数据：初二数学的三份课件、一份备好的教案 ---------- */
function cwDemo(s) {
  function sc(type, title, p) {
    return { id: uid('sc'), type: type, title: title, p: p };
  }
  function geo(kind, title) {
    var pr =
      CW.types.geo.presets.filter(function (x) {
        return x.p.kind === kind;
      })[0] || CW.types.geo.presets[0];
    return sc('geo', title || pr.title, deepClone(pr.p));
  }
  var t0 = Date.now(),
    day = 86400000,
    by = s.settings.teacher.name || '';
  function unit(re) {
    var u = s.units.filter(function (x) {
      return re.test(x.name);
    })[0];
    return u ? u.id : '';
  }
  var A = {
    id: uid('cw'),
    title: '11.2 与三角形有关的角',
    sub: '数学',
    ct: t0 - 40 * day,
    ut: t0 - 9 * day,
    scenes: [
      sc('cover', '11.2 与三角形有关的角', {
        sub: '人教版 八年级上册 · 第十一章 三角形',
        goals: [
          '会用平行线的性质证明三角形内角和定理',
          '能用内角和定理求三角形中未知的角',
          '了解三角形的外角和它的性质',
        ],
        by: by,
        tone: 'blue',
      }),
      geo('anglesum', '拖一拖：三个内角加起来是多少？'),
      sc('steps', '证明：三角形内角和定理', {
        problem: '已知：△ABC。求证：∠A + ∠B + ∠C = 180°。',
        steps: [
          { t: '过点 A 作直线 l ∥ BC', note: '添辅助线：把三个角「搬」到同一条直线上' },
          { t: '∠B = ∠1，∠C = ∠2', note: '两直线平行，内错角相等' },
          { t: '∠1 + ∠BAC + ∠2 = 180°', note: '平角的定义' },
          { t: '∴ ∠B + ∠BAC + ∠C = 180°', note: '等量代换' },
        ],
        end: '证明的关键：用平行线把三个内角转化成一个平角。',
      }),
      sc('quiz', '随堂练习', {
        qs: [
          {
            stem: '在 △ABC 中，∠A = 50°，∠B = 60°，则 ∠C 的度数是（　　）',
            opts: ['60°', '70°', '80°', '110°'],
            ans: 'B',
            ana: '∠C = 180° − 50° − 60° = 70°。',
          },
          {
            stem: '一个三角形三个内角的度数之比是 1 : 2 : 3，这个三角形是（　　）',
            opts: ['锐角三角形', '直角三角形', '钝角三角形', '等腰三角形'],
            ans: 'B',
            ana: '三个角分别是 30°、60°、90°，最大的角是直角。',
          },
          { stem: '直角三角形的两个锐角互余。', ans: '对', ana: '两个锐角的和是 180° − 90° = 90°。' },
        ],
      }),
      sc('timer', '小组讨论', {
        topic: '除了过顶点 A 作平行线，还有别的添辅助线的办法吗？小组里画一画、说一说。',
        mins: 3,
        tips: ['先独立想 30 秒', '每组至少找到一种不同的方法，派代表上台讲'],
      }),
    ],
  };
  var B = {
    id: uid('cw'),
    title: '14.2 乘法公式 · 平方差公式',
    sub: '数学',
    ct: t0 - 6 * day,
    ut: t0 - 1 * day,
    scenes: [
      sc('cover', '14.2.1 平方差公式', {
        sub: '人教版 八年级上册 · 第十四章 整式的乘法与因式分解',
        goals: [
          '经历平方差公式的推导过程，知道公式的结构特征',
          '会用平方差公式进行简单的计算',
          '体会从特殊到一般、数形结合的思想',
        ],
        by: by,
        tone: 'violet',
      }),
      sc('text', '先算一算，找规律', {
        body: '计算下面各题，观察结果有什么规律。\n- $(x+1)(x-1) = x^2 - 1$\n- $(m+2)(m-2) = m^2 - 4$\n- $(2x+1)(2x-1) = 4x^2 - 1$\n**猜想**：$(a+b)(a-b) = a^2 - b^2$',
      }),
      sc('steps', '公式的推导', {
        problem: '用多项式乘法验证：$(a+b)(a-b) = a^2 - b^2$',
        steps: [
          { t: '$(a+b)(a-b) = a^2 - ab + ab - b^2$', note: '多项式乘多项式，逐项相乘' },
          { t: '$= a^2 - b^2$', note: '$-ab$ 和 $+ab$ 互相抵消' },
        ],
        end: '两个数的和与这两个数的差的积，等于这两个数的平方差。',
      }),
      sc('steps', '例题', {
        problem: '运用平方差公式计算：$(3x+2)(3x-2)$',
        steps: [
          { t: '对照公式：$a = 3x$，$b = 2$', note: '先找准谁是 a、谁是 b' },
          { t: '$(3x+2)(3x-2) = (3x)^2 - 2^2$', note: '注意 $3x$ 要整体平方' },
          { t: '$= 9x^2 - 4$', note: '' },
        ],
        end: '相同的项当 a，相反的项当 b；a、b 可以是数，也可以是式子。',
      }),
      sc('quiz', '随堂练习', {
        qs: [
          {
            stem: '下列各式中，能用平方差公式计算的是（　　）',
            opts: ['$(a+b)(b+a)$', '$(a-b)(b-a)$', '$(a+b)(a-b)$', '$(a+b)(-a-b)$'],
            ans: 'C',
            ana: 'A 是 $(a+b)^2$；B、D 提出负号以后是 $-(a-b)^2$、$-(a+b)^2$；只有 C 是「和乘差」。',
          },
          {
            stem: '计算 $(2a+3)(2a-3)$ 的结果是（　　）',
            opts: ['$4a^2-9$', '$2a^2-9$', '$4a^2-6$', '$4a^2+9$'],
            ans: 'A',
            ana: '$(2a)^2 - 3^2 = 4a^2 - 9$。',
          },
          {
            stem: '计算 $102 \\times 98$ 可以写成 $(100+2)(100-2)$，结果是 9996。',
            ans: '对',
            ana: '$100^2 - 2^2 = 10000 - 4 = 9996$。',
          },
        ],
      }),
      sc('timer', '动手拼一拼', {
        topic:
          '用一张边长为 a 的正方形纸片，剪去一个边长为 b 的小正方形，把剩下的部分拼成一个长方形。你能用它说明 $a^2 - b^2 = (a+b)(a-b)$ 吗？',
        mins: 4,
        tips: ['两人一组，一人剪、一人拼', '拼好以后说一说：长方形的长和宽各是多少'],
      }),
      sc('tree', '课堂小结', {
        outline:
          '平方差公式\n  公式：(a+b)(a−b) = a² − b²\n  结构特征\n    左边：两个二项式相乘，一项相同、一项相反\n    右边：相同项的平方减去相反项的平方\n  注意\n    a、b 可以是数，也可以是式子\n    先判断能不能用，再找准 a 和 b',
      }),
    ],
  };
  var C = {
    id: uid('cw'),
    title: '13.1 轴对称',
    sub: '数学',
    ct: t0 - 20 * day,
    ut: t0 - 15 * day,
    scenes: [
      sc('cover', '13.1 轴对称', {
        sub: '人教版 八年级上册 · 第十三章 轴对称',
        goals: ['认识轴对称图形和两个图形成轴对称', '知道对称轴垂直平分对应点所连的线段'],
        by: by,
        tone: 'teal',
      }),
      geo('transform', '拖一拖：图形的轴对称'),
    ],
  };
  s.cw = [A, B, C];
  var p = {
    id: uid('pp'),
    title: '14.2 乘法公式（第 1 课时：平方差公式）',
    sub: '数学',
    kind: '新授课',
    mins: 45,
    uid: unit(/14\.2/),
    cwId: B.id,
    st: 'ready',
    ct: t0 - 6 * day,
    ut: t0 - 1 * day,
    reflect: '',
    notes:
      '【学习目标】\n能说出平方差公式的推导过程和结构特征\n会用平方差公式进行简单的计算\n\n【重点难点】\n重点：平方差公式的推导和运用\n难点：准确找出公式里的 a 和 b，注意 (3x)² 不要写成 3x²\n\n【板书设计】\n(a+b)(a−b) = a² − b²　　相同的项 a，相反的项 b\n例：(3x+2)(3x−2) = (3x)² − 2² = 9x² − 4\n\n【作业】\n基础：教材练习第 1、2 题\n提高：习题 14.2 第 1 题',
    segs: [
      {
        n: '复习引入',
        m: 5,
        t: '出示三道多项式乘法题，学生快速计算；追问：结果有什么共同点？',
        cw: B.scenes[1].id,
      },
      {
        n: '探究新知',
        m: 14,
        t: '用多项式乘法验证猜想，板书公式，讲清「相同项、相反项」；两人一组剪拼纸片，用面积解释公式',
        cw: B.scenes[2].id,
      },
      { n: '例题讲解', m: 10, t: '讲例题，强调先找 a、b，注意整体平方', cw: B.scenes[3].id },
      { n: '巩固练习', m: 11, t: '课件的随堂练习当堂检测，举手表决，错得多的题再讲', cw: B.scenes[4].id },
      { n: '小结作业', m: 5, t: '用结构图回顾，布置分层作业', cw: B.scenes[6].id },
    ].map(function (g) {
      g.id = uid('sg');
      return g;
    }),
    handout:
      '## 学习目标\n\n- 能说出平方差公式的推导过程和结构特征\n- 会用平方差公式进行简单的计算\n\n## 知识梳理\n\n平方差公式：$(a+b)(a-b)$ = ________\n\n用文字说：两个数的 ____ 与这两个数的 ____ 的积，等于这两个数的 ________。\n\n## 例题\n\n1. 计算：$(3x+2)(3x-2)$\n2. 计算：$(-x+2y)(-x-2y)$\n\n## 当堂练习\n\n3. 计算：$(a+3b)(a-3b)$\n4. 计算：$(2x+5)(2x-5)$\n5. 用简便方法计算：$51 \\times 49$\n\n## 课后作业\n\n- 基础：教材练习第 1、2 题\n- 提高：习题 14.2 第 1 题',
    answer:
      '1. $(3x)^2 - 2^2 = 9x^2 - 4$\n2. $(-x)^2 - (2y)^2 = x^2 - 4y^2$\n3. $a^2 - 9b^2$\n4. $4x^2 - 25$\n5. $(50+1)(50-1) = 2500 - 1 = 2499$',
  };
  B.prepId = p.id;
  var u2 = s.units.filter(function (x) {
    return /14\.1/.test(x.name);
  })[0];
  var p2 = {
    id: uid('pp'),
    title: u2 ? u2.name + '（第 1 课时）' : '整式的乘法（第 1 课时）',
    sub: '数学',
    kind: '新授课',
    mins: 45,
    uid: u2 ? u2.id : '',
    cwId: '',
    st: 'draft',
    ct: t0 - 2 * day,
    ut: t0 - 2 * day,
    reflect: '',
    notes: '',
    handout: '',
    answer: '',
    segs: [
      ['复习引入', 5],
      ['探究新知', 15],
      ['例题讲解', 10],
      ['巩固练习', 10],
      ['小结作业', 5],
    ].map(function (x) {
      return { id: uid('sg'), n: x[0], m: x[1], t: '' };
    }),
  };
  s.prep = [p, p2];
  prepMigrate(s);
  return s;
}

export { cwDemo };
