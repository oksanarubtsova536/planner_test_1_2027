const { chromium } = require('C:/Users/MONITOR/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe', headless: true });
  const context = await browser.newContext({ offline: true, acceptDownloads: true });
  try {
    await context.addInitScript(() => { const D = Date; window.Date = class extends D { constructor(...args) { super(...(args.length ? args : ['2027-01-15T12:00:00'])); } static now() { return new D('2027-01-15T12:00:00').getTime(); } }; });
    const page = await context.newPage(); const errors = []; page.on('pageerror', e => errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname, '../index.html')).href);
    async function create(title, category) { await page.locator('#add-task').click(); await page.locator('[name=title]').fill(title); await page.locator(`[name=category][value="${category}"]`).check(); await page.locator('#task-form button[type=submit]').click(); }
    await create('Важное', 'work'); await page.locator('.task input[type=checkbox]').check();
    await page.locator('#add-task').click(); await page.locator('[name=title]').fill('Путешествие'); await page.locator('[name=category][value=trip]').check(); await page.locator('[name=multi]').check(); await page.locator('[name=endDate]').fill('2027-01-18'); await page.locator('#task-form button[type=submit]').click();
    const downloadPromise = page.waitForEvent('download'); await page.locator('#backup-export').click(); const download = await downloadPromise;
    const chunks = []; for await (const chunk of await download.createReadStream()) chunks.push(chunk);
    const exported = JSON.parse(Buffer.concat(chunks).toString('utf8')); assert.equal(exported.version, 2); assert.equal(exported.tasks.length, 2); assert.equal(exported.tasks[0].done, true); assert.equal(exported.tasks[1].category, 'trip'); assert.equal(exported.tasks[1].endDate, '2027-01-18');
    async function upload(content, decision = null) {
      if (decision !== null) page.once('dialog', async d => { assert.match(d.message(), /полностью заменены/); await (decision ? d.accept() : d.dismiss()); });
      await page.locator('#backup-file').setInputFiles({name:'copy.json', mimeType:'application/json', buffer: Buffer.from(content)});
      await page.waitForFunction(() => document.getElementById('backup-status').textContent.length > 0);
    }
    await create('Лишняя задача', 'personal');
    const before = await page.evaluate(() => localStorage.getItem('planner2027.tasks'));
    await upload(JSON.stringify(exported), false); assert.equal(await page.evaluate(() => localStorage.getItem('planner2027.tasks')), before); assert.match(await page.locator('#backup-status').innerText(), /отменена/);
    const validTask = {id:'x', title:'Проверка', category:'work', date:'2027-01-15', slot:'hour-9', time:'', done:false};
    const badCopies = [
      '{', JSON.stringify({version:3,tasks:[]}), JSON.stringify({version:2,legacyExceptions:[],tasks:[{id:'a',title:'1',category:'work',date:'2027-01-15',slot:'large',time:'10:00',done:false},{id:'b',title:'2',category:'work',date:'2027-01-15',slot:'large',time:'10:30',done:false},{id:'c',title:'3',category:'work',date:'2027-01-15',slot:'hour-10',time:'',done:false}]}), JSON.stringify({version:2,legacyExceptions:[],tasks:[{id:'t',title:'Поездка',category:'trip',date:'2027-01-15',slot:'large',time:'12:00',done:false}]}), JSON.stringify({version:1,tasks:[{...validTask,date:'2027-02-30'}]}), JSON.stringify({version:1,tasks:[{...validTask,date:'2027-01-32'}]}), JSON.stringify({version:1,tasks:[{...validTask,date:'2027-04-01'}]}),
      JSON.stringify({version:1,tasks:[{...validTask,category:'__proto__'}]}), JSON.stringify({version:1,tasks:[{...validTask,time:'25:00'}]}), JSON.stringify({version:1,tasks:[{...validTask,slot:'morning-1',time:'09:00'}]}),
      JSON.stringify({version:1,tasks:[{...validTask,id:'1'}, {...validTask,id:'2'}, {...validTask,id:'3'}]}), JSON.stringify({version:1,tasks:[{...validTask,id:'1',slot:'evening-1',time:'18:00'}, {...validTask,id:'2',slot:'evening-1',time:'19:00'}]}),
      JSON.stringify({version:1,tasks:[{...validTask,category:'trip',slot:'large',endDate:'2027-01-16',done:true}]}), JSON.stringify({version:1,tasks:[{...validTask,category:'travel',slot:'large',endDate:'2027-01-14'}]}), JSON.stringify({version:1,tasks:[{...validTask,id:'same'}, {...validTask,id:'same'}]})
    ];
    for (const bad of badCopies) { await upload(bad); assert.match(await page.locator('#backup-status').innerText(), /копи/i); assert.equal(await page.evaluate(() => localStorage.getItem('planner2027.tasks')), before); }
    await upload(JSON.stringify(exported), true); assert.match(await page.locator('#backup-status').innerText(), /восстановлены/); await page.reload(); assert.equal(await page.locator('.task').count(), 2); assert.equal(await page.locator('.task').filter({hasText:'Важное'}).locator('input').isChecked(), true); assert.equal(await page.locator('[data-date="2027-01-18"] .trip-label').count(), 1);
    const current = await page.evaluate(() => localStorage.getItem('planner2027.tasks'));
    await page.evaluate(() => { window.savedSetItem = Storage.prototype.setItem; Storage.prototype.setItem = () => { throw Error('denied'); }; });
    await upload(JSON.stringify({version:1,tasks:[]}), true); assert.match(await page.locator('#backup-status').innerText(), /не удалось сохранить/i); assert.equal(await page.evaluate(() => localStorage.getItem('planner2027.tasks')), current); assert.equal(await page.locator('.task').count(), 2);
    await page.evaluate(() => { Storage.prototype.setItem = window.savedSetItem; });
    await upload(JSON.stringify({version:1,tasks:[]}), true); assert.equal(await page.locator('.task').count(), 0); await page.reload(); assert.equal(await page.locator('.task').count(), 0);
    const oldTasks = [{...validTask,id:'old1',slot:'large',time:'10:00'}, {...validTask,id:'old2',slot:'large',time:'10:30'}, {...validTask,id:'old3',slot:'hour-10',time:''}, {...validTask,id:'oldTrip',category:'trip',slot:'large',time:'12:00',date:'2027-01-18'}];
    let warning = ''; page.once('dialog', async d => { warning = d.message(); await d.accept(); });
    await page.locator('#backup-file').setInputFiles({name:'old.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify({version:1,tasks:oldTasks}))});
    await page.waitForFunction(() => document.getElementById('backup-status').textContent.includes('восстановлены'));
    assert.match(warning, /старые записи/); assert.equal(await page.locator('[data-slot=hour]').nth(1).locator('.task').count(), 3);
    const legacyDownload = page.waitForEvent('download'); await page.locator('#backup-export').click(); const savedLegacy = await legacyDownload;
    const legacyChunks = []; for await (const chunk of await savedLegacy.createReadStream()) legacyChunks.push(chunk);
    const legacyBackup = JSON.parse(Buffer.concat(legacyChunks).toString('utf8')); assert.equal(legacyBackup.version, 2); assert.equal(legacyBackup.legacyExceptions.length, 2);
    await upload(JSON.stringify({version:1,tasks:[]}), true); await upload(JSON.stringify(legacyBackup), true);
    assert.equal(await page.locator('[data-slot=hour]').nth(1).locator('.task').count(), 3); await page.locator('[data-date="2027-01-18"]').click(); assert.equal(await page.locator('.task-time').innerText(),'12:00');
    assert.deepEqual(errors, []); console.log('Все проверки резервной копии прошли.');
  } finally { await context.close(); await browser.close(); }
})().catch(error => { console.error(error); process.exitCode = 1; });
