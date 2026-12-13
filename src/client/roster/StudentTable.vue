<script setup lang="ts">
import { computed } from 'vue';
import { display } from '../preferences';
import { useRoster } from './model';
import SortHeader from './SortHeader.vue';

const store = useRoster(),
  hr = computed(() => store.data.hr);
</script>
<template>
  <div id="stuTbl" class="tbl-wrap">
    <table class="table table-hover">
      <thead>
        <tr>
          <SortHeader column="no">学号</SortHeader
          ><SortHeader column="name">姓名</SortHeader>
          <th>性别</th>
          <th v-if="hr">职务</th>
          <th v-if="store.query">班级</th>
          <th>标签</th>
          <SortHeader class="r" column="score">{{
            store.data.exam || (hr ? '全科总分' : '最近考试')
          }}</SortHeader>
          <th class="r">班内名次</th>
          <SortHeader class="r" column="hw">作业上交率</SortHeader
          ><SortHeader class="r" column="pts">积分</SortHeader>
          <template v-if="hr"
            ><th>今天</th>
            <th>生日</th></template
          >
          <th v-else>备注</th>
          <th></th>
        </tr>
      </thead>
      <tbody>
        <tr v-if="!store.rows.length">
          <td :colspan="hr ? 12 : store.query ? 11 : 10">
            <div class="empty">
              {{
                store.query
                  ? '没有找到「' + store.query + '」'
                  : store.data.group
                    ? store.data.group + ' 还没有学生，可添加学生或批量导入'
                    : '先添加班级'
              }}
            </div>
          </td>
        </tr>
        <tr v-for="s in store.rows" :key="s.id" class="click" data-act="open-stu" :data-sid="s.id">
          <td class="num muted">{{ s.no }}</td>
          <td>
            <div class="nm">
              <img
                class="ava"
                :src="s.avatar"
                alt=""
                loading="lazy"
                decoding="async"
                :width="display.avatarSize"
                :height="display.avatarSize"
              />{{ s.label }}
            </div>
          </td>
          <td>{{ s.gender === 'F' ? '女' : '男' }}</td>
          <td v-if="hr">{{ s.role || '—' }}</td>
          <td v-if="store.query">
            <span class="ctag"><i class="cdot" :style="{ backgroundColor: s.color }"></i>{{ s.group }}</span>
          </td>
          <td>
            <div class="tags">
              <span v-for="tag in s.tags.slice(0, display.maxTags)" :key="tag" class="badge">{{
                tag
              }}</span><span v-if="s.tags.length > display.maxTags" class="badge gray"
                >+{{ s.tags.length - display.maxTags }}</span
              >
            </div>
          </td>
          <td class="r num">
            <template v-if="s.score != null"
              >{{ s.total }}<span class="muted wb-fine"> /{{ s.full }}</span></template
            ><span v-else-if="s.absent" class="badge amber">缺考</span><span v-else>—</span>
          </td>
          <td class="r num">
            {{ s.rank ?? '—' }}
            <small v-if="s.change" :class="s.change > 0 ? 'up' : 'dn'"
              >{{ s.change > 0 ? '↑' : '↓' }}{{ Math.abs(s.change) }}</small
            >
          </td>
          <td class="r num" :class="{ dn: s.hw != null && s.hw < display.lowSubmission }">
            {{ s.hw == null ? '—' : Math.round(s.hw * 100) + '%' }}
          </td>
          <td class="r num">{{ s.pts > 0 ? '+' : '' }}{{ s.pts }}</td>
          <template v-if="hr"
            ><td>
              <span v-if="s.attendance" class="badge" :class="s.attendance.tone">{{
                s.attendance.t
              }}</span><span v-else class="muted">在校</span>
            </td>
            <td class="sub">
              {{ s.birthday || '—' }}
              <span v-if="s.remaining != null && s.remaining <= display.birthdayWindow" class="badge amber">{{
                s.remaining ? s.remaining + ' 天后' : '今天'
              }}</span>
            </td></template
          >
          <td v-else class="sub text-truncate">{{ s.note }}</td>
          <td class="r">
            <span class="ops"
              ><button class="btn btn-xs btn-ghost" data-act="stu-edit" :data-sid="s.id">编辑</button></span
            >
          </td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
