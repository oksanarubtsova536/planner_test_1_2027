const { chromium } = require('C:/Users/MONITOR/.cache/codex-runtimes/codex-primary-runtime/dependencies/node/node_modules/playwright');
const assert = require('node:assert/strict');
const { pathToFileURL } = require('node:url');
const path = require('node:path');
(async () => {
  const browser = await chromium.launch({executablePath:'C:/Program Files/Google/Chrome/Application/chrome.exe',headless:true});
  const context = await browser.newContext({offline:true,viewport:{width:320,height:740}});
  try {
    await context.addInitScript(() => {const D=Date;window.Date=class extends D{constructor(...a){super(...(a.length?a:['2027-01-15T12:00:00']));}static now(){return new D('2027-01-15T12:00:00').getTime();}};});
    const page=await context.newPage(); const errors=[]; page.on('pageerror',e=>errors.push(e.message));
    await page.goto(pathToFileURL(path.resolve(__dirname,'../index.html')).href);
    async function screenshot(name) { if (process.env.PLANNER_SCREENSHOTS) await page.screenshot({path:path.join(process.env.PLANNER_SCREENSHOTS,name)}); }
    assert.equal(await page.locator('.task').count(),0); assert.equal(await page.locator('#large-tasks .empty').isVisible(),true);
    await page.locator('.day-plan').scrollIntoViewIfNeeded(); await screenshot('пустой-список.png');
    for (let i=0;i<100;i++) {
      await page.locator('#add-task').click();
      const title = i===0 ? 'Очень длинное название: '+ 'Я'.repeat(177) : `Проверочная задача ${String(i+1).padStart(3,'0')}`;
      await page.locator('[name=title]').fill(title); await page.locator(`[name=category][value=${i%2?'personal':'work'}]`).check();
      await page.locator('#task-form button[type=submit]').click();
      if (await page.locator('#task-dialog').isVisible()) throw new Error(`Задача ${i+1} не сохранилась: ${await page.locator('#form-error').innerText()}`);
    }
    assert.equal(await page.locator('.task').count(),100);
    assert.equal(await page.locator('.task-name').first().innerText().then(x=>x.length),200);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true);
    await page.reload(); assert.equal(await page.locator('.task').count(),100);
    const first=page.locator('.task').first(); await first.scrollIntoViewIfNeeded();
    assert.equal(await first.evaluate(el=>{const box=el.getBoundingClientRect();return box.left >= 0 && box.right <= innerWidth;}),true);
    await screenshot('100-задач-телефон.png');
    const last=page.locator('.task').last(); await last.getByRole('button',{name:'Изменить'}).click(); await page.locator('[name=title]').fill('Проверено: последняя задача'); await page.locator('#task-form button[type=submit]').click();
    const updated=page.locator('.task').filter({hasText:'Проверено: последняя задача'}); await updated.locator('input').check(); assert.equal(await updated.locator('input').isChecked(),true);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= innerWidth),true); assert.deepEqual(errors,[]);
    await page.evaluate(()=>localStorage.removeItem('planner2027.tasks')); await page.reload();
    assert.equal(await page.locator('.task').count(),0); assert.equal(await page.locator('#large-tasks .empty').isVisible(),true);
    console.log('100 задач: сохранение, длинное название, изменение, отметка, узкий экран и очистка прошли.');
  } finally {await context.close();await browser.close();}
})().catch(error=>{console.error(error);process.exitCode=1;});
