// Usage (repo root): node --no-warnings scripts/powerpoint/build_palette_images_preview.mjs -> powerpoint/palette_images.html
// Legend for the palette PNGs (powerpoint/*.png): same grids at the same size; hover a cell for its name and hex.
import fs from "node:fs";
const sets = [
	["10×6 PPT set (46×50 cells, row = step 1…6, column = base color)", JSON.parse(fs.readFileSync("powerpoint/swatch-10x6.json", "utf8")), 10, 6, 46, 50],
];
const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>Palette images legend</title><style>
body{font:13px/1.4 system-ui,"PingFang SC",sans-serif;margin:0;padding:16px 24px 50px;background:#f5f2ea}h2{font-size:14px;margin:22px 0 6px}h3{font-size:12px;margin:14px 0 4px;color:#555}
.g{display:grid;width:460px;border:1px solid #0002}.g i{display:block}#t{position:fixed;right:16px;top:12px;background:#222;color:#fff;padding:6px 10px;font-size:13px;min-width:170px}
</style><div id=t>hover a cell</div>
${sets.map(([title, groups, c, r, w, h]) => `<h2>${title}</h2>${groups.map((g) => `<h3>${g.list}</h3><div class=g style="grid-template-columns:repeat(${c},${w}px)">${g.items.map((o) => `<i data-n="${o.name} ${o.hex}" style="height:${h}px;background:${o.hex}"></i>`).join("")}${"<i style=\"height:" + h + "px;background:#fff\"></i>".repeat(c * r - g.items.length)}</div>`).join("")}`).join("")}
<script>document.addEventListener('mouseover',e=>{if(e.target.dataset.n)t.textContent=e.target.dataset.n});document.addEventListener('click',e=>{const n=e.target.dataset.n;if(n&&navigator.clipboard)navigator.clipboard.writeText(n.split(' ').pop())})</script></html>`;
fs.writeFileSync("powerpoint/palette_images.html", html);
console.log("wrote powerpoint/palette_images.html", (html.length / 1024).toFixed(0) + " KB");
