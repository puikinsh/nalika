// Start the supplied preview first. Downloads are extracted to a new temporary directory.
const { chromium, webkit } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { join } = require('node:path');
const { pathToFileURL } = require('node:url');
const { execFileSync } = require('node:child_process');
const base = process.env.BASE || 'http://127.0.0.1:54110/nalika/';
const widths = [320, 390, 600, 768, 900, 1024, 1152, 1280, 1366, 1440];
const recipeNames = ['filter', 'table', 'dialog', 'range', 'chart'];
const tick = page => page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
async function checkLayout(p, label) {
  await tick(p);
  for (const f of p.frames()) {
    const problems = await f.evaluate(() => {
      const bad = [];
      if (document.documentElement.scrollWidth > innerWidth + 1) bad.push('viewport ' + document.documentElement.scrollWidth + ' > ' + innerWidth);
      for (const el of document.querySelectorAll('button, .kit-card, .kit-stat, .kit-heading, .kit-profile, .kit-range, .kit-filters, aside, .studio-bar, .canvas-tools')) {
        if (el.clientWidth && el.scrollWidth > el.clientWidth + 2) bad.push(el.className + ' ' + el.scrollWidth + ' > ' + el.clientWidth);
      }
      for (const row of document.querySelectorAll('.kit-filters,.kit-range')) {
        const rects = [...row.querySelectorAll('input,select,button')].map(e => e.getBoundingClientRect());
        for (const a of rects) for (const b of rects) {
          if (Math.abs(a.bottom - b.bottom) < 10 && Math.abs(a.height - b.height) > 1)
            bad.push('unaligned controls ' + a.height + ' / ' + b.height);
        }
      }
      for (const el of document.querySelectorAll('i.bi')) {
        if (el.getClientRects().length && ['none','normal','""'].includes(getComputedStyle(el,'::before').content)) bad.push(el.className);
      }
      return bad;
    });
    assert.deepEqual(problems, [], label + ' ' + JSON.stringify(problems));
  }
}
async function download(p, locator) {
  const [file] = await Promise.all([p.waitForEvent('download'), locator.click()]);
  assert.equal(await file.failure(), null);
  return file;
}
async function exerciseTable(root) {
  const q = root.locator('input[type=search]');
  await q.fill('manon');
  assert.equal(await root.locator('tbody tr:visible').count(), 1);
  await q.fill('unknown');
  assert.equal(await root.locator('tbody tr:visible').count(), 0);
  await root.locator('button[type=reset]').click();
  await root.locator('tbody tr').last().waitFor();
  await root.locator('th').nth(4).locator('button').click();
  assert.equal(await root.locator('tbody tr').first().locator('td').nth(4).textContent(), '$78');
  const edit = root.locator('[data-edit]').first();
  await edit.click();
  await root.locator('dialog select').selectOption('Paid');
  await root.locator('dialog .kit-primary').click();
  assert.equal(await root.locator('[data-state]').first().textContent(), 'Paid');
  await root.locator('[data-edit]:focus').waitFor();
  await root.locator('.kit-filters select').selectOption('Shipped');
  assert.equal(await root.locator('tbody tr:visible').count(), 2);
}
async function exerciseRange(form) {
  await form.locator('[name=from]').fill('2026-03-10');
  await form.locator('[name=to]').fill('2026-03-09');
  await form.locator('.kit-primary').click();
  assert.equal(await form.locator('[name=to]').evaluate(e => e.validity.valid), false);
  await form.locator('[name=to]').fill('2026-03-12');
  await form.locator('.kit-primary').click();
  assert.match(await form.locator('[role=status]').innerText(), /^3 days/);
  await form.locator('[type=reset]').click();
  await form.getByText(/^7 days/).waitFor();
}
async function run(engine) {
  const browser = await engine.launch();
  const temp = await fs.realpath(await fs.mkdtemp(join(tmpdir(), 'nalika-kit-')));
  const errors = [];
  try {
    const page = await browser.newPage({viewport:{width:1440,height:920}, reducedMotion:'reduce'});
    page.setDefaultTimeout(7000);
    page.on('pageerror', e => errors.push(e.message));
    page.on('response', r => {if(r.status()>=400) errors.push(r.url());});
    await page.route(/^https?:/, r => new URL(r.request().url()).origin === new URL(base).origin ? r.continue() : r.abort());
    await page.goto(base+'layout-builder.html');
    const frame = page.frameLocator('#preview');
    await frame.locator('.kit-plot:visible').waitFor();
    const choose = (name,val) => page.locator('[name="'+name+'"][value="'+val+'"]').check();
    await choose('layout','horizontal');
    await choose('mode','light');
    await choose('accent','mint');
    await choose('corners','sharp');
    await choose('density','compact');
    await choose('width','boxed');
    assert.equal(await frame.locator('.kit-card').first().evaluate(e=>getComputedStyle(e).borderRadius),'0px');
    assert.equal(await frame.locator('html').getAttribute('data-layout'),'horizontal');
    assert.equal(await frame.locator('body').evaluate(e=>getComputedStyle(e).colorScheme),'light');
    const prefs = JSON.parse(await fs.readFile(await (await download(page,page.locator('#save'))).path(),'utf8'));
    assert.equal(prefs.accent,'mint');
    await page.reload();
    await page.locator('[name=accent][value=mint]:checked').waitFor({state:'attached'});
    await page.click('#reset');
    assert.equal(await page.locator('[name=accent]:checked').inputValue(),'amber');
    const upload = value=>page.locator('#file').setInputFiles({name:'settings.json',mimeType:'application/json',buffer:Buffer.from(JSON.stringify(value))});
    await upload({...prefs,accent:'incorrect'});
    await page.getByText(/Choose a valid settings/).waitFor();
    assert.equal(await page.locator('[name=accent]:checked').inputValue(),'amber');
    await upload(prefs);
    await page.getByText(/settings imported/).waitFor();
    await page.click('[data-size=phone]');
    assert.equal(await page.locator('#preview').evaluate(e=>e.clientWidth),390);
    await frame.locator('.kit-nav button').click();
    await frame.locator('a[data-route=orders]').first().click();
    await frame.locator('.kit-filters').waitFor();
    await page.click('[data-size=tablet]');
    assert.equal(await page.locator('#preview').evaluate(e=>e.clientWidth),768);
    await page.click('[data-size=fit]');
    await page.click('#expand');
    await page.keyboard.press('Escape');
    assert.equal(await page.locator('#expand').getAttribute('aria-pressed'),'false');
    await page.selectOption('#page','settings');
    await frame.locator('[name=store]').fill('Keep this draft');
    await choose('layout','sidebar');
    assert.equal(await frame.locator('[name=store]').inputValue(),'Keep this draft');
    for (const width of widths) {
      await page.setViewportSize({width,height:820});
      await checkLayout(page,'builder '+width);
      if (width <= 900) {
        await page.click('#customize');
        await checkLayout(page,'drawer '+width);
        await page.keyboard.press('Escape');
        await page.locator('#controls').waitFor({state:'hidden'});
      }
    }
    await choose('layout','horizontal');
    const zip = await download(page,page.locator('#download'));
    assert.equal(zip.suggestedFilename(),'nalika-starter.zip');
    execFileSync('python3',['-c',
      'import zipfile,sys; z=zipfile.ZipFile(sys.argv[1]); assert not z.testzip() and len(z.namelist())==16; z.extractall(sys.argv[2])',
      await zip.path(),temp]);
    assert.deepEqual(JSON.parse(await fs.readFile(join(temp,'settings.json'),'utf8')),prefs);
    console.log(engine.name(),'settings, mobile drawer, configuration round trip and ZIP passed');

    await page.goto(base+'components.html');
    const preview=page.frameLocator('#recipe-gallery iframe');
    const state=page.locator('[aria-label="Example state"]');
    await preview.locator('[data-kit]').waitFor();
    for(const mode of ['loading','empty','error']) {
      await state.selectOption(mode);
      await preview.locator('[data-view="'+mode+'"]').waitFor();
      assert.equal(await preview.locator('table').isVisible(),false);
    }
    await preview.locator('[data-retry]').click();
    await preview.locator('table').waitFor();
    await page.click('[data-code]');
    const fragments=[];
    for (const key of recipeNames) {
      await page.click('[data-recipe="'+key+'"]');
      const snippet=await page.locator('#recipe-code textarea').inputValue();
      assert.equal(snippet.trim(), (await fs.readFile(join(temp,'recipes',key+'.html'),'utf8')).trim());
      fragments.push(snippet);
      await page.waitForTimeout(100);
      for(const width of [320,390,768,1024,1440]) {
        await page.setViewportSize({width,height:820});
        await checkLayout(page,'library '+key+' '+width);
      }
    }
    console.log(engine.name(),'recipe HTML, error retry and five responsive gallery examples passed');
    const offline = await browser.newPage({ viewport:{width:1366,height:840},reducedMotion:'reduce' });
    offline.setDefaultTimeout(6000);
    offline.on('request',req=>{if(/^https?:/.test(req.url())) errors.push(req.url());});
    offline.on('pageerror',e=>errors.push(e.message));
    // WebKit's offline emulation also denies local file URLs. Block all network requests explicitly.
    await offline.context().route(/^https?:/, route=>route.abort());
    if (engine === chromium) await offline.context().setOffline(true);
    const open = name => offline.goto(pathToFileURL(join(temp,name+'.html')).href);
    for(const name of ['index','orders','settings']) {
      await open(name);
      assert.equal(await offline.locator('html').getAttribute('data-layout'),'horizontal');
      for(const width of widths) {
        await offline.setViewportSize({width,height:840});
        await checkLayout(offline,'offline '+name+' '+width);
        assert.equal(await offline.locator('.kit-nav button').isVisible(),width<760);
        assert.equal(await offline.locator('.kit-nav nav').isVisible(),width>=760);
      }
      if(name==='index') {
        await offline.click('[data-chart-toggle]');
        assert.equal(await offline.locator('.kit-chart tr').count(),13);
        const csv=await download(offline,offline.locator('[data-export]'));
        assert.equal((await fs.readFile(await csv.path(),'utf8')).split('\r\n').slice(1).reduce((sum,r)=>sum+Number(r.split(',')[1]),0),751000);
      } else if(name==='orders') await exerciseTable(offline);
      else {
        await exerciseRange(offline.locator('.kit-range'));
        await offline.click('.kit-profile .kit-primary');
        await offline.getByText('Changes saved for this preview.').waitFor();
      }
    }
    const starter=await fs.readFile(join(temp,'starter.html'),'utf8');
    await fs.writeFile(join(temp,'copies.html'),starter.replace('</main>',fragments.join('').repeat(2)+'</main>'));
    await open('copies');
    assert.equal(await offline.locator('[data-kit]').count(),10);
    await exerciseTable(offline.locator('[data-kit]').first());
    assert.equal(await offline.locator('[data-kit]').nth(5).locator('tbody tr:visible').count(),8);
    await offline.locator('[data-kit]').nth(2).locator('[data-edit]').click();
    await offline.keyboard.press('Escape');
    await offline.locator('[data-kit]').nth(2).locator('[data-edit]:focus').waitFor();
    await exerciseRange(offline.locator('.kit-range').first());
    await offline.locator('[data-chart-toggle]').first().click();
    assert.equal(await offline.locator('.kit-plot:visible').count(),1);
    const fallback=await browser.newPage({javaScriptEnabled:false});
    await fallback.goto(pathToFileURL(join(temp,'index.html')).href);
    assert.equal(await fallback.locator('.kit-chart table').isVisible(),true);
    assert.deepEqual(errors,[]);
    console.log(engine.name(),'three offline pages, two copies of every recipe, keyboard, CSV and chart fallback passed');
  } finally {
    await browser.close();
    await fs.rm(temp,{recursive:true,force:true});
  }
}
(async()=>{for(const engine of [chromium,webkit]) await run(engine);})().catch(err=>{console.error(err);process.exitCode=1;});
