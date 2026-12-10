import { dene, duzelt, sonHarf, hataYazisi, ILK_KELIMELER } from './core/kural.mjs';
import { ipucuSec, ipucuGoster, IPUCU_HAKKI } from './core/ipucu.mjs';

const KEY = 'ucuca.zincirler.v1';
const alphabet = 'abcçdefgğhıijklmnoöprsştuüvyz';
const colors = ['#c61d34','#b95400','#876800','#327c10','#007b63','#08739d','#2563c6','#b82c73','#b33e20'];
export const MAX_WORDS = 1001; // Includes the seeded first word; API scores exclude it.
export const MAX_STATE_BYTES = 12500; // Leaves room for the session envelope below 16 KiB.
const encodedSize = value => new TextEncoder().encode(JSON.stringify(value)).length;
function boundedState(value) {
  return encodedSize({language:value.language,words:value.words,rights:value.rights,hinted:value.hinted,hintStep:value.hintStep,hintWord:value.hintWord}) <= MAX_STATE_BYTES;
}
const copy = {
  tr: { placeholder:'bir kelime yaz', add:'koy', hint:'ipucu', next:'yeni zincir', words:'kelime', loading:'sözlük yükleniyor', retry:'sözlüğü tekrar yükle', failed:'Sözlük yüklenemedi.', noHint:'bu harfle ipucu yok', best:'bu cihazdaki rekor', help:'Son harfle başlayan bir kelime yaz. Aynı kelimeyi iki kez kullanma. ğ’den sonra g gelir.', required:'ile başla', paused:'oyun duraklatıldı' },
  en: { placeholder:'type a word', add:'add', hint:'hint', next:'new chain', words:'words', loading:'loading dictionary', retry:'retry dictionary', failed:'Dictionary could not load.', noHint:'no hint for this letter', best:'best on this device', help:'Start with the last letter. Each word can be used once.', required:'start with', paused:'game paused' },
};

export function readRecords(storage) {
  try {
    const records = JSON.parse(storage.getItem(KEY) || '[]');
    return Array.isArray(records) ? records.filter(r => r && Array.isArray(r.kelimeler) && r.kelimeler.length > 1 && r.kelimeler.every(w => typeof w === 'string' && w.length < 100) && typeof r.tarih === 'string' && Number.isFinite(r.kisi)).slice(0, 50) : [];
  } catch { return []; }
}

export function validSnapshot(value) {
  return !!value && (value.language === 'tr' || value.language === 'en') && Array.isArray(value.words) && value.words.length > 0 && value.words.length <= MAX_WORDS && value.words.every(w => typeof w === 'string' && /^[a-zçğıöşü]{2,40}$/.test(w)) && Number.isInteger(value.rights) && value.rights >= 0 && value.rights <= 3 && Number.isInteger(value.hintStep) && value.hintStep >= 0 && value.hintStep <= 3 && (value.hintWord === null || (typeof value.hintWord === 'string' && /^[a-zçğıöşü]{2,40}$/.test(value.hintWord))) && Array.isArray(value.hinted) && value.hinted.length <= 3 && value.hinted.every(n=>Number.isInteger(n) && n >= 0 && n < value.words.length) && boundedState(value);
}

export function mount(container, { lang = 'en', onResult = () => {}, session = null, initialState = null } = {}) {
  let language = lang === 'tr' ? 'tr' : 'en';
  let words, rights, hinted, hintStep, hintWord, dictionary, candidates, paused = false, dead = false, loadId = 0;
  const role = () => session?.info().role || null;
  const host = () => role() === null || role() === 'host';
  let synchronized = host(), recorded = false, recordId = new Date().toISOString(), remoteRoundId = null, pendingSubmission = null;
  let renderedChain = '', feedbackAnimation = null, previousBest = 0;
  const send = payload => {if(role() && new TextEncoder().encode(JSON.stringify(payload)).length <= 14000)session.send(payload);};
  function broadcast() { if(role()==='host') send({type:'ucuca-state',language,words:[...words],rights,hinted:[...hinted],hintStep,hintWord,recordId}); }
  let storage;
  try { storage = window.localStorage; } catch {}
  const root = document.createElement('section');
  root.className = 'ucuca-game';
  root.setAttribute('aria-label', 'ucuca');
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = new URL('./style.css', import.meta.url).href;
  root.append(style);
  function element(tag, cls, parent = root) {
    const el = document.createElement(tag); el.className = cls; parent.append(el); return el;
  }
  const header = element('div','ucuca-top');
  const title = element('h1','ucuca-title',header);
  const languages = element('div','ucuca-languages',header);
  const languageButtons = ['tr','en'].map(l => {
    const b = element('button','',languages); b.type='button'; b.textContent=l; b.setAttribute('aria-label',l==='tr'?'Türkçe':'English');
    b.onclick=()=>setLanguage(l); return b;
  });
  const help = element('p','ucuca-help');
  const summary = element('p','ucuca-summary');
  const desk = element('div','ucuca-desk');
  const form = element('form','ucuca-form',desk);
  const required = element('span','ucuca-required',form); required.setAttribute('aria-hidden','true');
  const input = element('input','ucuca-input',form);
  input.type='text'; input.maxLength=40; input.autocomplete='off'; input.autocapitalize='none'; input.spellcheck=false;
  const add = element('button','ucuca-add',form); add.type='submit';
  const actions = element('div','ucuca-actions',desk);
  const hintButton = element('button','',actions); hintButton.type='button';
  const next = element('button','',actions); next.type='button';
  const retry = element('button','',actions); retry.type='button'; retry.hidden=true;
  const status = element('p','ucuca-status',desk); status.setAttribute('role','status'); status.setAttribute('aria-live','polite');
  const hint = element('p','ucuca-hint',desk);
  const chainLabel = element('p','ucuca-chain-label');
  const chain = element('ol','ucuca-chain'); chain.setAttribute('aria-label', language==='tr'?'kelime zinciri':'word chain');
  const historyNote = element('p','ucuca-history-note');
  container.append(root);
  function letters(el, text) {
    el.replaceChildren();
    for (const letter of text) {
      const span = document.createElement('span'); span.textContent=letter;
      const i=alphabet.indexOf(letter); span.style.color=i < 0?'#222':colors[i % colors.length]; el.append(span);
    }
  }
  function focus() { if(!dead && !paused) input.focus({preventScroll:true}); }
  function errorText(error) {
    return error==='sozluk' ? (language==='tr'?'Bu kelime sözlüğümüzde bulunamadı. Başka bir kelime dene.':'This word is missing from our dictionary. Try another word.') : hataYazisi(error,words,language);
  }
  function feedback(kind) {
    root.setAttribute('data-feedback',kind);
    feedbackAnimation?.cancel();
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if(!reduced && desk.animate) feedbackAnimation=desk.animate(kind==='error'?[{transform:'translateX(0)'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'translateX(0)'}]:[{transform:'translateY(0)'},{transform:'translateY(-3px)'},{transform:'translateY(0)'}],{duration:240,easing:'steps(4)'});
  }
  function refresh() {
    const t=copy[language];
    letters(title,'ucuca!'); help.textContent=t.help;
    input.setAttribute('aria-label',t.placeholder); input.placeholder=language==='tr'?sonHarf(words.at(-1))+' '+t.required:t.required+' '+sonHarf(words.at(-1));
    letters(required,sonHarf(words.at(-1))); add.textContent=t.add; next.textContent=t.next;
    hintButton.textContent=t.hint+' '+rights; retry.textContent=t.retry;
    const inactive=paused || !synchronized || role()==='watch' || words.length>=MAX_WORDS;
    hintButton.disabled=inactive || !dictionary || rights<=0 || hintStep>=3;
    add.disabled=inactive || !dictionary; input.disabled=paused || role()==='watch' || words.length>=MAX_WORDS; next.disabled=paused || !host();
    languageButtons.forEach((b,i)=>{b.setAttribute('aria-pressed',String(['tr','en'][i]===language));b.disabled=paused || !host();});
    const best=readRecords(storage).filter(r=>(r.dil || 'tr')===language).reduce((n,r)=>Math.max(n,r.kelimeler.length-1),0);
    previousBest=best;
    summary.textContent=(words.length-1)+' '+(language==='en' && words.length===2?'word':t.words)+' · '+t.best+': '+Math.max(best,words.length-1);
    chainLabel.textContent=language==='tr'?'zincirin ucu':'the end of your chain';
    chain.setAttribute('aria-label',language==='tr'?'kelime zinciri, en yeni kelime önce':'word chain, latest word first');
    historyNote.textContent=words.length>100?(language==='tr'?'Son 100 kelime gösteriliyor. Zincirin tamamı korunuyor.':'Showing the latest 100 words. Your full chain is preserved.') : (role() ? (language==='tr'?'İki oyuncu, tek zincir. Sıranı beklemene gerek yok.':'Two players, one chain. No need to wait for a turn.') : '');
    chain.hidden=!synchronized;
    const chainKey=words.join('|')+':'+hinted.join(',');
    if(chainKey===renderedChain)return;
    const grew=!!renderedChain && words.length>1;
    renderedChain=chainKey;
    chain.replaceChildren();
    words.slice().reverse().slice(0,100).forEach((word,index)=>{
      const li=element('li','',chain); letters(li,word);
      li.setAttribute('data-number',String(words.length-1-index));
      li.setAttribute('aria-label',word);
      if(index===0){li.setAttribute('data-latest','true');if(grew)li.setAttribute('data-arrived','true');}
      if(hinted.includes(words.length-1-index)) {const mark=element('small','',li);mark.textContent=' ?';}
    });
  }
  function reset() {
    const starters=ILK_KELIMELER[language]; words=[starters[Math.floor(Math.random()*starters.length)]];
    rights=IPUCU_HAKKI; hinted=[]; hintStep=0; hintWord=null; dictionary=null; candidates=null;recorded=false;recordId=new Date().toISOString();
    renderedChain='';root.setAttribute('data-feedback','idle');input.value=''; hint.textContent=''; status.textContent=copy[language].loading; refresh(); focus();
  }
  async function loadDictionary() {
    const id=++loadId; retry.hidden=true; status.textContent=copy[language].loading;
    try {
      const loader=await (language==='tr'?import('./core/tr.mjs'):import('./core/en.mjs'));
      const module=await loader.load();
      if(dead || id!==loadId)return;
      dictionary=new Set(module.KELIMELER.split('\n')); candidates=module.IPUCU.split('\n'); status.textContent=''; refresh();
    } catch { if(dead || id!==loadId)return; status.textContent=copy[language].failed; retry.hidden=false; }
  }
  function finish() {
    if(words.length<2 || recorded || !host())return;
    recorded=true;
    const timestamp=recordId;
    let unchanged=false;
    try {
      const records=readRecords(storage);
      const old=records.find(r=>r.tarih===timestamp && (r.dil || 'tr')===language);
      unchanged=!!old && old.kelimeler.length===words.length && old.kelimeler.every((w,i)=>w===words[i]);
      if(!unchanged){
        const nextRecords=records.filter(r=>r!==old);
        nextRecords.push({kelimeler:[...words],kisi:role()?2:1,tarih:timestamp,dil:language});
        nextRecords.sort((a,b)=>b.kelimeler.length-a.kelimeler.length);storage?.setItem(KEY,JSON.stringify(nextRecords.slice(0,50)));
      }
    } catch {}
    if(unchanged)return;
    onResult({game:'ucuca',gameVersion:'1',mode:role()?'coop':'solo',difficulty:language,players:role()?2:1,result:'completed',score:words.length-1,timestamp,verification:'unverified'});
  }
  function setLanguage(nextLanguage) {
    if(dead || paused || !host() || !['tr','en'].includes(nextLanguage))return false;
    if(nextLanguage===language)return true;
    finish();language=nextLanguage;reset();loadDictionary();broadcast();return true;
  }
  function snapshot() {return {language,words:[...words],rights,hinted:[...hinted],hintStep,hintWord,recordId};}
  form.onsubmit=e=>{
    e.preventDefault(); if(paused || dead || !synchronized || role()==='watch')return;
    if(!dictionary){status.textContent=copy[language].loading;focus();return;}
    if(session && !host()){pendingSubmission={word:duzelt(input.value,language),length:words.length};send({type:'ucuca-word',word:input.value});focus();return;}
    submit(input.value);
  };
  function submit(word, remote = false) {
    if(paused || !dictionary || typeof word!=='string' || word.length>40 || words.length>=MAX_WORDS)return;
    const result=dene(words,word,language,dictionary);
    if('hata' in result){status.textContent=errorText(result.hata);feedback('error');send({type:'ucuca-error',error:result.hata});focus();return;}
    // Reserve the largest possible hint so a later hint cannot overflow a valid chain.
    if(!boundedState({language,words:[...words,result.kelime],rights:0,hinted:[0,1,2],hintStep:3,hintWord:'ş'.repeat(40)})) {
      finish();status.textContent=language==='tr'?'Zincirin kaydedildi. Odanın veri sınırına ulaştın; yeni bir zincir açabilirsin.':'Chain saved. This room’s data limit is reached; start a fresh chain.';
      send({type:'ucuca-error',error:'capacity'});feedback('error');return;
    }
    if(hintStep>0)hinted.push(words.length);
    words.push(result.kelime); recorded=false;if(!remote)input.value=''; hintWord=null;hintStep=0;hint.textContent='';status.textContent='';refresh();if(!remote)focus();broadcast();
    feedback('success');
    if(words.length-1>previousBest && words.length>2)status.textContent=language==='tr'?'Yeni rekor — zinciri büyütmeye devam!':'A new best — keep the chain growing!';
    else if((words.length-1)%10===0)status.textContent=language==='tr'?(words.length-1)+' kelime birbirine bağlandı!':(words.length-1)+' words connected!';
    if(words.length>=MAX_WORDS){finish();status.textContent=language==='tr'?'1000 kelime! Zincirin kaydedildi.':'1000 words! Your chain is saved.';refresh();}
  }
  hintButton.onclick=()=>{
    if(role()==='watch' || !synchronized)return;
    if(session && !host()){send({type:'ucuca-hint'});return;}
    takeHint();
  };
  function takeHint() {
    if(paused || !dictionary || rights<=0 || hintStep>=3)return;
    if(!hintWord)hintWord=ipucuSec(candidates.filter(w=>w[0]===sonHarf(words.at(-1))),words,language);
    if(!hintWord){status.textContent=copy[language].noHint;return;}
    rights--;hintStep++;letters(hint,ipucuGoster(hintWord,hintStep).join(' '));refresh();feedback('hint');focus();broadcast();
  }
  next.onclick=()=>{if(paused || !host())return;finish();reset();loadDictionary();broadcast();};
  retry.onclick=()=>loadDictionary();
  reset();
  if(host() && validSnapshot(initialState)) {
    language=initialState.language;words=[...initialState.words];rights=initialState.rights;hinted=[...initialState.hinted];hintStep=initialState.hintStep;hintWord=initialState.hintWord;
    if(typeof initialState.recordId==='string' && initialState.recordId.length<=40 && Number.isFinite(Date.parse(initialState.recordId)))recordId=initialState.recordId;
    if(hintWord && hintStep)letters(hint,ipucuGoster(hintWord,hintStep).join(' '));
    refresh();
  }
  loadDictionary();
  const unsubscribe = session?.onData(({payload,player})=>{
    if(dead || !payload || typeof payload!=='object')return;
    if(host()) {
      if(payload.type==='ucuca-ready')broadcast();
      if(player===1 && payload.type==='ucuca-word')submit(payload.word,true);
      if(player===1 && payload.type==='ucuca-hint')takeHint();
      return;
    }
    if(player!==0)return;
    if(payload.type==='ucuca-state' && validSnapshot(payload)) {
      const changed=language!==payload.language;
      const incomingRoundId=typeof payload.recordId==='string' && payload.recordId.length<=40 && Number.isFinite(Date.parse(payload.recordId))?payload.recordId:null;
      const resetChain=changed || (synchronized && (!words.every((word,index)=>payload.words[index]===word) || (incomingRoundId && remoteRoundId && incomingRoundId!==remoteRoundId)));
      const accepted=pendingSubmission && !resetChain && payload.words.slice(pendingSubmission.length).includes(pendingSubmission.word);
      // Ready/duplicate/hint snapshots must not erase a draft typed between messages.
      // Even an acknowledgement must preserve a newer draft typed after submission.
      if(resetChain || (accepted && duzelt(input.value,language)===pendingSubmission.word))input.value='';
      if(resetChain || accepted)pendingSubmission=null;
      if(incomingRoundId)remoteRoundId=incomingRoundId;
      const gained=payload.words.length>words.length;
      synchronized=true;
      language=payload.language;words=[...payload.words];rights=payload.rights;hinted=[...payload.hinted];hintStep=payload.hintStep;hintWord=payload.hintWord;
      status.textContent='';hint.textContent='';
      if(hintWord && hintStep)letters(hint,ipucuGoster(hintWord,hintStep).join(' '));
      if(changed){dictionary=null;loadDictionary();}
      refresh();
      if(gained)feedback('success');
      if(words.length>=MAX_WORDS)status.textContent=language==='tr'?'1000 kelime! Zincirin kaydedildi.':'1000 words! Your chain is saved.';
    }
    if(payload.type==='ucuca-error' && ['bos','harf','kisa','baslangic','tekrar','sozluk','capacity'].includes(payload.error)){pendingSubmission=null;status.textContent=payload.error==='capacity'?(language==='tr'?'Zincir kaydedildi. Oda sahibi yeni zincir açabilir.':'Chain saved. The host can start a fresh chain.'):errorText(payload.error);feedback('error');}
  });
  if(session){if(host())broadcast();else send({type:'ucuca-ready'});}
  return {
    setLanguage,snapshot,finish,
    pause(){paused=true;refresh();status.textContent=copy[language].paused;},
    resume(){paused=false;refresh();status.textContent='';focus();},
    destroy(){if(dead)return;finish();dead=true;loadId++;feedbackAnimation?.cancel();if(typeof unsubscribe==='function')unsubscribe();root.remove();},
  };
}
