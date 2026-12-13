import { JsonSnapshot } from '../../packages/json-snapshot/index.js';
import { workspacePath as endpoint } from '../config/distribution.js';
const headers = { 'X-Workstation': '1', 'Content-Type': 'application/json' };

export function sqliteStorage() {
  let revision, pending, task, failure, committed;
  const indicator = document.getElementById('sync-status');
  function status(text, error = false) {
    indicator.textContent = text;
    indicator.classList.toggle('failed', error);
    indicator.hidden = !text;
  }
  async function connect() {
    const response = await fetch(endpoint, { headers, cache: 'no-store' });
    if (!response.ok) throw Error('读取 SQLite 失败');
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
    status('正在保存到 SQLite…');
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
              : 'SQLite 保存失败，请检查本机服务并导出备份',
          );
        revision = (await response.json()).revision;
        committed = next;
      }
      failure = null;
      status('');
      return true;
    } catch (error) {
      failure = error;
      status(error.message === 'Failed to fetch' ? '本机服务连接失败，请导出备份' : error.message, true);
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
