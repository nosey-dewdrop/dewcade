// Single Chromium process, sequential cold contexts. CDP lab measurements, not field/device data.
import {createRequire} from 'node:module';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {gzipSync} from 'node:zlib';
const here=dirname(fileURLToPath(import.meta.url)),root=resolve(here,'..'),require=createRequire(import.meta.url);
let chromium;try{({chromium}=require('playwright-core'));}catch{({chromium}=require(resolve(here,'../../vocalprint/node_modules/playwright-core')));}
const base=new URL(process.argv[2]||'http://127.0.0.1:18765'),out=resolve(process.argv[3]||'evidence/v0/performance.json');
const report={started:new Date().toISOString(),base:base.href,physicalDevice:false,fieldData:false,cpuSlowdown:4,network:{latencyMs:40,downloadBitsPerSecond:10000000,uploadBitsPerSecond:2000000},notes:['Fresh browser context and disabled HTTP cache per route; desktop 1280×900.','Local server may serve uncompressed files. Observed network transfer and offline gzip estimates are separate.','RAF sampling measures browser scheduler cadence and instrumented callbacks, not physical display frames.','Persistent room heartbeat/live-score polling are intentional session services; total timers are not expected to be zero.','No Lighthouse/INP/LCP claims; one lab sample per route.'],routes:[],lifecycle:[],errors:[]};
function probe(){
 const original={raf:requestAnimationFrame.bind(window),cancel:cancelAnimationFrame.bind(window),timeout:setTimeout.bind(window),clearTimeout:clearTimeout.bind(window),interval:setInterval.bind(window),clearInterval:clearInterval.bind(window)};
 const rafs=new Map(),timers=new Map(),counts={};
 function owner(){const stack=new Error().stack||'';for(const g of ['boop','wiggle','ucuca'])if(stack.includes('/games/'+g+'/'))return g;if(/https?:\/\/[^/]+\/app\.js:/.test(stack))return 'bitbybit';return 'shared';}
 window.requestAnimationFrame=callback=>{const source=owner();let id;id=original.raf(time=>{rafs.delete(id);counts[source]=(counts[source]||0)+1;callback(time);});rafs.set(id,source);return id;};
 window.cancelAnimationFrame=id=>{rafs.delete(id);original.cancel(id);};
 window.setTimeout=(callback,delay,...args)=>{if(typeof callback!=='function')return original.timeout(callback,delay,...args);const source=owner();let id;id=original.timeout(()=>{timers.delete(id);callback(...args);},delay);timers.set(id,{kind:'timeout',delay:Number(delay)||0,owner:source});return id;};
 window.clearTimeout=id=>{timers.delete(id);original.clearTimeout(id);};
 window.setInterval=(callback,delay,...args)=>{const id=original.interval(callback,delay,...args);timers.set(id,{kind:'interval',delay:Number(delay)||0,owner:owner()});return id;};
 window.clearInterval=id=>{timers.delete(id);original.clearInterval(id);};
 window.__perfProbe={snapshot:()=>({pendingRAF:[...rafs.values()],timers:[...timers.values()],callbacks:{...counts},heapBytes:performance.memory?.usedJSHeapSize??null}),sample:duration=>new Promise(resolve=>{let first,last;const intervals=[],before={...counts};function sample(t){if(first===undefined)first=t;if(last!==undefined)intervals.push(t-last);last=t;if(t-first<duration){original.raf(sample);return;}const elapsed=t-first,sorted=[...intervals].sort((a,b)=>a-b);resolve({elapsedMs:elapsed,frames:intervals.length,averageFPS:intervals.length*1000/elapsed,p95IntervalMs:sorted[Math.floor(sorted.length*.95)],over33ms:intervals.filter(x=>x>33.4).length,gameCallbackFPS:Object.fromEntries(Object.entries(counts).map(([owner,n])=>[owner,(n-(before[owner]||0))*1000/elapsed]))});}original.raf(sample);})};
}
const browser=await chromium.launch({executablePath:process.env.CHROME||'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});report.browserVersion=browser.version();
function url(path){const u=new URL(path,base);u.searchParams.set('test','1');if(process.env.RELAY)u.searchParams.set('relay',process.env.RELAY);return u.href;}
async function ready(page,id){if(id==='world'){await page.locator('#machine-links a').first().waitFor();return;}if(id==='bitbybit'){await page.locator('#solo').waitFor();await page.locator('#solo').click();await page.locator('#game:not([hidden])').waitFor();return;}if(id==='ucuca'){await page.locator('.ucuca-input').waitFor();await page.waitForFunction(()=>!document.querySelector('.ucuca-add')?.disabled);return;}await page.locator('#'+id+'-start').waitFor();await page.locator('#'+id+'-start').click();}
async function resources(requests){const rows=[];for(const raw of new Set(requests)){const u=new URL(raw);if(u.origin!==base.origin)continue;const path=decodeURIComponent(u.pathname);if(!/\.(?:m?js|txt|json)$/.test(path)||path.startsWith('/api/'))continue;try{const data=await readFile(resolve(root,'.'+path));rows.push({path,kind:path.endsWith('.js')||path.endsWith('.mjs')?'javascript':'data',rawBytes:data.length,gzipBytes:gzipSync(data,{level:9}).length});}catch{}}
 return {files:rows,javascriptGzipBytes:rows.filter(r=>r.kind==='javascript').reduce((s,r)=>s+r.gzipBytes,0),dataGzipBytes:rows.filter(r=>r.kind==='data').reduce((s,r)=>s+r.gzipBytes,0)};
}
try{
 for(const route of [{id:'world',path:'/'},{id:'bitbybit',path:'/play/bitbybit/'},{id:'ucuca',path:'/play/ucuca/',lang:'en'},{id:'ucuca',path:'/play/ucuca/',lang:'tr'},{id:'boop',path:'/play/boop/'},{id:'wiggle',path:'/play/wiggle/'}]){
  const context=await browser.newContext({viewport:{width:1280,height:900}});await context.addInitScript(probe);if(route.lang)await context.addInitScript(lang=>localStorage.setItem('dewcade-lang',lang),route.lang);
  const page=await context.newPage();page.setDefaultTimeout(25000);page.on('pageerror',e=>report.errors.push({route:route.id,message:e.message}));
  const requests=[];page.on('request',r=>requests.push(r.url()));const cdp=await context.newCDPSession(page);await cdp.send('Network.enable');await cdp.send('Network.setCacheDisabled',{cacheDisabled:true});await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});await cdp.send('Network.emulateNetworkConditions',{offline:false,latency:40,downloadThroughput:10000000/8,uploadThroughput:2000000/8,connectionType:'wifi'});
  const start=Date.now();await page.goto(url(route.path),{waitUntil:'domcontentloaded'});await ready(page,route.id);const controlReadyMs=Date.now()-start;
  if(route.id==='ucuca'){const word=await page.evaluate(async()=>{const language=document.querySelector('.ucuca-languages [aria-pressed=true]').textContent;const data=await(await import('/games/ucuca/core/'+language+'.mjs')).load();const start=document.querySelector('.ucuca-required').textContent;return data.KELIMELER.split('\n').find(w=>w.startsWith(start)&&w!==document.querySelector('.ucuca-chain li').textContent);});await page.locator('.ucuca-input').fill(word);await page.locator('.ucuca-add').click();await page.waitForFunction(()=>document.querySelectorAll('.ucuca-chain li').length===2);}
  else if(route.id==='bitbybit'){await page.waitForFunction(()=>window.__idkname.view()?.players[0].piece);const locks=await page.evaluate(()=>window.__idkname.view().players[0].locks);await page.keyboard.press('Space');await page.waitForFunction(n=>window.__idkname.view().players[0].locks>n,locks);}
  else if(route.id==='boop'||route.id==='wiggle'){
   const minY=()=>{const cv=document.querySelector('#active-game canvas'),d=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data;let y=cv.height;for(let i=0;i<d.length;i+=4)if(d[i]===231&&d[i+1]===148&&d[i+2]===156)y=Math.min(y,Math.floor(i/4/cv.width));return y;};
   await page.waitForTimeout(40);const before=await page.evaluate(minY);
   if(route.id==='boop'){await page.keyboard.down('ArrowDown');await page.waitForTimeout(150);await page.keyboard.up('ArrowDown');}else{await page.keyboard.press('ArrowUp');await page.waitForTimeout(250);}
   const after=await page.evaluate(minY);if(route.id==='boop'?after<=before:after>=before)throw Error(route.id+': input movement not observed');
  }
  const firstActionMs=Date.now()-start;const transfer=await page.evaluate(()=>performance.getEntriesByType('resource').map(r=>({name:r.name,transferSize:r.transferSize,encodedBodySize:r.encodedBodySize,decodedBodySize:r.decodedBodySize})));
  const frames=await page.evaluate(()=>window.__perfProbe.sample(5000));const lifecycle=await page.evaluate(()=>window.__perfProbe.snapshot());const sizes=await resources(requests);
  const row={...route,controlReadyMs,firstActionMs,actionVerified:route.id==='world'?'actionable room links visible':route.id==='ucuca'?'valid dictionary word appended':route.id==='bitbybit'?'player piece locked':'canvas player pixels moved after input',firstActionUnder5Seconds:firstActionMs<5000,...sizes,javascriptUnder200KB:sizes.javascriptGzipBytes<=200000,totalJsAndDataUnder200KB:sizes.javascriptGzipBytes+sizes.dataGzipBytes<=200000,observedResourceTransferBytes:transfer.reduce((s,r)=>s+r.transferSize,0),transfer,frames,lifecycle};report.routes.push(row);console.log(route.id,route.lang||'',firstActionMs+'ms',Math.round(frames.averageFPS)+' RAF fps',sizes.javascriptGzipBytes+' JS gzip',sizes.dataGzipBytes+' data gzip');await context.close();
 }
 const context=await browser.newContext({viewport:{width:1280,height:900}});await context.addInitScript(probe);const page=await context.newPage();page.setDefaultTimeout(20000);await page.goto(url('/play/bitbybit/'));await ready(page,'bitbybit');await page.waitForTimeout(1000);
 for(let cycle=0;cycle<3;cycle++)for(const game of ['boop','ucuca','wiggle','bitbybit']){
  await page.locator('#game-switch').selectOption(game);if(game==='bitbybit')await page.locator('#game:not([hidden])').waitFor();else await ready(page,game);await page.waitForTimeout(900);
  const snapshot=await page.evaluate(()=>window.__perfProbe.snapshot());const engineOwners=[...new Set([...snapshot.pendingRAF.filter(owner=>owner!=='shared'),...snapshot.timers.filter(timer=>timer.owner==='bitbybit'&&[16,40].includes(timer.delay)).map(timer=>timer.owner)])];
  report.lifecycle.push({cycle,game,...snapshot,activeEngineOwners:engineOwners,atMostOneEngineOwner:engineOwners.length<=1,expectedOwner:game==='ucuca'?engineOwners.length===0:engineOwners.length===1&&engineOwners.every(owner=>owner===game)});
 }
 await page.locator('#back-world').click();await page.waitForTimeout(1000);report.worldAfterSwitching=await page.evaluate(()=>window.__perfProbe.snapshot());await context.close();
}catch(error){report.errors.push({fatal:true,message:error.stack});process.exitCode=1;}finally{await browser.close();report.finished=new Date().toISOString();await mkdir(dirname(out),{recursive:true});await writeFile(out,JSON.stringify(report,null,2));console.log('Evidence:',out);}
