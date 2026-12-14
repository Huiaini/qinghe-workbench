import { mkdir, readFile, writeFile, copyFile, readdir } from 'node:fs/promises';
import { features, themes, workspaceFile } from './src/config/distribution.js';

// 正式版构建：数据存 Cloudflare D1（通过 Worker /api/workspace），
// 前端走 sqlite 存储模式，因此页面标记为 data-storage="sqlite"。
const directory = 'dist/prod';
const assets = [
  'app.js',
  workspaceFile,
  'app.css',
  ...Object.keys(themes).map((name) => name + '.css'),
  ...Object.values(features).map((feature) => feature.file),
];
const notices = [
  'LICENSE',
  'NOTICE.md',
  'packages/json-snapshot/LICENSE',
  ...(await readdir('licenses')).map((name) => 'licenses/' + name),
];
const html = (await readFile('index.html', 'utf8'))
  .replace('<html lang="zh-CN">', '<html lang="zh-CN" data-storage="sqlite">')
  .replace('青禾教学台 Plus · 本地改编版', '青禾教学台');
if (!html.includes('data-storage="sqlite"')) throw Error('Missing sqlite storage marker');
const licenses = await Promise.all(
  notices.map(async (file) => file + '\n\n' + (await readFile(file, 'utf8'))),
);
await mkdir(directory + '/dist', { recursive: true });
await Promise.all([
  ...assets.map((file) => copyFile('dist/' + file, directory + '/dist/' + file)),
  writeFile(directory + '/index.html', html),
  writeFile(directory + '/licenses.txt', licenses.join('\n\n---\n\n')),
  writeFile(
    directory + '/404.html',
    '<!doctype html><meta charset="utf-8"><title>404</title><a href="/">返回青禾教学台</a>',
  ),
  writeFile(
    directory + '/_headers',
    `/*
  X-Content-Type-Options: nosniff
  Referrer-Policy: no-referrer
  Content-Security-Policy: default-src 'self' blob: data:; connect-src 'self' blob: data:; style-src 'self' 'unsafe-inline'; script-src 'self' 'unsafe-inline' blob:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'
  Cache-Control: no-cache
`,
  ),
]);
const expected = new Set([
  'index.html',
  'licenses.txt',
  '404.html',
  '_headers',
  'dist',
  ...assets.map((file) => 'dist/' + file),
]);
for (const path of await readdir(directory, { recursive: true })) {
  if (!expected.has(path.replaceAll('\\', '/'))) throw Error('Unexpected deployment file: ' + path);
}
