// Usage (repo root): node scripts/archive/build_mockup.mjs  ->  mockups/palettes.html (self-contained, gitignored)
// Shows legacy vs current engine palettes for any anchor, plus Wada combos. Re-run after editing js/palette-engine.js.
import fs from "node:fs";
import { execSync } from "node:child_process";

const strip = (s) => s.replace(/^import .*$/gm, "").replace(/^export (const|function) /gm, "$1 ");
const math = strip(fs.readFileSync("js/color-math.js", "utf8"));
const engine = strip(fs.readFileSync("js/palette-engine.js", "utf8"));
const db = fs.readFileSync("colors_db.js", "utf8");
const app = fs.readFileSync("js/app.js", "utf8");
const terms = app.match(/export const CHRONO_TERMS = (\[[\s\S]*?\n\]);/)[1];
const legacy = strip(execSync("git show main:js/palettes.js", { encoding: "utf8" }).split("\n// Renders all 6")[0]).replace("function calculatePaletteColors", "function legacyPalette");
const titles = app.match(/export const paletteTypes = (\{[\s\S]*?\n\});/)[1];

const html = `<!doctype html><meta charset="utf-8"><title>Palette mockup</title>
<style>
body{font:13px system-ui;margin:16px;background:#f6f4ef;color:#222}
header{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin-bottom:12px}
input,select,button{font:inherit;padding:4px 8px}
.row{margin:10px 0}.t{font-weight:600;margin:4px 0}.t span{font-weight:400;color:#666;margin-left:6px}
.pair{display:grid;grid-template-columns:1fr 1fr;gap:14px}
.g{display:grid;grid-template-columns:repeat(3,1fr);gap:2px;width:100%;max-width:330px}
.s{height:62px;padding:4px;font-size:11px;cursor:pointer;display:flex;flex-direction:column;justify-content:space-between;box-sizing:border-box}
.s.a{outline:3px solid #000;outline-offset:-3px}.lab{font-weight:600;margin-bottom:4px;color:#555}
.cb{display:flex;margin:4px 0}.cb div{width:70px;height:42px;font-size:10px;padding:2px;box-sizing:border-box}
</style>
<header><b>Anchor</b><input id=q placeholder="name / hex" list=dl><datalist id=dl></datalist>
<select id=src><option value=all>all</option><option value=old>old only</option><option value=wada>Wada only</option></select>
<button id=rnd>random</button><span id=info></span></header>
<div id=out></div>
<script>
${db}
const CHRONO_TERMS=${terms};
const paletteTypes=${titles};
${math}
${engine}
const state={colorsDb:window.colorsDatabase.filter(c=>c.source!=='wada')};
${legacy}
const DB=window.colorsDatabase, termIdx=n=>CHRONO_TERMS.findIndex(t=>t.name===n);
let anchor=DB[0];
const byL=l=>[...l].sort((a,b)=>oklab(b.hex).L-oklab(a.hex).L);
const grid=(l,c)=>'<div class=g>'+byL(l).map(x=>'<div class="s'+(x.hex===c.hex?' a':'')+'" data-h="'+x.hex+'" style="background:'+x.hex+';color:'+x.fontColor+'"><span>'+x.nameHans+'</span><span>'+x.hex+(x.source==='wada'?' ·和':'')+'</span></div>').join('')+'</div>';
function render(){
  const c=anchor,isOld=c.source!=='wada';
  document.getElementById('info').textContent=c.nameHans+' '+c.hex+' L='+oklab(c.hex).L.toFixed(2)+' C='+oklab(c.hex).C.toFixed(3)+' h='+Math.round(oklab(c.hex).h)+' hue='+c.hue+(c.dupOf?' dupOf='+c.dupOf:'');
  let h='';
  for(const k of PALETTE_KEYS){
    const nw=calculatePalette(k,c,DB,termIdx);
    h+='<div class=row><div class=t>'+paletteTypes[k].title+'<span>'+paletteTypes[k].sub+' ('+k+')</span></div><div class=pair><div><div class=lab>new (OKLab)</div>'+grid(nw,c)+'</div><div><div class=lab>legacy</div>'+(isOld?grid(legacyPalette(k,c),c):'<i>legacy needs an old anchor</i>')+'</div></div></div>';
  }
  const cbs=getWadaCombos(c,DB,window.wadaCombos);
  if(cbs.length)h+='<div class=row><div class=t>Wada combos<span>'+cbs.length+'</span></div>'+cbs.map(cb=>'<div class=cb>'+cb.colors.map(x=>'<div style="background:'+x.hex+';color:'+x.fontColor+'">'+x.nameHans+'</div>').join('')+'<small style="margin-left:6px">#'+cb.id+'</small></div>').join('')+'</div>';
  document.getElementById('out').innerHTML=h;
  document.querySelectorAll('.s').forEach(e=>e.onclick=()=>{anchor=DB.find(x=>x.hex===e.dataset.h)||anchor;render()});
}
const q=document.getElementById('q'),src=document.getElementById('src');
const pool=()=>DB.filter(c=>src.value==='all'||(src.value==='wada')===(c.source==='wada'));
document.getElementById('dl').innerHTML=DB.map(c=>'<option value="'+c.nameHans+'">').join('');
q.onchange=()=>{const v=q.value.trim().toLowerCase();const f=DB.find(c=>c.nameHans===q.value||c.nameHant===q.value||c.hex.toLowerCase()===v);if(f){anchor=f;render()}};
document.getElementById('rnd').onclick=()=>{const p=pool();anchor=p[Math.floor(Math.random()*p.length)];render()};
render();
</script>`;
fs.writeFileSync("mockups/palettes.html", html);
console.log("wrote mockups/palettes.html", (html.length / 1024).toFixed(0) + " KB");
