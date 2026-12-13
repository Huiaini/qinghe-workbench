import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { menu, routes } from '../src/client/layout/navigation.ts';
import { ICON } from '../src/components/icons.js';
import { features } from '../src/config/distribution.js';
test('菜单、路由、图标和按需加载配置一致', () => {
  const names = new Set(routes.map((r) => r.page));
  assert.equal(names.size, routes.length);
  for (const item of [...menu, ...routes]) assert.ok(Object.hasOwn(ICON, item.icon), item.label);
  for (const feature of Object.values(features))
    for (const page of feature.pages) assert.ok(names.has(page), page);
});
test('Vue 组件通过接口访问业务，只有内置 SVG 组件允许注入标记', async () => {
  const root = new URL('../src/client/', import.meta.url);
  const files = await readdir(root, { recursive: true });
  for (const name of files.filter((f) => f.endsWith('.vue'))) {
    const code = await readFile(new URL(name.replaceAll('\\', '/'), root), 'utf8');
    assert.doesNotMatch(code, /\.innerHTML|localStorage|indexedDB|\/(?:views|stores|services)\//, name);
    if (!name.endsWith('Artwork.vue')) assert.doesNotMatch(code, /v-html/, name);
  }
});
