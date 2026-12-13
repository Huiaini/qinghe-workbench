import { createApp, type App } from 'vue';
import { STORE_KEY, LEGACY_KEYS, onlineDemo } from '../config/app.js';
import { workspaceFile } from '../config/distribution.js';
import { initTheme } from '../themes/index.js';
import Welcome from './Welcome.vue';
import type { Engine } from './runtime';
import { connect } from './router';
let onboarding: App | undefined;
let pending: Promise<Engine> | undefined;
function welcome() {
  onboarding ??= createApp(Welcome, { load });
  if (!document.getElementById('welcome')) onboarding.mount('#onboard');
}
function dismiss() {
  onboarding?.unmount();
  onboarding = undefined;
}
function load() {
  return (pending ??= new Promise<Engine>((resolve, reject) => {
    const script = document.createElement('script') as HTMLScriptElement & { api: Engine };
    script.src = './dist/' + workspaceFile;
    script.onload = () => resolve(script.api);
    script.onerror = () => {
      pending = undefined;
      script.remove();
      reject(Error(workspaceFile));
    };
    document.head.append(script);
  }).then(async (api) => {
    await api.boot(connect(api, welcome, dismiss));
    return api;
  }));
}
function needsWorkspace() {
  if (onlineDemo || document.documentElement.dataset.storage === 'sqlite') return true;
  try {
    return [STORE_KEY, ...LEGACY_KEYS].some((key) => key in localStorage);
  } catch {
    return true;
  }
}
initTheme();
if (needsWorkspace())
  load().catch((error) => {
    console.error(error);
    const recovery = document.getElementById('recovery')!;
    recovery.hidden = false;
    recovery.querySelector('p')!.textContent = '无法启动工作台，请检查文件是否完整后刷新。';
    document.getElementById('download')!.hidden = true;
  });
else welcome();
