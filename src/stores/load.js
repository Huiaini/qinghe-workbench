import { storage } from '../services/storage.js';
import { LEGACY_KEYS } from '../config/app.js';
import { looksV11, mergeLegacy } from './legacy.js';
import { migrate } from './schema.js';
function load(source = storage, raw = source.read()) {
  if (raw == null) {
    // 第一次打开 v2.0：把旧版班主任工作台（v1.1）和任课教师工作台的数据接过来；两个都用过就合并
    var got = [];
    LEGACY_KEYS.forEach(function (k) {
      var r0 = source.read(k);
      if (r0) {
        try {
          var o = JSON.parse(r0);
          if (o && o.settings && o.settings.onboarded) got.push(o);
        } catch (e) {}
      }
    });
    if (!got.length) return null;
    try {
      var vs = got.filter(looksV11)[0],
        rk = got.filter(function (o) {
          return !looksV11(o);
        })[0];
      if (vs && rk) return mergeLegacy(migrate(rk), migrate(vs));
      var d = migrate(got[0]);
      d.from = d.from || 'rk';
      return d;
    } catch (e2) {
      return null;
    }
  }
  const data = typeof raw==='string'?JSON.parse(raw):raw;
  if (!data?.settings || (!Array.isArray(data.classes) && !looksV11(data))) throw Error('工作台数据不完整');
  return migrate(data);
}

export { load };
