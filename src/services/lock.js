import { S, flush } from '../stores/session.js';
import { storage } from './storage.js';

/* =========================================================
   锁定与闲置退出
   只有服务端会话（data-storage="sqlite"）才需要锁定：
   本地文件版没有会话，锁不了也不算泄漏。
   ========================================================= */

const DEFAULT_MINUTES = 30; // 默认闲置 30 分钟自动退出
const ACTIVITY = ['pointerdown', 'keydown', 'wheel', 'touchstart'];

export function lockable() {
  return !!storage.sqlite;
}

export function idleMinutes() {
  const value = Number(S && S.settings ? S.settings.lockMins : NaN);
  if (!Number.isFinite(value) || value < 0) return DEFAULT_MINUTES;
  return value;
}

/** 退出：撤掉服务端会话后回到秘钥登录页。只跳页面不撤会话等于没退。 */
export function lockNow() {
  try {
    flush(); // 先把积压的改动交给 storage 写入，再离开
  } catch (e) {}
  setTimeout(function () {
    location.replace('/__auth/logout');
  }, 250);
}

/** 闲置计时：超过设定分钟没有操作就自动退出，避免离开工位后被别人接着改。 */
export function installIdleLock() {
  if (!lockable()) return;
  let last = Date.now();
  let timer = null;
  let kicking = false;

  function clear() {
    if (timer) clearTimeout(timer);
    timer = null;
  }
  function schedule() {
    clear();
    const minutes = idleMinutes();
    if (!minutes) return;
    const left = minutes * 60000 - (Date.now() - last);
    timer = setTimeout(function () {
      timer = null;
      if (Date.now() - last >= minutes * 60000) lockNow();
      else schedule();
    }, Math.max(left, 1000));
  }
  function bump() {
    if (kicking) return;
    kicking = true; // 高频事件（滚轮、指针）最多每 5 秒记一次
    setTimeout(function () {
      kicking = false;
    }, 5000);
    last = Date.now();
    schedule();
  }

  ACTIVITY.forEach(function (name) {
    window.addEventListener(name, bump, { passive: true });
  });
  document.addEventListener('visibilitychange', function () {
    const minutes = idleMinutes();
    if (!minutes) return;
    // 挂后台时定时器可能被浏览器节流，回到前台先补算离开的时长
    if (Date.now() - last >= minutes * 60000) lockNow();
    else schedule();
  });
  schedule();
}
