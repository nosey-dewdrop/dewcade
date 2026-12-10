export async function mountAudio(container,lang) {
  const tr=lang==='tr';
  const manifest=await fetch('/audio/tracks.json').then(r=>r.json());
  const valid=manifest.tracks.filter(t=>t.id&&t.title&&t.artist&&t.license&&typeof t.src==='string'&&t.src.startsWith('/audio/'));
  container.replaceChildren();
  const effectsLabel=document.createElement('label'),effects=document.createElement('input');
  effectsLabel.textContent=tr?'Oyun ve salon efektleri ':'Game & room effects ';
  effects.type='range';effects.min='0';effects.max='1';effects.step='.05';
  try{effects.value=localStorage.getItem('dewcade-effects-volume')??'.35';}catch{effects.value='.35';}
  effects.ariaLabel=tr?'Efekt sesi':'Effects volume';effects.oninput=()=>{try{localStorage.setItem('dewcade-effects-volume',effects.value);}catch{}window.dispatchEvent(new CustomEvent('dewcade:effects-volume',{detail:Number(effects.value)}));};effectsLabel.append(effects);container.append(effectsLabel);

  if(!valid.length){const note=document.createElement('p');note.textContent=tr?'Soundtrack için yerimiz hazır. Müzikler eklendiğinde burada çalacak.':'A place for our soundtrack. Music will appear here when the recordings arrive.';container.append(note);return;}
  const audio=new Audio();audio.preload='none';const select=document.createElement('select');select.ariaLabel=tr?'Parça':'Track';
  valid.forEach(t=>select.add(new Option(`${t.title} — ${t.artist}`,t.src)));
  const button=document.createElement('button');button.textContent=tr?'Çal':'Play';
  button.onclick=async()=>{if(!audio.paused){audio.pause();button.textContent=tr?'Çal':'Play';return;}try{if(audio.getAttribute('src')!==select.value)audio.src=select.value;await audio.play();button.textContent=tr?'Duraklat':'Pause';}catch{button.textContent=tr?'Tekrar dene':'Retry';}};
  select.onchange=()=>{audio.pause();audio.removeAttribute('src');button.textContent=tr?'Çal':'Play';};
  const volume=document.createElement('input');volume.type='range';volume.min='0';volume.max='1';volume.step='.05';volume.value='.5';volume.ariaLabel=tr?'Müzik sesi':'Music volume';audio.volume=.5;volume.oninput=()=>audio.volume=Number(volume.value);
  container.append(select,button,volume);
}
