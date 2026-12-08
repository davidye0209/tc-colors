// Usage (repo root): node scripts/archive/build_proposals.mjs  ->  mockups/proposals.html (self-contained, gitignored)
// Critique of the 6 current palettes + proposed new ones. Proposal logic lives in scripts/proposals.js.
import fs from "node:fs";

const strip = (s) => s.replace(/^import .*$/gm, "").replace(/^export (const|function) /gm, "$1 ");
const math = strip(fs.readFileSync("js/color-math.js", "utf8"));
const engine = strip(fs.readFileSync("js/palette-engine.js", "utf8"));
const proposals = fs.readFileSync("scripts/archive/proposals.js", "utf8");
const db = fs.readFileSync("colors_db.js", "utf8");
const app = fs.readFileSync("js/app.js", "utf8");
const terms = app.match(/export const CHRONO_TERMS = (\[[\s\S]*?\n\]);/)[1];
const titles = app.match(/export const paletteTypes = (\{[\s\S]*?\n\});/)[1];

const CSS = `
:root{--ink:#222;--mute:#777;--bg:#f5f2ea;--line:#d8d2c4}
*{box-sizing:border-box}body{font:13px/1.5 system-ui,"PingFang SC",sans-serif;margin:0;background:var(--bg);color:var(--ink)}
header{position:sticky;top:0;z-index:20;background:var(--bg);border-bottom:1px solid var(--line);padding:10px 20px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
header h1{font-size:16px;margin:0 12px 0 0}input,select,button{font:inherit;padding:3px 8px}
#chip{display:inline-block;width:22px;height:22px;vertical-align:middle;border:1px solid #0003}
main{padding:12px 20px 60px;max-width:1500px}
h2{font-size:15px;margin:26px 0 6px;border-bottom:1px solid var(--line);padding-bottom:4px}
h2 small{font-weight:400;color:var(--mute);margin-left:8px}
.lede{color:#444;max-width:1100px;margin:4px 0 10px}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(330px,1fr));gap:14px}
.card{background:#fffdf8;border:1px solid var(--line);padding:10px;display:flex;gap:10px}
.card .viz{flex:0 0 auto}.card .txt{flex:1;min-width:0}
.card h3{margin:0;font-size:15px}.card h3 span{font-weight:400;color:var(--mute);font-size:12px;margin-left:6px}
.tag{display:inline-block;font-size:10px;padding:0 5px;border-radius:2px;margin-left:4px;vertical-align:2px}
.keep{background:#dfe9d6}.rework{background:#f3e3bf}.drop{background:#efd0cc}.new{background:#d6e2ee}.uniq{background:#e6d9ee}
.txt p{margin:4px 0}.txt ul{margin:4px 0;padding-left:16px}.txt li{margin:1px 0}
.k{color:var(--mute);font-size:11px}.met{font:11px ui-monospace,monospace;color:#555;margin-top:4px}
.bm{position:relative;background:#111;width:130px;height:306px}
.bk{position:absolute;cursor:pointer;overflow:hidden;font-size:11px;padding:3px;writing-mode:vertical-rl;text-orientation:upright;letter-spacing:.05em}
.bk.anc{box-shadow:inset 3px 0 0 #a21c16}
.bk .r{position:absolute;right:2px;bottom:2px;writing-mode:horizontal-tb;font-size:10px;opacity:.75}
.strip{display:flex;height:16px;margin-top:4px;width:130px}.strip div{flex:1}
.wada{display:flex;flex-direction:column;gap:6px}
.cb{display:flex;align-items:stretch}.cb .sw{width:62px;height:46px;font-size:11px;padding:2px 3px;cursor:pointer;position:relative}
.cb .sw small{position:absolute;bottom:1px;left:3px;font-size:9px;opacity:.75}
.cb .meta{font-size:11px;color:var(--mute);padding-left:6px;align-self:center}
#map{background:#fffdf8;border:1px solid var(--line)}
#map circle{transition:opacity .15s}
#map.hl circle{opacity:.12}#map.hl circle.on{opacity:1;stroke:#000;stroke-width:1.5}
table{border-collapse:collapse;font-size:12px;background:#fffdf8}td,th{border:1px solid var(--line);padding:4px 8px;text-align:left;vertical-align:top}
th{background:#eee8da}
`;

const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>配色提案</title><style>${CSS}</style>
<header><h1>配色提案 · Palette proposals</h1>
<span id=chip></span><b id=aname></b>
<input id=q placeholder="名 / hex" list=dl size=10><datalist id=dl></datalist>
<select id=src><option value=all>全部</option><option value=old>仅旧色</option><option value=wada>仅和田</option></select>
<button id=rnd>随机</button>
<label><input type=checkbox id=qf> 现有六式改用「静色优先」面积</label>
<label><input type=checkbox id=mapold> 借和映射为旧色名</label>
<span id=info class=k></span></header>
<main>
<h2>色域<small>x = OKLCH 色相, y = 明度, 圆大小 = 彩度; 灰色 (C&lt;0.03) 在最右列; 悬停卡片高亮其成员</small></h2>
<svg id=map width=1100 height=230></svg>
<p class=lede id=gaps></p>

<h2>一 · 现有六式<small>本意 / 问题 / 建议. 引擎 = 本分支 js/palette-engine.js (OKLab). 方块按应用实际几何 (170×400 等比缩小)</small></h2>
<p class=lede><b>共通问题.</b> (1) <b>面积按明度排名分配</b>: 第 3 亮的色总拿最大块 c (29%), 锚色与点色面积随机. 勾选上方「静色优先」看对比: 低彩度拿大块, 最鲜的拿最小块. (2) <b>固定 9 色</b>: 不足时 finish() 用锚色最近邻补齐, 填充色无角色, 多数常用配色 3-5 色. (3) <b>重叠</b>: 相依/淡墨都在同色相附近; 交错/烟雨都跨色相. (4) <b>节气只当平局裁决</b> (termDistance ×0.002), 本库最独特的维度几乎没用上.</p>
<div class=cards id=cur></div>

<h2>二 · 通用配色类型<small>设计工具里常见, 现有六式缺失</small></h2>
<div class=cards id=gen></div>

<h2>三 · 本库独有<small>依赖节气 / 五行 / 色名 / 和田配色, 别家色卡做不出</small></h2>
<div class=cards id=uniq></div>
<div id=wadaBox></div>

<h2>四 · 建议取舍</h2>
<table id=plan></table>
</main>
<script>
${db}
const CHRONO_TERMS=${terms};
const paletteTypes=${titles};
${math}
${engine}
${proposals}
const DB=window.colorsDatabase, COMBOS=window.wadaCombos;
const termIdx=n=>CHRONO_TERMS.findIndex(t=>t.name===n);
const termOf=makeTermOf(DB);
const O=c=>oklab(c.hex);
let anchor=DB.find(c=>c.source!=='wada'&&O(c).C>0.09&&O(c).C<0.12&&O(c).L>0.55&&O(c).L<0.7)||DB[0];

/* ---- static text ---- */
const CUR={
 classy:{tag:'rework',tagT:'改',en:'Harmonious / 邻近色',
  why:'锚色 + 同色相上下各 2 级明度 + 色相 ±20-70° 的 4 个邻色. 即「类似色 + 同色深浅」混合.',
  bad:['同时做明度阶和色相邻居, 与淡墨重复一半','明度跨度中位 0.26 (OKLab), 9 色挤在一起, 缩略后难分','邻色按「离锚色最近」挑, 不控制明度/彩度, 结果偏糊'],
  fix:'只保留邻近色相 (±30-60°), 3-5 色, 拉开明度; 同色深浅交给淡墨.'},
 spot:{tag:'keep',tagT:'留',en:'Accent / 留白',
  why:'锚色作唯一彩色, 4 浅 + 4 深中性灰按等明度阶, 底色调偏向锚色.',
  bad:['概念最清楚, 但在明度排序面积下锚色常落进大块, 失去「点」的意思','深灰稀缺: 旧色 L<0.4 只有 29 个, 深端阶差被迫拉大','8 个灰是否都需要? 2-3 个灰 + 点色更像留白'],
  fix:'保留. 改为 3 灰 + 锚色, 锚色固定最小块; 9 格版本可保留作「灰阶」.'},
 five:{tag:'rework',tagT:'改',en:'Balance / 五行',
  why:'五行各取 2 色 (锚色所在行取 1+锚色), 按节气近、明度近打分.',
  bad:['名为「相生」, 实为五行平均分配, 没用到生克关系','五行标签本质是色相带: 火=红粉, 土=橙黄, 木=绿青蓝, 金=浅灰白, 水=深色/紫. 五行齐全 ≈ 彩虹, 明度阶 CV 1.04 (六式最乱)','标签极不均: 火 136, 土 103, 木 88, 金 30, 水 27; 和田 159 色无标签'],
  fix:'改成真正的「相生 (母-我-子)」与「相克」两式 (见第三节). 和田色用规则标注, 与书中标签一致率 82.6% (317/384, 规则见代码).'},
 complementary:{tag:'rework',tagT:'改',en:'Complementary / 补色渐变',
  why:'锚色 → 对向色相 (明度推开 0.25) 的 OKLab 直线, 中间 7 个取最近色.',
  bad:['直线穿过灰轴: 中间段全是浊灰, 9 色里真正「对比」的只有两端','面积按明度排序后, 「路径」顺序完全丢失, 看不出渐变','明度跨度中位 0.25, 「高张夺目」不成立'],
  fix:'改为补色/分补色 + 角色: 锚色主, 补色作小面积点色, 灰作地. 见「分补」.'},
 dilution:{tag:'keep',tagT:'留',en:'Gradient / 单色明度阶',
  why:'同色相, 4 浅 4 深, 等明度步长; 不够时用缟羽/皦玉/吉量、绀蝶/京元/深大青 补.',
  bad:['定义最干净, 阶差均匀度 0.44 (旧版 0.91)','色相窗口不够时会放大到 ±64°+, 高彩度色常「漂色」','暗端同样受深色稀缺限制'],
  fix:'保留. 可配一个「褪色」(同明度降彩度) 作对照.'},
 misty:{tag:'rework',tagT:'待定',en:'Misty / 作者自选',
  why:'锚色明度不变, 彩度压到 0.04-0.10, 色相每 40° 取一色绕一圈.',
  bad:['明度跨度中位 0.07: 9 色同一明度, 在 Mondrian 里无结构, 可读性差 (无文字对比)','绕满 360° 等同一个低彩度彩虹, 与相生 (五行齐) 结果相似','「烟雨」若指雾中层次, 应是近色相 + 明度递退, 而不是全色相'],
  fix:'改为「雾中远近」: 色相 ±40° 内, 彩度随明度升高递减 (近处浓, 远处淡). 或保留现状但只用作背景组.'},
};
const GEN=[
 {k:'split',t:'分补',en:'Split-complementary',tag:'new',why:'锚色 + 色相 ±150° 两色, 比纯补色柔和. 加一个带锚色底调的浅灰作地.',fn:c=>splitComp(c,pool(c))},
 {k:'triad',t:'三才',en:'Muted triad',tag:'new',why:'色相 ±120°, 彩度压到 ~0.06, 明度接近, 加一深色压底. 古色的低彩度天然适合三色而不艳俗.',fn:c=>triad(c,pool(c))},
 {k:'tone',t:'褪色',en:'Tone / chroma ladder',tag:'new',why:'同色相同明度, 彩度逐级降到近灰. 淡墨变明度, 褪色变彩度; 本库中位彩度 0.07, 浊色丰富, 这一阶能排得很细.',fn:c=>tone(c,pool(c))},
];
const UNIQ=[
 {k:'dianran',t:'点染',en:'Wada-style',tag:'uniq',why:'从 348 组和田配色学到的规律: 一个鲜色点睛, 其余为浊色地, 明度跨度大 (4 色中位 L 48), 至少一组对向色相 (46%). 用规则生成, 任何锚色都可用.',fn:c=>dianran(c,pool(c))},
 {k:'shiling',t:'时令',en:'Solar-term season',tag:'uniq',why:'取锚色所在节气 ±1 (48 色), 从锚色起做最大离散取样. 「这个时节的颜色」. 和田色借最近旧色的节气.',fn:c=>shiling(c,DB,termOf,termIdx)},
 {k:'sheng',t:'相生',en:'Generating cycle',tag:'uniq',why:'母 → 我 → 子 三行 (如 木生火生土), 彩度贴近锚色. 有序、有因果, 替代现「五行均分」.',fn:c=>wuxing(c,pool(c),'sheng')},
 {k:'ke',t:'相克',en:'Overcoming cycle',tag:'uniq',why:'克我 + 我克 两行, 对比更强, 可作「交错」的文化版本.',fn:c=>wuxing(c,pool(c),'ke')},
 {k:'char',t:'同字',en:'Name lens',tag:'uniq',why:'名中常见字 (青 31, 紫 26, 黄 24, 月 7, 烟 4 …) 的全部色, 取覆盖最广者. 非和谐配色, 是「一个字的色域」, 如「青」横跨蓝绿黑.',fn:c=>sameChar(c,DB)},
];
const PLAN=[
 ['相依','改','收窄为纯邻近色 3-5 色, 去掉同色深浅'],
 ['留白','留','锚色固定最小块; 可减到 3 灰 + 1'],
 ['相生','改','拆为 相生 (母我子) / 相克; 和田色用规则标五行'],
 ['交错','换','由 分补 (或 相克) 取代'],
 ['淡墨','留','不变; 旁加 褪色'],
 ['烟雨','待定','确认本意: 现为同明度全色相; 建议近色相 + 明度递退'],
 ['点染','新','和田规律生成, 推荐作为首个新式'],
 ['借和','新','和田原配色迁移到任意锚色 (旧色有近似和田色时)'],
 ['时令','新','节气 ±1 取样'],
 ['三才 / 褪色 / 同字','可选','视面板空间'],
 ['全部','面积','改为 静色优先 或 按角色分配; 9 格之外支持 3-5 色布局'],
];

/* ---- helpers ---- */
const pool=c=>DB.filter(o=>o.hex!==c.hex&&distinct(o,[c]));
const fc=c=>c.fontColor||'#fff';
// app geometry, percent: [left, top, width, height]
const GEO={a:[0,0,61.8,14.8],b:[61.8,0,38.2,38.3],c:[0,14.8,61.8,46.9],d:[61.8,38.3,38.2,23.4],f:[0,61.7,38.2,23.5],e:[38.2,61.7,61.8,23.5],h:[0,85.2,38.2,14.8],g:[38.2,85.2,23.6,14.8],i:[61.8,85.2,38.2,14.8]};
const BY_L='abcdefghi'.split(''); const BY_AREA='cbeafdhig'.split('');
function block(c,x,y,w,h,role){return '<div class="bk'+(c.hex===anchor.hex?' anc':'')+'" data-h="'+c.hex+'" title="'+c.nameHans+' '+c.hex+(c.source==='wada'?' (和田)':'')+'" style="left:'+x+'%;top:'+y+'%;width:'+w+'%;height:'+h+'%;background:'+c.hex+';color:'+fc(c)+'">'+c.nameHans+(role?'<span class=r>'+role+'</span>':'')+'</div>';}
function appMondrian(list,quiet){
  const ord=quiet?[...list].sort((p,q)=>O(p).C-O(q).C):[...list].sort((p,q)=>O(q).L-O(p).L);
  const slots=quiet?BY_AREA:BY_L;
  return '<div class=bm>'+ord.slice(0,9).map((c,i)=>{const g=GEO[slots[i]];return block(c,g[0]+.4,g[1]+.2,g[2]-.8,g[3]-.4,'')}).join('')+'</div>';
}
// slice treemap: biggest weight first, alternate along the longer side
function treemap(items){
  const it=items.filter(x=>x.c).sort((p,q)=>q.w-p.w);let x=0,y=0,w=100,h=100,out='';
  const H=306,W=130;let tot=it.reduce((s,a)=>s+a.w,0);
  it.forEach((a,i)=>{const f=a.w/tot;let bx,by,bw,bh;
    if(i===it.length-1){bx=x;by=y;bw=w;bh=h}
    else if(h*H>=w*W){bh=h*f;bx=x;by=y;bw=w;y+=bh;h-=bh}else{bw=w*f;bx=x;by=y;bh=h;x+=bw;w-=bw}
    tot-=a.w;out+=block(a.c,bx+.4,by+.2,bw-.8,bh-.4,ROLE[a.role]||'')});
  return '<div class=bm>'+out+'</div>';
}
function metrics(list){
  const p=list.map(O),Ls=p.map(x=>x.L),Cs=p.map(x=>x.C);let mn=9;
  for(let i=0;i<p.length;i++)for(let j=i+1;j<p.length;j++)mn=Math.min(mn,dOk(p[i],p[j]));
  return 'n='+list.length+' · L '+Math.min(...Ls).toFixed(2)+'–'+Math.max(...Ls).toFixed(2)+' · C '+Math.min(...Cs).toFixed(2)+'–'+Math.max(...Cs).toFixed(2)+' · 最近对 ΔOk '+(p.length>1?mn.toFixed(3):'-');
}
const strip=list=>'<div class=strip>'+[...list].sort((p,q)=>O(q).L-O(p).L).map(c=>'<div style="background:'+c.hex+'"></div>').join('')+'</div>';
function card(t,sub,tag,tagT,viz,body,list){
  return '<div class=card data-m="'+list.map(c=>c.hex).join(',')+'"><div class=viz>'+viz+strip(list)+'</div><div class=txt><h3>'+t+'<span>'+sub+'</span><i class="tag '+tag+'">'+tagT+'</i></h3>'+body+'<div class=met>'+metrics(list)+'</div></div></div>';
}

/* ---- map ---- */
function drawMap(){
  const W=1100,H=230,px=h=>20+h/360*(W-90),py=L=>H-10-(L-0.15)/0.85*(H-20);
  let s='';for(let h=0;h<=360;h+=30)s+='<line x1='+px(h)+' x2='+px(h)+' y1=0 y2='+H+' stroke=#eee /><text x='+(px(h)+2)+' y=12 font-size=9 fill=#999>'+h+'°</text>';
  [0.3,0.5,0.7,0.9].forEach(L=>s+='<text x=2 y='+(py(L)+3)+' font-size=9 fill=#999>'+L+'</text>');
  s+='<text x='+(W-55)+' y=12 font-size=9 fill=#999>灰</text>';
  DB.forEach(c=>{const p=O(c);const x=p.C<0.03?W-50+(p.h%30):px(p.h);s+='<circle data-h="'+c.hex+'" cx='+x.toFixed(1)+' cy='+py(p.L).toFixed(1)+' r='+(2+p.C*22).toFixed(1)+' fill="'+c.hex+'"'+(c.source==='wada'?' stroke="#0006" stroke-width=.6':'')+'><title>'+c.nameHans+' '+c.hex+'</title></circle>'});
  const m=document.getElementById('map');m.innerHTML=s;
  m.querySelectorAll('circle').forEach(e=>e.onclick=()=>setAnchor(e.dataset.h));
  const old=DB.filter(c=>c.source!=='wada'),wa=DB.filter(c=>c.source==='wada');
  const cnt=(l,f)=>l.filter(c=>f(O(c))).length;
  const cov=old.filter(c=>borrowWada(c,DB,COMBOS,{n:1}).length).length;
  document.getElementById('gaps').innerHTML='<b>色域缺口.</b> 深色: L&lt;0.35 旧色 '+cnt(old,p=>p.L<0.35)+' / 和田 '+cnt(wa,p=>p.L<0.35)+'; L&lt;0.2 旧色 '+cnt(old,p=>p.L<0.2)+' / 和田 '+cnt(wa,p=>p.L<0.2)+'. 冷色: 色相 150-330° (C≥0.03) 旧色 '+cnt(old,p=>p.C>=0.03&&p.h>=150&&p.h<330)+' / '+cnt(old,p=>p.C>=0.03)+', 和田 '+cnt(wa,p=>p.C>=0.03&&p.h>=150&&p.h<330)+' / '+cnt(wa,p=>p.C>=0.03)+'. 需要深色或蓝绿的配色 (留白暗端, 淡墨暗端, 补色) 都受此限制. 和田给出 '+cnt(wa,p=>p.C>=0.15)+' 个高彩度色 (C≥0.15; 旧色 '+cnt(old,p=>p.C>=0.15)+'), 主要补的是彩度而非暗部. 借和覆盖: '+cov+' / '+old.length+' 个旧色在 ΔOk≤0.04 内有和田近似色, 可直接借用和田原配色.';
}
function hookHover(){
  const m=document.getElementById('map');
  document.querySelectorAll('[data-m]').forEach(el=>{
    el.onmouseenter=()=>{const s=new Set(el.dataset.m.split(','));m.classList.add('hl');m.querySelectorAll('circle').forEach(c=>c.classList.toggle('on',s.has(c.dataset.h)))};
    el.onmouseleave=()=>m.classList.remove('hl');
  });
  document.querySelectorAll('[data-h]').forEach(e=>{if(e.tagName!=='circle')e.onclick=()=>setAnchor(e.dataset.h)});
}

/* ---- render ---- */
function render(){
  const c=anchor,p=O(c),quiet=document.getElementById('qf').checked;
  document.getElementById('chip').style.background=c.hex;
  document.getElementById('aname').textContent=c.nameHans+(c.nameJa?' ('+c.nameJa+' '+c.readingJa+')':'');
  document.getElementById('info').textContent=c.hex+' · L '+p.L.toFixed(2)+' C '+p.C.toFixed(3)+' h '+Math.round(p.h)+' · '+(c.source==='wada'?'和田 #'+c.wadaNum+' · 推定节气 '+termOf(c):c.categoryHans)+' · 五行 '+ELEM_HANS[elemOf(c)]+(c.fiveElements?'':' (规则)');
  // current six
  document.getElementById('cur').innerHTML=PALETTE_KEYS.map(k=>{const t=CUR[k],l=calculatePalette(k,c,DB,termIdx);
    return card(paletteTypes[k].title,t.en+' · '+paletteTypes[k].sub,t.tag,t.tagT,appMondrian(l,quiet),'<p><span class=k>本意</span> '+t.why+'</p><ul>'+t.bad.map(b=>'<li>'+b+'</li>').join('')+'</ul><p><span class=k>建议</span> '+t.fix+'</p>',l)}).join('');
  const prop=(arr,tagT)=>arr.map(d=>{const r=d.fn(c),l=r.items.map(x=>x.c);
    return card(d.t,d.en,d.tag,tagT,r.items.length<2?'<div class=bm style="background:'+c.hex+'"></div>':d.k!=='char'?treemap(r.items):appMondrian(l,false),'<p>'+d.why+'</p><p class=k>'+r.note+'</p>',l)}).join('');
  document.getElementById('gen').innerHTML=prop(GEN,'通用');
  document.getElementById('uniq').innerHTML=prop(UNIQ,'独有');
  // borrowed Wada combos
  const mapOld=document.getElementById('mapold').checked;
  const bw=borrowWada(c,DB,COMBOS,{mapOld,n:4});
  const sw=it=>'<div class=sw data-h="'+it.c.hex+'" title="'+it.c.nameHans+' '+it.c.hex+(it.from?' ← '+it.from.nameHans+' '+it.from.hex:'')+'" style="background:'+it.c.hex+';color:'+fc(it.c)+';'+(it.role==='main'?'box-shadow:inset 0 -4px 0 #a21c16':'')+'">'+it.c.nameHans+'<small>'+it.c.hex+'</small></div>';
  document.getElementById('wadaBox').innerHTML='<div class="cards" style="margin-top:14px"><div class=card data-m="'+bw.flatMap(b=>b.items.map(x=>x.c.hex)).join(',')+'" style="grid-column:1/-1"><div class=txt><h3>借和<span>Borrowed Wada combos</span><i class="tag uniq">独有</i></h3><p>和田 348 组手选配色是本库唯一「人工验证过」的组合. 对任意锚色, 找含 ΔOk≤0.04 近似色的组合, 把该色换成锚色 (红线标记). 勾选「借和映射为旧色名」把其余成员也换成最近旧色, 让整组都有中文名与诗句 (下方显示最大偏差).</p><div class=wada>'+
    (bw.length?bw.map(b=>'<div class=cb>'+b.items.map(sw).join('')+'<span class=meta>和田 #'+b.id+' · 匹配 ΔOk '+b.d.toFixed(3)+(mapOld?' · 映射最大偏差 '+b.fid.toFixed(3):'')+'</span></div>').join(''):'<i class=k>此锚色 0.04 内无和田近似色 → 回退到「点染」规则生成.</i>')+'</div></div></div></div>';
  hookHover();
}
function setAnchor(hex){const f=DB.find(x=>x.hex===hex);if(f){anchor=f;render();}}
document.getElementById('plan').innerHTML='<tr><th>式</th><th>处理</th><th>理由 / 动作</th></tr>'+PLAN.map(r=>'<tr><td>'+r.join('</td><td>')+'</td></tr>').join('');
const q=document.getElementById('q'),src=document.getElementById('src');
document.getElementById('dl').innerHTML=DB.map(c=>'<option value="'+c.nameHans+'">').join('');
q.onchange=()=>{const v=q.value.trim();const f=DB.find(c=>c.nameHans===v||c.nameHant===v||c.nameJa===v||c.hex.toLowerCase()===v.toLowerCase());if(f){anchor=f;render()}};
document.getElementById('rnd').onclick=()=>{const p=DB.filter(c=>src.value==='all'||(src.value==='wada')===(c.source==='wada'));anchor=p[Math.floor(Math.random()*p.length)];render()};
document.getElementById('qf').onchange=render;document.getElementById('mapold').onchange=render;
drawMap();render();
</script></html>`;
fs.mkdirSync("mockups", { recursive: true });
fs.writeFileSync("mockups/proposals.html", html);
console.log("wrote mockups/proposals.html", (html.length / 1024).toFixed(0) + " KB");
