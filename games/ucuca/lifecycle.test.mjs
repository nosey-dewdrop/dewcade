// Contract tests with a minimal DOM double, not browser/layout verification.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './index.mjs';

class Node {
  children=[];
  style={};
  append(...nodes){for(const node of nodes){this.children.push(node);node.parent=this;}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  setAttribute(name,value){this[name]=value;}
  focus(){}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
}
function environment() {
  const data=new Map();
  globalThis.document={createElement:()=>new Node()};
  globalThis.window={localStorage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}};
  return {root:new Node(),data};
}
const initial={language:'tr',words:['elma','armut'],rights:2,hinted:[1],hintStep:0,hintWord:null,recordId:'2026-12-10T12:00:00.000Z'};

test('snapshot, finish, remount and destroy preserve one legacy record',()=>{
  const {root,data}=environment();let results=0;
  let adapter=mount(root,{initialState:initial,onResult:()=>results++});
  const snapshot=adapter.snapshot();
  assert.deepEqual(snapshot,initial);
  adapter.finish();adapter.finish();adapter.destroy();adapter.destroy();
  assert.equal(results,1);assert.equal(root.children.length,0);
  adapter=mount(root,{initialState:snapshot,onResult:()=>results++});
  adapter.finish();adapter.destroy();
  assert.equal(results,1);
  const saved=JSON.parse(data.get('ucuca.zincirler.v1'));
  assert.equal(saved.length,1);assert.deepEqual(saved[0].kelimeler,initial.words);
});

test('language API saves chain, respects pause and validates language',()=>{
  const {root}=environment();let results=0;
  const adapter=mount(root,{initialState:initial,onResult:()=>results++});
  assert.equal(adapter.setLanguage('fr'),false);
  adapter.pause();assert.equal(adapter.setLanguage('en'),false);adapter.resume();
  assert.equal(adapter.setLanguage('en'),true);assert.equal(results,1);
  assert.equal(adapter.snapshot().language,'en');assert.equal(adapter.snapshot().words.length,1);
  adapter.destroy();
});

test('guest trusts only host snapshots and unsubscribes when destroyed',()=>{
  const {root}=environment();let listener,unsubscribed=0;const sent=[];
  const session={info:()=>({role:'guest',me:1}),send:message=>sent.push(message),onData:fn=>{listener=fn;return()=>unsubscribed++;}};
  const adapter=mount(root,{lang:'en',session,initialState:initial});
  assert.equal(adapter.snapshot().language,'en');
  assert.equal(adapter.setLanguage('tr'),false);
  assert.equal(sent[0].type,'ucuca-ready');
  listener({player:1,payload:{...initial,type:'ucuca-state'}});
  assert.equal(adapter.snapshot().language,'en');
  listener({player:0,payload:{...initial,type:'ucuca-state'}});
  assert.deepEqual(adapter.snapshot().words,initial.words);
  assert.equal(adapter.snapshot().language,'tr');
  adapter.destroy();assert.equal(unsubscribed,1);
});
