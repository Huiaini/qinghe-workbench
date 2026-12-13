<script setup lang="ts">
import { display } from '../preferences';
import type { Engine } from '../runtime';
defineProps<{ items: ReturnType<Engine['daily']>['homework'] }>();
</script>
<template>
  <section class="card day-work">
    <div class="day-heading">
      <h2>
        待登记作业 <small>{{ items.length }} 份</small>
      </h2>
      <button data-act="daily-all-work">全部作业 →</button>
    </div>
    <button
      v-for="item in items.slice(0, display.homeworkPreview)"
      :key="item.id"
      class="day-assignment"
      data-act="daily-work"
      :data-id="item.id"
    >
      <span
        ><b>{{ item.title }}</b
        ><small>{{ item.group }} · {{ item.due ? item.due + ' 截止' : '未设截止日' }}</small></span
      ><span>{{ item.missing }} 人待登记 →</span>
    </button>
    <p v-if="!items.length" class="day-empty">暂无需要登记的作业。</p>
  </section>
</template>
