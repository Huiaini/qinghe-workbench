<script setup lang="ts">
import Sidebar from './Sidebar.vue';
</script>
<template>
  <Sidebar />
  <main v-if="$route.name" class="main" id="main" :key="$route.path"><RouterView /></main>
  <aside class="rail" id="rail"></aside>
  <button class="btn btn-light btn-sm fs-global" data-act="fullscreen" id="fsBtn"></button>
</template>
