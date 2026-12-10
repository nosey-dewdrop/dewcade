// Host-authoritative rally: both players protect the same rally; versus is optional.
export function mount(container,{lang='en',onResult=()=>{},session=null}={}){
 const tr=lang==='tr', abort=new AbortController(), opt={signal:abort.signal};
 container.innerHTML=`<div class="game-heading"><h1>boop</h1><p>${tr?'İki raket, ortak bir ritim. Topu birlikte oyunda tut.':'Two paddles, one rhythm. Keep the rally alive together.'}</p></div><div class="game-toolbar"><label>${tr?'Mod':'Mode'} <select id="boop-mode"><option value="rally">${tr?'Ortak ralli':'Co-op rally'}</option><option value="versus">${tr?'Karşılıklı':'Versus'}</option></select></label><button id="boop-start">${tr?'Oyna':'Play'}</button><button id="boop-pause">${tr?'Duraklat':'Pause'}</button><output id="boop-score" aria-live="polite">0</output></div><canvas width="720" height="420" aria-label="boop" tabindex="0"></canvas><p class="game-help">${tr?'Yukarı / aşağı, W / S veya parmağını kaydır. Her beş vuruşta kapı daralır.':'Up / down, W / S, or drag. Every five returns, the gate narrows.'}</p>`;
 const cv=container.querySelector('canvas'),ctx=cv.getContext('2d'),score=container.querySelector('output'),mode=container.querySelector('select');
 const info=()=>session?.info()||{role:null,me:0,connected:false};const guest=()=>info().role==='guest'||info().role==='watch';const watching=()=>info().role==='watch';
 const typing=e=>e.target?.closest?.('input,textarea,select,[contenteditable="true"]');
 let s,f=0,last=0,paused=false,dead=false,sendAt=0,inputAt=0,keys=new Set();
 function reset(){s={x:360,y:210,vx:250,vy:100,p:[210,210],score:0,points:[0,0],lives:3,over:false,mode:mode.value,paused:false,time:0};}
 reset();
 function move(y){if(watching()||paused)return;y=Math.max(42,Math.min(378,y));if(guest()){s.p[1]=y;const now=performance.now();if(now-inputAt>=30){session.send({kind:'paddle',y});inputAt=now;}}else s.p[0]=y;}
 cv.addEventListener('pointerdown',e=>{cv.setPointerCapture(e.pointerId);move((e.clientY-cv.getBoundingClientRect().top)*420/cv.clientHeight);},opt);
 cv.addEventListener('pointermove',e=>{if(e.buttons||e.pointerType==='touch')move((e.clientY-cv.getBoundingClientRect().top)*420/cv.clientHeight);},opt);
 const key=e=>{if(typing(e)||watching())return;if(['ArrowUp','ArrowDown','w','s'].includes(e.key)){e.preventDefault();keys.add(e.key);}};
 window.addEventListener('keydown',key,opt);window.addEventListener('keyup',e=>keys.delete(e.key),opt);window.addEventListener('blur',()=>{keys.clear();if(!guest()){paused=true;s.paused=true;broadcast();}},opt);
 function valid(v){return v&&['x','y','vx','vy','score','lives','time'].every(k=>Number.isFinite(v[k]))&&Array.isArray(v.p)&&v.p.length===2&&v.p.every(Number.isFinite)&&Array.isArray(v.points)&&v.points.length===2&&v.points.every(Number.isFinite)&&['rally','versus'].includes(v.mode)&&typeof v.over==='boolean'&&typeof v.paused==='boolean';}
 function broadcast(){if(!guest())session?.send({kind:'state',state:s});}
 const off=session?.onData(({payload,player})=>{if(!payload||typeof payload!=='object')return;if(!guest()&&player===1&&payload.kind==='paddle'&&Number.isFinite(payload.y)&&!paused)s.p[1]=Math.max(42,Math.min(378,payload.y));if(!guest()&&payload.kind==='ready')broadcast();if(guest()&&payload.kind==='state'&&valid(payload.state)){s=payload.state;paused=s.paused;mode.value=s.mode;}});
 function start(){if(guest())return;reset();paused=false;broadcast();cv.focus();}
 container.querySelector('#boop-start').onclick=start;mode.onchange=start;mode.disabled=guest();container.querySelector('#boop-start').disabled=guest();
 container.querySelector('#boop-pause').disabled=guest();container.querySelector('#boop-pause').onclick=()=>{if(guest())return;paused=!paused;s.paused=paused;broadcast();container.querySelector('#boop-pause').textContent=paused?(tr?'Devam':'Resume'):(tr?'Duraklat':'Pause');};
 function finish(){s.over=true;broadcast();onResult({game:'boop',mode:s.mode,difficulty:'normal',score:s.score,result:s.points,players:info().connected?info().names:['you','bot']});}
 function tick(t){if(dead)return;f=requestAnimationFrame(tick);const dt=Math.min(.035,(t-last)/1000||0);last=t;if(document.hidden)return;
 if(!paused&&!s.over){const seat=guest()?1:0,delta=(keys.has('ArrowDown')||keys.has('s')?1:0)-(keys.has('ArrowUp')||keys.has('w')?1:0);if(delta)move(s.p[seat]+delta*330*dt);
 if(!guest()){
 if(!info().connected)s.p[1]+=Math.max(-230*dt,Math.min(230*dt,s.y-s.p[1]));
 s.time+=dt;const oldX=s.x;s.x+=s.vx*dt;s.y+=s.vy*dt;if(s.y<10||s.y>410){s.y=Math.max(10,Math.min(410,s.y));s.vy*=-1;}
 for(let i=0;i<2;i++){const x=i?676:44;if((i?s.vx>0:s.vx<0)&&(Math.abs(s.x-x)<13||(oldX-x)*(s.x-x)<=0)&&Math.abs(s.y-s.p[i])<49){s.x=x+(i?-14:14);s.vx=-Math.sign(s.vx)*Math.min(540,Math.abs(s.vx)+9);s.vy=(s.y-s.p[i])*7;s.score++;}}
 // A moving central gate adds shared timing beyond ordinary pong.
 const gap=Math.max(95,190-Math.floor(s.score/5)*12),center=210+Math.sin(s.time/2.1)*65;
 if((Math.abs(s.x-360)<9||(oldX-360)*(s.x-360)<0)&&Math.abs(s.y-center)>gap/2){s.x=360-Math.sign(s.vx)*10;s.vx*=-1;}
 if(s.x<0||s.x>720){s.points[s.x<0?1:0]++;s.lives--;if((s.mode==='rally'&&s.lives<=0)||(s.mode==='versus'&&Math.max(...s.points)>=5))finish();else{ const direction=s.x<0?1:-1;s.x=360;s.y=center;s.vx=direction*250;s.vy=100;}}
 }}
 // Continue sparse snapshots while paused/finished so late spectators also see the room state.
 if(!guest()&&t-sendAt>(paused||s.over?1000:70)){broadcast();sendAt=t;}
 ctx.fillStyle='#253d43';ctx.fillRect(0,0,720,420);ctx.fillStyle='#345158';for(let y=10;y<420;y+=24)ctx.fillRect(358,y,4,10);
 const gap=Math.max(95,190-Math.floor(s.score/5)*12),center=210+Math.sin(s.time/2.1)*65;ctx.fillStyle='#d9bc82';ctx.fillRect(355,0,10,center-gap/2);ctx.fillRect(355,center+gap/2,10,420);
 s.p.forEach((y,i)=>{ctx.fillStyle=i?'#a7bd83':'#e7949c';ctx.fillRect(i?676:36,y-40,8,80);});ctx.fillStyle='#fff1cf';ctx.fillRect(s.x-7,s.y-7,14,14);
 score.textContent=s.mode==='rally'?`${s.score} ${tr?'vuruş':'returns'} · ${s.lives} ${tr?'hak':'lives'}`:s.points.join(' : ');
 if(s.over||paused){ctx.fillStyle='#253d43dd';ctx.fillRect(120,160,480,100);ctx.fillStyle='#fff1cf';ctx.font='32px "Jersey 15", monospace';ctx.textAlign='center';ctx.fillText(s.over?(tr?'Bir ralli daha? Oyna’ya bas.':'Another rally? Press Play.'):(tr?'Duraklatıldı':'Paused'),360,220);}
 }if(guest())session?.send({kind:'ready'});f=requestAnimationFrame(tick);
 return{destroy(){dead=true;cancelAnimationFrame(f);abort.abort();off?.();container.replaceChildren();},pause(){keys.clear();if(!guest()){paused=true;s.paused=true;broadcast();}},resume(){if(!guest()){paused=false;s.paused=false;broadcast();}last=performance.now();}};
}
