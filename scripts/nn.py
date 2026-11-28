import json,csv,math,collections,statistics as S
B='/Users/david/beam-git/worktrees/tc-colors-sanzo/'
def lab(h):
    h=h.lstrip('#');c=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    c=[x/12.92 if x<=.04045 else ((x+.055)/1.055)**2.4 for x in c]
    X=.4124564*c[0]+.3575761*c[1]+.1804375*c[2];Y=.2126729*c[0]+.7151522*c[1]+.072175*c[2];Z=.0193339*c[0]+.119192*c[1]+.9503041*c[2]
    f=lambda t:t**(1/3) if t>216/24389 else (24389/27*t+16)/116
    fx,fy,fz=f(X/.95047),f(Y),f(Z/1.08883);return (116*fy-16,500*(fx-fy),200*(fy-fz))
def de00(a,b):
    L1,a1,b1=a;L2,a2,b2=b;C1=math.hypot(a1,b1);C2=math.hypot(a2,b2);Cb=(C1+C2)/2
    G=.5*(1-math.sqrt(Cb**7/(Cb**7+25**7)));ap1=(1+G)*a1;ap2=(1+G)*a2
    Cp1=math.hypot(ap1,b1);Cp2=math.hypot(ap2,b2)
    hp=lambda y,x:0 if x==0 and y==0 else math.degrees(math.atan2(y,x))%360
    h1=hp(b1,ap1);h2=hp(b2,ap2);dL=L2-L1;dC=Cp2-Cp1
    if Cp1*Cp2==0:dh=0
    else:
        dh=h2-h1
        if dh>180:dh-=360
        elif dh<-180:dh+=360
    dH=2*math.sqrt(Cp1*Cp2)*math.sin(math.radians(dh/2))
    Lb=(L1+L2)/2;Cpb=(Cp1+Cp2)/2
    if Cp1*Cp2==0:hb=h1+h2
    elif abs(h1-h2)<=180:hb=(h1+h2)/2
    else:hb=(h1+h2+360)/2 if h1+h2<360 else (h1+h2-360)/2
    T=1-.17*math.cos(math.radians(hb-30))+.24*math.cos(math.radians(2*hb))+.32*math.cos(math.radians(3*hb+6))-.2*math.cos(math.radians(4*hb-63))
    dt=30*math.exp(-((hb-275)/25)**2);Rc=2*math.sqrt(Cpb**7/(Cpb**7+25**7))
    Sl=1+.015*(Lb-50)**2/math.sqrt(20+(Lb-50)**2);Sc=1+.045*Cpb;Sh=1+.015*Cpb*T;Rt=-math.sin(math.radians(2*dt))*Rc
    return math.sqrt((dL/Sl)**2+(dC/Sc)**2+(dH/Sh)**2+Rt*(dC/Sc)*(dH/Sh))
old=json.load(open(B+'colors_flat.json'))
ou={}
for o in old: ou.setdefault(o['hex'].upper(),o)
print('old entries',len(old),'unique hex',len(ou),'hue fams',collections.Counter(o['hue'] for o in old))
new=list(csv.DictReader(open(B+'sanzo/sanzo_colors.csv',encoding='utf-8')))
OL={h:lab(h) for h in ou}
# baseline: old-vs-old NN
base=[min(de00(OL[h],OL[g]) for g in OL if g!=h) for h in OL]
print('old NN dE00 median %.2f p10 %.2f p25 %.2f'%(S.median(base),sorted(base)[len(base)//10],sorted(base)[len(base)//4]))
res=[]
for n in new:
    nl=lab(n['hex']);d,h=min((de00(nl,OL[h]),h) for h in OL);res.append((d,n,h))
ds=[r[0] for r in res]
for t in (0.5,1,2,3,5,10):print('new NN to old <%s: %d'%(t,sum(d<t for d in ds)))
print('median %.2f'%S.median(ds))
# new-vs-new redundancy among the not-novel? skip. Per category
byc=collections.defaultdict(list)
for d,n,h in res:byc[n['category']].append(d)
for c,v in byc.items():print(c,len(v),'median %.1f'%S.median(v),'<3:',sum(x<3 for x in v),'>=5:',sum(x>=5 for x in v))
w=csv.writer(open(B+'sanzo/nn_to_old.csv','w',newline='',encoding='utf-8'))
w.writerow(['num','english','hex','category','nn_dE00','nn_old_hex','nn_old_name','nn_old_hue'])
for d,n,h in res:w.writerow([n['num'],n['english'],n['hex'],n['category'],round(d,2),h,ou[h]['nameHant'],ou[h]['hue']])
print('exact hex dup',[(n['num'],n['hex']) for d,n,h in res if d==0])
