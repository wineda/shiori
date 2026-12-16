import sys,math,os
sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from knot import cr,inter
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen
OUT=sys.argv[1]
ACC="#9C4A50"; INK="#34322E"; SOFT="#5E5A53"; PAPER="#F7F5F0"; DARK="#24231F"; ACC_D="#C9767C"; INK_D="#ECE7DD"; SOFT_D="#B9B2A6"
WAY=[(60,96),(52,80),(44,66),(34,56),(24,40),(10,38),(3,52),(10,66),(28,70),(44,62),(56,48),(63,32),(60,14),(50,6),(40,14),(37,32),(44,48),(56,62),(72,70),(90,66),(97,52),(90,38),(76,40),(66,56),(56,66),(48,80),(40,96)]
def mark_mask(W=6.5,center=True,r=7,idp="k"):
    q=cr(WAY); n=len(q); xs=[]
    for i in range(n-1):
        for j in range(i+3,n-1):
            t=inter(q[i],q[i+1],q[j],q[j+1])
            if t: xs.append((i+t[0],j+t[1]))
    ev=sorted([(a,k) for k,(a,b) in enumerate(xs)]+[(b,k) for k,(a,b) in enumerate(xs)])
    over=[pos for idx,(pos,k) in enumerate(ev) if idx%2==0]
    f=lambda pts:"M"+" L".join(f"{x:.2f} {y:.2f}" for x,y in pts)
    cw=W*0.2
    s=f'<path d="{f(q)}" stroke="#fff" stroke-width="{W}"/>'
    if center: s+=f'<path d="{f(q)}" stroke="#000" stroke-width="{cw:.2f}"/>'
    for pos in over:
        i0=max(0,int(pos)-r); i1=min(n-1,int(pos)+r+1); d=f(q[i0:i1+1])
        s+=f'<path d="{d}" stroke="#000" stroke-width="{W*1.8:.2f}" stroke-linecap="butt"/><path d="{d}" stroke="#fff" stroke-width="{W}" stroke-linecap="butt"/>'
        if center: s+=f'<path d="{d}" stroke="#000" stroke-width="{cw:.2f}" stroke-linecap="butt"/>'
    return f'<mask id="{idp}" maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120"><rect x="-10" y="-10" width="120" height="120" fill="#000"/><g fill="none" stroke-linecap="round" stroke-linejoin="round">{s}</g></mask>'
def mark_group(color,W=6.5,center=True,idp="k",tf=""):
    return f'<defs>{mark_mask(W,center,idp=idp)}</defs><g transform="{tf}"><rect x="-10" y="-10" width="120" height="120" fill="{color}" mask="url(#{idp})"/></g>'
def text_path(fontfile,text,size,x,y):
    f=TTFont(fontfile); gs=f.getGlyphSet(); cmap=f.getBestCmap(); upm=f['head'].unitsPerEm; hmtx=f['hmtx']
    sc=size/upm; out=[]; cx=x
    for ch in text:
        g=cmap[ord(ch)]; pen=SVGPathPen(gs)
        tp=TransformPen(pen,(sc,0,0,-sc,cx,y)); gs[g].draw(tp); out.append(pen.getCommands()); cx+=hmtx[g][0]*sc
    return " ".join(out),cx
FD=os.environ.get("EBG_DIR","fonts/")  # EB Garamond の TTF（Regular / Italic）を置いたフォルダ
def wordmark(x,y,size,c1,c2):
    d1,x1=text_path(FD+"ebi.ttf","Your",size,x,y)
    d2,x2=text_path(FD+"eb400.ttf","Fumi",size,x1+size*0.01,y)
    return f'<path d="{d1}" fill="{c1}"/><path d="{d2}" fill="{c2}"/>',x2
def svg(w,h,body,bg=None):
    b=f'<rect width="{w}" height="{h}" fill="{bg}"/>' if bg else ""
    return f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{b}{body}</svg>\n'
def save(name,s): open(f"{OUT}/{name}","w").write(s)
# 1 mark
save("yourfumi-mark.svg",svg(108,108,mark_group(ACC,tf="translate(4,4)")))
save("yourfumi-mark-small.svg",svg(108,108,mark_group(ACC,W=8,center=False,tf="translate(4,4)")))
# 2 horizontal
for nm,cm,c1,c2,bg in [("light",ACC,SOFT,INK,None),("dark",ACC_D,SOFT_D,INK_D,DARK)]:
    wm,xe=wordmark(92,64,52,c1,c2)
    body=mark_group(cm,idp="k"+nm,tf="translate(4,10) scale(0.8)")+wm
    save(f"yourfumi-logo-horizontal-{nm}.svg",svg(int(xe+8),100,body,bg))
# 3 stacked with Japanese
wm,xe=wordmark(0,0,40,SOFT,INK); 
wdt=xe
dj,xj=text_path(os.path.join(os.path.dirname(os.path.abspath(__file__)),"../../../../fonts/KleeOne-400.woff2"),"あなたの文",16,0,0)
W=240
body=mark_group(ACC,idp="ks",tf=f"translate({W/2-40},14) scale(0.8)")
body+=f'<g transform="translate({(W-wdt)/2},138)">{wm}</g>'
body+=f'<g transform="translate({(W-xj)/2},166)"><path d="{dj}" fill="{SOFT}"/></g>'
save("yourfumi-logo-stacked-ja.svg",svg(W,184,body))
# 4 app icons (full-bleed square; OS rounds corners)
save("yourfumi-icon.svg",svg(512,512,mark_group(ACC,W=7,idp="ki",tf="translate(96,96) scale(3.2)"),PAPER))
save("yourfumi-icon-maskable.svg",svg(512,512,mark_group(ACC,W=7,idp="km",tf="translate(141,141) scale(2.3)"),PAPER))
save("yourfumi-icon-dark.svg",svg(512,512,mark_group(ACC_D,W=7,idp="kd",tf="translate(96,96) scale(3.2)"),DARK))
save("yourfumi-favicon.svg",svg(108,108,mark_group(ACC,W=9,center=False,idp="kf",tf="translate(4,4)")))
print("ok")
