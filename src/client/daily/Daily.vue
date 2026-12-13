<script setup lang="ts">
import { computed } from 'vue';
import { useEngine, useWorkspace } from '../runtime';
import Schedule from './Schedule.vue';
import Tasks from './Tasks.vue';
import Homework from './Homework.vue';
import Artwork from '../layout/Artwork.vue';
const store = useWorkspace(),
  api = useEngine();
const data = computed(() => {
  void store.revision;
  return api.daily();
});
</script>
<template>
  <div class="page scroll daily">
    <header class="day-mast">
      <div>
        <div class="day-date">{{ data.today }}　{{ data.days[0].label }}</div>
        <h1>{{ data.teacher || '老师' }}，你好</h1>
        <p>{{ data.subject || '任课教师' }}　·　{{ data.classes }} 个班　·　{{ data.students }} 名学生</p>
      </div>
      <div class="day-actions">
        <button class="btn btn-light" data-act="go" data-page="prep">
          <Artwork :svg="api.icons.prep" />备课
        </button>
        <button class="btn btn-primary" data-act="go" data-page="class">
          <Artwork :svg="api.icons.room" />{{ data.group ? data.group + ' · 课堂' : '进入课堂' }}
        </button>
      </div>
    </header>
    <div class="day-grid">
      <Schedule :days="data.days" /><Tasks :key="store.revision" /><Homework :items="data.homework" />
    </div>
  </div>
</template>
