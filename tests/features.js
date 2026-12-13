import { workspaceFile } from '../src/config/distribution.js';
import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const errors = [],
    requests = [];
  ctx.on('page', (p) => p.on('pageerror', (e) => errors.push(e.message)));
  await ctx.route(/^https?:/, (r) => r.abort());
  const page = await ctx.newPage();
  page.setDefaultTimeout(6000);
  page.on('request', (r) => {
    if (r.resourceType() === 'script') requests.push(r.url().split('/').at(-1));
  });
  await page.goto(new URL('../index.html', import.meta.url).href);
  assert.deepEqual(requests, ['app.js']);
  await page.click('[data-act=w-go]');
  await page.waitForSelector('#dailyAgenda');
  assert.deepEqual(requests, ['app.js', workspaceFile]);
  const go = async (route) => {
    await page.locator('.nav a[href="#/' + route + '"]').evaluate((a) => a.click());
    await page.waitForFunction((r) => location.hash === '#/' + r, route);
  };
  const exported = async (selector) => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.click(selector)]);
    const html = await readFile(await file.path(), 'utf8');
    const frame = await ctx.newPage();
    await frame.setContent(html);
    await frame.waitForSelector('#cw > *', { timeout: 5000 });
    await frame.close();
    assert.deepEqual(errors, []);
    return html;
  };
  await go('honor');
  assert.deepEqual(requests, ['app.js', workspaceFile, 'board.js']);
  await page.locator('[data-act=hn-use]').first().click();
  await page.click('[data-act=hn-more]');
  const html = await exported('[data-act=hn-export]');
  assert.ok(html.includes('data:image/webp;base64,'), 'offline illustration missing');
  await go('cw');
  await page.locator('[data-act=ck-more]').first().click();
  const course = await exported('[data-act=ck-export]');
  assert.ok(!course.includes('hn-trophy-kids'));
  await go('daily');
  await go('prep');
  await go('honor');
  assert.deepEqual(requests, ['app.js', workspaceFile, 'board.js', 'teaching.js']);
  assert.deepEqual(errors, []);
  console.log('Isolated loading, one request per feature, board illustrations and offline exports passed');
} finally {
  await browser.close();
}
