import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { STORE_KEY } from '../src/config/app.js';

const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.route(/^https?:/, (route) => route.abort());
  const errors = [];
  context.on('page', (p) =>
    p.on('pageerror', (e) => {
      errors.push(e.message);
      console.error(e.stack.slice(0, 500));
    }),
  );
  const page = await context.newPage();
  page.setDefaultTimeout(6000);
  if (process.argv.includes('--tailwind')) {
    await page.addInitScript(() => localStorage.setItem('workstation-style', 'tailwind'));
  }
  await page.goto(new URL('../index.html', import.meta.url).href);
  await page.waitForSelector('#welcome');
  assert.equal(await page.locator('#welcome').evaluate((el) => getComputedStyle(el).display), 'grid');
  const expected = process.argv.includes('--tailwind') ? 'tailwind' : 'bootstrap';
  assert.equal(await page.inputValue('[data-theme-picker]'), expected);
  await page.waitForFunction(
    (name) => Array.from(document.styleSheets).some((s) => s.href?.endsWith('/' + name + '.css')),
    expected,
  );
  await page.click('[data-act=w-go]');
  await page.waitForSelector('#main');
  assert.equal(await page.locator('#app').evaluate((el) => getComputedStyle(el).display), 'grid');
  const snapshot = () => page.evaluate((k) => JSON.parse(localStorage.getItem(k)), STORE_KEY);
  const original = await snapshot();
  assert.equal(original.classes.length, 3);
  assert.equal(original.classes.flatMap((c) => c.students).length, 134);
  const stale = await browser.newPage();
  await stale.goto(new URL('../index.html', import.meta.url).href);
  await stale.waitForSelector('#welcome');
  await stale.evaluate(
    ([key, data]) => localStorage.setItem(key, JSON.stringify(data)),
    [STORE_KEY, original],
  );
  await stale.click('[data-act=w-go]');
  await stale.waitForSelector('#dailyAgenda');
  assert.equal(
    await stale.evaluate((key) => JSON.parse(localStorage.getItem(key)).classes[0].id, STORE_KEY),
    original.classes[0].id,
  );
  await stale.close();
  await page.reload();
  await page.waitForSelector('#main');
  await page.waitForSelector('#dailyAgenda');
  assert.equal(await page.locator('.day-tabs button').count(), 7);
  const first = page.locator('[data-act=daily-work]').first();
  const assignment = await first.getAttribute('data-id');
  await first.click();
  assert.equal(await page.locator('[data-act=hw-pick].on').getAttribute('data-id'), assignment);
  await page.click('.nav a[href="#/daily"]');
  await page.fill('#dailyForm input', '核对课堂待办');
  await page.press('#dailyForm input', 'Enter');
  await page.locator('#dailyTasks label').filter({ hasText: '核对课堂待办' }).locator('input').check();
  const enter = page.locator('[data-act=daily-class]').last();
  const target = await enter.getAttribute('data-id');
  await enter.click();
  await page.waitForSelector('#stage');
  assert.equal(
    await page.locator('#rail label.todo').filter({ hasText: '核对课堂待办' }).locator('input').isChecked(),
    true,
  );
  await page.reload();
  await page.waitForSelector('#stage');
  assert.equal((await snapshot()).settings.cur, target);
  assert.ok((await snapshot()).todos.some((t) => t.text === '核对课堂待办' && t.done));
  console.log('Daily agenda, assignment selection and shared tasks passed');
  const routes = await page.locator('.nav a').evaluateAll((links) => links.map((a) => a.hash));
  assert.equal(routes.length, 18);
  for (const route of routes) {
    await page.locator('.nav a[href="' + route + '"]').evaluate((el) => el.click());
    await page.waitForFunction(
      (hash) => location.hash === hash && document.getElementById('main').childElementCount > 0,
      route,
    );
    assert.deepEqual(errors, [], route);
    if (route === '#/students') {
      await page.waitForSelector('#stuTbl .table.table-hover');

      const chips = page.locator('#stuChips button[data-c]');
      const rows = page.locator('#stuTbl tbody tr[data-sid]');
      const groups = original.classes;
      const home = groups.find((c) => c.id === original.settings.hr);
      const other = groups.find((c) => c.id !== home.id);
      assert.equal(await chips.count(), groups.length);
      const select = async (c) => page.click('#stuChips [data-c="' + c.id + '"]');
      await select(home);
      assert.equal(await rows.count(), home.students.length);
      assert.match(await page.innerText('#stuTbl thead'), /生日/);
      await page.waitForFunction(() => document.querySelector('#stuTbl img')?.naturalWidth > 0);
      await page.click('#stuTbl [data-k=score]');
      assert.equal(await page.getAttribute('#stuTbl [data-k=score]', 'aria-sort'), 'descending');
      await page.click('#stuTbl [data-k=score]');
      assert.equal(await page.getAttribute('#stuTbl [data-k=score]', 'aria-sort'), 'ascending');
      await select(other);
      assert.equal(await rows.count(), other.students.length);
      assert.doesNotMatch(await page.innerText('#stuTbl thead'), /生日/);
      const student = home.students[0];
      await page.fill('#stuQ', student.name);
      assert.ok((await rows.evaluateAll((list) => list.map((row) => row.dataset.sid))).includes(student.id));
      await page.fill('#stuQ', '<b>不存在</b>');
      assert.equal(await rows.count(), 0);
      assert.match(await page.innerText('#stuTbl'), /<b>不存在<\/b>/);
      await select(home);
      assert.equal(await page.inputValue('#stuQ'), '');
      await page.click('#stuTbl [data-k=no]');

      assert.equal(await page.locator('#stuQ').evaluate((el) => el.classList.contains('form-control')), true);
      assert.equal(
        await page
          .locator('.page-head')
          .first()
          .evaluate((el) => getComputedStyle(el).display),
        'flex',
      );
    }
    if (route === '#/cw') {
      await page.locator('[data-act=ck-more]').first().click();
      const [file] = await Promise.all([page.waitForEvent('download'), page.click('[data-act=ck-export]')]);
      const preview = await context.newPage();
      await preview.setContent(await readFile(await file.path(), 'utf8'));
      await preview.waitForSelector('#cw > *', { timeout: 5000 });
      assert.deepEqual(errors, []);
      await preview.close();
      console.log('Offline courseware export passed');
    }
  }
  console.log('Routes passed', routes.length);
  await page.click('[data-act=set-sec][data-s=data]');
  const [backup] = await Promise.all([
    page.waitForEvent('download'),
    page.locator('[data-act=backup]').first().click(),
  ]);
  const bytes = await readFile(await backup.path());
  assert.equal(JSON.parse(bytes).classes.length, 3);
  await page.evaluate((k) => localStorage.setItem(k, '{broken'), STORE_KEY);
  await page.reload();
  await page.waitForSelector('#recovery');
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), STORE_KEY), '{broken');
  await page.evaluate((k) => localStorage.removeItem(k), STORE_KEY);
  await page.reload();
  await page.click('[data-m=blank]');
  await page.fill('#wClass', '一班、二班');
  await page.click('[data-act=w-go]');
  await page.waitForSelector('#main');
  await page.reload();
  assert.deepEqual(
    (await snapshot()).classes.map((c) => c.name),
    ['一班', '二班'],
  );
  await page.click('.nav a[href="#/students"]');
  await page.click('[data-act=stu-add]');
  await page.fill('#fName', '测试同学');
  await page.click('[data-act=stu-save]');
  await page.waitForSelector('[data-act=stu-edit]');
  await page.reload();
  assert.equal((await snapshot()).classes[0].students[0].name, '测试同学');
  await page.click('[data-act=stu-edit]');
  await page.click('[data-act=stu-del]');
  await page.click('[data-act=confirm-ok]');
  await page.reload();
  assert.equal((await snapshot()).classes[0].students.length, 0);
  assert.deepEqual(errors, []);
  console.log('Student add, reload, delete and reload passed');
  console.log('Recovery and blank onboarding passed');
  await page.click('.nav a[href="#/settings"]');
  await page.click('[data-act=set-sec][data-s=data]');
  await page
    .locator('[data-chg=restore]')
    .first()
    .setInputFiles({ name: 'restore.json', mimeType: 'application/json', buffer: bytes });
  await page.click('[data-act=confirm-ok]');
  await page.reload();
  assert.equal((await snapshot()).classes.length, 3);
  assert.deepEqual(errors, []);
  console.log('Backup round trip passed');
} finally {
  await browser.close();
}
