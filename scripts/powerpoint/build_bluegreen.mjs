// Usage (repo root): node --no-warnings scripts/powerpoint/build_bluegreen.mjs  ->  mockups/bluegreen.html (self-contained, gitignored)
// Blue and green options from the r-plot-style tokens, each shown on a white slide canvas next to the brand colors
// (鸦雏, 迷楼灰) and the warm accents: shape fill with white text, arrow, and a light-tint text box with dark text.
import fs from "node:fs";
import vm from "node:vm";
import { oklab, contrast } from "../../js/color-math.js";
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync("colors_db.js", "utf8"), ctx);
const DB = ctx.window.colorsDatabase;
const by = (h) => { const o = DB.find((x) => x.hex.toUpperCase() === h.toUpperCase()); if (!o) throw new Error("not in set " + h); return o; };

const BLUES = ["#3271AE", "#4994C4", "#106898", "#32788A", "#5AA4AE", "#7D929F", "#6B798E", "#003460"];
const GREENS = ["#4C8045", "#68945C", "#446A37", "#84A729", "#3D8E86", "#5DA39D", "#99BCAC"];
const FIX = { brand: "#6A5B6D", mauve: "#91828F", gold: "#C67915", red: "#C12C1F", orange: "#EA5514", ink: "#1E2732" };

function hsl(hex) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn; let h = 0, s = 0; if (d) { s = d / (1 - Math.abs(2 * l - 1)); h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h *= 60; if (h < 0) h += 360; } return [h, s, l]; }
function toHex(h, s, l) { const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2; const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x]; return "#" + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("").toUpperCase(); }
const tint = (hex) => { const [h, s, l] = hsl(hex); return toHex(h, s, l * 0.2 + 0.8); }; // PowerPoint "Lighter 80%"

function slide(blue, green) {
	const b = by(blue), g = by(green);
	const shape = (x, y, w, hex, label, txt = "#FFFFFF") => `<div class=sh style="left:${x}px;top:${y}px;width:${w}px;background:${hex};color:${txt}">${label}</div>`;
	return `<div class=slide>
${shape(14, 14, 100, FIX.brand, "鸦雏")}${shape(126, 14, 100, FIX.mauve, "迷楼灰", FIX.ink)}${shape(238, 14, 100, b.hex, b.nameHans)}
<svg class=ar viewBox="0 0 360 40"><defs><marker id="m${b.hex.slice(1)}${g.hex.slice(1)}" markerWidth="8" markerHeight="8" refX="6" refY="4" orient="auto"><path d="M0 0L8 4L0 8z" fill="${b.hex}"/></marker></defs><line x1="64" y1="20" x2="288" y2="20" stroke="${b.hex}" stroke-width="3" marker-end="url(#m${b.hex.slice(1)}${g.hex.slice(1)})"/></svg>
${shape(14, 92, 100, g.hex, g.nameHans)}${shape(126, 92, 100, FIX.gold, "柘黄")}
<div class=tb style="left:238px;top:92px;width:108px;background:${tint(b.hex)};color:${FIX.ink}">text on ${b.nameHans} tint</div>
<div class=tb style="left:14px;top:148px;width:164px;background:${tint(g.hex)};color:${FIX.ink}">text on ${g.nameHans} tint</div>
<div class=tb style="left:190px;top:148px;width:156px;background:${tint(FIX.brand)};color:${FIX.ink}">text on 鸦雏 tint</div></div>`;
}
const stat = (hex) => { const o = by(hex), p = oklab(hex); return `<b>${o.nameHans}</b> ${o.hex}${o.source === "wada" ? " (和田)" : ""}<br>L ${p.L.toFixed(2)} · C ${p.C.toFixed(3)} · white text ${contrast("#FFFFFF", hex).toFixed(1)}:1`; };
const group = (title, list, mk) => `<h2>${title}</h2><div class=grid>${list.map((h) => `<div class=cell>${mk(h)}<div class=st>${stat(h)}</div></div>`).join("")}</div>`;
const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>Blue / green options</title><style>
body{font:13px/1.45 system-ui,"PingFang SC",sans-serif;margin:0;padding:16px 24px 60px;background:#e9e6df;color:#222}h1{font-size:16px}h2{font-size:14px;margin:22px 0 8px}
.grid{display:flex;flex-wrap:wrap;gap:18px}.cell{width:360px}.st{font-size:11px;margin-top:4px}
.slide{position:relative;width:360px;height:203px;background:#fff;box-shadow:0 1px 4px #0003;overflow:hidden}
.sh{position:absolute;height:60px;display:flex;align-items:center;justify-content:center;font-size:14px}
.tb{position:absolute;height:46px;padding:6px 8px;box-sizing:border-box;font-size:11px}.ar{position:absolute;left:0;top:76px;width:360px;height:40px;pointer-events:none}
</style><h1>Blue and green options (r-plot-style tokens) on a white slide canvas</h1>
<p>Each slide: brand 鸦雏 and 迷楼灰, candidate blue (arrow, shape, tint box), 翠微-or-candidate green, 柘黄. Tint = PowerPoint "Lighter 80%".</p>
${group("Blue options (green fixed: 翠微)", BLUES, (h) => slide(h, "#4C8045"))}
${group("Green options (blue fixed: 青冥)", GREENS, (h) => slide("#3271AE", h))}
</html>`;
fs.writeFileSync("mockups/bluegreen.html", html);
console.log("wrote mockups/bluegreen.html", (html.length / 1024).toFixed(0) + " KB");
