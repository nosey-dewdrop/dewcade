import {games,findGame} from './registry.js';
import {mountAudio} from './audio.js';
import {count} from './metrics.js';
import {icon,iconURL} from './icons.js';
import {sfx,setSfx,sfxEnabled,onSfxChange,stopRoomTone} from '../games/common/sfx.js';
import * as px from '../games/common/pixel.js';
const $=id=>document.getElementById(id);
const arrivingGuest=new URLSearchParams(location.search).has('room');
let lookChosen=false,look='girl';try{const v=localStorage.getItem('dewcade-look');lookChosen=v==='boy'||v==='girl';look=lookChosen?v:(arrivingGuest?'boy':'girl');}catch{look=arrivingGuest?'boy':'girl';}
// The avatar: 'body.hair.colour.skin.outfit', kept on this device and shown to friends in the room.
const AV_RE=/^(girl|boy)\.[a-z]+\.[a-z]+\.[0-9]\.[a-z]+(\.[a-z]+)?$/,AV_DEFAULT={girl:'girl.flip.brown.1.rose',boy:'boy.beanie.brown.1.teal'};
let avatar=AV_DEFAULT[look];try{const a=localStorage.getItem('dewcade-avatar-v1');if(a&&AV_RE.test(a)){avatar=a;look=a.split('.')[0];}}catch{}
let lang;try{lang=localStorage.getItem('dewcade-lang')||localStorage.getItem('idkname-lang')||'en';}catch{lang='en';}
let active=null,adapter=null,legacyPromise=null,session=null,generation=0,world=null,worldPromise=null,view=null;
const mediaHomes=new Map();
const snapshots=new Map();
let switchOptions=null,ticketShown=null;
const text=(en,tr)=>lang==='tr'?tr:en;
const status=s=>$('dew-status').textContent=s;
const reduced=()=>px.reducedMotion();

// ---------- labels ----------------------------------------------------------
function label(id,ico,words){const el=$(id);if(!el)return;el.replaceChildren(...(ico?[icon(ico)]:[]),...(words?[Object.assign(document.createElement('span'),{className:'lbl',textContent:words})]:[]));}
function words(){document.documentElement.lang=lang;
 label('quick-play','play',text('quick play','hemen oyna'));label('records-button','trophy',text('records','rekorlar'));
 for(const b of document.querySelectorAll('.js-lang')){b.replaceChildren(icon('globe'),Object.assign(document.createElement('span'),{className:b.classList.contains('menu-only')?'':'lbl',textContent:b.classList.contains('menu-only')?(lang==='tr'?'English':'Türkçe'):(lang==='tr'?'EN':'TR')}));b.ariaLabel=text('Türkçe','English');}
 sfxLabel();
 label('back-world','back',text('arcade','salon'));label('invite-button','invite',text('invite','davet et'));label('records-back','back',text('arcade','salon'));
 $('welcome-title').textContent=text('dewcade, a cozy arcade to play together','dewcade, birlikte oynamak için küçük bir salon');
 $('welcome-copy').textContent=text('Pick a machine. Bring a friend. One more game?','Bir makine seç. Arkadaşını çağır. Bir oyun daha?');
 $('records-title').textContent=text('your little victories','küçük zaferlerin');$('records-note').textContent=text('Records on this device. Shared scores are unverified.','Bu cihazdaki rekorlar. Ortak skorlar doğrulanmamıştır.');
 $('game-list').replaceChildren();$('game-menu').replaceChildren();
 games.forEach(g=>{const a=document.createElement('a');a.href=`/play/${g.id}/`;a.dataset.game=g.id;a.style.setProperty('--game-color',g.color);const strong=document.createElement('strong');strong.textContent=g.name;const p=document.createElement('span');p.textContent=g[lang];a.append(strong,p);$('game-list').append(a);
  const m=document.createElement('button');m.type='button';m.role='menuitemradio';m.className='px-btn small game-item';m.dataset.pick=g.id;m.style.setProperty('--game-color',g.color);m.innerHTML='<i></i>';m.append(Object.assign(document.createElement('b'),{textContent:g.name}),Object.assign(document.createElement('small'),{textContent:g[lang]}));m.onclick=()=>{closeMenu();sfx.click();activate(g.id);};$('game-menu').append(m);});
 roomMenuWords();pickerLabel();drawMarquee();drawWordmark();world?.setLang?.(lang);
}
function sfxLabel(){for(const b of document.querySelectorAll('.js-sfx')){const on=sfxEnabled();b.replaceChildren(icon(on?'sound':'mute'));if(b.classList.contains('menu-only'))b.append(on?text('sound on','ses açık'):text('sound off','ses kapalı'));b.setAttribute('aria-pressed',String(on));b.ariaLabel=on?text('Sound on','Ses açık'):text('Sound off','Ses kapalı');}}
function pickerLabel(){const g=findGame(active);const b=$('game-switch');b.replaceChildren(Object.assign(document.createElement('i'),{className:'dot'}),Object.assign(document.createElement('span'),{className:'lbl game-name',textContent:g?g.name:text('games','oyunlar')}),icon('swap'));b.ariaLabel=text('Game: ','Oyun: ')+(g?g.name:'');for(const m of $('game-menu').children)m.setAttribute('aria-checked',String(m.dataset.pick===active));}

// ---------- pixel signs -------------------------------------------------------
function drawSign(cv,str,{fg='go4',plank=['wd1','wd2','wd3','wd4'],glow=null,pad=4,h=null}={}){
 const w=px.measure(str,{font:'sign'})+pad*2+4,H=h||17;cv.width=w;cv.height=H;const x=px.crisp(cv.getContext('2d'));x.clearRect(0,0,w,H);
 px.rect(x,1,0,w-2,H,'ink0');px.rect(x,0,1,w,H-2,'ink0');px.rect(x,1,1,w-2,H-2,plank[1]);px.rect(x,2,2,w-4,H-5,plank[2]);px.rect(x,2,2,w-4,1,plank[3]);px.rect(x,2,H-3,w-4,1,plank[0]);
 px.rect(x,3,3,1,1,'mt3');px.rect(x,w-4,3,1,1,'mt3');px.rect(x,3,H-5,1,1,'mt3');px.rect(x,w-4,H-5,1,1,'mt3');
 if(glow)px.text(x,str,w/2,4,glow,{font:'sign',align:'center'});
 px.text(x,str,w/2,3,fg,{font:'sign',align:'center',shadow:glow?null:'ink0'});return cv;}
function drawWordmark(){const cv=$('wordmark-sign');drawSign(cv,'dewcade');const u=matchMedia('(max-width:640px)').matches?2:4;cv.style.width=cv.width*u+'px';cv.style.height=cv.height*u+'px';}
function drawMarquee(){}

// ---------- results -----------------------------------------------------------
function result(r){count('result');const rec={...r,players:Array.isArray(r.players)?r.players:(session?.info().connected?session.info().names:['you']),gameVersion:1,timestamp:new Date().toISOString(),verification:'unverified',difficulty:r.difficulty||'normal'};try{const old=JSON.parse(localStorage.getItem('dewcade-results-v1')||'[]');localStorage.setItem('dewcade-results-v1',JSON.stringify([rec,...(Array.isArray(old)?old:[])].slice(0,100)));}catch{} if(findGame(rec.game)?.shared&&rec.score>0&&!navigator.webdriver&&!new URLSearchParams(location.search).has('test'))fetch('/api/results',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(rec)}).catch(()=>{}); }
window.addEventListener('dewcade:result',e=>result(e.detail));

// ---------- bitbybit (inherited room owner) ----------------------------------
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/'+src;s.onload=resolve;s.onerror=()=>reject(new Error('Could not load '+src));document.body.append(s);});}
async function ensureLegacy(){
 if(legacyPromise)return legacyPromise;
 legacyPromise=(async()=>{const response=await fetch('/bitbybit.html');if(!response.ok)throw Error('bitbybit unavailable');const doc=new DOMParser().parseFromString(await response.text(),'text/html');doc.querySelectorAll('script').forEach(s=>s.remove());$('legacy-root').append(...doc.body.children);
 const css=document.createElement('link');css.rel='stylesheet';css.href='/style.css';document.head.insertBefore(css,document.querySelector('link[href="/arcade/ui.css"]'));
 const skin=document.createElement('link');skin.rel='stylesheet';skin.href='/arcade/bitbybit-skin.css';document.head.append(skin);
 try{if(!localStorage.getItem('idkname-palette'))localStorage.setItem('idkname-palette','plum');localStorage.setItem('idkname-lang',lang);}catch{}
 for(const src of ['vendor/qrcode.min.js','net.js','engine.js','bot.js','app.js'])await script(src);
 session=window.DewSession;let wasConnected=false;session.onChange?.(info=>{if(info.role==='guest'||info.role==='watch'){if(wasConnected&&!info.connected)status(text('the host left the room. you can keep playing here or go back to the arcade.','oda sahibi odadan ayrıldı. burada oynamaya devam edebilir ya da salona dönebilirsin.'));wasConnected=!!info.connected;}if(active!=='bitbybit')media(true);if(info.code&&info.role==='host'&&!info.connected&&active==='bitbybit'&&$('lobby')&&!$('lobby').hidden&&ticketShown!==info.code){ticketShown=info.code;setTimeout(()=>{if(!$('invite-dialog'))invite();},150);}roomLabel(info);$('game-switch').disabled=info.role==='watch';updateRoomActions(info);});session.onSwitch(({game})=>{const options=switchOptions||{};switchOptions=null;if(game==='arcade')goWorld(options.historyEntry!==false,{fromSession:true});else activate(game,{...options,fromSession:true});});
 session.onData(({payload,player})=>{if(payload?.kind!=='want'||session.info().role!=='host'||player!==1)return;if(payload.game==='arcade'){if(view!=='world')goWorld();return;}if(findGame(payload.game)&&payload.game!==active)activate(payload.game);});
 for(const id of ['chat','face-0','face-1']){const el=$(id),anchor=document.createComment(id+' home');el.before(anchor);mediaHomes.set(el,anchor);}
 $('logo-link').addEventListener('click',e=>e.preventDefault());
 try{if(!localStorage.getItem('idkname-name')&&!arrivingGuest&&$('name')){$('name').value='dew';$('name').dispatchEvent(new Event('input',{bubbles:true}));}}catch{}
 syncLegacySound();
 if(active!=='bitbybit')session.suspend();
 return session;
 })();return legacyPromise;
}
// bitbybit keeps its own sound switch; mirror the arcade-wide choice into it.
function syncLegacySound(){const b=$('sound');if(!b)return;let muted=false;try{muted=localStorage.getItem('idkname-mute')==='1';}catch{}if(muted===sfxEnabled())b.click();}
function roomLabel(info=session?.info()){const el=$('session-label');el.replaceChildren();if(info?.code){el.append(Object.assign(document.createElement('small'),{textContent:text('room','oda')}),Object.assign(document.createElement('b'),{textContent:info.code}));}el.hidden=!info?.code;}
function updateRoomActions(info){document.body.classList.toggle('in-room',!!info?.code);if(view==='world')presence();$('invite-button').hidden=!!info?.connected;if(view!=='stage')$('dew-stage').hidden=!info?.code;}
function roomMenuWords(){label('hud-more','menu',null);$('hud-more').ariaLabel=text('More','Diğer');for(const b of document.querySelectorAll('.hud-records'))b.replaceChildren(icon('trophy'),text('records','rekorlar'));label('room-more','menu',null);$('room-more').ariaLabel=text('More','Diğer');$('leave-room').textContent=text('leave room','odadan ayrıl');$('block-room').textContent=text('disconnect & block','bağlantıyı kes ve engelle');$('report-room').textContent=text('report','bildir');}
const closeHudMenu=()=>{$('hud-menu').hidden=true;$('hud-more').setAttribute('aria-expanded','false');};
$('hud-more').onclick=()=>{const m=$('hud-menu');m.hidden=!m.hidden;$('hud-more').setAttribute('aria-expanded',String(!m.hidden));sfx.click();};
document.querySelector('.hud-records').onclick=()=>{closeHudMenu();sfx.click();records();};
$('room-more').onclick=()=>{const m=$('room-menu');m.hidden=!m.hidden;$('room-more').setAttribute('aria-expanded',String(!m.hidden));sfx.click();};
$('room-more').addEventListener('click',()=>{if(!$('room-menu').hidden&&view==='stage')pauseGame();});
const closeRoomMenu=()=>{$('room-menu').hidden=true;$('room-more').setAttribute('aria-expanded','false');};
$('leave-room').onclick=()=>{closeRoomMenu();session?.leave();goWorld();};
$('block-room').onclick=()=>{closeRoomMenu();session?.blockPeer();status(text('Peer disconnected. This room is closed to new arrivals.','Bağlantı kesildi. Bu oda yeni katılımlara kapalı.'));};
$('report-room').onclick=()=>{closeRoomMenu();reportRoom();};
function media(away){if(!session)return;for(const [el,anchor]of mediaHomes){if(away)$('session-media').append(el);else anchor.after(el);}$('session-media').hidden=!away||!session.info().connected;}

// ---------- views ---------------------------------------------------------------
function setView(v){view=v;document.body.classList.toggle('on-stage',v==='stage');document.body.classList.toggle('on-world',v==='world');document.body.classList.toggle('on-records',v==='records');$('dew-hud').hidden=v==='stage';closeMenu();$('music-panel').hidden=true;}
function stop(){if(active&&adapter?.snapshot)snapshots.set(active,adapter.snapshot());adapter?.destroy();adapter=null;session?.suspend();media(false);$('legacy-root').hidden=true;$('active-game').hidden=false;document.body.classList.remove('dew-bitbybit');}
function path(game){return game?`/play/${game}/`:'/';}
function updatePath(game){const u=new URL(location.href);u.pathname=path(game);if(!session?.info().code)u.searchParams.delete('room');history.pushState({},'',u);}
// Cabinet side art: a tiny per-game motif tiled behind the machine.
const MOTIF={bitbybit:['................','.##.............','.##.............','.####...........','................','................','................','................','........##......','........####....','........##......','................','................','................','................','................'],
 ucuca:['................','..###...........','.#...#..........','.#####..........','.#...#..........','................','................','................','................','.........###....','........#.......','........#.......','.........###....','................','................','................'],
 boop:['................','..##............','.####...........','.####...........','..##............','................','................','................','................','................','..........#.....','.........###....','..........#.....','................','................','................'],
 wiggle:['................','.#..............','.##.............','..##............','...#............','................','................','................','................','.........#.#....','..........#.....','.........#.#....','................','................','................','................']};
const patterns={};
function pattern(id,colors){const k=id+colors.join();if(patterns[k])return patterns[k];const c=document.createElement('canvas');c.width=c.height=16;const x=c.getContext('2d');x.fillStyle=colors[0];x.fillRect(0,0,16,16);(MOTIF[id]||MOTIF.boop).forEach((r,j)=>{for(let i=0;i<16;i++)if(r[i]==='#'){x.fillStyle=j<8?colors[1]:colors[2];x.fillRect(i,j,1,1);}});return patterns[k]=`url(${c.toDataURL()})`;}
function themeStage(g){const st=$('dew-stage');['--g0','--g1','--g2','--g3','--g4'].forEach((k,i)=>st.style.setProperty(k,g.theme[i]));st.dataset.game=g.id;st.style.setProperty('--stage-pattern',pattern(g.id,['#261f33',g.theme[0],'#3a3047']));}
async function activate(id,{fromSession=false,quick=false,historyEntry=true,transition=true}={}){
 const g=findGame(id);if(!g)return;
 if(session&&!fromSession&&session.info().game!==id){switchOptions={quick,historyEntry};if(!session.requestSwitch(id)){switchOptions=null;const i=session.info();if(view==='world'){world?.resume?.();world?.returnFrom?.(id);}if(i.role==='guest'){session.send({kind:'want',game:id});status(text(`opening ${g.name} for both of you`,`${g.name} ikiniz için açılıyor`));}else status(text('The room host chooses the next game.','Sonraki oyunu oda sahibi seçer.'));return;}return;}
 const token=++generation;
 // Load first while the (zoomed) world is still on screen, so entering never cuts to an empty frame.
 const fromWorld=view==='world';let preload=null;if(fromWorld)document.body.classList.add('entering');
 try{if(id==='bitbybit')await ensureLegacy();else preload=await import(id==='ucuca'?'/games/ucuca/index.mjs':`/games/${id}/index.js`);}catch(e){console.error(e);}
 if(token!==generation){document.body.classList.remove('entering');return;}
 if(active&&active!==id)count('switch');stop();active=id;status('');
 if(fromWorld&&transition&&!reduced()){document.body.classList.add('xfade');setTimeout(()=>document.body.classList.remove('xfade'),520);$('dew-stage').classList.remove('fade-in');void $('dew-stage').offsetWidth;$('dew-stage').classList.add('fade-in');}
 presenceOff?.();presenceOff=null;world?.setPeers?.([]);world?.pause?.();stopRoomTone();setView('stage');document.body.classList.remove('entering');$('dew-records').hidden=true;$('dew-world').hidden=true;$('dew-stage').hidden=false;themeStage(g);pickerLabel();drawMarquee();
 const screen=document.querySelector('.screen-wrap');if(transition&&!reduced()){screen.classList.remove('power-on');void screen.offsetWidth;screen.classList.add('power-on');}
 if(historyEntry)updatePath(id);document.title=`${g.name} - dewcade`;
 try{
 if(id==='bitbybit'){await ensureLegacy();if(token!==generation)return;document.body.classList.add('dew-bitbybit');$('active-game').hidden=true;$('legacy-root').hidden=false;$('legacy-root').scrollTop=0;session.resume();if(quick&&$('home')&&!$('home').hidden)$('solo').click();}
 else{const module=preload||await import(id==='ucuca'?'/games/ucuca/index.mjs':`/games/${id}/index.js`);if(token!==generation)return;$('active-game').replaceChildren();adapter=module.mount($('active-game'),{lang,onResult:result,session,initialState:snapshots.get(id),onQuit:()=>goWorld(),theme:g.theme});media(true);}
 if(session){const i=session.info();roomLabel(i);$('game-switch').disabled=i.role==='watch';}else roomLabel(null);
 }catch(e){status(text('The game could not load. Please try again.','Oyun yüklenemedi. Lütfen tekrar dene.'));console.error(e);}
}
async function ensureWorld(){
 if(worldPromise)return worldPromise;
 worldPromise=(async()=>{try{const m=await import('/arcade/world/index.js');world=m.mountWorld($('world-host'),{lang,look:avatar,onMove:pos=>{if(sharedArcade())sendPos(pos);},onPeer:id=>lovePeer(id),onEnter:id=>activate(id),onAction:a=>({records,music:toggleMusic,invite,language:toggleLang})[a]?.()});document.body.classList.add('world-ready');if(navigator.webdriver)window.__dewWorld=world;return world;}catch(e){console.error(e);document.body.classList.add('world-failed');return null;}})();return worldPromise;
}
async function goWorld(historyEntry=true,{fromSession=false}={}){if(session&&!fromSession){const i=session.info();if(i.code&&i.role==='host'&&i.game!=='arcade'&&session.requestSwitch('arcade'))return;if(i.code&&i.role==='guest'&&i.connected&&i.game!=='arcade')session.send({kind:'want',game:'arcade'});}const from=active;++generation;stop();active=null;setView('world');$('dew-world').hidden=false;$('dew-stage').hidden=!session?.info().code;$('dew-records').hidden=true;media(true);document.title='dewcade - a cozy corner to play together';if(historyEntry)updatePath(null);status('');
 const w=await ensureWorld();if(view!=='world')return;w?.resume?.();if(from&&w?.returnFrom&&!reduced())w.returnFrom(from);presence();}
// Together in the arcade: both visitors walk the same room; chat shows as bubbles.
const sharedArcade=()=>view==='world'&&!!session?.info().code&&session.info().game==='arcade';
let presenceOff=null,chatWatch=null;
function presence(){
 presenceOff?.();presenceOff=null;world?.setPeers?.([]);lastPeer=null;love.theirs=false;love.asking=0;
 if(!session||!sharedArcade())return;
 presenceOff=session.onData(({payload,player})=>{if(payload?.kind==='pos-ask'){sendPos(world?.here?.());return;}const i=session.info();if(i.role==='host'&&player!==1)return;if(LOVE_KINDS.includes(payload?.kind)){if(i.role!=='watch')onLove(payload.kind);return;}if(!payload||payload.kind!=='pos'||typeof payload.pos!=='object'||!payload.pos)return;const other=i.role==='host'?1:0;love.theirs=payload.love===true;const first=!lastPeer;lastPeer={id:'p'+other,name:String(i.names?.[other]||text('friend','arkadaş')).slice(0,12),pos:payload.pos,look:payload.look==='boy'?'boy':'girl',av:typeof payload.av==='string'?payload.av.slice(0,48):null};showPeer();if(first)world?.stepAside?.(lastPeer.id,i.role==='host'?-1:1);});
 {sendPos(world?.here?.());session.send({kind:'pos-ask'});}
 if(!chatWatch&&$('chat-log')){chatWatch=new MutationObserver(ms=>{if(!sharedArcade())return;const i=session.info();for(const m of ms)for(const li of m.addedNodes){if(li.nodeType!==1)continue;const who=li.querySelector('b')?.textContent||'',what=li.querySelector('span')?.textContent||'';if(!what)continue;const mine=who===String(i.names?.[i.me]||'');world?.say?.(mine?'me':'p'+(i.role==='host'?1:0),what);}});chatWatch.observe($('chat-log'),{childList:true});}
}
// ---------- sweethearts ---------------------------------------------------------
// A click on the friend's visitor opens an invite card on their screen. Each side
// remembers its own yes by the friend's name; the pair counts once both said yes,
// and then a click walks over for a kiss that both rooms play.
const LOVE_KEY='dewcade-love-v1',LOVE_KINDS=['love-ask','love-yes','love-no','kiss','heart'];
const love={theirs:false,asking:0,quiet:0,busy:false,with:null,thrown:0};
let lastPeer=null,toastTimer=0;
const friendIndex=()=>session?.info().role==='host'?1:0;
const friendKey=()=>String(session?.info().names?.[friendIndex()]||'').trim().toLowerCase().slice(0,12);
const friendLabel=()=>String(session?.info().names?.[friendIndex()]||text('your friend','arkadaşın')).slice(0,12);
function loveList(){try{const v=JSON.parse(localStorage.getItem(LOVE_KEY)||'[]');return Array.isArray(v)?v.filter(n=>typeof n==='string'):[];}catch{return [];}}
const loveMine=()=>{const n=friendKey();return love.with===n||(!!n&&loveList().includes(n));};
const couple=()=>loveMine()&&love.theirs;
function loveSave(){const n=friendKey();love.with=n;if(!n)return;try{localStorage.setItem(LOVE_KEY,JSON.stringify([n,...loveList().filter(x=>x!==n)].slice(0,20)));}catch{}}
function sendPos(pos){if(pos&&session)session.send({kind:'pos',pos,look,av:avatar,love:loveMine()});}
function showPeer(){if(lastPeer)world?.setPeers?.([{...lastPeer,couple:couple()}]);}
function toast(s){status(s);clearTimeout(toastTimer);toastTimer=setTimeout(()=>{if($('dew-status').textContent===s)status('');},4000);}
const ASK_TEXT=()=>text('be my sweetheart?','sevgilim olur musun?');
async function lovePeer(id){
 if(!session||!sharedArcade()||session.info().role==='watch')return;
 // sweethearts within reach walk over for a kiss; from farther away a heart flies over, like petting the cat
 if(couple()&&!world?.canKiss?.(id)){const now=Date.now();if(now-love.thrown<250)return;love.thrown=now;if(world?.throwHeart?.('me',id))session.send({kind:'heart'});return;}
 if(couple()){if(love.busy)return;love.busy=true;try{const ok=await world?.approach?.(id);if(ok&&sharedArcade()&&couple()&&world?.kiss?.(id)){sendPos(world.here());session.send({kind:'kiss'});}}finally{love.busy=false;}return;}
 if(Date.now()-love.asking<60000){toast(text('waiting for an answer','cevap bekleniyor'));return;}
 if(Date.now()<love.quiet){toast(text('give it a little time','biraz zaman tanı'));return;}
 love.asking=Date.now();sfx.click();session.send({kind:'love-ask'});world?.say?.('me',ASK_TEXT());toast(text('sweetheart invite sent','sevgililik daveti gönderildi'));
}
function onLove(kind){const id='p'+friendIndex();
 if(kind==='love-ask'){if(couple()){session.send({kind:'love-yes'});return;}if(Date.now()-love.asking<60000){acceptLove();return;}world?.say?.(id,ASK_TEXT());loveCard();return;}
 if(kind==='love-yes'){if(!(Date.now()-love.asking<60000)&&!couple())return;love.asking=0;love.theirs=true;loveSave();world?.say?.(id,text('yes!','evet!'));together();return;}
 if(kind==='love-no'){if(!love.asking)return;love.asking=0;love.quiet=Date.now()+8000;world?.say?.(id,text('not now','şimdi değil'));return;}
 if(kind==='kiss'&&couple())world?.kiss?.(id);
 if(kind==='heart'&&couple())world?.throwHeart?.(id,'me');}
function acceptLove(){love.asking=0;love.theirs=true;loveSave();session.send({kind:'love-yes'});world?.say?.('me',text('yes!','evet!'));together();}
function together(){const who=friendLabel();showPeer();sendPos(world?.here?.());world?.celebrate?.('p'+friendIndex());toast(text(`you and ${who} are sweethearts now. click to kiss`,`${who} ile artık sevgilisiniz. öpüşmek için tıkla`));}
function loveCard(){const who=friendLabel();sfx.chime();
 const {d,panel}=dialogShell('love-dialog',text(`${who} asks you to be their sweetheart`,`${who} sana sevgililik daveti gönderdi`));
 const c=document.createElement('canvas');c.width=11;c.height=10;c.className='love-heart';c.setAttribute('aria-hidden','true');const x=px.crisp(c.getContext('2d'));
 const K={k:'ink0',r:'ro3',R:'ro4',W:'cr0',q:'ro2'};['.kkk...kkk.','krrrk.krrrk','kRWrrkrrrqk','kRrrrrrrrqk','krrrrrrrrqk','.krrrrrrqk.','..krrrrqk..','...krrqk...','....kqk....','.....k.....'].forEach((row,Y)=>[...row].forEach((ch,X)=>{if(K[ch])px.rect(x,X,Y,1,1,K[ch]);}));
 c.style.width='66px';c.style.height='60px';c.style.imageRendering='pixelated';c.style.display='block';c.style.margin='0 auto 8px';panel.prepend(c);
 let answered=false;
 const yes=document.createElement('button');yes.className='px-btn primary';yes.textContent=text('yes','evet');yes.onclick=()=>{answered=true;d.close();acceptLove();};
 const no=document.createElement('button');no.className='px-btn ghost';no.textContent=text('not now','şimdi değil');no.onclick=()=>d.close();
 d.addEventListener('close',()=>{if(!answered){answered=true;session?.send({kind:'love-no'});}});
 const actions=document.createElement('div');actions.className='px-actions';actions.append(yes,no);panel.append(actions);d.showModal();yes.focus();}
function askHost(id){const g=findGame(id),i=session.info(),who=String(i.names?.[1]||text('your friend','arkadaşın')).slice(0,12);sfx.chime();
 const {d,panel}=dialogShell('want-dialog',text(`${who} wants to play ${g.name}`,`${who} ${g.name} oynamak istiyor`));
 const go=document.createElement('button');go.className='px-btn primary';go.textContent=text("let's go","gidelim");go.onclick=()=>{d.close();activate(id);};
 const no=document.createElement('button');no.className='px-btn ghost';no.textContent=text('not now','şimdi değil');no.onclick=()=>d.close();
 const actions=document.createElement('div');actions.className='px-actions';actions.append(go,no);panel.append(actions);d.showModal();go.focus();}
// Clicking a machine in the room: the world walks there and plays its own transition.
async function enterFromWorld(id){if(world?.enter&&!reduced())await world.enter(id);activate(id);}

// ---------- records -----------------------------------------------------------
// Each game's shelf gets a tiny scene of its own characters, drawn with the studio kit.
function vignette(g){
 const c=document.createElement('canvas');c.width=48;c.height=20;c.className='vignette';c.setAttribute('aria-hidden','true');const x=px.crisp(c.getContext('2d'));const t=g.theme;
 const face=(X,Y,base,hi,lo)=>{px.rect(x,X,Y,8,8,lo);px.rect(x,X,Y,7,7,base);px.rect(x,X+1,Y+1,5,1,hi);px.rect(x,X+2,Y+3,1,1,'ink1');px.rect(x,X+5,Y+3,1,1,'ink1');px.rect(x,X+3,Y+5,2,1,'ink1');};
 px.rect(x,0,16,48,4,t[0]);px.rect(x,0,16,48,1,t[2]);
 if(g.id==='bitbybit'){face(8,8,'ro3','ro4','ro1');face(16,8,'ro3','ro4','ro1');face(16,0,'te3','te4','te1');face(24,8,'te3','te4','te1');face(32,8,'go3','go4','go1');}
 else if(g.id==='ucuca'){[['u','nt3'],['c','go2'],['u','nt3'],['c','go2'],['a','co2']].forEach(([l,cl],i)=>{px.rect(x,4+i*8,3,7,10,'ink1');px.rect(x,4+i*8,3,6,9,'cr0');px.rect(x,4+i*8,11,6,1,cl);px.text(x,l,7+i*8,4,cl,{font:'tiny',align:'center'});});}
 else if(g.id==='boop'){px.rect(x,0,10,48,6,'te1');for(let i=2;i<48;i+=7)px.rect(x,i,12,3,1,'te3');px.ellipse(x,12,9,5,4,'ro3');px.rect(x,10,8,1,1,'ink1');px.rect(x,14,8,1,1,'ink1');px.rect(x,6,6,2,1,'ro2');px.rect(x,17,6,2,1,'ro2');px.ellipse(x,36,9,5,4,'te3');px.rect(x,34,8,1,1,'ink1');px.rect(x,38,8,1,1,'ink1');px.rect(x,35,3,2,2,'lf3');px.rect(x,24,6,3,3,'go3');px.rect(x,24,6,1,1,'cr0');}
 else if(g.id==='wiggle'){px.rect(x,0,12,48,4,'lf2');for(let i=1;i<48;i+=4)px.rect(x,i,11,1,2,'lf3');[6,11,16,21].forEach((X,i)=>px.ellipse(x,X,9-(i%2),3,3,i===3?'ro3':'ro2'));px.rect(x,22,7,1,1,'ink1');px.rect(x,25,7,1,1,'ink1');px.rect(x,22,3,1,2,'ro1');px.rect(x,25,3,1,2,'ro1');px.ellipse(x,36,9,3,3,'co2');px.rect(x,36,4,1,2,'lf2');px.rect(x,35,8,1,1,'co4');}
 else if(g.id==='chess'){for(let i=0;i<6;i++)px.rect(x,6+i*6,12,6,4,i%2?'wd2':'wd5');px.rect(x,21,2,5,2,'cr0');px.rect(x,23,0,1,2,'cr0');px.rect(x,22,1,3,1,'cr0');px.rect(x,20,4,7,6,'cr0');px.rect(x,19,10,9,2,'cr1');px.rect(x,20,4,1,6,'wd5');px.rect(x,32,6,4,6,'ink1');px.rect(x,31,12,6,2,'ink2');px.rect(x,33,4,2,2,'ink1');}
 else if(g.id==='hamsi'){px.ellipse(x,24,10,12,8,'nt2');px.ellipse(x,24,10,11,7,'nt3');px.rect(x,14,4,20,2,'nt4');px.rect(x,16,15,16,2,'go2');px.rect(x,20,9,7,3,'mt4');px.rect(x,27,9,3,1,'mt3');px.rect(x,27,11,3,1,'mt3');px.rect(x,21,10,1,1,'ink1');px.rect(x,29,6,1,1,'nt5');px.rect(x,31,4,1,1,'nt5');px.rect(x,15,10,1,5,'lf3');px.rect(x,16,12,1,3,'lf4');}
 c.style.width=c.width*4+'px';c.style.height=c.height*4+'px';return c;
}
function medal(g){const c=document.createElement('canvas');c.width=9;c.height=12;c.className='medal';c.setAttribute('aria-hidden','true');const x=px.crisp(c.getContext('2d'));const t=g.theme;px.rect(x,1,0,3,5,t[2]);px.rect(x,5,0,3,5,t[3]);px.ellipse(x,4,8,3,3,'go1');px.ellipse(x,4,8,2,2,'go3');px.rect(x,3,6,2,1,'go4');px.rect(x,4,8,1,1,'go4');return c;}
function records(){++generation;stop();active=null;world?.pause?.();setView('records');$('dew-world').hidden=true;$('dew-stage').hidden=!session?.info().code;media(true);$('dew-records').hidden=false;$('dew-records').style.setProperty('--stage-pattern',pattern('ucuca',['#2a1f2a','#3b2328','#3b2328']));$('records-list').replaceChildren();let rows=[];try{rows=JSON.parse(localStorage.getItem('dewcade-results-v1')||'[]');}catch{}if(!Array.isArray(rows))rows=[];
 const best=new Map();rows.filter(r=>r&&findGame(r.game)&&Number.isFinite(r.score)).forEach(r=>{const key=[r.game,r.mode,r.difficulty].join(' / ');if(!best.has(key)||best.get(key).score<r.score)best.set(key,r);});
 const shelf=document.createElement('div');shelf.className='trophy-shelf';shelf.style.setProperty('--trophy-ico',`url("${iconURL('trophy')}")`);
 for(const g of games.filter(g=>!g.kind)){const card=document.createElement('article');card.className='trophy';card.style.setProperty('--game-color',g.color);['--g0','--g1','--g2','--g3','--g4'].forEach((k,i)=>card.style.setProperty(k,g.theme[i]));card.style.setProperty('--card-pattern',pattern(g.id==='chess'||g.id==='hamsi'?'boop':g.id,[g.theme[0],g.theme[1],g.theme[1]]));const scene=vignette(g);const h=document.createElement('h2');h.textContent=g.name;card.append(scene,h);const mine=[...best.values()].filter(r=>r.game===g.id).sort((a,b)=>b.score-a.score);
  if(g.id==='chess'){const wins=rows.filter(r=>r&&r.game==='chess'&&r.result==='win').length,draws=rows.filter(r=>r&&r.game==='chess'&&r.result==='draw').length;const p=document.createElement('p');p.className='top';p.append(medal(g));const b=document.createElement('b');b.textContent=String(wins);const sm=document.createElement('small');sm.textContent=text(`wins, ${draws} draws`,`galibiyet, ${draws} beraberlik`);p.append(b,sm);card.append(p);mine.length=0;}
  else if(!mine.length){const p=document.createElement('p');p.className='empty';p.textContent=text('no record yet','henüz rekor yok');card.append(p);}
  else mine.slice(0,3).forEach((r,i)=>{const p=document.createElement('p');if(i===0){p.className='top';p.append(medal(g));}const b=document.createElement('b');b.textContent=String(r.score);const s=document.createElement('small');s.textContent=[r.mode,r.difficulty].filter(v=>v&&v!=='normal').map(word).join(' / ')||text('best','en iyi');p.append(b,s);card.append(p);});
  const play=document.createElement('a');play.href=`/play/${g.id}/`;play.dataset.game=g.id;play.className='px-btn small';play.append(icon('play'),Object.assign(document.createElement('span'),{textContent:text('play','oyna')}));card.append(play);shelf.append(card);}
 $('records-list').append(shelf);
 mountLeaderboard();
 $('records-back').focus({preventScroll:true});
}
const WORD={race:['race','yarış'],medium:['medium','orta'],expert:['expert','usta'],rookie:['rookie','çaylak'],friend:['with a friend','arkadaşla'],daily:['daily dive','günlük dalış'],practice:['practice','alıştırma'],coop:['together','birlikte'],solo:['solo','tek başına'],fuse:['fuse','fitil'],bot:['vs bot','bota karşı'],rally:['rally','ralli'],versus:['versus','karşılıklı'],garden:['garden','bahçe'],normal:['normal','normal'],easy:['easy','kolay'],hard:['hard','zor'],mixed:['mixed','karışık'],tr:['türkçe','türkçe'],en:['english','ingilizce']};
const word=v=>WORD[v]?WORD[v][lang==='tr'?1:0]:v;
function seg(labelText,values,current,onPick){const wrap=document.createElement('div');wrap.className='px-seg';wrap.role='radiogroup';wrap.ariaLabel=labelText;const render=v=>{wrap.replaceChildren(...values.map(([val,txt])=>{const b=document.createElement('button');b.type='button';b.role='radio';b.textContent=txt;b.setAttribute('aria-checked',String(val===v));b.dataset.value=val;b.onclick=()=>{sfx.tick();render(val);onPick(val);};return b;}));};render(current);wrap.value=()=>wrap.querySelector('[aria-checked="true"]')?.dataset.value;wrap.set=render;return wrap;}
function mountLeaderboard(){
 const section=document.createElement('section'),heading=document.createElement('h2'),controls=document.createElement('div'),list=document.createElement('ol'),note=document.createElement('p');section.className='shared-board';heading.textContent=text('shared scoreboard','ortak skor tablosu');controls.className='board-filters';let gid=games[0].id,mode,diff;
 const modeSeg=document.createElement('div'),diffSeg=document.createElement('div');
 const gameSeg=seg(text('Game','Oyun'),games.filter(g=>g.shared).map(g=>[g.id,g.name]),gid,v=>{gid=v;options();});
 controls.append(gameSeg,modeSeg,diffSeg);section.append(heading,controls,note,list);$('records-list').append(section);let requestId=0;
 function options(){const g=findGame(gid);mode=g.modes[0];const diffs=g.id==='ucuca'?['tr','en']:g.id==='bitbybit'?['normal','easy','hard','mixed']:g.id==='boop'?['normal','easy','hard']:['normal'];diff=diffs[0];
  modeSeg.replaceWith(Object.assign(seg(text('Mode','Mod'),g.modes.map(v=>[v,word(v)]),mode,v=>{mode=v;load();}),{id:'board-mode'}));
  diffSeg.replaceWith(Object.assign(seg(text('Difficulty or language','Zorluk veya dil'),diffs.map(v=>[v,word(v)]),diff,v=>{diff=v;load();}),{id:'board-diff'}));load();}
 const modeHolder=()=>controls.children[1];void modeHolder;
 async function load(){const id=++requestId;note.textContent=text('Loading unverified scores…','Doğrulanmamış skorlar yükleniyor…');list.replaceChildren();try{const q=new URLSearchParams({game:gid,mode,difficulty:diff});const r=await fetch('/api/results?'+q);if(!r.ok)throw Error('unavailable');const b=await r.json();if(id!==requestId||!section.isConnected)return;if(!Array.isArray(b.top))throw Error('invalid');note.textContent=text('Player-submitted, unverified scores.','Oyuncuların gönderdiği, doğrulanmamış skorlar.');if(!b.top.length)note.textContent+=' '+text('No records in this category yet.','Bu kategoride henüz kayıt yok.');b.top.forEach((row,i)=>{if(!Array.isArray(row.players)||!Number.isFinite(row.score))return;const li=document.createElement('li');const n=document.createElement('span');n.textContent=row.players.join(' + ');const s=document.createElement('b');s.textContent=row.score;li.append(n,s);list.append(li);});}catch{if(id===requestId)note.textContent=text('Shared scores are unavailable right now. Your device records are safe.','Ortak skorlar şu an alınamıyor. Cihazındaki rekorlar korunuyor.');}}
 // modeSeg/diffSeg placeholders are replaced on first options() call.
 controls.replaceChildren(gameSeg,modeSeg,diffSeg);options();
}

// ---------- dialogs -------------------------------------------------------------
function dialogShell(id,titleText){let d=$(id);if(d)d.remove();d=document.createElement('dialog');d.id=id;d.className='px-dialog';const panel=document.createElement('div');panel.className='px-panel';const t=document.createElement('h2');t.textContent=titleText;panel.append(t);d.append(panel);d.addEventListener('click',e=>{if(e.target===d)d.close();});d.addEventListener('close',()=>setTimeout(()=>d.remove(),0));document.body.append(d);return {d,panel};}
function reportRoom(){
 const info=session?.info();if(!info?.code)return;
 const {d:dialog,panel}=dialogShell('report-dialog',text('Report this room','Bu odayı bildir'));const note=document.createElement('p');note.textContent=text('Only the room code and reason are saved privately. No messages, photos or recordings are included. Sending a report also disconnects the other player.','Yalnızca oda kodu ve neden özel olarak kaydedilir. Mesaj, fotoğraf veya kayıt eklenmez. Bildirim gönderildiğinde diğer oyuncunun bağlantısı da kesilir.');
 let reason='harassment';const reasons=seg(text('Reason','Neden'),[['harassment',text('Harassment','Taciz')],['unsafe-media',text('Unsafe media','Uygunsuz medya')],['spam','Spam'],['other',text('Other','Diğer')]],reason,v=>reason=v);reasons.classList.add('wrap');
 const message=document.createElement('p');message.setAttribute('role','status');const send=document.createElement('button');send.className='px-btn primary';send.textContent=text('Send report & disconnect','Bildir ve bağlantıyı kes');send.onclick=async()=>{send.disabled=true;try{const response=await fetch('/api/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:info.code,reason}),signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error('report unavailable');session.blockPeer();message.textContent=text('Report saved privately for review. The other player is disconnected.','Bildirim incelenmek üzere özel olarak kaydedildi. Diğer oyuncunun bağlantısı kesildi.');}catch{message.textContent=text('Could not send. You can still disconnect using room controls.','Gönderilemedi. Oda kontrollerinden bağlantıyı yine de kesebilirsin.');send.disabled=false;}};
 const close=document.createElement('button');close.className='px-btn ghost';close.textContent=text('Close','Kapat');close.onclick=()=>dialog.close();const actions=document.createElement('div');actions.className='px-actions';actions.append(send,close);panel.append(note,reasons,actions,message);dialog.showModal();
}
function chooseForInvite(){
 const {d,panel}=dialogShell('invite-choose',text('Which machine together?','Hangi makinede oynayalım?'));
 const p=document.createElement('p');p.textContent=text('Pick a game. A room opens for it and you get a link and QR to send.','Bir oyun seç. Onun için bir oda açılır, gönderecek bağlantı ve QR gelir.');
 const grid=document.createElement('div');grid.className='invite-games';
 const hall=document.createElement('button');hall.type='button';hall.className='px-btn game-item primary invite-hall';hall.style.setProperty('--game-color','#f8e08a');hall.innerHTML='<i></i>';hall.append(Object.assign(document.createElement('b'),{textContent:text('the arcade','salona')}),Object.assign(document.createElement('small'),{textContent:text('walk around together, pick a machine later','birlikte dolaşın, makineyi sonra seçin')}));
 hall.onclick=async()=>{d.close();try{await ensureLegacy();await session.createRoom();switchOptions={historyEntry:false};session.requestSwitch('arcade');invite();}catch(e){console.error(e);status(text('Could not open a room. Please try again.','Oda açılamadı. Lütfen tekrar dene.'));}};grid.append(hall);
 for(const g of games.filter(g=>g.players[1]>1)){const b=document.createElement('button');b.type='button';b.className='px-btn game-item';b.style.setProperty('--game-color',g.color);b.innerHTML='<i></i>';b.append(Object.assign(document.createElement('b'),{textContent:g.name}),Object.assign(document.createElement('small'),{textContent:g[lang]}));b.onclick=async()=>{d.close();await activate(g.id);invite();};grid.append(b);}
 const close=document.createElement('button');close.className='px-btn ghost';close.textContent=text('not now','şimdi değil');close.onclick=()=>d.close();const actions=document.createElement('div');actions.className='px-actions';actions.append(close);
 panel.append(p,grid,actions);d.showModal();grid.querySelector('button')?.focus();
}
async function invite(){
 if(view!=='stage'&&!session?.info().code){sfx.click();chooseForInvite();return;}
 count('invite');sfx.click();
 try{
 const desired=active||'bitbybit';
 if(!session?.info().code){await ensureLegacy();await session.createRoom();if(session.info().game!==desired)session.requestSwitch(desired);else await activate(desired);}
 const roomGame=session.info().game;const url=new URL(roomGame==='arcade'?'/':`/play/${findGame(roomGame)?roomGame:(active||'bitbybit')}/`,location.origin);url.searchParams.set('room',session.info().code);
 const params=new URLSearchParams(location.search);for(const key of ['test','relay'])if(params.has(key))url.searchParams.set(key,params.get(key));
 const {d:dialog,panel}=dialogShell('invite-dialog',text('Come play with me','Birlikte oynayalım'));
 const ticket=document.createElement('div');ticket.className='ticket';
 const cv=document.createElement('canvas');cv.ariaLabel=text('Scan to join this room','Bu odaya katılmak için tara');const q=window.qrcode(0,'M');q.addData(url.href);q.make();const n=q.getModuleCount();cv.width=cv.height=(n+8)*5;const ctx=cv.getContext('2d');ctx.fillStyle='#fff6e2';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#261f33';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))ctx.fillRect((x+4)*5,(y+4)*5,5,5);
 const code=document.createElement('p');code.className='ticket-code';code.append(Object.assign(document.createElement('small'),{textContent:text('room','oda')}),Object.assign(document.createElement('b'),{textContent:session.info().code}));
 ticket.append(cv,code);
 const hint=document.createElement('p');hint.textContent=text('Scan with a phone camera or send the link. Your friend lands right next to you.','Telefon kamerasıyla okut ya da bağlantıyı gönder. Arkadaşın yanına düşer.');
 const link=document.createElement('input');link.readOnly=true;link.value=url.href;link.className='px-input';link.ariaLabel=text('Invitation link','Davet bağlantısı');const copy=document.createElement('button');copy.className='px-btn primary';copy.textContent=text('Copy invitation','Daveti kopyala');copy.onclick=async()=>{try{await navigator.clipboard.writeText(url.href);copy.textContent=text('Copied','Kopyalandı');sfx.good();}catch{link.select();}};
 const close=document.createElement('button');close.className='px-btn ghost';close.textContent=text('Done','Tamam');close.onclick=()=>dialog.close();const actions=document.createElement('div');actions.className='px-actions';actions.append(copy,close);panel.append(ticket,hint,link,actions);dialog.showModal();
 }catch(e){status(text('Could not open a room. Please try again.','Oda açılamadı. Lütfen tekrar dene.'));console.error(e);}
}

// ---------- menus, sound, language -----------------------------------------------
function pauseGame(){try{adapter?.pause?.();if(active==='bitbybit')window.DewSession?.pause?.();}catch(e){console.error(e);}}
function closeMenu(){const m=$('game-menu');if(m&&!m.hidden){m.hidden=true;$('game-switch').setAttribute('aria-expanded','false');}}
$('game-switch').onclick=()=>{const m=$('game-menu');m.hidden=!m.hidden;if(!m.hidden)pauseGame();$('game-switch').setAttribute('aria-expanded',String(!m.hidden));sfx.click();if(!m.hidden)m.querySelector('[aria-checked="true"]')?.focus();};
document.addEventListener('keydown',e=>{if(e.key==='Escape'){if(!$('game-menu').hidden){closeMenu();$('game-switch').focus();}if(!$('music-panel').hidden)toggleMusic();}});
document.addEventListener('pointerdown',e=>{if(!e.target.closest('.game-pick'))closeMenu();if(!e.target.closest('#music-panel')&&!$('music-panel').hidden&&!e.target.closest('#world-host'))toggleMusic();if(!$('room-menu').hidden&&!e.target.closest('#room-actions'))closeRoomMenu();if(!$('hud-menu').hidden&&!e.target.closest('#hud-more-wrap'))closeHudMenu();});
for(const b of document.querySelectorAll('.js-sfx'))b.onclick=()=>{setSfx(!sfxEnabled());if(sfxEnabled())sfx.click();};
onSfxChange(()=>{sfxLabel();syncLegacySound();});
function toggleLang(){lang=lang==='en'?'tr':'en';try{localStorage.setItem('dewcade-lang',lang);}catch{}sfx.click();words();if(active==='bitbybit')$('lang')?.click();else if(active==='ucuca'&&adapter?.setLanguage)adapter.setLanguage(lang);else if(active)activate(active,{historyEntry:false,transition:false});if(view==='records')records();}
for(const b of document.querySelectorAll('.js-lang'))b.onclick=toggleLang;
let musicLoaded=false;
async function toggleMusic(){const p=$('music-panel');p.hidden=!p.hidden;if(!p.hidden)sfx.open();if(!musicLoaded&&!p.hidden){musicLoaded=true;p.replaceChildren();const h=document.createElement('h2');h.textContent=text('jukebox','müzik kutusu');const body=document.createElement('div');p.append(h,body);try{await mountAudio(body,lang);}catch{musicLoaded=false;body.textContent=text('Music could not load.','Müzik yüklenemedi.');}}}


// A friend's link: join on this game's cabinet, not on another game's form.
async function arriveByLink(id){
 if(id==='arcade')await goWorld(false,{fromSession:true});else await activate(id,{historyEntry:false,transition:false});
 try{await ensureLegacy();}catch(e){console.error(e);status(text('Could not reach the room. Please try again.','Odaya ulaşılamadı. Lütfen tekrar dene.'));return;}
 if(!$('join')||$('join-box').hidden)return;
 const code=$('join-room').textContent.trim();const g=findGame(id)||{name:text('the arcade','salon')};
 const {d,panel}=dialogShell('join-dialog',text(`join room ${code}`,`${code} odasına katıl`));
 const p=document.createElement('p');p.textContent=id==='arcade'?text('A friend is waiting for you in the arcade. Pick a name and step in.','Bir arkadaşın seni salonda bekliyor. Bir ad seç ve gir.'):text(`A friend is waiting at the ${g.name} machine. Pick a name and step in.`,`Bir arkadaşın ${g.name} makinesinde bekliyor. Bir ad seç ve gir.`);
 let lk=null;if(id==='arcade'){try{lk=await avatarPicker();}catch(e){console.error(e);}}
 const name=document.createElement('input');name.id='join-name';name.className='px-input';name.maxLength=12;name.autocomplete='off';name.spellcheck=false;name.value=$('name').value;name.ariaLabel=text('Your name','Adın');
 const go=document.createElement('button');go.id='join-go';go.className='px-btn primary';go.textContent=text('join','katıl');
 const later=document.createElement('button');later.className='px-btn ghost';later.textContent=text('play alone','tek oyna');later.onclick=()=>d.close();
 go.onclick=()=>{$('name').value=(name.value.trim()||$('name').value).slice(0,12);$('name').dispatchEvent(new Event('input',{bubbles:true}));sfx.coin();$('join').click();d.close();};
 name.addEventListener('keydown',e=>{if(e.key==='Enter')go.click();});
 const actions=document.createElement('div');actions.className='px-actions';actions.append(go,later);if(lk)d.classList.add('wide');panel.append(p,name,...(lk?[lk]:[]),actions);d.showModal();name.focus();name.select();
}

function setAvatar(a){if(!AV_RE.test(a))return;avatar=a;look=a.split('.')[0];try{localStorage.setItem('dewcade-avatar-v1',a);localStorage.setItem('dewcade-look',look);}catch{}world?.setLook?.(a);wardrobeLabel();if(sharedArcade())sendPos(world?.here?.());}
function wardrobeLabel(){const b=$('wardrobe');if(!b)return;b.replaceChildren(icon('invite'),Object.assign(document.createElement('span'),{className:'lbl',textContent:text('look','görünüş')}));b.ariaLabel=text('Change your look','Görünüşünü değiştir');const m=document.querySelector('.hud-look');if(m)m.textContent=text('look','görünüş');}
// The wardrobe: a live preview from four sides and the five choices; every pick applies at once.
const AV_NAMES={flip:['flip','kabarık'],long:['long','uzun'],bun:['bun','topuz'],beanie:['beanie','bere'],short:['short','kısa'],curly:['curly','kıvırcık'],brown:['brown','kahverengi'],black:['black','siyah'],blonde:['blonde','sarı'],ginger:['ginger','kızıl'],pink:['pink','pembe'],lilac:['lilac','lila'],white:['white','beyaz'],blue:['blue','mavi'],bob:['bob','küt'],cap:['cap','kasket'],rose:['rose','pembe'],teal:['teal','turkuaz'],leaf:['leaf','yeşil'],gold:['mustard','hardal'],night:['navy','lacivert'],coral:['coral','mercan'],grey:['grey','gri'],none:['nothing','hiçbir şey'],balloon:['balloon','balon'],puppy:['puppy','köpek'],flower:['flowers','çiçek'],icecream:['ice cream','dondurma']};
const avName=k=>AV_NAMES[k]?AV_NAMES[k][lang==='tr'?1:0]:k;
async function avatarPicker(){
 const A=await import('/arcade/world/art.js');
 let cur=A.parseAvatar(avatar)||A.parseAvatar(AV_DEFAULT[look]);
 const wrap=document.createElement('div');wrap.className='av-pick';
 const stage=document.createElement('div');stage.className='av-stage';stage.setAttribute('aria-hidden','true');
 const views=[0,1,2,3].map(()=>{const c=document.createElement('canvas');c.width=36;c.height=48;return c;});stage.append(...views);
 const pup=A.puppyFrames();
 // each view: the visitor from one side with what they hold, and the puppy at their heel
 const draw=()=>{const key=A.avatarKey(cur),f=A.avatarFrames(key);['down','left','up','right'].forEach((dir,i)=>{const x=px.crisp(views[i].getContext('2d')),cx=18,cy=46;x.clearRect(0,0,36,48);
  if(cur.item==='puppy'){const side=dir==='left'?1:-1;x.drawImage(pup[dir==='left'?'left':'right'][0],dir==='down'?cx-18:cx+side*10-7,cy-10);}
  A.drawHeld(x,cx,cy,cur.body,dir,cur.item,'back',0);x.drawImage(f[dir][0],cx-8,cy-23);A.drawHeld(x,cx,cy,cur.body,dir,cur.item,'front',0);});};
 const apply=()=>{draw();setAvatar(A.avatarKey(cur));};
 const row=(label,el)=>{const r=document.createElement('div');r.className='av-row';const h=document.createElement('span');h.className='av-label';h.textContent=label;r.append(h,el);return r;};
 const swatches=(label,items,get,set)=>{const g=document.createElement('div');g.className='av-sw';g.role='radiogroup';g.ariaLabel=label;const render=()=>g.replaceChildren(...items.map(([val,color,name])=>{const b=document.createElement('button');b.type='button';b.role='radio';b.ariaLabel=name;b.title=name;b.style.setProperty('--sw',color);b.setAttribute('aria-checked',String(get()===val));b.onclick=()=>{sfx.tick();set(val);render();apply();};return b;}));render();return g;};
 const hairHost=document.createElement('div');
 const hairSeg=()=>hairHost.replaceChildren(seg(text('Hair','Saç'),A.AVATAR.hair[cur.body].map(h=>[h,avName(h)]),cur.hair,v=>{cur={...cur,hair:v};apply();}));hairSeg();
 const body=seg(text('Character','Karakter'),[['girl',text('girl','kız')],['boy',text('boy','oğlan')]],cur.body,v=>{if(v===cur.body)return;cur={...cur,body:v,hair:A.AVATAR.hair[v][0]};hairSeg();apply();});
 const hc=swatches(text('Hair colour','Saç rengi'),Object.entries(A.AVATAR.hairColor).map(([k,r])=>[k,px.col(r[1]),avName(k)]),()=>cur.hc,v=>{cur={...cur,hc:v};});
 const skin=swatches(text('Skin','Ten'),A.AVATAR.skin.map((r,i)=>[i,px.col(r[0]),text(`skin tone ${i+1}`,`ten rengi ${i+1}`)]),()=>cur.skin,v=>{cur={...cur,skin:v};});
 const fit=swatches(text('Outfit','Kıyafet'),Object.entries(A.AVATAR.outfit).map(([k,f])=>[k,px.col(f+3),avName(k)]),()=>cur.fit,v=>{cur={...cur,fit:v};});
 const item=seg(text('In hand','Elinde'),A.AVATAR.item.map(k=>[k,avName(k)]),cur.item,v=>{cur={...cur,item:v};apply();});item.classList.add('wrap');
 const opts=document.createElement('div');opts.className='av-opts';
 opts.append(row(text('character','karakter'),body),row(text('hair','saç'),hairHost),row(text('hair colour','saç rengi'),hc),row(text('skin','ten'),skin),row(text('outfit','kıyafet'),fit),row(text('in hand','elinde'),item));
 wrap.append(stage,opts);draw();return wrap;
}
async function openWardrobe(){sfx.click();let pick;try{pick=await avatarPicker();}catch(e){console.error(e);return;}
 const {d,panel}=dialogShell('wardrobe-dialog',text('your look','görünüşün'));d.classList.add('wide');
 const done=document.createElement('button');done.className='px-btn primary';done.textContent=text('done','tamam');done.onclick=()=>d.close();
 const actions=document.createElement('div');actions.className='px-actions';actions.append(done);panel.append(pick,actions);d.showModal();}

// ---------- boot ------------------------------------------------------------------
document.addEventListener('click',e=>{const a=e.target.closest('a[data-game],a[data-route]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||a.closest('#world-host'))return;e.preventDefault();if(a.dataset.game){if(view==='world')enterFromWorld(a.dataset.game);else activate(a.dataset.game);}else goWorld();});
$('quick-play').onclick=()=>{sfx.coin();activate('bitbybit',{quick:true});};$('back-world').onclick=()=>{sfx.back();goWorld();};$('records-back').onclick=()=>{sfx.back();goWorld();};$('records-button').onclick=()=>{sfx.click();records();};$('invite-button').onclick=invite;
window.addEventListener('popstate',()=>{const id=location.pathname.split('/')[2];if(findGame(id))activate(id,{historyEntry:false});else goWorld(false);});
document.addEventListener('visibilitychange',()=>{if(document.hidden){adapter?.pause();world?.pause?.();}else{adapter?.resume();if(view==='world')world?.resume?.();}});
addEventListener('resize',()=>{drawWordmark();drawMarquee();});
const hintDone=()=>{document.body.classList.add('hint-done');removeEventListener('pointerdown',hintDone);removeEventListener('keydown',hintDone);};addEventListener('pointerdown',hintDone);addEventListener('keydown',hintDone);setTimeout(hintDone,9000);
document.addEventListener('pointerover',e=>{const b=e.target.closest?.('.px-btn,.px-seg button');if(b&&!(e.relatedTarget instanceof Node&&b.contains(e.relatedTarget)))sfx.hover();});
for(const el of [...document.querySelectorAll('.hud-actions > .px-btn'),$('hud-more-wrap')]){const hang=document.createElement('span');hang.className='hang';el.before(hang);hang.append(el);}
$('wardrobe').onclick=openWardrobe;document.querySelector('.hud-look').onclick=()=>{closeHudMenu();openWardrobe();};
words();wardrobeLabel();
const initial=location.pathname.split('/')[2];count(findGame(initial)?'direct':'world');
if(new URLSearchParams(location.search).has('room')){if(!findGame(initial))arriveByLink('arcade');else if(initial!=='bitbybit')arriveByLink(initial);else activate('bitbybit',{historyEntry:false,transition:false});}else if(findGame(initial))activate(initial,{historyEntry:false,transition:false});else goWorld(false);
