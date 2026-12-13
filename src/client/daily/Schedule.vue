<script setup lang="ts">
import { ref, computed } from 'vue';
import { useEngine, type Engine } from '../runtime';
const props = defineProps<{ days: ReturnType<Engine['daily']>['days'] }>();
const api = useEngine();
const index = ref(
  Math.max(
    0,
    props.days.findIndex((d) => d.lessons.length),
  ),
);
const day = computed(() => props.days[index.value]);
</script>
<template>
  <section class="card day-plan">
    <div class="day-heading">
      <h2>一周课程</h2>
      <button data-act="go" data-page="timetable">完整课表 →</button>
    </div>
    <div id="dailyAgenda">
      <div class="day-tabs" role="group" aria-label="未来一周">
        <button v-for="(d, i) in days" :key="d.date" :aria-pressed="i === index" @click="index = i">
          <span>{{ i ? d.label : '今天' }}</span><strong>{{ d.number }}</strong
          ><small>{{ d.lessons.length ? d.lessons.length + ' 节' : '无课' }}</small>
        </button>
      </div>
      <h3>{{ day.title }} · {{ day.label }}</h3>
      <ul v-if="day.lessons.length">
        <li v-for="(lesson, i) in day.lessons" :key="i" class="day-lesson">
          <time
            >{{ lesson.start }}<small>{{ lesson.end }}</small></time
          >
          <div>
            <b>{{ lesson.title }}</b><span v-if="lesson.active" class="badge green">进行中</span
            ><small>{{ lesson.detail }}</small>
          </div>
          <button
            v-if="lesson.group"
            class="btn btn-light btn-sm"
            data-act="daily-class"
            :data-id="lesson.group"
            @click="api.switchCls(lesson.group)"
          >
            进入课堂
          </button>
        </li>
      </ul>
      <p v-else class="day-empty">当天没有排课，可在课表中添加或调整课程。</p>
    </div>
  </section>
</template>
