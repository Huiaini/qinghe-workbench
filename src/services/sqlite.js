import { JsonSnapshot } from '../../packages/json-snapshot/index.js';
import { workspacePath as endpoint } from '../config/distribution.js';
const headers = { 'X-Workstation': '1', 'Content-Type': 'application/json' };

export function sqliteStorage() {
  let revision, pending, task, failure, committed, flashTimer;
  const indicator = document.getElementById('sync-status');
  function status(text, error = false) {
    indicator.textContent = text;
    indicator.classList.toggle('failed', error);
    indicator.hidden = !text;
  }
  /** 写完短暂显示「已保存」，让人看得见这次改动确实落地，不用靠刷新去验证。 */
  function saved() {
    clearTimeout(flashTimer);
    status('已保存');
    flashTimer = setTimeout(() => {
      flashTimer = null;
      if (task) return; // 期间又有新改动在写，别把「正在保存」清掉
      status('');
    }, 1200);
  }
  async function connect() {
    const response = await fetch(endpoint, { headers, cache: 'no-store' });
    // 访问口令会话已过期：回到登录页，不能落到「无法读取本机数据」的恢复页
    if (response.status === 401) {
      location.replace('/');
      throw Error('需要重新验证访问口令');
    }
    if (!response.ok) throw Error('读取云端数据失败');
    const result = await response.json();
    revision = result.revision;
    committed = new JsonSnapshot(result.state || {});
    window.addEventListener('beforeunload', (event) => {
      if (!task && !failure) return;
      event.preventDefault();
      event.returnValue = true;
    });
    return result.state;
  }
  // Only one write in flight. While it runs, retain the newest complete snapshot.
  async function drain() {
    await Promise.resolve();
    clearTimeout(flashTimer);
    flashTimer = null;
    status('正在保存…');
    let wrote = false;
    try {
      while (pending) {
        const next = new JsonSnapshot(pending);
        pending = null;
        const diff = next.diff(committed);
        if (!diff) continue;
        const body =
          '{"revision":' +
          revision +
          ',"state":' +
          diff.json +
          ',"removed":' +
          JSON.stringify(diff.removed) +
          '}';
        const response = await fetch(endpoint, { method: revision ? 'PATCH' : 'PUT', headers, body });
        if (!response.ok)
          throw Error(
            response.status === 409
              ? '其他窗口已更新数据，请导出当前备份后刷新'
              : response.status === 401
                ? '访问口令已过期，请刷新页面重新验证后再保存'
                : '保存失败，请检查网络后重试',
          );
        revision = (await response.json()).revision;
        committed = next;
        wrote = true;
      }
      failure = null;
      if (wrote) saved();
      else status('');
      return true;
    } catch (error) {
      failure = error;
      status(error.message === 'Failed to fetch' ? '网络连接失败，这次改动未保存，请导出备份' : error.message, true);
      return false;
    } finally {
      task = null;
    }
  }
  return {
    sqlite: true,
    connect,
    ok: () => !failure,
    read: (key) => (key == null ? (revision ? committed.encode() : null) : null),
    write(state) {
      pending = state;
      task ??= drain();
      return task;
    },
  };
}
