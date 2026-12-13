<script setup lang="ts">
import Artwork from './Artwork.vue';
import type { LinkItem } from './navigation';
import { useWorkspace, useEngine } from '../runtime';
defineProps<{ item: LinkItem }>();
const icons = useEngine().icons;
const store = useWorkspace();
</script>
<template>
  <a
    :href="'#/' + item.page"
    :title="item.label"
    :aria-label="item.label"
    data-act="go"
    :data-page="item.page"
    :class="{ on: $route.name === item.page }"
    :aria-current="$route.name === item.page ? 'page' : undefined"
  >
    <span class="ico"><Artwork :svg="icons[item.icon]" /></span><span class="t">{{ item.label }}</span
    ><span v-if="item.page === 'students'" class="cnt">{{ store.side?.total }}</span></a
  >
</template>
