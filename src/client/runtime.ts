import { shallowRef, ref } from 'vue';
import { defineStore } from 'pinia';
import type { engine } from '../main.js';
export type Engine = typeof engine;
export const useWorkspace = defineStore('workspace', () => {
  const api = shallowRef<Engine>();
  const side = shallowRef<ReturnType<Engine['sidebar']>>();
  const revision = ref(0),
    generation = ref(0);
  const refresh = () => {
    side.value = api.value!.sidebar();
  };
  return { api, side, revision, generation, refresh };
});
export function useEngine() {
  const api = useWorkspace().api;
  if (!api) throw Error('工作台尚未就绪');
  return api;
}
