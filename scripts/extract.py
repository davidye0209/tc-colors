import json,csv,re,sys
d=json.load(open(sys.argv[1])); out=sys.argv[2]
root=d['nodes']['0:1']['document']
def hx(c): return '#%02x%02x%02x'%tuple(round(c[k]*255) for k in 'rgb')
rows=[];warn=[]
for fr in root['children']:
    cat=re.sub(r'\s*\(\d+ colours\)','',fr['name'])
    for sw in fr.get('children',[]):
        t={};fill=None
        def walk(x):
            global fill
            if x['type']=='TEXT': t[x['name']]=x['characters']
            if x['type']=='RECTANGLE' and x['name']=='colour' and x.get('fills'): fill=hx(x['fills'][0]['color'])
            for c in x.get('children',[]): walk(c)
        walk(sw)
        nm=t.get('colour-name','');h=t.get('hex','')
        m=re.match(r'\s*(.+?)\s*[（(](.+?)[）)]\s*$',nm)
        kanji,kana=(m.group(1),m.group(2)) if m else (nm,'')
        parts=h.split('\n');en=parts[0].strip();hexs=(parts[1].strip().lower() if len(parts)>1 else '')
        if hexs!=fill: warn.append((nm,en,hexs,fill))
        rows.append([len(rows)+1,kanji,kana,en,hexs,fill,cat])
with open(out,'w',newline='',encoding='utf-8') as f:
    w=csv.writer(f);w.writerow(['idx','japanese','reading','english','hex_text','hex_fill','category']);w.writerows(rows)
print(len(rows),'rows; text-vs-fill mismatches:',len(warn))
for x in warn:print(x)
