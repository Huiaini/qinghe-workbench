<script setup lang="ts">
import { ref, shallowRef, computed } from 'vue';
import { useEngine } from '../runtime';
import { display } from '../preferences';
const api = useEngine();
const tasks = shallowRef<{ id: string; text: string; done: boolean }[]>(api.tasks());
const done = computed(() => tasks.value.filter((t) => t.done).length);
const input = ref<HTMLInputElement>(),
  text = ref('');
function add() {
  if (api.addTask(text.value)) {
    tasks.value = api.tasks();
    text.value = '';
  }
  input.value?.focus();
}
function check(id: string, event: Event) {
  api.checkTask(id, (event.target as HTMLInputElement).checked);
  tasks.value = api.tasks();
}
</script>
<template>
  <section class="card day-tasks">
    <div id="dailyTasks">
      <div class="day-heading">
        <h2>我的待办</h2>
        <span>已完成 {{ done }} / {{ tasks.length }}</span>
      </div>
      <div class="day-list">
        <label v-for="task in tasks" :key="task.id"
          ><input type="checkbox" :checked="task.done" @change="check(task.id, $event)" /><span>{{
            task.text
          }}</span></label
        >
        <p v-if="!tasks.length" class="day-empty">还没有待办。</p>
      </div>
    </div>
    <form class="d-flex gap-2" id="dailyForm" @submit.prevent="add">
      <input
        v-model="text"
        ref="input"
        class="form-control"
        aria-label="新增待办"
        :maxlength="display.taskLength"
        placeholder="记一件要做的事"
        required
      /><button class="btn btn-light">添加</button>
    </form>
  </section>
</template>
