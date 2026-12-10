const { chromium } = require('C:/Users/MONITOR/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const context = await browser.newContext({offline:true});
  try {
    await context.addInitScript(() => {const D=Date; window.Date=class extends D {constructor(...a){super(...(a.length?a:['2027-01-15T12:00:00']));} static now(){return new D('2027-01-15T12:00:00').getTime();}};});
    const page=await context.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    async function add(title,time,slot='large') {await page.locator('#add-task').click();await page.locator('[name=title]').fill(title);await page.locator('[name=category][value=work]').check();await page.locator('[name=slot]').selectOption(slot);if(time)await page.locator('[name=time]').selectOption(time);await page.locator('#task-form button[type=submit]').click();}
    const task = name => page.locator('.task').filter({hasText:name});
    await add('Без времени',''); await add('Утром','08:30'); await add('Первый час','09:00'); await add('Полчаса','10:30'); await add('Второй час','','hour-10'); await add('Последний час','17:30'); await add('Вечером','18:00');
    assert.equal(await page.locator('#large-tasks .task').count(),1);
    assert.equal(await page.locator('[data-slot=morning]').filter({hasText:'Утром'}).count(),1);
    assert.equal(await page.locator('[data-slot=hour]').nth(0).locator('.task').filter({hasText:'Первый час'}).count(),1);
    assert.equal(await page.locator('[data-slot=hour]').nth(1).locator('.task').count(),2);
    assert.equal(await task('Полчаса').locator('.task-time').innerText(),'10:30');
    assert.equal(await page.locator('[data-slot=hour]').nth(8).locator('.task').filter({hasText:'Последний час'}).count(),1);
    assert.equal(await page.locator('[data-slot=evening]').filter({hasText:'Вечером'}).count(),1);
    await add('Переполнение','10:00'); assert.match(await page.locator('#form-error').innerText(),/свободного места/); assert.equal(await page.locator('[name=title]').inputValue(),'Переполнение'); await page.locator('#cancel-task').click();
    await page.reload(); assert.equal(await page.locator('[data-slot=hour]').nth(1).locator('.task').count(),2); assert.equal(await task('Полчаса').locator('.task-time').innerText(),'10:30');
    await task('Полчаса').getByRole('button',{name:'Изменить'}).click(); await page.locator('[name=time]').selectOption('11:30'); await page.locator('#task-form button[type=submit]').click();
    assert.equal(await page.locator('[data-slot=hour]').nth(2).locator('.task').filter({hasText:'Полчаса'}).count(),1); assert.equal(await task('Полчаса').locator('.task-time').innerText(),'11:30');
    await page.locator('[data-date="2027-01-16"]').click(); await add('Позднее','20:00'); await add('Раннее','08:00'); await add('Свободное','');
    assert.deepEqual(await page.locator('#large-tasks .task-name').allTextContents(),['Свободное','Раннее','Позднее']);
    await page.locator('#add-task').click(); await page.locator('[name=title]').fill('Отпуск'); await page.locator('[name=category][value=travel]').check(); await page.locator('#task-form button[type=submit]').click();
    assert.equal(await page.locator('[data-slot=hour]').count(),0); assert.deepEqual(await page.locator('#large-tasks .task-name').allTextContents(),['Свободное','Отпуск','Раннее','Позднее']);
    assert.deepEqual(errors,[]); console.log('Все проверки расположения задач прошли.');
  } finally {await context.close();await browser.close();}
})().catch(e=>{console.error(e);process.exitCode=1;});
