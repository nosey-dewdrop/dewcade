import test from 'node:test';
import assert from 'node:assert/strict';
import { dene, duzelt, sonHarf } from './core/kural.mjs';
import { ipucuSec, ipucuGoster } from './core/ipucu.mjs';
import { readRecords, validSnapshot } from './index.mjs';

test('exported dictionaries validate real chains and reject invented words',async()=>{
  for(const [lang,chain,bad,count] of [
    ['tr',['elma','armut','tavuk','kalem','masa','ayna','ağaç','çorba','ateş','şeker','resim','mısır','radyo','okul','limon','nar','roman','nane','erik','kedi','ilaç','çay','yağ','gemi'],'iretir',26861],
    ['en',['apple','egg','garden','night'],'tgggxx',172823],
  ]) {
    const data=await import('./core/'+lang+'.mjs');
    const dictionary=new Set(data.KELIMELER.split('\n'));
    assert.equal(dictionary.size,count);
    chain.forEach((word,i)=>assert.deepEqual(dene(chain.slice(0,i),word,lang,dictionary),{kelime:word}));
    assert.deepEqual(dene(chain,bad,lang,dictionary),{hata:'sozluk'});
    assert.ok(data.IPUCU.split('\n').every(word=>dictionary.has(word)));
  }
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
test('room snapshots bound word, chain and hint data',()=>{
  const snapshot={language:'tr',words:['elma','armut'],rights:3,hinted:[],hintStep:0,hintWord:null};
  assert.equal(validSnapshot(snapshot),true);
  for(const patch of [{words:[]},{words:Array(102).fill('elma')},{words:['<script>']},{words:['a'.repeat(41)]},{rights:4},{hinted:[999]},{language:'fr'},{hintWord:{}}])assert.equal(validSnapshot({...snapshot,...patch}),false);
  const maximum={...snapshot,words:Array(101).fill('ş'.repeat(40))};
  assert.equal(validSnapshot(maximum),true);
  assert.ok(new TextEncoder().encode(JSON.stringify(maximum)).length<14000);
});
