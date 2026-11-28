import json,csv,re,sys
OUT='/Users/david/beam-git/worktrees/tc-colors-sanzo/sanzo/'
def hx(c): return '#%02X%02X%02X'%tuple(round(c[k]*255) for k in 'rgb')
# index
d=json.load(open('c_69-2.json'));grid=d['nodes']['69:2']['document']['children'][0]['children'][3]
idx=[];keys=set()
for sw in grid['children']:
    rect=[c for c in sw['children'] if c['type']=='RECTANGLE'][0]
    lab=[c for c in sw['children'] if c['name']=='Label'][0]
    kv={}
    def walk(x):
        if x['type']=='FRAME' and x['name'] not in('Label','Spacer'):
            t=[c for c in x.get('children',[]) if c['type']=='TEXT']
            if len(t)>=2: kv[t[0]['characters']]=' '.join(c['characters'] for c in t[1:])
        for c in x.get('children',[]) or []: walk(c)
    walk(lab)
    nm=[c for c in lab['children'] if c['name']=='Name'][0]['characters']
    m=re.match(r'(\d+)\s+(.*)',nm)
    idx.append(dict(num=int(m.group(1)),name_label=m.group(2),rect_name=rect['name'],fill=hx(rect['fills'][0]['color']),**kv));keys|=set(kv)
print('index',len(idx),sorted(keys))
cols=['num','name_label','rect_name','fill']+sorted(keys)
with open(OUT+'color_index.csv','w',newline='',encoding='utf-8') as f:
    w=csv.DictWriter(f,fieldnames=cols,extrasaction='ignore');w.writeheader();w.writerows(idx)
# combos
rows=[];wide=[]
for fn,k in [('c_0-1.json','0:1'),('c_55-5.json','55:5'),('c_55-6.json','55:6')]:
    d=json.load(open(fn));fr=d['nodes'][k]['document']['children'][0]
    g=[c for c in fr['children'] if c['name']=='Grid'][0]
    for cb in g['children']:
        num=int([c for c in cb['children'] if c['name']=='Number'][0]['characters'])
        comp=[c for c in cb['children'] if c['name']=='Composition'][0]['children']
        labs=[]
        def walk(x):
            if x['type']=='TEXT' and x['name']=='Name': labs.append(x['characters'])
            for c in x.get('children',[]) or []: walk(c)
        walk([c for c in cb['children'] if c['name']=='Labels'][0])
        for p,r in enumerate(comp,1):
            m=re.match(r'(.*?)\s*(#[0-9A-Fa-f]{6})$',r['name'])
            rows.append([num,len(comp),p,m.group(1),m.group(2).upper(),hx(r['fills'][0]['color']),labs[p-1] if p-1<len(labs) else '',len(labs)])
with open(OUT+'combos_raw.csv','w',newline='',encoding='utf-8') as f:
    w=csv.writer(f);w.writerow(['combo','n_colors','pos','name','hex','hex_fill','label_name','n_labels']);w.writerows(rows)
print('combos',len({r[0] for r in rows}),'rows',len(rows))
