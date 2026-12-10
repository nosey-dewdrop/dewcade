const backdrop=typeof Image==='undefined'?null:new Image();if(backdrop)backdrop.src='/assets/dewcade/quality/boop-board.webp';
// Original canvas-native pixel art; logical coordinates remain the game simulation's.
export function arena(c,s,particles,trail,tr){
 const rect=(x,y,w,h,col)=>{c.fillStyle=col;c.fillRect(Math.round(x),Math.round(y),w,h);};
 if(backdrop?.complete&&backdrop.naturalWidth){c.imageSmoothingEnabled=false;c.drawImage(backdrop,0,0,720,420);}else{
 rect(0,0,720,420,'#342b32');rect(8,8,704,404,'#8d5749');
 for(let y=12;y<420;y+=35){rect(12,y,696,2,'#6d443d');for(let x=(y%2?24:84);x<710;x+=120)rect(x,y,2,34,'#75483e');}
 rect(20,14,680,392,'#bd8c64');rect(26,20,668,380,'#52766d');rect(32,26,656,368,'#49776a');
 // Woven felt and stitched boundary, not a checkerboard.
 for(let y=32;y<394;y+=12)for(let x=32;x<688;x+=12)rect(x,y,2,1,(x+y)%24?'#4d7a6d':'#457265');
 for(let x=58;x<670;x+=20){rect(x,27,9,2,'#acb78e');rect(x,391,9,2,'#acb78e');}
 for(let y=40;y<390;y+=20){rect(30,y,2,9,'#acb78e');rect(688,y,2,9,'#acb78e');}
 }
 // Center emblem and optional rally ribbon. Versus is an open court.
 c.strokeStyle='#91a58a';c.lineWidth=2;c.beginPath();c.arc(360,210,67,0,Math.PI*2);c.stroke();
 for(let y=38;y<386;y+=22)rect(359,y,2,8,'#a8b598');
 if(s.mode==='rally'){
 const gap=Math.max(130,240-Math.floor(s.score/5)*10),center=210+Math.sin(s.time/2.8)*48;
 for(const [y,h] of [[26,Math.max(0,center-gap/2-26)],[center+gap/2,394-center-gap/2]]){rect(353,y,14,h,'#342b32');rect(356,y,8,h,'#d4ac72');for(let yy=y+6;yy<y+h-4;yy+=12)rect(356,yy,8,3,'#ac7853');}
 rect(348,center-gap/2-4,24,8,'#edd296');rect(348,center+gap/2-4,24,8,'#edd296');
 }
 // Four inset screws establish a small physical toy arena.
 for(const x of [12,700])for(const y of [12,400]){rect(x,y,8,8,'#503e3b');rect(x+2,y+3,4,2,'#d4ac72');}
 trail.forEach((p,i)=>rect(p[0]-3,p[1]-3,6,6,i>trail.length-4?'#e0d6af':'#86a58b'));
 s.p.forEach((y,i)=>{
 const x=i?670:30,col=i?'#a7bd83':'#e7949c';
 rect(x+4,y-42,18,88,'#342b32');rect(x,y-37,24,74,'#342b32');rect(x+3,y-37,18,74,col);rect(x+6,y-42,12,84,col);
 rect(x+7,y+43,10,11,'#342b32');rect(x+9,y+43,6,8,'#b88361');rect(x+8,y-45,8,3,'#f3dfb0');
 rect(x+4,y-31,3,59,i?'#c5d4a2':'#f3b4b2');rect(x+5,y+30,15,5,i?'#718a65':'#ac676d');
 // Little paddle keepers: eyes look inward toward the shared ball.
 const eyeX=x+(i?6:12);rect(eyeX,y-9,4,5,'#342b32');rect(eyeX,y+4,4,5,'#342b32');rect(x+(i?3:17),y+12,4,4,'#c87578');
 });
 rect(s.x-7,s.y-5,14,10,'#342b32');rect(s.x-5,s.y-7,10,14,'#342b32');rect(s.x-5,s.y-5,10,10,'#f3dfb0');rect(s.x-3,s.y-4,4,3,'#fff4d1');rect(s.x+1,s.y+2,3,3,'#d5a96b');
 if(s.serve>0){c.textAlign='center';c.font='22px "Jersey 15", monospace';c.fillStyle='#f3dfb0';c.fillText(tr?'Hazır…':'Ready…',360,262);}
 for(const p of particles){rect(p.x,p.y,4,4,p.color);}
 c.textAlign='center';c.font='18px "Jersey 15", monospace';c.fillStyle='#ead6ad';
 c.fillText(s.mode==='rally'?(tr?'ORTAK RİTİM':'SHARED RHYTHM'):(tr?'İLK 5 SAYI':'FIRST TO FIVE'),360,18);
}
