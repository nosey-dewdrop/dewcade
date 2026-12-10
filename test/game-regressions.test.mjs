// Real module simulations with a minimal DOM/RAF harness. Browser layout remains separate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
// ---- wiggle: real module (relative imports), a tiny DOM with descendant selectors and a fake RAF clock.
const wiggle = await import(new URL('../games/wiggle/index.js', import.meta.url));
const W = await import(new URL('../games/wiggle/sim.js', import.meta.url));
function wiggleHarness(role='host',{initialState=null,connected=true}={}) {
  const ctx2d=new Proxy({}, {get:(o,k)=>k in o?o[k]:(()=>{}),set:(o,k,v)=>{o[k]=v;return true;}});
  const winListeners={}, frames=new Map(), sent=[], results=[];let sequence=0,receive=null,time=0;
  class El {
    constructor(tag){this.tagName=String(tag).toUpperCase();this.nodeType=1;this.children=[];this.parentNode=null;this.attrs={};this.cls=new Set();this.ls={};this.hidden=false;this.disabled=false;this.own='';this.width=300;this.height=150;this.clientWidth=800;this.clientHeight=450;
      this.style={setProperty(k,v){this[k]=v;}};const c=this.cls;this.classList={add:(...a)=>a.forEach(x=>c.add(x)),remove:(...a)=>a.forEach(x=>c.delete(x)),contains:x=>c.has(x),toggle:(x,f)=>((f??!c.has(x))?c.add(x):c.delete(x))};}
    get className(){return [...this.cls].join(' ');} set className(v){this.cls.clear();String(v).split(/\s+/).filter(Boolean).forEach(x=>this.cls.add(x));}
    get id(){return this.attrs.id||'';} set id(v){this.attrs.id=String(v);}
    get textContent(){return this.own+this.children.map(n=>n.textContent).join('');} set textContent(v){this.children=[];this.own=String(v);}
    get isConnected(){let n=this;while(n.parentNode)n=n.parentNode;return n===container;}
    setAttribute(k,v){if(k==='class')this.className=v;else if(k==='hidden')this.hidden=true;else if(k==='disabled')this.disabled=true;else this.attrs[k]=String(v);}
    getAttribute(k){return this.attrs[k]??null;}
    addEventListener(t,fn,o){if(o?.signal?.aborted)return;(this.ls[t]??=[]).push(fn);o?.signal?.addEventListener?.('abort',()=>{this.ls[t]=this.ls[t].filter(f=>f!==fn);});}
    removeEventListener(t,fn){this.ls[t]=(this.ls[t]||[]).filter(f=>f!==fn);}
    click(){if(this.disabled)return;for(const fn of [...(this.ls.click||[])])fn({target:this,detail:1,preventDefault(){}});}
    append(...kids){for(const k of kids){const n=typeof k==='string'?{nodeType:3,textContent:k}:k;if(n.parentNode)n.parentNode.children=n.parentNode.children.filter(x=>x!==n);n.parentNode=this;this.children.push(n);}}
    after(...kids){const p=this.parentNode;if(!p)return;const i=p.children.indexOf(this);for(const k of kids.reverse()){k.parentNode=p;p.children.splice(i+1,0,k);}}
    replaceChildren(...kids){for(const n of this.children)n.parentNode=null;this.children=[];this.own='';this.append(...kids);}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;}
    matches(sel){const m=/^([a-z]+)?(#[\w-]+)?((?:\.[\w-]+)*)(?:\[([\w-]+)(?:="([^"]*)")?\])?$/i.exec(sel.trim());if(!m)return false;const [,tag,id,classes,attr,val]=m;
      return (!tag||this.tagName===tag.toUpperCase())&&(!id||this.id===id.slice(1))&&classes.split('.').filter(Boolean).every(c=>this.cls.has(c))&&(!attr||(val===undefined?attr in this.attrs:this.attrs[attr]===val));}
    querySelectorAll(sel){const parts=sel.trim().split(/\s+/),out=[];
      const walk=(n,depth)=>{for(const c of n.children){if(c.nodeType!==1)continue;if(c.matches(parts[depth])){if(depth===parts.length-1)out.push(c);else walk(c,depth+1);}walk(c,depth);}};
      walk(this,0);return [...new Set(out)];}
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    getBoundingClientRect(){return {left:0,top:0,width:this.clientWidth,height:this.clientHeight,right:this.clientWidth,bottom:this.clientHeight};}
    getContext(){return ctx2d;} focus(){} setPointerCapture(){} closest(){return null;}
  }
  const head=new El('head'),container=new El('div');
  globalThis.document={hidden:false,head,createElement:t=>new El(t),createTextNode:t=>({nodeType:3,textContent:String(t)}),getElementById:id=>head.querySelector('#'+id),querySelector:sel=>head.querySelector(sel)};
  globalThis.window={devicePixelRatio:1,innerHeight:800,scrollY:0,addEventListener(type,fn,o){(winListeners[type]??=[]).push(fn);o?.signal?.addEventListener?.('abort',()=>{winListeners[type]=winListeners[type].filter(f=>f!==fn);});}};
  globalThis.requestAnimationFrame=fn=>{const n=++sequence;frames.set(n,fn);return n;};
  globalThis.cancelAnimationFrame=n=>frames.delete(n);
  const session={info:()=>({role,me:role==='watch'?-1:role==='guest'?1:0,connected,names:['Ada','Bora']}),send:m=>{sent.push(structuredClone(m));return true;},onData:fn=>{receive=fn;return()=>{receive=null;};}};
  const game=wiggle.mount(container,{session,onResult:r=>results.push(r),onQuit:()=>{},initialState});
  return {sent,game,container,results,get frames(){return frames.size;},get listeners(){return Object.values(winListeners).flat().length;},
    el:sel=>container.querySelector(sel),last:kind=>sent.filter(m=>m.kind===kind).at(-1),
    message(payload,player=role==='host'?1:0){receive?.({payload,player});},
    key(key,typing=false){const e={key,target:{closest:()=>typing?{}:null},preventDefault(){this.prevented=true;}};for(const fn of winListeners.keydown||[])fn(e);return e;},
    step(count=1){for(let i=0;i<count;i++){time+=16;const batch=[...frames.values()];frames.clear();for(const fn of batch)fn(time);}}};
}
// A host round that has passed its countdown, ready for steps.
function wigglePlaying(role='host',opts){const h=wiggleHarness(role,opts);h.el('#wiggle-start').click();h.step(130);return h;}
test('wiggle: chat typing does not move, watcher input is read-only, destroy cancels RAF and listeners',()=>{
  const h=wiggleHarness('watch');assert.equal(h.key('ArrowDown',true).prevented,undefined);assert.equal(h.key('ArrowDown').prevented,undefined);
  const start=h.el('#wiggle-start');assert.ok(start===null||start.disabled,'a watcher cannot plant a garden');assert.equal(h.el('#wiggle-pause').disabled,true);
  h.el('#wiggle-pause').click();h.key('p');
  h.step(30);assert.equal(h.sent.filter(m=>m.kind==='state').length,0);assert.equal(h.sent.filter(m=>m.kind==='direction').length,0);
  h.game.destroy();assert.equal(h.frames,0);assert.equal(h.listeners,0);assert.equal(h.container.children.length,0);
});
test('wiggle: host pause is transmitted and malformed snapshots cannot crash viewers',()=>{
  const host=wigglePlaying();assert.equal(host.last('state').state.on,true);assert.equal(host.last('state').state.cd,0);
  host.el('#wiggle-pause').click();assert.equal(host.sent.at(-1).state.paused,true);
  const frozen=host.last('state').state.tick;host.step(60);assert.equal(host.last('state').state.tick,frozen,'paused garden does not tick');
  host.key('Escape');assert.equal(host.sent.at(-1).state.paused,false);host.game.destroy();
  const viewer=wiggleHarness('guest');const good={...structuredClone(host.last('state').state),score:5};
  const bad=[{p:[null,null],snakes:[{},{}],food:[null]},null,'state',{...good,w:99},{...good,v:2},{...good,score:-1},{...good,hearts:9},{...good,result:'won'},
    {...good,snakes:[good.snakes[0]]},{...good,snakes:[{...good.snakes[0],body:[[good.w,0]]},good.snakes[1]]},{...good,snakes:[{...good.snakes[0],d:[1,1]},good.snakes[1]]},
    {...good,food:[{x:0,y:0,k:'cake',t:0}]},{...good,food:Array(5).fill(good.food[0])},{...good,ev:[{n:1,k:'boom'}]},{...good,bushes:[{x:-1,y:0,t:0}]},{...good,score:1.5},{...good,snakes:[{...good.snakes[0],body:Array(good.w*good.h+1).fill([0,0])},good.snakes[1]]},JSON.parse('{"__proto__":{"polluted":1},"v":1}')];
  for(const state of bad){viewer.message({kind:'state',state});viewer.step(2);}
  assert.equal(viewer.el('.wg-score b').textContent,'0');assert.equal({}.polluted,undefined);
  viewer.message({kind:'state',state:{...good,score:7}});viewer.step(2);assert.equal(viewer.el('.wg-score b').textContent,'7','a valid snapshot is drawn');
  assert.equal(viewer.key('ArrowUp').prevented,true);assert.deepEqual(viewer.last('direction').d,[0,-1],'guest sends only its direction');viewer.game.destroy();
});
test('wiggle: host applies only well-formed directions from the guest seat',()=>{
  const h=wigglePlaying();
  for(const d of [[1,1],[0.5,0],'up',[0,0],[2,0]])h.message({kind:'direction',d});
  h.message({kind:'direction',d:[0,1]},0);h.step(14);assert.deepEqual(h.last('state').state.snakes[1].d,[-1,0],'malformed or wrong-seat input is ignored');
  h.message({kind:'direction',d:[0,1]});h.step(14);assert.deepEqual(h.last('state').state.snakes[1].d,[0,1]);h.game.destroy();
});
test('wiggle: an idle partner gets a gentle autopilot instead of spending the shared hearts',()=>{
  const h=wigglePlaying();h.step(900);const st=h.last('state').state;
  assert.equal(st.hearts,W.HEARTS,'idle worms keep out of walls and bushes');assert.deepEqual(st.snakes.map(a=>a.au),[true,true]);
  h.message({kind:'direction',d:st.snakes[1].d[0]?[0,1]:[1,0]});h.step(14);assert.equal(h.last('state').state.snakes[1].au,false,'steering again hands control back');
  h.game.destroy();
  const solo=wigglePlaying('host',{connected:false});solo.step(400);assert.deepEqual(solo.last('state')?.state.snakes.map(a=>a.au)??[false,false],[false,false],'solo: fern stays the bot, no idle autopilot');solo.game.destroy();
});
test('wiggle: the last bite blooms the garden, reports once and offers a replay',()=>{
  const s=W.newGame(24,16,()=>0.3);s.on=true;s.bites=W.BLOOM_AT-1;s.stage=W.STAGE_AT.length-1;
  const [hx,hy]=s.snakes[0].body[0];s.food=[{x:hx+1,y:hy,k:'berry',t:0}];
  const h=wiggleHarness('host',{initialState:s});assert.equal(h.sent.length>=0,true);
  h.el('.px-overlay .primary').click();h.step(40);
  assert.equal(h.results.length,1);const r=h.results[0];
  assert.deepEqual({game:r.game,mode:r.mode,difficulty:r.difficulty,result:r.result,players:r.players},{game:'wiggle',mode:'garden',difficulty:'normal',result:'bloomed',players:['Ada','Bora']});
  assert.ok(r.score>=1+W.HEARTS*5,'hearts left turn into a bonus');assert.equal(h.last('state').state.over,true);
  h.step(120);const again=h.el('#wiggle-start');assert.ok(again,'result screen offers a replay');again.click();h.step(2);
  assert.equal(h.last('state').state.over,false);assert.equal(h.last('state').state.on,true);assert.equal(h.results.length,1);h.game.destroy();
});
// ---- boop: builds real elements (pixel HUD, overlays), so it gets a tiny DOM of its own.
const boop = await import(new URL('../games/boop/index.js', import.meta.url));
const boopCore = await import(new URL('../games/boop/core.js', import.meta.url));
function boopEnv() {
  const ctx2d=new Proxy({}, {get:(o,k)=>k in o?o[k]:(()=>{}),set:(o,k,v)=>{o[k]=v;return true;}});
  const winListeners={}, frames=new Map();let sequence=0,time=0;
  class El {
    constructor(tag){this.tagName=String(tag).toUpperCase();this.nodeType=1;this.children=[];this.parentNode=null;this.attrs={};this.cls=new Set();this.ls={};this.hidden=false;this.disabled=false;this.own='';this.width=300;this.height=150;
      this.style={setProperty(k,v){this[k]=v;}};const c=this.cls;this.classList={add:(...a)=>a.forEach(x=>c.add(x)),remove:(...a)=>a.forEach(x=>c.delete(x)),contains:x=>c.has(x),toggle:(x,f)=>((f??!c.has(x))?c.add(x):c.delete(x))};}
    get className(){return [...this.cls].join(' ');} set className(v){this.cls.clear();String(v).split(/\s+/).filter(Boolean).forEach(x=>this.cls.add(x));}
    get id(){return this.attrs.id||'';} set id(v){this.attrs.id=String(v);}
    get textContent(){return this.own+this.children.map(n=>n.textContent).join('');} set textContent(v){this.children=[];this.own=String(v);}
    setAttribute(k,v){if(k==='class')this.className=v;else if(k==='hidden')this.hidden=true;else if(k==='disabled')this.disabled=true;else this.attrs[k]=String(v);}
    getAttribute(k){return this.attrs[k]??null;}
    addEventListener(t,fn,o){if(o?.signal?.aborted)return;(this.ls[t]??=[]).push(fn);o?.signal?.addEventListener?.('abort',()=>{this.ls[t]=this.ls[t].filter(f=>f!==fn);});}
    removeEventListener(t,fn){this.ls[t]=(this.ls[t]||[]).filter(f=>f!==fn);}
    click(){if(this.disabled)return;for(const fn of [...(this.ls.click||[])])fn({target:this,preventDefault(){}});}
    append(...kids){for(const k of kids){const n=typeof k==='string'?{nodeType:3,textContent:k}:k;if(n.parentNode)n.parentNode.children=n.parentNode.children.filter(x=>x!==n);n.parentNode=this;this.children.push(n);}}
    replaceChildren(...kids){for(const n of this.children)n.parentNode=null;this.children=[];this.own='';this.append(...kids);}
    remove(){if(this.parentNode)this.parentNode.children=this.parentNode.children.filter(x=>x!==this);this.parentNode=null;}
    matches(sel){const m=/^([a-z]+)?(#[\w-]+)?((?:\.[\w-]+)*)(?:\[([\w-]+)(?:="([^"]*)")?\])?$/i.exec(sel.trim());if(!m)return false;const [,tag,id,classes,attr,val]=m;
      return (!tag||this.tagName===tag.toUpperCase())&&(!id||this.id===id.slice(1))&&classes.split('.').filter(Boolean).every(c=>this.cls.has(c))&&(!attr||(val===undefined?attr in this.attrs:this.attrs[attr]===val));}
    querySelectorAll(sel){const out=[];const walk=n=>{for(const c of n.children)if(c.nodeType===1){if(c.matches(sel))out.push(c);walk(c);}};walk(this);return out;}
    querySelector(sel){return this.querySelectorAll(sel)[0]||null;}
    getBoundingClientRect(){return {left:0,top:0,width:800,height:450,right:800,bottom:450};}
    getContext(){return ctx2d;} focus(){} setPointerCapture(){} hasPointerCapture(){return false;} closest(){return null;}
  }
  globalThis.document={hidden:false,createElement:t=>new El(t),createTextNode:t=>({nodeType:3,textContent:String(t)}),getElementById:()=>null};
  globalThis.window={devicePixelRatio:1,addEventListener(type,fn,o){(winListeners[type]??=[]).push(fn);o?.signal?.addEventListener?.('abort',()=>{winListeners[type]=winListeners[type].filter(f=>f!==fn);});}};
  globalThis.requestAnimationFrame=fn=>{const n=++sequence;frames.set(n,fn);return n;};
  globalThis.cancelAnimationFrame=n=>frames.delete(n);
  return {El,frames,
    key(key,typing=false){const e={key,target:{closest:()=>typing?{}:null},preventDefault(){this.prevented=true;}};for(const fn of winListeners.keydown||[])fn(e);return e;},
    step(count=1){for(let i=0;i<count;i++){time+=16;const batch=[...frames.values()];frames.clear();for(const fn of batch)fn(time);}}};
}
function boopHarness(role='host',env=boopEnv(),link=null) {
  const sent=[];let receive=null,results=0;
  const container=new env.El('div');
  const session=link||{info:()=>({role,me:role==='watch'?-1:role==='guest'?1:0,connected:true,names:['Ada','Bora']}),send:m=>{sent.push(structuredClone(m));return true;},onData:fn=>{receive=fn;return()=>{receive=null;};}};
  const game=boop.mount(container,{session,onResult:()=>results++,onQuit:()=>{}});
  return {sent,game,container,get results(){return results;},get frames(){return env.frames.size;},
    el:sel=>container.querySelector(sel),
    message(payload){receive?.({payload,player:role==='host'?1:0});},
    key:env.key,step:env.step};
}
// Host and guest wired back to back, messages delivered after each frame like a relay would.
function boopPair() {
  const env=boopEnv(),queue=[],ends={},log=[];
  const link=(role,to,player)=>({info:()=>({role,me:role==='guest'?1:0,connected:true,names:['Ada','Bora']}),send:m=>{const payload=structuredClone(m);log.push({from:role,payload});queue.push([to,payload,player]);return true;},onData:fn=>{ends[role]=fn;return()=>{ends[role]=null;};}});
  const host=boopHarness('host',env,link('host','guest',0)),guest=boopHarness('guest',env,link('guest','host',1));
  const flush=()=>{while(queue.length){const [to,payload,player]=queue.shift();ends[to]?.({payload,player});}};
  return {env,host,guest,log,ends,lastState:()=>log.filter(m=>m.from==='host'&&m.payload.kind==='state').at(-1)?.payload.state,
    step(n=1){for(let i=0;i<n;i++){env.step(1);flush();}}};
}
test('boop: chat typing does not move, watcher input is read-only, destroy cancels RAF',()=>{
  const h=boopHarness('watch');assert.equal(h.key('ArrowDown',true).prevented,undefined);assert.equal(h.key('ArrowDown').prevented,undefined);
  assert.equal(h.el('#boop-start').disabled,true);assert.equal(h.el('#boop-pause').disabled,true);
  h.el('#boop-start').click();h.el('#boop-pause').click();
  h.step(30);assert.equal(h.sent.filter(m=>m.kind==='state').length,0);assert.equal(h.sent.filter(m=>m.kind==='paddle').length,0);
  h.game.destroy();assert.equal(h.frames,0);
});
test('boop: host pause is transmitted and malformed snapshots cannot crash viewers',()=>{
  const host=boopHarness();host.el('#boop-start').click();host.step(2);host.el('#boop-pause').click();
  assert.equal(host.sent.at(-1).state.paused,true);assert.equal(boopCore.valid(host.sent.at(-1).state),true);host.game.destroy();
  const viewer=boopHarness('guest');const good=boopCore.start(boopCore.create('rally'));
  for(const state of [{p:[null,null],snakes:[{},{}],food:[null]},{...good,x:NaN},{...good,extra:1},{...good,ev:[{n:9,k:'boom',i:0,x:0,y:0}]},null,'state'])viewer.message({kind:'state',state});
  viewer.step(3);viewer.game.destroy();
});
test('boop sends the final state even if the snapshot interval has not elapsed',()=>{
  const saved=Math.random;Math.random=()=>.9;
  try{const h=boopHarness();h.el('#boop-start').click();h.step(10000);
    assert.equal(h.results,1);assert.equal(h.sent.some(m=>m.kind==='state'&&m.state.phase==='over'),true);h.game.destroy();}finally{Math.random=saved;}
});
test('boop: snapshot schema rejects extra keys, non-finite numbers and unknown events',()=>{
  const C=boopCore,s=C.start(C.create('versus','hard'));assert.equal(C.valid(structuredClone(s)),true);
  for(const bad of [{...s,extra:1},{...s,y:Infinity},{...s,p:[1,2,3]},{...s,lives:2.5},{...s,mode:'golf'},{...s,gate:{...s.gate,x:1}},{...s,bump:{y:-4}},{...s,ev:Array(9).fill(s.ev[0])},{...s,stats:{...s.stats,hits:-1}}])assert.equal(C.valid(bad),false);
});
test('boop: the gate catches a stray shot and hands it back slower, a clean shot counts',()=>{
  const C=boopCore,s=C.start(C.create('rally'));Object.assign(s,{phase:'play',level:3,time:0,hold:0});s.gate=C.gateAt(3,0);
  const g=s.gate;Object.assign(s,{x:C.L/2-6,y:Math.min(C.W-4,g.c+g.w/2+8),vx:220,vy:0});
  C.step(s,.05);assert.equal(s.ev.at(-1).k,'gate');assert.ok(s.hold>0);assert.ok(s.vx<0&&Math.hypot(s.vx,s.vy)<220*.75);assert.equal(s.score,0);
  for(let i=0;i<40&&s.hold>0;i++)C.step(s,1/60);assert.ok(s.ev.some(e=>e.k==='flick'));
  Object.assign(s,{x:C.L/2-6,y:s.gate.c,vx:220,vy:0});C.step(s,.05);assert.equal(s.score,1);assert.equal(s.ev.at(-1).k,'pass');
  const hop=C.gateAt(4,3.8-.6);assert.ok(hop.k>0&&hop.nc!==hop.c,'a hop is telegraphed before it happens');
});
test('boop: a guest steers its own critter through the host and never sends state',()=>{
  const net=boopPair();net.step(3);
  assert.equal(net.guest.el('#boop-start').disabled,false,'either player can start');assert.equal(net.lastState().phase,'title');
  net.guest.el('#boop-start').click();net.step(90);assert.notEqual(net.lastState().phase,'title','the guest start asks the host, who starts');
  const before=net.lastState().p[1];net.env.key('ArrowDown');net.step(45);
  assert.ok(net.lastState().p[1]>before+30,'guest input reached the host seat');
  assert.ok(net.log.filter(m=>m.from==='guest').every(m=>['paddle','ready','start-ask'].includes(m.payload.kind)),'the guest sends requests, never state');
  net.ends.host({payload:{kind:'paddle',y:NaN},player:1});net.ends.host({payload:{kind:'paddle',y:-500},player:0});net.step(6);
  const p=net.lastState().p;assert.ok(Number.isFinite(p[1])&&p[1]<=boopCore.W&&p[0]>=0);
  net.host.game.destroy();net.guest.game.destroy();assert.equal(net.env.frames.size,0);
});
test('wiggle food is distinct even with deterministic identical random draws',()=>{
  const saved=Math.random;Math.random=()=>0;
  try{const h=wiggleHarness();h.message({kind:'ready'});const food=h.sent.at(-1).state.food;assert.equal(food.length,2);assert.notDeepEqual([food[0].x,food[0].y],[food[1].x,food[1].y]);h.game.destroy();}finally{Math.random=saved;}
});
test('wiggle rules: bites grow and score, close bites pay a together bonus, stages plant bushes',()=>{
  const s=W.newGame(24,16,()=>0.4);s.on=true;const a=s.snakes[0],b=s.snakes[1];
  s.food=[{x:a.body[0][0]+1,y:a.body[0][1],k:'carrot',t:0},{x:b.body[0][0]-2,y:b.body[0][1],k:'berry',t:0}];
  W.step(s,()=>0.4);assert.equal(s.score,2);assert.equal(s.bites,1);assert.equal(a.body.length,4);assert.equal(s.ev.at(-1).k,'eat');
  W.step(s,()=>0.4);assert.equal(s.bites,2);assert.equal(s.together,1);assert.equal(s.score,2+1+3);assert.ok(s.ev.some(e=>e.k==='together'));
  s.bites=W.STAGE_AT[1]-1;s.food.push({x:a.body[0][0]+1,y:a.body[0][1],k:'berry',t:s.tick});W.step(s,()=>0.4);
  assert.equal(s.stage,1);assert.equal(s.bushes.length,2);assert.ok(s.bushes.every(x=>!W.solid(s,x)),'new bushes start as harmless sprouts');
  assert.ok(s.ms<168,'the garden speeds up');
});
test('wiggle rules: a bonk costs one heart, stars, then the worm wakes facing a free way; hearts out rests the garden',()=>{
  const s=W.newGame(24,16,()=>0.4);s.on=true;const a=s.snakes[0];s.food=[];
  a.body=[[23,8],[22,8],[21,8]];a.d=[1,0];W.step(s,()=>0.4);
  assert.equal(s.hearts,W.HEARTS-1);assert.equal(a.dz,W.DIZZY);assert.equal(s.ev.find(e=>e.k==='bonk').s,0);
  for(let i=0;i<W.DIZZY;i++)W.step(s,()=>0.4);assert.equal(a.dz,0);assert.notDeepEqual(a.d,[1,0]);assert.equal(a.body.length,3);
  const t=W.newGame(24,16,()=>0.4);t.on=true;t.food=[];t.snakes[0].body=[[10,5],[9,5],[8,5]];t.snakes[0].d=[1,0];t.snakes[1].body=[[12,5],[13,5],[14,5]];t.snakes[1].d=[-1,0];
  W.step(t,()=>0.4);assert.equal(t.hearts,W.HEARTS-1,'a head-on boop costs one heart, not two');assert.ok(t.ev.some(e=>e.k==='boop'));
  t.hearts=1;t.snakes.forEach(x=>{x.dz=0;});t.snakes[0].body=[[0,5],[1,5],[2,5]];t.snakes[0].d=[-1,0];W.step(t,()=>0.4);
  assert.equal(t.over,true);assert.equal(t.result,'rested');
});
test('wiggle rules: snapshots round-trip through validation and the bot gardener stays safe',()=>{
  const r=(()=>{let x=7;return()=>((x=(x*1103515245+12345)%2147483648)/2147483648);})();
  const s=W.newGame(20,20,r);s.on=true;let bonks=0;
  for(let i=0;i<1500&&!s.over;i++){const before=s.evn;W.step(s,r,[W.botWant(s,0,r),W.botWant(s,1,r)]);bonks+=s.ev.filter(e=>e.n>before&&(e.k==='bonk'||e.k==='boop')).length;
    if(i%50===0)assert.deepEqual(W.clean(JSON.parse(JSON.stringify(s))),JSON.parse(JSON.stringify(s)));}
  assert.ok(s.bites>=20,'two bots keep the garden growing');assert.ok(bonks<=2,'bots rarely bonk: '+bonks);
});
test('wiggle room: either player plants and pauses; the guest only asks, the host checks',async()=>{
  const g=wiggleHarness('guest');
  assert.equal(g.el('#wiggle-start').disabled,false,'the guest can plant');g.el('#wiggle-start').click();
  assert.deepEqual(g.sent.map(m=>m.kind).filter(k=>k!=='ready'),['start-ask'],'a guest start is a request, never state');g.game.destroy();
  const h=wiggleHarness('host');h.message({kind:'start-ask'},0);h.step(2);
  assert.equal(h.sent.filter(m=>m.kind==='state').at(-1)?.state.on??false,false,'only the seated guest (player 1) may ask');
  h.message({kind:'start-ask'});h.step(130);assert.equal(h.sent.at(-1).state.on,true,'the host plants for the guest');
  h.message({kind:'pause-ask',paused:'yes'});h.step(2);assert.equal(h.sent.at(-1).state.paused,false,'a malformed pause is ignored');
  h.message({kind:'pause-ask',paused:true});h.step(2);assert.equal(h.sent.at(-1).state.paused,true,'the guest pause holds the garden for both');
  await new Promise(r=>setTimeout(r,170));h.message({kind:'start-ask'});h.step(2);assert.equal(h.sent.at(-1).state.paused,false,'restart from the pause card');
  h.game.destroy();
});
