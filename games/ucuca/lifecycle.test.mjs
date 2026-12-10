// Contract tests with a minimal DOM double, not browser/layout verification.
import test from 'node:test';
import assert from 'node:assert/strict';
import { mount } from './index.mjs';
import { readFile } from 'node:fs/promises';

class Node {
  children=[];
  style={setProperty(key,value){this[key]=value;}};
  classList={add(){},remove(){},contains(){return false;}};
  append(...nodes){for(const node of nodes){if(node.parent)node.parent.children=node.parent.children.filter(n=>n!==node);this.children.push(node);node.parent=this;}}
  addEventListener(){}
  querySelector(){return null;}
  replaceChildren(...nodes){this.children=[];this.append(...nodes);}
  setAttribute(name,value){this[name]=value;}
  focus(){}
  remove(){if(this.parent)this.parent.children=this.parent.children.filter(n=>n!==this);}
}
function environment() {
  const data=new Map();
  globalThis.document={createElement:()=>new Node(),createTextNode:text=>Object.assign(new Node(),{textContent:text})};
  globalThis.requestAnimationFrame=()=>0;
  globalThis.window={localStorage:{getItem:key=>data.get(key)??null,setItem:(key,value)=>data.set(key,value)}};
  globalThis.fetch=async url=>({ok:true,text:()=>readFile(url,'utf8')});
  return {root:new Node(),data};
}
const initial={language:'tr',words:['elma','armut'],rights:2,hinted:[1],hintStep:0,hintWord:null,recordId:'2026-12-10T12:00:00.000Z'};

test('snapshot, finish, remount and destroy preserve one legacy record',()=>{
  const {root,data}=environment();let results=0;
  let adapter=mount(root,{initialState:initial,onResult:()=>results++});
  const snapshot=adapter.snapshot();
  assert.deepEqual(snapshot,{...initial,by:[0,0],mode:'free',phase:'play',level:'normal',hearts:3,botHearts:3,turn:0,fuse:null});
  adapter.finish();adapter.finish();adapter.destroy();adapter.destroy();
  assert.equal(results,1);assert.equal(root.children.length,0);
  adapter=mount(root,{initialState:snapshot,onResult:()=>results++});
  adapter.finish();adapter.destroy();
  assert.equal(results,1);
  const saved=JSON.parse(data.get('ucuca.zincirler.v1'));
  assert.equal(saved.length,1);assert.deepEqual(saved[0].kelimeler,initial.words);
});

function find(node,cls){return String(node.className||'').split(' ').includes(cls)?node:node.children.map(child=>find(child,cls)).find(Boolean);}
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

test('arcade language switch changes interface words only; the chain and dictionary stay',()=>{
  const {root}=environment();let results=0;
  const adapter=mount(root,{initialState:initial,onResult:()=>results++});
  assert.equal(adapter.setLanguage('fr'),false);
  assert.equal(adapter.setLanguage('en'),true);assert.equal(results,0);
  assert.equal(adapter.snapshot().language,'tr');assert.deepEqual(adapter.snapshot().words,initial.words);
  assert.equal(find(root,'ucuca-input').placeholder,'start with t');
  adapter.destroy();
});

test('guest trusts only host snapshots and unsubscribes when destroyed',()=>{
  const {root}=environment();let listener,unsubscribed=0;const sent=[];
  const session={info:()=>({role:'guest',me:1}),send:message=>sent.push(message),onData:fn=>{listener=fn;return()=>unsubscribed++;}};
  const adapter=mount(root,{lang:'en',session,initialState:initial});
  assert.equal(adapter.snapshot().language,'en');
  assert.equal(adapter.setLanguage('tr'),true);assert.equal(adapter.snapshot().language,'en','guests never switch the shared dictionary');
  assert.equal(sent[0].type,'ucuca-ready');
  listener({player:1,payload:{...initial,type:'ucuca-state'}});
  assert.equal(adapter.snapshot().language,'en');
  listener({player:0,payload:{...initial,type:'ucuca-state'}});
  assert.deepEqual(adapter.snapshot().words,initial.words);
  assert.equal(adapter.snapshot().language,'tr');
  adapter.destroy();assert.equal(unsubscribed,1);
});

// Two adapters joined by an in-memory relay that copies payloads like the network does.
function relay() {
  const listeners = { host: new Set(), guest: new Set() }, log = [];
  const seat = (role, me) => ({
    info: () => ({ role, me, names: ['ada', 'bora'], connected: true }),
    send(payload) {
      const text = JSON.stringify(payload);
      log.push({ from: role, type: payload.type, bytes: new TextEncoder().encode(text).length });
      for (const fn of listeners[role === 'host' ? 'guest' : 'host']) fn({ payload: JSON.parse(text), player: me });
      return true;
    },
    onData(fn) { listeners[role].add(fn); return () => listeners[role].delete(fn); },
  });
  return { host: seat('host', 0), guest: seat('guest', 1), log };
}
async function realChain(start, length) {
  const { load } = await import('./core/tr.mjs');
  const { sonHarf } = await import('./core/kural.mjs');
  const common = (await load()).IPUCU.split('\n');
  const chain = [start];
  while (chain.length < length) {
    const letter = sonHarf(chain.at(-1));
    const options = common.filter(w => w[0] === letter && !chain.includes(w));
    const word = options.find(w => common.some(n => n[0] === sonHarf(w) && !chain.includes(n) && n !== w));
    assert.ok(word, 'chain continues after ' + chain.at(-1));
    chain.push(word);
  }
  return chain;
}

test('room chains grow past 100 words with one small message per move and a byte-capped catch-up', async () => {
  const { root: hostRoot } = environment();
  const guestRoot = new Node();
  const net = relay();
  const results = [];
  const recordId = '2026-12-10T18:00:00.000Z';
  const host = mount(hostRoot, { session: net.host, onResult: r => results.push(r), initialState: { language: 'tr', words: ['elma'], rights: 3, hinted: [], hintStep: 0, hintWord: null, recordId } });
  await dictionaryReady(hostRoot);
  const chain = await realChain('elma', 152);
  const play = (root, word) => { find(root, 'ucuca-input').value = word; find(root, 'ucuca-form').onsubmit({ preventDefault() {} }); };
  for (const word of chain.slice(1, 61)) play(hostRoot, word);
  assert.equal(host.snapshot().words.length, 61);

  const guest = mount(guestRoot, { lang: 'en', session: net.guest });
  await dictionaryReady(guestRoot);
  assert.deepEqual(find(guestRoot, 'ucuca-chain').children.map(li => li.children.map(t => t.textContent).join('')), chain.slice(0, 61), 'late guest receives the chain so far');
  chain.slice(61).forEach((word, i) => play(i % 2 ? hostRoot : guestRoot, word));
  assert.deepEqual(host.snapshot().words, chain, 'host keeps all 152 words; no 100-word cap');
  assert.deepEqual(guest.snapshot().words, chain, 'guest stays in sync through per-move deltas');
  assert.equal(find(guestRoot, 'ucuca-input').value, '', 'accepted guest word clears its own draft');

  const moves = net.log.filter(m => m.type === 'ucuca-add'), states = net.log.filter(m => m.type === 'ucuca-state');
  assert.equal(moves.length, 151);
  assert.ok(Math.max(...moves.map(m => m.bytes)) < 160, 'each move is one small delta: ' + Math.max(...moves.map(m => m.bytes)));
  assert.ok(states.length <= 2 && Math.max(...states.map(m => m.bytes)) <= 12000, 'full state only on join/ready');

  const { sonHarf } = await import('./core/kural.mjs');
  const twin = chain.find(w => w[0] === sonHarf(chain.at(-1)));
  assert.ok(twin);
  const before = net.log.length;
  play(guestRoot, twin);
  assert.equal(net.log.length, before, 'no message sent for a local duplicate');
  assert.match(find(guestRoot, 'ucuca-status').textContent, /already in the chain/, 'duplicate explained locally without a round trip');
  host.destroy(); guest.destroy();
  assert.equal(results.at(-1).score, 151);
});

test('fuse: timeouts and real misses cost hearts, typos do not, pause freezes it, zero hearts ends with a result', async () => {
  const { root } = environment();
  const results = [];
  const game = mount(root, { lang: 'tr', onResult: r => results.push(r), manualClock: true });
  assert.equal(game.state().phase, 'title', 'opens on the title screen');
  game.start('fuse', 'tr');
  await dictionaryReady(root);
  const { fuseMs } = await import('./round.mjs');
  const play = word => { find(root, 'ucuca-input').value = word; find(root, 'ucuca-form').onsubmit({ preventDefault() {} }); };
  assert.equal(game.state().fuseLeft, fuseMs(0));
  game.advance(5000);
  assert.equal(game.state().fuseLeft, fuseMs(0) - 5000);
  game.pause();
  game.advance(5000);
  assert.equal(game.state().fuseLeft, fuseMs(0) - 5000, 'a paused fuse does not burn');
  game.resume();
  assert.equal(game.state().paused, true, 'returning to the tab keeps a timed round paused');
  game.playerResume();
  assert.equal(game.state().paused, false);
  const letter = find(root, 'ucuca-required').textContent;
  play('q');
  assert.equal(game.state().hearts, 3, 'a typo shakes but costs nothing');
  play(letter + 'zrzrzr');
  assert.equal(game.state().hearts, 2, 'a real miss costs a heart');
  game.advance(fuseMs(0));
  assert.equal(game.state().hearts, 1, 'a burnt fuse costs a heart');
  assert.equal(game.state().fuseLeft, fuseMs(0), 'and lights a new fuse');
  game.advance(fuseMs(0));
  assert.equal(game.state().phase, 'over', 'zero hearts ends the round');
  assert.equal(results.length, 0, 'no result for an empty chain');
  game.destroy();
});

test('vs tick: turns alternate, tick answers with a canonical word, a timeout passes the turn', async () => {
  const { root } = environment();
  const game = mount(root, { lang: 'tr', manualClock: true });
  game.start('bot', 'tr', 'hard');
  await dictionaryReady(root);
  const { sonHarf } = await import('./core/kural.mjs');
  const { load } = await import('./core/tr.mjs');
  const common = (await load()).IPUCU.split('\n');
  const chainNow = () => find(root, 'ucuca-chain').children.map(li => li.children.map(t => t.textContent).join(''));
  const play = word => { find(root, 'ucuca-input').value = word; find(root, 'ucuca-form').onsubmit({ preventDefault() {} }); };
  for (let round = 0; round < 3; round++) {
    const used = chainNow(), letter = sonHarf(used.at(-1));
    play(common.find(w => w[0] === letter && !used.includes(w)));
    assert.equal(game.state().turn, 1, 'tick moves after a valid word');
    assert.equal(find(root, 'ucuca-input').disabled, true, 'no typing on tick\'s turn');
    game.advance(3000);
    assert.equal(game.state().turn, 0, 'hard tick always answers in time');
    assert.equal(chainNow().length, 3 + round * 2);
  }
  game.advance(30000);
  assert.equal(game.state().hearts, 2, 'your fuse burnt out');
  assert.equal(game.state().turn, 1, 'and the turn passed to tick');
  game.destroy();
});

test('room: the guest can start, pause, resume and finish a round; the host checks every request', async () => {
  const { root: hostRoot } = environment();
  const guestRoot = new Node();
  const net = relay();
  const wait = () => new Promise(resolve => setTimeout(resolve, 220));
  const host = mount(hostRoot, { session: net.host, manualClock: true });
  const guest = mount(guestRoot, { lang: 'en', session: net.guest });
  assert.equal(host.state().phase, 'title');
  net.guest.send({ type: 'ucuca-start', mode: 'bot', words: 'tr' });
  assert.equal(host.state().phase, 'title', 'vs tick is not a room mode');
  await wait();
  net.guest.send({ type: 'ucuca-start', mode: 'free', words: 'tr' });
  assert.equal(host.state().phase, 'play', 'guest start begins the round on the host');
  assert.equal(host.state().mode, 'free');
  await dictionaryReady(guestRoot);
  await wait();
  net.guest.send({ type: 'ucuca-start', mode: 'fuse', words: 'tr' });
  assert.equal(host.state().mode, 'free', 'a start request never restarts a running round');
  await wait();
  find(guestRoot, 'ucuca-pause').onclick();
  assert.equal(host.state().paused, true, 'guest pause freezes the shared round');
  await wait();
  net.guest.send({ type: 'ucuca-pause', paused: false });
  assert.equal(host.state().paused, false, 'guest resume restarts it');
  await wait();
  assert.equal(find(guestRoot, 'ucuca-finish').hidden, false, 'the guest sees finish in a free round');
  find(guestRoot, 'ucuca-finish').onclick();
  assert.equal(host.state().phase, 'over', 'guest finish ends the round for both');
  host.destroy(); guest.destroy();
});
