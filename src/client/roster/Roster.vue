<script setup lang="ts">
import { useRoster } from './model';
import StudentTable from './StudentTable.vue';
import Artwork from '../layout/Artwork.vue';
import { useEngine } from '../runtime';
const store = useRoster(),
  icons = useEngine().icons;
const actions = [
  { action: 'stu-cls-edit', label: '班级设置', icon: icons.gear, tone: 'ghost' },
  { action: 'stu-import', label: '批量导入', icon: icons.up, tone: 'light' },
  { action: 'stu-export', label: '导出名单', icon: icons.down, tone: 'light' },
  { action: 'stu-add', label: '添加学生', icon: icons.userplus, tone: 'primary' },
];
</script>
<template>
  <div class="page scroll">
    <div class="page-head">
      <div>
        <h1 class="page-title">学生名单</h1>
        <div class="page-desc">
          {{ store.data.groups.length }} 个班 · 共 {{ store.data.total }} 人 · 输入关键词可跨班查找
        </div>
      </div>
      <div class="grow"></div>
      <button
        v-for="item in actions"
        :key="item.action"
        class="btn"
        :class="'btn-' + item.tone"
        :data-act="item.action"
      >
        <Artwork :svg="item.icon" />{{ item.label }}
      </button>
    </div>
    <div class="filterbar">
      <div class="chips" id="stuChips">
        <button
          v-for="group in store.data.groups"
          :key="group.id"
          :class="{ on: !store.query && store.data.selected === group.id }"
          @click="store.select(group.id)"
          :data-c="group.id"
        >
          <i class="cdot me-1" :style="{ backgroundColor: group.color }"></i>{{ group.name }}
          <i v-if="group.hr" class="hr-flag fw-bold">班</i> <span class="muted">{{ group.count }}</span>
        </button>
        <button class="chip-add d-inline-flex align-items-center gap-1" data-act="cls-new">
          <Artwork :svg="icons.plus" />新建班级
        </button>
      </div>
      <input
        class="form-control ms-auto"
        type="search"
        v-model="store.search"
        placeholder="搜索姓名、学号或标签"
        aria-label="跨班搜索学生"
        id="stuQ"
      />
    </div>
    <StudentTable />
  </div>
</template>
