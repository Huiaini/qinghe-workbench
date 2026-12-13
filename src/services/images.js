import { S, save } from '../stores/session.js';
/* ---------- 题目图片：存在浏览器的 IndexedDB 里（不占本地存储的 5MB），备份时一起导出 ---------- */
var IMG = {
  db: null,
  cache: {},
  ok: false,
  loaded: false,
  load: function () {
    return new Promise(function (res) {
      try {
        var r = indexedDB.open('bzr-qimg', 1);
        r.onupgradeneeded = function () {
          r.result.createObjectStore('img');
        };
        r.onerror = function () {
          IMG.loaded = true;
          res();
        };
        r.onsuccess = function () {
          IMG.db = r.result;
          IMG.ok = true;
          try {
            var cur = IMG.db.transaction('img', 'readonly').objectStore('img').openCursor();
            cur.onsuccess = function () {
              var c = cur.result;
              if (c) {
                IMG.cache[c.key] = c.value;
                c.continue();
              } else {
                IMG.loaded = true;
                res();
              }
            };
            cur.onerror = function () {
              IMG.loaded = true;
              res();
            };
          } catch (e) {
            IMG.loaded = true;
            res();
          }
        };
      } catch (e) {
        IMG.loaded = true;
        res();
      }
    }).then(function () {
      // IndexedDB 用不了时，图片退回到普通存储里
      if (S && S.qimg) {
        Object.keys(S.qimg).forEach(function (k) {
          if (!IMG.cache[k]) IMG.cache[k] = S.qimg[k];
        });
      }
    });
  },
  put: function (id, data) {
    IMG.cache[id] = data;
    if (IMG.ok) {
      try {
        IMG.db.transaction('img', 'readwrite').objectStore('img').put(data, id);
        return;
      } catch (e) {}
    }
    if (S) {
      S.qimg = S.qimg || {};
      S.qimg[id] = data;
      save();
    }
  },
  del: function (id) {
    delete IMG.cache[id];
    if (IMG.ok) {
      try {
        IMG.db.transaction('img', 'readwrite').objectStore('img').delete(id);
      } catch (e) {}
    }
    if (S && S.qimg) {
      delete S.qimg[id];
    }
  },
  url: function (id) {
    return id ? IMG.cache[id] || '' : '';
  },
  used: function () {
    var u = {};
    S.qb.forEach(function (q) {
      if (q.img) u[q.img] = 1;
    });
    S.papers.forEach(function (p) {
      p.items.forEach(function (q) {
        if (q.img) u[q.img] = 1;
      });
    });
    if (S.kb) {
      S.kb.cards.forEach(function (c) {
        if (c.img) u[c.img] = 1;
      });
      (S.kb.work || []).forEach(function (x) {
        if (x.img) u[x.img] = 1;
      });
    }
    return u;
  },
  gc: function () {
    var u = IMG.used();
    Object.keys(IMG.cache).forEach(function (k) {
      if (!u[k]) IMG.del(k);
    });
  },
  // 备份：只带上还在用的图片
  pack: function () {
    var u = IMG.used(),
      o = {};
    Object.keys(u).forEach(function (k) {
      if (IMG.cache[k]) o[k] = IMG.cache[k];
    });
    return o;
  },
};
/* 图片压缩：最长边 900（题图）或 1800（答卷照片），转成 JPEG；返回 dataURL */
function shrinkImage(file, maxSide, quality) {
  return new Promise(function (res, rej) {
    var rd = new FileReader();
    rd.onerror = function () {
      rej(new Error('读不了这个文件'));
    };
    rd.onload = function () {
      var im = new Image();
      im.onerror = function () {
        rej(
          new Error(
            '这个图片格式浏览器打不开（苹果手机的 HEIC 照片请在手机设置里改成「兼容性最佳」，或截图后再传）',
          ),
        );
      };
      im.onload = function () {
        var w = im.naturalWidth,
          h = im.naturalHeight,
          k = Math.min(1, maxSide / Math.max(w, h));
        var cv = document.createElement('canvas');
        cv.width = Math.round(w * k);
        cv.height = Math.round(h * k);
        var ctx = cv.getContext('2d');
        ctx.fillStyle = '#fff';
        ctx.fillRect(0, 0, cv.width, cv.height);
        ctx.drawImage(im, 0, 0, cv.width, cv.height);
        res(cv.toDataURL('image/jpeg', quality || 0.82));
      };
      im.src = rd.result;
    };
    rd.readAsDataURL(file);
  });
}

export { IMG, shrinkImage };
