import { browserSaveDelay } from '../config/distribution.js';
import { resetIndex } from './classes.js';
import { storage } from '../services/storage.js';
var S = null; // 全局状态
var saveTimer = null;
var CACHE = {};
function reindex() {
  resetIndex();
  CACHE = {};
}
function save(now) {
  if (!S) return;
  reindex();
  clearTimeout(saveTimer);
  var run = function () {
    var ok = storage.write(S);
    if (!ok) onFailure();
    saveTimer = null;
    return ok;
  };
  if (now || storage.sqlite) return run();
  else saveTimer = setTimeout(run, browserSaveDelay);
}
let onFailure = () => {};
function onStorageFailure(fn) {
  onFailure = fn;
}
function replaceState(value) {
  clearTimeout(saveTimer);
  saveTimer = null;
  S = value;
  reindex();
}
function flush() {
  if (saveTimer) save(true);
}
export { S, CACHE, save, reindex, replaceState, onStorageFailure, flush };
