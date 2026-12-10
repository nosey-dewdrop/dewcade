#!/usr/bin/env python3
"""Original dewcade pixel assets. Deterministic rectangles; Pillow only for PNG export.
Run python3 tools/art-build.py from any directory. SVG is browser-independent source geometry.
"""
from pathlib import Path
import json, hashlib, gzip
from PIL import Image, ImageDraw
ROOT = Path(__file__).resolve().parents[1]
P = dict(ink='#302c37', shadow='#483840', wood0='#65443d', wood1='#895747', wood2='#b77752', wood3='#d59a66', wood4='#e9bc82', cream='#f4deb3', paper='#fff0cc', wall='#c49477', walllight='#dfb28a', rose='#b66567', pink='#e6998d', leaf='#62815b', leaflight='#a2ad6f', leafdark='#425b50', teal='#56888a', sky='#9fb1ae', blue='#637b96', screen='#233c43', mint='#9bc7a0', yellow='#eab969')
FONT = {'a':['01110','10001','11111','10001','10001'],'b':['11110','10001','11110','10001','11110'],'c':['01111','10000','10000','10000','01111'],'d':['11110','10001','10001','10001','11110'],'e':['11111','10000','11110','10000','11111'],'f':['11111','10000','11110','10000','10000'],'g':['01111','10000','10111','10001','01111'],'h':['10001','10001','11111','10001','10001'],'i':['111','010','010','010','111'],'j':['00111','00010','00010','10010','01100'],'k':['10001','10010','11100','10010','10001'],'l':['10000','10000','10000','10000','11111'],'m':['10001','11011','10101','10001','10001'],'n':['10001','11001','10101','10011','10001'],'o':['01110','10001','10001','10001','01110'],'p':['11110','10001','11110','10000','10000'],'q':['01110','10001','10101','10010','01101'],'r':['11110','10001','11110','10010','10001'],'s':['01111','10000','01110','00001','11110'],'t':['11111','00100','00100','00100','00100'],'u':['10001','10001','10001','10001','01110'],'v':['10001','10001','10001','01010','00100'],'w':['10001','10001','10101','11011','10001'],'x':['10001','01010','00100','01010','10001'],'y':['10001','01010','00100','00100','00100'],'z':['11111','00010','00100','01000','11111'],' ':['000']*5,'&':['01100','10010','01100','10011','01101']}
FONT.update({'a': ['00000', '00000', '01110', '00001', '01111', '10001', '01111'], 'b': ['10000', '10000', '11110', '10001', '10001', '10001', '11110'], 'c': ['00000', '00000', '01111', '10000', '10000', '10000', '01111'], 'd': ['00001', '00001', '01111', '10001', '10001', '10001', '01111'], 'e': ['00000', '00000', '01110', '10001', '11111', '10000', '01111'], 'g': ['00000', '01111', '10001', '10001', '01111', '00001', '01110'], 'i': ['1', '0', '1', '1', '1', '1', '1'], 'l': ['10', '10', '10', '10', '10', '10', '01'], 'o': ['00000', '00000', '01110', '10001', '10001', '10001', '01110'], 'p': ['00000', '11110', '10001', '10001', '11110', '10000', '10000'], 'r': ['00000', '00000', '10110', '11001', '10000', '10000', '10000'], 't': ['0100', '0100', '1111', '0100', '0100', '0100', '0011'], 'u': ['00000', '00000', '10001', '10001', '10001', '10001', '01111'], 'w': ['00000', '00000', '10001', '10001', '10101', '10101', '01010'], 'y': ['00000', '10001', '10001', '10001', '01111', '00001', '01110']})
class Art:
 def __init__(self,w=640,h=360,bg=None):
  self.w=w; self.h=h; self.items=[]; self.im=Image.new('RGB',(w,h),bg or P['ink']); self.draw=ImageDraw.Draw(self.im)
  self.rect(0,0,w,h,bg or P['ink'])
 def col(self,c): return P.get(c,c)
 def rect(self,x,y,w,h,c):
  x,y,w,h=map(round,(x,y,w,h));
  if w <= 0 or h <= 0: return
  c=self.col(c); self.items.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" fill="{c}"/>'); self.draw.rectangle((x,y,x+w-1,y+h-1),fill=c)
 def poly(self,pts,c):
  c=self.col(c); self.items.append('<polygon points="'+' '.join(f'{x},{y}' for x,y in pts)+f'" fill="{c}"/>'); self.draw.polygon(pts,fill=c)
 def text(self,s,x,y,c='cream',scale=1):
  for ch in s:
   glyph=FONT.get(ch,FONT[' ']);
   for j,row in enumerate(glyph):
    for i,v in enumerate(row):
     if v=='1': self.rect(x+i*scale,y+j*scale,scale,scale,c)
   x+=(len(glyph[0])+1)*scale
 def export(self,path):
  path=ROOT/path; path.parent.mkdir(parents=True,exist_ok=True)
  path.with_suffix('.svg').write_text(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {self.w} {self.h}" width="{self.w}" height="{self.h}" shape-rendering="crispEdges" role="img" aria-label="Original pixel art arcade room">'+''.join(self.items)+'</svg>\n')
  self.im.save(path.with_suffix('.png'),optimize=True)

def plant(a,x,y,s=1,variant=0):
 # y is pot base. Keep foliage rectilinear and paired rather than noise.
 def r(dx,dy,w,h,c): a.rect(x+dx*s,y+dy*s,w*s,h*s,c)
 r(-12,-2,26,4,'wood0');r(-8,-18,17,16,'rose');r(-10,-20,21,4,'pink');r(-5,-15,3,11,'#cf8275')
 if variant:
  # A fern fans outward from a low centre, unlike the upright paired-leaf plant.
  r(-2,-39,3,20,'leafdark')
  for side in [-1,1]:
   for j in range(5):
    dx=side*(j*4);dy=-33-j*2
    r(dx,dy,6,3,'leaf');r(dx-2,dy-3,4,3,'leaflight');r(dx+2,dy+3,4,3,'leafdark')
   for j in range(4):
    r(side*(j*4),-29+j*2,6,3,'leaf');r(side*(j*4),-31+j*2,3,2,'leaflight')
  return
 r(-2,-48,3,29,'leafdark')
 for dx,dy,w,h in [(-16,-44,14,7),(-12,-52,10,8),(1,-41,15,8),(1,-56,10,9),(-10,-32,10,6),(1,-30,12,6)]:
  r(dx,dy,w,h,'leaf');r(dx+1,dy,w-3,2,'leaflight')

def window(a,x,y,w=80,h=78,night=False):
 a.rect(x-5,y-5,w+10,h+10,'wood0');a.rect(x-2,y-2,w+4,h+4,'wood3');a.rect(x,y,w,h,'#6c8094' if night else 'sky')
 for i in range(0,w,15):
  yy=y+32+(i*13%22);a.poly([(x+i,yy),(x+i-8,y+h),(x+i+12,y+h)],'leafdark')
 a.rect(x+4,y+9,12,2,'cream');a.rect(x+7,y+6,6,8,'cream');a.rect(x+w//2-2,y,4,h,'wood4');a.rect(x,y+h//2-2,w,4,'wood4')
 a.rect(x-8,y+h, w+16,5,'wood4');a.rect(x-6,y+h+5,w+12,3,'wood0')
 for xx in [x-8,x+w-9]:
  a.rect(xx,y-5,17,h-3,'rose');a.rect(xx+3,y-5,3,h-3,'pink');a.rect(xx+11,y-5,3,h-3,'#9b545e');a.rect(xx,y+h-21,17,4,'yellow')

def cabinet(a,x,y,name,color,accent,kind):
 a.poly([(x+7,y+119),(x+78,y+119),(x+87,y+136),(x+17,y+136)],'wood0')
 a.poly([(x+2,y+3),(x+69,y+3),(x+76,y+11),(x+76,y+123),(x+5,y+123),(x+5,y+82),(x-1,y+74)],'ink')
 a.rect(x+3,y+1,66,27,color);a.rect(x+6,y+3,59,3,accent);a.rect(x+69,y+9,7,110,'shadow')
 a.rect(x+7,y+9,57,13,'cream');a.text(name,x+10,y+13,'ink')
 a.rect(x+6,y+29,61,50,color);a.rect(x+10,y+31,53,45,'ink');a.rect(x+13,y+34,47,38,'screen');a.rect(x+14,y+35,44,2,'#35575a')
 if kind==0:
  for xx,yy,cc in [(0,0,'pink'),(0,6,'pink'),(6,6,'pink'),(12,6,'pink'),(23,0,'mint'),(23,6,'mint'),(29,6,'mint'),(29,0,'mint')]:a.rect(x+16+xx,y+56+yy,5,5,cc)
  for xx,yy in [(0,0),(6,0),(12,0),(12,6)]:a.rect(x+24+xx,y+40+yy,5,5,'yellow')
 elif kind==1:
  for i,cc in enumerate(['rose','yellow','teal']):
   a.rect(x+17+i*12,y+46+(i%2)*6,10,10,cc);a.text('dew'[i],x+19+i*12,y+49+(i%2)*6,'cream')
 elif kind==2:
  a.rect(x+18,y+40,3,16,'pink');a.rect(x+53,y+51,3,16,'mint');a.rect(x+37,y+49,4,4,'cream')
  for yy in range(y+38,y+70,6):a.rect(x+35,yy,1,3,'teal')
 else:
  for xx,yy in [(0,12),(6,12),(12,12),(12,6),(12,0),(18,0),(24,0)]:a.rect(x+19+xx,y+44+yy,5,5,'mint')
  a.rect(x+45,y+45,1,1,'ink');a.rect(x+48,y+62,4,4,'pink')
 a.poly([(x+7,y+78),(x+66,y+78),(x+71,y+89),(x+1,y+89)],accent);a.rect(x+1,y+89,70,5,color)
 a.rect(x+18,y+79,3,8,'ink');a.rect(x+15,y+77,9,4,'cream');a.rect(x+44,y+83,6,3,'rose');a.rect(x+54,y+81,6,3,'yellow')
 a.rect(x+8,y+94,58,27,color);a.rect(x+12,y+97,3,20,accent);a.rect(x+44,y+100,16,11,'ink');a.rect(x+47,y+103,10,2,'wood4');a.rect(x+51,y+108,3,2,'wood3');a.rect(x+16,y+121,8,5,'ink');a.rect(x+56,y+121,8,5,'ink')
 # tiny two-pixel maker stamp
 a.rect(x+24,y+105,6,5,accent);a.rect(x+25,y+104,4,1,accent)
 # Shared cabinet family, individually maintained hardware.
 if kind==0:
  a.rect(x+12,y+23,12,2,accent);a.rect(x+62,y+63,3,10,accent)
  a.rect(x+32,y+82,5,3,'teal');a.rect(x+58,y+117,6,1,'wood4')
 elif kind==1:
  a.rect(x+22,y+98,17,14,'wood0');a.rect(x+24,y+100,13,10,'cream');a.rect(x+26,y+102,9,1,'leaf');a.rect(x+26,y+105,6,1,'leaf')
  a.rect(x+50,y+77,10,3,'cream');a.rect(x+53,y+78,6,1,'rose')
 elif kind==2:
  for xx in [x+20,x+33]:
   a.rect(xx,y+99,9,14,'shadow')
   for yy in range(y+101,y+111,3):a.rect(xx+2,yy,5,1,accent)
  a.rect(x+7,y+9,2,13,'teal');a.rect(x+62,y+9,2,13,'teal');a.rect(x+14,y+25,42,1,accent)
 else:
  a.rect(x+21,y+99,16,13,'wood0');a.rect(x+24,y+102,10,7,'leafdark');a.rect(x+28,y+103,3,5,'leaflight')
  a.rect(x+54,y+117,10,1,accent);a.rect(x+9,y+69,3,5,accent)
 for xx in [x+10,x+63]:a.rect(xx,y+95,1,1,'cream')

def rug(a,x,y,w,h):
 a.rect(x+4,y+3,w,h,'wood0');a.rect(x,y,w,h,'rose');a.rect(x+3,y+3,w-6,h-6,'pink');a.rect(x+6,y+6,w-12,h-12,'#a75d60');a.rect(x+10,y+10,w-20,h-20,'#ba7470')
 for xx in range(x+9,x+w-8,12):a.rect(xx,y+7,3,2,'cream');a.rect(xx,y+h-9,3,2,'cream')
 for xx in range(x+2,x+w-1,4):a.rect(xx,y-2,1,3,'wood4');a.rect(xx,y+h,1,3,'wood4')
 for xx in range(x+22,x+w-15,32):
  a.poly([(xx,y+h//2-4),(xx+5,y+h//2),(xx,y+h//2+4),(xx-5,y+h//2)],'pink')

def floor(a,y=190):
 a.rect(8,y,624,160,'wood2')
 for row,yy in enumerate(range(y,350,17)):
  a.rect(8,yy,624,1,'wood0');a.rect(8,yy+1,624,1,'wood3')
  for xx in range(8-(row%2)*41,631,82):
   a.rect(max(8,xx),yy,1,17,'wood0')
   start=max(11,xx+8)
   a.rect(start,yy+9,min(35,632-start),1,'#a66c4c');a.rect(start+2,yy+11,min(20,630-start),1,'#c58b5c')

def room():
 a=Art();a.rect(8,8,624,194,'wall');a.rect(16,16,608,149,'walllight')
 # quiet plaster grain and timber construction
 for xx in range(30,615,51):
  for yy in [37,65,96,127]:a.rect(xx+(yy%7),yy,9,1,'wall')
 a.rect(8,9,624,9,'wood0');a.rect(8,18,624,5,'wood3');a.rect(8,8,10,199,'wood0');a.rect(622,8,10,199,'wood0')
 a.rect(16,160,608,42,'wood1')
 for xx in range(20,622,19):a.rect(xx,162,2,37,'wood0');a.rect(xx+3,163,1,35,'wood2')
 a.rect(16,157,608,5,'wood3');a.rect(8,197,624,7,'wood0');floor(a)
 a.poly([(38,203),(103,203),(186,276),(72,276)],'#c58b5c')
 window(a,37,49,68,84)
 # shelf and albums, a stitched sign instead of screen UI
 a.rect(244,38,156,5,'wood0');a.rect(249,43,146,37,'wood1');a.rect(252,46,140,30,'wood2');a.text('dewcade',265,54,'cream',3);a.rect(244,80,156,4,'wood0');a.rect(255,85,5,4,'rose');a.rect(384,85,5,4,'rose')
 a.rect(431,75,130,5,'wood0');a.rect(428,71,136,4,'wood3');a.rect(438,80,4,9,'wood0');a.rect(549,80,4,9,'wood0')
 for i,cc in enumerate(['teal','rose','yellow','leaf','blue']):a.rect(439+i*7,51+(i%2)*4,5,20-(i%2)*4,cc);a.rect(440+i*7,55+(i%2)*4,3,1,'cream')
 a.rect(492,51,20,20,'wood0');a.rect(494,53,16,16,'cream');a.rect(497,60,10,7,'leaf');a.rect(500,56,4,4,'yellow')
 plant(a,543,71,.5)
 # two pendant shades, warm pixel light without gradient
 for xx in [184,391]:
  a.rect(xx,23,2,16,'wood0');a.rect(xx-8,39,18,4,'teal');a.rect(xx-12,43,26,7,'teal');a.rect(xx-9,50,20,3,'cream')
 rug(a,129,244,387,58)
 for x,name,c,ac,k in [(126,'bitbybit','rose','pink',0),(228,'ucuca','leaf','leaflight',1),(330,'boop','teal','mint',2),(432,'wiggle','wood2','yellow',3)]:cabinet(a,x,116,name,c,ac,k)
 # Left listening corner: records and comfortable bench. Decorative only.
 a.rect(24,249,83,49,'wood0');a.rect(28,249,75,39,'teal');a.rect(29,250,73,4,'mint');a.rect(29,274,73,12,'#467376');a.rect(26,269,8,24,'teal');a.rect(97,269,8,24,'teal');a.rect(31,293,5,8,'wood0');a.rect(95,293,5,8,'wood0');a.rect(59,254,2,19,'#467376')
 a.rect(35,254,18,16,'pink');a.rect(37,256,14,12,'rose');a.rect(76,254,18,16,'yellow');a.rect(78,256,14,12,'wood3')
 plant(a,64,235,variant=1)
 # right cabinet with analog record player
 a.rect(547,218,65,66,'wood0');a.rect(550,219,59,59,'wood2');a.rect(554,241,51,31,'wood0');a.rect(548,215,63,5,'wood4');a.rect(551,211,57,5,'wood1')
 a.rect(556,198,46,14,'ink');a.rect(559,200,40,9,'wood2');a.rect(568,200,16,9,'ink');a.rect(572,202,8,5,'rose');a.rect(575,203,2,2,'cream');a.rect(590,202,3,6,'wood4');a.rect(585,207,7,2,'wood4')
 for i,cc in enumerate(['rose','teal','yellow','blue','leaf','pink','cream']):a.rect(559+i*6,245+(i%2)*2,4,24-(i%2)*2,cc)
 a.rect(553,279,6,9,'wood0');a.rect(599,279,6,9,'wood0');plant(a,584,191)
 # foreground small table, mug and folded zine
 a.rect(258,318,122,9,'wood0');a.rect(255,310,122,10,'wood3');a.rect(258,307,116,4,'wood4');a.rect(265,327,6,14,'wood0');a.rect(362,327,6,14,'wood0')
 a.rect(276,303,23,9,'cream');a.rect(279,305,16,1,'teal');a.rect(279,308,9,1,'rose');a.rect(337,297,11,12,'cream');a.rect(348,300,4,6,'cream');a.rect(349,301,2,3,'wood2');a.rect(339,297,7,2,'wood0')
 # doormat, floorboard threshold, foreground leaves
 a.rect(452,322,70,20,'wood0');a.rect(454,324,66,16,'leaf');a.text('stay awhile',455,329,'cream')
 # A few repaired boards and wear marks, kept away from machine targets.
 a.rect(108,312,17,1,'wood4');a.rect(111,315,10,1,'wood1');a.rect(533,296,20,1,'wood4');a.rect(535,299,10,1,'wood1');a.rect(206,332,3,2,'wood0');a.rect(236,332,3,2,'wood0')
 a.rect(8,350,624,5,'wood0');a.rect(8,355,624,5,'wood3');plant(a,31,349,variant=1);plant(a,615,343)
 return a

def greenhouse():
 a=Art(bg='#283b43');a.rect(16,18,608,177,'#547b7a');a.rect(16,195,608,155,'#688171')
 for xx in range(16,625,76):
  a.rect(xx,18,3,178,'#9cb1a0');a.rect(xx+5,25,64,83,'#3e5c6a');a.rect(xx+5,112,64,79,'#456a67')
 for yy in [18,107,191]:a.rect(16,yy,608,4,'#a1b29b')
 for yy in range(202,350,20):
  for xx in range(16,624,20):a.rect(xx,yy,18,18,'#7f9278' if (xx+yy)%40 else '#65796a')
 a.rect(290,33,58,47,'#c4cba3');a.rect(301,25,36,65,'#c4cba3');a.rect(309,31,31,43,'#e9d9aa')
 rug(a,98,265,444,38)
 for x,name,c,ac,k in [(100,'bitbybit','rose','pink',0),(205,'ucuca','leaf','leaflight',1),(310,'boop','teal','mint',2),(415,'wiggle','blue','sky',3)]:cabinet(a,x,133,name,c,ac,k)
 for x in [44,581]:plant(a,x,284,1.7)
 a.text('the glasshouse',231,91,'cream',2)
 # hanging vines frame top glass
 for x in range(31,620,30):
  for j in range(3+(x%3)):
   a.rect(x,18+j*9,2,12,'leafdark');a.rect(x-6+(j%2)*6,21+j*9,8,4,'leaf')
 return a

def recordshop():
 a=Art(bg='#493c45');a.rect(16,16,608,187,'#d2aa91');floor(a,198)
 a.rect(16,17,608,9,'wood0');a.rect(16,26,608,5,'wood3')
 # store shelves make an aisle rather than one row
 for x in [33,506]:
  a.rect(x,51,101,145,'wood0')
  for yy in [56,101,146]:
   a.rect(x+4,yy,93,36,'wood1')
   for i,cc in enumerate(['rose','teal','yellow','blue']):
    a.rect(x+9+i*22,yy+3,19,27,cc);a.rect(x+14+i*22,yy+9,9,13,'ink');a.rect(x+17+i*22,yy+13,3,5,'cream')
   a.rect(x,yy+33,101,4,'wood3')
 a.rect(216,48,211,36,'wood0');a.rect(220,52,203,28,'wood2');a.text('dewcade records',232,60,'cream',2)
 rug(a,148,222,350,102)
 cabinet(a,159,104,'bitbybit','rose','pink',0);cabinet(a,406,104,'ucuca','leaf','leaflight',1)
 cabinet(a,159,211,'boop','teal','mint',2);cabinet(a,406,211,'wiggle','wood2','yellow',3)
 a.rect(285,144,69,121,'wood0');a.rect(289,147,61,111,'wood2')
 for yy in [154,187,220]:
  a.rect(293,yy,53,25,'cream')
  for i in range(6):a.rect(297+i*7,yy+3,4,18,['teal','rose','yellow'][i%3])
 plant(a,64,310);plant(a,579,310)
 return a

if __name__=='__main__':
 for path,fn in [('assets/dewcade/room',room),('art/studies/01-attic-workshop',room),('art/studies/02-glasshouse',greenhouse),('art/studies/03-record-shop',recordshop)]:fn().export(path)
 # Social image: exact 2x pixels, centered crop; replaces the historic product name.
 room().im.resize((1280,720),Image.Resampling.NEAREST).crop((40,45,1240,675)).save(ROOT/'og.png',optimize=True)
 # One contact sheet at integer scale. Not part of initial page load.
 sheet=Image.new('RGB',(640,3*392),'#302c37');d=ImageDraw.Draw(sheet)
 for i,name in enumerate(['01-attic-workshop','02-glasshouse','03-record-shop']):
  label=Art(640,32);label.text(name[3:].replace('-',' '),16,12,'cream',2);sheet.paste(label.im,(0,i*392));sheet.paste(Image.open(ROOT/'art/studies'/f'{name}.png'),(0,i*392+32))
 sheet.save(ROOT/'art/studies/contact-sheet.png',optimize=True)
 manifest={'version':1,'source':'tools/art-build.py','coordinateSpace':{'width':640,'height':360},'scale':'integer nearest-neighbor preferred; no smoothing','palette':P,'room':{'svg':'assets/dewcade/room.svg','png':'assets/dewcade/room.png'},'hotspots':[{'id':n,'x':x,'y':116,'width':78,'height':134} for n,x in [('bitbybit',126),('ucuca',228),('boop',330),('wiggle',432)]]}
 manifest['files']=[{'path':str(p.relative_to(ROOT)),'bytes':p.stat().st_size,'gzipBytes':len(gzip.compress(p.read_bytes(),mtime=0)),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in sorted((ROOT/'assets/dewcade').glob('room.*'))]
 (ROOT/'assets/dewcade/manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
 print(json.dumps(manifest['files'],indent=2))
