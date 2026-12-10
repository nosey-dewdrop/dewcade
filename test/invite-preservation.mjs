// Invitation from a running word chain, late joining, spectator and history regression.
import assert from 'node:assert/strict';
import {createRequire}from'node:module';
import {mkdir,writeFile}from'node:fs/promises';
import {resolve,dirname}from'node:path';
import {fileURLToPath}from'node:url';
const here=dirname(fileURLToPath(import.meta.url)),require=createRequire(import.meta.url);
let chromium;try{({chromium}=require('playwright-core'));}catch{({chromium}=require(resolve(here,'../../vocalprint/node_modules/playwright-core')));}
let jsQR;try{jsQR=require('jsqr');}catch{jsQR=require('/tmp/dewcade-qa/node_modules/jsqr');}
const base=process.argv[2]||'http://127.0.0.1:18765',out=resolve(process.argv[3]||resolve(here,'../evidence/v0'));await mkdir(out,{recursive:true});
const report={started:new Date().toISOString(),base,checks:[],pageErrors:[],screenshots:[],fakeDevice:true};
const browser=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const host=await(await browser.newContext({viewport:{width:1440,height:1000}})).newPage();
const guest=await(await browser.newContext({viewport:{width:390,height:844},isMobile:true,hasTouch:true,deviceScaleFactor:2})).newPage();
const watcher=await(await browser.newContext({viewport:{width:1100,height:850}})).newPage();
for(const page of[host,guest,watcher]){page.setDefaultTimeout(15000);page.on('pageerror',e=>report.pageErrors.push(e.message));}
function pass(s){report.checks.push(s);console.log('PASS',s);}
async function shot(page,name){const path=resolve(out,`invite-${name}.png`);await page.screenshot({path,fullPage:true});report.screenshots.push(path);}
async function startUcuca(page,mode='free'){const card=page.locator('.ucuca-game .px-overlay');try{await card.locator('.px-mode').first().waitFor({timeout:8000});}catch{return;}await card.locator(`.px-mode[data-mode="${mode}"]`).click();await card.locator('.px-actions .primary').click();await page.waitForFunction(()=>!document.querySelector('.ucuca-game .px-overlay:not([hidden])'));}
async function addWord(page){await page.waitForFunction(()=>document.querySelector('.ucuca-add')&&!document.querySelector('.ucuca-add').disabled);const w=await page.evaluate(async()=>{const l=document.querySelector('.ucuca-game').dataset.words;const{KELIMELER}=await (await import(`/games/ucuca/core/${l}.mjs`)).load();const letter=document.querySelector('.ucuca-required').textContent,used=[...document.querySelectorAll('.ucuca-chain li')].map(e=>e.textContent);return KELIMELER.split('\n').find(w=>w.length>=2&&w.startsWith(letter)&&!used.includes(w));});assert(w);await page.locator('.ucuca-input').fill(w);await page.locator('.ucuca-add').click();await page.waitForFunction(w=>[...document.querySelectorAll('.ucuca-chain li')].some(e=>e.textContent===w),w);return w;}
try{
 const u=new URL('/play/ucuca/',base);u.searchParams.set('test','1');if(process.env.RELAY)u.searchParams.set('relay',process.env.RELAY);await host.goto(u.href);
 await startUcuca(host,'free');await addWord(host);await addWord(host);const before=await host.locator('.ucuca-chain').textContent();
 assert.equal(await host.evaluate(()=>!!window.DewSession),false,'direct ucuca has not loaded room engine');
 await host.locator('#invite-button').click();await host.locator('#invite-dialog[open]').waitFor();
 const link=await host.locator('#invite-dialog input').inputValue();assert(new URL(link).searchParams.get('room'));assert.equal(new URL(link).pathname,'/play/ucuca/','invitation opens the game the room is playing');report.inviteLink=link;
 assert.equal(await host.locator('.ucuca-chain').textContent(),before,'opening a room preserves chain');assert.equal(await host.evaluate(()=>window.DewSession.info().game),'ucuca');
 const pixels=await host.locator('#invite-dialog canvas').evaluate(c=>({width:c.width,height:c.height,data:Array.from(c.getContext('2d').getImageData(0,0,c.width,c.height).data)}));
 const decoded=jsQR(Uint8ClampedArray.from(pixels.data),pixels.width,pixels.height);assert(decoded,'invitation QR decodes from canvas pixels');assert.equal(decoded.data,link,'QR matches invitation link');
 pass('invite creates room from ucuca without losing chain and QR decodes to invitation');await shot(host,'dialog');await host.locator('#invite-dialog button').last().click();
 await guest.goto(link);await guest.locator('#join-name').fill('chain-guest');await guest.locator('#join-go').click();await guest.locator('.ucuca-input').waitFor();await guest.waitForFunction(expected=>document.querySelector('.ucuca-chain').textContent===expected,before);
 const code=await host.evaluate(()=>window.DewSession.info().code);assert.equal(await guest.evaluate(()=>window.DewSession.info().code),code);pass('invitation joins current ucuca with existing chain');
 const word=await addWord(guest);await host.waitForFunction(w=>[...document.querySelectorAll('.ucuca-chain li')].some(e=>e.textContent===w),word);const joined=await host.locator('.ucuca-chain').textContent();assert.equal(await guest.locator('.ucuca-chain').textContent(),joined);pass('new guest can extend preserved chain');
 await watcher.goto(link);await watcher.locator('#join-name').fill('late-watcher');await watcher.locator('#join-go').click();await watcher.locator('.ucuca-input').waitFor();await watcher.waitForFunction(expected=>document.querySelector('.ucuca-chain').textContent===expected,joined);
 assert.equal(await watcher.evaluate(()=>window.DewSession.info().role),'watch');assert(await watcher.locator('.ucuca-input').isDisabled());assert(await watcher.locator('.ucuca-add').isDisabled());assert(await watcher.locator('#game-switch').isDisabled());pass('late spectator receives complete current chain and cannot play/switch');
 await shot(host,'host-chain');await shot(guest,'guest-chain');await shot(watcher,'spectator-chain');
 await host.locator('#game-switch').click();await host.locator('#game-menu [data-pick="boop"]').click();for(const p of[host,guest,watcher])await p.locator('#boop-start').waitFor();
 await host.locator('#game-switch').click();await host.locator('#game-menu [data-pick="wiggle"]').click();for(const p of[host,guest,watcher])await p.locator('#wiggle-start').waitFor();
 const h=await host.evaluate(()=>history.length);await host.goBack();for(const p of[host,guest,watcher])await p.locator('#boop-start').waitFor();
 assert.equal(new URL(host.url()).pathname,'/play/boop/');assert.equal(await host.evaluate(()=>history.length),h,'back must not append history');
 await host.goBack();for(const p of[host,guest,watcher])await p.locator('.ucuca-input').waitFor();for(const p of[host,guest,watcher])await p.waitForFunction(expected=>document.querySelector('.ucuca-chain').textContent===expected,joined);
 assert.equal(new URL(host.url()).pathname,'/play/ucuca/');assert.equal(await host.evaluate(()=>history.length),h);assert.equal(await guest.locator('.ucuca-chain').textContent(),joined);assert.equal(await watcher.locator('.ucuca-chain').textContent(),joined);pass('browser back returns through games without history trap, retaining room and word chain');
 assert.deepEqual(report.pageErrors,[]);pass('no uncaught JavaScript errors');report.status='passed';
}catch(e){report.status='failed';report.failure=e.stack;console.error(e);process.exitCode=1;await shot(host,'failure-host').catch(()=>{});await shot(guest,'failure-guest').catch(()=>{});await shot(watcher,'failure-watcher').catch(()=>{});}
finally{await browser.close();report.finished=new Date().toISOString();await writeFile(resolve(out,'invite-preservation-results.json'),JSON.stringify(report,null,2)+'\n');}
