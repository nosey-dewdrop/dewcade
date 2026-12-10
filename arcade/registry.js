export const games = [
  {id:'bitbybit',name:'bitbybit',color:'#e7949c',players:[1,2],modes:['solo','coop'],en:'Two players. One board.',tr:'İki oyuncu. Tek tahta.'},
  {id:'ucuca',name:'ucuca',color:'#e8c379',players:[1,2],modes:['solo','coop'],en:'One word leads to another.',tr:'Bir kelime diğerine bağlanır.'},
  {id:'boop',version:2,name:'boop',color:'#94b9c9',players:[1,2],modes:['rally','versus'],en:'Keep a little rally alive.',tr:'Birlikte topu oyunda tut.'},
  {id:'wiggle',version:2,name:'wiggle',color:'#a7bd83',players:[1,2],modes:['garden'],en:'A little room to grow.',tr:'Birlikte büyüyecek bir bahçe.'}
];
export const findGame = id => games.find(g=>g.id===id);
