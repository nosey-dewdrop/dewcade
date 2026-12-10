// Exercise production boundary functions and connection callbacks with deterministic clocks/sockets.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { createRequire } from 'node:module';
import { readFile } from 'node:fs/promises';
const require=createRequire(import.meta.url), E=require('../engine.js'), Bot=require('../bot.js');
const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
const boundaries=section('  function validLobby(', '  function notifySwitch(');
function validation(){let now=0;const c=vm.createContext({E,performance:{now:()=>now}});vm.runInContext(boundaries,c);return{c,time(n){now=n;}};}
test('snapshot validation accepts real engine snapshots including bot clears and rejects malformed graphs',()=>{
 const {c}=validation();let checks=0,clears=0;
 for(let difficulty=0;difficulty<3;difficulty++){
  let s=E.newGame(['Ada','Bora'],difficulty);
  for(let n=0;n<4000;n++){
   E.step(s,40);for(let player=0;player<2;player++){const action=Bot.act(s,player,2);if(action)E.input(s,player,action);}
   const snap=structuredClone(E.snapshot(s));assert.equal(c.validBoardState(snap),true);checks++;clears=Math.max(clears,s.clearN);
   if(s.over)s=E.newGame(['Ada','Bora'],difficulty);
  }
 }
 assert(checks>=12000);assert(clears>0);
 for(const malformed of [null,{},[],{players:[{},{}]}, {...E.snapshot(E.newGame(['Ada','Bora'])),board:[]}, {...E.snapshot(E.newGame(['Ada','Bora'])),lastClear:{rows:[999],by:0,gain:1,mixed:1}}])assert.equal(c.validBoardState(malformed),false);
 const lobby={names:['Ada','Bora'],playing:false,as:'play',w:0};assert.equal(c.validLobby(lobby),true);
 for(const invalid of [{...lobby,names:null},{...lobby,names:[{},'Bora']},{...lobby,w:100},{...lobby,as:'host'}])assert.equal(c.validLobby(invalid),false);
});
test('ready/chat/reaction and ucuca actions cannot amplify a rapid guest flood',()=>{
 const {c,time}=validation(),peer={};
 for(const [message,delay] of [[{t:'game-data',payload:{kind:'ready'}},1000],[{t:'chat'},400],[{t:'react'},400],[{t:'game-data',payload:{type:'ucuca-word'}},100]]){
  const link={};time(0);assert.equal(c.allowGuestMessage(link,message),true);for(let i=0;i<500;i++)assert.equal(c.allowGuestMessage(link,message),false);
  time(delay-1);assert.equal(c.allowGuestMessage(link,message),false);time(delay);assert.equal(c.allowGuestMessage(link,message),true);
 }
 time(0);assert.equal(c.allowGuestMessage(peer,{t:'game-data',payload:{type:'ucuca-ready'}}),true);
 assert.equal(c.allowGuestMessage(peer,{t:'game-data',payload:{kind:'ready'}}),false);
 assert.equal(c.allowGuestMessage(peer,{t:'in',a:'L',n:1}),true);
});
function lifecycle(){
 const timers=new Map(),allCallbacks=[],sockets=[];let next=0,refreshes=0;
 const context=vm.createContext({E,performance:{now:()=>100},setTimeout(fn){timers.set(++next,fn);allCallbacks.push(fn);return next;},clearTimeout(id){timers.delete(id);},role:'guest',code:'ABCD',connectionGeneration:1,reconnectTimer:null,joiningLink:null,reconnectAllowed:true,conn:null,peer:null,activeGame:'wiggle',gameEpoch:9,roomRequest:null,watchers:[],matchTry:false,matched:false,linkLost:false,view:null,pending:[],names:['Ada','Bora'],gameIds:new Set(['bitbybit','ucuca','boop','wiggle']),REACTS:['heart'],window:{DewSession:{suspend(){}}},$:()=>({value:'Ada',hidden:true}),store(){},t:k=>k,myName:()=> 'Ada',voiceStop(){},show(){},syncRoomMedia(){},liveNow(){},refreshOverlay(){refreshes++;},envelope:m=>!!m&&typeof m==='object'&&typeof m.t==='string',notifySwitch(){},acceptGameData(){},applyRole(){},enterLobby(){},Net:{join(code){const handlers={};const s={code,open:false,closed:false,on(k,fn){handlers[k]=fn;return s;},send(){},close(){s.open=false;s.closed=true;handlers.close?.();},emit(k,v){if(k==='open')s.open=true;handlers[k]?.(v);}};sockets.push(s);return s;}}});
 vm.runInContext(boundaries+section('  function resetConnectionAttempts()', '  let runDifficulty')+section('  function guestJoin(', '  // *-*-*-*-*-*-*-*-*-*-*-* heartbeat'),context);
 const leave=section('    leave: function () {','    blockPeer: function () {').replace('leave: function','function leave').replace(/},\s*$/,'}');vm.runInContext(leave,context);
 return{c:context,timers,allCallbacks,sockets,get refreshes(){return refreshes;}};
}
test('joining a different room resets game epoch and obsolete join completion cannot take ownership',()=>{
 const h=lifecycle();h.c.guestJoin('WXYZ');assert.equal(h.c.gameEpoch,0);assert.equal(h.c.activeGame,'bitbybit');const first=h.sockets[0];
 h.c.guestJoin('EFGH');assert.equal(first.closed,true);first.emit('open');assert.equal(h.c.conn,null);
 h.sockets[1].emit('open');assert.equal(h.c.conn,h.sockets[1]);assert.equal(h.c.code,'EFGH');
 h.sockets[1].emit('data',{t:'lobby',names:null});h.sockets[1].emit('data',{t:'state',s:{},epoch:0});assert.equal(h.refreshes,0);
});
test('leave resets epoch and cancels stale reconnect even if its callback already queued',()=>{
 const h=lifecycle();h.c.scheduleReconnect(h.c.connectionGeneration);const stale=h.allCallbacks.at(-1);assert.equal(h.timers.size,1);
 h.c.leave();assert.equal(h.timers.size,0);assert.equal(h.c.gameEpoch,0);assert.equal(h.c.activeGame,'bitbybit');assert.equal(h.c.role,null);
 h.c.role='host';h.c.reconnectAllowed=true;stale();assert.equal(h.sockets.length,0);
 h.c.role='guest';h.c.guestJoin('QRST');const count=h.sockets.length;stale();assert.equal(h.sockets.length,count);
});
test('invite upgrades an offline solo host into a real room without treating it as already connected',async()=>{
 let opened=0;
 const c=vm.createContext({role:'host',code:'',peer:null,roomOpening:null,roomRequest:null,window:{DewSession:{info:()=>({code:'ABCD',role:'host'})}},hostOpen(tries,quick,request){opened++;c.code='ABCD';c.peer={};request.resolve(c.window.DewSession.info());}});
 const create=section('    createRoom: function () {','    leave: function () {').replace('createRoom: function','function createRoom').replace(/},\s*$/,'}');vm.runInContext(create,c);
 assert.equal((await c.createRoom()).code,'ABCD');assert.equal(opened,1);await c.createRoom();assert.equal(opened,1);
});
test('dewcade result event is emitted once without mutating or posting legacy score records',()=>{
 const events=[],writes=[],requests=[];
 const c=vm.createContext({ARCADE:true,role:'host',botOn:false,runDifficulty:'mixed',resultSent:false,lastRun:null,window:{dispatchEvent:e=>events.push(e)},CustomEvent:class{constructor(type,init){this.type=type;this.detail=init.detail;}},store:(...args)=>writes.push(args),navigator:{webdriver:false},fetch:(...args)=>{requests.push(args);return Promise.resolve();},fetchScores(){},setTimeout(){},renderScores(){}});
 vm.runInContext(section('  function recordScore(', '  // *-*-*-*-*-*-*-*-*-*-*-* games running right now'),c);
 const s={score:100,lines:2,together:1,players:[{name:'Ada'},{name:'Bora'}]};c.recordScore(s);c.recordScore(s);
 assert.equal(events.length,1);assert.equal(events[0].detail.difficulty,'mixed');assert.equal(events[0].detail.mode,'coop');assert.equal(writes.length,0);assert.equal(requests.length,0);
});
test('maximum ucuca snapshot and guest word remain below relay message and client limits',()=>{
 const payload={type:'ucuca-state',language:'tr',words:Array(101).fill('ğ'.repeat(40)),rights:0,hinted:[1,2,3],hintStep:3,hintWord:'ğ'.repeat(40)};
 const data=JSON.stringify({t:'game-data',game:'ucuca',epoch:100,payload});
 assert(Buffer.byteLength(data)<14000);assert(Buffer.byteLength(data)<65536);
 const word=JSON.stringify({t:'game-data',game:'ucuca',epoch:100,payload:{type:'ucuca-word',word:'ğ'.repeat(40)}});assert(Buffer.byteLength(word)<1024);
});
