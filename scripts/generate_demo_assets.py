"""Generate original geometric demo cards/icons and synthetic sound effects.
Requires Pillow and ffmpeg. Replaces files under assets/; use in a clean checkout.
"""
import math
import random
import re
import struct
import subprocess
import tempfile
import textwrap
import wave
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
ASSETS = ROOT / 'assets'
FONT = ImageFont.load_default(size=24)
SMALL = ImageFont.load_default(size=15)
GOLD = '#e8c988'
COLORS = {'major':'#34284c', 'cups':'#233e54', 'swords':'#30394b', 'wands':'#543233', 'pentacles':'#29453b'}

def face(title, number, suit):
    im = Image.new('RGB', (360, 600), COLORS.get(suit,'#241f38'))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((10,10,350,590), 18, outline=GOLD, width=3)
    d.rounded_rectangle((22,22,338,578), 14, outline='#a68b69', width=1)
    d.text((180,65), number, font=FONT, fill=GOLD, anchor='mm')
    cx,cy=180,275
    for r in (105,88,65): d.ellipse((cx-r,cy-r,cx+r,cy+r),outline=GOLD,width=2)
    points = [(cx+math.cos(i*math.pi/4-math.pi/2)*(72 if i%2==0 else 20),cy+math.sin(i*math.pi/4-math.pi/2)*(72 if i%2==0 else 20)) for i in range(8)]
    d.polygon(points, fill=GOLD)
    for i,line in enumerate(textwrap.wrap(title, 19)):
        d.text((180,430+i*30),line,font=FONT,fill='#fff3d6',anchor='mm')
    d.text((180,550),'STARLIGHT TAROT',font=SMALL,fill=GOLD,anchor='mm')
    return im

def main():
    (ASSETS/'cards').mkdir(parents=True,exist_ok=True)
    (ASSETS/'audio').mkdir(parents=True,exist_ok=True)
    data=(ROOT/'web/tarot-data.js').read_text(encoding='utf-8')
    cards=re.findall(r'id: "([^"]+)",\s*file: "([^"]+)",\s*name: "[^"]+",\s*nameEn: "([^"]+)"',data)
    assert len(cards)==78
    for id_,file,title in cards:
        suit,number=id_.split('-')
        face(title,number,suit).save(ASSETS/'cards'/file,quality=90)
    back=face('Starlight','✦','back')
    back.save(ASSETS/'cards/card-back.png')
    icon=back.crop((60,155,300,395)).resize((256,256))
    icon.save(ASSETS/'icon.png'); icon.save(ASSETS/'app.ico',sizes=[(16,16),(32,32),(48,48),(64,64),(128,128),(256,256)])
    names=re.findall(r'/assets/audio/([^"\s]+\.mp3)',(ROOT/'web/audio-engine.js').read_text())
    for i,name in enumerate(dict.fromkeys(names)):
        rng=random.Random(i+42); sr=22050
        duration=1.0 if 'long' in name else .32 if 'short' in name else .16
        samples=[]
        smooth=0.0
        for n in range(int(duration*sr)):
            t=n/sr; smooth=.72*smooth+.28*rng.uniform(-1,1)
            envelope=min(1,t/.012)*math.exp(-t/(duration*.35))*(1-t/duration)
            sample=(smooth*.65+math.sin(2*math.pi*(240+i*11)*t)*.08)*envelope
            samples.append(struct.pack('<h',int(sample*16000)))
        with tempfile.TemporaryDirectory() as tmp:
            f=Path(tmp)/'sound.wav'
            with wave.open(str(f),'wb') as w:
                w.setparams((1,2,sr,0,'NONE','not compressed')); w.writeframes(b''.join(samples))
            subprocess.run(['ffmpeg','-loglevel','error','-y','-i',str(f),str(ASSETS/'audio'/name)],check=True)

if __name__=='__main__': main()
