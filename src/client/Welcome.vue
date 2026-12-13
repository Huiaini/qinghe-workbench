<script setup lang="ts">
import Artwork from './layout/Artwork.vue';
import { reactive, ref, onBeforeUnmount } from 'vue';
import { DESK_PER, productName, brandMark } from '../config/shared.js';
import { themes } from '../config/distribution.js';
import type { Engine } from './runtime';
import { teachers, stages, defaults } from './preferences';
declare const __AVATARS__: Record<string, string>;
const avatars = __AVATARS__;
const props = defineProps<{ load: () => Promise<Engine> }>();
const theme = ref(document.documentElement.dataset.theme);
const storageNote =
  document.documentElement.dataset.storage === 'sqlite'
    ? '主数据保存在本机 SQLite，媒体保存在当前浏览器'
    : '日常数据保存在当前浏览器';
const form = reactive({ ...defaults });
const busy = ref(false),
  error = ref(''),
  classInput = ref<HTMLInputElement>();
function choose(key: keyof typeof teachers) {
  if (form.name === teachers[form.gender].name) form.name = teachers[key].name;
  form.gender = key;
}
let active = true;
onBeforeUnmount(() => {
  active = false;
});
async function submit(event?: Event) {
  if (busy.value) return;
  busy.value = true;
  try {
    const api = await props.load();
    // A different tab may have initialized this workspace while the welcome page was open.
    if (!active) return;
    if (event) api.restore(event.target);
    else if (!api.start({ ...form })) classInput.value?.focus();
  } catch (e) {
    console.error(e);
    error.value = '启动失败，请检查工作台文件是否完整后重试。';
  } finally {
    busy.value = false;
  }
}
</script>
<template>
  <section class="welcome" id="welcome">
    <div class="welcome-in text-center w-100">
      <div class="welcome-brand d-flex justify-content-center"><Artwork :svg="brandMark()" /></div>
      <h1>{{ productName }}</h1>
      <p class="lead">设置你的课堂形象和任教学科，开始安排今天的工作。</p>
      <div class="w-avatars d-flex justify-content-center">
        <button
          v-for="(person, key) in teachers"
          :key="key"
          :class="{ on: form.gender === key }"
          @click="choose(key)"
          :data-g="key"
        >
          <span class="circle"><Artwork :svg="avatars[key]" /></span>{{ person.label }}
        </button>
      </div>
      <div class="w-form d-grid text-start">
        <div class="field">
          <label for="wName">怎么称呼你</label
          ><input class="form-control" id="wName" placeholder="如：李老师" v-model="form.name" />
        </div>
        <div class="field">
          <label for="wSub">任教学科</label
          ><input class="form-control" id="wSub" placeholder="如：数学" v-model="form.subject" />
        </div>
      </div>
      <div class="w-mode d-flex justify-content-center">
        <button @click="form.mode = 'demo'" :class="{ on: form.mode === 'demo' }" data-m="demo">
          <b>体验示例班级</b>用虚拟班级试用课表、考勤和作业登记。</button
        ><button @click="form.mode = 'blank'" :class="{ on: form.mode === 'blank' }" data-m="blank">
          <b>创建我的班级</b>填上任教的班，再导入学生、排课表
        </button>
      </div>
      <div id="wBlank" v-show="form.mode === 'blank'">
        <div class="field">
          <label for="wClass">我教的班级</label
          ><input
            class="form-control"
            id="wClass"
            ref="classInput"
            v-model="form.classes"
            placeholder="多个班用顿号隔开，如：初二（3）班、初二（5）班"
          /><label class="chk mt-2"
            ><input type="checkbox" id="wHr" v-model="form.homeroom" /> 第一个班是我当班主任的班</label
          >
        </div>
        <div class="row2">
          <div class="field">
            <label for="wStage">学段</label
            ><select class="form-select" id="wStage" v-model="form.stage">
              <option v-for="stage in stages" :key="stage">{{ stage }}</option>
            </select>
          </div>
          <div class="field">
            <label>课桌</label>
            <div class="seg light" id="wPer">
              <button
                v-for="[per, label] in DESK_PER"
                :key="per"
                :class="{ on: form.per === per }"
                @click="form.per = Number(per)"
              >
                {{ label }}
              </button>
            </div>
          </div>
        </div>
      </div>
      <button class="btn btn-primary w-go" data-act="w-go" :disabled="busy" @click.stop="submit()">
        查看今日安排
      </button>
      <div class="w-restore">
        升级了新版本、换了电脑？<label
          >从备份恢复<input
            type="file"
            accept=".json"
            hidden
            data-chg="restore"
            @change.stop="submit($event)"
            :disabled="busy" /></label
        >，选之前导出的备份文件，数据就都回来了
      </div>
      <div class="muted wb-text-xs mt-3 welcome-note">
        <span id="storage-note">{{ storageNote }}</span>，在线 AI 会使用你选择的资料
      </div>
      <div id="welcome-theme">
        <label class="theme-picker"
          >界面样式<select class="form-select" data-theme-picker v-model="theme">
            <option v-for="(label, key) in themes" :key="key" :value="key">{{ label }}</option>
          </select></label
        >
      </div>
      <p role="alert" v-if="error">{{ error }}</p>
      <div class="sign">原作 © 2026 赛博老爸 · 非商业改编版</div>
    </div>
  </section>
</template>
