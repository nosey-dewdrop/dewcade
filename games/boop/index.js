import { arena } from './art.mjs';
import { feedback, panel } from '../common/feedback.mjs';
// Host-authoritative rally: both players protect the same rally; versus is optional.
export function mount(container,{lang='en',onResult=()=>{},session=null}={}){
 let tr=lang==='tr';const abort=new AbortController(), opt={signal:abort.signal};
 container.innerHTML=`<div class="game-heading"><h1>boop</h1><p>${tr?'İki raket, ortak bir ritim. Topu birlikte oyunda tut.':'Two paddles, one rhythm. Keep the rally alive together.'}</p></div><div class="game-toolbar"><label><span class="mode-label">${tr?'Mod':'Mode'}</span> <select id="boop-mode"><option value="rally">${tr?'Ortak ralli':'Co-op rally'}</option><option value="versus">${tr?'Karşılıklı':'Versus'}</option></select></label><button id="boop-start">${tr?'Oyna':'Play'}</button><button id="boop-pause">${tr?'Duraklat':'Pause'}</button><output id="boop-score" aria-live="polite">0</output></div><canvas width="720" height="420" aria-label="boop" tabindex="0"></canvas><p class="game-help">${tr?'Yukarı / aşağı, W / S veya parmağını kaydır. Ortak rallide ritim kapısından geç; karşılıklı modda ilk 5 sayıyı al.':'Up / down, W / S, or drag. Find the rhythm through the co-op gate; race to five on the open versus court.'}</p>`;
 const cv=container.querySelector('canvas'),ctx=cv.getContext('2d'),score=container.querySelector('output'),mode=container.querySelector('select');
 const info=()=>session?.info()||{role:null,me:0,connected:false};const guest=()=>info().role==='guest'||info().role==='watch';const watching=()=>info().role==='watch';
 const typing=e=>e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
 let s,f=0,last=0,paused=false,dead=false,sendAt=0,inputAt=0,keys=new Set(),manualPaused=false,lifecyclePaused=false;
 const sound=feedback(container,tr,opt),particles=[],trail=[];let lastScore=0,lastLives=3,lastOver=false;
 function spark(x,y,color='#f3dfb0'){for(let i=0;i<10;i++)particles.push({x,y,vx:(Math.random()-.5)*160,vy:(Math.random()-.5)*160,life:.35,color});}

 function reset(){s={x:360,y:210,vx:250,vy:100,p:[210,210],score:0,points:[0,0],lives:3,over:false,mode:mode.value,paused:false,time:0,serve:.6};}
 reset();
 function move(y){if(watching()||paused)return;y=Math.max(42,Math.min(378,y));if(guest()){s.p[1]=y;const now=performance.now();if(now-inputAt>=30){session.send({kind:'paddle',y});inputAt=now;}}else s.p[0]=y;}
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);move((e.clientY-cv.getBoundingClientRect().top)*420/cv.clientHeight);},opt);
 cv.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')move((e.clientY-cv.getBoundingClientRect().top)*420/cv.clientHeight);},opt);
 const key=e=>{if(typing(e)||watching())return;if(['ArrowUp','ArrowDown','w','s'].includes(e.key)){e.preventDefault();keys.add(e.key);}};
 window.addEventListener('keydown',key,opt);window.addEventListener('keyup',e=>keys.delete(e.key),opt);window.addEventListener('blur',()=>keys.clear(),opt);
 function valid(v){return v&&['x','y','vx','vy','score','lives','time'].every(k=>Number.isFinite(v[k]))&&Array.isArray(v.p)&&v.p.length===2&&v.p.every(Number.isFinite)&&Array.isArray(v.points)&&v.points.length===2&&v.points.every(Number.isFinite)&&['rally','versus'].includes(v.mode)&&typeof v.over==='boolean'&&typeof v.paused==='boolean';}
 function broadcast(){if(!guest())session?.send({kind:'state',state:s});}
 const off=session?.onData(({payload,player})=>{if(!payload||typeof payload!=='object')return;if(!guest()&&player===1&&payload.kind==='paddle'&&Number.isFinite(payload.y)&&!paused)s.p[1]=Math.max(42,Math.min(378,payload.y));if(!guest()&&payload.kind==='ready')broadcast();if(guest()&&payload.kind==='state'&&valid(payload.state)){s=payload.state;paused=s.paused;mode.value=s.mode;}});
 function start(){if(guest())return;reset();manualPaused=false;lifecyclePaused=false;paused=false;particles.length=0;trail.length=0;lastScore=0;lastLives=3;lastOver=false;sound.play('start');broadcast();container.querySelector('#boop-pause').textContent=tr?'Duraklat':'Pause';cv.focus();}
 container.querySelector('#boop-start').onclick=start;mode.onchange=start;mode.disabled=guest();container.querySelector('#boop-start').disabled=guest();
 container.querySelector('#boop-pause').disabled=guest();container.querySelector('#boop-pause').onclick=()=>{if(guest())return;manualPaused=!manualPaused;paused=manualPaused||lifecyclePaused;s.paused=paused;broadcast();container.querySelector('#boop-pause').textContent=paused?(tr?'Devam':'Resume'):(tr?'Duraklat':'Pause');};
 function setLanguage(language){tr=language==='tr';container.querySelector('.game-heading p').textContent=tr?'İki raket, ortak bir ritim. Topu birlikte oyunda tut.':'Two paddles, one rhythm. Keep the rally alive together.';container.querySelector('.mode-label').textContent=tr?'Mod':'Mode';container.querySelector('option[value="rally"]').textContent=tr?'Ortak ralli':'Co-op rally';container.querySelector('option[value="versus"]').textContent=tr?'Karşılıklı':'Versus';container.querySelector('#boop-start').textContent=tr?'Oyna':'Play';container.querySelector('#boop-pause').textContent=paused?(tr?'Devam':'Resume'):(tr?'Duraklat':'Pause');container.querySelector('.game-help').textContent=tr?'Yukarı / aşağı, W / S veya parmağını kaydır. Ortak rallide ritim kapısından geç; karşılıklı modda ilk 5 sayıyı al.':'Up / down, W / S, or drag. Find the rhythm through the co-op gate; race to five on the open versus court.';}
 function finish(){s.over=true;broadcast();onResult({game:'boop',mode:s.mode,difficulty:'normal',score:s.score,result:s.points,players:info().connected?info().names:['you','bot']});}
 function tick(t){if(dead)return;f=requestAnimationFrame(tick);const dt=Math.min(.035,(t-last)/1000||0);last=t;if(document.hidden)return;
 if(!paused&&!s.over){const seat=guest()?1:0,delta=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);if(delta)move(s.p[seat]+delta*330*dt);
 if(!guest()){
 if(!info().connected)s.p[1]+=Math.max(-230*dt,Math.min(230*dt,s.y-s.p[1]));
 s.time+=dt;if(s.serve>0){s.serve=Math.max(0,s.serve-dt);}else{const oldX=s.x;s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.y<34||s.y>386){s.y=Math.max(34,Math.min(386,s.y));s.vy*=-1;spark(s.x,s.y,'#a7bd83');sound.play('wall');}
 for(let i=0;i<2;i++){const x=i?676:44;if((i?s.vx>0:s.vx<0)&&(Math.abs(s.x-x)<13||(oldX-x)*(s.x-x)<=0)&&Math.abs(s.y-s.p[i])<49){s.x=x+(i?-14:14);s.vx=-Math.sign(s.vx)*Math.min(s.mode==='rally'?460:520,Math.abs(s.vx)+7);s.vy=(s.y-s.p[i])*7;s.score++;}}
 // A moving central gate adds shared timing beyond ordinary pong.
 const gap=Math.max(130,240-Math.floor(s.score/5)*10),center=210+Math.sin(s.time/2.8)*48;
 if(s.mode==='rally'&&(Math.abs(s.x-360)<9||(oldX-360)*(s.x-360)<0)&&Math.abs(s.y-center)>gap/2){s.x=360-Math.sign(s.vx)*10;s.vx*=-1;}
 if(s.x<0||s.x>720){s.points[s.x<0?1:0]++;s.lives--;if((s.mode==='rally'&&s.lives<=0)||(s.mode==='versus'&&Math.max(...s.points)>=5))finish();else{ const direction=s.x<0?1:-1;s.x=360;s.y=center;s.vx=direction*250;s.vy=100;s.serve=.8;}}
 }
 }}
 // Continue sparse snapshots while paused/finished so late spectators also see the room state.
 if(!guest()&&t-sendAt>(paused||s.over?1000:70)){broadcast();sendAt=t;}
 if(s.score>lastScore){spark(s.x,s.y);sound.play(s.score%5===0?'bloom':'hit');}if(s.lives<lastLives){spark(360,210,'#c87578');sound.play('miss');}if(s.over&&!lastOver)sound.play('end');lastScore=s.score;lastLives=s.lives;lastOver=s.over;
 if(!paused&&!s.over){trail.push([s.x,s.y]);if(trail.length>12)trail.shift();}for(let i=particles.length-1;i>=0;i--){const p=particles[i];p.x+=p.vx*dt;p.y+=p.vy*dt;p.life-=dt;if(p.life<=0)particles.splice(i,1);}
 arena(ctx,s,particles,trail,tr);
 const scoreText=s.mode==='rally'?`${s.score} ${tr?'vuruş':'returns'} · ${s.lives} ${tr?'hak':'lives'} · ${tr?'ritim':'rhythm'} ${1+Math.floor(s.score/5)}`:s.points.join(' : ');if(score.textContent!==scoreText)score.textContent=scoreText;
 const stateLabel='boop — '+(s.over?(tr?'oyun bitti':'game over'):paused?(tr?'duraklatıldı':'paused'):(tr?'oynanıyor':'playing'));if(cv.getAttribute('aria-label')!==stateLabel)cv.setAttribute('aria-label',stateLabel);
 if(s.over||paused)panel(ctx,135,158,450,104,s.over?(s.mode==='rally'?`${s.score} ${tr?'ortak vuruş':'shared returns'}`:`${s.points[0]} : ${s.points[1]}`):(tr?'Küçük bir mola':'A little breather'),s.over?(tr?'Yeni bir ritim için Oyna’ya bas.':'Press Play to find another rhythm.'):(tr?'Hazır olunca devam et.':'Resume whenever you’re ready.'));
 }if(guest())session?.send({kind:'ready'});f=requestAnimationFrame(tick);
 return{setLanguage,destroy(){dead=true;cancelAnimationFrame(f);sound.destroy();abort.abort();off?.();container.replaceChildren();},pause(){keys.clear();if(!guest()){lifecyclePaused=true;paused=true;s.paused=true;broadcast();}},resume(){if(!guest()){lifecyclePaused=false;paused=manualPaused;s.paused=paused;broadcast();}last=performance.now();}};
}
