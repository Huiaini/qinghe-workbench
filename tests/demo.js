import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { STORE_KEY } from '../src/config/app.js';

const url = new URL(process.argv[2]);
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
try {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  const response = await page.goto(url.href);
  assert.equal(response.status(), 200);
  assert.match(response.headers()['content-security-policy'] || '', /connect-src 'self' blob: data:;/);
  await page.waitForSelector('#dailyAgenda');
  assert.match(await page.innerText('.side-demo'), /在线演示/);
  const go = async (name) => {
    await page.locator('.nav a[href="#/' + name + '"]').evaluate((el) => el.click());
    await page.waitForFunction(
      (route) => location.hash === '#/' + route && document.querySelector('#main')?.childElementCount > 0,
      name,
    );
  };
  await go('students');
  await page.waitForSelector('#stuTbl tbody tr[data-sid]');
  console.log('Class size', await page.locator('#stuTbl tr[data-sid]').count());
  await go('cw');
  await page.waitForSelector('[data-act=ck-more]');
  await go('honor');
  await page.waitForSelector('[data-act=hn-use]');
  await go('daily');
  await page.fill('#dailyForm input', '演示隔离验证');
  await page.press('#dailyForm input', 'Enter');
  await page.waitForFunction((k) => sessionStorage.getItem(k)?.includes('演示隔离验证'), STORE_KEY);
  assert.equal(await page.evaluate((k) => localStorage.getItem(k), STORE_KEY), null);
  await page.reload();
  await page.getByText('演示隔离验证').first().waitFor();
  const other = await page.context().newPage();
  await other.goto(url.href);
  await other.waitForSelector('#dailyAgenda');
  assert.equal(await other.getByText('演示隔离验证').count(), 0);
  for (const path of ['api/workspace', 'server/index.js', 'data/teacher.sqlite', '.git/config']) {
    assert.equal((await page.request.get(new URL(path, url).href)).status(), 404, path);
  }
  const notices = await page.request.get(new URL('licenses.txt', url).href);
  assert.match(await notices.text(), /教师班主任工作台非商业许可协议/);
  assert.deepEqual(errors, []);
  console.log('Demo, courseware, board, session isolation, notices and private paths passed');
} finally {
  await browser.close();
}
