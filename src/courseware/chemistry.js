import { CW_PARTS } from './parts.js';
/* =========================================================
   互动课件 · 化学：分子模型（可以转着看）、方程式配平、虚拟实验（步骤卡 + 操作反馈）
   （运行内核的一部分，规矩同 cw-rt-core.js）
   ========================================================= */
CW_PARTS.push(function (CW) {
  var E = CW.esc,
    el = CW.el,
    G = CW.G,
    C = CW.COL;
  /* 元素：颜色、球棍模型里的半径、比例模型里的半径（埃） */
  var EL = {
    H: ['#f2f2f0', 0.31, 1.1],
    C: ['#3d3d3d', 0.76, 1.7],
    N: ['#3567e6', 0.71, 1.55],
    O: ['#e5483b', 0.66, 1.52],
    F: ['#8fd14f', 0.57, 1.47],
    Na: ['#a070e8', 1.02, 1.9],
    Mg: ['#58b85c', 0.9, 1.73],
    Al: ['#b9a8a0', 0.9, 1.84],
    Si: ['#d8b98a', 1.11, 2.1],
    P: ['#f08a24', 1.07, 1.8],
    S: ['#e6c519', 1.05, 1.8],
    Cl: ['#2fb344', 1.02, 1.75],
    K: ['#8a5ad6', 1.2, 2.2],
    Ca: ['#6fbf3a', 1.1, 2.0],
    Fe: ['#d2691e', 1.0, 1.9],
    Cu: ['#c8803a', 1.0, 1.9],
    Br: ['#a4372c', 1.2, 1.85],
    I: ['#7a3fa0', 1.39, 1.98],
    Mn: ['#9c7ac7', 1.0, 1.9],
    Zn: ['#7d80b0', 1.0, 1.9],
    Ag: ['#c0c0c0', 1.1, 1.9],
    Ba: ['#58a05c', 1.3, 2.1],
  };
  function elem(s) {
    return EL[s] || ['#b0b0ad', 0.9, 1.8];
  }

  CW.chemHTML = function (f) {
    return CW.esc(f).replace(/([A-Za-z\)])(\d+)/g, '$1<sub>$2</sub>');
  };

  /* ---------- 常见分子和晶体（坐标单位：埃） ---------- */
  var T = (function () {
    var k = 1 / Math.sqrt(3);
    return [
      [k, k, k],
      [k, -k, -k],
      [-k, k, -k],
      [-k, -k, k],
    ];
  })();
  function at(e, p, s) {
    return [e, p[0] * (s || 1), p[1] * (s || 1), p[2] * (s || 1)];
  }

  function nearBonds(atoms, d, tol) {
    var b = [];
    for (var i = 0; i < atoms.length; i++)
      for (var j = i + 1; j < atoms.length; j++) {
        var x = atoms[i][1] - atoms[j][1],
          y = atoms[i][2] - atoms[j][2],
          z = atoms[i][3] - atoms[j][3],
          r = Math.sqrt(x * x + y * y + z * z);
        if (Math.abs(r - d) < (tol || 0.08)) b.push([i, j, 1]);
      }
    return b;
  }
  var MOL = {
    H2: {
      name: '氢气',
      f: 'H2',
      shape: '直线形',
      atoms: [
        ['H', -0.37, 0, 0],
        ['H', 0.37, 0, 0],
      ],
      bonds: [[0, 1, 1]],
      note: '两个氢原子共用一对电子（单键）。',
    },
    O2: {
      name: '氧气',
      f: 'O2',
      shape: '直线形',
      atoms: [
        ['O', -0.6, 0, 0],
        ['O', 0.6, 0, 0],
      ],
      bonds: [[0, 1, 2]],
      note: '两个氧原子之间是双键。',
    },
    N2: {
      name: '氮气',
      f: 'N2',
      shape: '直线形',
      atoms: [
        ['N', -0.55, 0, 0],
        ['N', 0.55, 0, 0],
      ],
      bonds: [[0, 1, 3]],
      note: '氮氮三键很牢固，所以氮气的化学性质不活泼。',
    },
    Cl2: {
      name: '氯气',
      f: 'Cl2',
      shape: '直线形',
      atoms: [
        ['Cl', -1, 0, 0],
        ['Cl', 1, 0, 0],
      ],
      bonds: [[0, 1, 1]],
    },
    HCl: {
      name: '氯化氢',
      f: 'HCl',
      shape: '直线形',
      atoms: [
        ['H', -0.95, 0, 0],
        ['Cl', 0.32, 0, 0],
      ],
      bonds: [[0, 1, 1]],
      note: '共用电子对偏向氯原子，是极性分子。',
    },
    CO: {
      name: '一氧化碳',
      f: 'CO',
      shape: '直线形',
      atoms: [
        ['C', -0.56, 0, 0],
        ['O', 0.57, 0, 0],
      ],
      bonds: [[0, 1, 3]],
    },
    H2O: {
      name: '水',
      f: 'H2O',
      shape: 'V 形（角形）',
      angle: '104.5°',
      atoms: [
        ['O', 0, 0.12, 0],
        ['H', -0.76, -0.47, 0],
        ['H', 0.76, -0.47, 0],
      ],
      bonds: [
        [0, 1, 1],
        [0, 2, 1],
      ],
      note: '氧原子上还有两对孤电子对，把两个 O—H 键「挤」成了 104.5°。',
    },
    CO2: {
      name: '二氧化碳',
      f: 'CO2',
      shape: '直线形',
      angle: '180°',
      atoms: [
        ['C', 0, 0, 0],
        ['O', -1.16, 0, 0],
        ['O', 1.16, 0, 0],
      ],
      bonds: [
        [0, 1, 2],
        [0, 2, 2],
      ],
      note: '两个碳氧双键在一条直线上，是非极性分子。',
    },
    NH3: {
      name: '氨',
      f: 'NH3',
      shape: '三角锥形',
      angle: '107°',
      atoms: [
        ['N', 0, 0.28, 0],
        ['H', 0.94, -0.1, 0],
        ['H', -0.47, -0.1, 0.81],
        ['H', -0.47, -0.1, -0.81],
      ],
      bonds: [
        [0, 1, 1],
        [0, 2, 1],
        [0, 3, 1],
      ],
      note: '氮原子上有一对孤电子对，分子不是平面的。',
    },
    CH4: {
      name: '甲烷',
      f: 'CH4',
      shape: '正四面体',
      angle: '109°28′',
      atoms: [['C', 0, 0, 0]].concat(
        T.map(function (d) {
          return at('H', d, 1.09);
        }),
      ),
      bonds: [
        [0, 1, 1],
        [0, 2, 1],
        [0, 3, 1],
        [0, 4, 1],
      ],
      note: '碳原子在正四面体的中心，四个氢原子在四个顶点，四个 C—H 键完全相同。',
    },
    C2H6: (function () {
      var c1 = [-0.77, 0, 0],
        c2 = [0.77, 0, 0],
        a = [['C'].concat(c1), ['C'].concat(c2)],
        b = [[0, 1, 1]];
      [0, 120, 240].forEach(function (d, i) {
        var r = CW.rad(d),
          r2 = CW.rad(d + 60);
        a.push(['H', c1[0] - 0.36, Math.cos(r) * 1.03, Math.sin(r) * 1.03]);
        b.push([0, 2 + i * 2, 1]);
        a.push(['H', c2[0] + 0.36, Math.cos(r2) * 1.03, Math.sin(r2) * 1.03]);
        b.push([1, 3 + i * 2, 1]);
      });
      return {
        name: '乙烷',
        f: 'C2H6',
        shape: '两个四面体相连',
        angle: '约 109.5°',
        atoms: a,
        bonds: b,
        note: '碳碳单键可以旋转。',
      };
    })(),
    C2H4: {
      name: '乙烯',
      f: 'C2H4',
      shape: '平面形',
      angle: '约 120°',
      atoms: [
        ['C', -0.67, 0, 0],
        ['C', 0.67, 0, 0],
        ['H', -1.24, 0.93, 0],
        ['H', -1.24, -0.93, 0],
        ['H', 1.24, 0.93, 0],
        ['H', 1.24, -0.93, 0],
      ],
      bonds: [
        [0, 1, 2],
        [0, 2, 1],
        [0, 3, 1],
        [1, 4, 1],
        [1, 5, 1],
      ],
      note: '六个原子在同一个平面上；碳碳双键不能旋转，其中一个键容易断开，所以能发生加成反应。',
    },
    C2H2: {
      name: '乙炔',
      f: 'C2H2',
      shape: '直线形',
      angle: '180°',
      atoms: [
        ['C', -0.6, 0, 0],
        ['C', 0.6, 0, 0],
        ['H', -1.66, 0, 0],
        ['H', 1.66, 0, 0],
      ],
      bonds: [
        [0, 1, 3],
        [0, 2, 1],
        [1, 3, 1],
      ],
      note: '四个原子在一条直线上。',
    },
    C6H6: (function () {
      var a = [],
        b = [];
      for (var i = 0; i < 6; i++) {
        var r = CW.rad(i * 60 + 30);
        a.push(['C', Math.cos(r) * 1.4, Math.sin(r) * 1.4, 0]);
      }
      for (i = 0; i < 6; i++) {
        var r2 = CW.rad(i * 60 + 30);
        a.push(['H', Math.cos(r2) * 2.49, Math.sin(r2) * 2.49, 0]);
        b.push([i, (i + 1) % 6, i % 2 ? 1 : 2]);
        b.push([i, i + 6, 1]);
      }
      return {
        name: '苯',
        f: 'C6H6',
        shape: '平面正六边形',
        angle: '120°',
        atoms: a,
        bonds: b,
        note: '图上画成单双键交替，实际上六个碳碳键完全相同，是介于单键和双键之间的特殊的键。',
      };
    })(),
    C2H5OH: {
      name: '乙醇',
      f: 'C2H5OH',
      shape: '—',
      atoms: [
        ['C', -1.27, -0.25, 0],
        ['C', 0, 0.55, 0],
        ['O', 1.15, -0.3, 0],
        ['H', 1.95, 0.2, 0],
        ['H', -2.15, 0.39, 0],
        ['H', -1.3, -0.89, 0.89],
        ['H', -1.3, -0.89, -0.89],
        ['H', 0.03, 1.19, 0.89],
        ['H', 0.03, 1.19, -0.89],
      ],
      bonds: [
        [0, 1, 1],
        [1, 2, 1],
        [2, 3, 1],
        [0, 4, 1],
        [0, 5, 1],
        [0, 6, 1],
        [1, 7, 1],
        [1, 8, 1],
      ],
      note: '官能团是羟基 —OH。和钠反应时断的是 O—H 键。',
    },
    CH3COOH: {
      name: '乙酸',
      f: 'CH3COOH',
      shape: '—',
      atoms: [
        ['C', -1.36, -0.2, 0],
        ['C', 0, 0.42, 0],
        ['O', 0.2, 1.61, 0],
        ['O', 1.03, -0.44, 0],
        ['H', 1.86, 0.06, 0],
        ['H', -2.16, 0.54, 0],
        ['H', -1.47, -0.84, 0.88],
        ['H', -1.47, -0.84, -0.88],
      ],
      bonds: [
        [0, 1, 1],
        [1, 2, 2],
        [1, 3, 1],
        [3, 4, 1],
        [0, 5, 1],
        [0, 6, 1],
        [0, 7, 1],
      ],
      note: '官能团是羧基 —COOH，其中有一个碳氧双键。',
    },
    NaCl: (function () {
      var a = [],
        d = 2.82;
      for (var x = -1; x <= 1; x++)
        for (var y = -1; y <= 1; y++)
          for (var z = -1; z <= 1; z++) a.push([(x + y + z) % 2 === 0 ? 'Cl' : 'Na', x * d, y * d, z * d]);
      return {
        name: '氯化钠晶体',
        f: 'NaCl',
        shape: '立方体晶胞',
        atoms: a,
        bonds: nearBonds(a, d),
        thin: 1,
        ball: 0.62,
        note: '钠离子（紫）和氯离子（绿）交替排列，每个离子周围有 6 个带相反电荷的离子。晶体里没有单个的「NaCl 分子」。',
      };
    })(),
    diamond: (function () {
      var s = 3.567,
        base = [
          [0, 0, 0],
          [0, 0.5, 0.5],
          [0.5, 0, 0.5],
          [0.5, 0.5, 0],
        ],
        a = [],
        seen = {};
      for (var i = -1; i <= 1; i++)
        for (var j = -1; j <= 1; j++)
          for (var k = -1; k <= 1; k++)
            base.forEach(function (b) {
              [
                [0, 0, 0],
                [0.25, 0.25, 0.25],
              ].forEach(function (o) {
                var p = [b[0] + o[0] + i, b[1] + o[1] + j, b[2] + o[2] + k];
                if (
                  p.every(function (v) {
                    return v >= -0.01 && v <= 1.01;
                  })
                ) {
                  var key = p
                    .map(function (v) {
                      return v.toFixed(2);
                    })
                    .join(',');
                  if (!seen[key]) {
                    seen[key] = 1;
                    a.push(['C', (p[0] - 0.5) * s, (p[1] - 0.5) * s, (p[2] - 0.5) * s]);
                  }
                }
              });
            });
      return {
        name: '金刚石',
        f: 'C',
        shape: '正四面体空间网状结构',
        angle: '109°28′',
        atoms: a,
        bonds: nearBonds(a, 1.545),
        ball: 0.7,
        note: '每个碳原子都和周围 4 个碳原子以共价键相连，向空间伸展成网状，所以金刚石硬度很大、熔点很高。',
      };
    })(),
    graphite: (function () {
      var a = [],
        L = 1.42;
      for (var ly = 0; ly < 2; ly++)
        for (var i = -1; i <= 1; i++)
          for (var j = -1; j <= 1; j++) {
            var ox = (i + j * 0.5) * L * Math.sqrt(3) + (ly ? (L * Math.sqrt(3)) / 2 : 0),
              oz = j * L * 1.5 + (ly ? L / 2 : 0),
              y = ly ? -1.67 : 1.67;
            a.push(['C', ox, y, oz]);
            a.push(['C', ox, y, oz + L]);
          }
      return {
        name: '石墨',
        f: 'C',
        shape: '层状结构',
        angle: '120°',
        atoms: a,
        bonds: nearBonds(a, L),
        ball: 0.7,
        note: '同一层里每个碳原子和 3 个碳原子相连，排成正六边形；层与层之间靠较弱的作用力结合，容易滑动，所以石墨质软、能导电。',
      };
    })(),
  };
  CW.MOL = MOL;
  function normMol(m) {
    if (typeof m === 'string') {
      var k = m.replace(/\s/g, '');
      if (MOL[k]) return k;
      var hit = Object.keys(MOL).filter(function (x) {
        return MOL[x].name === k || MOL[x].f === k;
      })[0];
      return hit || null;
    }
    if (!m || typeof m !== 'object') return null;
    if (m.key && MOL[m.key]) return m.key;
    var atoms = CW.arr(m.atoms)
      .map(function (a) {
        return Array.isArray(a)
          ? [CW.str(a[0], 2), CW.num(a[1], 0), CW.num(a[2], 0), CW.num(a[3], 0)]
          : [CW.str(a && (a.e || a.el), 2), CW.num(a && a.x, 0), CW.num(a && a.y, 0), CW.num(a && a.z, 0)];
      })
      .filter(function (a) {
        return a[0];
      })
      .slice(0, 80);
    if (!atoms.length) return null;
    var bonds = CW.arr(m.bonds)
      .map(function (b) {
        return [
          Math.round(CW.num(b[0], -1)),
          Math.round(CW.num(b[1], -1)),
          CW.clamp(Math.round(CW.num(b[2], 1)), 1, 3),
        ];
      })
      .filter(function (b) {
        return b[0] >= 0 && b[1] >= 0 && b[0] < atoms.length && b[1] < atoms.length && b[0] !== b[1];
      });
    return {
      name: CW.str(m.name, 30) || '分子',
      f: CW.str(m.f || m.formula, 30),
      shape: CW.str(m.shape, 30),
      angle: CW.str(m.angle, 30),
      atoms: atoms,
      bonds: bonds,
      note: CW.str(m.note, 300),
    };
  }
  CW.def('mol', {
    name: '分子模型',
    sub: ['化学'],
    ico: '分',
    desc: '立体的分子、晶体结构，拖着转着看',
    ai:
      '{"mols":["H2O","CO2","CH4"],"qs":[{"q":"问题","a":"参考答案"}]}（mols 从这里选：' +
      Object.keys(MOL)
        .map(function (k) {
          return k + ' ' + MOL[k].name;
        })
        .join('、') +
      '；这里没有的分子可以写成 {"name":"名称","f":"化学式","shape":"空间构型","angle":"键角","atoms":[["C",0,0,0],["H",0.63,0.63,0.63]],"bonds":[[0,1,1]],"note":"一句说明"}，坐标单位是埃，bonds 是 [原子序号, 原子序号, 键数]，拿不准就不要写；qs 1–3 个）',
    fields: [
      {
        k: 'mols',
        l: '放哪些分子（一行一个，写化学式或名称）',
        t: 'lines',
        hint:
          '内置：' +
          Object.keys(MOL)
            .map(function (k) {
              return MOL[k].f + ' ' + MOL[k].name;
            })
            .join('、'),
      },
      {
        k: 'qs',
        l: '引导问题',
        t: 'list',
        row: 'q',
        add: '加一个问题',
        of: [
          { k: 'q', l: '问题', t: 'area', rows: 2 },
          { k: 'a', l: '参考答案', t: 'area', rows: 2 },
        ],
      },
    ],
    presets: [
      {
        name: '常见分子的空间结构',
        desc: '水、二氧化碳、氨、甲烷',
        title: '分子的空间结构',
        p: {
          mols: ['H2O', 'CO2', 'NH3', 'CH4'],
          qs: [
            {
              q: '水分子和二氧化碳分子都是三个原子，为什么一个是 V 形、一个是直线形？',
              a: '水分子的氧原子上有两对孤电子对，把两个 O—H 键挤成了 104.5°；二氧化碳的碳原子上没有孤电子对，两个 C=O 键尽量远离，成 180°。',
            },
            {
              q: '甲烷的四个 C—H 键之间的夹角是多少？为什么不是 90°？',
              a: '109°28′。四个键指向正四面体的四个顶点时彼此离得最远，不在同一个平面上。',
            },
          ],
        },
      },
      {
        name: '乙烷、乙烯、乙炔、苯',
        desc: '单键、双键、三键和苯环',
        title: '有机物分子的结构',
        p: {
          mols: ['C2H6', 'C2H4', 'C2H2', 'C6H6'],
          qs: [
            {
              q: '这四种分子里，哪些分子的所有原子在同一个平面上？',
              a: '乙烯（6 个原子共面）、乙炔（4 个原子共线）、苯（12 个原子共面）。乙烷是立体的。',
            },
          ],
        },
      },
      {
        name: '乙醇和乙酸',
        desc: '找一找官能团',
        title: '乙醇和乙酸',
        p: {
          mols: ['C2H5OH', 'CH3COOH'],
          qs: [
            { q: '在模型上找一找：乙醇、乙酸的官能团分别是什么？', a: '乙醇是羟基 —OH，乙酸是羧基 —COOH。' },
          ],
        },
      },
      {
        name: '金刚石、石墨、氯化钠',
        desc: '晶体的结构决定性质',
        title: '晶体的结构',
        p: {
          mols: ['diamond', 'graphite', 'NaCl'],
          qs: [
            {
              q: '金刚石和石墨都由碳原子构成，为什么一个最硬、一个很软？',
              a: '碳原子的排列方式不同：金刚石是空间网状结构，石墨是层状结构，层与层之间容易滑动。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var m = CW.arr(typeof p.mols === 'string' ? p.mols.split(/[\n,，、]+/) : p.mols)
        .map(normMol)
        .filter(Boolean)
        .slice(0, 8);
      if (!m.length) m = ['H2O'];
      return { mols: m, qs: CW.arr(p.qs) };
    },
    mount: function (host, p, env) {
      var L = CW.lab(host, { left: 0, right: 420 }),
        pM = CW.panel(L.mid, '');
      pM.parentNode.style.padding = '12px';
      CW.qaBar(L.mid, p.qs);
      var tabs = el('div', 'cw-row', '', pM);
      tabs.style.cssText = 'position:absolute;left:8px;top:6px;z-index:2';
      var W = pM.clientWidth || 1000,
        H = pM.clientHeight || 640,
        cv = CW.canvas(pM, W, H, env);
      var st = { i: 0, mode: 'stick', spin: true, lab: true, R: [1, 0, 0, 0, 1, 0, 0, 0, 1] },
        M = null;
      var pI = CW.panel(L.right, '这个分子'),
        pC = CW.panel(L.right, '怎么看', 'cw-fill');
      function mol(i) {
        var m = p.mols[i];
        return typeof m === 'string' ? MOL[m] : m;
      }
      function rot(ax, a) {
        var c = Math.cos(a),
          s = Math.sin(a),
          R = st.R,
          o = [];
        var m = ax === 'y' ? [c, 0, s, 0, 1, 0, -s, 0, c] : [1, 0, 0, 0, c, -s, 0, s, c];
        for (var i = 0; i < 3; i++)
          for (var j = 0; j < 3; j++)
            o[i * 3 + j] = m[i * 3] * R[j] + m[i * 3 + 1] * R[3 + j] + m[i * 3 + 2] * R[6 + j];
        st.R = o;
      }
      function pick(i) {
        st.i = i;
        M = mol(i);
        st.R = [1, 0, 0, 0, 1, 0, 0, 0, 1];
        rot('y', -0.5);
        rot('x', 0.32);
        var cx = 0,
          cy = 0,
          cz = 0;
        M.atoms.forEach(function (a) {
          cx += a[1];
          cy += a[2];
          cz += a[3];
        });
        st.c = [cx / M.atoms.length, cy / M.atoms.length, cz / M.atoms.length];
        st.rad = 0;
        M.atoms.forEach(function (a) {
          st.rad = Math.max(st.rad, Math.hypot(a[1] - st.c[0], a[2] - st.c[1], a[3] - st.c[2]) + 1.25);
        });
        Array.prototype.forEach.call(tabs.children, function (b, k) {
          b.classList.toggle('on', k === i);
        });
        var cnt = {};
        M.atoms.forEach(function (a) {
          cnt[a[0]] = (cnt[a[0]] || 0) + 1;
        });
        pI.innerHTML =
          '<div class="cw-mol-n">' +
          E(M.name) +
          '<span>' +
          CW.chemHTML(M.f || '') +
          '</span></div><div class="cw-kv">' +
          (M.shape && M.shape !== '—' ? '<div><span>空间构型</span><b>' + E(M.shape) + '</b></div>' : '') +
          (M.angle ? '<div><span>键角</span><b>' + E(M.angle) + '</b></div>' : '') +
          '</div><div class="cw-mol-leg">' +
          Object.keys(cnt)
            .map(function (e) {
              return (
                '<span><i style="background:' +
                elem(e)[0] +
                '"></i>' +
                e +
                (M.thin || M.atoms.length > 14 ? '' : ' × ' + cnt[e]) +
                '</span>'
              );
            })
            .join('') +
          '</div>' +
          (M.note ? '<div class="cw-tip" style="margin-top:12px">' + E(M.note) + '</div>' : '');
      }
      p.mols.forEach(function (m, i) {
        var x = mol(i);
        CW.btn(
          tabs,
          '<span>' + (x.f === 'C' || !x.f ? E(x.name) : CW.chemHTML(x.f)) + '</span>',
          function () {
            pick(i);
            cv.paint();
          },
          'sm',
        );
      });
      CW.seg(
        pC,
        [
          ['stick', '球棍模型'],
          ['fill', '比例模型'],
        ],
        st.mode,
        function (v) {
          st.mode = v;
          cv.paint();
        },
      ).el.style.marginBottom = '12px';
      var c1 = CW.check(pC, '自动旋转', st.spin, function (v) {
        st.spin = v;
      });
      c1.el.style.cssText = 'display:flex;margin:8px 0';
      var c2 = CW.check(pC, '标出元素符号', st.lab, function (v) {
        st.lab = v;
        cv.paint();
      });
      c2.el.style.cssText = 'display:flex;margin:8px 0';
      CW.tip(pC, '按住拖动可以把分子转到任意角度。').style.marginTop = '12px';
      cv.draw = function (g) {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, W, H);
        var R = st.R,
          sc = (Math.min(W, H - 50) * 0.46) / st.rad,
          cx = W / 2,
          cy = H / 2 + 22,
          fill = st.mode === 'fill',
          bs = M.ball || 1;
        var P = M.atoms.map(function (a) {
          var x = a[1] - st.c[0],
            y = a[2] - st.c[1],
            z = a[3] - st.c[2],
            X = R[0] * x + R[1] * y + R[2] * z,
            Y = R[3] * x + R[4] * y + R[5] * z,
            Z = R[6] * x + R[7] * y + R[8] * z,
            k = 1 + Z / (st.rad * 6);
          return {
            x: cx + X * sc * k,
            y: cy - Y * sc * k,
            z: Z,
            k: k,
            e: a[0],
            r: (fill ? elem(a[0])[2] * 0.92 : (0.2 + elem(a[0])[1] * 0.34) * bs) * sc * k,
          };
        });
        var items = P.map(function (q, i) {
          return { z: q.z, a: i };
        });
        if (!fill)
          M.bonds.forEach(function (b) {
            items.push({ z: (P[b[0]].z + P[b[1]].z) / 2 - 0.01, b: b });
          });
        items.sort(function (u, v) {
          return u.z - v.z;
        });
        items.forEach(function (it) {
          if (it.b) {
            var a = P[it.b[0]],
              b = P[it.b[1]],
              dx = b.x - a.x,
              dy = b.y - a.y,
              l = Math.hypot(dx, dy) || 1,
              nx = -dy / l,
              ny = dx / l,
              n = it.b[2],
              w = (((M.thin ? 3 : n > 1 ? 6 : 9) * (a.k + b.k)) / 2) * Math.min(1.3, sc / 60),
              gap = w * 1.45,
              mx = (a.x + b.x) / 2,
              my = (a.y + b.y) / 2;
            for (var k = 0; k < n; k++) {
              var o = (k - (n - 1) / 2) * gap;
              g.lineCap = 'round';
              g.lineWidth = w + 2;
              g.strokeStyle = 'rgba(0,0,0,.28)';
              g.beginPath();
              g.moveTo(a.x + nx * o, a.y + ny * o);
              g.lineTo(b.x + nx * o, b.y + ny * o);
              g.stroke();
              g.lineWidth = w;
              g.strokeStyle = M.thin ? '#c9c8c2' : shade(elem(a.e)[0]);
              g.beginPath();
              g.moveTo(a.x + nx * o, a.y + ny * o);
              g.lineTo(mx + nx * o, my + ny * o);
              g.stroke();
              g.strokeStyle = M.thin ? '#c9c8c2' : shade(elem(b.e)[0]);
              g.beginPath();
              g.moveTo(mx + nx * o, my + ny * o);
              g.lineTo(b.x + nx * o, b.y + ny * o);
              g.stroke();
            }
            return;
          }
          var q = P[it.a],
            col = elem(q.e)[0],
            gr = g.createRadialGradient(q.x - q.r * 0.35, q.y - q.r * 0.38, q.r * 0.08, q.x, q.y, q.r);
          gr.addColorStop(0, lite(col));
          gr.addColorStop(0.55, col);
          gr.addColorStop(1, shade(col));
          g.beginPath();
          g.arc(q.x, q.y, q.r, 0, 6.2832);
          g.fillStyle = gr;
          g.fill();
          g.lineWidth = 1.2;
          g.strokeStyle = 'rgba(0,0,0,.32)';
          g.stroke();
          if (st.lab && q.r > 13 && !M.thin && M.atoms.length <= 14)
            G.text(g, q.e, q.x, q.y + 1, {
              size: Math.min(26, q.r * 0.82),
              bold: 1,
              align: 'center',
              base: 'middle',
              c: /^(H|F|Si|S|Ag|Al)$/.test(q.e) ? '#333' : '#fff',
              font: 'Georgia,serif',
            });
        });
      };
      function lite(c) {
        return mix(c, '#ffffff', 0.62);
      }
      function shade(c) {
        return mix(c, '#000000', 0.34);
      }
      function mix(a, b, t) {
        var x = parseInt(a.slice(1), 16),
          y = parseInt(b.slice(1), 16),
          r = Math.round((x >> 16) + ((y >> 16) - (x >> 16)) * t),
          gg = Math.round(((x >> 8) & 255) + (((y >> 8) & 255) - ((x >> 8) & 255)) * t),
          bl = Math.round((x & 255) + ((y & 255) - (x & 255)) * t);
        return 'rgb(' + r + ',' + gg + ',' + bl + ')';
      }
      var last = null,
        hold = false;
      cv.drag({
        down: function (q) {
          last = q;
          hold = true;
          return 1;
        },
        move: function (t, q) {
          rot('y', (q.x - last.x) * 0.012);
          rot('x', (q.y - last.y) * 0.012);
          last = q;
          cv.paint();
        },
        up: function () {
          hold = false;
        },
      });
      cv.el.style.cursor = 'grab';
      pick(0);
      CW.loop(
        env,
        function (dt) {
          if (st.spin && !hold) {
            rot('y', dt * 0.5);
            cv.paint();
          }
        },
        true,
      );
      cv.paint();
    },
  });

  /* ---------- 方程式配平 ---------- */
  function parseFormula(f) {
    var s = CW.str(f)
        .replace(/\s/g, '')
        .replace(/[↑↓]/g, '')
        .replace(/\^?\d*[+\-]$/, ''),
      parts = s.split(/[·.•]/),
      out = {};
    function grp(str, mult) {
      var i = 0,
        stack = [{}];
      while (i < str.length) {
        var c = str.charAt(i),
          m;
        if (c === '(' || c === '[' || c === '（') {
          stack.push({});
          i++;
        } else if (c === ')' || c === ']' || c === '）') {
          i++;
          m = /^\d+/.exec(str.slice(i));
          var n = m ? +m[0] : 1;
          if (m) i += m[0].length;
          var top = stack.pop(),
            base = stack[stack.length - 1];
          if (!base) return null;
          Object.keys(top).forEach(function (k) {
            base[k] = (base[k] || 0) + top[k] * n;
          });
        } else if ((m = /^([A-Z][a-z]?)(\d*)/.exec(str.slice(i)))) {
          var cur = stack[stack.length - 1];
          cur[m[1]] = (cur[m[1]] || 0) + (m[2] ? +m[2] : 1);
          i += m[0].length;
        } else return null;
      }
      if (stack.length !== 1) return null;
      Object.keys(stack[0]).forEach(function (k) {
        out[k] = (out[k] || 0) + stack[0][k] * mult;
      });
      return true;
    }
    for (var j = 0; j < parts.length; j++) {
      var m2 = /^(\d+)(.*)$/.exec(parts[j]),
        ok = j && m2 ? grp(m2[2], +m2[1]) : grp(parts[j], 1);
      if (!ok) return null;
    }
    return Object.keys(out).length ? out : null;
  }
  CW.parseFormula = parseFormula;
  function normEq(e) {
    if (typeof e === 'string') {
      var sides = e.split(/={1,2}|→|->|—→|＝/);
      if (sides.length < 2) return null;
      e = { l: sides[0].split('+'), r: sides[sides.length - 1].split('+') };
    }
    if (!e) return null;
    var cl = function (a) {
        return CW.arr(a)
          .map(function (x) {
            return CW.str(x)
              .trim()
              .replace(/^\d+(?=[A-Z(])/, '');
          })
          .filter(function (x) {
            return parseFormula(x);
          })
          .slice(0, 5);
      },
      l = cl(e.l || e.left),
      r = cl(e.r || e.right);
    if (!l.length || !r.length) return null;
    return { l: l, r: r, cond: CW.str(e.cond, 12), note: CW.str(e.note, 300), name: CW.str(e.name, 40) };
  }
  function solveEq(q) {
    var sp = q.l.concat(q.r),
      n = sp.length,
      cnt = sp.map(parseFormula),
      els = {};
    cnt.forEach(function (c) {
      Object.keys(c).forEach(function (k) {
        els[k] = 1;
      });
    });
    els = Object.keys(els);
    var co = [],
      best = null;
    function ok() {
      return els.every(function (e) {
        var s = 0;
        for (var i = 0; i < n; i++) s += (i < q.l.length ? 1 : -1) * co[i] * (cnt[i][e] || 0);
        return s === 0;
      });
    }
    function rec(i, max) {
      if (best) return;
      if (i === n) {
        if (ok()) best = co.slice();
        return;
      }
      for (var v = 1; v <= max; v++) {
        co[i] = v;
        rec(i + 1, max);
        if (best) return;
      }
    }
    for (var max = 1; max <= (n > 5 ? 8 : n > 4 ? 10 : 16) && !best; max++) rec(0, max);
    return best;
  }
  CW.def('balance', {
    name: '方程式配平',
    sub: ['化学'],
    ico: '配',
    desc: '调系数，两边的原子个数实时对比',
    ai: '{"eqs":[{"name":"铁丝在氧气中燃烧","l":["Fe","O2"],"r":["Fe3O4"],"cond":"点燃","note":"配平的提示（选填）"}]}（l、r 是反应物和生成物的化学式，不带系数；3–6 个方程式，由易到难；化学式必须正确）',
    fields: [
      {
        k: 'eqs',
        l: '方程式',
        t: 'list',
        row: 'name',
        add: '加一个方程式',
        of: [
          { k: 'name', l: '名称', t: 'text' },
          { k: 'l', l: '反应物（一行一个化学式，不带系数）', t: 'lines' },
          { k: 'r', l: '生成物', t: 'lines' },
          { k: 'cond', l: '条件', t: 'text', ph: '点燃 / △ / 通电 / 高温 / MnO2' },
          { k: 'note', l: '提示', t: 'text' },
        ],
      },
    ],
    presets: [
      {
        name: '配平练习（初中）',
        desc: '铁丝燃烧、电解水、磷燃烧、高锰酸钾制氧气……',
        title: '化学方程式的配平',
        p: {
          eqs: [
            {
              name: '铁丝在氧气中燃烧',
              l: ['Fe', 'O2'],
              r: ['Fe3O4'],
              cond: '点燃',
              note: '先看氧：右边 4 个氧原子，左边 O₂ 前面配 2；再配铁。',
            },
            {
              name: '电解水',
              l: ['H2O'],
              r: ['H2', 'O2'],
              cond: '通电',
              note: '氧原子左边 1 个、右边 2 个，用最小公倍数 2。',
            },
            {
              name: '红磷燃烧',
              l: ['P', 'O2'],
              r: ['P2O5'],
              cond: '点燃',
              note: '氧原子 2 和 5 的最小公倍数是 10。',
            },
            {
              name: '加热高锰酸钾制氧气',
              l: ['KMnO4'],
              r: ['K2MnO4', 'MnO2', 'O2'],
              cond: '△',
              note: '右边 K₂MnO₄ 里有 2 个钾原子。',
            },
            {
              name: '实验室制二氧化碳',
              l: ['CaCO3', 'HCl'],
              r: ['CaCl2', 'H2O', 'CO2'],
              cond: '',
              note: '看氯和氢：右边 2 个氯原子、2 个氢原子。',
            },
            {
              name: '甲烷燃烧',
              l: ['CH4', 'O2'],
              r: ['CO2', 'H2O'],
              cond: '点燃',
              note: '先配碳、氢，最后配氧。',
            },
            {
              name: '一氧化碳还原氧化铁',
              l: ['Fe2O3', 'CO'],
              r: ['Fe', 'CO2'],
              cond: '高温',
              note: '一个 CO 夺走一个氧原子，Fe₂O₃ 里有 3 个氧原子。',
            },
          ],
        },
      },
    ],
    norm: function (p) {
      var eqs = CW.arr(p.eqs).map(normEq).filter(Boolean).slice(0, 20);
      return { eqs: eqs };
    },
    mount: function (host, p, env) {
      if (!p.eqs.length) {
        host.innerHTML = '<div class="cw-empty">还没有方程式</div>';
        return;
      }
      var st = { i: 0, co: [], hint: false };
      var w = el(
        'div',
        'cw-bal',
        '<div class="cw-panel cw-bal-top"></div><div class="cw-bal-mid"><div class="cw-panel cw-bal-vis"><div class="cw-ptitle">微观示意<small>一个圆代表一个原子</small></div><div class="cw-bal-cv"></div></div><div class="cw-panel cw-bal-tbl"></div></div><div class="cw-bal-foot cw-row"></div>',
        host,
      );
      var top = w.querySelector('.cw-bal-top'),
        tbl = w.querySelector('.cw-bal-tbl'),
        cvBox = w.querySelector('.cw-bal-cv'),
        foot = w.querySelector('.cw-bal-foot');
      var W = 0,
        H = 0,
        cv = null;
      function load(i) {
        st.i = i;
        var q = p.eqs[i];
        st.co = q.l.concat(q.r).map(function () {
          return 1;
        });
        st.hint = false;
        draw();
      }
      function count() {
        var q = p.eqs[st.i],
          sp = q.l.concat(q.r),
          L = {},
          R = {};
        sp.forEach(function (f, k) {
          var c = parseFormula(f),
            t = k < q.l.length ? L : R;
          Object.keys(c).forEach(function (e) {
            t[e] = (t[e] || 0) + c[e] * st.co[k];
          });
        });
        var els = Object.keys(L)
          .concat(Object.keys(R))
          .filter(function (e, k, a) {
            return a.indexOf(e) === k;
          });
        return {
          L: L,
          R: R,
          els: els,
          ok: els.every(function (e) {
            return (L[e] || 0) === (R[e] || 0);
          }),
        };
      }
      function gcd(a, b) {
        return b ? gcd(b, a % b) : a;
      }
      function draw() {
        var q = p.eqs[st.i],
          n = count(),
          g0 = st.co.reduce(gcd),
          done = n.ok && g0 === 1;
        function sp(f, k) {
          return (
            '<div class="cw-bal-sp"><div class="cw-bal-co"><button type="button" data-d="-1" data-k="' +
            k +
            '">−</button><b class="' +
            (st.co[k] > 1 ? 'on' : '') +
            '">' +
            st.co[k] +
            '</b><button type="button" data-d="1" data-k="' +
            k +
            '">+</button></div><div class="cw-bal-f">' +
            CW.chemHTML(f) +
            '</div></div>'
          );
        }
        top.innerHTML =
          '<div class="cw-bal-name">' +
          (st.i + 1) +
          ' / ' +
          p.eqs.length +
          (q.name ? '　' + E(q.name) : '') +
          '<span class="cw-tag ' +
          (done ? 'green' : n.ok ? 'amber' : 'gray') +
          '">' +
          (done ? '配平了' : n.ok ? '原子守恒了，但系数还能约分' : '还没配平') +
          '</span></div><div class="cw-bal-eq">' +
          q.l
            .map(function (f, k) {
              return sp(f, k);
            })
            .join('<span class="cw-bal-plus">+</span>') +
          '<div class="cw-bal-arrow' +
          (done ? ' ok' : '') +
          '"><small>' +
          E(q.cond) +
          '</small><i></i></div>' +
          q.r
            .map(function (f, k) {
              return sp(f, k + q.l.length);
            })
            .join('<span class="cw-bal-plus">+</span>') +
          '</div>' +
          (st.hint && q.note ? '<div class="cw-tip" style="margin-top:14px">' + E(q.note) + '</div>' : '');
        tbl.innerHTML =
          '<div class="cw-ptitle">原子个数</div><table class="cw-bal-t"><tr><th>元素</th><th>反应前</th><th>反应后</th><th></th></tr>' +
          n.els
            .map(function (e) {
              var a = n.L[e] || 0,
                b = n.R[e] || 0;
              return (
                '<tr class="' +
                (a === b ? 'ok' : 'bad') +
                '"><td><i style="background:' +
                elem(e)[0] +
                '"></i>' +
                e +
                '</td><td>' +
                a +
                '</td><td>' +
                b +
                '</td><td>' +
                (a === b ? '相等' : a > b ? '左边多 ' + (a - b) : '右边多 ' + (b - a)) +
                '</td></tr>'
              );
            })
            .join('') +
          '</table>';
        foot.innerHTML = '';
        CW.btn(
          foot,
          '提示',
          function () {
            st.hint = !st.hint;
            draw();
          },
          st.hint ? 'on' : '',
        );
        CW.btn(foot, '看答案', function () {
          var a = solveEq(q);
          if (a) {
            st.co = a;
            draw();
          }
        });
        CW.btn(foot, CW.ICO.reset + '<span>重来</span>', function () {
          load(st.i);
        });
        el('span', '', '', foot).style.flex = '1';
        CW.btn(
          foot,
          '上一个',
          function () {
            load(st.i - 1);
          },
          'sm',
        ).disabled = st.i === 0;
        CW.btn(
          foot,
          '下一个',
          function () {
            load(st.i + 1);
          },
          'sm' + (done ? ' dark' : ''),
        ).disabled = st.i >= p.eqs.length - 1;
        if (cv) cv.paint();
      }
      load(0);
      W = cvBox.clientWidth || 1000;
      H = cvBox.clientHeight || 300;
      cv = CW.canvas(cvBox, W, H, env);
      cv.draw = function (g) {
        var q = p.eqs[st.i],
          sp = q.l.concat(q.r),
          mols = [];
        sp.forEach(function (f, k) {
          var c = parseFormula(f),
            atoms = [];
          Object.keys(c).forEach(function (e) {
            for (var j = 0; j < c[e]; j++) atoms.push(e);
          });
          mols.push({ atoms: atoms, n: st.co[k], side: k < q.l.length ? 0 : 1 });
        });
        var half = (W - 110) / 2;
        [0, 1].forEach(function (side) {
          var list = mols.filter(function (m) {
              return m.side === side;
            }),
            x0 = side ? W / 2 + 55 : 0,
            cells = 0;
          list.forEach(function (m) {
            cells += Math.min(m.n, 12) * (Math.ceil(Math.sqrt(m.atoms.length)) + 1.2);
          });
          var r = CW.clamp(half / Math.max(6, cells) / 1.5, 9, 26),
            rowH = r * 5.4,
            dots = [],
            x = 14,
            y = 0;
          list.forEach(function (m) {
            var cols = Math.ceil(Math.sqrt(m.atoms.length)),
              rows = Math.ceil(m.atoms.length / cols),
              mw = cols * r * 1.6 + r * 1.5;
            for (var k = 0; k < Math.min(m.n, 12); k++) {
              if (x + mw > half) {
                x = 14;
                y += rowH;
              }
              m.atoms.forEach(function (e, j) {
                dots.push([
                  x + r + (j % cols) * r * 1.6,
                  y + Math.floor(j / cols) * r * 1.5 - (rows - 1) * r * 0.75,
                  e,
                ]);
              });
              x += mw;
            }
            if (m.n > 12) {
              dots.push([x + 6, y, '…']);
              x += 30;
            }
            x += r * 1.8;
          });
          var top = (H - y) / 2;
          dots.forEach(function (d) {
            if (d[2] === '…') G.text(g, '…', x0 + d[0], top + d[1] + 6, { size: 24, c: C.ink3 });
            else
              G.dot(
                g,
                x0 + d[0],
                top + d[1],
                r * (d[2] === 'H' ? 0.72 : 1),
                elem(d[2])[0],
                'rgba(0,0,0,.35)',
              );
          });
        });
        G.arrow(g, W / 2 - 30, H / 2, W / 2 + 30, H / 2, { c: '#b0b0ad', w: 3 });
      };
      CW.on(env, top, 'click', function (e) {
        var b = e.target.closest('button[data-k]');
        if (!b) return;
        var k = +b.getAttribute('data-k');
        st.co[k] = CW.clamp(st.co[k] + +b.getAttribute('data-d'), 1, 20);
        draw();
      });
      cv.paint();
    },
  });

  /* ---------- 虚拟实验：步骤卡 + 操作反馈，做错了有后果 ---------- */
  function beaker(g, x, y, w, h, level, col, t) {
    var ly = y + h - h * level;
    if (level > 0) {
      g.save();
      g.fillStyle = col || '#cfe4fb';
      g.beginPath();
      g.moveTo(x + 3, ly);
      for (var i = 0; i <= w - 6; i += 8) g.lineTo(x + 3 + i, ly + Math.sin(i / 20 + (t || 0) * 2) * 1.6);
      g.lineTo(x + w - 3, y + h - 8);
      g.quadraticCurveTo(x + w - 3, y + h - 3, x + w - 10, y + h - 3);
      g.lineTo(x + 10, y + h - 3);
      g.quadraticCurveTo(x + 3, y + h - 3, x + 3, y + h - 8);
      g.closePath();
      g.fill();
      g.restore();
    }
    g.save();
    g.strokeStyle = '#6d7a8c';
    g.lineWidth = 4;
    g.lineJoin = 'round';
    g.beginPath();
    g.moveTo(x - 6, y);
    g.lineTo(x, y + 6);
    g.lineTo(x, y + h - 10);
    g.quadraticCurveTo(x, y + h, x + 10, y + h);
    g.lineTo(x + w - 10, y + h);
    g.quadraticCurveTo(x + w, y + h, x + w, y + h - 10);
    g.lineTo(x + w, y);
    g.stroke();
    g.lineWidth = 1.5;
    g.strokeStyle = '#a9b4c4';
    for (var k = 1; k < 5; k++) {
      g.beginPath();
      g.moveTo(x + w - 22, y + (h * k) / 5);
      g.lineTo(x + w - 6, y + (h * k) / 5);
      g.stroke();
    }
    g.restore();
    return ly;
  }
  function flame(g, x, y, s, t) {
    var f = 1 + Math.sin(t * 13) * 0.08;
    g.save();
    g.translate(x, y);
    g.scale(s, s * f);
    g.fillStyle = '#f2994a';
    g.beginPath();
    g.moveTo(0, 0);
    g.bezierCurveTo(-18, -14, -12, -40, 0, -62);
    g.bezierCurveTo(12, -40, 18, -14, 0, 0);
    g.fill();
    g.fillStyle = '#f9d65c';
    g.beginPath();
    g.moveTo(0, -2);
    g.bezierCurveTo(-9, -12, -6, -26, 0, -40);
    g.bezierCurveTo(6, -26, 9, -12, 0, -2);
    g.fill();
    g.restore();
  }
  function bubbles(g, x, y, w, h, t, n, c) {
    g.save();
    g.strokeStyle = c || 'rgba(255,255,255,.95)';
    g.lineWidth = 2;
    for (var i = 0; i < n; i++) {
      var ph = (t * (0.6 + ((i * 37) % 10) / 14) + i * 0.37) % 1,
        bx = x + (((i * 53) % 100) / 100) * w + Math.sin(t * 3 + i) * 4,
        by = y + h - ph * h,
        r = 3 + ((i * 17) % 5);
      g.globalAlpha = 1 - ph * 0.6;
      g.beginPath();
      g.arc(bx, by, r, 0, 6.2832);
      g.stroke();
    }
    g.restore();
  }
  function smoke(g, x, y, t, c) {
    g.save();
    for (var i = 0; i < 9; i++) {
      var ph = (t * 0.5 + i / 9) % 1;
      g.globalAlpha = (1 - ph) * 0.5;
      g.fillStyle = c || '#9a9a97';
      g.beginPath();
      g.arc(x + Math.sin(i * 2.1 + t) * 26 * ph, y - ph * 150, 14 + ph * 34, 0, 6.2832);
      g.fill();
    }
    g.restore();
  }
  function boom(g, x, y, t) {
    var k = CW.clamp(t / 0.9, 0, 1);
    g.save();
    g.globalAlpha = 1 - k;
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * 6.2832,
        r1 = 20 + k * 60,
        r2 = 60 + k * 230 * (i % 2 ? 1 : 0.7);
      g.strokeStyle = i % 2 ? '#f2994a' : '#e5483b';
      g.lineWidth = 9 * (1 - k) + 2;
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(x + Math.cos(a) * r1, y + Math.sin(a) * r1);
      g.lineTo(x + Math.cos(a) * r2, y + Math.sin(a) * r2);
      g.stroke();
    }
    g.fillStyle = '#f9d65c';
    g.beginPath();
    g.arc(x, y, 30 + k * 90, 0, 6.2832);
    g.fill();
    g.restore();
  }
  function splash(g, x, y, t, c) {
    g.save();
    g.fillStyle = c || '#9cc7f5';
    for (var i = 0; i < 16; i++) {
      var a = -Math.PI * (0.12 + (0.76 * i) / 15),
        v = 190 + ((i * 53) % 90),
        tt = (t + i * 0.07) % 1.1,
        px = x + Math.cos(a) * v * tt,
        py = y + Math.sin(a) * v * tt + 300 * tt * tt;
      g.globalAlpha = CW.clamp(1.1 - tt, 0, 1);
      g.beginPath();
      g.arc(px, py, 6 + (i % 3) * 2, 0, 6.2832);
      g.fill();
    }
    g.restore();
  }
  function tag(g, s, x, y, c) {
    G.text(g, s, x, y, { size: 18, bold: 1, c: c || C.ink2, align: 'center', bg: 'rgba(255,255,255,.92)' });
  }
  function stand(g, x, y, h) {
    g.save();
    g.fillStyle = '#8b96a8';
    g.fillRect(x - 60, y, 120, 10);
    g.fillRect(x - 5, y - h, 10, h);
    g.restore();
  }
  function lamp(g, x, y, on, t) {
    g.save();
    g.fillStyle = '#d9e6f7';
    g.strokeStyle = '#6d7a8c';
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(x - 46, y);
    g.quadraticCurveTo(x - 54, y - 40, x - 14, y - 50);
    g.lineTo(x + 14, y - 50);
    g.quadraticCurveTo(x + 54, y - 40, x + 46, y);
    g.closePath();
    g.fill();
    g.stroke();
    g.fillStyle = '#b08968';
    g.fillRect(x - 12, y - 64, 24, 14);
    g.fillStyle = '#eee';
    g.fillRect(x - 3, y - 76, 6, 12);
    g.restore();
    if (on) flame(g, x, y - 74, 0.9, t);
  }
  var EXP = {};
  EXP.na = {
    name: '钠与水的反应',
    goal: '观察钠与水反应的现象，认识钠的性质',
    eq: '2Na + 2H₂O = 2NaOH + H₂↑',
    phen: [
      ['浮', '钠浮在水面上：密度比水小'],
      ['熔', '熔成一个闪亮的小球：反应放热，钠的熔点低'],
      ['游', '小球在水面上四处游动：有气体生成'],
      ['响', '发出「嘶嘶」的响声：反应剧烈'],
      ['红', '滴有酚酞的溶液变红：生成了碱（NaOH）'],
    ],
    steps: [
      {
        ask: '钠保存在煤油里。怎么把它取出来？',
        opts: [
          {
            t: '用镊子夹出一小块，用滤纸吸干表面的煤油',
            ok: 1,
            say: '对。钠很活泼，不能用手碰；表面的煤油要吸干，不然会影响观察。',
            set: { got: 1 },
          },
          {
            t: '直接用手拿，快一点就行',
            fx: 'burn',
            say: '手上有汗（水）。钠遇水放热并生成有强腐蚀性的氢氧化钠，会灼伤皮肤。',
          },
          { t: '用药匙舀一勺', fx: 'no', say: '块状固体用镊子取。钠是一整块，还要拿出来切，药匙不合适。' },
        ],
      },
      {
        ask: '取多大一块？剩下的钠怎么办？',
        opts: [
          {
            t: '在玻璃片上切下绿豆大小的一块，剩下的放回原试剂瓶',
            ok: 1,
            say: '对。钠是少数「用剩了要放回原瓶」的药品：随便丢弃很危险。',
            set: { cut: 1 },
          },
          {
            t: '切蚕豆那么大的一块，现象更明显',
            fx: 'boom',
            say: '钠块太大，反应放出的热来不及散开，生成的氢气可能被点燃甚至爆炸。',
          },
          {
            t: '切绿豆大小的一块，剩下的扔进废液缸',
            fx: 'fire',
            say: '废液缸里有水。剩下的钠遇水剧烈反应，可能起火。要放回原试剂瓶。',
          },
        ],
      },
      {
        ask: '烧杯里怎么准备？',
        opts: [
          {
            t: '加半杯水，滴入几滴酚酞溶液',
            ok: 1,
            say: '对。水不要太满；酚酞用来检验有没有碱生成。',
            set: { water: 1 },
          },
          { t: '把水加满，反应更充分', fx: 'splash', say: '水太满，反应时液体容易溅出来，溅出的是碱液。' },
          {
            t: '改用试管装水，省药品',
            fx: 'boom',
            say: '试管口小，热量和氢气都聚在里面，容易发生爆炸或液体喷出。要用烧杯。',
          },
        ],
      },
      {
        ask: '把钠投进水里，怎么观察？',
        opts: [
          {
            t: '投入后立即盖上玻璃片（或隔开一段距离）观察',
            ok: 1,
            say: '对。现在看看发生了什么。',
            set: { react: 1 },
          },
          {
            t: '把脸凑到烧杯口上方，看得清楚',
            fx: 'splash',
            say: '反应剧烈，可能有碱液溅出来伤到眼睛。任何实验都不要把脸凑到容器口上方。',
          },
        ],
      },
    ],
    draw: function (g, st, W, H, t) {
      var bx = W / 2 - 150,
        by = H - 330,
        bw = 300,
        bh = 250,
        k = st.react ? CW.clamp((t - st.t0) / 6, 0, 1) : 0;
      var col = st.water
        ? st.react
          ? 'rgb(' + (207 + (255 - 207) * k) + ',' + (228 - 110 * k) + ',' + (251 - 70 * k) + ')'
          : '#cfe4fb'
        : null;
      G.ground(g, 30, W - 30, by + bh + 4);
      var ly = beaker(g, bx, by, bw, bh, st.water ? 0.5 : 0, col, t);
      if (st.water && !st.react) tag(g, '水 + 酚酞', W / 2, by + bh - 40, '#5c7896');
      if (!st.react) {
        var nx = W / 2 - 230,
          ny = by + 60;
        g.save();
        g.fillStyle = '#e6d7b8';
        g.strokeStyle = '#6d7a8c';
        g.lineWidth = 3;
        G.rr(g, nx - 50, ny, 100, 130, 10);
        g.fill();
        g.stroke();
        g.fillStyle = '#d6c08a';
        g.fillRect(nx - 44, ny + 50, 88, 74);
        g.fillStyle = '#b8bcc4';
        G.rr(g, nx - 30, ny + 70, 60, 36, 6);
        g.fill();
        g.restore();
        tag(g, '钠（保存在煤油中）', nx, ny + 160);
        if (st.got) {
          var px = W / 2 + 220,
            py = by + 120;
          g.save();
          g.fillStyle = '#eef1f5';
          g.strokeStyle = '#8b96a8';
          g.lineWidth = 2;
          G.rr(g, px - 70, py, 140, 14, 4);
          g.fill();
          g.stroke();
          g.fillStyle = '#c9ccd3';
          if (st.cut) {
            G.rr(g, px - 10, py - 14, 20, 14, 4);
            g.fill();
          } else {
            G.rr(g, px - 34, py - 30, 68, 30, 6);
            g.fill();
          }
          g.restore();
          tag(g, st.cut ? '绿豆大小的钠' : '吸干煤油的钠', px, py + 44);
        }
      } else {
        var tt = t - st.t0,
          sx = W / 2 + Math.sin(tt * 2.3) * 90 + Math.sin(tt * 5.1) * 26,
          sy = ly - 4 + Math.sin(tt * 9) * 1.5,
          r = Math.max(0, 13 * (1 - tt / 9));
        if (r > 0.5) {
          bubbles(g, sx - 20, ly - 30, 40, 30, t * 2.4, 5, 'rgba(120,150,190,.8)');
          var gr = g.createRadialGradient(sx - 4, sy - 4, 1, sx, sy, r);
          gr.addColorStop(0, '#fff');
          gr.addColorStop(1, '#a9adb6');
          g.fillStyle = gr;
          g.beginPath();
          g.arc(sx, sy, r, 0, 6.2832);
          g.fill();
          g.save();
          g.strokeStyle = '#8b96a8';
          g.lineWidth = 2;
          for (var i = 0; i < 3; i++) {
            g.beginPath();
            g.arc(sx + 26 + i * 9, sy - 26 - i * 5, 5, 0.3, 2.2);
            g.stroke();
          }
          g.restore();
        } else tag(g, '钠反应完了，溶液变成红色', W / 2, by - 24, C.red);
        g.save();
        g.fillStyle = '#eef1f5';
        g.strokeStyle = '#8b96a8';
        g.lineWidth = 2;
        G.rr(g, bx - 20, by - 16, bw + 40, 12, 4);
        g.fill();
        g.stroke();
        g.restore();
      }
    },
  };
  EXP.h2so4 = {
    name: '浓硫酸的稀释',
    goal: '学会正确稀释浓硫酸，知道操作错了会有什么后果',
    eq: '浓硫酸溶于水放出大量的热',
    phen: [
      ['热', '烧杯壁发烫：浓硫酸溶于水放出大量的热'],
      ['序', '顺序不能反：酸入水，沿器壁，慢慢倒，不断搅'],
    ],
    steps: [
      {
        ask: '在什么容器里稀释？',
        opts: [
          {
            t: '烧杯，再拿一根玻璃棒',
            ok: 1,
            say: '对。烧杯口大、散热快，适合稀释和溶解。',
            set: { cup: 1 },
          },
          {
            t: '量筒，稀释完正好读体积',
            fx: 'crack',
            say: '量筒只能量体积，不能在里面稀释或反应：稀释放出的热会让量筒炸裂，刻度也会不准。',
          },
        ],
      },
      {
        ask: '浓硫酸和水，谁倒进谁里面？',
        opts: [
          {
            t: '把浓硫酸沿烧杯壁慢慢倒进水里',
            ok: 1,
            say: '对：酸入水。浓硫酸密度大，会沉到水下，热量被大量的水吸收。',
            set: { pour: 1 },
          },
          {
            t: '把水倒进浓硫酸里',
            fx: 'splash',
            fxc: '#e9d27a',
            say: '水的密度小，会浮在浓硫酸上面；溶解放出的热让水立刻沸腾，带着酸液向四周飞溅，非常危险。',
          },
        ],
      },
      {
        ask: '一边倒，一边还要做什么？',
        opts: [
          { t: '用玻璃棒不断搅拌', ok: 1, say: '对。搅拌让热量及时散开，防止局部过热。', set: { stir: 1 } },
          { t: '什么都不用做，等它自己混匀', fx: 'smoke', say: '不搅拌，热量集中在局部，液体可能暴沸飞溅。' },
          {
            t: '用温度计搅拌，顺便量温度',
            fx: 'crack',
            say: '温度计的玻璃泡很薄，不能当搅拌棒用，容易碰破。',
          },
        ],
      },
      {
        ask: '万一有浓硫酸沾到皮肤上，怎么处理？',
        opts: [
          {
            t: '立即用大量水冲洗，再涂上 3%～5% 的碳酸氢钠溶液',
            ok: 1,
            say: '对。先用大量的水冲走并稀释，再用弱碱性的碳酸氢钠溶液中和残留的酸。',
            set: { done: 1 },
          },
          { t: '涂氢氧化钠溶液中和', fx: 'burn', say: '氢氧化钠也有强腐蚀性，会造成二次伤害。' },
          { t: '用干布擦掉就行', fx: 'burn', say: '擦不干净，残留的浓硫酸会继续腐蚀皮肤。要用大量的水冲。' },
        ],
      },
    ],
    draw: function (g, st, W, H, t) {
      var bx = W / 2 - 140,
        by = H - 310,
        bw = 280,
        bh = 230,
        k = st.pour ? CW.clamp((t - st.t0) / 5, 0, 1) : 0;
      G.ground(g, 30, W - 30, by + bh + 4);
      if (st.cup) {
        var ly = beaker(
          g,
          bx,
          by,
          bw,
          bh,
          0.42 + 0.2 * k,
          st.pour
            ? 'rgb(' +
                Math.round(207 + 20 * k) +
                ',' +
                Math.round(228 - 6 * k) +
                ',' +
                Math.round(251 - 50 * k) +
                ')'
            : '#cfe4fb',
          t,
        );
        tag(g, st.pour ? '稀硫酸' : '水', W / 2, by + bh - 36, '#5c7896');
        if (st.stir) {
          var rx = W / 2 + 40 + Math.sin(t * 5) * 36;
          g.save();
          g.strokeStyle = '#9fb3c8';
          g.lineWidth = 7;
          g.lineCap = 'round';
          g.beginPath();
          g.moveTo(rx + 70, by - 80);
          g.lineTo(rx - 10, by + bh - 30);
          g.stroke();
          g.restore();
        }
        if (st.pour && k < 1) {
          g.save();
          g.strokeStyle = '#d9c36a';
          g.lineWidth = 6;
          g.beginPath();
          g.moveTo(bx + 30, by - 70);
          g.quadraticCurveTo(bx + 12, by - 10, bx + 10, ly);
          g.stroke();
          g.restore();
        }
        if (st.pour) {
          var th = 20 + 55 * k;
          g.save();
          g.fillStyle = '#fff';
          g.strokeStyle = '#8b96a8';
          g.lineWidth = 2;
          G.rr(g, bx + bw + 40, by + 10, 22, 190, 11);
          g.fill();
          g.stroke();
          g.fillStyle = C.red;
          G.rr(g, bx + bw + 46, by + 194 - th * 2.2, 10, th * 2.2, 5);
          g.fill();
          g.restore();
          tag(g, Math.round(th) + ' ℃', bx + bw + 51, by - 6, C.red);
        }
      }
      var ox = W / 2 - 250,
        oy = by + 40;
      g.save();
      g.fillStyle = '#efe2a8';
      g.strokeStyle = '#6d7a8c';
      g.lineWidth = 3;
      G.rr(g, ox - 44, oy + 30, 88, 150, 12);
      g.fill();
      g.stroke();
      g.fillStyle = '#6d7a8c';
      g.fillRect(ox - 16, oy, 32, 34);
      g.restore();
      tag(g, '浓硫酸', ox, oy + 212, '#8a6d1b');
    },
  };
  EXP.o2 = {
    name: '加热高锰酸钾制取氧气',
    goal: '掌握实验室制取氧气的操作顺序，知道每一步为什么这样做',
    eq: '2KMnO₄ =△= K₂MnO₄ + MnO₂ + O₂↑',
    phen: [
      ['查', '先检查装置的气密性'],
      ['装', '装药品，试管口放一团棉花'],
      ['定', '固定试管，试管口略向下倾斜'],
      ['点', '先预热，再对准药品加热'],
      ['收', '气泡连续、均匀冒出时再收集'],
      ['离、熄', '先把导管移出水面，再熄灭酒精灯'],
    ],
    steps: [
      {
        ask: '装置连好了。第一步做什么？',
        opts: [
          {
            t: '检查装置的气密性',
            ok: 1,
            say: '对。漏气的话收集不到气体，药品也白费了。',
            set: { tight: 1 },
          },
          {
            t: '先把高锰酸钾装进试管',
            fx: 'no',
            say: '如果装好药品才发现漏气，就得全部拆掉重来。先查气密性，再装药品。',
          },
        ],
      },
      {
        ask: '往试管里装高锰酸钾，还要注意什么？',
        opts: [
          {
            t: '在试管口放一团棉花',
            ok: 1,
            say: '对。棉花挡住高锰酸钾粉末，不让它进入导管。',
            set: { cotton: 1 },
          },
          {
            t: '不用放东西，直接塞上塞子',
            fx: 'purple',
            say: '加热时高锰酸钾粉末会被气流带进导管，堵住导管，水槽里的水也会变成紫红色。',
          },
        ],
      },
      {
        ask: '把试管固定在铁架台上，试管口朝哪边？',
        opts: [
          {
            t: '试管口略向下倾斜',
            ok: 1,
            say: '对。药品受热会放出水蒸气，在管口冷凝成水；管口向下，水就流不回热的试管底。',
            set: { tilt: 1 },
          },
          {
            t: '试管口向上倾斜，药品不容易掉出来',
            fx: 'crack',
            say: '冷凝水会倒流回灼热的试管底部，试管骤冷炸裂。',
          },
        ],
      },
      {
        ask: '点燃酒精灯以后，怎么加热？',
        opts: [
          {
            t: '先让火焰在试管下方来回移动预热，再对准药品加热',
            ok: 1,
            say: '对。先预热，让试管均匀受热。',
            set: { heat: 1 },
          },
          { t: '直接对准放药品的地方加热', fx: 'crack', say: '试管受热不均匀，容易炸裂。' },
        ],
      },
      {
        ask: '导管口开始冒气泡了，什么时候开始收集？',
        opts: [
          {
            t: '等气泡连续、均匀地冒出时再收集',
            ok: 1,
            say: '对。刚开始冒出的是装置里原有的空气。',
            set: { collect: 1 },
          },
          { t: '一有气泡就马上收集', fx: 'no', say: '刚开始排出的是试管里的空气，这样收集到的氧气不纯。' },
        ],
      },
      {
        ask: '氧气收集满了，实验结束。先做什么？',
        opts: [
          { t: '先把导管移出水面，再熄灭酒精灯', ok: 1, say: '对：先撤导管，后熄灯。', set: { end: 1 } },
          {
            t: '先熄灭酒精灯，再把导管拿出来',
            fx: 'crack',
            say: '试管里温度降低、气压减小，水槽里的水被倒吸进热的试管，试管炸裂。',
          },
        ],
      },
    ],
    draw: function (g, st, W, H, t) {
      var gy = H - 70,
        tx = 250,
        ty = gy - 250,
        ang = st.tilt ? 0.12 : -0.02;
      G.ground(g, 30, W - 30, gy + 4);
      stand(g, tx - 150, gy - 6, 330);
      g.save();
      g.fillStyle = '#8b96a8';
      g.fillRect(tx - 150, ty - 6, 120, 10);
      g.restore();
      lamp(g, tx - 20, gy, !!st.heat && !st.end, t);
      /* 试管 */
      g.save();
      g.translate(tx - 90, ty);
      g.rotate(ang);
      g.fillStyle = 'rgba(207,228,251,.35)';
      g.strokeStyle = '#6d7a8c';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(230, -22);
      g.lineTo(20, -22);
      g.quadraticCurveTo(-6, -22, -6, 0);
      g.quadraticCurveTo(-6, 22, 20, 22);
      g.lineTo(230, 22);
      g.stroke();
      g.fill();
      g.fillStyle = '#5b2a6e';
      g.beginPath();
      g.ellipse(46, 12, 44, 9, 0, 0, 6.2832);
      g.fill();
      if (st.cotton) {
        g.fillStyle = '#f4f4f1';
        g.strokeStyle = '#c9c8c2';
        g.lineWidth = 1.5;
        g.beginPath();
        g.arc(196, 0, 17, 0, 6.2832);
        g.fill();
        g.stroke();
      }
      g.fillStyle = '#b08968';
      G.rr(g, 226, -27, 22, 54, 6);
      g.fill();
      g.restore();
      var ex = tx - 90 + Math.cos(ang) * 248,
        ey = ty + Math.sin(ang) * 248;
      var ww = 270,
        wx = W - ww - 16,
        wy = gy - 150,
        wh = 150,
        inW = st.end ? false : true;
      /* 水槽、集气瓶 */
      g.save();
      g.fillStyle = '#cfe4fb';
      g.fillRect(wx + 3, wy + 40, ww - 6, wh - 43);
      g.strokeStyle = '#6d7a8c';
      g.lineWidth = 4;
      g.beginPath();
      g.moveTo(wx, wy);
      g.lineTo(wx, wy + wh);
      g.lineTo(wx + ww, wy + wh);
      g.lineTo(wx + ww, wy);
      g.stroke();
      g.restore();
      var jx = wx + 160,
        jy = wy - 96,
        fill = st.collect ? CW.clamp((t - st.t0) / 7, 0, 1) : 0;
      g.save();
      g.fillStyle = '#cfe4fb';
      g.fillRect(jx + 2, jy + 4 + 186 * fill, 76, 186 * (1 - fill) + 40);
      g.strokeStyle = '#6d7a8c';
      g.lineWidth = 3.5;
      g.beginPath();
      g.moveTo(jx, jy + 232);
      g.lineTo(jx, jy + 10);
      g.quadraticCurveTo(jx, jy, jx + 10, jy);
      g.lineTo(jx + 70, jy);
      g.quadraticCurveTo(jx + 80, jy, jx + 80, jy + 10);
      g.lineTo(jx + 80, jy + 232);
      g.stroke();
      g.restore();
      if (fill > 0.02) tag(g, 'O₂', jx + 40, jy + 50, C.blue);
      /* 导管 */
      var dx = inW ? jx + 40 : wx - 40,
        dy = inW ? wy + wh - 30 : wy - 30;
      g.save();
      g.strokeStyle = '#8fa3b8';
      g.lineWidth = 7;
      g.lineJoin = 'round';
      g.lineCap = 'round';
      g.beginPath();
      g.moveTo(ex, ey);
      g.lineTo(ex + 34, ey);
      g.lineTo(ex + 34, ey - 46);
      if (inW) {
        g.lineTo(wx + 50, ey - 46);
        g.lineTo(wx + 50, wy + wh - 30);
        g.lineTo(dx, dy);
        g.lineTo(dx, dy - 16);
      } else {
        g.lineTo(wx - 30, ey - 46);
        g.lineTo(wx - 30, wy + 30);
      }
      g.stroke();
      g.restore();
      if (st.heat && inW)
        bubbles(g, dx - 16, wy + 44, 32, wh - 90, t * (st.collect ? 1.6 : 0.7), st.collect ? 7 : 3);
      if (st.tight && !st.cotton) tag(g, '气密性良好', tx + 30, ty - 60, C.green);
      if (st.end) tag(g, '导管已移出水面，酒精灯已熄灭', W / 2, 44, C.green);
    },
  };
  CW.EXP = EXP;
  function normExp(p) {
    if (EXP[p.exp]) return { exp: p.exp };
    var steps = CW.arr(p.steps)
      .map(function (s) {
        var opts = CW.arr(s && s.opts)
          .map(function (o) {
            return {
              t: CW.str(o && o.t, 200),
              ok: !!(o && (o.ok === true || o.ok === 1 || o.ok === 'true')),
              say: CW.str(o && o.say, 400),
              fx: /^(boom|fire|splash|smoke|crack|burn|purple|no)$/.test(o && o.fx) ? o.fx : 'no',
            };
          })
          .filter(function (o) {
            return o.t;
          })
          .slice(0, 4);
        return { ask: CW.str(s && s.ask, 300), opts: opts };
      })
      .filter(function (s) {
        return (
          s.ask &&
          s.opts.some(function (o) {
            return o.ok;
          }) &&
          s.opts.length > 1
        );
      })
      .slice(0, 10);
    if (!steps.length) return { exp: 'na' };
    return {
      exp: 'custom',
      name: CW.str(p.name, 40) || '实验',
      goal: CW.str(p.goal, 200),
      eq: CW.str(p.eq, 120),
      phen: CW.arr(p.phen)
        .map(function (x) {
          return Array.isArray(x) ? [CW.str(x[0], 6), CW.str(x[1], 120)] : ['', CW.str(x, 120)];
        })
        .filter(function (x) {
          return x[1];
        })
        .slice(0, 8),
      steps: steps,
      scene: /^(beaker|tube|flask)$/.test(p.scene) ? p.scene : 'beaker',
      liquid: /^#[0-9a-f]{6}$/i.test(p.liquid) ? p.liquid : '#cfe4fb',
    };
  }
  CW.def('lab', {
    name: '虚拟实验',
    sub: ['化学'],
    ico: '验',
    desc: '一步一步选操作，做错了看后果：危险的实验也能「做」',
    ai: '{"exp":"custom","name":"实验名称","goal":"实验目的","scene":"beaker","liquid":"#cfe4fb","steps":[{"ask":"这一步该怎么做？","opts":[{"t":"正确的操作","ok":true,"say":"为什么对"},{"t":"常见的错误操作","ok":false,"say":"会有什么后果、为什么","fx":"splash"}]}],"phen":[["现象关键字","现象和解释"]],"eq":"化学方程式"}（内置的实验直接写 {"exp":"na"} 钠与水的反应、{"exp":"h2so4"} 浓硫酸的稀释、{"exp":"o2"} 加热高锰酸钾制氧气；自己编的写 exp:"custom"：scene 选 beaker 烧杯 / tube 试管 / flask 锥形瓶；每一步 2–3 个选项，只有一个 ok:true；错误选项的 fx 从 boom 爆炸 / fire 起火 / splash 液体飞溅 / smoke 冒烟 / crack 仪器炸裂 / burn 灼伤 / no 没有明显现象 里选；4–6 步；操作和后果必须符合教材和实验室安全规范）',
    fields: [
      {
        k: 'exp',
        l: '哪个实验',
        t: 'sel',
        opts: [
          ['na', '钠与水的反应'],
          ['h2so4', '浓硫酸的稀释'],
          ['o2', '加热高锰酸钾制氧气'],
          ['custom', '自己编的实验'],
        ],
      },
      { k: 'name', l: '实验名称（自己编的才用填，下同）', t: 'text' },
      { k: 'goal', l: '实验目的', t: 'text' },
      {
        k: 'scene',
        l: '画面上的仪器',
        t: 'sel',
        opts: [
          ['beaker', '烧杯'],
          ['tube', '试管'],
          ['flask', '锥形瓶'],
        ],
      },
      {
        k: 'steps',
        l: '步骤',
        t: 'list',
        row: 'ask',
        add: '加一步',
        of: [
          { k: 'ask', l: '这一步的问题', t: 'text' },
          {
            k: 'opts',
            l: '选项',
            t: 'list',
            row: 't',
            add: '加一个选项',
            of: [
              { k: 't', l: '操作', t: 'text' },
              { k: 'ok', l: '这是正确的操作', t: 'bool' },
              { k: 'say', l: '反馈（为什么对 / 会有什么后果）', t: 'area', rows: 2 },
              {
                k: 'fx',
                l: '做错的后果',
                t: 'sel',
                opts: [
                  ['no', '没有明显现象'],
                  ['boom', '爆炸'],
                  ['fire', '起火'],
                  ['splash', '液体飞溅'],
                  ['smoke', '冒烟'],
                  ['crack', '仪器炸裂'],
                  ['burn', '灼伤'],
                ],
              },
            ],
          },
        ],
      },
      { k: 'eq', l: '化学方程式', t: 'text' },
    ],
    presets: [
      {
        name: '钠与水的反应',
        desc: '浮、熔、游、响、红；钠取多了会怎样',
        title: '钠与水的反应',
        p: { exp: 'na' },
      },
      { name: '浓硫酸的稀释', desc: '酸入水还是水入酸', title: '浓硫酸的稀释', p: { exp: 'h2so4' } },
      {
        name: '加热高锰酸钾制氧气',
        desc: '查、装、定、点、收、离、熄',
        title: '实验室制取氧气',
        p: { exp: 'o2' },
      },
    ],
    norm: normExp,
    mount: function (host, p, env) {
      var X = p.exp === 'custom' ? p : EXP[p.exp],
        L = CW.lab(host, { left: 330, right: 410 });
      var pS = CW.panel(L.left, X.name, 'cw-fill cw-scroll'),
        pM = CW.panel(L.mid, ''),
        pA = CW.panel(L.right, '这一步', 'cw-fill cw-scroll');
      pM.parentNode.style.padding = '12px';
      var W = pM.clientWidth || 640,
        H = pM.clientHeight || 760,
        cv = CW.canvas(pM, W, H, env);
      var st = { t0: 0 },
        S = { i: 0, fx: null, fxT: 0, fb: null, t: 0, order: [], wrong: 0 };
      function shuffle(n) {
        var a = [];
        for (var i = 0; i < n; i++) a.push(i);
        for (i = n - 1; i > 0; i--) {
          var j = Math.floor(Math.random() * (i + 1)),
            x = a[i];
          a[i] = a[j];
          a[j] = x;
        }
        return a;
      }
      function reset() {
        st = { t0: 0 };
        S.i = 0;
        S.fx = null;
        S.fb = null;
        S.wrong = 0;
        S.order = X.steps.map(function (s) {
          return shuffle(s.opts.length);
        });
        draw();
      }
      function draw() {
        pS.innerHTML =
          (X.goal ? '<div class="cw-lab-goal">' + E(X.goal) + '</div>' : '') +
          X.steps
            .map(function (s, i) {
              var done = i < S.i,
                cur = i === S.i,
                ok = s.opts.filter(function (o) {
                  return o.ok;
                })[0];
              return (
                '<div class="cw-lab-step' +
                (done ? ' done' : cur ? ' cur' : '') +
                '"><i>' +
                (done ? CW.ICO.check : i + 1) +
                '</i><div>' +
                (done ? E(ok.t) : cur ? E(s.ask) : '第 ' + (i + 1) + ' 步') +
                '</div></div>'
              );
            })
            .join('');
        var s = X.steps[S.i];
        if (!s) {
          pA.parentNode.querySelector('.cw-ptitle').textContent = '实验完成';
          pA.innerHTML =
            '<div class="cw-tip ok" style="font-size:19px"><b>全部做对了' +
            (S.wrong ? '，中间错了 ' + S.wrong + ' 次' : '，一次都没错') +
            '</b></div>' +
            (X.phen && X.phen.length
              ? '<div class="cw-lab-phen">' +
                X.phen
                  .map(function (x) {
                    return (
                      '<div>' + (x[0] ? '<b>' + E(x[0]) + '</b>' : '') + '<span>' + E(x[1]) + '</span></div>'
                    );
                  })
                  .join('') +
                '</div>'
              : '') +
            (X.eq ? '<div class="cw-lab-eq">' + E(X.eq) + '</div>' : '') +
            '<div class="cw-row" style="margin-top:14px"></div>';
          CW.btn(pA.lastChild, CW.ICO.reset + '<span>再做一遍</span>', reset);
          return;
        }
        pA.parentNode.querySelector('.cw-ptitle').textContent =
          '第 ' + (S.i + 1) + ' 步 / 共 ' + X.steps.length + ' 步';
        pA.innerHTML =
          '<div class="cw-lab-ask">' +
          E(s.ask) +
          '</div><div class="cw-lab-opts">' +
          S.order[S.i]
            .map(function (k) {
              var o = s.opts[k],
                cls = S.fb && S.fb.k === k ? (o.ok ? ' ok' : ' bad') : '';
              return (
                '<button type="button" class="cw-lab-opt' +
                cls +
                '" data-k="' +
                k +
                '"' +
                (S.fb && S.fb.ok ? ' disabled' : '') +
                '>' +
                E(o.t) +
                '</button>'
              );
            })
            .join('') +
          '</div>' +
          (S.fb
            ? '<div class="cw-tip ' +
              (S.fb.ok ? 'ok' : 'bad') +
              '" style="margin-top:12px;font-size:18px"><b>' +
              (S.fb.ok ? '做对了' : '这样做有危险') +
              '</b><br>' +
              E(S.fb.say) +
              '</div>' +
              (S.fb.ok
                ? '<div class="cw-row" style="margin-top:12px"><button type="button" class="cw-btn pri" data-a="next">' +
                  (S.i < X.steps.length - 1 ? '下一步' : '看实验现象') +
                  '</button></div>'
                : '')
            : '');
      }
      CW.on(env, pA, 'click', function (e) {
        var b = e.target.closest('.cw-lab-opt'),
          s = X.steps[S.i];
        if (b && s && !(S.fb && S.fb.ok)) {
          var k = +b.getAttribute('data-k'),
            o = s.opts[k];
          S.fb = { k: k, ok: o.ok, say: o.say || (o.ok ? '对。' : '这样做不对。') };
          if (o.ok) {
            if (o.set)
              Object.keys(o.set).forEach(function (q) {
                st[q] = o.set[q];
              });
            st.t0 = S.t;
            S.fx = null;
          } else {
            S.wrong++;
            S.fx = o.fx || 'no';
            S.fxc = o.fxc;
            S.fxT = S.t;
            if (S.fx !== 'no') {
              cv.el.style.animation = 'none';
              void cv.el.offsetWidth;
              cv.el.style.animation = 'cwShake .5s';
            }
          }
          draw();
          return;
        }
        if (e.target.closest('[data-a=next]')) {
          S.i++;
          S.fb = null;
          S.fx = null;
          draw();
        }
      });
      cv.draw = function (g) {
        g.fillStyle = '#fff';
        g.fillRect(0, 0, W, H);
        var H0 = H;
        H = Math.round(Math.min(H0, 620 + (H0 - 620) * 0.45));
        if (X.draw) X.draw(g, st, W, H, S.t);
        else {
          var bx = W / 2 - 130,
            by = H - 320,
            lv = 0.3 + (0.3 * S.i) / X.steps.length;
          G.ground(g, 30, W - 30, by + 244);
          if (X.scene === 'tube') {
            g.save();
            g.fillStyle = X.liquid;
            G.rr(g, W / 2 - 26, by + 240 - 200 * lv, 52, 200 * lv, 20);
            g.fill();
            g.strokeStyle = '#6d7a8c';
            g.lineWidth = 4;
            g.beginPath();
            g.moveTo(W / 2 - 30, by - 40);
            g.lineTo(W / 2 - 30, by + 214);
            g.quadraticCurveTo(W / 2 - 30, by + 244, W / 2, by + 244);
            g.quadraticCurveTo(W / 2 + 30, by + 244, W / 2 + 30, by + 214);
            g.lineTo(W / 2 + 30, by - 40);
            g.stroke();
            g.restore();
          } else if (X.scene === 'flask') {
            g.save();
            g.fillStyle = X.liquid;
            g.beginPath();
            g.moveTo(W / 2 - 110 * (0.4 + lv * 0.6), by + 240 - 150 * lv);
            g.lineTo(W / 2 + 110 * (0.4 + lv * 0.6), by + 240 - 150 * lv);
            g.lineTo(W / 2 + 126, by + 238);
            g.lineTo(W / 2 - 126, by + 238);
            g.closePath();
            g.fill();
            g.strokeStyle = '#6d7a8c';
            g.lineWidth = 4;
            g.lineJoin = 'round';
            g.beginPath();
            g.moveTo(W / 2 - 28, by - 30);
            g.lineTo(W / 2 - 28, by + 50);
            g.lineTo(W / 2 - 130, by + 240);
            g.lineTo(W / 2 + 130, by + 240);
            g.lineTo(W / 2 + 28, by + 50);
            g.lineTo(W / 2 + 28, by - 30);
            g.stroke();
            g.restore();
          } else beaker(g, bx, by, 260, 240, lv, X.liquid, S.t);
          if (S.fb && S.fb.ok) bubbles(g, W / 2 - 60, by + 100, 120, 130, S.t, 6);
        }
        if (S.fx && S.fx !== 'no') {
          var ft = S.t - S.fxT,
            fx = W / 2,
            fy = H - 240;
          if (S.fx === 'boom') {
            if (ft < 0.9) boom(g, fx, fy, ft);
            smoke(g, fx, fy, S.t, '#7a7a77');
          } else if (S.fx === 'fire') {
            flame(g, fx, fy + 40, 2.4, S.t);
            flame(g, fx - 50, fy + 50, 1.6, S.t + 0.3);
            flame(g, fx + 54, fy + 50, 1.7, S.t + 0.6);
            smoke(g, fx, fy - 80, S.t);
          } else if (S.fx === 'splash') splash(g, fx, fy, ft, S.fxc);
          else if (S.fx === 'smoke') smoke(g, fx, fy, S.t);
          else if (S.fx === 'purple') {
            g.save();
            g.globalAlpha = CW.clamp(ft / 1.5, 0, 0.55);
            g.fillStyle = '#b05ac8';
            g.fillRect(W - 283, H - 180, 264, 107);
            g.restore();
          } else if (S.fx === 'crack') {
            g.save();
            g.strokeStyle = C.red;
            g.lineWidth = 4;
            g.lineJoin = 'bevel';
            var k = CW.clamp(ft / 0.4, 0, 1);
            g.beginPath();
            [
              [0, -90],
              [-26, -40],
              [8, -18],
              [-20, 30],
              [14, 54],
              [-6, 100],
            ].forEach(function (q, i) {
              if (i / 5 > k) return;
              if (i) g.lineTo(fx + q[0], fy + q[1]);
              else g.moveTo(fx + q[0], fy + q[1]);
            });
            g.stroke();
            g.restore();
          } else if (S.fx === 'burn') {
            g.save();
            g.globalAlpha = 0.5 + Math.sin(S.t * 8) * 0.2;
            g.fillStyle = C.red;
            g.beginPath();
            g.arc(fx, fy, 60, 0, 6.2832);
            g.fill();
            g.restore();
            smoke(g, fx, fy - 40, S.t, '#c98a8a');
          }
          G.text(
            g,
            {
              boom: '爆炸！',
              fire: '起火了！',
              splash: '液体飞溅！',
              smoke: '冒烟了',
              crack: '仪器炸裂！',
              burn: '被灼伤！',
              purple: '水槽里的水变成了紫红色',
            }[S.fx] || '',
            W / 2,
            52,
            { size: 30, bold: 1, c: C.red, align: 'center', halo: 1 },
          );
        }
        if (X.phen && st.react && X === EXP.na) {
          var tt = S.t - st.t0;
          X.phen.forEach(function (x, i) {
            if (tt > 0.6 + i * 1.1)
              G.text(g, x[0], 40 + i * 56, 60, {
                size: 34,
                bold: 1,
                c: i === 4 ? C.red : C.blue,
                font: CW.KAI,
              });
          });
        }
      };
      reset();
      CW.loop(
        env,
        function (dt) {
          S.t += dt;
          cv.paint();
        },
        true,
      );
    },
  });

  CW.css = CW.css.concat([
    '.cw-mol-n{font-size:28px;font-weight:800;display:flex;align-items:baseline;gap:14px;margin-bottom:8px}.cw-mol-n span{font-size:24px;font-weight:600;color:#2f7ff0;font-family:Georgia,serif}',
    '.cw-mol-leg{display:flex;flex-wrap:wrap;gap:8px 16px;margin-top:12px;font-size:17px;color:#5c5c5a}.cw-mol-leg span{display:inline-flex;align-items:center;gap:7px;font-family:Georgia,serif}.cw-mol-leg i{width:18px;height:18px;border-radius:50%;box-shadow:0 0 0 1px rgba(0,0,0,.3) inset}',
    '.cw-bal{display:flex;flex-direction:column;gap:16px;height:100%}.cw-bal-top{padding:20px 28px 22px}',
    '.cw-bal-name{font-size:20px;color:#5c5c5a;display:flex;align-items:center;gap:14px;margin-bottom:14px}.cw-bal-name .cw-tag{margin-left:auto}',
    '.cw-bal-eq{display:flex;align-items:flex-end;justify-content:center;gap:14px;flex-wrap:wrap}',
    '.cw-bal-sp{display:flex;align-items:flex-end;gap:10px}.cw-bal-co{display:flex;flex-direction:column;align-items:center;gap:2px}',
    '.cw-stage .cw-bal-co button{width:44px;height:30px;border-radius:9px;background:#f0f0ee;font-size:22px;font-weight:700;line-height:1;color:#5c5c5a}.cw-stage .cw-bal-co button:hover{background:#e4e4e1}',
    '.cw-bal-co b{font-size:50px;line-height:1.1;font-family:Georgia,"Times New Roman",serif;color:#c9c8c2;min-width:44px;text-align:center}.cw-bal-co b.on{color:#2f7ff0}',
    '.cw-bal-f{font-size:54px;font-family:Georgia,"Times New Roman",serif;line-height:1.15;padding-bottom:30px;white-space:nowrap}.cw-bal-f sub{font-size:.58em}',
    '.cw-bal-plus{font-size:42px;color:#9a9a97;padding-bottom:36px}',
    '.cw-bal-arrow{display:flex;flex-direction:column;align-items:center;padding:0 6px 50px;min-width:110px}.cw-bal-arrow small{font-size:19px;color:#e89a0c;height:26px;font-weight:600}.cw-bal-arrow i{display:block;width:100%;height:10px;border-top:3px solid #171717;border-bottom:3px solid #171717}.cw-bal-arrow.ok i{border-color:#1d9a57}',
    '.cw-bal-mid{flex:1;min-height:0;display:grid;grid-template-columns:1fr 460px;gap:16px}.cw-bal-vis{display:flex;flex-direction:column;min-height:0}.cw-bal-cv{flex:1;min-height:0;position:relative;overflow:hidden}.cw-bal-tbl{overflow:auto}',
    '.cw-bal-t{width:100%;border-collapse:collapse;font-size:21px}.cw-bal-t th{font-size:15px;font-weight:500;color:#9a9a97;text-align:left;padding:4px 8px}.cw-bal-t td{padding:9px 8px;border-top:1px solid #f0f0ee;font-variant-numeric:tabular-nums}.cw-bal-t td:first-child{font-family:Georgia,serif;font-weight:700}.cw-bal-t td i{display:inline-block;width:16px;height:16px;border-radius:50%;margin-right:9px;vertical-align:-2px;box-shadow:0 0 0 1px rgba(0,0,0,.3) inset}',
    '.cw-bal-t tr.ok td:last-child{color:#1d9a57;font-size:17px}.cw-bal-t tr.bad td:last-child{color:#e5483b;font-size:17px;font-weight:600}.cw-bal-t tr.bad td:nth-child(2),.cw-bal-t tr.bad td:nth-child(3){color:#e5483b;font-weight:700}',
    '.cw-lab-goal{font-size:17px;color:#5c5c5a;margin-bottom:12px;line-height:1.55}',
    '.cw-lab-step{display:flex;gap:12px;align-items:flex-start;padding:10px 12px;border-radius:14px;margin-bottom:7px;font-size:18px;line-height:1.5;color:#b0b0ad}.cw-lab-step>i{flex:none;width:30px;height:30px;border-radius:50%;background:#eeeeec;font-style:normal;font-weight:700;font-size:15px;display:grid;place-items:center;color:#9a9a97}',
    '.cw-lab-step.cur{background:#e8f1fe;color:#171717;font-weight:600}.cw-lab-step.cur>i{background:#2f7ff0;color:#fff}.cw-lab-step.done{color:#333;background:#f6f6f5}.cw-lab-step.done>i{background:#1d9a57;color:#fff}.cw-lab-step.done svg{width:17px;height:17px}',
    '.cw-lab-ask{font-size:24px;font-weight:700;line-height:1.5;margin-bottom:14px}.cw-lab-opts{display:flex;flex-direction:column;gap:10px}',
    '.cw-stage .cw-lab-opt{text-align:left;padding:13px 16px;border-radius:14px;background:#fff;box-shadow:0 0 0 1.5px #dcdcd9 inset;font-size:20px;line-height:1.5}.cw-stage .cw-lab-opt:hover{box-shadow:0 0 0 2px #2f7ff0 inset}.cw-stage .cw-lab-opt.ok{background:#e6f5ec;box-shadow:0 0 0 2px #1d9a57 inset}.cw-stage .cw-lab-opt.bad{background:#fdecea;box-shadow:0 0 0 2px #e5483b inset}',
    '.cw-lab-phen{margin-top:12px;display:flex;flex-direction:column;gap:8px}.cw-lab-phen div{display:flex;gap:12px;align-items:baseline;font-size:18px;line-height:1.5}.cw-lab-phen b{flex:none;min-width:34px;font-size:24px;color:#2f7ff0;font-family:' +
      CW.KAI +
      '}',
    '.cw-lab-eq{margin-top:14px;font-size:24px;font-family:Georgia,"Times New Roman",serif;text-align:center;background:#f6f6f5;border-radius:12px;padding:10px}',
  ]);
});
