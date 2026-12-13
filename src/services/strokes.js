import { HZ_BUILTIN } from '../assets/strokes.js';
import { ASSET } from './assets.js';
/* ---------- 笔顺数据：内置几个字（cw-hz.js），其他字联网时按需取一次，取到就存在本机 ---------- */
var HZ = {
  mem: {},
  miss: {},
  SRC: [
    'https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0.1/',
    'https://unpkg.com/hanzi-writer-data@2.0.1/',
    'https://registry.npmmirror.com/hanzi-writer-data/2.0.1/files/',
  ],
  ok: function (d) {
    return d && Array.isArray(d.strokes) && Array.isArray(d.medians) && d.strokes.length
      ? { strokes: d.strokes, medians: d.medians }
      : null;
  },
  store(c, data) {
    const d = HZ.ok(data);
    if (!d) return;
    HZ.mem[c] = d;
    delete HZ.miss[c];
    if (ASSET.ok) {
      try {
        ASSET.db.transaction('hz', 'readwrite').objectStore('hz').put(d, c);
      } catch {
        console.warn('笔顺已缓存于本次会话');
      }
    }
  },
  local: function (c) {
    if (HZ_BUILTIN[c]) return Promise.resolve(HZ_BUILTIN[c]);
    if (HZ.mem[c]) return Promise.resolve(HZ.mem[c]);
    if (!ASSET.ok) return Promise.resolve(null);
    return new Promise(function (res) {
      try {
        var q = ASSET.db.transaction('hz', 'readonly').objectStore('hz').get(c);
        q.onsuccess = function () {
          var d = HZ.ok(q.result);
          if (d) HZ.mem[c] = d;
          res(d);
        };
        q.onerror = function () {
          res(null);
        };
      } catch (e) {
        res(null);
      }
    });
  },
  get: function (c, force) {
    return HZ.local(c).then(function (d) {
      if (d || (HZ.miss[c] && !force) || !/[㐀-鿿]/.test(c)) return d;
      var i = 0;
      function next() {
        if (i >= HZ.SRC.length) {
          HZ.miss[c] = 1;
          return null;
        }
        var ctrl = window.AbortController ? new AbortController() : null,
          tm = setTimeout(function () {
            if (ctrl) ctrl.abort();
          }, 7000);
        return fetch(HZ.SRC[i++] + encodeURIComponent(c) + '.json', ctrl ? { signal: ctrl.signal } : {})
          .then(function (r) {
            clearTimeout(tm);
            if (!r.ok) throw new Error('x');
            return r.json();
          })
          .then(function (j) {
            var d2 = HZ.ok(j);
            if (!d2) throw new Error('x');
            HZ.store(c, d2);
            return d2;
          })
          .catch(function () {
            clearTimeout(tm);
            return next();
          });
      }
      return next();
    });
  },
};

export { HZ };
