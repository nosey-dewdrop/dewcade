import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../app.js',import.meta.url),'utf8');
const begin=source.indexOf('  function syncMediaTransmission()');
const end=source.indexOf('  function voiceSend(',begin);
function setup(stranger=true){
 const audio={kind:'audio',enabled:true},video={kind:'video',enabled:true},attached=[];
 const context=vm.createContext({micTrack:audio,camTrack:video,micOn:true,camOn:true,themMic:false,themCam:false,micSender:null,camSender:null,mediaGeneration:0,mediaWork:Promise.resolve(),stranger:()=>stranger,MediaStream:class{constructor(tracks){this.tracks=tracks;}},voicePc:()=>({addTrack(track){attached.push(track);return{track,replaceTrack(next){this.track=next;return Promise.resolve();}};}})});
 vm.runInContext(source.slice(begin,end),context);
 return {context,audio,video,attached,sync:()=>vm.runInContext('syncMediaTransmission()',context)};
}
test('stranger tracks are disabled and unattached until both opt in',async()=>{
 const h=setup();await h.sync();assert.equal(h.audio.enabled,false);assert.equal(h.video.enabled,false);assert.equal(h.attached.length,0);
 h.context.themMic=true;await h.sync();assert.equal(h.audio.enabled,true);assert.equal(h.video.enabled,false);assert.deepEqual(h.attached,[h.audio]);
 h.context.themCam=true;await h.sync();assert.equal(h.video.enabled,true);assert.deepEqual(h.attached,[h.audio,h.video]);
});
test('revoking consent immediately disables and then detaches the outgoing track',async()=>{
 const h=setup();h.context.themMic=true;h.context.themCam=true;await h.sync();h.context.themMic=false;const work=h.sync();assert.equal(h.audio.enabled,false);await work;assert.equal(h.context.micSender.track,null);assert.equal(h.context.camSender.track,h.video);
});
test('friend rooms preserve one-sided opt-in and queued obsolete generation is ignored',async()=>{
 const h=setup(false);await h.sync();assert.equal(h.attached.length,2);
 const stale=setup();stale.context.themMic=true;const work=stale.sync();stale.context.mediaGeneration++;await work;assert.equal(stale.attached.length,0);
});
