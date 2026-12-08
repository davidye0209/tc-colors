// Usage (repo root): node scripts/build_six.mjs  ->  mockups/six.html (self-contained, gitignored)
// Preview of the palette panel as the frontend should render it: js/palette-engine.js output in block order
// (no re-sorting), in the app's Mondrian geometry. Wada anchors get their Wada combos (4, then 2, then 3) in place of 烟雨.
import fs from "node:fs";

const strip = (s) => s.replace(/^import .*$/gm, "").replace(/^export (const|function) /gm, "$1 ");
const SRC = [strip(fs.readFileSync("js/color-math.js", "utf8")), strip(fs.readFileSync("js/palette-engine.js", "utf8"))].join("\n");
const db = fs.readFileSync("colors_db.js", "utf8");
const app = fs.readFileSync("js/app.js", "utf8");
const titles = app.match(/export const paletteTypes = (\{[\s\S]*?\n\});/)[1];

const DESC = {
	classy: "Subtle variations: lighter row on top, the anchor with same-lightness muted / vivid neighbors in the middle, darker row at the bottom.",
	five: "Chart series: 8 colorblind-safe series colors, largest block = series 1 (the anchor), plus a reference gray in the smallest block.",
	dilution: "9-step ramp, light to dark in reading order: diluted toward paper above the anchor, chroma kept below it.",
	misty: "Muted hue wheel at the anchor's lightness, 40° apart, in wheel order.",
	spot: "Web UI kit: background (largest), surface, primary, container, secondary, muted text, text, tertiary, accent (smallest).",
	complementary: "Diverging scale in reading order: anchor ramp dark → light, light neutral middle, painter's-complement ramp light → dark.",
};

const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>Palette panel preview</title>
<style>
*{box-sizing:border-box}body{font:13px/1.5 system-ui,"PingFang SC",sans-serif;margin:0;background:#f5f2ea;color:#222}
header{position:sticky;top:0;z-index:9;background:#f5f2ea;border-bottom:1px solid #d8d2c4;padding:8px 20px;display:flex;gap:10px;align-items:center;flex-wrap:wrap}
header h1{font-size:16px;margin:0 8px 0 0}input,button{font:inherit;padding:3px 8px}#chip{width:22px;height:22px;display:inline-block;border:1px solid #0003}
main{padding:12px 20px 60px;display:grid;grid-template-columns:repeat(auto-fill,minmax(190px,1fr));gap:18px;max-width:1300px}
.pal h3{margin:0;font-size:15px}.pal h3 span{font-size:11px;color:#777;font-weight:400;margin-left:4px}.pal p{font-size:11px;color:#555;margin:2px 0 6px;min-height:48px}
.bm{position:relative;background:#111;width:170px;height:400px}
.bk{position:absolute;overflow:hidden;font-size:12px;padding:4px;writing-mode:vertical-rl;text-orientation:upright;cursor:pointer}
.bk.anc{box-shadow:inset 4px 0 0 #a21c16}
.wada{grid-column:1/-1}.cbg{margin:6px 0 10px}.cbg b{font-size:12px}.cb{display:inline-flex;margin:3px 10px 3px 0;vertical-align:top}
.cb div{width:58px;height:40px;font-size:11px;padding:2px 3px;cursor:pointer}.k{color:#777;font-size:11px}
</style>
<header><h1>配盘 preview</h1><span id=chip></span><b id=an></b><input id=q list=dl placeholder="名 / hex" size=10><datalist id=dl></datalist>
<button id=rnd>随机</button><button id=rw>随机和田</button><span class=k id=info></span></header>
<main id=out></main>
<script>
${db}
${SRC}
const paletteTypes=${titles};
const DESC=${JSON.stringify(DESC)};
const DB=window.colorsDatabase;const by=h=>DB.find(o=>o.hex===h);
let anchor=by('#3271AE');
const GEO={a:[0,0,61.8,14.8],b:[61.8,0,38.2,38.3],c:[0,14.8,61.8,46.9],d:[61.8,38.3,38.2,23.4],f:[0,61.7,38.2,23.5],e:[38.2,61.7,61.8,23.5],h:[0,85.2,38.2,14.8],g:[38.2,85.2,23.6,14.8],i:[61.8,85.2,38.2,14.8]};
const fc=o=>o.fontColor||'#fff';
const mond=list=>'<div class=bm>'+list.slice(0,9).map((o,i)=>{const g=GEO['abcdefghi'[i]];return '<div class="bk'+(o.hex===anchor.hex?' anc':'')+'" data-h="'+o.hex+'" title="'+o.nameHans+' '+o.hex+'" style="left:'+(g[0]+.3)+'%;top:'+(g[1]+.15)+'%;width:'+(g[2]-.6)+'%;height:'+(g[3]-.3)+'%;background:'+o.hex+';color:'+fc(o)+'">'+o.nameHans+'</div>'}).join('')+'</div>';
function render(){const c=anchor,p=oklab(c.hex),isW=c.source==='wada';
 document.getElementById('chip').style.background=c.hex;document.getElementById('an').textContent=c.nameHans+(c.nameJa?' ('+c.nameJa+' '+c.readingJa+')':'');
 document.getElementById('info').textContent=c.hex+' · OKLCH L '+p.L.toFixed(2)+' C '+p.C.toFixed(3)+' h '+Math.round(p.h)+(isW?' · 和田 #'+c.wadaNum:'');
 const keys=Object.keys(paletteTypes).filter(k=>!(isW&&k==='misty'));
 let h=keys.map(k=>'<div class=pal><h3>'+paletteTypes[k].title+'<span>'+paletteTypes[k].sub+'</span></h3><p>'+DESC[k]+'</p>'+mond(calculatePalette(k,c,DB))+'</div>').join('');
 if(isW){const cbs=getWadaCombos(c,DB,window.wadaCombos);
  h+='<div class="pal wada"><h3>和田配色<span>replaces 烟雨 for Wada colors · 4-color, then 2, then 3</span></h3>'+WADA_COMBO_ORDER.map(n=>{const l=cbs.filter(x=>x.size===n);return '<div class=cbg><b>'+n+' 色</b> <span class=k>'+l.length+'</span><br>'+(l.length?l.map(cb=>'<div class=cb title="#'+cb.id+'">'+cb.colors.map(o=>'<div data-h="'+o.hex+'" style="background:'+o.hex+';color:'+fc(o)+(o.hex===c.hex?';box-shadow:inset 0 -3px 0 #a21c16':'')+'">'+o.nameHans+'</div>').join('')+'</div>').join(''):'<span class=k>none</span>')+'</div>'}).join('')+'</div>';}
 document.getElementById('out').innerHTML=h;
 document.querySelectorAll('[data-h]').forEach(e=>e.onclick=()=>{anchor=by(e.dataset.h)||anchor;render()});}
const q=document.getElementById('q');document.getElementById('dl').innerHTML=DB.map(c=>'<option value="'+c.nameHans+'">').join('');
q.onchange=()=>{const v=q.value.trim();const f=DB.find(c=>c.nameHans===v||c.nameHant===v||c.nameJa===v||c.hex.toLowerCase()===v.toLowerCase());if(f){anchor=f;render()}};
document.getElementById('rnd').onclick=()=>{anchor=DB[Math.floor(Math.random()*DB.length)];render()};
document.getElementById('rw').onclick=()=>{const w=DB.filter(c=>c.source==='wada');anchor=w[Math.floor(Math.random()*w.length)];render()};
render();
</script></html>`;
fs.writeFileSync("mockups/six.html", html);
console.log("wrote mockups/six.html", (html.length / 1024).toFixed(0) + " KB");
