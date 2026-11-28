/* Pure palette engine (no DOM). All similarity logic runs in OKLab/OKLCH.
 *
 * calculatePalette(key, c, db) -> 9 color objects in BLOCK order: index 0..8 = Mondrian blocks a..i
 * (geometry in css/swatches.css). Renderers must not re-sort; each palette places its colors on purpose.
 * Method: design rule -> ideal OKLCH target -> snap to the nearest color in the set.
 * Colors within MIN_SEP of each other (old duplicates, Wada near-twins) never share a palette.
 *
 *   相依 classy        subtle variations: lighter / same / darker x more muted / same / more vivid
 *   相生 five          chart series: 8 colorblind-safe series colors in order + 1 reference gray
 *   淡墨 dilution      9-step ramp: diluted toward paper on the light side, chroma kept on the dark side
 *   烟雨 misty         8 hues every 40 deg around the anchor, at its lightness and a muted chroma
 *   留白 spot          web UI kit: background, surface, primary, container, secondary, muted text, text, tertiary, accent
 *   交错 complementary diverging: anchor ramp, light neutral middle, ramp of a painter's-complement partner */

import { oklab, dOk, hueDiff, fromLCh, cvdHex, dSafe, contrast, ryb } from "./color-math.js";

export const MIN_SEP = 0.02; // OKLab distance, about one just-noticeable difference
export const NEUTRAL_C = 0.03; // below this chroma, hue angle is unreliable
export const PALETTE_KEYS = ["classy", "spot", "five", "complementary", "dilution", "misty"];
/** Wada combo sizes in display order: 4-color combos first, then 2, then 3. */
export const WADA_COMBO_ORDER = [4, 2, 3];

const ok = (c) => oklab(c.hex);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const dSafeC = (x, y) => dSafe(x.hex, y.hex);

const distinct = (x, list) => list.every((y) => x.hex !== y.hex && dOk(ok(x), ok(y)) >= MIN_SEP);

/** Greedy pick of up to n lowest-score candidates, each distinct from `chosen` and from each other. */
function pick(cands, score, n, chosen = []) {
	const out = [];
	[...cands]
		.map((o) => ({ o, s: score(o) }))
		.sort((p, q) => p.s - q.s)
		.forEach(({ o }) => {
			if (out.length < n && distinct(o, [...chosen, ...out])) out.push(o);
		});
	return out;
}

/** Hue tolerance grows as chroma falls, because hue is unstable for muted colors. */
const hueTol = (C) => (C >= 0.08 ? 25 : C >= 0.05 ? 40 : C >= NEUTRAL_C ? 60 : 180);

/* ---------- block placement ---------- */
const BLOCKS = "abcdefghi";
/** Blocks from largest to smallest area: c 29%, b 14.6%, e 14.5%, a 9.1%, f 9.0%, d 8.9%, h 5.7%, i 5.7%, g 3.5%. */
export const BLOCKS_BY_AREA = "cbeafdhig";
/** Reading order, top to bottom and left to right: a b / c d / f e / h g i. */
export const BLOCKS_READING = "abcdfehgi";

/** Place items (in the given block sequence) into a..i order. Empty slots are filled with the
 * nearest unused colors to the anchor, so the result always has 9 distinct colors. */
function place(items, seq, c, pool) {
	const out = new Array(9).fill(null);
	[...seq].forEach((b, i) => (out[BLOCKS.indexOf(b)] = items[i] || null));
	const have = out.filter(Boolean);
	if (!have.some((o) => o.hex === c.hex)) {
		const k = out.findIndex((o) => !o);
		if (k !== -1) out[k] = c;
	}
	const missing = out.filter((o) => !o).length;
	if (missing) {
		const a = ok(c);
		const extra = pick(pool, (o) => dOk(ok(o), a), missing, out.filter(Boolean));
		for (let i = 0; i < 9 && extra.length; i++) if (!out[i]) out[i] = extra.shift();
	}
	return out.filter(Boolean);
}

/* ---------- shared building blocks (also used by the kit mockups) ---------- */

/** 3x3 grid around the anchor: i = +1 lighter / 0 / -1 darker, j = -1 more muted / 0 / +1 more vivid. */
export function nudge(c, pool) {
	const a = ok(c);
	const dL = 0.07;
	const dC = Math.max(0.025, a.C * 0.3);
	const tol = Math.max(hueTol(a.C), 30);
	const cand = pool.filter((o) => { const p = ok(o); return a.C < NEUTRAL_C || p.C < 0.02 || hueDiff(p.h, a.h) <= tol; });
	const used = [c];
	const res = new Map([["0,0", { c, i: 0, j: 0, err: 0 }]]);
	// edges before corners so the axes get the closest colors
	[[0, -1], [0, 1], [1, 0], [-1, 0], [1, -1], [1, 1], [-1, -1], [-1, 1]].forEach(([i, j]) => {
		const t = fromLCh(clamp(a.L + dL * i, 0.15, 0.98), Math.max(0, a.C + dC * j), a.h);
		const [o] = pick(cand, (x) => dOk(ok(x), t), 1, used);
		if (o) used.push(o);
		res.set(i + "," + j, { c: o, i, j, err: o ? dOk(ok(o), t) : null });
	});
	return res;
}

/** Tint/shade ramp through the anchor: equal OKLab lightness steps from hi to lo; chroma falls
 * toward the light end and holds toward the dark end; some hue drift allowed in the darks.
 * Returns [{ c, tL, err, anchor }] from light to dark. */
export function shadeRamp(c, pool, { n = 7, lo = 0.28, hi = 0.95 } = {}) {
	const a = ok(c);
	const tol = Math.max(hueTol(a.C), 30) + 10;
	const cand = pool.filter((o) => {
		const p = ok(o);
		return a.C < NEUTRAL_C ? p.C < 0.045 : hueDiff(p.h, a.h) <= tol || (p.C < 0.025 && p.L > 0.9);
	});
	const nl = Math.round(clamp(((n - 1) * (hi - a.L)) / (hi - lo), 0, n - 1));
	const nd = n - 1 - nl;
	const targets = [];
	for (let k = nl; k >= 1; k--) targets.push(a.L + ((hi - a.L) * k) / nl);
	targets.push(null);
	for (let k = 1; k <= nd; k++) targets.push(a.L - ((a.L - lo) * k) / nd);
	const used = [c];
	return targets.map((tL) => {
		if (tL === null) return { c, tL: a.L, err: 0, anchor: true };
		const light = tL > a.L;
		const tC = light ? a.C * Math.pow(1 - (tL - a.L) / (1 - a.L), 0.7) : a.C * 0.9;
		const [o] = pick(cand, (x) => { const p = ok(x); return Math.abs(p.L - tL) * 3 + Math.abs(p.C - tC) * 1.5 + (hueDiff(p.h, a.h) / 180) * (light ? 0.6 : 0.3); }, 1, used);
		if (o) used.push(o);
		return { c: o, tL, err: o ? Math.abs(ok(o).L - tL) : null };
	});
}

/** Categorical chart series. Anchor first, then greedily the color farthest from all chosen under
 * normal, deutan and protan vision, with a hue-diversity bonus; lightness and chroma kept in a band
 * so the series has similar visual weight (Datawrapper style-guide rules). soft = light, muted fills. */
export function series(c, db, { n = 8, soft = false } = {}) {
	const a = ok(c);
	const band = soft ? { L: [0.66, 0.86], C: [0.03, 0.09], Cref: 0.06 } : { L: [0.42, 0.7], C: [0.055, 0.21], Cref: clamp(a.C, 0.09, 0.15) };
	const Lmid = (band.L[0] + band.L[1]) / 2;
	const cand = db.filter((o) => { const p = ok(o); return o.hex !== c.hex && p.L >= band.L[0] && p.L <= band.L[1] && p.C >= band.C[0] && p.C <= band.C[1]; });
	const out = [c];
	while (out.length < n) {
		let best = null;
		let bs = -9;
		cand.forEach((o) => {
			if (out.includes(o) || !distinct(o, out)) return;
			const p = ok(o);
			const hd = Math.min(60, ...out.filter((x) => ok(x).C >= 0.05).map((x) => hueDiff(ok(x).h, p.h)));
			const s = Math.min(...out.map((x) => dSafeC(o, x))) + 0.0008 * hd - 0.25 * Math.abs(p.L - Lmid) - 0.3 * Math.abs(p.C - band.Cref);
			if (s > bs) [bs, best] = [s, o];
		});
		if (!best) break;
		out.push(best);
	}
	return out;
}

/** Neutrals tinted toward the anchor, one per role. */
export const GRAY_ROLES = [["background", 0.975], ["gridline", 0.9], ["reference", 0.72], ["axis", 0.55], ["text", 0.32]];
export function grays(c, db) {
	const a = ok(c);
	const neutrals = db.filter((o) => ok(o).C < 0.04);
	const used = [];
	return GRAY_ROLES.map(([role, tL]) => {
		const [o] = pick(neutrals, (x) => { const p = ok(x); return Math.abs(p.L - tL) + (a.C >= NEUTRAL_C && p.C > 0.008 ? (hueDiff(p.h, a.h) / 180) * 0.03 : 0) + p.C * 0.3; }, 1, used);
		if (o) used.push(o);
		return { role, c: o, tL, err: o ? Math.abs(ok(o).L - tL) : null };
	});
}

const WHITE = { hex: "#FFFFFF", nameHans: "白", fontColor: "#2F2F2F" };

/** Web UI roles, after Material 3's tonal-spot idea: secondary = same hue at low chroma,
 * tertiary = hue rotated ~60 deg, neutrals barely tinted, 1-2 vivid accents near the painter's
 * complement that pass 3:1 against the background. onPrimary / primaryStrong meet 4.5:1. */
export function uiKit(c, db) {
	const a = ok(c);
	const pool = db.filter((o) => o.hex !== c.hex && distinct(o, [c]));
	const g = grays(c, pool); // excludes the anchor, so a gray anchor never doubles as background or text
	const used = [c, ...g.map((x) => x.c).filter(Boolean)];
	const near = (cands, t) => {
		const [o] = pick(cands, (x) => dOk(ok(x), t), 1, used);
		if (o) used.push(o);
		return o;
	};
	const bg = g[0].c;
	const text = g[4].c;
	const onP = contrast("#FFFFFF", c.hex) >= contrast(text.hex, c.hex) ? WHITE : text;
	const darker = shadeRamp(c, pool, { n: 7 }).map((s) => s.c).filter((o) => o && ok(o).L < a.L);
	const primaryStrong = contrast(onP.hex, c.hex) >= 4.5 ? c : darker.find((o) => contrast("#FFFFFF", o.hex) >= 4.5) || c;
	if (primaryStrong !== c) used.push(primaryStrong);
	const h = a.C >= NEUTRAL_C ? a.h : 250;
	const container = near(pool.filter((o) => ok(o).L > 0.84), fromLCh(0.91, Math.max(0.015, Math.min(a.C * 0.35, 0.05)), h));
	const secondary = near(pool, fromLCh(clamp(a.L, 0.45, 0.65), Math.max(0.02, a.C * 0.35), h));
	const tertiary = near(pool.filter((o) => ok(o).C >= 0.04), fromLCh(clamp(a.L, 0.45, 0.65), clamp(a.C * 0.8, 0.06, 0.14), h + 60));
	const r0 = ryb(c.hex);
	const acc = pool
		.filter((o) => ok(o).C >= 0.12 && contrast(o.hex, bg.hex) >= 3 && !used.includes(o))
		.map((o) => { const r = ryb(o.hex); return { o, s: Math.min(hueDiff(r, (r0 + 180) % 360), hueDiff(r, (r0 + 150) % 360), hueDiff(r, (r0 + 210) % 360)) - ok(o).C * 60 }; })
		.sort((p, q) => p.s - q.s)
		.map((x) => x.o);
	const accents = [];
	acc.forEach((o) => {
		if (accents.length < 2 && distinct(o, [...used, ...accents]) && (!accents.length || dOk(ok(o), ok(accents[0])) > 0.12)) accents.push(o);
	});
	return { primary: c, onP, primaryStrong, container, secondary, tertiary, accents, bg, surface: g[1].c, border: g[2].c, muted: g[3].c, text, grays: g };
}

/** Diverging partner: near the painter's (RYB) complement, most distinct from the anchor for deutan readers. */
export function divergingPartner(c, db) {
	const r0 = ryb(c.hex);
	const comp = (o) => hueDiff(ryb(o.hex), (r0 + 180) % 360);
	const dd = (o) => dOk(oklab(cvdHex(o.hex, "deutan")), oklab(cvdHex(c.hex, "deutan")));
	const cands = db.filter((o) => { const p = ok(o); return o.hex !== c.hex && p.C >= 0.07 && p.L > 0.4 && p.L < 0.7 && distinct(o, [c]); });
	const near = cands.filter((o) => comp(o) <= 50);
	if (near.length) return near.sort((p, q) => dd(q) - dd(p) + (comp(p) - comp(q)) / 400)[0];
	return cands.sort((p, q) => dd(q) - dd(p))[0];
}

/* ---------- the six palettes ---------- */

/* 相依: subtle variations. Lighter row on top (a b d), anchor in the big block c with same-lightness
 * neighbors beside it (f muted, e vivid), darker row at the bottom (h muted, g same, i vivid). */
function classy(c, pool) {
	const g = nudge(c, pool);
	const at = (i, j) => g.get(i + "," + j).c;
	// block sequence a b c d e f g h i
	const items = [at(1, -1), at(1, 1), c, at(1, 0), at(0, 1), at(0, -1), at(-1, 0), at(-1, -1), at(-1, 1)];
	return place(items, BLOCKS, c, pool);
}

/* 相生: chart series. Series 1 (the anchor) gets the largest block, then by decreasing area;
 * the reference gray (control / other) takes the smallest block. */
function five(c, pool, db) {
	const ser = series(c, db, { n: 8 });
	const others = db.filter((o) => !ser.includes(o));
	const ref = grays(c, others)[2].c;
	return place([...ser, ref], BLOCKS_BY_AREA, c, pool);
}

/* 淡墨: one 9-step ramp through the anchor, equal OKLab lightness steps 0.96 -> 0.24. The light side
 * is diluted toward paper (chroma falls with lightness, 淡/清); the dark side keeps chroma (浓/焦).
 * Steps split by where the anchor sits, so dark anchors get more light steps. Light to dark in reading order. */
function dilution(c, pool, db) {
	const a = ok(c);
	const neutrals = db.filter((o) => ok(o).C < NEUTRAL_C);
	const paper = ok(neutrals.reduce((p, q) => (ok(q).L > ok(p).L ? q : p)));
	const hi = 0.96;
	const lo = 0.24;
	const nl = Math.round(clamp((8 * (hi - a.L)) / (hi - lo), 1, 7));
	const nd = 8 - nl;
	const tol = Math.max(hueTol(a.C), 30) + 15;
	const near = pool.filter((o) => { const p = ok(o); return a.C < NEUTRAL_C ? p.C < 0.05 : hueDiff(p.h, a.h) <= tol || p.C < 0.03; });
	const used = [c];
	const out = [];
	for (let k = nl; k >= 1; k--) {
		const tL = a.L + ((hi - a.L) * k) / nl;
		const t = (tL - a.L) / (paper.L - a.L || 1);
		const tgt = { L: tL, a: a.a + (paper.a - a.a) * t, b: a.b + (paper.b - a.b) * t };
		const [o] = pick(near, (x) => dOk(ok(x), tgt), 1, used);
		if (o) used.push(o);
		out.push(o);
	}
	out.push(c);
	for (let k = 1; k <= nd; k++) {
		const tL = a.L - ((a.L - lo) * k) / nd;
		const [o] = pick(near, (x) => { const p = ok(x); return Math.abs(p.L - tL) * 3 + Math.abs(p.C - a.C * 0.9) * 1.5 + (hueDiff(p.h, a.h) / 180) * 0.3; }, 1, used);
		if (o) used.push(o);
		out.push(o);
	}
	return place(out, BLOCKS_READING, c, pool);
}

/* 烟雨: a hue wheel at the anchor's own lightness and a muted chroma, 40 degrees apart.
 * Hue order in reading order, anchor first. Wada anchors use the same rules (the app shows
 * Wada combos in place of 烟雨 for Wada colors). */
function misty(c, pool) {
	const a = ok(c);
	const L = clamp(a.L, 0.55, 0.88);
	const C = clamp(a.C, 0.04, 0.1);
	const slots = new Map([[0, c]]);
	[1, -1, 2, -2, 3, -3, 4, -4].forEach((k) => {
		const t = fromLCh(L, C, a.h + 40 * k);
		const [best] = pick(pool.filter((o) => ok(o).C >= NEUTRAL_C), (o) => dOk(ok(o), t), 1, [...slots.values()]);
		if (best) slots.set(k, best);
	});
	// wheel order starting at the anchor: 0, +1..+4, -4..-1
	const order = [0, 1, 2, 3, 4, -4, -3, -2, -1].map((k) => slots.get(k));
	return place(order, BLOCKS_READING, c, pool);
}

/* 留白: web UI kit. Area follows how much of a screen each role covers: background largest,
 * then surface, primary, container, secondary, muted text, text, tertiary; the accent gets the smallest block. */
function spot(c, pool, db) {
	const u = uiKit(c, db);
	return place([u.bg, u.surface, c, u.container, u.secondary, u.muted, u.text, u.tertiary, u.accents[0]], BLOCKS_BY_AREA, c, pool);
}

/* 交错: diverging. Anchor ramp (dark -> light), light neutral middle, partner ramp (light -> dark),
 * laid out in reading order so the scale runs a ... i. */
function complementary(c, pool, db) {
	const partner = divergingPartner(c, db);
	const ramp = (x) => shadeRamp(x, db.filter((o) => o.hex !== x.hex), { n: 4, lo: 0.3, hi: 0.86 }).map((s) => s.c);
	const left = ramp(c).reverse();
	const right = partner ? ramp(partner) : [];
	const [mid] = pick(db.filter((o) => ok(o).C < 0.025 && ok(o).L > 0.93), (o) => -ok(o).L, 1, [...left, ...right].filter(Boolean));
	return place([...left, mid, ...right], BLOCKS_READING, c, pool);
}

/** 9 colors in block order a..i. termIdx is accepted for backward compatibility and unused. */
export function calculatePalette(key, c, db, termIdx) {
	if (!c) return [];
	const pool = db.filter((o) => o.hex !== c.hex && distinct(o, [c]));
	switch (key) {
		case "classy":
			return classy(c, pool);
		case "spot":
			return spot(c, pool, db);
		case "five":
			return five(c, pool, db);
		case "complementary":
			return complementary(c, pool, db);
		case "dilution":
			return dilution(c, pool, db);
		default:
			return misty(c, pool);
	}
}

/** Wada combos containing color c: [{ id, size, colors }], 4-color combos first, then 2, then 3 (WADA_COMBO_ORDER). */
export function getWadaCombos(c, db, combos) {
	if (!c || !combos) return [];
	const byHex = new Map(db.filter((o) => o.source === "wada").map((o) => [o.hex, o]));
	const rank = (n) => (WADA_COMBO_ORDER.indexOf(n) + 1 || 99);
	return combos
		.filter((cb) => cb.hex.includes(c.hex))
		.map((cb) => ({ id: cb.id, size: cb.hex.length, colors: cb.hex.map((h) => byHex.get(h)).filter(Boolean) }))
		.sort((p, q) => rank(p.size) - rank(q.size) || p.id - q.id);
}
