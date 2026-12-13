import { display } from '../preferences';
import { ref, computed, watch } from 'vue';
import { defineStore } from 'pinia';
import { useEngine, useWorkspace } from '../runtime';

export type Column = 'no' | 'name' | 'score' | 'hw' | 'pts';
export const useRoster = defineStore('roster', () => {
  const api = useEngine(),
    workspace = useWorkspace();
  const search = ref(''),
    sort = ref<Column>('no'),
    direction = ref(1);
  const query = computed(() => search.value.trim());
  const data = computed(() => {
    void workspace.revision;
    return api.roster(query.value, display.avatarSize);
  });
  const rows = computed(() => {
    const key = sort.value;
    const list: Row[] = data.value.rows;
    return list.slice().sort((a, b) => {
      if (key === 'no') return api.byNo(a, b) * direction.value;
      if (key === 'name') return a.name.localeCompare(b.name, 'zh') * direction.value;
      const x = a[key],
        y = b[key];
      if (x == null || y == null) return Number(x == null) - Number(y == null);
      return (y - x) * direction.value;
    });
  });
  watch(
    () => workspace.generation,
    () => {
      search.value = '';
      sort.value = 'no';
      direction.value = 1;
    },
    { flush: 'sync' },
  );
  function select(id: string) {
    api.selectClass(id);
    search.value = '';
    workspace.revision++;
  }
  function order(key: Column) {
    direction.value = sort.value === key ? -direction.value : 1;
    sort.value = key;
  }
  return { search, query, sort, direction, data, rows, select, order };
});
interface Row {
  id: string;
  no: string;
  name: string;
  label: string;
  gender: string;
  avatar: string;
  group: string;
  color: string;
  role: string;
  tags: string[];
  note: string;
  score: number | null;
  total?: string;
  full?: number;
  absent: boolean;
  rank?: number;
  change: number;
  hw: number | null;
  pts: number;
  attendance?: { tone: string; t: string };
  birthday: string;
  remaining: number | null;
}
