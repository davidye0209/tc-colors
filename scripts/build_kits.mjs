// Usage (repo root): node scripts/build_kits.mjs  ->  mockups/kits.html (self-contained, gitignored)
// Use-case palettes and kits (charts, PowerPoint, web UI). Logic lives in scripts/kits.js.
import fs from "node:fs";

const strip = (s) => s.replace(/^import .*$/gm, "").replace(/^export (const|function) /gm, "$1 ");
const math = strip(fs.readFileSync("js/color-math.js", "utf8"));
const engine = strip(fs.readFileSync("js/palette-engine.js", "utf8"));
const kits = fs.readFileSync("scripts/kits.js", "utf8");
const db = fs.readFileSync("colors_db.js", "utf8");

const CSS = `
:root{--line:#d8d2c4;--mute:#777}
*{box-sizing:border-box}body{font:13px/1.5 system-ui,"PingFang SC",sans-serif;margin:0;background:#f5f2ea;color:#222}
header{position:sticky;top:0;z-index:20;background:#f5f2ea;border-bottom:1px solid var(--line);padding:8px 20px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
header h1{font-size:16px;margin:0 10px 0 0}input,select,button{font:inherit;padding:3px 8px}
#chip{display:inline-block;width:22px;height:22px;border:1px solid #0003;vertical-align:middle}
main{padding:10px 20px 80px;max-width:1400px}
h2{font-size:16px;margin:30px 0 4px;border-bottom:1px solid var(--line);padding-bottom:4px}h2 small{font-weight:400;color:var(--mute);margin-left:8px;font-size:12px}
h3{font-size:13px;margin:12px 0 4px}h3 small{font-weight:400;color:var(--mute);margin-left:6px}
.lede{max-width:1050px;color:#333;margin:4px 0 8px}.k{color:var(--mute);font-size:11px}
.panel{background:#fffdf8;border:1px solid var(--line);padding:10px 12px;margin:8px 0}
.row{display:flex;gap:16px;flex-wrap:wrap;align-items:flex-start}
.sw{display:inline-flex;flex-direction:column;justify-content:space-between;width:74px;height:58px;padding:3px 4px;font-size:11px;cursor:pointer;vertical-align:top;position:relative}
.sw small{font-size:9px;opacity:.8}.sw.sm{width:52px;height:40px;font-size:10px}.sw.anc{box-shadow:inset 0 -4px 0 #a21c16}
.sw .bad{position:absolute;top:2px;right:3px;font-size:9px;background:#fff;color:#a21c16;padding:0 2px}
.strip{display:flex}.lab{font-size:10px;color:var(--mute);width:60px;display:inline-block}
.grid3{display:grid;grid-template-columns:30px repeat(3,96px);grid-template-rows:18px repeat(3,70px);gap:2px;font-size:10px;color:var(--mute)}
.grid3 .sw{width:96px;height:70px}
table{border-collapse:collapse;font-size:12px}td,th{border:1px solid var(--line);padding:3px 7px;text-align:left;vertical-align:top}th{background:#eee8da}
textarea{width:100%;font:11px ui-monospace,monospace;height:150px}
.ok{color:#2c7a3f}.no{color:#a21c16;font-weight:600}
.slide{width:480px;height:270px;position:relative;border:1px solid #0002;overflow:hidden}
.app{width:560px;border:1px solid #0002;font:13px system-ui;overflow:hidden}
.btn{display:inline-block;padding:5px 12px;border-radius:6px;margin-right:6px;font-size:12px}
.chip2{display:inline-block;padding:1px 8px;border-radius:10px;font-size:11px;margin-right:4px}
`;

const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>Palette kits</title><style>${CSS}</style>
<header><h1>配色套件 · Palettes by use</h1><span id=chip></span><b id=aname></b>
<input id=q placeholder="名 / hex" list=dl size=10><datalist id=dl></datalist>
<button id=hand>青冥 (r-plot-style anchor)</button><button id=rnd>随机</button>
<span id=info class=k></span></header>
<main>
<p class=lede><b>Method.</b> Every palette below is <i>rule → ideal OKLCH target → snap to the nearest color in the set</i>. Snap errors are shown (red tag) instead of hidden, so you can see where the set can't follow a rule (mostly deep darks and saturated blue-greens). Click any swatch to re-anchor.</p>
<div class=panel><table><tr><th>Use</th><th>Palette</th><th>Rule source</th><th>Old six</th></tr>
<tr><td>Similar colors, subtle variations</td><td>近邻 (3×3 lightness × chroma)</td><td>local neighborhood in OKLab</td><td>new</td></tr>
<tr><td>Gradients</td><td>相依 (tint/shade ramp) · 淡墨 (ink dilution)</td><td>Datawrapper shade rules · 墨分五彩</td><td>相依, 淡墨 redefined</td></tr>
<tr><td>Colors that complement</td><td>互补 · 分补 · 三角 · 四方 · 类似</td><td>painter's RYB wheel (Itten / Adobe Color) + 60-30-10</td><td>交错 → these</td></tr>
<tr><td>Multi-series charts</td><td>系列 (vivid) · 烟雨 (soft series)</td><td>Datawrapper style guide + colorblind simulation</td><td>烟雨 repurposed</td></tr>
<tr><td>Chart kit / PowerPoint theme</td><td>series + ramps + diverging + grays → R tokens, OOXML theme</td><td>your r-plot-style kit; Office theme slots</td><td>new</td></tr>
<tr><td>Web app</td><td>primary / secondary / tertiary / accent / neutrals / semantic</td><td>Material 3 tonal-spot idea, WCAG contrast</td><td>留白 → accent role</td></tr>
<tr><td>—</td><td>五行 (相生)</td><td>cultural, no design use case</td><td>相生: drop or keep as a "culture" extra</td></tr></table></div>

<h2>1 · 近邻 <small>subtle variations: rows = lighter / same / darker (ΔL 0.07), columns = more muted / same / more vivid</small></h2>
<div class=panel id=s1></div>

<h2>2 · Gradients</h2>
<div class=panel id=s2></div>

<h2>3 · Complementary rules <small>painter's RYB wheel; roles: anchor 60% dominant, neutral 30%, partners share 10%</small></h2>
<p class=lede>In OKLab, "opposite" of red is cyan and of blue is yellow-green, which is why accent kept coming out as the OKLab complement. Designers' rules use the RYB wheel (red↔green, blue↔orange, yellow↔violet). Accent here is a <i>role</i> (small area), not a hue rule.</p>
<div class=panel id=s3></div>

<h2>4 · Chart kit <small>Datawrapper: distinct hue and lightness, similar intensity, colorblind-safe, fixed order, gray for context</small></h2>
<div id=s4></div>

<h2>5 · PowerPoint theme <small>Office theme has 12 color slots: dk1, lt1, dk2, lt2, accent1-6, hlink, folHlink</small></h2>
<div class=panel id=s5></div>

<h2>6 · Web UI kit <small>roles after Material 3 tonal-spot; contrast per WCAG 2.x (text ≥ 4.5, UI parts ≥ 3)</small></h2>
<div class=panel id=s6></div>
</main>
<script>
${db}
${math}
${engine}
${kits}
const DB=window.colorsDatabase;
const by=h=>DB.find(o=>o.hex.toUpperCase()===h.toUpperCase());
let anchor=by('#3271AE');
const fc=o=>o.fontColor||(lum(o.hex)>0.35?'#2F2F2F':'#FFFFFF');
const sw=(o,opt={})=>!o?'<div class="sw'+(opt.sm?' sm':'')+'" style="background:repeating-linear-gradient(45deg,#eee 0 6px,#fff 6px 12px)"><span class=k>none</span></div>':
 '<div class="sw'+(opt.sm?' sm':'')+(o.hex===anchor.hex?' anc':'')+'" data-h="'+o.hex+'" title="'+o.nameHans+' '+o.hex+(o.source==='wada'?' (和田)':'')+'" style="background:'+o.hex+';color:'+fc(o)+'"><span>'+(opt.label||o.nameHans)+'</span><small>'+(opt.sub!==undefined?opt.sub:o.hex)+'</small>'+(opt.bad?'<span class=bad>'+opt.bad+'</span>':'')+'</div>';
const strip=(l,opt)=>'<div class=strip>'+l.map(o=>sw(o,opt)).join('')+'</div>';
const f3=x=>x==null?'-':x.toFixed(3);
const pass=(r,t)=>'<span class='+(r>=t?'ok':'no')+'>'+r.toFixed(1)+'</span>';

/* ---- charts (SVG) ---- */
function bars(cols,bg,grid,text,w=300,h=150){const G=4,n=cols.length;let s='<svg width='+w+' height='+h+' style="background:'+bg+'">';
 for(let y=0;y<4;y++)s+='<line x1=24 x2='+w+' y1='+(20+y*30)+' y2='+(20+y*30)+' stroke="'+grid+'"/>';
 const gw=(w-30)/G,bw=Math.min(14,(gw-8)/n);const vals=[[.6,.8,.5,.7,.4,.9,.3,.6],[.7,.5,.9,.4,.6,.5,.8,.4],[.4,.6,.7,.8,.5,.3,.6,.7],[.8,.7,.4,.6,.9,.6,.5,.8]];
 for(let g=0;g<G;g++)cols.forEach((c,i)=>{const v=vals[g][i%8]*110;s+='<rect x='+(28+g*gw+i*bw)+' y='+(130-v)+' width='+(bw-1)+' height='+v+' fill="'+c+'"/>'});
 return s+'<text x=24 y=146 font-size=10 fill="'+text+'">Q1        Q2        Q3        Q4</text></svg>';}
function lines(cols,bg,grid,w=300,h=150){let s='<svg width='+w+' height='+h+' style="background:'+bg+'">';for(let y=0;y<4;y++)s+='<line x1=10 x2='+w+' y1='+(20+y*35)+' y2='+(20+y*35)+' stroke="'+grid+'"/>';
 cols.forEach((c,i)=>{let d='';for(let x=0;x<8;x++){const y=75+Math.sin(x*.8+i*1.3)*28+(i-cols.length/2)*7;d+=(x?'L':'M')+(14+x*40)+' '+y.toFixed(1)}s+='<path d="'+d+'" stroke="'+c+'" stroke-width=2.5 fill=none stroke-linecap=round />'});return s+'</svg>';}
function heat(cols,w=300,h=150){let s='<svg width='+w+' height='+h+'>';const R=6,C=12;for(let r=0;r<R;r++)for(let c=0;c<C;c++){const v=(Math.sin(r*.9+c*.5)+Math.cos(c*.7-r*.3))/2;const idx=Math.round((v+1)/2*(cols.length-1));s+='<rect x='+(c*w/C)+' y='+(r*h/R)+' width='+(w/C-1)+' height='+(h/R-1)+' fill="'+cols[Math.max(0,Math.min(cols.length-1,idx))]+'"/>'}return s+'</svg>';}
function highlight(base,ref,bg,w=300,h=150){let s='<svg width='+w+' height='+h+' style="background:'+bg+'">';[.5,.6,.45,.9,.55,.4,.62].forEach((v,i)=>{s+='<rect x='+(14+i*40)+' y='+(140-v*120)+' width=30 height='+(v*120)+' fill="'+(i===3?base:ref)+'"/>'});return s+'</svg>';}

function render(){
 const c=anchor,p=K(c),pool=DB.filter(o=>o.hex!==c.hex&&distinct(o,[c]));
 document.getElementById('chip').style.background=c.hex;
 document.getElementById('aname').textContent=c.nameHans+(c.nameJa?' ('+c.nameJa+')':'');
 document.getElementById('info').textContent=c.hex+' · OKLCH L '+p.L.toFixed(2)+' C '+p.C.toFixed(3)+' h '+Math.round(p.h)+' · RYB '+Math.round(ryb(c.hex))+'°';
 // 1 nudge
 const nm=nudge(c,pool),cells=[1,0,-1].flatMap(i=>[-1,0,1].map(j=>nm.get(i+','+j)));const RL=['lighter','same L','darker'],CL=['more muted','same C','more vivid'];
 let g='<div class=grid3><div></div>'+CL.map(x=>'<div>'+x+'</div>').join('');
 [0,1,2].forEach(r=>{g+='<div style="writing-mode:vertical-rl">'+RL[r]+'</div>';[0,1,2].forEach(k=>{const x=cells[r*3+k];g+=sw(x.c,{sub:x.c?x.c.hex:'',bad:x.err>0.05?'Δ'+x.err.toFixed(2):''})})});
 document.getElementById('s1').innerHTML='<div class=row>'+g+'</div><p class=k>Δ tag = OKLab distance from the ideal target when > 0.05 (the set has no close color there). Muted anchors get a weak chroma axis.</p>';
 // 2 gradients
 const sr=shadeRamp(c,pool),ik=inkRamp(c,pool,DB);
 document.getElementById('s2').innerHTML='<h3>相依 · tint / shade ramp<small>7 steps, equal OKLab lightness from 0.95 to 0.28; chroma falls toward light, holds toward dark; slight hue drift allowed in darks</small></h3>'+
  strip(sr.map(x=>x.c),{}).replace(/<\\/div>$/,'')+'</div><div class=k>target L: '+sr.map(x=>x.tL.toFixed(2)+(x.err>0.03?' <b class=no>(Δ'+x.err.toFixed(2)+')</b>':'')).join(' · ')+'</div>'+
  '<h3>淡墨 · ink dilution, 墨分五彩<small>mix anchor toward ink '+ik.ink.nameHans+' (焦 0.55, 浓 0.28) or paper '+ik.paper.nameHans+' (淡 0.45, 清 0.78) in OKLab; chroma drops both ways, so it reads as ink-and-water rather than a saturated shade ramp</small></h3>'+
  strip(ik.steps.map(x=>x.c),{}).replace(/<div class=strip>/,'<div class=strip>')+'<div class=k>'+ik.steps.map(x=>x.lab+(x.err>0.04?' <b class=no>Δ'+x.err.toFixed(2)+'</b>':'')).join(' · ')+'</div>'+
  '<p class=k>Open question: is 淡墨 meant as ink dilution (this) or a second lightness gradient? The legacy code sampled same-hue colors by lightness rank, which is a gradient.</p>';
 // 3 harmonies
 let h3='<div class=row>';Object.entries(HARM).forEach(([k,v])=>{const r=harmony(c,pool,k);const parts=r.parts.map(x=>x.c).filter(Boolean);
  const W=220,H=120;let tm='<svg width='+W+' height='+H+'><rect width='+(W*.6)+' height='+H+' fill="'+c.hex+'"/>'+(r.ground?'<rect x='+(W*.6)+' width='+(W*.4)+' height='+(H*.75)+' fill="'+r.ground.hex+'"/>':'');
  parts.forEach((o,i)=>tm+='<rect x='+(W*.6+i*W*.4/parts.length)+' y='+(H*.75)+' width='+(W*.4/parts.length)+' height='+(H*.25)+' fill="'+o.hex+'"/>');tm+='</svg>';
  h3+='<div><h3>'+v.t+'<small>'+k+' · RYB '+v.d.map(d=>(d>0?'+':'')+d+'°').join(' ')+'</small></h3>'+strip([c,...r.parts.map(x=>x.c),r.ground],{sm:true})+tm+'<div class=k>'+r.parts.map(x=>'hue miss '+Math.round(x.err||0)+'°').join(', ')+'</div></div>'});
 document.getElementById('s3').innerHTML=h3+'</div>';
 // 4 chart kit
 const kit=chartKit(c,DB),st=seriesStats(kit.series),ss=seriesStats(kit.soft),hand=HAND.series.map(by),hs=seriesStats(hand);
 const cvdRows=l=>['deutan','protan','tritan'].map(t=>'<div><span class=lab>'+t+'</span>'+l.map(o=>'<span style="display:inline-block;width:74px;height:14px;background:'+cvdHex(o.hex,t)+'"></span>').join('')+'</div>').join('');
 const statT=s=>'n '+s.n+' · min pair ΔOk '+f3(s.normal)+' · colorblind-safe min (deutan/protan) '+(s.safe<0.04?'<b class=no>'+f3(s.safe)+'</b>':f3(s.safe))+' · tritan '+f3(s.tritan)+' · L '+s.Lr.map(x=>x.toFixed(2)).join('–')+' · C '+s.Cr.map(x=>x.toFixed(2)).join('–');
 const weak=[];for(let i=0;i<hand.length;i++)for(let j=i+1;j<hand.length;j++){const d=dSafeObj(hand[i],hand[j]);if(d<0.04)weak.push(hand[i].nameHans+'/'+hand[j].nameHans+' '+d.toFixed(3))}
 const gr=kit.grays,bg=gr[0].c.hex,grid=gr[1].c.hex,txt=gr[4].c.hex;
 const rcode='# generated from '+c.nameHans+' '+c.hex+'\\nCOLOR_BASE <- "'+pickDark(c,kit).hex+'"\\nCOLOR_REFERENCE <- "'+kit.ref.hex+'"\\nPALETTE_SERIES <- c('+kit.series.map(o=>'"'+o.hex+'"').join(', ')+')\\n'+
  kit.ramps.map((r,i)=>'GRADIENT_'+(i+1)+' <- c('+r.map(x=>x.c?'"'+x.c.hex+'"':'NA').join(', ')+')  # '+kit.series[i].nameHans).join('\\n')+'\\nPALETTE_DIVERGENT <- c('+kit.div.list.map(o=>'"'+o.hex+'"').join(', ')+')\\nGRAYS <- c('+gr.map(x=>x.role.split(' ')[0]+' = "'+x.c.hex+'"').join(', ')+')';
 document.getElementById('s4').innerHTML=
 '<div class=panel><h3>系列 · categorical series<small>anchor first, then greedily the color farthest from all chosen under normal + deutan + protan vision, with a hue-diversity bonus; L 0.42–0.70, chroma near the anchor\\'s</small></h3>'+strip(kit.series,{sub:''}).replace(/<span>/g,'<span>')+cvdRows(kit.series)+'<div class=k>'+statT(st)+'</div>'+
 '<h3>Reference: your hand-built r-plot-style PALETTE_SERIES<small>all 9 colors are from this set</small></h3>'+strip(hand,{sub:''})+cvdRows(hand)+'<div class=k>'+statT(hs)+'</div><div class=k>Pairs a deutan/protan reader can barely tell apart (< 0.04): '+weak.join('; ')+'</div>'+
 '<h3>烟雨 · soft series<small>same algorithm, L 0.66–0.86, chroma 0.03–0.09: for fills, large areas, backgrounds behind labels</small></h3>'+strip(kit.soft,{sub:''})+'<div class=k>'+statT(ss)+'</div></div>'+
 '<div class=panel><div class=row><div><h3>grouped bars</h3>'+bars(kit.series.slice(0,5).map(o=>o.hex),bg,grid,txt)+'</div><div><h3>lines</h3>'+lines(kit.series.slice(0,6).map(o=>o.hex),bg,grid)+'</div><div><h3>single highlight (base + reference gray)</h3>'+highlight(c.hex,kit.ref.hex,bg)+'</div><div><h3>soft fills</h3>'+bars(kit.soft.slice(0,5).map(o=>o.hex),bg,grid,txt)+'</div></div></div>'+
 '<div class=panel><h3>Sequential ramps (first 4 series)<small>5 steps, L 0.92 → 0.32; dose / titration</small></h3>'+kit.ramps.map(r=>strip(r.map(x=>x.c),{sm:true,sub:''})).join('')+
 '<h3>Diverging<small>anchor ramp + light neutral + ramp of the series color most distinct for deutan readers ('+kit.div.partner.nameHans+')</small></h3>'+strip(kit.div.list,{sm:true,sub:''})+'<div class=row style="margin-top:6px"><div>'+heat(kit.div.list.map(o=>o.hex))+'</div><div>'+heat(kit.ramps[0].map(x=>x.c).filter(Boolean).map(o=>o.hex).reverse())+'</div></div>'+
 '<h3>Grays<small>tinted toward the anchor; data vs non-data roles</small></h3>'+strip(gr.map(x=>x.c),{sm:true,sub:''})+'<div class=k>'+gr.map(x=>x.role+(x.err>0.03?' <b class=no>Δ'+x.err.toFixed(2)+'</b>':'')).join(' · ')+'</div>'+
 '<h3>Export · R tokens (theme.R format)</h3><textarea readonly>'+rcode+'</textarea></div>';
 // 5 ppt
 const slots=pptTheme(kit,c),S=Object.fromEntries(slots.map(s=>[s[0],s[2].hex]));
 const slide='<div class=slide style="background:'+S.lt1+'"><div style="position:absolute;left:0;top:0;width:100%;height:46px;background:'+S.dk2+'"></div><div style="position:absolute;left:22px;top:10px;color:'+S.lt1+';font:600 18px system-ui">Quarterly readout</div>'+
  '<div style="position:absolute;left:22px;top:62px;color:'+S.dk1+';font:12px system-ui;width:180px;line-height:1.7">• Series use accent 1–6<br>• Body text is dk1<br>• Title band is dk2<br>• <u style="color:'+S.hlink+'">hyperlink</u></div>'+
  '<div style="position:absolute;left:210px;top:58px">'+bars(['accent1','accent2','accent3','accent4','accent5','accent6'].map(k=>S[k]),S.lt1,S.lt2,S.dk1,250,150)+'</div>'+
  '<div style="position:absolute;left:22px;bottom:14px;width:170px;height:46px;background:'+S.lt2+'"></div><div style="position:absolute;left:30px;bottom:26px;color:'+S.dk1+';font:11px system-ui">callout on light 2</div></div>';
 document.getElementById('s5').innerHTML='<div class=row><div>'+slide+'</div><div><table><tr><th>slot</th><th>role</th><th>color</th><th>vs lt1</th></tr>'+slots.map(([k,r,o])=>'<tr><td>'+k+'</td><td>'+r+'</td><td><span style="display:inline-block;width:14px;height:14px;background:'+o.hex+';vertical-align:middle"></span> '+o.nameHans+' '+o.hex+'</td><td>'+pass(contrast(o.hex,S.lt1),k.startsWith('accent')?3:4.5)+'</td></tr>').join('')+'</table></div></div>'+
  '<h3>Export · theme XML (paste into ppt/theme/theme1.xml)</h3><textarea readonly>'+pptXml(slots,c.nameHans).replace(/</g,'&lt;')+'</textarea>';
 // 6 ui
 const u=uiKitFull(c,DB),A=u.accents;
 const app='<div class=app style="background:'+u.bg.hex+';color:'+u.text.hex+'"><div style="background:'+u.primary.hex+';color:'+u.onP.hex+';padding:10px 14px;font-weight:600">App name<span style="float:right;font-weight:400;font-size:12px">Docs · Settings</span></div>'+
  '<div style="display:flex"><div style="width:130px;background:'+u.surface.hex+';padding:10px;font-size:12px;line-height:2"><div style="color:'+u.primaryStrong.hex+';font-weight:600">▸ Overview</div><div>Experiments</div><div>Plates</div><div style="color:'+u.muted.hex+'">Archive</div></div>'+
  '<div style="flex:1;padding:12px"><div style="font-size:16px;font-weight:600;margin-bottom:6px">Overview '+(A[0]?'<span class=chip2 style="background:'+A[0].hex+';color:'+fc(A[0])+'">New</span>':'')+'</div>'+
  '<div style="color:'+u.muted.hex+';font-size:12px;margin-bottom:10px">Secondary text uses the muted gray.</div>'+
  '<span class=btn style="background:'+u.primaryStrong.hex+';color:#fff">Primary</span><span class=btn style="background:'+u.container.hex+';color:'+u.text.hex+'">Tonal</span><span class=btn style="border:1px solid '+u.secondary.hex+';color:'+u.secondary.hex+'">Secondary</span>'+
  '<div style="margin-top:10px;border:1px solid '+u.border.hex+';background:#fff;padding:8px;border-radius:6px"><span class=chip2 style="background:'+u.tertiary.hex+';color:'+fc(u.tertiary)+'">tertiary tag</span><span class=chip2 style="background:'+u.secondary.hex+';color:'+fc(u.secondary)+'">secondary tag</span>'+(A[1]?'<span class=chip2 style="background:'+A[1].hex+';color:'+fc(A[1])+'">accent 2</span>':'')+'</div>'+
  u.semantic.filter(s=>s[1]).map(([k,o])=>'<div style="margin-top:6px;padding:5px 8px;border-left:4px solid '+o.hex+';background:'+u.surface.hex+';font-size:12px">'+k+': message text</div>').join('')+'</div></div></div>';
 const roles=[['primary',u.primary,u.onP,4.5],['primary (button bg w/ white)',u.primaryStrong,WHITE,4.5],['primary container',u.container,u.text,4.5],['secondary',u.secondary,u.bg,3],['tertiary',u.tertiary,u.bg,3],...A.map((o,i)=>['accent '+(i+1),o,u.bg,3]),['background',u.bg,u.text,4.5],['surface',u.surface,u.text,4.5],['border',u.border,u.bg,0],['muted text',u.muted,u.bg,4.5],['text',u.text,u.bg,4.5],...u.semantic.map(([k,o,n])=>[k+(n?' ('+n+')':''),o,u.bg,3])];
 const css=':root {\\n'+roles.filter(r=>r[1]).map(r=>'  --'+r[0].split(' (')[0].replace(/ /g,'-')+': '+r[1].hex+';  /* '+r[1].nameHans+' */').join('\\n')+'\\n}';
 document.getElementById('s6').innerHTML='<div class=row><div>'+app+'</div><div><table><tr><th>role</th><th>color</th><th>contrast</th></tr>'+roles.map(([k,o,on,t])=>'<tr><td>'+k+'</td><td>'+(o?'<span style="display:inline-block;width:14px;height:14px;background:'+o.hex+';vertical-align:middle"></span> '+o.nameHans+' '+o.hex:'<span class=no>none in set</span>')+'</td><td>'+(o&&t?pass(contrast(o.hex,on.hex),t)+' vs '+(on.nameHans):'')+'</td></tr>').join('')+'</table></div></div><h3>Export · CSS variables</h3><textarea readonly>'+css+'</textarea>';
 document.querySelectorAll('[data-h]').forEach(e=>e.onclick=()=>{anchor=by(e.dataset.h)||anchor;render();window.scrollTo(0,0)});
}
const q=document.getElementById('q');document.getElementById('dl').innerHTML=DB.map(c=>'<option value="'+c.nameHans+'">').join('');
q.onchange=()=>{const v=q.value.trim();const f=DB.find(c=>c.nameHans===v||c.nameHant===v||c.nameJa===v||c.hex.toLowerCase()===v.toLowerCase());if(f){anchor=f;render()}};
document.getElementById('rnd').onclick=()=>{anchor=DB[Math.floor(Math.random()*DB.length)];render()};
document.getElementById('hand').onclick=()=>{anchor=by('#3271AE');render()};
render();
</script></html>`;
fs.mkdirSync("mockups", { recursive: true });
fs.writeFileSync("mockups/kits.html", html);
console.log("wrote mockups/kits.html", (html.length / 1024).toFixed(0) + " KB");
