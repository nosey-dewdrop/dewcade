// Normal browser play-through: canvas observation and real controls; no game state mutation.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
const require=createRequire(import.meta.url),{chromium}=require('../../vocalprint/node_modules/playwright-core');
const base=process.argv[2]||'http://127.0.0.1:18765',out=resolve(process.argv[3]||'evidence/quality/game-endings');await mkdir(out,{recursive:true});
const browser=await chromium.launch({executablePath:'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'});
const report={physicalDevice:false,method:'Normal simulation observed through canvas pixels and saved results; pointer/keyboard controls play to a collision, then rematch.',checks:[],errors:[]};
try{const page=await browser.newPage({viewport:{width:1280,height:900}});page.on('pageerror',e=>report.errors.push(e.message));
for(const id of ['boop','wiggle']){
 await page.goto(`${base}/play/${id}/?test=1`);await page.locator(`#${id}-start`).waitFor();
 const count=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('dewcade-results-v1')||'[]').length);
 await page.locator(`#${id}-start`).click();let before=await count(),direction=[1,0];const canvas=page.locator('#active-game canvas');
 for(let n=0;n<350&&await count()===before;n++){
 if(id==='boop'){
 const y=await canvas.evaluate(el=>{const d=el.getContext('2d').getImageData(0,0,720,420).data;for(let y=27;y<394;y++)for(let x=50;x<670;x++){const i=(y*720+x)*4;if(d[i]===255&&d[i+1]===244&&d[i+2]===209)return y;}return 210;});
 const box=await canvas.boundingBox();await page.mouse.move(box.x+box.width*.08,box.y+box.height*(y<210?.9:.1));await page.mouse.down();await page.mouse.up();await page.waitForTimeout(100);
 }else{
 const pixels=await canvas.evaluate(el=>{const d=el.getContext('2d').getImageData(0,0,el.width,el.height).data,body=[],head=[];for(let y=0;y<24;y++)for(let x=0;x<32;x++){let green=false,pink=false,eye=false;for(let py=2;py<18;py++)for(let px=2;px<18;px++){const i=((48+y*20+py)*el.width+48+x*20+px)*4;green ||=d[i]===167&&d[i+1]===189&&d[i+2]===131;pink ||=d[i]===231&&d[i+1]===148&&d[i+2]===156;eye ||=d[i]===255&&d[i+1]===241&&d[i+2]===206;}if(green)body.push([x,y]);if(pink&&eye)head.push([x,y]);}return {body,head:head[0]};});
 if(pixels.head&&pixels.body.length){const head=pixels.head,dirs=[[1,0,'ArrowRight'],[-1,0,'ArrowLeft'],[0,1,'ArrowDown'],[0,-1,'ArrowUp']].filter(q=>q[0]!==-direction[0]||q[1]!==-direction[1]);const dist=q=>Math.min(...pixels.body.map(p=>Math.abs((head[0]+q[0]+32)%32-p[0])+Math.abs((head[1]+q[1]+24)%24-p[1])));dirs.sort((a,b)=>dist(a)-dist(b));direction=dirs[0];await page.keyboard.press(direction[2]);}await page.waitForTimeout(190);
 }
 }
 assert(await count()>before,`${id} produces a genuine saved game-over result`);const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('dewcade-results-v1'))[0]);await page.waitForTimeout(350);await page.screenshot({path:resolve(out,`${id}-game-over.png`),fullPage:true});
 await page.locator(`#${id}-start`).click();await page.waitForTimeout(350);assert.match(await page.locator('.game-toolbar output').textContent(),/^0 /);assert.equal(await count(),before+1);await page.screenshot({path:resolve(out,`${id}-rematch.png`),fullPage:true});report.checks.push({game:id,endedScore:result.score,normalGameOver:true,rematch:true});
}
assert.deepEqual(report.errors,[]);
}catch(error){report.failure=error.message;throw error;}finally{await browser.close();await writeFile(resolve(out,'play-through.json'),JSON.stringify(report,null,2)+'\n');}
console.log(JSON.stringify(report,null,2));
