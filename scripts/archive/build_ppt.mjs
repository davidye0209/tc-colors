// Usage (repo root): node --no-warnings scripts/archive/build_ppt.mjs  ->  mockups/ppt.html (self-contained, gitignored)
// Three candidate PowerPoint themes (12 Office slots) searched over all 543 colors, rendered as the 10x6 theme picker.
// Brand purple is a parameter (BRAND_HEX, BRAND_DARK_HEX). Picker variants are approximated from Office's lumMod/lumOff steps.
import fs from "node:fs";
import vm from "node:vm";
import { oklab, dOk, dSafe, contrast, hueDiff, fromLCh } from "../../js/color-math.js";

const BRAND_HEX = "#A76283"; // 紫茎屏风, accent of the r-plot-style plum gradient (assumption: change if the brand purple differs)
const BRAND_DARK_HEX = "#422256"; // 凝夜紫, dark end of the same gradient

const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync("colors_db.js", "utf8"), ctx);
const DB = ctx.window.colorsDatabase;
const COMBOS = ctx.window.wadaCombos;
const by = (h) => DB.find((o) => o.hex.toUpperCase() === h.toUpperCase());
const brand = by(BRAND_HEX), brandDark = by(BRAND_DARK_HEX);
const K = (o) => oklab(o.hex);
const MIN_SEP = 0.02;
const distinct = (x, list) => list.every((y) => x.hex !== y.hex && dOk(K(x), K(y)) >= MIN_SEP);

/* ---------- neutrals shared by all candidates ---------- */
const lt1 = DB.filter((o) => K(o).L >= 0.95 && K(o).C <= 0.03).sort((a, b) => K(b).L - K(a).L)[0];
const dk1 = DB.filter((o) => K(o).L >= 0.2 && K(o).L <= 0.32 && K(o).C <= 0.03 && contrast(o.hex, lt1.hex) >= 12)
	.sort((a, b) => Math.abs(K(a).L - 0.26) - Math.abs(K(b).L - 0.26))[0];
const nearHue = (o, h, tol) => K(o).C < 0.02 || hueDiff(K(o).h, h) <= tol;
function pickLt2(h) {
	return DB.filter((o) => K(o).L >= 0.9 && K(o).L <= 0.96 && K(o).C <= 0.04 && nearHue(o, h, 40) && contrast(o.hex, dk1.hex) >= 9)
		.sort((a, b) => Math.abs(K(a).L - 0.93) - Math.abs(K(b).L - 0.93))[0] || lt1;
}
function pickLink(excl) {
	return DB.filter((o) => hueDiff(K(o).h, 255) <= 25 && K(o).C >= 0.1 && contrast(o.hex, lt1.hex) >= 4.5 && !excl.includes(o))
		.sort((a, b) => Math.abs(K(a).L - 0.5) - Math.abs(K(b).L - 0.5))[0];
}

/* ---------- accent pool ---------- */
const accentOk = (o, cmin = 0.1) => {
	const p = K(o);
	return p.L >= 0.5 && p.L <= 0.66 && p.C >= cmin && contrast(o.hex, lt1.hex) >= 3;
};
const minSafe = (list) => {
	let m = 9;
	for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) m = Math.min(m, dOk(K(list[i]), K(list[j])));
	return m;
};
/** Greedy max-min: extend `chosen` to n colors from `pool`, each time adding the candidate farthest (worst-case CVD) from the set. */
function extend(chosen, pool, n, extra = () => true) {
	const out = [...chosen];
	while (out.length < n) {
		let best = null, bs = -1;
		for (const o of pool) {
			if (!distinct(o, out) || !extra(o, out)) continue;
			const s = Math.min(...out.map((x) => dOk(K(o), K(x))));
			if (s > bs) { bs = s; best = o; }
		}
		if (!best) break;
		out.push(best);
	}
	return out;
}

/* ---------- tint fit: how close PowerPoint's computed variants land to a set color (white and black allowed) ---------- */
const SET_PTS = [...DB.map((o) => K(o)), oklab("#FFFFFF"), oklab("#000000")];
const nearSet = (hex) => { const p = oklab(hex); let m = 9; for (const q of SET_PTS) m = Math.min(m, dOk(p, q)); return m; };
const tintFit = (hex, key = "accent1") => Math.max(...column(key, hex).slice(1).map(nearSet));
const TINT_MAX = 0.04;
const tintOk = (o) => o === brand || tintFit(o.hex) <= TINT_MAX; // brand is fixed even if its fit is looser

/* ---------- candidates ---------- */
function candA() { // brand-led chart series: accent1 = brand, rest as distinct as possible under CVD
	const hueSpread = (o, out) => K(o).C < 0.05 || out.every((x) => K(x).C < 0.05 || hueDiff(K(o).h, K(x).h) >= 30);
	const acc = extend([brand], DB.filter((o) => accentOk(o) && tintOk(o)), 6, hueSpread);
	return { key: "A", name: "A · Brand-led series", note: "Accent 1 = brand purple; accents 2-6 maximize OKLab distance at one lightness band (L 0.50-0.66, C >= 0.10), at least 30° apart in hue, and every picker variant within " + TINT_MAX + " of a set color. Best for charts.", acc, dk2: brandDark, lt2: pickLt2(K(brand).h) };
}
function candB() { // hue wheel at the brand's lightness and chroma: harmonious rather than maximally distinct
	const p = K(brand);
	const pool = DB.filter((o) => accentOk(o, 0.05));
	const acc = [brand];
	for (let k = 1; k < 6; k++) {
		const t = fromLCh(p.L, Math.min(p.C, 0.12), p.h + k * 60);
		const o = pool.filter((x) => distinct(x, acc)).sort((a, b) => dOk(K(a), t) - dOk(K(b), t))[0];
		if (o) acc.push(o);
	}
	return { key: "B", name: "B · Brand hue wheel", note: "Brand plus 5 colors every 60° at the brand's lightness and chroma: calm, harmonious. Weaker for adjacent-series distinction.", acc, dk2: brandDark, lt2: pickLt2(K(brand).h) };
}
function candC() { // seeded by a curated Wada 4-color combo: its colors drive accents, light neutral and dark neutral
	const four = COMBOS.filter((cb) => cb.hex.length === 4);
	let best = null;
	const count = { seed: 0 };
	for (const cb of four) {
		const cols = cb.hex.map((h) => by(h)).filter(Boolean);
		const seed = cols.filter((o) => accentOk(o, 0.08) && tintOk(o));
		if (seed.length < 1) continue;
		count.seed++;
		const lights = cols.filter((o) => K(o).L >= 0.88 && K(o).C <= 0.05);
		const darks = cols.filter((o) => K(o).L <= 0.45);
		if (!darks.length) continue;
		const withBrand = distinct(brand, seed) ? [brand, ...seed] : seed;
		const acc = extend(withBrand, DB.filter((o) => accentOk(o) && tintOk(o)), 6);
		if (acc.length < 6) continue;
		const score = minSafe(acc) + 0.02 * seed.length;
		if (!best || score > best.score) best = { score, cb, acc, lt2: lights.sort((a, b) => K(b).L - K(a).L)[0] || pickLt2(K(brand).h), dk2: darks.sort((a, b) => K(a).L - K(b).L)[0] };
	}
	if (!best) throw new Error("no Wada combo qualified; combos with >=2 accent-capable seeds: " + count.seed);
	return { key: "C", name: "C · Wada combo #" + best.cb.id, note: "Seeded by the curated Wada 4-color combo #" + best.cb.id + " (" + best.cb.hex.map((h) => by(h).nameHans).join(" · ") + "): its colors become accents plus the light and dark neutrals; brand purple and fillers added by OKLab distance; every picker variant within " + TINT_MAX + " of a set color.", acc: best.acc, dk2: best.dk2, lt2: best.lt2 };
}

function slotsOf(c) {
	const link = c.hlink || pickLink([]);
	const fol = c.fol || [brandDark, ...c.acc].find((o) => contrast(o.hex, lt1.hex) >= 4.5 && o !== link);
	return [
		["lt1", "Background 1", lt1], ["dk1", "Text 1", dk1], ["lt2", "Background 2", c.lt2], ["dk2", "Text 2", c.dk2],
		...c.acc.map((o, i) => ["accent" + (i + 1), "Accent " + (i + 1), o]),
		["hlink", "Hyperlink", link], ["folHlink", "Followed hyperlink", fol],
	];
}

/* ---------- PowerPoint picker variants (HSL lumMod / lumOff, approximate Office steps) ---------- */
function hexToHsl(hex) {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
	const mx = Math.max(r, g, b), mn = Math.min(r, g, b), l = (mx + mn) / 2, d = mx - mn;
	let h = 0, s = 0;
	if (d) {
		s = d / (1 - Math.abs(2 * l - 1));
		h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
		h *= 60; if (h < 0) h += 360;
	}
	return [h, s, l];
}
function hslToHex(h, s, l) {
	const c = (1 - Math.abs(2 * l - 1)) * s, x = c * (1 - Math.abs(((h / 60) % 2) - 1)), m = l - c / 2;
	const [r, g, b] = h < 60 ? [c, x, 0] : h < 120 ? [x, c, 0] : h < 180 ? [0, c, x] : h < 240 ? [0, x, c] : h < 300 ? [x, 0, c] : [c, 0, x];
	return "#" + [r, g, b].map((v) => Math.round((v + m) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}
const variant = (hex, mod, off = 0) => { const [h, s, l] = hexToHsl(hex); return hslToHex(h, s, Math.min(1, Math.max(0, l * mod + off))); };
const STEPS = {
	lt1: [[1, 0], [0.95, 0], [0.85, 0], [0.75, 0], [0.65, 0], [0.5, 0]],
	dk1: [[1, 0], [0.5, 0.5], [0.65, 0.35], [0.75, 0.25], [0.85, 0.15], [0.95, 0.05]],
	lt2: [[1, 0], [0.9, 0], [0.75, 0], [0.5, 0], [0.25, 0], [0.1, 0]],
	dk2: [[1, 0], [0.1, 0.9], [0.25, 0.75], [0.5, 0.5], [0.75, 0.25], [0.9, 0.1]],
	acc: [[1, 0], [0.2, 0.8], [0.4, 0.6], [0.6, 0.4], [0.75, 0], [0.5, 0]],
};
const column = (key, hex) => STEPS[key.startsWith("accent") ? "acc" : key].map(([m, o]) => variant(hex, m, o));

/* ---------- checks ---------- */
function checks(c, slots) {
	const acc = c.acc, S = Object.fromEntries(slots.map((s) => [s[0], s[2]]));
	const colSteps = acc.map((o) => { const v = column("accent1", o.hex); return Math.min(...v.slice(1).map((x, i) => dOk(oklab(x), oklab(v[i])))); });
	return {
		"accent min OKLab distance": minSafe(acc).toFixed(3),
		"accent min contrast vs Background 1": Math.min(...acc.map((o) => contrast(o.hex, S.lt1.hex))).toFixed(1),
		"Text 1 on Background 1": contrast(S.dk1.hex, S.lt1.hex).toFixed(1),
		"Text 2 on Background 2": contrast(S.dk2.hex, S.lt2.hex).toFixed(1),
		"hyperlink on Background 1": contrast(S.hlink.hex, S.lt1.hex).toFixed(1),
		"min step between adjacent picker rows (accent columns)": Math.min(...colSteps).toFixed(3),
		"worst picker-variant distance to a set color, accents (white/black allowed)": Math.max(...acc.map((o) => tintFit(o.hex))).toFixed(3),
		"worst picker-variant distance, neutrals Bg1 / Text1 / Bg2 / Text2": ["lt1", "dk1", "lt2", "dk2"].map((k) => tintFit(S[k].hex, k).toFixed(3)).join(" / "),
		"accent sources": acc.filter((o) => o.source === "wada").length + " Wada / " + acc.filter((o) => o.source !== "wada").length + " old",
	};
}

/* ---------- render ---------- */
const COLS = ["lt1", "dk1", "lt2", "dk2", "accent1", "accent2", "accent3", "accent4", "accent5", "accent6"];
const ink = (hex) => (contrast(hex, "#FFFFFF") >= contrast(hex, "#000000") ? "#FFFFFF" : "#000000");
/* ---------- taste-anchored variations: built from the r-plot-style series the user likes (all colors are in the set) ---------- */
const pk = (h) => { const o = by(h); if (!o) throw new Error("not in set: " + h); return o; };
const RS = { blue: "#3271AE", red: "#C12C1F", green: "#4C8045", gold: "#C67915", plum: "#A76283", teal: "#3D8E86", orange: "#EA5514", slate: "#6B798E", brick: "#BA5140", mauve1: "#6A5B6D", mauve2: "#91828F" };
const fixed = (key, name, note, hexes, mood) => ({ key, name, note, acc: hexes.map(pk), dk2: mood?.dk2 || brandDark, lt2: mood?.lt2 || pickLt2(K(brand).h) });
const nearestNew = (o, exclude) => DB.filter((x) => !exclude.has(x.hex.toUpperCase()) && x.hex !== o.hex && K(x).C >= 0.06).sort((a, b) => dOk(K(a), K(o)) - dOk(K(b), K(o)))[0];
function variations() {
	const mauveDark = DB.filter((o) => K(o).L >= 0.3 && K(o).L <= 0.4 && K(o).C <= 0.05 && hueDiff(K(o).h, K(pk(RS.mauve1)).h) <= 40).sort((a, b) => dOk(K(a), K(pk(RS.mauve1))) - dOk(K(b), K(pk(RS.mauve1))))[0];
	const mauveLight = pickLt2(K(pk(RS.mauve1)).h);
	const base = [RS.plum, RS.blue, RS.green, RS.gold, RS.red, RS.teal];
	const known = new Set(Object.values(RS).map((h) => h.toUpperCase()));
	const wild = base.map((h) => { const n = nearestNew(pk(h), known); return n; });
	return [
		fixed("U", "U · Your list", "Your 10 colors in picker order: Background 1 白色, Text 1 瑾瑜, Background 2 迷楼灰, Text 2 珊瑚赫, Accent 1-6 青冥 翠微 柘黄 纁黄 黄丹 铜青.", ["#3271AE", "#4C8045", "#C67915", "#BA5140", "#EA5514", "#3D8E86"], { dk2: pk("#C12C1F"), lt2: pk("#91828F") }),
		{ ...fixed("U2", "U2 · Your list, brand first", "Brand 鸦雏 + 迷楼灰 as Accent 1-2 (Accent 1 is the default shape fill); 青冥 翠微 柘黄 铜青 as Accent 3-6; 珊瑚赫 as Text 2, 黄丹 as Background 2; 纁黄 dropped (near-twin of 珊瑚赫). Hyperlink 青冥, followed 鸦雏.", ["#6A5B6D", "#91828F", "#3271AE", "#4C8045", "#C67915", "#3D8E86"], { dk2: pk("#C12C1F"), lt2: pk("#EA5514") }), hlink: pk("#3271AE"), fol: pk("#6A5B6D") },
		fixed("R", "R · r-plot-style series (reference)", "Your first 6 series colors in their original order. Baseline you already like.", [RS.blue, RS.red, RS.green, RS.gold, RS.plum, RS.teal]),
		fixed("V1", "V1 · Series, brand first", "Same six colors, reordered so the brand purple is Accent 1 (the default fill) and neighbors differ most.", base),
		fixed("V2", "V2 · Quiet", "Brand purple + blue, green, gold from the series, plus the two muted purple-grays you picked (6A5B6D, 91828F).", [RS.plum, RS.blue, RS.green, RS.gold, RS.mauve1, RS.mauve2], { dk2: mauveDark || brandDark, lt2: mauveLight }),
		fixed("V3", "V3 · Warm earth", "Series warms (brick, gold, orange) with green, teal and brand purple; the muted purple-gray as the cool counterweight.", [RS.plum, RS.brick, RS.gold, RS.green, RS.teal, RS.mauve1]),
		fixed("V4", "V4 · Bright", "The series' brightest colors: orange, red, gold with blue, green and brand purple.", [RS.plum, RS.blue, RS.orange, RS.green, RS.red, RS.gold]),
		{ key: "V5", name: "V5 · New neighbors (wildcard)", note: "Each V1 color replaced by its closest other set color (Wada where closer): " + base.map((h, i) => pk(h).nameHans + "→" + wild[i].nameHans).join(", ") + ". Tests whether near-twins feel as good.", acc: wild, dk2: brandDark, lt2: pickLt2(K(brand).h) },
	];
}
const cands = variations();
console.log("pool accentOk:", DB.filter((o) => accentOk(o)).length, "+tintOk:", DB.filter((o) => accentOk(o) && tintOk(o)).length);
const section = (c) => {
	const slots = slotsOf(c), S = Object.fromEntries(slots.map((s) => [s[0], s[2]]));
	const grid = [0, 1, 2, 3, 4, 5].map((r) => "<div class=r>" + COLS.map((k) => { const hx = column(k, S[k].hex)[r]; return `<i style="background:${hx};color:${ink(hx)}" title="${S[k].nameHans} ${r ? "variant " + r : "base"} ${hx}">${r ? "" : "<b>" + S[k].nameHans + "</b>"}</i>`; }).join("") + "</div>").join("");
	const chk = checks(c, slots);
	const xml = `<a:clrScheme name="${c.name.replace(/[^\w ·#-]/g, "")}">\n` + slots.map(([k, , o]) => `  <a:${k}><a:srgbClr val="${o.hex.slice(1)}"/></a:${k}>`).join("\n") + "\n</a:clrScheme>";
	const bars = c.acc.map((o, i) => `<div style="height:${30 + ((i * 37) % 55)}px;background:${o.hex}" title="${o.nameHans}"></div>`).join("");
	return `<section><h2>${c.name}</h2><p>${c.note}</p>
<div class=pk>${grid}</div>
<div class=slide style="background:${S.lt1.hex};color:${S.dk1.hex}"><h3 style="color:${S.dk2.hex}">Quarterly update</h3><div style="background:${S.lt2.hex};padding:6px 8px">Body text on Background 2 · <u style="color:${S.hlink.hex}">link</u> · <u style="color:${S.folHlink.hex}">followed</u></div><div class=bars>${bars}</div></div>
<table>${Object.entries(chk).map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join("")}</table>
<details><summary>slots + XML</summary><pre>${slots.map(([k, n, o]) => `${k.padEnd(9)} ${o.hex} ${o.nameHans}${o.nameJa ? " (" + o.nameJa + ")" : ""}${o.source === "wada" ? " [wada #" + o.wadaNum + "]" : ""}`).join("\n")}\n\n${xml.replace(/</g, "&lt;")}</pre></details></section>`;
};
const html = `<!doctype html><html lang="zh"><meta charset="utf-8"><title>PowerPoint theme candidates</title><style>
body{font:13px/1.5 system-ui,"PingFang SC",sans-serif;margin:0;padding:16px 24px 60px;background:#f5f2ea;color:#222}
main{display:flex;flex-wrap:wrap;gap:28px}section{width:430px}h2{font-size:15px;margin:0}p{font-size:12px;color:#555;margin:2px 0 8px;min-height:54px}
.pk{border:1px solid #0002;width:410px}.r{display:flex}.r i{flex:1;height:34px;display:block;font-style:normal;font-size:9px;overflow:hidden;padding:2px;line-height:1.1;writing-mode:vertical-rl;text-orientation:upright}.r i b{font-weight:400}
.slide{width:410px;margin:10px 0;padding:10px;box-sizing:border-box;border:1px solid #0002}.slide h3{margin:0 0 6px;font-size:16px}.bars{display:flex;gap:6px;align-items:flex-end;height:90px;margin-top:8px}.bars div{flex:1}
table{font-size:11px;border-collapse:collapse}td{padding:1px 8px 1px 0}td+td{font-variant-numeric:tabular-nums}pre{font-size:11px;white-space:pre-wrap}
</style><h1 style="font-size:16px">PowerPoint theme candidates · brand ${brand.nameHans} ${brand.hex} / ${brandDark.nameHans} ${brandDark.hex}</h1>
<p>Shared: Background 1 ${lt1.nameHans} ${lt1.hex}, Text 1 ${dk1.nameHans} ${dk1.hex}. Picker columns: Background 1, Text 1, Background 2, Text 2, Accent 1-6; rows = base then Office-style lighter/darker steps (approximated).</p>
<main>${cands.map(section).join("")}</main></html>`;
fs.mkdirSync("mockups", { recursive: true });
fs.writeFileSync("mockups/ppt.html", html);
cands.forEach((c) => { const s = slotsOf(c); console.log(c.name, "|", s.map((x) => x[0] + " " + x[2].hex + " " + x[2].nameHans).join(", ")); console.log("  ", JSON.stringify(checks(c, s))); });
console.log("wrote mockups/ppt.html", (html.length / 1024).toFixed(0) + " KB");
