import { sqliteStorage } from './sqlite.js';
import { STORE_KEY, onlineDemo } from '../config/app.js';
// 读和写分开处理。空间已满时旧数据通常仍可读取。
export function createStorage(resolve) {
  let backend;
  try {
    backend = resolve();
  } catch {
    backend = null;
  }
  let writable = !!backend;
  const memory = new Map();
  return {
    ok: () => writable,
    read(key = STORE_KEY) {
      if (memory.has(key)) return memory.get(key);
      return backend?.getItem(key) ?? null;
    },
    write(state) {
      const raw = JSON.stringify(state);
      try {
        if (!backend) {
          memory.set(STORE_KEY, raw);
          return false;
        }
        backend.setItem(STORE_KEY, raw);
        memory.delete(STORE_KEY);
        writable = true;
        return true;
      } catch {
        writable = false;
        memory.set(STORE_KEY, raw);
        return false;
      }
    },
  };
}
export const storage =
  globalThis.document?.documentElement.dataset.storage === 'sqlite'
    ? sqliteStorage()
    : createStorage(() => (onlineDemo ? globalThis.sessionStorage : globalThis.localStorage));
