import { CW_MEDIA } from '../courseware/registry.js';
const builtin = (id) => /^(?:hn-|b:)/.test(id);
import { mmB64Blob } from './multimedia.js';
import { uid } from '../utils/common.js';
import { S } from '../stores/session.js';
/* ---------- 课件素材库：图片、音频、视频存在浏览器的 IndexedDB 里，课件里只记素材的 id ---------- */
var ASSET = {
  db: null,
  ok: false,
  loaded: false,
  urls: Object.create(null),
  meta: Object.create(null),
  mem: Object.create(null),
  /* 内置的示例画面（cw-media.js）：不进 IndexedDB，不会被清理；复制、导出时和别的素材一样用 */
  fixed(media) {
    for (const [id, asset] of Object.entries(media)) {
      const data = asset.data;
      const bytes =
        ((data.length - data.indexOf(',') - 1) * 3) / 4 -
        (data.endsWith('==') ? 2 : data.endsWith('=') ? 1 : 0);
      ASSET.meta[id] = {
        kind: 'img',
        name: asset.name,
        type: 'image/webp',
        size: bytes,
        ai: asset.ai === 0 ? 0 : 1,
        t: 0,
        fixed: 1,
      };
    }
  },
  load: function () {
    return new Promise(function (res) {
      function done() {
        ASSET.loaded = true;
        res();
      }
      try {
        var r = indexedDB.open('bzr-cw', 1);
        r.onupgradeneeded = function () {
          var d = r.result;
          if (!d.objectStoreNames.contains('a')) d.createObjectStore('a');
          if (!d.objectStoreNames.contains('hz')) d.createObjectStore('hz');
        };
        r.onerror = done;
        r.onsuccess = function () {
          ASSET.db = r.result;
          ASSET.ok = true;
          try {
            var cur = ASSET.db.transaction('a', 'readonly').objectStore('a').openCursor();
            cur.onsuccess = function () {
              var c = cur.result;
              if (c) {
                ASSET.reg(c.key, c.value);
                c.continue();
              } else done();
            };
            cur.onerror = done;
          } catch (e) {
            done();
          }
        };
      } catch (e) {
        done();
      }
    });
  },
  reg: function (id, rec) {
    if (!rec || !rec.blob || builtin(id)) return;
    if (ASSET.urls[id])
      try {
        URL.revokeObjectURL(ASSET.urls[id]);
      } catch (e) {}
    delete ASSET.urls[id];
    ASSET.mem[id] = rec;
    ASSET.meta[id] = {
      kind: rec.kind,
      name: rec.name || '',
      type: rec.blob.type,
      size: rec.blob.size,
      ai: rec.ai ? 1 : 0,
      t: rec.t || 0,
    };
  },
  put: function (blob, o, id) {
    o = o || {};
    id = id || uid('as');
    var rec = {
      blob: blob,
      kind: o.kind || (/^image/.test(blob.type) ? 'img' : /^video/.test(blob.type) ? 'video' : 'audio'),
      name: o.name || '',
      ai: o.ai ? 1 : 0,
      t: Date.now(),
    };
    ASSET.reg(id, rec);
    if (ASSET.ok) {
      try {
        ASSET.db.transaction('a', 'readwrite').objectStore('a').put(rec, id);
      } catch {
        ASSET.ok = false;
      }
    }
    return id;
  },
  url: function (id) {
    if (id && !ASSET.urls[id]) {
      const blob = CW_MEDIA[id] ? ASSET.fixedBlob(id) : ASSET.mem[id]?.blob;
      if (blob) ASSET.urls[id] = URL.createObjectURL(blob);
    }
    return (id && ASSET.urls[id]) || '';
  },
  has: function (id) {
    return !!(id && (CW_MEDIA[id] || ASSET.mem[id]));
  },
  del: function (id) {
    if (builtin(id)) return;
    if (ASSET.urls[id])
      try {
        URL.revokeObjectURL(ASSET.urls[id]);
      } catch (e) {}
    delete ASSET.urls[id];
    delete ASSET.meta[id];
    delete ASSET.mem[id];
    if (ASSET.ok)
      try {
        ASSET.db.transaction('a', 'readwrite').objectStore('a').delete(id);
      } catch (e2) {}
  },
  fixedBlob(id) {
    const data = CW_MEDIA[id].data;
    return mmB64Blob(data.slice(data.indexOf(',') + 1), ASSET.meta[id].type);
  },
  blob: function (id) {
    if (CW_MEDIA[id]) return Promise.resolve(ASSET.fixedBlob(id));
    return Promise.resolve(ASSET.mem[id]?.blob ?? null);
  },
  dataURL: function (id) {
    if (CW_MEDIA[id]) return Promise.resolve(CW_MEDIA[id].data);
    return ASSET.blob(id).then(function (b) {
      if (!b) return '';
      return new Promise(function (res) {
        var rd = new FileReader();
        rd.onload = function () {
          res(String(rd.result));
        };
        rd.onerror = function () {
          res('');
        };
        rd.readAsDataURL(b);
      });
    });
  },
  /* 一份数据（课件的 scenes）里用到了哪些素材 */
  scan: function (v, out) {
    out = out || {};
    if (typeof v === 'string') {
      if (ASSET.meta[v]) out[v] = 1;
    } else if (Array.isArray(v))
      v.forEach(function (x) {
        ASSET.scan(x, out);
      });
    else if (v && typeof v === 'object')
      Object.keys(v).forEach(function (k) {
        ASSET.scan(v[k], out);
      });
    return out;
  },
  used: function () {
    return ASSET.scan([S.cw || [], S.honor || []]);
  },
  gc: function () {
    if (!ASSET.loaded) return;
    var u = ASSET.used(),
      now = Date.now();
    Object.keys(ASSET.meta).forEach(function (k) {
      if (!u[k] && !ASSET.meta[k].fixed && now - (ASSET.meta[k].t || 0) > 3600000) ASSET.del(k);
    });
  },
  /* 打包成 { id: { type, kind, name, ai, data(dataURL) } }；limit：总大小超过这个数（字节）就不带视频 */
  pack: function (ids, limit) {
    var out = {},
      total = 0,
      skipped = 0;
    ids = ids.filter(function (k) {
      return ASSET.meta[k];
    });
    ids.forEach(function (k) {
      total += ASSET.meta[k].size;
    });
    var drop = limit && total > limit;
    return ids
      .reduce(function (p, k) {
        return p.then(function () {
          var m = ASSET.meta[k];
          if (drop && m.kind === 'video') {
            skipped++;
            return;
          }
          return ASSET.dataURL(k).then(function (d) {
            if (d) out[k] = { type: m.type, kind: m.kind, name: m.name, ai: m.ai, data: d };
          });
        });
      }, Promise.resolve())
      .then(function () {
        return { assets: out, skipped: skipped };
      });
  },
  unpack: function (o) {
    if (!o || typeof o !== 'object') return;
    Object.keys(o).forEach(function (k) {
      var x = o[k];
      if (!x || !x.data || builtin(k)) return;
      try {
        var m = String(x.data).match(/^data:([^;,]+)[^,]*,(.*)$/);
        if (m) ASSET.put(mmB64Blob(m[2], x.type || m[1]), { kind: x.kind, name: x.name, ai: x.ai }, k);
      } catch (e) {}
    });
  },
  fmtSize: function (n) {
    return n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';
  },
};

export { ASSET };
