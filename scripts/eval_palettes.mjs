// Usage (repo root): node scripts/eval_palettes.mjs
// Compares legacy palette logic (git HEAD~ source of js/palettes.js, pre-OKLCH) with js/palette-engine.js.
import fs from "node:fs";
import vm from "node:vm";
import { execSync } from "node:child_process";
import { calculatePalette, PALETTE_KEYS, MIN_SEP } from "../js/palette-engine.js";
import { oklab, dOk, hueDiff } from "../js/color-math.js";

const ctx = { window: {} };
vm.createContext(ctx);
vm.runInContext(fs.readFileSync("colors_db.js", "utf8"), ctx);
const db = ctx.window.colorsDatabase;
const old = db.filter((c) => c.source !== "wada");
const wada = db.filter((c) => c.source === "wada");

const appSrc = fs.readFileSync("js/app.js", "utf8");
const terms = new Function(`return ${appSrc.match(/export const CHRONO_TERMS = (\[[\s\S]*?\n\]);/)[1]}`)();
const termIdx = (n) => terms.findIndex((t) => t.name === n);

// legacy logic: take original palettes.js from the last commit on main, strip imports/exports
const legacySrc = execSync("git show main:js/palettes.js", { encoding: "utf8" })
	.split("\n// Renders all 6")[0]
	.replace(/^import .*$/gm, "")
	.replace("export function calculatePaletteColors", "function calculatePaletteColors");
const legacyState = { colorsDb: old };
const legacy = new Function("state", "CHRONO_TERMS", `${legacySrc}; return calculatePaletteColors;`)(legacyState, terms);

const L = (c) => oklab(c.hex).L;
const mean = (a) => a.reduce((s, x) => s + x, 0) / (a.length || 1);
const sd = (a) => { const m = mean(a); return Math.sqrt(mean(a.map((x) => (x - m) ** 2))); };

function metrics(key, c, p) {
	const m = {};
	m.size = p.length;
	m.hasAnchor = p.some((x) => x.hex === c.hex) ? 1 : 0;
	m.dupHex = p.length - new Set(p.map((x) => x.hex)).size;
	let minSep = Infinity;
	for (let i = 0; i < p.length; i++) for (let j = i + 1; j < p.length; j++) minSep = Math.min(minSep, dOk(oklab(p[i].hex), oklab(p[j].hex)));
	m.nearTwin = minSep < MIN_SEP ? 1 : 0;
	const byL = [...p].sort((a, b) => L(b) - L(a));
	const steps = byL.slice(1).map((x, i) => L(byL[i]) - L(x));
	m.stepCV = mean(steps) ? sd(steps) / mean(steps) : NaN; // evenness of lightness steps (lower = more even)
	m.Lrange = L(byL[0]) - L(byL[byL.length - 1]);
	if (key === "dilution" || key === "classy") {
		const a = oklab(c.hex);
		const chrom = p.filter((x) => oklab(x.hex).C >= 0.03 && x.hex !== c.hex);
		m.hueSpread = chrom.length ? mean(chrom.map((x) => hueDiff(oklab(x.hex).h, a.h))) : 0;
	}
	if (key === "misty") {
		const hs = p.filter((x) => oklab(x.hex).C >= 0.03).map((x) => oklab(x.hex).h).sort((a, b) => a - b);
		let maxGap = 0;
		hs.forEach((h, i) => { const nx = i + 1 < hs.length ? hs[i + 1] : hs[0] + 360; maxGap = Math.max(maxGap, nx - h); });
		m.maxHueGap = hs.length > 1 ? maxGap : 360; // smaller = wheel better covered
	}
	return m;
}

function summarize(label, anchors, fn) {
	console.log(`\n### ${label} (${anchors.length} anchors)`);
	const rows = [];
	for (const key of PALETTE_KEYS) {
		const ms = anchors.map((c) => { try { return metrics(key, c, fn(key, c)); } catch (e) { return { err: 1 }; } });
		const ok = ms.filter((m) => !m.err);
		const f = (k) => { const v = ok.map((m) => m[k]).filter((x) => x !== undefined && !Number.isNaN(x)); return v.length ? mean(v).toFixed(2) : "-"; };
		rows.push({ palette: key, errors: ms.length - ok.length, size9: ((ok.filter((m) => m.size === 9).length / ms.length) * 100).toFixed(0) + "%", anchorIn: f("hasAnchor"), dupHex: f("dupHex"), nearTwin: f("nearTwin"), stepCV: f("stepCV"), Lrange: f("Lrange"), hueSpread: f("hueSpread"), maxHueGap: f("maxHueGap") });
	}
	console.table(rows);
}

summarize("LEGACY on old colors", old, (k, c) => legacy(k, c));
summarize("NEW on old colors", old, (k, c) => calculatePalette(k, c, db, termIdx));
summarize("NEW on Wada colors", wada, (k, c) => calculatePalette(k, c, db, termIdx));
