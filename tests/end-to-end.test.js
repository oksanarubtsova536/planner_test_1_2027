const { chromium } = require('C:/Users/MONITOR/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe', headless:true});
  const context = await browser.newContext({offline:true, acceptDownloads:true, viewport:{width:320,height:740}});
  try {
    await context.addInitScript(() => { const D=Date; window.__today='2027-01-15T12:00:00'; window.Date=class extends D {constructor(...a){super(...(a.length?a:[window.__today]));} static now(){return new D(window.__today).getTime();}}; });
    const page=await context.newPage(); const errors=[], requests=[]; page.on('pageerror',e=>errors.push(e.message)); page.on('request',r=>requests.push(r.url()));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    const day=page.locator('[data-date="2027-01-18"]'); await day.focus(); await page.keyboard.press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('data-date'),'2027-01-18');
    await page.locator('#add-task').click(); assert.equal(await page.locator('[name=title]').evaluate(e=>e===document.activeElement),true);
    await page.locator('[name=title]').fill('Длинная задача '.repeat(11)); await page.locator('[name=category][value=work]').check(); await page.locator('[name=slot]').selectOption('hour-10'); await page.locator('#task-form button[type=submit]').click();
    await page.locator('#add-task').click(); await page.locator('[name=title]').fill('Поездка'); await page.locator('[name=category][value=trip]').check(); await page.locator('[name=multi]').check(); await page.locator('[name=endDate]').fill('2027-01-20'); await page.locator('#task-form button[type=submit]').click();
    const job=page.locator('.task').filter({hasText:'Длинная задача'}); assert.equal(await job.locator('.task-time').innerText(),'10:00'); await job.locator('input').focus(); await page.keyboard.press('Space'); assert.equal(await job.locator('input').evaluate(e=>e===document.activeElement),true);
    await job.getByRole('button',{name:'Изменить'}).click(); await page.locator('[name=title]').fill('Важная задача'); await page.locator('#task-form button[type=submit]').click();
    assert.equal(await page.locator('.task').filter({hasText:'Важная задача'}).locator('input').isChecked(),true);
    for (let i=0;i<8;i++){ await page.locator('#add-task').click(); await page.locator('[name=title]').fill(`Личное дело ${i} `+'а'.repeat(160)); await page.locator('[name=category][value=personal]').check(); await page.locator('#task-form button[type=submit]').click(); }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    assert.equal(await page.locator('[data-slot=hour]').count(),0); assert.equal(await page.locator('.task').count(),10);
    await page.reload(); await page.locator('[data-date="2027-01-18"]').click(); assert.equal(await page.locator('.task').count(),10);
    const downloadPromise=page.waitForEvent('download'); await page.locator('#backup-export').click(); const download=await downloadPromise; const parts=[]; for await(const part of await download.createReadStream()) parts.push(part); const backup=Buffer.concat(parts);
    page.once('dialog',d=>d.accept()); await page.locator('.task').filter({hasText:'Личное дело 0'}).getByRole('button',{name:'Удалить'}).click(); assert.equal(await page.locator('.task').count(),9);
    page.once('dialog',d=>d.accept()); await page.locator('#backup-file').setInputFiles({name:'backup.json',mimeType:'application/json',buffer:backup}); await page.waitForFunction(()=>document.querySelector('#backup-status').textContent.includes('восстановлены')); assert.equal(await page.locator('.task').count(),10);
    await page.evaluate(()=>{window.__today='2027-01-19T12:00:00';}); await page.locator('#backup-export').click(); assert.equal(await page.locator('#add-task').isDisabled(),true); assert.match(await page.locator('.task').filter({hasText:'Личное дело 0'}).innerText(),/Не выполнено/); await page.locator('[data-date="2027-01-18"]').click(); assert.equal(await page.locator('#add-task').isDisabled(),true); assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    assert.deepEqual(errors,[]); assert.ok(requests.every(url=>url.startsWith('file:')));
    console.log('Сквозная проверка и узкий экран прошли.');
  } finally {await context.close(); await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
