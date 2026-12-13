import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { mkdtemp, readFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium } from 'playwright-core';
import { start } from '../server/index.js';
import { STORE_KEY } from '../src/config/app.js';

const dir = await mkdtemp(join(tmpdir(), 'workstation-test-'));
const filename = join(dir, 'test.sqlite');
let server, browser;
try {
  browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.setDefaultTimeout(6500);
  await page.goto(new URL('../index.html', import.meta.url).href);
  await page.click('[data-act=w-go]');
  await page.click('.nav a[href="#/settings"]');
  await page.click('[data-act=set-sec][data-s=data]');
  const [download] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-act=backup]').first().click(),
  ]);
  const buffer = await readFile(await download.path());
  const backup = JSON.parse(buffer);
  server = await start({ filename, port: 0 });
  assert.equal((await fetch(server.url + 'data/teacher.sqlite')).status, 404);
  assert.equal((await fetch(server.url + 'api/workspace')).status, 403);
  const snapshot = async () =>
    await (await fetch(server.url + 'api/workspace', { headers: { 'X-Workstation': '1' } })).json();
  const asset = await fetch(server.url+'dist/app.js');
  const etag = asset.headers.get('etag');
  assert.ok(etag);
  await asset.arrayBuffer();
  const cached = await fetch(server.url+'dist/app.js',{headers:{'If-None-Match':etag}});
  assert.equal(cached.status,304);
  await page.goto(server.url);
  await page.waitForSelector('#welcome');
  const theme = async (name) => {
    await page.selectOption('[data-theme-picker]', name);
    await page.waitForFunction(
      (n) => Array.from(document.styleSheets).some((s) => s.href?.endsWith('/' + n + '.css')),
      name,
    );
    return page.locator('.w-go').evaluate(async (el) => {
      getComputedStyle(el).backgroundColor;
      await Promise.all(el.getAnimations().map((a) => a.finished));
      return getComputedStyle(el).backgroundColor;
    });
  };
  const tw = await theme('tailwind');
  const bs = await theme('bootstrap');
  assert.notEqual(tw, bs);
  assert.equal(bs, 'rgb(17, 104, 92)');
  await page.reload();
  await page.waitForSelector('#welcome');
  assert.equal(await page.inputValue('[data-theme-picker]'), 'bootstrap');
  console.log('Theme switch and reload', tw, bs);
  await page
    .locator('[data-chg=restore]')
    .first()
    .setInputFiles({ name: 'legacy.json', mimeType: 'application/json', buffer });
  const saved = () =>
    page.waitForResponse(
      (r) => r.url().endsWith('/api/workspace') && ['PUT', 'PATCH'].includes(r.request().method()),
    );
  const [imported] = await Promise.all([saved(), page.click('[data-act=confirm-ok]')]);
  assert.equal(imported.status(), 200);
  await page.waitForSelector('#main');
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), STORE_KEY), null);
  const result = await snapshot();
  assert.equal(result.state.classes.flatMap((c) => c.students).length, 134);
  assert.deepEqual(result.state.exams[0].scores, backup.exams[0].scores);
  assert.deepEqual(result.state.attendance, backup.attendance);
  const links = await page.locator('.nav a').evaluateAll((as) => as.map((a) => a.hash));
  assert.equal(links.length, 18);
  for (const route of links) {
    await page.locator('.nav a[href="' + route + '"]').evaluate((el) => el.click());
    await page.waitForFunction(
      (h) => location.hash === h && document.querySelector('#main')?.childElementCount > 0,
      route,
    );
    assert.deepEqual(errors, []);
  }
  await page.click('[data-act=set-sec][data-s=profile]');
  await page.selectOption('[data-theme-picker]', 'tailwind');
  await page.click('.nav a[href="#/students"]');
  await page.click('[data-act=stu-add]');
  await page.fill('#fName', '读回验证');
  const [added] = await Promise.all([saved(), page.click('[data-act=stu-save]')]);
  assert.equal(added.status(), 200);
  assert.equal(added.request().method(), 'PATCH');
  assert.equal(Object.hasOwn(added.request().postDataJSON().state, 'exams'), false);
  await page.waitForSelector('#sync-status', { state: 'hidden' });
  await server.close();
  server = null;
  const db = new DatabaseSync(filename, { readOnly: true });
  try {
    const count = (q) => db.prepare(q).get().n;
    assert.equal(count('SELECT count(*) n FROM students'), 135);
    assert.equal(count("SELECT count(*) n FROM students WHERE name='读回验证'"), 1);
    assert.equal(count('SELECT count(*) n FROM classes'), 3);
    assert.ok(count('SELECT count(*) n FROM exam_results') > 0);
    assert.ok(count('SELECT count(*) n FROM attendance') > 0);
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(), []);
    console.log(
      'SQLite confirmed',
      count('SELECT count(*) n FROM exam_results'),
      'exam parts,',
      count('SELECT count(*) n FROM attendance'),
      'attendance entries',
    );
  } finally {
    db.close();
  }
  server = await start({ filename, port: 0 });
  await page.goto(server.url + '#/students');
  await page.waitForSelector('#main');
  assert.equal((await snapshot()).state.classes.flatMap((c) => c.students).length, 135);
  assert.deepEqual(errors, []);
  console.log('Offline backup → SQLite, 18 routes, student write and server restart passed');
} finally {
  if (browser) await browser.close();
  if (server) await server.close();
  for (const suffix of ['', '-wal', '-shm'])
    await unlink(filename + suffix).catch((e) => {
      if (e.code !== 'ENOENT') throw e;
    });
  await rmdir(dir);
}
