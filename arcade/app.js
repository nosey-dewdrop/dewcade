import {games,findGame} from './registry.js';
import {mountAudio} from './audio.js';
import {count} from './metrics.js';
import {mountWorld, setWorldVisible} from './world.js';
const $=id=>document.getElementById(id);
let lang;try{lang=localStorage.getItem('dewcade-lang')||localStorage.getItem('idkname-lang')||'en';}catch{lang='en';}
let active=null,adapter=null,legacyPromise=null,session=null,generation=0;
const mediaHomes=new Map();
const snapshots=new Map();
let switchOptions=null;
const text=(en,tr)=>lang==='tr'?tr:en;
const status=s=>$('dew-status').textContent=s;
function words(){document.documentElement.lang=lang;$('dew-language').textContent=lang==='tr'?'EN':'TR';
 const pairs={'quick-play':['quick play','hemen oyna'],'records-button':['records','rekorlar'],'music-button':['sound','ses'],'music-close':['close','kapat'],'welcome-note':['a little place to stay awhile','biraz daha kalmak isteyeceğin bir yer'],'welcome-title':['Come in. Make yourself at home.','İçeri gel. Kendini evinde hisset.'],'welcome-copy':['Pick a machine. Bring a friend. One more game?','Bir makine seç. Arkadaşını çağır. Bir oyun daha?'],'footer-copy':['independent games, shared little moments.','bağımsız oyunlar, paylaşılan küçük anlar.'],'back-world':['arcade','salon'],'invite-button':['invite','davet'],'switch-label':['game','oyun'],'records-back':['arcade','salon'],'records-title':['Your little victories','Küçük zaferlerin'],'records-note':['Records on this device. Scores are unverified.','Bu cihazdaki rekorlar. Skorlar doğrulanmamıştır.'],'leave-room':['Leave room','Odadan ayrıl'],'block-room':['Disconnect & block','Bağlantıyı kes ve engelle'],'report-room':['Report','Bildir'],'room-menu-title':['room','oda'],'room-invite':['Copy an invitation','Davet bağlantısı']};Object.entries(pairs).forEach(([id,a])=>$(id)&&( $(id).textContent=a[lang==='tr'?1:0]));
 $('game-switch').replaceChildren();
 games.forEach(g=>$('game-switch').add(new Option(g.name,g.id)));if(active)$('game-switch').value=active;
 mountWorld(games,lang);$('dock-menu').querySelector('summary').ariaLabel=text('Arcade menu','Salon menüsü');$('music-panel').ariaLabel=text('Sound','Ses');if(session)updateRoomActions(session.info());

}
function result(r){count('result');const rec={...r,players:Array.isArray(r.players)?r.players:(session?.info().connected?session.info().names:['you']),gameVersion:findGame(r.game)?.version||1,timestamp:new Date().toISOString(),verification:'unverified',difficulty:r.difficulty||'normal'};try{const old=JSON.parse(localStorage.getItem('dewcade-results-v1')||'[]');localStorage.setItem('dewcade-results-v1',JSON.stringify([rec,...(Array.isArray(old)?old:[])].slice(0,100)));}catch{} if(rec.score>0&&!navigator.webdriver&&!new URLSearchParams(location.search).has('test'))fetch('/api/results',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(rec)}).catch(()=>{}); }
window.addEventListener('dewcade:result',e=>result(e.detail));
function script(src){return new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/'+src;s.onload=resolve;s.onerror=()=>reject(new Error('Could not load '+src));document.body.append(s);});}
async function ensureLegacy(){
 if(legacyPromise)return legacyPromise;
 legacyPromise=(async()=>{const response=await fetch('/bitbybit.html');if(!response.ok)throw Error('bitbybit unavailable');const doc=new DOMParser().parseFromString(await response.text(),'text/html');doc.querySelectorAll('script').forEach(s=>s.remove());$('legacy-root').append(...doc.body.children);
 const css=document.createElement('link');css.rel='stylesheet';css.href='/style.css';document.head.insertBefore(css,document.querySelector('link[href="/arcade/style.css"]'));
 try{if(!localStorage.getItem('idkname-palette'))localStorage.setItem('idkname-palette','meadow');localStorage.setItem('idkname-lang',lang);}catch{}
 const skin=document.createElement('link');skin.rel='stylesheet';skin.href='/arcade/bitbybit-skin.css';document.head.append(skin);
 await new Promise(resolve=>{skin.onload=resolve;skin.onerror=resolve;});
 if(active==='bitbybit')document.body.classList.add('dew-bitbybit');
 for(const src of ['vendor/qrcode.min.js','net.js','engine.js','bot.js','app.js'])await script(src);
 const legacyTools=$('legacy-root').querySelector('.bar-tools');if(legacyTools)$('dock-menu').append(legacyTools);
 session=window.DewSession;session.onChange?.(info=>{if(active!=='bitbybit')media(true);$('session-label').textContent=info.code?text('room ','oda ')+info.code:'';$('game-switch').disabled=!!info.role&&info.role!=='host';updateRoomActions(info);});session.onSwitch(({game})=>{const options=switchOptions||{};switchOptions=null;activate(game,{...options,fromSession:true});});
 for(const id of ['chat','face-0','face-1']){const el=$(id),anchor=document.createComment(id+' home');el.before(anchor);mediaHomes.set(el,anchor);}
 // Keep the original canvas logo's home behavior within this document.
 $('logo-link').addEventListener('click',e=>e.preventDefault());
 if(active!=='bitbybit')session.suspend();
 return session;
 })();return legacyPromise;
}
function updateRoomActions(info){let controls=$('room-actions');if(!controls){controls=document.createElement('span');controls.id='room-actions';const leave=document.createElement('button');leave.id='leave-room';leave.textContent=text('Leave room','Odadan ayrıl');leave.onclick=()=>{session.leave();world();};const block=document.createElement('button');block.id='block-room';block.textContent=text('Disconnect & block','Bağlantıyı kes ve engelle');block.onclick=()=>{session.blockPeer();status(text('Peer disconnected. This room is closed to new arrivals.','Bağlantı kesildi. Bu oda yeni katılımlara kapalı.'));};const report=document.createElement('button');report.id='report-room';report.textContent=text('Report','Bildir');report.onclick=reportRoom;controls.append(leave,block,report);$('room-menu').querySelector('.room-drawer').append(controls);}controls.hidden=!info.code;$('room-menu').hidden=!info.code;$('invite-button').textContent=text('invite','davet');if(!info.code)$('room-menu').open=false;}
function media(away){if(!session)return;for(const [el,anchor]of mediaHomes){if(away)$('session-media').append(el);else anchor.after(el);}$('session-media').hidden=!away||!session.info().connected;}
function stop(){if(active&&adapter?.snapshot)snapshots.set(active,adapter.snapshot());adapter?.destroy();adapter=null;session?.suspend();media(false);$('legacy-root').hidden=true;document.body.classList.remove('dew-bitbybit');}
function path(game){return game?`/play/${game}/`:'/';}
function updatePath(game){const u=new URL(location.href);u.pathname=path(game);if(!session?.info().code)u.searchParams.delete('room');history.pushState({},'',u);}
async function activate(id,{fromSession=false,quick=false,historyEntry=true}={}){
 if(!findGame(id))return;
 if(session&&!fromSession&&session.info().game!==id){switchOptions={quick,historyEntry};if(!session.requestSwitch(id)){switchOptions=null;status(text('The room host chooses the next game.','Sonraki oyunu oda sahibi seçer.'));$('game-switch').value=active;return;}return;}
 $('dock-menu').open=false;$('room-menu').open=false;$('music-panel').hidden=true;$('music-button').setAttribute('aria-expanded','false');setWorldVisible(false);document.body.dataset.surface=id;
 const token=++generation;if(active&&active!==id)count('switch');stop();active=id;status('');$('dew-world').hidden=true;$('dew-records').hidden=true;$('dew-stage').hidden=false;$('active-game').hidden=false;$('game-switch').value=id;
 if(historyEntry)updatePath(id);document.title=`${id} — dewcade`;
 try{
 if(id==='bitbybit'){await ensureLegacy();if(token!==generation)return;document.body.classList.add('dew-bitbybit');$('legacy-root').hidden=false;session.resume();if(quick&&$('home')&&!$('home').hidden)$('solo').click();}
 else{const module=await import(id==='ucuca'?'/games/ucuca/index.mjs':`/games/${id}/index.js`);if(token!==generation)return;adapter=module.mount($('active-game'),{lang,onResult:result,session,initialState:snapshots.get(id)});media(true);}
 if(session){const i=session.info();$('session-label').textContent=i.code?text('room ','oda ')+i.code:'';$('game-switch').disabled=!!i.role&&i.role!=='host';}
 }catch(e){status(text('The game could not load. Please try again.','Oyun yüklenemedi. Lütfen tekrar dene.'));console.error(e);}
}
function world(historyEntry=true){$('dock-menu').open=false;setWorldVisible(true);document.body.dataset.surface='world';const roomImage=document.querySelector('[data-world-src]');if(roomImage&&!roomImage.src)roomImage.src=roomImage.dataset.worldSrc;++generation;stop();active=null;$('dew-world').hidden=false;$('dew-stage').hidden=!session?.info().code;$('active-game').hidden=true;media(true);$('dew-records').hidden=true;document.title='dewcade — a cozy corner to play together';if(historyEntry)updatePath(null);status('');}
function records(){$('dock-menu').open=false;setWorldVisible(false);document.body.dataset.surface='records';++generation;stop();active=null;$('dew-world').hidden=true;$('dew-stage').hidden=!session?.info().code;$('active-game').hidden=true;media(true);$('dew-records').hidden=false;$('records-list').replaceChildren();let rows=[];try{rows=JSON.parse(localStorage.getItem('dewcade-results-v1')||'[]');}catch{}if(!Array.isArray(rows))rows=[];
 const best=new Map();rows.filter(r=>r&&findGame(r.game)&&Number.isFinite(r.score)).forEach(r=>{const key=[r.game,'v'+(r.gameVersion||1),r.mode,r.difficulty].join(' / ');if(!best.has(key)||best.get(key).score<r.score)best.set(key,r);});
 for(const [key,r]of best){const a=document.createElement('article'),h=document.createElement('h2'),p=document.createElement('p');h.textContent=key;p.textContent=String(r.score);a.append(h,p);$('records-list').append(a);}if(!best.size)$('records-list').textContent=text('Your first record is one game away.','İlk rekorun bir oyun uzakta.');
 mountLeaderboard();
 const link=document.createElement('a');link.href='/play/bitbybit/';link.dataset.game='bitbybit';link.textContent=text('bitbybit shared scoreboard','bitbybit ortak skor tablosu');$('records-list').append(link);
}
function mountLeaderboard(){
 const section=document.createElement('section'),heading=document.createElement('h2'),controls=document.createElement('div'),list=document.createElement('ol'),note=document.createElement('p');heading.textContent=text('Shared scoreboard','Ortak skor tablosu');controls.className='game-toolbar';
 const game=document.createElement('select'),mode=document.createElement('select'),difficulty=document.createElement('select');game.ariaLabel=text('Game','Oyun');mode.ariaLabel=text('Mode','Mod');difficulty.ariaLabel=text('Difficulty or language','Zorluk veya dil');games.forEach(g=>game.add(new Option(g.name,g.id)));controls.append(game,mode,difficulty);section.append(heading,controls,note,list);$('records-list').append(section);let requestId=0;
 function options(){const g=findGame(game.value);mode.replaceChildren(...g.modes.map(v=>new Option(v,v)));difficulty.replaceChildren(...(g.id==='ucuca'?['tr','en']:g.id==='bitbybit'?['normal','easy','hard','mixed']:['normal']).map(v=>new Option(v,v)));load();}
 async function load(){const id=++requestId;note.textContent=text('Loading unverified scores…','Doğrulanmamış skorlar yükleniyor…');list.replaceChildren();try{const q=new URLSearchParams({game:game.value,gameVersion:findGame(game.value).version||1,mode:mode.value,difficulty:difficulty.value});const r=await fetch('/api/results?'+q);if(!r.ok)throw Error('unavailable');const b=await r.json();if(id!==requestId||!section.isConnected)return;if(!Array.isArray(b.top))throw Error('invalid');note.textContent=text('Player-submitted, unverified scores.','Oyuncuların gönderdiği, doğrulanmamış skorlar.');if(!b.top.length)note.textContent+=' '+text('No records in this category yet.','Bu kategoride henüz kayıt yok.');b.top.forEach(row=>{if(!Array.isArray(row.players)||!Number.isFinite(row.score))return;const li=document.createElement('li');li.textContent=row.players.join(' + ')+' — '+row.score;list.append(li);});}catch{if(id===requestId)note.textContent=text('Shared scores are unavailable. Your device records are safe.','Ortak skorlar şu an alınamıyor. Cihazındaki rekorlar korunuyor.');}}
 game.onchange=options;mode.onchange=load;difficulty.onchange=load;options();
}
function reportRoom(){
 const info=session?.info();if(!info?.code)return;
 const dialog=document.createElement('dialog');dialog.id='report-dialog';const title=document.createElement('h2');title.textContent=text('Report this room','Bu odayı bildir');const note=document.createElement('p');note.textContent=text('Only the room code and reason are saved privately. No messages, photos or recordings are included. Sending a report also disconnects the other player.','Yalnızca oda kodu ve neden özel olarak kaydedilir. Mesaj, fotoğraf veya kayıt eklenmez. Bildirim gönderildiğinde diğer oyuncunun bağlantısı da kesilir.');
 const reason=document.createElement('select');reason.ariaLabel=text('Reason','Neden');[['harassment','Harassment','Taciz'],['unsafe-media','Unsafe media','Uygunsuz medya'],['spam','Spam','Spam'],['other','Other','Diğer']].forEach(([value,en,tr])=>reason.add(new Option(text(en,tr),value)));
 const message=document.createElement('p');message.setAttribute('role','status');const send=document.createElement('button');send.textContent=text('Send report & disconnect','Bildir ve bağlantıyı kes');send.onclick=async()=>{send.disabled=true;try{const response=await fetch('/api/reports',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({room:info.code,reason:reason.value}),signal:AbortSignal.timeout(8000)});if(!response.ok)throw Error('report unavailable');session.blockPeer();message.textContent=text('Report saved privately for review. The other player is disconnected.','Bildirim incelenmek üzere özel olarak kaydedildi. Diğer oyuncunun bağlantısı kesildi.');}catch{message.textContent=text('Could not send. You can still disconnect using room controls.','Gönderilemedi. Oda kontrollerinden bağlantıyı yine de kesebilirsin.');send.disabled=false;}};
 const close=document.createElement('button');close.textContent=text('Close','Kapat');close.onclick=()=>{dialog.close();dialog.remove();};dialog.append(title,note,reason,send,message,close);document.body.append(dialog);dialog.showModal();
}
async function invite(){
 count('invite');
 try{
 const desired=active||'bitbybit';
 if(!session?.info().code){await ensureLegacy();await session.createRoom();if(session.info().game!==desired)session.requestSwitch(desired);else await activate(desired);}
 const url=new URL('/play/bitbybit/',location.origin);url.searchParams.set('room',session.info().code);
 const params=new URLSearchParams(location.search);for(const key of ['test','relay'])if(params.has(key))url.searchParams.set(key,params.get(key));
 let dialog=$('invite-dialog');if(dialog)dialog.remove();dialog=document.createElement('dialog');dialog.id='invite-dialog';
 const title=document.createElement('h2');title.textContent=text('Come play with me','Birlikte oynayalım');const code=document.createElement('p');code.textContent=text('Room ','Oda ')+session.info().code;
 const cv=document.createElement('canvas');cv.ariaLabel=text('Scan to join this room','Bu odaya katılmak için tara');const q=window.qrcode(0,'M');q.addData(url.href);q.make();const n=q.getModuleCount();cv.width=cv.height=(n+8)*5;const ctx=cv.getContext('2d');ctx.fillStyle='#fff';ctx.fillRect(0,0,cv.width,cv.height);ctx.fillStyle='#292b30';for(let y=0;y<n;y++)for(let x=0;x<n;x++)if(q.isDark(y,x))ctx.fillRect((x+4)*5,(y+4)*5,5,5);
 const link=document.createElement('input');link.readOnly=true;link.value=url.href;link.ariaLabel=text('Invitation link','Davet bağlantısı');const copy=document.createElement('button');copy.textContent=text('Copy invitation','Daveti kopyala');copy.onclick=async()=>{try{await navigator.clipboard.writeText(url.href);copy.textContent=text('Copied','Kopyalandı');}catch{link.select();}};
 const close=document.createElement('button');close.textContent=text('Done','Tamam');close.onclick=()=>dialog.close();dialog.append(title,cv,code,link,copy,close);document.body.append(dialog);dialog.showModal();
 }catch(e){status(text('Could not open a room. Please try again.','Oda açılamadı. Lütfen tekrar dene.'));console.error(e);}
}

$('dew-world').before($('dew-stage'));
$('dew-header').insertBefore(document.querySelector('.stage-nav'),$('quick-play'));
$('room-menu').querySelector('.room-drawer').prepend($('session-label'));
$('room-menu').addEventListener('toggle',()=>{if($('room-menu').open)$('dock-menu').open=false;});
$('dock-menu').addEventListener('toggle',()=>{if($('dock-menu').open)$('room-menu').open=false;});
$('room-invite').onclick=()=>{$('room-menu').open=false;invite();};
words();
document.addEventListener('click',e=>{const a=e.target.closest('a[data-game],a[data-route]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey)return;e.preventDefault();if(a.dataset.game)activate(a.dataset.game);else world();});
$('quick-play').onclick=()=>activate('bitbybit',{quick:true});$('back-world').onclick=()=>world();$('records-back').onclick=()=>world();$('records-button').onclick=records;$('game-switch').onchange=e=>activate(e.target.value);$('invite-button').onclick=invite;
$('dew-language').onclick=()=>{lang=lang==='en'?'tr':'en';try{localStorage.setItem('dewcade-lang',lang);}catch{}words();if(session)$('lang')?.click();if(adapter?.setLanguage)adapter.setLanguage(lang);if(document.body.dataset.surface==='records')records();};
$('music-close').onclick=()=>{$('music-panel').hidden=true;$('music-button').setAttribute('aria-expanded','false');$('dock-menu').open=false;$('dock-menu').querySelector('summary').focus();};
let musicLoaded=false;$('music-button').onclick=async()=>{$('music-panel').hidden=!$('music-panel').hidden;$('music-button').setAttribute('aria-expanded',String(!$('music-panel').hidden));if(!musicLoaded){musicLoaded=true;try{await mountAudio($('music-content'),lang);}catch{musicLoaded=false;$('music-content').textContent=text('Music could not load.','Müzik yüklenemedi.');}}};
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&($('dock-menu').open||$('room-menu').open||!$('music-panel').hidden)){$('dock-menu').open=false;$('room-menu').open=false;$('music-panel').hidden=true;$('music-button').setAttribute('aria-expanded','false');$('dock-menu').querySelector('summary').focus();}});
window.addEventListener('popstate',()=>{const id=location.pathname.split('/')[2];if(findGame(id))activate(id,{historyEntry:false});else world(false);});
document.addEventListener('visibilitychange',()=>{if(document.hidden)adapter?.pause();else adapter?.resume();});
const initial=location.pathname.split('/')[2];document.body.dataset.surface=findGame(initial)?initial:'world';setWorldVisible(!findGame(initial));count(findGame(initial)?'direct':'world');if(new URLSearchParams(location.search).has('room'))activate('bitbybit',{historyEntry:false});else if(findGame(initial))activate(initial,{historyEntry:false});
