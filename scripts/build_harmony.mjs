// Usage (repo root): node scripts/build_harmony.mjs -> mockups/harmony.html (self-contained)
// Prototype only: classic harmonies on the painter's (RYB) wheel, snapped to the set. Engine untouched.
import fs from "node:fs";
const strip = (s) => s.replace(/^import .*$/gm, "").replace(/^export (const|function) /gm, "$1 ");
const math = strip(fs.readFileSync("js/color-math.js", "utf8"));
const engine = strip(fs.readFileSync("js/palette-engine.js", "utf8"));
const db = fs.readFileSync("colors_db.js", "utf8");

const html = `<!doctype html><meta charset="utf-8"><title>Harmony mockup</title>
<style>
body{font:13px system-ui;margin:16px;background:#f6f4ef;color:#222}
header{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
input,button{font:inherit;padding:4px 8px}
.anc{margin:0 0 34px}.anc>h2{font-size:15px;margin:0 0 8px}
.sec{margin:12px 0}.t{font-weight:600;margin:0 0 4px}.t span{font-weight:400;color:#666;margin-left:6px}
.cols{display:flex;gap:2px}.col{display:flex;flex-direction:column;gap:2px}
.col small{color:#777;text-align:center;font-size:10px}
.s{width:104px;height:58px;padding:4px;font-size:11px;box-sizing:border-box;display:flex;flex-direction:column;justify-content:space-between;cursor:pointer}
.s.a{outline:3px solid #000;outline-offset:-3px}.e{width:104px;height:58px}
.g{display:grid;grid-template-columns:repeat(3,104px);gap:2px}
.grid2{display:grid;grid-template-columns:repeat(2,auto);gap:30px;justify-content:start}
</style>
<header><b>Anchors</b><input id=q placeholder="name(s), comma sep"><button id=go>show</button><button id=rnd>random 4</button><span style="color:#666">RYB angles; columns = hues, rows = light / base / dark. Click a swatch to re-anchor.</span></header>
<div id=out></div>
<script>
${db}
${math}
${engine}
const DB=window.colorsDatabase;
const rybOf=o=>ryb(o.hex);
const sw=(x,a)=>x?'<div class="s'+(x.hex===a.hex?' a':'')+'" data-h="'+x.hex+'" style="background:'+x.hex+';color:'+x.fontColor+'"><span>'+x.nameHans+'</span><span>'+x.hex+'</span></div>':'<div class=e></div>';

/* snap a target (RYB hue, OKLab L, C) to the set, distinct from used */
function snap(th,L,C,used,pool){
  let best=null,bs=1e9;
  for(const o of pool){
    const p=oklab(o.hex); if(p.C<NEUTRAL_C) continue;
    const hd=hueDiff(rybOf(o),th); if(hd>hueTol(p.C)+10) continue;
    if(!used.every(u=>u.hex!==o.hex&&dOk(p,oklab(u.hex))>=MIN_SEP)) continue;
    const s=hd/45+Math.abs(p.L-L)*2.5+Math.abs(p.C-C)*4;
    if(s<bs){bs=s;best=o}
  }
  return best;
}
/* rows: light / base / dark for one hue column; anchor column uses the anchor as base */
function column(c,off,rows,used,pool){
  const a=oklab(c.hex), r0=rybOf(c), th=(r0+off+360)%360, isA=off===0;
  const Cb=isA?a.C:clamp(Math.max(a.C,0.07),0.07,0.15), Lb=clamp(a.L,0.45,0.75);
  const spec={light:[clamp(Lb+0.2,0,0.93),Cb*0.55],base:[Lb,Cb],dark:[Lb-0.2,Cb*0.9]};
  const out={};
  for(const r of rows){
    if(r==='base'&&isA){out.base=c;continue}
    const [L,C]=spec[r]; const x=snap(th,L,C,[...used,...Object.values(out).filter(Boolean)],pool);
    out[r]=x; if(x) used.push(x);
  }
  return out;
}
/* scheme = [{off, rows}] */
const SCHEMES={
  analogous:{t:'Analogous',s:'±30°, ±60°; light/dark on the ±30° pair (9)',cols:[{off:-60,rows:['base']},{off:-30,rows:['light','base','dark']},{off:0,rows:['base']},{off:30,rows:['light','base','dark']},{off:60,rows:['base']}]},
  split:{t:'Split-complementary',s:'0°, 180°±30°; 3 steps each (9)',cols:[{off:0,rows:['light','base','dark']},{off:150,rows:['light','base','dark']},{off:210,rows:['light','base','dark']}]},
  triadic:{t:'Triadic',s:'0°, 120°, 240°; 3 steps each (9)',cols:[{off:0,rows:['light','base','dark']},{off:120,rows:['light','base','dark']},{off:240,rows:['light','base','dark']}]},
  tetradic:{t:'Tetradic (rectangle)',s:'0°, 60°, 180°, 240°; light + base, plus anchor dark (9)',cols:[{off:0,rows:['light','base','dark']},{off:60,rows:['light','base']},{off:180,rows:['light','base']},{off:240,rows:['light','base']}]},
};
function build(key,c){
  const used=[c], pool=DB.filter(o=>o.hex!==c.hex), S=SCHEMES[key];
  const cols=S.cols.map(k=>({k,v:column(c,k.off,k.rows,used,pool)}));
  const all=cols.flatMap(x=>Object.values(x.v)).filter(Boolean);
  return '<div class=sec><div class=t>'+S.t+'<span>'+S.s+' · '+all.length+' colors</span></div><div class=cols>'+cols.map(({k,v})=>'<div class=col><small>'+(k.off>0?'+':'')+k.off+'°</small>'+['light','base','dark'].map(r=>sw(v[r],c)).join('')+'</div>').join('')+'</div></div>';
}
function current(c){
  const m=calculatePalette('misty',c,DB), x=calculatePalette('complementary',c,DB);
  const g=l=>'<div class=g>'+l.map(y=>sw(y,c)).join('')+'</div>';
  return '<div class=sec><div class=t>Current engine, for comparison<span>block order a..i</span></div><div class=grid2><div><small>烟雨 misty (40° x 8)</small>'+g(m)+'</div><div><small>交错 complementary</small>'+g(x)+'</div></div></div>';
}
let anchors=['珊瑚赫','青冥','柘黄','翠微'].map(n=>DB.find(c=>c.nameHans===n)).filter(Boolean);
function render(){
  document.getElementById('out').innerHTML=anchors.map(c=>{const p=oklab(c.hex);
    return '<div class=anc><h2>'+c.nameHans+' '+c.hex+' <small style="font-weight:400;color:#666">L='+p.L.toFixed(2)+' C='+p.C.toFixed(3)+' RYB='+Math.round(rybOf(c))+'°</small></h2>'+Object.keys(SCHEMES).map(k=>build(k,c)).join('')+current(c)+'</div>'}).join('');
  document.querySelectorAll('.s').forEach(e=>e.onclick=()=>{const f=DB.find(x=>x.hex===e.dataset.h);if(f){anchors=[f];render()}});
}
document.getElementById('go').onclick=()=>{const f=document.getElementById('q').value.split(/[,，\\s]+/).map(n=>DB.find(c=>c.nameHans===n||c.hex.toLowerCase()===n.toLowerCase())).filter(Boolean);if(f.length){anchors=f;render()}};
document.getElementById('rnd').onclick=()=>{anchors=[0,1,2,3].map(()=>DB[Math.floor(Math.random()*DB.length)]);render()};
render();
</script>`;
fs.writeFileSync("mockups/harmony.html", html);
console.log("mockups/harmony.html", html.length);
