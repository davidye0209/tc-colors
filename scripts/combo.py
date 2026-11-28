import csv,math,collections,statistics as S,itertools
exec(open('nn.py').read().split("old=json.load")[0])  # reuse lab/de00
B='/Users/david/beam-git/worktrees/tc-colors-sanzo/sanzo/'
cols={int(r['num']):r for r in csv.DictReader(open(B+'sanzo_colors.csv',encoding='utf-8'))}
L={n:lab(r['hex']) for n,r in cols.items()}
C={n:math.hypot(L[n][1],L[n][2]) for n in L}
H={n:math.degrees(math.atan2(L[n][2],L[n][1]))%360 for n in L}
hd=lambda a,b:min(abs(a-b),360-abs(a-b))
NEU=10;CHR=12
cmb=list(csv.DictReader(open(B+'sanzo_combos.csv')))
rows=[]
for c in cmb:
    ns=[int(c[k]) for k in('c1','c2','c3','c4') if c[k]];n=len(ns)
    dl=max(L[x][0] for x in ns)-min(L[x][0] for x in ns)
    ch=[x for x in ns if C[x]>=CHR]
    dh=max((hd(H[a],H[b]) for a,b in itertools.combinations(ch,2)),default=None)
    de=min(de00(L[a],L[b]) for a,b in itertools.combinations(ns,2))
    cats=len({cols[x]['category'] for x in ns})
    rows.append(dict(id=int(c['combo']),n=n,ns=ns,dl=dl,nch=len(ch),dh=dh,mde=de,cmax=max(C[x] for x in ns),cmin=min(C[x] for x in ns),cats=cats,nneu=sum(C[x]<NEU for x in ns)))
def q(v):
    v=sorted(v);return '%.0f/%.0f/%.0f'%(v[len(v)//4],v[len(v)//2],v[3*len(v)//4])
for n in (2,3,4):
    R=[r for r in rows if r['n']==n];print('\n== n=%d (%d combos) [q25/med/q75]'%(n,len(R)))
    print('L range',q([r['dl'] for r in R]),' | min pair dE00',q([r['mde'] for r in R]),' | max chroma',q([r['cmax'] for r in R]),' | min chroma',q([r['cmin'] for r in R]))
    print('share: dL>=40: %.0f%%, dL<20: %.0f%%, has near-neutral member: %.0f%%, all members same Sanzo category: %.0f%%, spans >=3 cats: %.0f%%'%tuple(100*sum(f(r) for r in R)/len(R) for f in(lambda r:r['dl']>=40,lambda r:r['dl']<20,lambda r:r['nneu']>0,lambda r:r['cats']==1,lambda r:r['cats']>=3)))
    D=[r['dh'] for r in R if r['dh'] is not None]
    bins=[(0,30,'same hue <30'),(30,75,'analogous 30-75'),(75,120,'mid 75-120'),(120,150,'split 120-150'),(150,181,'opposed >=150')]
    print('max hue gap (CIELCh, chromatic members, n=%d):'%len(D),{b[2]:sum(b[0]<=d<b[1] for d in D) for b in bins})
# chroma-contrast pattern: one vivid + muted?
for n in (2,3,4):
    R=[r for r in rows if r['n']==n]
    print('n=%d chroma spread(max-min) q:'%n,q([r['cmax']-r['cmin'] for r in R]),' share w/ max C>=50: %.0f%%'%(100*sum(r['cmax']>=50 for r in R)/len(R)))
# usage hubs
use=collections.Counter(x for r in rows for x in r['ns'])
print('\nusage per color: min %d max %d median %d; top:'%(min(use.values()),max(use.values()),S.median(use.values())),[(cols[k]['english'],v) for k,v in use.most_common(6)])
print('colors used in <=2 combos:',sum(v<=2 for v in use.values()))
# usage by dE>=3 novelty
nn={int(r['num']):float(r['nn_dE00']) for r in csv.DictReader(open(B+'nn_to_old.csv',encoding='utf-8'))}
for n in (2,3,4):
    R=[r for r in rows if r['n']==n]
    print('n=%d combos whose members are ALL novel(>=3): %d/%d ; all >=1 novel: %d'%(n,sum(all(nn[x]>=3 for x in r['ns']) for r in R),len(R),sum(any(nn[x]>=3 for x in r['ns']) for r in R)))
print('overall all-novel',sum(all(nn[x]>=3 for x in r['ns']) for r in rows),'/348; ≥2/3 members novel',sum(sum(nn[x]>=3 for x in r['ns'])/r['n']>=2/3 for r in rows))
