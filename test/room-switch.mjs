// Two independent browser contexts, one shared room. Fake media; same machine/network.
// node test/room-switch.mjs http://127.0.0.1:18765 [evidence/v0]
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
const here=dirname(fileURLToPath(import.meta.url)),require=createRequire(import.meta.url);
let chromium;try{({chromium}=require('playwright-core'));}catch{({chromium}=require(resolve(here,'../../vocalprint/node_modules/playwright-core')));}
const base=process.argv[2]||'http://127.0.0.1:18765',out=resolve(process.argv[3]||resolve(here,'../evidence/v0'));
await mkdir(out,{recursive:true});
const report={started:new Date().toISOString(),base,physicalDevice:false,crossNetwork:false,fakeMedia:true,checks:[],pageErrors:[],consoleErrors:[],screenshots:[]};
const browser=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',args:['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']});
const host=await(await browser.newContext({viewport:{width:1440,height:1000}})).newPage();
const guest=await(await browser.newContext({viewport:{width:390,height:844},hasTouch:true,isMobile:true,deviceScaleFactor:2})).newPage();
for(const [who,page]of [['host',host],['guest',guest]]){page.setDefaultTimeout(20000);page.on('pageerror',e=>report.pageErrors.push({who,message:e.message}));page.on('console',m=>{if(m.type()==='error')report.consoleErrors.push({who,message:m.text(),location:m.location()});});}
function url(code){const u=new URL('/play/bitbybit/',base);u.searchParams.set('test','1');if(code)u.searchParams.set('room',code);if(process.env.RELAY)u.searchParams.set('relay',process.env.RELAY);return u.href;}
function pass(s){report.checks.push(s);console.log('PASS',s);}
async function shot(page,name){const path=resolve(out,'room-'+name+'.png');await page.screenshot({path,fullPage:true});report.screenshots.push(path);}
const energy=async()=>{const pc=window.__idkname.voice().pc;if(!pc)return 0;let energy=0;(await pc.getStats()).forEach(r=>{if(r.type==='inbound-rtp'&&r.kind==='audio')energy+=r.totalAudioEnergy||0;});return energy;};
const face=id=>{const f=document.getElementById(id);return !f.hidden&&f.videoWidth>0&&!f.paused;};
let code,originalLocks;
async function consistent(game){
 for(const page of [host,guest]){
  await page.waitForFunction(g=>window.DewSession.info().game===g,game);
  const info=await page.evaluate(()=>window.DewSession.info());assert.equal(info.code,code,'room code retained');assert(info.connected,'room remains connected');
  assert.deepEqual(info.names,['smoke-host','smoke-guest'],'same named participants');
  const media=await page.evaluate(()=>{const v=window.__idkname.voice();return {same:v.pc===window.__originalRoomPC,state:v.state,mic:v.mic,cam:v.cam,them:v.them,themCam:v.themCam};});
  assert.deepEqual(media,{same:true,state:'connected',mic:true,cam:true,them:true,themCam:true},`${game}: media/PC identity retained`);
 }
 assert(!(await guest.locator('#game-switch').isDisabled()),'the guest is an equal player and can choose the room game');
 pass(`${game}: same room, participants and connected microphone/camera peer connection`);
}
async function startUcuca(page,mode='free'){const card=page.locator('.ucuca-game .px-overlay');try{await card.locator('.px-mode').first().waitFor({timeout:8000});}catch{return;}await card.locator(`.px-mode[data-mode="${mode}"]`).click();await card.locator('.px-actions .primary').click();await page.waitForFunction(()=>!document.querySelector('.ucuca-game .px-overlay:not([hidden])'));}
async function switchTo(game){await host.locator('#game-switch').click();await host.locator(`#game-menu [data-pick="${game}"]`).click();for(const page of [host,guest])await page.locator(game==='bitbybit'?'#game:not([hidden])':game==='ucuca'?'.ucuca-input':`#${game}-start`).waitFor();await consistent(game);}
try{
 await host.goto(url());await host.locator('#name').fill('smoke-host');await host.locator('#create').click();await host.locator('#lobby:not([hidden])').waitFor();
 code=(await host.locator('#room-code').textContent()).trim();assert(/^[A-Z]{4}$/.test(code));report.code=code;
 await guest.goto(url(code));await guest.locator('#name').fill('smoke-guest');await guest.locator('#join').click();await host.waitForFunction(()=>document.getElementById('slot-1').textContent==='smoke-guest');
 await host.locator('#start').click();for(const page of [host,guest])await page.locator('#game:not([hidden])').waitFor();
 for(const page of [host,guest])await page.evaluate(()=>{window.__idkname.setAway(120000);window.__roomMessages=[];window.DewSession.onData(m=>{window.__roomMessages.push({game:window.DewSession.info().game,...m});if(window.__roomMessages.length>100)window.__roomMessages.shift();});});
 pass('two browser contexts join and start cooperative bitbybit');
 await host.locator('#mic').click();await guest.locator('#mic').click();
 for(const page of [host,guest]){await page.waitForFunction(()=>window.__idkname.voice().state==='connected');await page.waitForFunction(energy);}
 await host.locator('#cam').click();await guest.locator('#cam').click();
 for(const page of [host,guest]){await page.waitForFunction(face,'face-0');await page.waitForFunction(face,'face-1');await page.evaluate(()=>{window.__originalRoomPC=window.__idkname.voice().pc;});}
 pass('fake microphone energy and both camera streams arrive on both peers');
 await shot(host,'bitbybit-host');await shot(guest,'bitbybit-guest');
 await switchTo('boop');originalLocks=await host.evaluate(()=>window.__idkname.view().players.map(p=>p.locks));
 await guest.waitForFunction(()=>window.__roomMessages.some(m=>m.game==='boop'&&m.payload?.kind==='state'));
 await host.locator('#boop-start').click();await guest.waitForFunction(()=>window.__roomMessages.filter(m=>m.game==='boop'&&m.payload?.kind==='state').length>2);
 const gp=guest.locator('.boop-pad'),target=await gp.isVisible()?gp:guest.locator('#active-game canvas.boop-cv'),b=await target.boundingBox();await guest.touchscreen.tap(b.x+b.width*.85,b.y+b.height*.5);
 await host.waitForFunction(()=>window.__roomMessages.some(m=>m.game==='boop'&&m.payload?.kind==='paddle'));
 const sentY=await host.evaluate(()=>window.__roomMessages.filter(m=>m.game==='boop'&&m.payload?.kind==='paddle').at(-1).payload.y);
 await guest.waitForFunction(y=>window.__roomMessages.some(m=>m.game==='boop'&&m.payload?.kind==='state'&&Math.abs(m.payload.state.p[1]-y)<1.5),sentY);
 pass('boop guest touch reaches host and authoritative paddle snapshot returns');
 await guest.locator('#chat-in').fill('rally together');await guest.locator('#chat-in').press('Enter');await host.waitForFunction(()=>document.getElementById('chat-log').textContent.includes('rally together'));pass('chat works outside bitbybit');
 await shot(host,'boop-host');await shot(guest,'boop-guest');
 await switchTo('wiggle');await guest.waitForFunction(()=>window.__roomMessages.some(m=>m.game==='wiggle'&&m.payload?.kind==='state'));
 await host.locator('#wiggle-start').click();await guest.waitForFunction(()=>window.__roomMessages.some(m=>m.game==='wiggle'&&m.payload?.kind==='state'&&m.payload.state.on));
 await guest.locator('[data-d="0,-1"]').tap();
 await host.waitForFunction(()=>window.__roomMessages.some(m=>m.game==='wiggle'&&m.payload?.kind==='direction'&&m.payload.d[1]===-1));
 await guest.waitForFunction(()=>window.__roomMessages.some(m=>m.game==='wiggle'&&m.payload?.kind==='state'&&m.payload.state.snakes[1].d[1]===-1));
 pass('wiggle guest touch moves its trail on host and shared snapshot');
 await shot(host,'wiggle-host');
 await switchTo('ucuca');await startUcuca(host,'free');for(const page of [host,guest])await page.waitForFunction(()=>!document.querySelector('.ucuca-add').disabled);
 await guest.waitForFunction(()=>window.__roomMessages.some(m=>m.game==='ucuca'&&m.payload?.type==='ucuca-state'));
 const initial=await host.locator('.ucuca-chain').textContent();assert.equal(await guest.locator('.ucuca-chain').textContent(),initial,'initial shared chain');
 const valid=await guest.evaluate(async()=>{const l=document.querySelector('.ucuca-game').dataset.words;const {KELIMELER}=await (await import(`/games/ucuca/core/${l}.mjs`)).load();const letter=document.querySelector('.ucuca-required').textContent;const used=[...document.querySelectorAll('.ucuca-chain li')].map(el=>el.textContent);return KELIMELER.split('\n').find(w=>w.length>=2&&w.startsWith(letter)&&!used.includes(w));});
 assert(valid);report.attemptedWord=valid;await guest.locator('.ucuca-input').fill(valid);report.inputBeforeSubmit=await guest.locator('.ucuca-input').inputValue();await guest.locator('.ucuca-add').click();
 for(const page of [host,guest])await page.waitForFunction(word=>[...document.querySelectorAll('.ucuca-chain li')].some(el=>el.textContent===word),valid);
 assert.equal(await host.locator('.ucuca-chain').textContent(),await guest.locator('.ucuca-chain').textContent());pass('ucuca guest submits a valid word into identical shared chains');
 assert.deepEqual(await host.evaluate(()=>window.__idkname.view().players.map(p=>p.locks)),originalLocks,'old bitbybit engine did not lock pieces during other games');pass('bitbybit simulation suspended throughout other games');
 for(const page of [host,guest]){await page.waitForFunction(face,'face-0');await page.waitForFunction(face,'face-1');assert(await page.evaluate(energy)>0);}
 await shot(host,'ucuca-host');await shot(guest,'ucuca-guest');
 await switchTo('bitbybit');await host.locator('#chat-in').fill('back to blocks');await host.locator('#chat-in').press('Enter');await guest.waitForFunction(()=>document.getElementById('chat-log').textContent.includes('back to blocks'));
 await host.keyboard.press('Space');await host.waitForFunction(n=>window.__idkname.view().players[0].locks>n,originalLocks[0]);pass('bitbybit resumes and chat survives round trip');
 await shot(host,'returned-host');await shot(guest,'returned-guest');
 assert.deepEqual(report.pageErrors,[],'no uncaught JavaScript errors');pass('no uncaught JavaScript errors');report.status='passed';
}catch(e){report.status='failed';report.failure=e.stack;report.diagnostics=[];for(const p of[host,guest])report.diagnostics.push(await p.evaluate(()=>({info:window.DewSession?.info(),status:document.querySelector('.ucuca-status')?.textContent,input:document.querySelector('.ucuca-input')?.value,messages:(window.__roomMessages||[]).filter(m=>m.game==='ucuca').slice(-12)})).catch(()=>null));console.error(e);process.exitCode=1;await shot(host,'failure-host').catch(()=>{});await shot(guest,'failure-guest').catch(()=>{});}
finally{await browser.close();report.finished=new Date().toISOString();await writeFile(resolve(out,'room-switch-results.json'),JSON.stringify(report,null,2)+'\n');}
