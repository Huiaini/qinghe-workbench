import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
const browser = await chromium.launch({ channel: process.env.BROWSER_CHANNEL || 'msedge' });
const dir = 'screenshots/preview';
await mkdir(dir, { recursive: true });
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route(/^https?:/, (route) => route.abort());
  await page.goto(new URL('../index.html', import.meta.url).href);
  await page.waitForSelector('#welcome');
  await page.waitForFunction(() =>
    Array.from(document.styleSheets).some((s) => s.href?.endsWith('/bootstrap.css')),
  );
  const shot = async (name) => {
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: dir + '/' + name + '.png', animations: 'disabled' });
  };
  await shot('welcome');
  await page.click('[data-act=w-go]');
  await page.waitForSelector('#welcome', { state: 'detached' });
  await shot('daily');
  await page.click('.nav a[href="#/class"]');
  await page.waitForSelector('.scene-svg');
  await shot('classroom');
  for (const route of ['students', 'analysis', 'settings']) {
    await page.click('.nav a[href="#/' + route + '"]');
    await page.waitForFunction((r) => location.hash === '#/' + r, route);
    await shot(route);
    if (route === 'students') {
      await page.click('[data-act=stu-add]');
      await page.waitForSelector('#fName');
      await shot('student-form');
      await page.keyboard.press('Escape');
      await page.waitForSelector('#fName', { state: 'hidden' });
    }
  }
  if (errors.length) throw Error(errors.join('\n'));
} finally {
  await browser.close();
}
