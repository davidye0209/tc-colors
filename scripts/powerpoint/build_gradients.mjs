// Usage (repo root): node --no-warnings scripts/powerpoint/build_gradients.mjs
// 10 base colors x 6-step gradients, every step a color from the set. Base sits at step 4 (like r-plot-style gradients);
// steps 1-3 lighter (tints for text-box backgrounds), steps 5-6 darker. Writes powerpoint/gradients.html,
// powerpoint/swatch-10x6.json (input for the swift scripts) and powerpoint/swatch-10x6.csv.
import fs from "node:fs";
import vm from "node:vm";
import { oklab, dOk, fromLCh } from "../../js/color-math.js";
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync("colors_db.js", "utf8"), ctx);
const DB = ctx.window.colorsDatabase;
const by = (h) => DB.find((x) => x.hex.toUpperCase() === h.toUpperCase());
const K = (o) => oklab(o.hex);

const BASES = ["#1E2732", "#6A5B6D", "#91828F", "#C12C1F", "#BA5140", "#EA5514", "#C67915", "#4C8045", "#3D8E86", "#3271AE"]; // 瑾瑜 鸦雏 迷楼灰 珊瑚赫 纁黄 黄丹 柘黄 翠微 铜青 青冥
const L_TOP = 0.95, GAP = 0.03;
const CHROMA_LIGHT = [0.3, 0.55, 0.85]; // chroma fraction at steps 1-3 (tints keep some color but fade)
const CHROMA_DARK = [0.9, 0.75];        // steps 5-6
const used = new Set();

function ramp(hex) {
	const b = by(hex), p = K(b);
	const dark = Math.max(0.16, p.L * 0.45);
	const target = [];
	for (let i = 0; i < 3; i++) target.push([L_TOP + (p.L - L_TOP) * (i / 3), p.C * CHROMA_LIGHT[i]]);
	target.push([p.L, p.C]);
	target.push([p.L - (p.L - dark) * 0.5, p.C * CHROMA_DARK[0]], [dark, p.C * CHROMA_DARK[1]]);
	const out = new Array(6).fill(null), err = new Array(6).fill(0);
	out[3] = b; used.add(b.hex);
	const take = (i, prev, dir) => {
		const t = fromLCh(target[i][0], target[i][1], p.h);
		const c = DB.filter((o) => !used.has(o.hex) && dir * (K(o).L - K(prev).L) >= GAP).sort((a, c2) => dOk(K(a), t) - dOk(K(c2), t))[0];
		out[i] = c; err[i] = dOk(K(c), t); used.add(c.hex);
	};
	for (let i = 2; i >= 0; i--) take(i, out[i + 1], 1);
	for (let i = 4; i < 6; i++) take(i, out[i - 1], -1);
	return { out, err };
}
const cols = BASES.map(ramp);
cols.forEach(({ out, err }, c) => console.log(by(BASES[c]).nameHans, out.map((o, i) => o.hex + " " + o.nameHans + (err[i] ? " (" + err[i].toFixed(3) + ")" : "")).join(" | ")));
const allErr = cols.flatMap((c) => c.err.filter(Boolean));
const stepsOf = (c) => c.out.slice(1).map((o, i) => K(c.out[i]).L - K(o).L);
console.log("snap error: mean", (allErr.reduce((a, b) => a + b, 0) / allErr.length).toFixed(3), "max", Math.max(...allErr).toFixed(3));
console.log("L step spread per column (min/max):", cols.map((c) => { const s = stepsOf(c); return Math.min(...s).toFixed(2) + "/" + Math.max(...s).toFixed(2); }).join("  "));

const ink = (o) => (K(o).L > 0.62 ? "#1E2732" : "#FFFFFF");
const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>10 x 6 gradients</title><style>
body{font:13px/1.4 system-ui,"PingFang SC",sans-serif;margin:0;padding:16px 24px 50px;background:#f5f2ea;color:#222}
.g{display:grid;grid-template-columns:repeat(10,96px);gap:0;width:max-content;border:1px solid #0002}
.g i{display:block;height:64px;padding:4px;font-style:normal;font-size:11px;line-height:1.25;box-sizing:border-box}.g i small{display:block;opacity:.8;font-size:9px}.g i.b{box-shadow:inset 0 0 0 2px #fff8}
.k{color:#666;font-size:12px}
</style><h1 style="font-size:16px">10 × 6 gradients <span class=k>columns = base colors; rows = step 1 (lightest) … 6 (darkest); step 4 (outlined) = the base color; every cell is a color from the set</span></h1>
<div class=g>${[0, 1, 2, 3, 4, 5].map((r) => cols.map((c) => { const o = c.out[r]; return `<i class="${r === 3 ? "b" : ""}" style="background:${o.hex};color:${ink(o)}">${o.nameHans}<small>${o.hex}${o.source === "wada" ? " 和田" : ""}</small></i>`; }).join("")).join("")}</div></html>`;
fs.mkdirSync("powerpoint", { recursive: true });
fs.writeFileSync("powerpoint/gradients.html", html);
// row-major so the color list reads step 1 of all columns, then step 2, ...
const items = [0, 1, 2, 3, 4, 5].flatMap((r) => cols.map((c, ci) => ({ name: `${r + 1}.${ci + 1} ${c.out[r].nameHans}`, hex: c.out[r].hex })));
fs.writeFileSync("powerpoint/swatch-10x6.json", JSON.stringify([{ list: "中日传统色 PPT 10x6", items }]));
fs.writeFileSync("powerpoint/swatch-10x6.csv", "step,column,name,hex\n" + [0, 1, 2, 3, 4, 5].flatMap((r) => cols.map((c, ci) => `${r + 1},${ci + 1},${c.out[r].nameHans},${c.out[r].hex}`)).join("\n") + "\n");
console.log("wrote powerpoint/gradients.html, swatch-10x6.json, swatch-10x6.csv,", items.length, "colors");
