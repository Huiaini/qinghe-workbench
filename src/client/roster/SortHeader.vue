<script setup lang="ts">
import { useRoster, type Column } from './model';
import { computed } from 'vue';
const props = defineProps<{ column: Column }>();
const store = useRoster();
const ascending = computed(() => store.direction * (['no', 'name'].includes(props.column) ? 1 : -1) > 0);
</script>
<template>
  <th
    class="sortable"
    :aria-sort="store.sort === column ? (ascending ? 'ascending' : 'descending') : 'none'"
    @click="store.order(column)"
    :data-k="column"
  >
    <button><slot />{{ store.sort === column ? (ascending ? ' ↑' : ' ↓') : '' }}</button>
  </th>
</template>
