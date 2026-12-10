// The four V0 games. theme = cabinet palette darkest..lightest (pixel kit PAL values).
export const games = [
  {id:'bitbybit',name:'bitbybit',color:'#df8590',theme:['#4b1f33','#7d3650','#b35468','#df8590','#f6b9b8'],players:[1,2],modes:['coop'],en:'Two players. One board.',tr:'İki oyuncu. Tek tahta.'},
  {id:'ucuca',name:'ucuca',color:'#e2b649',theme:['#4a2a17','#7d4f1f','#b98428','#e2b649','#f8e08a'],players:[1,2],modes:['fuse','bot','solo','coop'],en:'One word leads to another.',tr:'Bir kelime diğerine bağlanır.'},
  {id:'boop',name:'boop',color:'#82c9bf',theme:['#132a36','#28677a','#4799a0','#82c9bf','#c9efe1'],players:[1,2],modes:['rally','versus'],en:'Keep a little rally alive.',tr:'Birlikte topu oyunda tut.'},
  {id:'wiggle',name:'wiggle',color:'#9fc566',theme:['#19302b','#3d7142','#68994d','#9fc566','#d6ea98'],players:[1,2],modes:['garden'],en:'A little room to grow.',tr:'Birlikte büyüyecek bir bahçe.'}
];
export const findGame = id => games.find(g=>g.id===id);
