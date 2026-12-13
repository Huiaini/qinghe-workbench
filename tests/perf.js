import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { workspaceFile } from '../src/config/distribution.js';
import { chromium } from 'playwright-core';
import { stat } from 'node:fs/promises';
import { performance } from 'node:perf_hooks';
import { sqliteStorage } from '../src/services/sqlite.js';
import { STORE_KEY } from '../src/config/app.js';

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const root = resolve(process.argv[2] || '.');
const url = pathToFileURL(resolve(root, 'index.html')).href;
const samples = [];
let demo;
try {
  for (let run = 0; run < 8; run++) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    await page.route(/^https?:/, (r) => r.abort());
    await page.addInitScript(() => {
      window.blobs = 0;
      const create = URL.createObjectURL;
      URL.createObjectURL = (...args) => {
        window.blobs++;
        return create(...args);
      };
      const observer = new MutationObserver(() => {
        if (document.querySelector('#dailyAgenda') && !window.start) {
          window.reopenMs = performance.now();
          observer.disconnect();
          return;
        }
        if (window.start && document.querySelector('#dailyAgenda')) {
          window.enterMs = performance.now() - window.start;
          observer.disconnect();
          return;
        }
        if (window.readyMs || !document.querySelector('#welcome')) return;
        window.readyMs = performance.now();
      });
      observer.observe(document, { childList: true, subtree: true });
    });
    await page.goto(url);
    await page.waitForSelector('#welcome');
    const metrics = await page.evaluate(() => ({ welcome: window.readyMs, blobs: window.blobs }));
    await page.evaluate(() => {
      window.start = performance.now();
      document.querySelector('[data-act=w-go]').click();
    });
    await page.waitForSelector('#welcome', { state: 'detached' });
    await page.waitForSelector('#dailyAgenda');
    const timings = await page.evaluate(async () => {
      const open = (route, selector) =>
        new Promise((resolve, reject) => {
          const timeout = setTimeout(() => {
            observer.disconnect();
            reject(Error(route));
          }, 5000);
          const observer = new MutationObserver(() => {
            if (document.querySelector(selector)) {
              clearTimeout(timeout);
              observer.disconnect();
              resolve();
            }
          });
          observer.observe(document.querySelector('#app'), { childList: true, subtree: true });
          document.querySelector('.nav a[href="#/' + route + '"]').click();
        });
      const t = performance.now();
      for (let i = 0; i < 5; i++) {
        await open('students', '#stuTbl tbody');
        await open('daily', '#dailyAgenda');
      }
      return (performance.now() - t) / 5;
    });
    if (!run) demo = await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE_KEY);
    const enter = await page.evaluate(() => window.enterMs);
    await page.reload();
    await page.waitForSelector('#dailyAgenda');
    if (run)
      samples.push({
        ...metrics,
        enter,
        reopen: await page.evaluate(() => window.reopenMs),
        roundtrip: timings,
      });
    await page.close();
  }
  console.log('Edge', browser.version());
} finally {
  await browser.close();
}

// Isolate synchronous snapshot cost from disk, network and rendering.
globalThis.document = { getElementById: () => ({ classList: { toggle() {} } }) };
globalThis.window = { addEventListener() {} };
globalThis.fetch = async () => ({ ok: true, json: async () => ({ revision: 1, state: demo }) });
const store = sqliteStorage();
await store.connect();
for (let run = 0; run < samples.length; run++) {
  const start = performance.now();
  let done;
  for (let i = 0; i < 100; i++) {
    demo.todos[0].done = !demo.todos[0].done;
    done = store.write(demo);
  }
  await done;
  samples[run].burst = performance.now() - start;
}
const median = (k) =>
  +samples
    .map((row) => row[k])
    .sort((a, b) => a - b)
    [Math.floor(samples.length / 2)].toFixed(2);
console.log(
  JSON.stringify({
    n: samples.length,
    appBytes: (await stat(resolve(root, 'dist/app.js'))).size,
    workspaceBytes: await stat(resolve(root, 'dist', workspaceFile)).then(
      (s) => s.size,
      (e) => {
        if (e.code === 'ENOENT') return 0;
        throw e;
      },
    ),
    reopenMs: median('reopen'),
    enterMs: median('enter'),
    welcomeMs: median('welcome'),
    objectURLs: median('blobs'),
    studentDailyMs: median('roundtrip'),
    mockSave100Ms: median('burst'),
  }),
);
