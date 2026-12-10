// Exercise the production pause transition and broadcast without replacing the engine.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),E=require('../engine.js');
const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const section=(a,b)=>source.slice(source.indexOf(a),source.indexOf(b,source.indexOf(a)));
function harness(){
 const sent=[],guest={open:true,send:m=>sent.push(m)},watcher={open:true,send:m=>sent.push(m)};
 const c=vm.createContext({E,role:'host',activeGame:'bitbybit',gameEpoch:3,state:E.newGame(['Ada','Bora']),manualPaused:false,paused:false,suspended:false,away:-1,awaySeat:false,botOn:false,conn:guest,pending:[{n:1,a:'L'}],seen:[0,0],touchStops:[()=>c.touchStopped++],touchStopped:0,keysStopped:0,holdStopAll(){c.keysStopped++;},performance:{now:()=>1000},refreshOverlay(){},links:()=>[guest,watcher],lastSend:0,dirty:false,guestAck:0,names:['Ada','Bora'],guestName:'Bora',sendLobby(){}});
 vm.runInContext(section('  function sendState(', '  function hostStart(')+section('  function markHere(', '  function links('),c);
 return{c,sent};
}
test('host manual pause freezes input state and sends the pause to guest and watchers',()=>{
 const {c,sent}=harness();assert.equal(c.setManualPause(true),true);
 assert.equal(c.paused,true);assert.equal(c.manualPaused,true);assert.equal(c.pending.length,0);assert.equal(c.keysStopped,1);assert.equal(c.touchStopped,1);
 assert.equal(sent.length,2);assert(sent.every(m=>m.p===true&&m.epoch===3&&m.game==='bitbybit'));
 assert.equal(c.setManualPause(false),true);assert.equal(c.paused,false);assert(sent.slice(2).every(m=>m.p===false));assert.deepEqual([...c.seen],[1000,1000]);
});
test('guest/watchers, suspended games and malformed values cannot control the pause',()=>{
 for(const patch of [{role:'guest'},{role:'watch'},{suspended:true},{activeGame:'wiggle'},{state:null},{state:{over:true}},{away:1}]){
  const {c,sent}=harness();Object.assign(c,patch);assert.equal(c.setManualPause(true),false);assert.equal(sent.length,0);
 }
 const {c}=harness();for(const value of [null,1,'true',{}])assert.equal(c.setManualPause(value),false);
});
test('manual resume cannot bypass disconnect or AFK; returning presence does not erase manual pause',()=>{
 const {c}=harness();c.setManualPause(true);c.conn=null;
 assert.equal(c.setManualPause(false),false);assert.equal(c.manualPaused,true);assert.equal(c.paused,true);
 c.botOn=true;assert.equal(c.setManualPause(false),true,'explicit bot takeover can resume safely');
 c.setManualPause(true);c.away=0;c.markHere(0);assert.equal(c.away,-1);assert.equal(c.paused,true);assert.equal(c.manualPaused,true);
});
