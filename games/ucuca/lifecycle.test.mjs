// Contract tests with a minimal DOM double, not browser/layout verification.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './index.mjs';
import { readFile } from 'node:fs/promises';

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
  globalThis.fetch=async url=>({ok:true,text:()=>readFile(url,'utf8')});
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

function find(node,cls){return node.className===cls?node:node.children.map(child=>find(child,cls)).find(Boolean);}
async function dictionaryReady(root){for(let i=0;i<100;i++){if(!find(root,'ucuca-add').disabled)return;await new Promise(resolve=>setTimeout(resolve,2));}throw Error('dictionary not ready');}

test('duplicate host state preserves typed guest draft; only own accepted input or reset clears it',async()=>{
  const {root}=environment();let receive;const sent=[];
  const session={info:()=>({role:'guest',me:1}),send:message=>sent.push(message),onData:fn=>{receive=fn;return()=>{};}};
  const adapter=mount(root,{lang:'tr',session});
  const state={language:'tr',words:['elma'],rights:3,hinted:[],hintStep:0,hintWord:null,recordId:'2026-12-10T15:00:00.000Z'};
  const update=patch=>receive({player:0,payload:{...state,...patch,type:'ucuca-state'}});
  update();await dictionaryReady(root);
  const input=find(root,'ucuca-input'),form=find(root,'ucuca-form');
  input.value='ARMUT';update();update({rights:2,hintStep:1,hintWord:'armut'});
  assert.equal(input.value,'ARMUT','duplicate ready and hint state preserve typed text');
  form.onsubmit({preventDefault(){}});assert.equal(sent.at(-1).word,'ARMUT');
  update();assert.equal(input.value,'ARMUT','duplicate does not acknowledge a pending word');
  update({words:['elma','armut']});assert.equal(input.value,'','accepted normalized word clears its own draft');
  input.value='tavuk';update({words:['elma','armut','tren']});assert.equal(input.value,'tavuk','other player move preserves unsubmitted draft');
  update({recordId:'2026-12-10T15:01:00.000Z'});assert.equal(input.value,'','new round clears old draft');
  input.value='armut';form.onsubmit({preventDefault(){}});input.value='tavuk';
  update({words:['elma','armut'],recordId:'2026-12-10T15:01:00.000Z'});
  assert.equal(input.value,'tavuk','late acknowledgement preserves newer draft');
  update({language:'en',words:['apple']});assert.equal(input.value,'','intentional language change clears draft');
  adapter.destroy();
});

test('accepted guest move does not erase host draft',async()=>{
  const {root}=environment();let receive;
  const session={info:()=>({role:'host',me:0}),send(){},onData:fn=>{receive=fn;return()=>{};}};
  const adapter=mount(root,{session,initialState:initial});await dictionaryReady(root);
  const input=find(root,'ucuca-input');input.value='tavuk';
  receive({player:1,payload:{type:'ucuca-word',word:'tren'}});
  assert.equal(adapter.snapshot().words.at(-1),'tren');assert.equal(input.value,'tavuk');adapter.destroy();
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

test('a real dictionary chain continues beyond 100 submitted words and renders a bounded window',async()=>{
  const {root}=environment();
  const {load}=await import('./core/en.mjs');const {KELIMELER}=await load();
  const vocabulary=KELIMELER.split('\n').filter(w=>w.length<12),words=['apple'];
  for(let i=0;i<101;i++){
    const candidate=vocabulary.find(w=>w.startsWith(words.at(-1).at(-1))&&!words.includes(w));
    assert.ok(candidate);words.push(candidate);
  }
  const adapter=mount(root,{lang:'en',initialState:{...initial,language:'en',words:words.slice(0,101),rights:3,hinted:[]}});
  await dictionaryReady(root);const input=find(root,'ucuca-input');
  assert.equal(input.disabled,false);input.value=words[101];find(root,'ucuca-form').onsubmit({preventDefault(){}});
  assert.deepEqual(adapter.snapshot().words,words);
  assert.equal(find(root,'ucuca-chain').children.length,100);
  assert.match(find(root,'ucuca-history-note').textContent,/full chain/);
  adapter.destroy();
});
