const { chromium } = require('C:/Users/MONITOR/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');

(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  try {
    async function open(date, viewport = { width: 1200, height: 900 }) {
      const context = await browser.newContext({ offline: true, viewport });
      await context.addInitScript((now) => {
        const RealDate = Date;
        window.Date = class extends RealDate {
          constructor(...args) { super(...(args.length ? args : [now])); }
          static now() { return new RealDate(now).getTime(); }
        };
      }, date);
      const page = await context.newPage();
      const errors = [];
      const requests = [];
      page.on('request', request => requests.push(request.url()));
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
      return { context, page, errors, requests };
    }
    let run = await open('2026-12-08T12:00:00');
    let { page } = run;
    assert.equal(await page.locator('[aria-pressed=true]').getAttribute('data-date'), '2027-01-01');
    assert.equal(await page.locator('#previous').isDisabled(), true);
    const desktopCalendar = await page.locator('.calendar').boundingBox();
    const desktopPlan = await page.locator('.day-plan').boundingBox();
    assert.ok(desktopPlan.x >= desktopCalendar.x + desktopCalendar.width);
    const expectedWork = [15, 19, 22];
    for (let month = 0; month < 3; month++) {
      const count = new Date(2027, month + 1, 0).getDate();
      assert.equal(await page.locator('.day').count(), count);
      assert.equal(await page.locator('.blank').count(), (new Date(2027, month, 1).getDay() + 6) % 7);
      let workCount = 0;
      for (let d = 1; d <= count; d++) {
        const button = page.locator(`[data-date="2027-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}"]`);
        await button.click();
        const weekday = new Date(2027, month, d).getDay();
        const holiday = (month === 0 && d <= 8) || (month === 1 && d === 23) || (month === 2 && d === 8);
        const workSaturday = month === 1 && d === 20;
        const transferred = month === 1 && d === 22;
        const off = holiday || transferred || ((weekday === 0 || weekday === 6) && !workSaturday);
        if (!off) workCount++;
        const kind = await page.locator('#day-kind').innerText();
        assert.equal(kind, workSaturday ? 'Рабочая суббота, сокращённый день' : transferred ? 'Перенесённый выходной' : holiday ? 'Праздничный день' : off ? 'Выходной день' : 'Рабочий день');
        assert.equal(await button.getAttribute('aria-pressed'), 'true');
        const schedule = !off && weekday >= 1 && weekday <= 5;
        assert.equal(await page.locator('[data-slot=hour]').count(), schedule ? 9 : 0);
        assert.equal(await page.locator('[data-slot=morning]').count(), schedule ? 2 : 0);
        assert.equal(await page.locator('[data-slot=evening]').count(), schedule ? 2 : 0);
        if (schedule) {
          const slots = await page.locator('[data-slot=hour] .slot-time').allTextContents();
          assert.deepEqual(slots, Array.from({length: 9}, (_, i) => `${String(i + 9).padStart(2, '0')}:00–${String(i + 10).padStart(2, '0')}:00`));
        }
      }
      assert.equal(workCount, expectedWork[month]);
      if (month < 2) { await page.locator('#next').click(); assert.equal(await page.locator('[aria-pressed=true]').getAttribute('data-date'), `2027-0${month + 2}-01`); }
    }
    assert.equal(await page.locator('#next').isDisabled(), true);
    await page.locator('#previous').click();
    assert.equal(await page.locator('[aria-pressed=true]').getAttribute('data-date'), '2027-02-01');
    assert.deepEqual(run.errors, []);
    assert.ok(run.requests.every(url => url.startsWith('file:')));
    await run.context.close();
    run = await open('2027-03-15T12:00:00', { width: 375, height: 812 }); page = run.page;
    assert.equal(await page.locator('[aria-pressed=true]').getAttribute('data-date'), '2027-03-15');
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    const calendar = await page.locator('.calendar').boundingBox();
    const plan = await page.locator('.day-plan').boundingBox();
    assert.ok(plan.y >= calendar.y + calendar.height);
    assert.deepEqual(run.errors, []);
    assert.ok(run.requests.every(url => url.startsWith('file:')));
    await run.context.close();
    console.log('Все проверки календаря прошли.');
  } finally { await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
