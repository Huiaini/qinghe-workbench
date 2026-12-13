var GROUPS = [
  { name: '第一组', color: '#e5483b' },
  { name: '第二组', color: '#2f7ff0' },
  { name: '第三组', color: '#f2b01e' },
  { name: '第四组', color: '#14b0a6' },
  { name: '第五组', color: '#7a5af5' },
  { name: '第六组', color: '#3ea35c' },
];

function hash(str) {
  var h = 2166136261;
  str = String(str);
  for (var i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}
function rng(seed) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    var t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function groupColor(i) {
  return GROUPS[((i % GROUPS.length) + GROUPS.length) % GROUPS.length].color;
}

export { hash, groupColor, rng, GROUPS };
