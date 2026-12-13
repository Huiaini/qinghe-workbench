import { clamp, uid } from '../utils/common.js';
export function updateUnits(S, list) {
  const old = Object.create(null);
  S.units.forEach(function (u) {
    old[u.name] = u.id;
  });
  var used = {};
  S.units = list.map(function (u) {
    var id = old[u.name] && !used[old[u.name]] ? old[u.name] : uid('u');
    used[id] = 1;
    return { id: id, name: u.name.slice(0, 40), hours: clamp(u.hours, 0, 60) };
  });
  var keep = {};
  S.units.forEach(function (u) {
    keep[u.id] = 1;
  });
  Object.keys(S.prog).forEach(function (cid) {
    Object.keys(S.prog[cid]).forEach(function (k) {
      if (!keep[k]) delete S.prog[cid][k];
    });
  });
}
