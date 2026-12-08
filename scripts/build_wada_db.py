"""Merge Wada colors + combos into colors_db.js. Run with a python that has opencc:
   /tmp/venv_oc/bin/python scripts/build_wada_db.py   (from repo root)"""
import json,csv,colorsys,math,collections,os,opencc
from pypinyin import lazy_pinyin, pinyin   # pip install pypinyin (in /tmp/venv_oc)
ROOT=os.getcwd()
# ---- load existing db
src=open('colors_db.js',encoding='utf-8').read()
MARK='\n\nwindow.wadaCombos'
base=src.split(MARK)[0]
KEY='window.colorsDatabase = ';i=src.index(KEY)+len(KEY);j=base.index('\n]',i)+2
head,old,tail=src[:i],json.loads(src[i:j]),base[j:]
assert head+json.dumps(old,ensure_ascii=False,indent=2)+tail==base,'db does not round-trip'
old=[o for o in old if o.get('source')!='wada']   # idempotent
# recommended* fields were precomputed offline and are no longer read (js/palette-engine.js computes at runtime)
for o in old:
    for k in ('recommendedShades','recommendedNeighbors','recommendedComplements'):o.pop(k,None)
# ---- helpers
rgb=lambda h:[int(h[k:k+2],16) for k in(1,3,5)]
def hsl(h):
    r,g,b=[x/255 for x in rgb(h)];H,L,S=colorsys.rgb_to_hls(r,g,b);return {'h':round(H*360)%360,'s':round(S*100),'l':round(L*100)}
def lum(h):
    c=[x/255 for x in rgb(h)];c=[x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c];return .2126*c[0]+.7152*c[1]+.0722*c[2]
def oklab(h):
    c=[x/255 for x in rgb(h)];c=[x/12.92 if x<=.04045 else((x+.055)/1.055)**2.4 for x in c]
    l=(.4122214708*c[0]+.5363325363*c[1]+.0514459929*c[2])**(1/3);m=(.2119034982*c[0]+.6806995451*c[1]+.1073969566*c[2])**(1/3);s=(.0883024619*c[0]+.2817188376*c[1]+.6299787005*c[2])**(1/3)
    return (.2104542553*l+.793617785*m-.0040720468*s,1.9779984951*l-2.428592205*m+.4505937099*s,.0259040371*l+.7827717662*m-.808675766*s)
# hue family: 1-NN in OKLab on old labels (LOO accuracy ~69%, see notes)
OP=[(oklab(o['hex']),o['hue']) for o in old]
hue_of=lambda h:min((math.dist(oklab(h),p),y) for p,y in OP)[1]
# ---- names: shinjitai->traditional (reverse OpenCC JPVariants), then t2s
D=os.path.join(os.path.dirname(opencc.__file__),'dictionary','JPVariants.txt')
jp={}
for l in open(D,encoding='utf-8'):
    p=l.rstrip('\n').split('\t')
    if len(p)==2:
        for x in p[1].split():
            if x!=p[0]: jp.setdefault(x,p[0])
KEEP={'煙','群'}   # already-standard traditional forms; dictionary would wrongly change them
hant=lambda s:''.join(c if c in KEEP else jp.get(c,c) for c in s)
t2s=opencc.OpenCC('t2s')
corpus=set(''.join(o['nameHant']+o['sentenceHant']+o['authorHant'] for o in old))
# ---- inputs
# Japanese-only characters replaced by user-chosen Chinese ones: num -> (Hant, Hans)
NAME_OVERRIDE={92:('鵐色','鹀色'),93:('鵐萌木','鹀萌木'),112:('瓶伺','瓶伺')}
assert t2s.convert('鵐')=='鹀'
# Chinese-form substitutions (苺->莓, 欅->櫸, 菫->堇); Hans derived via t2s
for n,ht in {26:'莓色',77:'櫸櫨色',151:'堇蒲色'}.items():NAME_OVERRIDE[n]=(ht,t2s.convert(ht))
cols=list(csv.DictReader(open('sanzo/sanzo_colors.csv',encoding='utf-8')))
nn={r['num']:r for r in csv.DictReader(open('sanzo/nn_to_old.csv',encoding='utf-8'))}
SLUG={'red and reddish-purple colours':'red','yellow and yellowish-red colours':'yellow','green and yellowish-green colours':'green','blue and bluish-green colours':'blue','purple and bluish-purple colours':'purple','white, gray, and black colours':'neutral'}
new=[];review=[]
for r in cols:
    h=r['hex'].upper();ht=hant(r['japanese']);hs=t2s.convert(ht)
    if int(r['num']) in NAME_OVERRIDE: ht,hs=NAME_OVERRIDE[int(r['num'])]   # user-specified Chinese names
    py=' '.join(lazy_pinyin(hs,v_to_u=False)).upper()
    if hs.endswith('色'): py=py.rsplit(' ',1)[0]+' SE'   # 褪色 would read shai; names always use se   # same style as old entries: upper case, space-separated, no tones, lv not lü
    e={'nameHans':hs,'nameHant':ht,'namePy':py,'categoryHans':'和田','categoryHant':'和田','term':'','hex':h,
       'rgb':dict(zip('rgb',rgb(h))),'hsl':hsl(h),'hue':hue_of(h),'fiveElements':'',
       'sentenceHans':'','sentenceHant':'','authorHans':'','authorHant':'','sentenceFromHans':'','sentenceFromHant':'',
       'fontColor':'#2F2F2F' if lum(h)>0.45 else '#FFFFFF',
       'source':'wada','wadaNum':int(r['num']),'wadaCategory':SLUG[r['category']],'nameJa':r['japanese'],'readingJa':r['reading']}
    n=nn[r['num']]
    if float(n['nn_dE00'])<3:e['dupOf']=n['nn_old_hex'].upper()
    new.append(e)
    odd=[c for c in ht if c not in corpus]
    review.append([r['num'],r['japanese'],ht,hs,' '.join(odd),'changed' if ht!=r['japanese'] else '',py])
hexes={o['hex'].upper() for o in old}
assert not any(e['hex'] in hexes for e in new),'exact hex clash with old set'
combos=[]
for c in csv.DictReader(open('sanzo/sanzo_combos.csv')):
    ns=[int(c[k]) for k in('c1','c2','c3','c4') if c[k]]
    combos.append({'id':int(c['combo']),'hex':[new[n-1]['hex'] for n in ns]})
allc=old+new
import re
head=re.sub(r'Total: [^\n]*','Total: %d colors (%d from the 24 Solar Terms + %d Wada)'%(len(allc),len(old),len(new)),head,count=1)
out=head+json.dumps(allc,ensure_ascii=False,indent=2)+tail.rstrip('\n')+MARK+' = '+json.dumps(combos,ensure_ascii=False)+';\n'
open('colors_db.js','w',encoding='utf-8').write(out)
w=csv.writer(open('sanzo/name_review.csv','w',newline='',encoding='utf-8'));w.writerow(['num','japanese','nameHant','nameHans','chars_not_in_old_corpus','changed','namePy']);w.writerows(review)
print(len(old),'old +',len(new),'wada; combos',len(combos),'; dupOf',sum('dupOf' in e for e in new))
print('hue',collections.Counter(e['hue'] for e in new));print('font dark text',sum(e['fontColor']=='#2F2F2F' for e in new))
