import test from 'node:test';
import assert from 'node:assert/strict';
import { dene, duzelt, sonHarf } from './core/kural.mjs';
import { ipucuSec, ipucuGoster } from './core/ipucu.mjs';
import { readRecords, validSnapshot, stateMessage, isMilestone, nextMilestone, MAX_WORDS, NET_BYTES, NET_WINDOW } from './index.mjs';
import { normalizeInput, baseForm, judge, withExtra, asciiTurkish, EXTRA } from './words.mjs';
import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { decodeDictionary } from './dictionary.mjs';

test('exported dictionaries validate real chains and reject invented words',async()=>{
  for(const [lang,chain,bad,count] of [
    ['tr',['elma','armut','tavuk','kalem','masa','ayna','ağaç','çorba','ateş','şeker','resim','mısır','radyo','okul','limon','nar','roman','nane','erik','kedi','ilaç','çay','yağ','gemi'],'iretir',26861],
    ['en',['apple','egg','garden','night'],'tgggxx',172823],
  ]) {
    const module=await import('./core/'+lang+'.mjs');
    const data=await module.load(async url=>({ok:true,text:()=>readFile(url,'utf8')}));
    const dictionary=new Set(data.KELIMELER.split('\n'));
    assert.equal(dictionary.size,count);
    chain.forEach((word,i)=>assert.deepEqual(dene(chain.slice(0,i),word,lang,dictionary),{kelime:word}));
    assert.deepEqual(dene(chain,bad,lang,dictionary),{hata:'sozluk'});
    assert.ok(data.IPUCU.split('\n').every(word=>dictionary.has(word)));
  }
});
test('decoded full dictionaries and hint ordering exactly match canonical source digests',async()=>{
  const manifest=JSON.parse(await readFile(new URL('./core/manifest.json',import.meta.url),'utf8'));
  const hash=value=>createHash('sha256').update(value).digest('hex');
  for(const entry of manifest.files.filter(entry=>entry.data)){
    const encoded=await readFile(new URL('./core/'+entry.data.output,import.meta.url),'utf8');
    const data=decodeDictionary(encoded);
    assert.equal(hash(encoded),entry.data.sha256);
    assert.equal(hash(data.KELIMELER),entry.data.wordsSha256);
    assert.equal(hash(data.IPUCU),entry.data.hintsSha256);
  }
});
test('dictionary decoder rejects corrupt prefix and content',()=>{
  for(const value of ['', '!a', '#apple', '!<script>',null])assert.throws(()=>decodeDictionary(value));
});
test('dictionary loader retries a failed data fetch',async()=>{
  const module=await import('./core/tr.mjs?retry-test');let attempts=0;
  await assert.rejects(module.load(async()=>{attempts++;return {ok:false};}));
  const data=await module.load(async url=>{attempts++;return {ok:true,text:()=>readFile(url,'utf8')};});
  assert.equal(attempts,2);assert.ok(data.KELIMELER.split('\n').includes('elma'));
});
test('normalization and cooperative-chain compatibility remain canonical',()=>{
  assert.equal(duzelt('  KÂĞIT '),'kağıt');assert.equal(duzelt('İNCİ'),'inci');assert.equal(sonHarf('yağ'),'g');
  assert.deepEqual(dene(['elma','armut','tavuk','kale'],'elma'),{hata:'tekrar'});
  assert.equal(ipucuSec(['dağ','davul'],['kod'],'tr',()=>0),'davul');
  assert.deepEqual(ipucuGoster('ilaç',2),['i','l','a','_']);
});
test('legacy records retained and malformed storage rejected',()=>{
  const good={kelimeler:['elma','armut'],kisi:2,tarih:'2026-11-25T12:00:00Z'};
  assert.deepEqual(readRecords({getItem:()=>JSON.stringify([good,null,{kelimeler:'x'}])}),[good]);
  assert.deepEqual(readRecords({getItem:()=>'{'}),[]);
  assert.deepEqual(readRecords({getItem:()=>'{"unexpected":true}'}),[]);
  assert.deepEqual(readRecords(undefined),[]);
});
test('room snapshots bound word, chain and hint data; long chains travel as byte-capped tails',()=>{
  const snapshot={language:'tr',words:['elma','armut'],rights:3,hinted:[],hintStep:0,hintWord:null};
  assert.equal(validSnapshot(snapshot),true);
  for(const patch of [{words:[]},{words:Array(MAX_WORDS+2).fill('elma')},{words:['<script>']},{words:['a'.repeat(41)]},{rights:4},{hinted:[999]},{language:'fr'},{hintWord:{}},{total:1},{total:MAX_WORDS+2},{total:2.5},{by:[0]},{by:[0,2]},{hinted:[0,0,0,0]}])assert.equal(validSnapshot({...snapshot,...patch}),false,JSON.stringify(patch).slice(0,60));
  assert.equal(validSnapshot({...snapshot,words:Array(150).fill('elma')}),true,'local snapshots are no longer capped at 100 words');
  assert.equal(validSnapshot({...snapshot,total:900,hinted:[850]},{network:true}),true,'tail of a 900-word chain');
  assert.equal(validSnapshot({...snapshot,words:Array(NET_WINDOW+1).fill('elma')},{network:true}),false,'word window');
  assert.equal(validSnapshot({...snapshot,words:Array(NET_WINDOW).fill('ş'.repeat(40))},{network:true}),false,'byte cap');
  const longest=Array.from({length:MAX_WORDS+1},()=>'ş'.repeat(40));
  const message=stateMessage({language:'tr',words:longest,by:longest.map(()=>0),offset:0,rights:3,hinted:[],hintStep:0,hintWord:null,recordId:'2026-12-10T12:00:00.000Z'});
  const size=new TextEncoder().encode(JSON.stringify(message)).length;
  assert.ok(size<=NET_BYTES && NET_BYTES<16384,'below the session 16,384-character payload cap: '+size);
  assert.equal(message.total,MAX_WORDS+1);assert.ok(message.words.length<NET_WINDOW);assert.equal(validSnapshot(message,{network:true}),true);
  const everyday=Array.from({length:3000},(_,i)=>'kelime'+'abcçdefgğh'[i%10]);
  assert.equal(stateMessage({language:'tr',words:everyday,by:everyday.map(()=>0),offset:0,rights:3,hinted:[],hintStep:0,hintWord:null,recordId:'2026-12-10T12:00:00.000Z'}).words.length,NET_WINDOW,'typical words fill the whole window');
});
test('milestones mark the chain without capping it',()=>{
  assert.deepEqual([9,10,25,50,75,100,125,150,450].map(isMilestone),[false,true,true,true,true,true,false,true,true]);
  assert.deepEqual([0,10,99,100,149,150].map(nextMilestone),[10,25,100,150,150,200]);
});
test('input normalization repairs encodings of the same letters, never accepts more words',async()=>{
  assert.equal(normalizeInput('LİME','en'),'LiME');
  assert.equal(duzelt(normalizeInput('LİME','en'),'en'),'lime');
  assert.equal(duzelt(normalizeInput('çiçek'.normalize('NFD'),'tr'),'tr'),'çiçek');
  assert.equal(normalizeInput(' elma. ','tr'),'elma');
  assert.equal(normalizeInput('“kitap”','tr'),'kitap');
  assert.equal(normalizeInput('ka​lem','tr'),'kalem');
  assert.equal(normalizeInput("ali'nin",'tr'),"ali'nin",'inner apostrophes stay and are rejected by the canonical rule');
  const tr=await import('./core/tr.mjs');const data=await tr.load(async url=>({ok:true,text:()=>readFile(url,'utf8')}));const dictionary=new Set(data.KELIMELER.split('\n'));
  for(const [word,base] of [['kitaplar','kitap'],['evde','ev'],['okula','okul'],['çocuklar','çocuk'],['arabam','araba'],['geldi','gelmek'],['yapıyor','yapmak'],['seviyorum','sevmek'],['gel','gelmek'],['yürü','yürümek']]){
    assert.deepEqual(dene([],word,'tr',dictionary),{hata:'sozluk'},word+' stays rejected');
    assert.equal(baseForm(word,'tr',dictionary)?.base,base,word);
  }
  for(const invented of ['iretir','ereter','tgggxx','kalemzz','qwerty','blablalar'])assert.equal(baseForm(invented,'tr',dictionary),null,invented);
  assert.equal(baseForm('kitaplar','en',dictionary),null);
});
test('allowlist adds only missing headwords; judge keeps the canonical rule and resolves keyboard readings',async()=>{
  const lists={};
  for(const lang of ['tr','en']){
    const module=await import('./core/'+lang+'.mjs');const data=await module.load(async url=>({ok:true,text:()=>readFile(url,'utf8')}));
    lists[lang]=new Set(data.KELIMELER.split('\n'));
    assert.equal(new Set(EXTRA[lang]).size,EXTRA[lang].length,lang+' allowlist has no duplicates');
    for(const word of EXTRA[lang]){
      assert.match(word,lang==='tr'?/^[abcçdefgğhıijklmnoöprsştuüvyz]{2,40}$/:/^[a-z]{2,40}$/,word);
      assert.equal(lists[lang].has(word),false,word+' is already canonical; drop it from EXTRA');
    }
  }
  const tr=withExtra(lists.tr,'tr'),en=withExtra(lists.en,'en');
  assert.deepEqual(dene([],'internet','tr',lists.tr),{hata:'sozluk'},'canonical rule unchanged');
  assert.deepEqual(judge([],'internet','tr',tr),{kelime:'internet'});
  assert.deepEqual(judge([],'Email','en',en),{kelime:'email'});
  assert.deepEqual(judge([],'BILGISAYAR','tr',tr),{kelime:'bilgisayar'},'caps from a non-Turkish keyboard');
  assert.deepEqual(judge([],'KIRMIZI','tr',tr),{kelime:'kırmızı'},'canonical reading first');
  assert.deepEqual(judge(['elma'],'ILIK','tr',tr),{hata:'baslangic'});
  assert.deepEqual(judge([],'mılk','en',en),{kelime:'milk'},'Turkish dotless i key in English');
  assert.deepEqual(judge([],'kitaplar','tr',tr),{hata:'sozluk'},'inflection stays an upstream rule question');
  assert.equal(asciiTurkish('cicek',tr),'çiçek');assert.equal(asciiTurkish('agac',tr),'ağaç');assert.equal(asciiTurkish('kopek',tr),'köpek');
  assert.equal(asciiTurkish('qwerty',tr),null);
});
test('round pressure: fuse length, costly misses and a bot that only plays canonical words',async()=>{
  const { fuseMs, COSTLY, botMove, byFirstLetter, thinkMs, BOT } = await import('./round.mjs');
  assert.deepEqual([0,10,30,100].map(fuseMs),[20000,16000,8000,8000]);
  assert.deepEqual(COSTLY,['sozluk','baslangic','tekrar'],'typos (bos, harf, kisa) never cost a heart');
  assert.ok(thinkMs('hard',8000,()=>1)<=5600);assert.equal(BOT.hard.fumble,0);
  for(const lang of ['tr','en']){
    const data=await (await import('./core/'+lang+'.mjs')).load(async url=>({ok:true,text:()=>readFile(url,'utf8')}));
    const list=data.KELIMELER.split('\n'),dictionary=new Set(list),index=byFirstLetter(list),common=byFirstLetter(data.IPUCU.split('\n'));
    let seed=7;const rng=()=>((seed=(seed*1664525+1013904223)>>>0)/4294967296);
    for(const level of ['easy','normal','hard']){
      const chain=[lang==='tr'?'elma':'apple'];
      for(let i=0;i<12;i++){const word=botMove({chain,lang,dictionary,index,common,level,rng});assert.ok(word,level+' finds a word after '+chain.at(-1));assert.deepEqual(dene(chain,word,lang,dictionary),{kelime:word});chain.push(word);}
    }
  }
});
