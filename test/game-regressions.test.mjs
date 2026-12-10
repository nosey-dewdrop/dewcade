// Real module simulations with a minimal DOM/RAF harness. Browser layout remains separate.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
const modules = {};
for (const id of ['boop','wiggle']) {
  let code = await readFile(new URL(`../games/${id}/index.js`,import.meta.url),'utf8');
  code=code.replace(/from '([^']+)'/g,(_,path)=>`from '${new URL(path,new URL(`../games/${id}/index.js`,import.meta.url)).href}'`);
  modules[id] = await import('data:text/javascript;base64,'+Buffer.from(code).toString('base64'));
}
function harness(id,role='host') {
  const handlers={}, elements=new Map(), frames=new Map(), sent=[];let sequence=0,receive,results=0;
  const context=new Proxy({}, {get:(o,k)=>o[k]||(()=>{})});
  function element(selector){if(!elements.has(selector))elements.set(selector,{value:selector==='select'?'rally':'',textContent:'',attributes:{},getAttribute(k){return this.attributes[k]??null;},setAttribute(k,v){this.attributes[k]=String(v);},getContext:()=>context,addEventListener(){},focus(){},clientHeight:420,getBoundingClientRect:()=>({top:0}),setPointerCapture(){}});return elements.get(selector);}
  globalThis.window={addEventListener(type,fn){(handlers[type]??=[]).push(fn);}};
  globalThis.document={hidden:false};
  globalThis.requestAnimationFrame=fn=>{const n=++sequence;frames.set(n,fn);return n;};
  globalThis.cancelAnimationFrame=n=>frames.delete(n);
  const container={set innerHTML(v){},querySelector:element,querySelectorAll:()=>[],replaceChildren(){}};
  const session={info:()=>({role,me:role==='watch'?-1:role==='guest'?1:0,connected:true,names:['Ada','Bora']}),send:m=>{sent.push(structuredClone(m));return true;},onData:fn=>{receive=fn;return()=>{receive=null;};}};
  const game=modules[id].mount(container,{session,onResult:()=>results++});
  let time=0;
  return {sent,element,game,get results(){return results;},get frames(){return frames.size;},
    message(payload){receive({payload,player:role==='host'?1:0});},
    key(key,typing=false){const e={key,target:{closest:()=>typing?{}:null},preventDefault(){this.prevented=true;}};for(const fn of handlers.keydown||[])fn(e);return e;},
    step(count=1){for(let i=0;i<count;i++){time+=16;const batch=[...frames.values()];frames.clear();for(const fn of batch)fn(time);}}
  };
}
for (const id of ['boop','wiggle']) {
  test(`${id}: chat typing does not move, watcher input is read-only, destroy cancels RAF`,()=>{
    const h=harness(id,'watch');assert.equal(h.key('ArrowDown',true).prevented,undefined);assert.equal(h.key('ArrowDown').prevented,undefined);
    assert.equal(h.element(`#${id}-start`).disabled,true);assert.equal(h.element(`#${id}-pause`).disabled,true);
    h.step(30);assert.equal(h.sent.filter(m=>m.kind==='state').length,0);assert.equal(h.sent.filter(m=>m.kind==='direction'||m.kind==='paddle').length,0);
    h.game.destroy();assert.equal(h.frames,0);
  });
  test(`${id}: host pause is transmitted and malformed snapshots cannot crash viewers`,()=>{
    const host=harness(id);host.element(`#${id}-pause`).onclick();assert.equal(host.sent.at(-1).state.paused,true);host.game.destroy();
    const viewer=harness(id,'guest');viewer.message({kind:'state',state:{p:[null,null],snakes:[{},{}],food:[null]}});viewer.step();viewer.game.destroy();
  });
}
test('boop sends the final state even if the snapshot interval has not elapsed',()=>{
  const h=harness('boop');h.step(10000);
  assert.equal(h.results,1);assert.equal(h.sent.some(m=>m.kind==='state'&&m.state.over),true);
  h.game.destroy();
});
test('wiggle food is distinct even with deterministic identical random draws',()=>{
  const saved=Math.random;Math.random=()=>0;
  try{const h=harness('wiggle');h.message({kind:'ready'});const food=h.sent.at(-1).state.food;assert.equal(food.length,2);assert.notDeepEqual(food[0],food[1]);h.game.destroy();}finally{Math.random=saved;}
});
for(const id of ['boop','wiggle']){
 test(`${id}: manual pause survives lifecycle pause/resume; running game resumes`,()=>{
  const h=harness(id);h.element(`#${id}-pause`).onclick();h.game.pause();h.game.resume();assert.equal(h.sent.at(-1).state.paused,true);
  h.element(`#${id}-pause`).onclick();assert.equal(h.sent.at(-1).state.paused,false);h.game.pause();assert.equal(h.sent.at(-1).state.paused,true);h.game.resume();assert.equal(h.sent.at(-1).state.paused,false);h.game.destroy();
 });
 test(`${id}: changing language preserves the complete live state`,()=>{
  const h=harness(id);h.step(40);h.message({kind:'ready'});const before=structuredClone(h.sent.at(-1).state);h.game.setLanguage('tr');h.message({kind:'ready'});assert.deepEqual(h.sent.at(-1).state,before);assert.equal(h.element(`#${id}-start`).textContent,id==='boop'?'Oyna':'Yeniden oyna');h.game.setLanguage('en');h.message({kind:'ready'});assert.deepEqual(h.sent.at(-1).state,before);h.game.destroy();
 });
}
