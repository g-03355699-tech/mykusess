# Jana ikon MyKUSESS: python3 tools/jana-ikon.py (jalankan dari akar repo; perlu Pillow)
from PIL import Image, ImageDraw
import math
RED=(200,20,28); RED2=(149,16,22); YEL=(245,196,0); WHITE=(255,255,255)
def gradient(S):
    g=Image.new("RGBA",(S,S)); d=ImageDraw.Draw(g)
    for y in range(S):
        t=y/S; d.line([(0,y),(S,y)],fill=(int(216+(149-216)*t),int(26+(16-26)*t),int(34+(22-34)*t),255))
    return g
def person(d,cx,base,hr,bw,bh,fill,outline=None,ow=0):
    # badan: separuh elips atas, rata di garis dasar 'base'; kepala di atas
    top_body=base-bh; hc=top_body-hr*0.35-hr
    if outline:
        d.ellipse([cx-hr-ow,hc-hr-ow,cx+hr+ow,hc+hr+ow],fill=outline)
        d.chord([cx-bw/2-ow,top_body-ow,cx+bw/2+ow,base+bh+ow],180,360,fill=outline)
    d.ellipse([cx-hr,hc-hr,cx+hr,hc+hr],fill=fill)
    d.chord([cx-bw/2,top_body,cx+bw/2,base+bh],180,360,fill=fill)
def ikon(size,path,shape="round",scale=1.0):
    S=2048; img=Image.new("RGBA",(S,S),(0,0,0,0))
    m=Image.new("L",(S,S),0); md=ImageDraw.Draw(m)
    if shape=="round": md.rounded_rectangle([0,0,S-1,S-1],radius=int(S*0.22),fill=255)
    else: md.rectangle([0,0,S,S],fill=255)
    img.paste(gradient(S),(0,0),m)
    d=ImageDraw.Draw(img)
    cx=cy=S/2; R=S*0.33*scale; W=int(S*0.065*scale)
    # anak panah bulat
    for a0,a1 in [(190,312),(10,132)]:
        d.arc([cx-R,cy-R,cx+R,cy+R],a0,a1,fill=WHITE,width=W)
        th=math.radians(a0); px,py=cx+(R-W/2)*math.cos(th),cy+(R-W/2)*math.sin(th)
        d.ellipse([px-W/2,py-W/2,px+W/2,py+W/2],fill=WHITE)
        th=math.radians(a1); rr=R-W/2
        px,py=cx+rr*math.cos(th),cy+rr*math.sin(th)
        tx,ty=-math.sin(th),math.cos(th); nx,ny=math.cos(th),math.sin(th)
        L=W*1.7; B=W*1.55
        d.polygon([(px+tx*L,py+ty*L),(px+nx*B-tx*W*0.2,py+ny*B-ty*W*0.2),(px-nx*B-tx*W*0.2,py-ny*B-ty*W*0.2)],fill=WHITE)
    s=scale
    # orang sisi (putih), orang tengah (kuning) di hadapan
    k=S*s
    for dx in (-0.115,0.115):
        person(d,cx+dx*k,cy+0.11*k,0.050*k,0.20*k,0.115*k,WHITE)
    # garis dasar orang tengah sedikit ke bawah; outline warna latar memisahkan dari orang sisi
    person(d,cx,cy+0.155*k,0.060*k,0.235*k,0.14*k,YEL,outline=(190,19,27),ow=int(0.02*k))
    # potong bahagian bawah badan supaya rata
    img=img.resize((size,size),Image.LANCZOS); img.save(path)
ikon(512,"public/icons/mykusess-512.png")
ikon(192,"public/icons/mykusess-192.png")
ikon(512,"public/icons/mykusess-maskable-512.png",shape="sq",scale=0.82)
ikon(180,"public/icons/mykusess-apple-180.png",shape="sq")
ikon(128,"public/assets/ikon-mykusess-128.png")
