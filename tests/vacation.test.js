const { chromium } = require('C:/Users/MONITOR/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const context = await browser.newContext({ offline: true, viewport: {width: 375, height: 812} });
  try {
    await context.addInitScript(() => { const D = Date; window.Date = class extends D { constructor(...args) { super(...(args.length ? args : ['2027-01-15T12:00:00'])); } static now() { return new D('2027-01-15T12:00:00').getTime(); } }; });
    const page = await context.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    const url = pathToFileURL(path.resolve(__dirname, '../index.html')).href; await page.goto(url);
    const original = [
      {id:'past', title:'Прошлое', category:'work', date:'2027-01-14', slot:'hour-9', time:'', done:false},
      {id:'one', title:'Утро', category:'personal', date:'2027-01-15', slot:'morning-1', time:'08:30', done:true},
      {id:'two', title:'Встреча', category:'work', date:'2027-01-15', slot:'hour-11', time:'', done:false},
      {id:'three', title:'Вечер', category:'personal', date:'2027-01-18', slot:'evening-2', time:'21:30', done:false},
      {id:'old', title:'Старый отпуск', category:'travel', date:'2027-01-14', endDate:'2027-01-18', slot:'large', time:'', done:false}
    ];
    await page.evaluate(data => localStorage.setItem('planner2027.tasks', JSON.stringify(data)), original); await page.reload();
    let data = await page.evaluate(() => JSON.parse(localStorage.getItem('planner2027.tasks')));
    assert.deepEqual(data.find(t => t.id === 'past'), original[0]);
    assert.deepEqual(data.filter(t => ['one','two','three'].includes(t.id)).map(t => [t.slot,t.time,t.done]), [['large','08:30',true],['large','11:00',false],['large','21:30',false]]);
    assert.equal(await page.locator('[data-slot=hour]').count(), 0);
    assert.equal(await page.locator('.task').filter({hasText:'Встреча'}).locator('.task-time').innerText(), '11:00');
    assert.equal(await page.locator('.task').filter({hasText:'Утро'}).locator('input').isChecked(), true);
    assert.equal(await page.locator('[data-date="2027-01-15"] .vacation-label').innerText(), 'Отпуск');
    assert.match(await page.locator('.task').filter({hasText:'Старый отпуск'}).innerText(), /Отпуск/);
    assert.equal(await page.locator('[data-date="2027-01-15"] .dot-personal').count(), 1);
    assert.equal(await page.locator('[data-date="2027-01-15"] .dot-work').count(), 1);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), true);
    await page.locator('[data-date="2027-01-14"]').click();
    assert.equal(await page.locator('[data-slot=hour]').count(), 0);
    let past = page.locator('.task').filter({hasText:'Прошлое'}); assert.equal(await past.locator('.task-time').innerText(), '09:00'); await past.locator('input').check();
    data = await page.evaluate(() => JSON.parse(localStorage.getItem('planner2027.tasks'))); assert.equal(data.find(t => t.id === 'past').slot, 'hour-9'); assert.equal(data.find(t => t.id === 'past').done, true);
    await page.locator('[data-date="2027-01-19"]').click();
    await page.locator('#add-task').click(); await page.locator('[name=title]').fill('Работа в сетке'); await page.locator('[name=category][value=work]').check(); await page.locator('[name=slot]').selectOption('hour-10'); await page.locator('#task-form button[type=submit]').click();
    await page.locator('#add-task').click(); await page.locator('[name=title]').fill('Новый отпуск'); await page.locator(`[name=category][value=\"${'travel'}\"]`).check(); await page.locator('[name=multi]').check(); await page.locator('[name=endDate]').fill('2027-01-20');
    const before = await page.evaluate(() => localStorage.getItem('planner2027.tasks'));
    await page.evaluate(() => { window.originalSet = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw Error('denied'); }; });
    await page.locator('#task-form button[type=submit]').click(); assert.match(await page.locator('#form-error').innerText(), /не сохранена/i); assert.equal(await page.evaluate(() => localStorage.getItem('planner2027.tasks')), before);
    await page.evaluate(() => { Storage.prototype.setItem = window.originalSet; }); await page.locator('#task-form button[type=submit]').click();
    assert.equal(await page.locator('[data-slot=hour]').count(), 0); assert.equal(await page.locator('.task').filter({hasText:'Работа в сетке'}).locator('.task-time').innerText(), '10:00');
    await page.locator('#add-task').click(); await page.locator('[name=title]').fill('Вторая поездка'); await page.locator(`[name=category][value=\"${'trip'}\"]`).check(); assert.equal(await page.locator('#time-label').isVisible(), false); await page.locator('#task-form button[type=submit]').click();
    assert.equal(await page.locator('[data-date="2027-01-19"] .vacation-label').count(), 1); assert.equal(await page.locator('[data-date="2027-01-19"] .trip-label').count(), 1);
    let vac = page.locator('.task').filter({hasText:'Новый отпуск'}); page.once('dialog', d => d.accept()); await vac.getByRole('button',{name:'Удалить'}).click(); assert.equal(await page.locator('[data-slot=hour]').count(), 0); assert.equal(await page.locator('[data-date="2027-01-19"] .trip-label').count(), 1);
    vac = page.locator('.task').filter({hasText:'Вторая поездка'}); page.once('dialog', d => d.accept()); await vac.getByRole('button',{name:'Удалить'}).click(); assert.equal(await page.locator('[data-slot=hour]').count(), 9); assert.equal(await page.locator('.task').filter({hasText:'Работа в сетке'}).locator('.task-time').innerText(), '10:00');
    await page.reload(); await page.locator('[data-date="2027-01-19"]').click(); assert.equal(await page.locator('.task').filter({hasText:'Работа в сетке'}).locator('.task-time').innerText(), '10:00');
    await page.locator('#add-task').click(); await page.locator('[name=title]').fill('Сменить категорию'); await page.locator(`[name=category][value=\"${'travel'}\"]`).check(); await page.locator('#task-form button[type=submit]').click();
    const changed = page.locator('.task').filter({hasText:'Сменить категорию'}); await changed.getByRole('button',{name:'Изменить'}).click(); await page.locator(`[name=category][value=\"${'trip'}\"]`).check(); await page.locator('#task-form button[type=submit]').click();
    assert.match(await changed.innerText(), /Поездка/); assert.equal(await page.locator('[data-date="2027-01-19"] .trip-label').count(), 1); assert.equal(await page.locator('[data-slot=hour]').count(), 0);
    assert.deepEqual(errors, []); console.log('Все проверки отпускного дня прошли.');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
