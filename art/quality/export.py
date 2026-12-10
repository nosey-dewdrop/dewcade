#!/usr/bin/env python3
"""Deterministic crop/export of original generated art; never regenerates source.
Run python3 art/quality/export.py. Requires Pillow. Preserve source RGBA alpha.
"""
from pathlib import Path
from PIL import Image
import json,hashlib
ROOT=Path(__file__).resolve().parents[2]
SRC=ROOT/'art/quality/source'; OUT=ROOT/'assets/dewcade/quality'
OUT.mkdir(parents=True,exist_ok=True)
im=Image.open(SRC/'machines.png').convert('RGBA')
specs={
 'bitbybit': {'crop': [55,18,571,601], 'screen':[157,146,465,291]},
 'ucuca': {'crop':[672,15,1210,598], 'screen':[818,139,1055,269]},
 'boop': {'crop':[55,660,571,1227], 'screen':[157,778,465,941]},
 'wiggle': {'crop':[677,636,1206,1236], 'screen':[815,815,1074,947]},
}
entries={}
for name,s in specs.items():
 c=im.crop(s['crop'])
 # Generator left fully saturated red RGB under alpha 1-2; invisible-edge hygiene.
 c.putalpha(c.getchannel('A').point(lambda a: 0 if a <= 2 else a))
 original_size=c.size
 c=c.resize((258,round(258*c.height/c.width)),Image.Resampling.NEAREST)
 c.save(OUT/(name+'.png'),optimize=True)
 c.save(OUT/(name+'.webp'),format='WEBP',lossless=True,method=6)
 x,y,x2,y2=s['crop'];a,b,a2,b2=s['screen']
 entries[name]={'src':'/assets/dewcade/quality/'+name+'.png','size':list(c.size),'screen':{'x':round((a-x)/original_size[0],5),'y':round((b-y)/original_size[1],5),'w':round((a2-a)/original_size[0],5),'h':round((b2-b)/original_size[1],5)},'sourceCrop':s['crop']}
room=Image.open(SRC/'room.png');room.save(OUT/'room.webp',format='WEBP',quality=88,method=6)
cat=Image.open(SRC/'cat.png').convert('RGBA')
cat.putalpha(cat.getchannel('A').point(lambda a: 0 if a <= 2 else a))
cat_atlas=Image.new('RGBA',(192,70))
for i,box in enumerate([(76,465,586,837),(666,465,1176,837)]):
 frame=cat.crop(box).resize((96,70),Image.Resampling.NEAREST)
 cat_atlas.alpha_composite(frame,(i*96,0))
cat_atlas.save(OUT/'cat.webp',format='WEBP',lossless=True,method=6)
files={p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in OUT.iterdir() if p.suffix in ['.png','.webp']}
(OUT/'manifest.json').write_text(json.dumps({'version':1,'room':{'src':'/assets/dewcade/quality/room.webp','size':list(room.size)},'sprites':entries,'ambient':{'cat':{'src':'/assets/dewcade/quality/cat.webp','size':[192,70],'frames':2,'frameSize':[96,70],'durationMs':3000,'decorative':True}},'files':files,'source':'Original built-in image generation, 2026-12-10; prompts and direction in art/quality/README.md; deterministic crop/export, retained source RGBA alpha.','license':'Project original generated artwork; no third-party game assets imported.'},indent=2)+'\n')
print(json.dumps(entries,indent=2));print('Runtime bytes:',sum(f['bytes'] for f in files.values()))
