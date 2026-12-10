const backdrop=typeof Image==='undefined'?null:new Image();if(backdrop)backdrop.src='/assets/dewcade/quality/garden-board.webp';
// Original pixel garden. Decoration is deliberately low contrast; edible fruit is outlined.
export function garden(c,s,time,particles,growth,tr){
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);};

 const ready=backdrop?.complete&&backdrop.naturalWidth;if(ready){c.imageSmoothingEnabled=false;c.drawImage(backdrop,0,0,736,576);}else{
 rect(0,0,736,576,'#342b32');rect(4,4,728,568,'#9b624d');
 // The entire playable plot is framed by a lived-in allotment; none of these objects collide.
 for(let y=6;y<576;y+=16)for(let x=6;x<736;x+=32){rect(x,y,29,13,(x/32+y/16)%3===0?'#b48464':'#a57458');rect(x+2,y+2,25,2,'#c69a71');}
 const leaf=(x,y,col)=>{rect(x+4,y,8,4,col);rect(x,y+4,16,8,col);rect(x+4,y+12,8,4,col);rect(x+7,y+3,2,10,'#42604b');};
 const flower=(x,y,col)=>{rect(x+6,y+9,3,14,'#42604b');rect(x,y+15,7,4,'#739565');rect(x+8,y+17,7,4,'#739565');rect(x+3,y,8,14,col);rect(x,y+3,14,8,col);rect(x+5,y+5,4,4,'#e9b85f');};
 for(let x=12;x<728;x+=24){rect(x,12,18,29,'#543e36');rect(x+2,10,14,3,'#d2a57a');rect(x+3,16,3,21,'#b68560');}
 rect(8,22,720,5,'#d3a47a');rect(8,33,720,5,'#744e3f');
 // Top beds: terracotta troughs, layered leaves, and flowers in varied clusters.
 for(const x of [38,126,220,424,518,626]){rect(x,28,60,16,'#493c35');rect(x+3,29,54,11,'#b86d53');rect(x+6,39,48,4,'#8b5147');leaf(x+6,16,'#739565');leaf(x+22,11,'#94ab75');leaf(x+37,18,'#64875e');flower(x+24,7,'#c87578');}
 // Side beds frame a narrow walking path. Richness stays outside the gameplay rectangle.
 for(let y=66;y<510;y+=58){for(const x of [10,704]){rect(x-3,y-4,25,44,'#715644');leaf(x,y,'#506d51');leaf(x+3,y+18,'#8a9e69');flower(x+3,y+8,y%116?'#e9b85f':'#c87578');}}
 for(let x=55;x<680;x+=30){rect(x,540,25,17,'#856653');rect(x+2,538,20,17,'#c1a37a');rect(x+4,540,15,3,'#d4bb8e');}
 // A watering can and a little seed tray at the near edge.
 rect(25,535,23,22,'#342b32');rect(28,537,18,17,'#739b92');rect(32,533,10,4,'#b1c6aa');rect(45,539,14,4,'#739b92');rect(55,535,4,7,'#a8c1a6');rect(20,539,6,12,'#739b92');rect(22,541,3,8,'#9b624d');
 rect(675,539,36,18,'#65483b');rect(679,542,28,11,'#cfad79');for(let x=680;x<708;x+=8){rect(x,544,5,6,'#739565');rect(x+1,541,3,4,'#aec18c');}
 }
 c.save();c.translate(48,48);
 if(!ready){
 rect(0,0,640,480,'#527a59');
 // Irregular moss, seed flecks and short blades replace the chessboard grid.
 for(let y=0;y<24;y++)for(let x=0;x<32;x++){
 const n=(x*37+y*71)%19;if(n<6)rect(x*20+(n%3)*4,y*20+(n%4)*3,9,5,'#5a815e');
 if(n===7){rect(x*20+12,y*20+11,2,5,'#426b4b');rect(x*20+9,y*20+13,2,3,'#426b4b');}
 if(n===14){rect(x*20+5,y*20+7,3,2,'#a1a77b');rect(x*20+7,y*20+9,2,2,'#54795f');}
 }
 // Soft garden beds sit behind the action, with worn stepping stones and fallen petals.
 for(let i=0;i<7;i++){const x=80+i*73,y=52+(i%2)*344;rect(x,y,12,6,'#668b64');rect(x+2,y-2,8,2,'#779775');rect(x+4,y+6,7,2,'#55765b');}
 for(let i=0;i<18;i++){const x=(i*139+21)%630,y=(i*83+19)%470;rect(x,y,2,3,'#91a27b');if(i%3===0)rect(x+3,y-1,3,2,'#b5aa87');}
 // A low inset wooden frame; edge wraps are marked with paired leaf portals.
 rect(0,0,640,4,'#9b624d');rect(0,476,640,4,'#9b624d');rect(0,0,4,480,'#9b624d');rect(636,0,4,480,'#9b624d');
 }
 for(const [x,y] of [[2,235],[626,235],[315,2],[315,466]]){rect(x,y,12,8,'#b1bd8a');rect(x+3,y+2,6,4,'#6c8e61');}
 s.food.forEach(([x,y],i)=>{
 const px=x*20,py=y*20,bob=Math.sin(time/260+i*3)>0?0:1;
 rect(px+1,py+17,18,2,'#3f6349');rect(px+2,py+1,2,3,'#f3dfb0');rect(px+16,py+14,2,3,'#f3dfb0');
 if(i===0){ // Strawberry with leaf crown and tiny seeds.
 rect(px+5,py+6-bob,11,8,'#342b32');rect(px+7,py+14-bob,7,3,'#342b32');rect(px+6,py+6-bob,9,7,'#d57872');rect(px+8,py+13-bob,5,3,'#c16365');rect(px+6,py+3-bob,3,4,'#b6c48a');rect(px+10,py+2-bob,3,5,'#b6c48a');rect(px+13,py+4-bob,3,3,'#b6c48a');rect(px+8,py+8-bob,2,2,'#f3dfb0');rect(px+12,py+10-bob,2,2,'#f3dfb0');
 }else{ // Golden pear.
 rect(px+7,py+4-bob,7,11,'#342b32');rect(px+4,py+9-bob,13,7,'#342b32');rect(px+6,py+9-bob,9,6,'#e9b85f');rect(px+8,py+5-bob,5,6,'#e9b85f');rect(px+7,py+10-bob,3,3,'#f3dfb0');rect(px+10,py+1-bob,2,4,'#63483d');rect(px+12,py+2-bob,4,2,'#b6c48a');}
 });
 s.snakes.forEach((a,i)=>{
 const col=i?'#a7bd83':'#e7949c',shade=i?'#739565':'#bb777f',light=i?'#d0dba1':'#fac5bc';
 // Join adjacent segments into a soft continuous worm; wrapping joins stay at their edge.
 for(let n=1;n<a.body.length;n++){const [x,y]=a.body[n],[nx,ny]=a.body[n-1];if(Math.abs(x-nx)+Math.abs(y-ny)!==1)continue;const px=Math.min(x,nx)*20+5,py=Math.min(y,ny)*20+5;rect(px,py,x===nx?10:30,y===ny?10:30,shade);rect(px+1,py+1,x===nx?8:28,y===ny?8:28,col);}
 // Tail first so the expressive face stays above its connected body.
 for(let n=a.body.length-1;n>=0;n--){const [x,y]=a.body[n],px=x*20,py=y*20;
 rect(px+3,py+17,15,3,'#496b55');rect(px+3,py+2,14,16,'#342b32');rect(px+1,py+5,18,10,'#342b32');rect(px+4,py+2,12,15,col);rect(px+2,py+5,16,9,col);rect(px+5,py+4,9,3,light);rect(px+5,py+14,10,2,shade);
 if(n){rect(px+7,py+9,2,2,shade);rect(px+12,py+10,2,2,shade);}else{
 const dx=a.d[0],dy=a.d[1];
 const eyes=dx?[[10+dx*3,5],[10+dx*3,12]]:[[5,10+dy*3],[12,10+dy*3]];
 for(const [ex,ey] of eyes){rect(px+ex-1,py+ey-1,5,5,'#fff1ce');rect(px+ex+dx,py+ey+dy,2,3,'#342b32');}
 rect(px+7-dx*3,py+10-dy*3,3,2,'#c87578');
 // Leaf sprout is the gardeners' shared character signature.
 rect(px+6-dx*5,py+5-dy*5,3,3,'#43664c');rect(px+3-dx*5,py+3-dy*5,5,3,'#d4cd8d');
 }
 }
 });
 for(const p of particles){rect(p.x,p.y,3,3,p.color);}
 if(growth>0){c.textAlign='center';c.font='24px "Jersey 15", monospace';const text=tr?'Bahçe çiçeklendi!':'The garden blooms!';c.fillStyle='#342b32';c.fillText(text,321,34);c.fillStyle='#f3dfb0';c.fillText(text,320,32);}
 c.restore();
}
