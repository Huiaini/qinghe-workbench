<script setup lang="ts">
import { onlineDemo } from '../../config/app.js';
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import { useWorkspace, useEngine } from '../runtime';
import { brandMark, productName } from '../../config/shared.js';
import { menu, settings, type LinkItem } from './navigation';
import NavItem from './NavItem.vue';
import Artwork from './Artwork.vue';
const store = useWorkspace(),
  api = useEngine(),
  route = useRoute();
const icons = api.icons;
const side = computed(() => store.side!);
// 只有服务端会话版才有「退出」：本地文件版没有会话可撤销
const authed = document.documentElement.dataset.storage === 'sqlite';
function active(links: LinkItem[]) {
  return links.some((link) => link.page === route.name);
}
function toggle(key: string, links: LinkItem[]) {
  if (!active(links)) {
    api.toggleGroup(key, side.value.navClosed(key));
    store.refresh();
  }
}
</script>
<template>
  <aside class="side">
    <div class="brand">
      <Artwork :svg="brandMark()" />
      <div>
        <div class="brand-name">{{ productName }}</div>
        <div class="brand-sub">{{ side.subtitle }}</div>
      </div>
    </div>
    <div class="search">
      <Artwork :svg="icons.search" /><input
        class="form-control"
        id="gsearch"
        placeholder="搜索学生姓名 / 学号"
        autocomplete="off"
        data-inp="gsearch"
        data-key="gsearch"
      />
      <div id="gsearchPop"></div>
    </div>
    <nav class="nav">
      <template v-for="entry in menu" :key="entry.label">
        <NavItem v-if="'page' in entry" :item="entry" />
        <div
          v-else
          class="nav-grp"
          :data-g="entry.key"
          :class="{
            'has-on': active(entry.children),
            open: active(entry.children) || !side.navClosed(entry.key),
          }"
        >
          <button
            class="nav-gh"
            :title="entry.label"
            :aria-expanded="active(entry.children) || !side.navClosed(entry.key)"
            @click="toggle(entry.key, entry.children)"
          >
            <span class="ico"><Artwork :svg="icons[entry.icon]" /></span
            ><span class="t">{{ entry.label }}</span
            ><span class="chev"><Artwork :svg="icons.chevron" /></span>
          </button>
          <div class="nav-sub"><NavItem v-for="link in entry.children" :key="link.page" :item="link" /></div>
        </div>
      </template>
    </nav>
    <div class="nav-label">最近对话</div>
    <div class="recent" id="recentChats">
      <button
        v-for="chat in side.chats"
        :key="chat.id"
        class="nav-chat"
        data-act="open-chat"
        :data-id="chat.id"
        :title="chat.title"
      >
        {{ chat.title }}
      </button>
      <div v-if="!side.chats.length" class="muted wb-text-xs px-2">还没有对话</div>
    </div>
    <div class="side-foot">
      <div v-if="onlineDemo" class="side-demo">
        <b>在线演示 · 仅供体验</b>请勿录入真实资料或密钥。在线 AI 已停用。
        <a class="btn btn-xs btn-light" href="/licenses.txt" target="_blank" rel="noopener">版权与许可</a>
      </div>
      <div v-else-if="side.demo" class="side-demo">
        <b>正在查看示例数据</b>试用结束后可换成自己的班级。<button
          class="btn btn-xs btn-primary"
          data-act="demo-clear"
        >
          开始录入我的班级
        </button>
      </div>
      <nav class="nav"><NavItem :item="settings" /></nav>
      <div class="me-row">
        <button class="me" data-act="go" :data-page="settings.page" data-sec="profile">
          <Artwork :svg="side.avatar" />
          <div>
            <div class="me-name fw-semibold">{{ side.name }}</div>
            <div class="me-sub">{{ side.profile }}</div>
          </div>
        </button>
        <button
          v-if="authed"
          class="side-lock"
          data-act="lock"
          title="退出并锁定：之后需要输入秘钥"
          aria-label="退出并锁定"
        >
          <Artwork :svg="icons.lock" />
        </button>
      </div>
      <div class="sign">基于 @赛博老爸 原作改编</div>
    </div>
  </aside>
</template>
