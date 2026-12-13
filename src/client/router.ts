import { createApp, defineComponent, nextTick, type Component } from 'vue';
import { createPinia } from 'pinia';
import { createRouter, createWebHashHistory } from 'vue-router';
import Layout from './layout/Layout.vue';
import { routes } from './layout/navigation';
import Daily from './daily/Daily.vue';
import Roster from './roster/Roster.vue';
import { useWorkspace, type Engine } from './runtime';

const nativePage = defineComponent({ render: () => null });
const pages: Record<string, Component> = { daily: Daily, students: Roster };
type Options = Record<string, unknown>;
export function connect(api: Engine, welcome: () => void, dismiss: () => void) {
  const pinia = createPinia(),
    store = useWorkspace(pinia);
  store.api = api;
  let mounted = false;
  let pending: { page: string; opts: Options } | undefined;
  const router = createRouter({
    history: createWebHashHistory(),
    routes: [
      ...routes.map(({ page }) => ({ path: '/' + page, name: page, component: pages[page] ?? nativePage })),
      { path: '/:pathMatch(.*)*', redirect: { name: 'daily' } },
    ],
  });
  router.beforeResolve(async (to) => {
    await api.prepareResources(String(to.name));
  });
  router.onError((error) => {
    pending = undefined;
    console.error(error);
    api.toast('功能组件加载失败，请检查 dist 目录后重试');
  });
  function prepareView(page: string, opts: Options) {
    api.prepareView();
    if (page === 'students' && opts.sec) api.selectClass(opts.sec);
    store.revision++;
  }
  router.afterEach((to, from, failure) => {
    if (failure) return;
    if (from.name) api.leave();
    const page = String(to.name),
      opts = pending?.page === page ? pending.opts : {};
    prepareView(page, opts);
    pending = undefined;
    nextTick(() => {
      if (router.currentRoute.value === to) api.enter(page, opts);
    });
  });
  function show() {
    dismiss();
    store.refresh();
    if (mounted) {
      store.generation++;
      return;
    }
    mounted = true;
    createApp(Layout).use(pinia).use(router).mount('#app');
  }
  function navigate(page: string, opts: Options = {}) {
    if (!router.hasRoute(page)) throw Error('未知页面 ' + page);
    if (router.currentRoute.value.name === page) {
      pending = undefined;
      api.leave();
      prepareView(page, opts);
      api.enter(page, opts);
    } else pending = { page, opts };
    return router.replace({ name: page }).catch(() => {});
  }
  return {
    show,
    welcome,
    dismiss,
    navigate,
    refresh: store.refresh,
    refreshStudents: () => store.revision++,
  };
}
