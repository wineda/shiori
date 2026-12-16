import math,sys,json
# waypoints -> Catmull-Rom -> alternating crossings -> SVG <g>
def cr(pts,n=24):
    out=[]
    P=[pts[0]]+pts+[pts[-1]]
    for i in range(1,len(P)-2):
        p0,p1,p2,p3=P[i-1],P[i],P[i+1],P[i+2]
        for k in range(n):
            t=k/n;t2=t*t;t3=t2*t
            out.append(tuple(0.5*((2*p1[j])+(-p0[j]+p2[j])*t+(2*p0[j]-5*p1[j]+4*p2[j]-p3[j])*t2+(-p0[j]+3*p1[j]-3*p2[j]+p3[j])*t3) for j in (0,1)))
    out.append(pts[-1]); return out
def inter(p1,p2,p3,p4):
    d=(p2[0]-p1[0])*(p4[1]-p3[1])-(p2[1]-p1[1])*(p4[0]-p3[0])
    if abs(d)<1e-12: return None
    u=((p3[0]-p1[0])*(p4[1]-p3[1])-(p3[1]-p1[1])*(p4[0]-p3[0]))/d
    v=((p3[0]-p1[0])*(p2[1]-p1[1])-(p3[1]-p1[1])*(p2[0]-p1[0]))/d
    if 0<=u<1 and 0<=v<1: return u,v
def build(way,W=6,first_over=True,center=True,r=8):
    q=cr(way); n=len(q); xs=[]
    for i in range(n-1):
        for j in range(i+3,n-1):
            t=inter(q[i],q[i+1],q[j],q[j+1])
            if t: xs.append((i+t[0],j+t[1]))
    ev=sorted([(a,k) for k,(a,b) in enumerate(xs)]+[(b,k) for k,(a,b) in enumerate(xs)])
    over=[pos for idx,(pos,k) in enumerate(ev) if (idx%2==0)==first_over]
    f=lambda pts:"M"+" L".join(f"{x:.2f} {y:.2f}" for x,y in pts)
    def cord(d):
        s=f'<path d="{d}" stroke="var(--cord,#9C4A50)" stroke-width="{W}" stroke-linecap="round"/>'
        if center: s+=f'<path d="{d}" stroke="var(--bg,#F7F5F0)" stroke-width="{W*0.2:.2f}" stroke-linecap="round"/>'
        return s
    out=cord(f(q))
    for pos in over:
        i0=max(0,int(pos)-r); i1=min(n-1,int(pos)+r+1)
        d=f(q[i0:i1+1])
        out+=f'<path d="{d}" stroke="var(--bg,#F7F5F0)" stroke-width="{W*1.8:.2f}" stroke-linecap="butt"/>'+cord(d)
    return f'<g fill="none" stroke-linejoin="round">{out}</g>',len(xs)
if __name__=="__main__":
    way=json.loads(sys.argv[1]); W=float(sys.argv[2]) if len(sys.argv)>2 else 6
    g,c=build([tuple(p) for p in way],W)
    print(g); print(c,file=sys.stderr)
