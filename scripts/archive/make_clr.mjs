// Usage (repo root): node --no-warnings scripts/archive/make_clr.mjs && swift scripts/powerpoint/make_clr.swift
// Splits all colors into ~13 hue/lightness lists (<= ~65 colors each, light -> dark) and writes mockups/colors_clr.json.
// The swift step builds one macOS NSColorList per list in mockups/clr/. Install: copy mockups/clr/*.clr to ~/Library/Colors
// and reopen the app; each list is a separate entry in the color panel's Color Palettes dropdown.
import fs from "node:fs";
import vm from "node:vm";
import { oklab } from "../../js/color-math.js";
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync("colors_db.js", "utf8"), ctx);
const DB = ctx.window.colorsDatabase;

const HUES = [ // OKLCH hue bins in wheel order
	["粉红", (h) => h < 20 || h >= 350], ["红", (h) => h >= 20 && h < 45], ["橙", (h) => h >= 45 && h < 75], ["黄", (h) => h >= 75 && h < 115],
	["绿", (h) => h >= 115 && h < 165], ["青", (h) => h >= 165 && h < 215], ["蓝", (h) => h >= 215 && h < 275], ["紫", (h) => h >= 275 && h < 350],
];
const MAX = 65;
const seen = new Map();
const items = DB.map((o) => {
	let name = o.nameHans + (o.source === "wada" ? ` (${o.nameJa})` : "");
	if (seen.has(name)) name += " " + o.hex; // keep list keys unique
	seen.set(name, 1);
	const p = oklab(o.hex);
	return { name, hex: o.hex, L: p.L, C: p.C, h: p.h, w: o.source === "wada" ? 1 : 0 };
});

const buckets = [];
const chromatic = items.filter((x) => x.C >= 0.035);
for (const [label, test] of HUES) {
	const g = chromatic.filter((x) => test(x.h)).sort((a, b) => b.L - a.L);
	if (g.length <= MAX) buckets.push([label, g]);
	else { const m = Math.ceil(g.length / 2); buckets.push([label + "·浅", g.slice(0, m)], [label + "·深", g.slice(m)]); }
}
const neutral = items.filter((x) => x.C < 0.035).sort((a, b) => b.L - a.L);
buckets.push(["中性·浅", neutral.filter((x) => x.L >= 0.8)], ["中性·深", neutral.filter((x) => x.L < 0.8)]);

const out = buckets.map(([label, list], i) => ({ list: `中日传统色 ${String(i + 1).padStart(2, "0")} ${label}`, items: list.map(({ name, hex, L, C, h, w }) => ({ name, hex, L: +L.toFixed(3), C: +C.toFixed(3), h: Math.round(h), w })) }));
fs.mkdirSync("mockups", { recursive: true });
fs.writeFileSync("mockups/colors_clr.json", JSON.stringify(out));
console.log(out.map((o) => `${o.list} (${o.items.length})`).join("\n"));
console.log("total", out.reduce((n, o) => n + o.items.length, 0));
