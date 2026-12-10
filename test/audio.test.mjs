// Player contract tests with a fake Audio element; mobile playback needs browser/device checks.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {readFile} from 'node:fs/promises';
const source=(await readFile(new URL('../arcade/audio.js',import.meta.url),'utf8')).replace('export async function','async function');
const approved=[
 {id:'test-a',title:'Approved A',artist:'Test fixture',license:'test permission',src:'/audio/a.ogg'},
 {id:'test-b',title:'Approved B',artist:'Test fixture',license:'test permission',src:'/audio/b.ogg'}
];
function harness(tracks){
 const audios=[],fetches=[];
 class FakeAudio{
  constructor(){this.paused=true;this.preload='auto';this.playCalls=0;this.pauseCalls=0;this.attributes={};audios.push(this);}
  set src(value){this.attributes.src=value;}
  getAttribute(key){return this.attributes[key]??null;}
  removeAttribute(key){delete this.attributes[key];}
  async play(){this.playCalls++;this.paused=false;}
  pause(){this.pauseCalls++;this.paused=true;}
 }
 const elements=[];
 const document={createElement(tag){const el={tag,children:[],append(...children){this.children.push(...children);},options:[],add(option){this.options.push(option);if(this.options.length===1)this.value=option.value;}};elements.push(el);return el;}};
 const container={children:[],textContent:'',replaceChildren(){this.children=[];this.textContent='';},append(...children){this.children.push(...children);}};
 const context=vm.createContext({fetch:async url=>{fetches.push(url);return{json:async()=>({version:1,tracks})};},Audio:FakeAudio,Option:class{constructor(text,value){this.text=text;this.value=value;}},document,gameEffectsGain:{value:0.25},microphoneTrack:{enabled:true}});
 vm.runInContext(source,context);
 return{audios,fetches,elements,container,context,mount:lang=>context.mountAudio(container,lang)};
}
test('real empty soundtrack manifest creates no audio player, track or fabricated credits',async()=>{
 const actual=JSON.parse(await readFile(new URL('../audio/tracks.json',import.meta.url),'utf8'));
 assert.deepEqual(actual.tracks,[]);
 for(const lang of ['en','tr']){const h=harness(actual.tracks);await h.mount(lang);assert.equal(h.audios.length,0);assert.equal(h.container.children.length,2);assert(h.container.children[1].textContent.length>0);assert.equal(h.container.children[0].children[0].type,'range');assert.deepEqual(h.fetches,['/audio/tracks.json']);}
});
test('valid tracks load no source and do not play until an explicit click',async()=>{
 const h=harness(approved);await h.mount('en');const [audio]=h.audios;const select=h.container.children.find(e=>e.tag==='select'),play=h.container.children.find(e=>e.tag==='button');
 assert.equal(audio.preload,'none');assert.equal(audio.getAttribute('src'),null);assert.equal(audio.playCalls,0);assert.equal(select.options.length,2);assert.deepEqual(h.fetches,['/audio/tracks.json']);
 await play.onclick();assert.equal(audio.getAttribute('src'),'/audio/a.ogg');assert.equal(audio.playCalls,1);assert.equal(play.textContent,'Pause');
 await play.onclick();assert.equal(audio.paused,true);assert.equal(play.textContent,'Play');assert.equal(audio.playCalls,1);
});
test('music volume is separate from effects and microphone, and adjusting volume never plays',async()=>{
 const h=harness(approved);await h.mount('tr');const [audio]=h.audios;const volume=h.container.children.find(e=>e.tag==='input');
 assert.equal(audio.volume,0.5);volume.value='0.15';volume.oninput();assert.equal(audio.volume,0.15);assert.equal(audio.playCalls,0);assert.equal(audio.getAttribute('src'),null);
 assert.equal(h.context.gameEffectsGain.value,0.25);assert.equal(h.context.microphoneTrack.enabled,true);
});
test('changing track pauses and clears the old source without starting or loading the new one',async()=>{
 const h=harness(approved);await h.mount('en');const [audio]=h.audios;const select=h.container.children.find(e=>e.tag==='select'),play=h.container.children.find(e=>e.tag==='button');
 await play.onclick();select.value='/audio/b.ogg';select.onchange();assert.equal(audio.paused,true);assert.equal(audio.getAttribute('src'),null);assert.equal(audio.playCalls,1);assert.equal(play.textContent,'Play');
 await play.onclick();assert.equal(audio.getAttribute('src'),'/audio/b.ogg');assert.equal(audio.playCalls,2);
});
test('entries without permission metadata or outside the audio path create no player',async()=>{
 const h=harness([{...approved[0],license:''},{...approved[0],src:'https://example.test/track.mp3'}]);await h.mount('en');assert.equal(h.audios.length,0);assert.equal(h.container.children.filter(e=>e.tag==='select'||e.tag==='button').length,0);
});
