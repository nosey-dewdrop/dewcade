// Browser smoke, not physical-device or cross-network coverage.
// node test/dewcade.mjs http://127.0.0.1:8765 [evidence/v0]
// Uses one Chromium process and sequential desktop/mobile contexts.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
const here = dirname(fileURLToPath(import.meta.url));
const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright-core')); }
catch { ({ chromium } = require(resolve(here, '../../vocalprint/node_modules/playwright-core'))); }
const base = new URL(process.argv[2] || 'http://127.0.0.1:8765');
const output = resolve(process.argv[3] || resolve(here, '../evidence/v0'));
await mkdir(output, { recursive: true });
const report = { started: new Date().toISOString(), base: base.href, browser: 'Chromium', physicalDevice: false, checks: [], screenshots: [], pageErrors: [], consoleErrors: [], failedRequests: [], timings: [] };
const browser = await chromium.launch({ executablePath: process.env.CHROME || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome', args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream'] });
report.browserVersion = browser.version();
function url(path) { const u = new URL(path, base); u.searchParams.set('test', '1'); if (process.env.RELAY) u.searchParams.set('relay', process.env.RELAY); return u.href; }
function check(name) { report.checks.push(name); console.log('PASS', name); }
async function shot(page, name) { const path = resolve(output, name + '.png'); await page.screenshot({ path, fullPage: true }); report.screenshots.push(path); }
async function fits(page, label) { const sizes = await page.evaluate(() => ({ width: innerWidth, scroll: document.documentElement.scrollWidth })); assert(sizes.scroll <= sizes.width + 1, `${label}: horizontal page overflow ${JSON.stringify(sizes)}`); check(`${label}: no horizontal overflow`); }
async function startUcuca(page,mode='free'){const card=page.locator('.ucuca-game .px-overlay');try{await card.locator('.px-mode').first().waitFor({timeout:8000});}catch{return;}await card.locator(`.px-mode[data-mode="${mode}"]`).click();await card.locator('.px-actions .primary').click();await page.waitForFunction(()=>!document.querySelector('.ucuca-game .px-overlay:not([hidden])'));}
async function navigate(page, path, ready, name) { const start = Date.now(); const response = await page.goto(url(path)); assert(response?.ok(), `${name}: route returned ${response?.status()}`); await page.locator(ready).waitFor({ state: 'visible' }); report.timings.push({ name, readyMs: Date.now() - start, note: 'local browser navigation to visible control; not a throttled real-device performance claim' }); }
async function colorBounds(canvas, color) {
 return canvas.evaluate((el, rgb) => { const { width:w,height:h }=el, d=el.getContext('2d').getImageData(0,0,w,h).data; let n=0,minX=w,maxX=-1,minY=h,maxY=-1;
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const i=(y*w+x)*4;if(d[i]===rgb[0]&&d[i+1]===rgb[1]&&d[i+2]===rgb[2]){n++;minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);}}
  return { n,minX,maxX,minY,maxY };
 },color);
}
async function legacyFrame(page) {
 for (let tries=0; tries<40; tries++) { for(const frame of page.frames()) if(await frame.locator('#solo').count()) return frame; await page.waitForTimeout(100); }
 throw Error('bitbybit: legacy solo control missing from page/frames');
}
try {
 for (const profile of [{name:'desktop',viewport:{width:1440,height:1000},hasTouch:false,isMobile:false},{name:'mobile',viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2}]) {
  const context=await browser.newContext(profile);const page=await context.newPage();page.setDefaultTimeout(15000);
  page.on('pageerror',e=>report.pageErrors.push({profile:profile.name,message:e.message,url:page.url()}));
  page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push({profile:profile.name,message:m.text(),location:m.location()});});
  page.on('requestfailed',r=>report.failedRequests.push({profile:profile.name,url:r.url(),error:r.failure()?.errorText}));
  await navigate(page,'/','#dew-world',`${profile.name} salon`);
  await page.locator('#world-host a[href^="/play/"]').first().waitFor({state:'attached'});const links=page.locator('#world-host a[href^="/play/"]');assert.equal(await links.count(),4,'four real machine links in the world');
  for(const id of ['bitbybit','ucuca','boop','wiggle'])assert(await page.locator(`#world-host a[href="/play/${id}/"]`).count(),`machine link ${id}`);
  assert(await page.locator('#quick-play').isVisible(),'quick play is visible');
  await fits(page,`${profile.name} salon`);await shot(page,`${profile.name}-salon`);check(`${profile.name}: four machine links and Quick Play`);
  await page.locator('#quick-play').click();const quickFrame=await legacyFrame(page);await quickFrame.locator('#game:not([hidden])').waitFor();check(`${profile.name}: Quick Play enters bitbybit with bot`);
  await navigate(page,'/','#dew-world',`${profile.name} return salon`);
  await page.locator('#world-host a[href="/play/boop/"]').click({force:true});await page.locator('#boop-start').waitFor();assert.equal(new URL(page.url()).pathname,'/play/boop/');check(`${profile.name}: walking to the boop machine starts boop`);
  await navigate(page,'/play/boop/','#boop-start',`${profile.name} direct boop`);
  await page.locator('#boop-start').click();await page.waitForTimeout(600);const boop=page.locator('#active-game canvas.boop-cv');
  // pip's body colour, measured only on pip's side of the court (left on desktop, bottom on phones)
  const pip=()=>boop.evaluate((el,touch)=>{const {width:w,height:h}=el,d=el.getContext('2d').getImageData(0,0,w,h).data;let n=0,sx=0,sy=0;for(let y=0;y<h;y++)for(let x=0;x<w;x++){if(touch?y<h*.7:x>w*.22)continue;const i=(y*w+x)*4;if(d[i]===223&&d[i+1]===133&&d[i+2]===144){n++;sx+=x;sy+=y;}}return {n,x:n?sx/n:0,y:n?sy/n:0};},!!profile.hasTouch);
  const before=await pip();assert(before.n>0,'boop pip is drawn');
  if(profile.hasTouch){const pad=await page.locator('.boop-pad').boundingBox();await page.touchscreen.tap(pad.x+pad.width*.9,pad.y+pad.height/2);await page.waitForTimeout(250);await page.touchscreen.tap(pad.x+pad.width*.92,pad.y+pad.height/2);}
  else {await boop.focus();await page.keyboard.down('ArrowDown');await page.waitForTimeout(300);await page.keyboard.up('ArrowDown');}
  await page.waitForTimeout(80);const after=await pip();
  assert(profile.hasTouch?Math.abs(after.x-before.x)>3:after.y>before.y+3,`boop input moves pip ${JSON.stringify({before,after})}`);
  await page.locator('#boop-pause').click();await fits(page,`${profile.name} boop`);await shot(page,`${profile.name}-boop`);check(`${profile.name}: boop ${profile.hasTouch?'touch':'keyboard'} changes paddle`);
  await navigate(page,'/play/wiggle/','#wiggle-start',`${profile.name} direct wiggle`);
  await page.locator('#wiggle-start').click();await page.waitForTimeout(2300);const wiggle=page.locator('#active-game canvas[role="img"]');
  const wBefore=await colorBounds(wiggle,[223,133,144]);assert(wBefore.n>0,'wiggle player is drawn');
  if(profile.hasTouch)await page.locator('[data-d="0,-1"]').tap();else await page.keyboard.press('ArrowUp');
  await page.waitForTimeout(400);const wAfter=await colorBounds(wiggle,[223,133,144]);assert(wAfter.minY<wBefore.minY,'wiggle input turns player upward');
  await page.locator('#wiggle-pause').click();await fits(page,`${profile.name} wiggle`);await shot(page,`${profile.name}-wiggle`);check(`${profile.name}: wiggle ${profile.hasTouch?'touch':'keyboard'} changes trail direction`);
  await navigate(page,'/play/ucuca/','.ucuca-game .px-overlay .px-mode[data-mode="free"]',`${profile.name} direct ucuca`);
  assert.equal(await page.locator('.ucuca-game .px-mode').count(),3,'ucuca opens on its start screen with three modes');await startUcuca(page,'free');
  assert(await page.locator('.ucuca-input').evaluate(el=>document.activeElement===el),'ucuca input focused once a round starts');
  await page.waitForFunction(()=>!document.querySelector('.ucuca-add').disabled);
  const count=await page.locator('.ucuca-chain li').count();await page.locator('.ucuca-input').fill('zzzzzzzz');await page.locator('.ucuca-add').click();
  assert.equal(await page.locator('.ucuca-chain li').count(),count,'invalid word not appended');assert((await page.locator('.ucuca-status').textContent()).trim(),'invalid word has explanation');
  const valid=await page.evaluate(async()=>{const l=document.querySelector('.ucuca-game').dataset.words;const {KELIMELER}=await (await import(`/games/ucuca/core/${l}.mjs`)).load();const letter=document.querySelector('.ucuca-required').textContent;const used=[...document.querySelectorAll('.ucuca-chain li')].map(el=>el.textContent);return KELIMELER.split('\n').find(w=>w.length>=2&&w.startsWith(letter)&&!used.includes(w));});
  assert(valid,'dictionary contains a playable continuation');await page.locator('.ucuca-input').fill(valid);await page.locator('.ucuca-add').click();await page.waitForFunction(n=>document.querySelectorAll('.ucuca-chain li').length===n+1,count);
  check(`${profile.name}: ucuca accepts dictionary word and rejects invalid word`);
  const previousLanguage=await page.evaluate(()=>document.querySelector('.ucuca-game').dataset.words);await page.locator('.ucuca-pause').click();await page.locator('.ucuca-game .px-overlay button',{hasText:/restart|baştan/}).click();
  await page.locator('.ucuca-words [role="radio"][aria-checked="false"]').click();await startUcuca(page,'free');await page.waitForFunction(()=>!document.querySelector('.ucuca-add').disabled);
  assert.notEqual(await page.evaluate(()=>document.querySelector('.ucuca-game').dataset.words),previousLanguage);check(`${profile.name}: ucuca word language changes from its start screen`);
  await fits(page,`${profile.name} ucuca`);await shot(page,`${profile.name}-ucuca`);
  if(await page.locator('#game-switch').count()){
   for(const game of ['boop','wiggle','ucuca','boop']) { await page.locator('#game-switch').click();await page.locator(`#game-menu [data-pick="${game}"]`).click(); await page.locator(game==='ucuca'?'.ucuca-input':`#${game}-start`).waitFor();assert.equal(await page.locator('#active-game .boop-cv').count(),game==='boop'?1:0,'only the active game surface remains');assert(await page.locator('#active-game > *').count()>0); }
   check(`${profile.name}: repeated game switches replace previous game surface`);
  }
  await navigate(page,'/play/bitbybit/','#solo',`${profile.name} direct bitbybit`);const frame=await legacyFrame(page);
  await frame.locator('#solo').click();await frame.locator('#game:not([hidden])').waitFor();await frame.waitForFunction(()=>window.__idkname?.view()?.players[0]?.piece);
  if(profile.hasTouch){
   await page.evaluate(()=>scrollTo(0,0));
   const bounds=await frame.evaluate(()=>({bottom:document.querySelector('#pad').getBoundingClientRect().bottom,top:document.querySelector('#pad').getBoundingClientRect().top,height:innerHeight}));
   if(bounds.bottom>bounds.height+1)await shot(page,'mobile-bitbybit-layout-failure');
   assert(bounds.top>=0&&bounds.bottom<=bounds.height+1,`mobile bitbybit controls require scrolling: ${JSON.stringify(bounds)}`);
   check('mobile bitbybit touch controls fit initial viewport');
  }
  const oldLocks=await frame.evaluate(()=>window.__idkname.view().players[0].locks);
  if(profile.hasTouch)await frame.locator('#pad [data-act="drop"]').tap();else {await frame.locator('#game').click({position:{x:3,y:3}});await page.keyboard.press('Space');}
  await frame.waitForFunction(n=>window.__idkname.view().players[0].locks>n,oldLocks);check(`${profile.name}: bitbybit solo drop locks a real piece`);
  await fits(page,`${profile.name} bitbybit`);await shot(page,`${profile.name}-bitbybit`);
  await context.close();
 }
 assert.deepEqual(report.pageErrors,[],'no uncaught JavaScript errors');check('no uncaught JavaScript errors');
 report.status='passed';
} catch(error) {report.status='failed';report.failure=error.stack;console.error(error);process.exitCode=1;}
finally {await browser.close();report.finished=new Date().toISOString();await writeFile(resolve(output,'smoke-results.json'),JSON.stringify(report,null,2)+'\n');}
