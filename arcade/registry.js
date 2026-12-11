// Everything you can walk up to in the arcade. theme = palette darkest..lightest.
// shared: has a shared online scoreboard (api/results). kind 'booth' is not a game.
export const games = [
  {id:'bitbybit',name:'bitbybit',shared:true,color:'#df8590',theme:['#4b1f33','#7d3650','#b35468','#df8590','#f6b9b8'],players:[1,2],modes:['coop'],en:'Two players. One board.',tr:'İki oyuncu. Tek tahta.'},
  {id:'ucuca',name:'ucuca',shared:true,color:'#e2b649',theme:['#4a2a17','#7d4f1f','#b98428','#e2b649','#f8e08a'],players:[1,2],modes:['fuse','bot','solo','coop'],en:'One word leads to another.',tr:'Bir kelime diğerine bağlanır.'},
  {id:'boop',name:'boop',shared:true,color:'#82c9bf',theme:['#132a36','#28677a','#4799a0','#82c9bf','#c9efe1'],players:[1,2],modes:['rally','versus'],en:'Keep a little rally alive.',tr:'Birlikte topu oyunda tut.'},
  {id:'wiggle',name:'wiggle',shared:true,color:'#9fc566',theme:['#19302b','#3d7142','#68994d','#9fc566','#d6ea98'],players:[1,2],modes:['garden'],en:'A little room to grow.',tr:'Birlikte büyüyecek bir bahçe.'},
  {id:'chess',name:'chess',color:'#e3b27c',theme:['#3b2328','#5b3431','#7e4b3b','#c98d5e','#f4d6a3'],players:[1,2],modes:['bot','friend'],en:'A game at the tea table.',tr:'Çay masasında bir oyun.'},
  {id:'hamsi',name:'hamsilyon',color:'#7a9ddb',theme:['#0f1430','#2a3f7a','#4767ad','#7a9ddb','#bcd5f5'],players:[1,2],modes:['daily','practice'],en:'Dive for rare answers.',tr:'Nadir cevaplar için dal.'},
  {id:'sudoku',name:'sudoku',color:'#f6b9b8',theme:['#3b2328','#7d3650','#c98d5e','#f6b9b8','#fff6e2'],players:[1,2],modes:['solo','coop','race'],en:'Solve together or race.',tr:'Birlikte çöz ya da yarış.'},
  {id:'piano',name:'piano',kind:'studio',color:'#e2b649',theme:['#1d1530','#3a2a55','#6b4a8a','#e2b649','#fff6e2'],players:[1,2],modes:['play'],en:'Four octaves, play together.',tr:'Dört oktav, birlikte çalın.'},
  {id:'jukebox',name:'jukebox',kind:'studio',color:'#e2b649',theme:['#2c1b45','#5e3a7d','#b98428','#e2b649','#f8e08a'],players:[1,2],modes:['tune'],en:'Make a tune, press it on a record.',tr:'Bir ezgi yap, plağa bas.'},
  {id:'booth',name:'photobooth',kind:'booth',color:'#b083d1',theme:['#2c1b45','#4f3175','#7a52a6','#b083d1','#dcb8ee'],players:[1,2],modes:['strip'],en:'Four snaps, one strip.',tr:'Dört kare, tek şerit.'}
];
export const findGame = id => games.find(g=>g.id===id);
