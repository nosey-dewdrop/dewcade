import { garden } from './art.mjs';
import { feedback, panel } from '../common/feedback.mjs';
// Two gardeners can share food and grow in the same garden. Paths are solid.
export function mount(container,{lang='en',onResult=()=>{},session=null}={}){
 const tr=lang==='tr',abort=new AbortController(),opt={signal:abort.signal};
 container.innerHTML=`<div class="game-heading"><h1>wiggle</h1><p>${tr?'Bir bahçe, iki küçük yol. Her lokma birlikte büyütür.':'One garden, two little trails. Every bite helps you grow together.'}</p></div><div class="game-toolbar"><button id="wiggle-start">${tr?'Yeniden oyna':'Play again'}</button><button id="wiggle-pause">${tr?'Duraklat':'Pause'}</button><output aria-live="polite">0</output></div><canvas width="736" height="576" tabindex="0" aria-label="wiggle"></canvas><div class="direction-pad"><button data-d="0,-1" aria-label="${tr?'Yukarı':'Up'}">↑</button><button data-d="-1,0" aria-label="${tr?'Sol':'Left'}">←</button><button data-d="0,1" aria-label="${tr?'Aşağı':'Down'}">↓</button><button data-d="1,0" aria-label="${tr?'Sağ':'Right'}">→</button></div><p class="game-help">${tr?'Ok tuşları / WASD veya kaydır / yön düğmeleri. Kenardan dolaş, kuyruklara çarpma. Her 4 lokmada bahçe yeniden filizlenir.':'Arrows / WASD or swipe / direction buttons. Wrap around the edges, avoid the trails. Every 4 bites, the garden blooms again.'}</p>`;
 const cv=container.querySelector('canvas'),c=cv.getContext('2d'),out=container.querySelector('output');const info=()=>session?.info()||{role:null,me:0,connected:false};const guest=()=>info().role==='guest'||info().role==='watch';const watching=()=>info().role==='watch';
 const typing=e=>e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
 let s,f,last=0,clock=0,paused=false,dead=false,sendAt=0,queued=[false,false];
 const sound=feedback(container,tr,opt),particles=[];let growth=0,lastScore=0,lastOver=false;
 function bloom(x,y){for(let i=0;i<14;i++)particles.push({x:x*20+10,y:y*20+10,vx:(Math.random()-.5)*90,vy:-20-Math.random()*70,life:.65,color:i%2?'#f3dfb0':'#c87578'});}

 const occupied=(x,y)=>s.snakes.some(a=>a.body.some(p=>p[0]===x&&p[1]===y));
 function food(){const spaces=[];for(let y=0;y<24;y++)for(let x=0;x<32;x++)if(!occupied(x,y)&&!s.food.some(p=>p[0]===x&&p[1]===y))spaces.push([x,y]);return spaces[Math.floor(Math.random()*spaces.length)]||null;}
 function reset(){s={snakes:[{body:[[8,12],[7,12],[6,12]],d:[1,0]},{body:[[24,12],[25,12],[26,12]],d:[-1,0]}],food:[],score:0,over:false,paused:false};refill();queued=[false,false];clock=0;paused=false;}
 function refill(){while(s.food.length<2){const p=food();if(!p)break;s.food.push(p);}}
 reset();
 function dir(d,seat=guest()?1:0){if(watching()||paused)return;if(guest()){session.send({kind:'direction',d});return;}const old=s.snakes[seat].d;if(!queued[seat]&&old[0]!==-d[0]&&old[1]!==-d[1]){s.snakes[seat].d=d;queued[seat]=true;}}
 const map={ArrowUp:[0,-1],w:[0,-1],ArrowDown:[0,1],s:[0,1],ArrowLeft:[-1,0],a:[-1,0],ArrowRight:[1,0],d:[1,0]};
 window.addEventListener('keydown',e=>{if(typing(e)||watching())return;if(map[e.key]){e.preventDefault();dir(map[e.key]);}},opt);
 container.querySelectorAll('[data-d]').forEach(b=>b.addEventListener('pointerdown',e=>{e.preventDefault();dir(b.dataset.d.split(',').map(Number));},opt));
 let touchStart=null;cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);touchStart=[e.clientX,e.clientY];},opt);cv.addEventListener('pointermove',e=>{if(!touchStart)return;const dx=e.clientX-touchStart[0],dy=e.clientY-touchStart[1];if(Math.max(Math.abs(dx),Math.abs(dy))<18)return;dir(Math.abs(dx)>Math.abs(dy)?[Math.sign(dx),0]:[0,Math.sign(dy)]);touchStart=[e.clientX,e.clientY];},opt);cv.addEventListener('pointerup',()=>{touchStart=null;},opt);cv.addEventListener('pointercancel',()=>{touchStart=null;},opt);
 const point=p=>Array.isArray(p)&&p.length===2&&Number.isInteger(p[0])&&Number.isInteger(p[1])&&p[0]>=0&&p[0]<32&&p[1]>=0&&p[1]<24;
 function valid(v){return v&&Array.isArray(v.snakes)&&v.snakes.length===2&&v.snakes.every(a=>a&&Array.isArray(a.body)&&a.body.length>0&&a.body.length<=768&&a.body.every(point)&&Array.isArray(a.d)&&a.d.length===2&&a.d.every(Number.isInteger)&&Math.abs(a.d[0])+Math.abs(a.d[1])===1)&&Array.isArray(v.food)&&v.food.length<=2&&v.food.every(point)&&Number.isFinite(v.score)&&typeof v.over==='boolean'&&typeof v.paused==='boolean';}
 function broadcast(){if(!guest())session?.send({kind:'state',state:s});}
 const off=session?.onData(({payload,player})=>{if(!payload)return;if(!guest()&&payload.kind==='ready')broadcast();if(!guest()&&player===1&&payload.kind==='direction'&&Array.isArray(payload.d)&&payload.d.length===2&&payload.d.every(Number.isInteger)&&Math.abs(payload.d[0])+Math.abs(payload.d[1])===1)dir(payload.d,1);if(guest()&&payload.kind==='state'&&valid(payload.state)){s=payload.state;paused=s.paused;}});
 container.querySelector('#wiggle-start').onclick=()=>{if(!guest()){reset();lastScore=0;lastOver=false;growth=0;particles.length=0;sound.play('start');broadcast();container.querySelector('#wiggle-pause').textContent=tr?'Duraklat':'Pause';cv.focus();}};container.querySelector('#wiggle-start').disabled=guest();
 container.querySelector('#wiggle-pause').disabled=guest();container.querySelector('#wiggle-pause').onclick=()=>{if(guest())return;paused=!paused;s.paused=paused;broadcast();container.querySelector('#wiggle-pause').textContent=paused?(tr?'Devam':'Resume'):(tr?'Duraklat':'Pause');};
 function step(){
 if(!info().connected){const a=s.snakes[1],head=a.body[0],target=s.food[0];if(!target)return;const choices=[[1,0],[-1,0],[0,1],[0,-1]].filter(d=>!(d[0]===-a.d[0]&&d[1]===-a.d[1]));choices.sort((a,b)=>Math.abs(head[0]+a[0]-target[0])+Math.abs(head[1]+a[1]-target[1])-Math.abs(head[0]+b[0]-target[0])-Math.abs(head[1]+b[1]-target[1]));const d=choices.find(d=>!occupied((head[0]+d[0]+32)%32,(head[1]+d[1]+24)%24));if(d)a.d=d;}
 const next=s.snakes.map(a=>[(a.body[0][0]+a.d[0]+32)%32,(a.body[0][1]+a.d[1]+24)%24]);
 if(next.some(p=>occupied(...p))||(next[0][0]===next[1][0]&&next[0][1]===next[1][1])){s.over=true;broadcast();onResult({game:'wiggle',mode:'garden',difficulty:'normal',score:s.score,players:info().connected?info().names:['you','bot'],result:'finished'});return;}
 const before=s.score;
 // Move both heads first; new food must never land under the other incoming head.
 next.forEach((p,i)=>{s.snakes[i].body.unshift(p);const n=s.food.findIndex(q=>q[0]===p[0]&&q[1]===p[1]);if(n>=0){bloom(...p);s.score++;s.food.splice(n,1);}else s.snakes[i].body.pop();});
 if(Math.floor(before/4)!==Math.floor(s.score/4))s.food=[];refill();
 if(!s.food.length){s.over=true;broadcast();onResult({game:'wiggle',mode:'garden',difficulty:'normal',score:s.score,players:info().connected?info().names:['you','bot'],result:'garden-full'});}queued=[false,false];
 }
 function frame(t){if(dead)return;f=requestAnimationFrame(frame);const dt=Math.min(100,t-last);last=t;if(document.hidden)return;if(!paused&&!s.over&&!guest()){clock+=dt;if(clock>=Math.max(90,180-s.score*2)){clock=0;step();broadcast();sendAt=t;}}if(!guest()&&(paused||s.over)&&t-sendAt>1000){broadcast();sendAt=t;}
 if(s.score>lastScore){sound.play(Math.floor(s.score/4)>Math.floor(lastScore/4)?'bloom':'eat');if(Math.floor(s.score/4)>Math.floor(lastScore/4))growth=2;}if(s.over&&!lastOver)sound.play('end');lastScore=s.score;lastOver=s.over;
 const seconds=dt/1000;growth=Math.max(0,growth-seconds);for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*seconds;p.y+=p.vy*seconds;p.vy+=100*seconds;p.life-=seconds;if(p.life<=0)particles.splice(i,1);}
 garden(c,s,t,particles,growth,tr);out.textContent=`${s.score} ${tr?'lokma':'bites'} · ${tr?'bahçe':'garden'} ${1+Math.floor(s.score/4)}`;
 if(s.over||paused)panel(c,148,232,440,110,s.over?`${s.score} ${tr?'lokma, birlikte':'bites, together'}`:(tr?'Bahçede küçük bir mola':'A garden breather'),s.over?(tr?'Yeni bir bahçe için yeniden oyna.':'Play again to grow a fresh garden.'):(tr?'Hazır olunca devam et.':'Resume whenever you’re ready.'));
 }if(guest())session?.send({kind:'ready'});f=requestAnimationFrame(frame);
 return{destroy(){dead=true;cancelAnimationFrame(f);sound.destroy();abort.abort();off?.();container.replaceChildren();},pause(){if(!guest()){paused=true;s.paused=true;broadcast();}},resume(){if(!guest()){paused=false;s.paused=false;broadcast();}last=performance.now();}};
}
