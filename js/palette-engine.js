/* Pure palette engine (no DOM). All similarity logic runs in OKLab/OKLCH.
 * calculatePalette(key, c, db, termIdx) -> up to 9 color objects, anchor included.
 * termIdx(name) -> index of the solar term or -1; unknown terms count as distance 12.
 * Colors within MIN_SEP of each other (old duplicates, Wada near-twins) never share a palette. */

import { oklab, dOk, hueDiff, hueSigned, fromLCh } from "./color-math.js";

export const MIN_SEP = 0.02; // OKLab distance, about one just-noticeable difference
export const NEUTRAL_C = 0.03; // below this chroma, hue angle is unreliable
export const PALETTE_KEYS = ["classy", "spot", "five", "complementary", "dilution", "misty"];

const ok = (c) => oklab(c.hex);
const clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));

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

function termDistance(termIdx, t1, t2) {
	const i = termIdx(t1);
	const j = termIdx(t2);
	if (i === -1 || j === -1) return 12;
	const d = Math.abs(i - j);
	return d > 12 ? 24 - d : d;
}

/** Top up to 9 with the nearest remaining colors, then put the anchor in slot 4. */
function finish(list, c, pool) {
	const out = [...new Map(list.filter(Boolean).map((o) => [o.hex, o])).values()];
	if (!out.some((o) => o.hex === c.hex)) out.unshift(c);
	if (out.length < 9) {
		const a = ok(c);
		out.push(...pick(pool, (o) => dOk(ok(o), a), 9 - out.length, out));
	}
	const list9 = out.slice(0, 9);
	const idx = list9.findIndex((o) => o.hex === c.hex);
	if (idx !== -1 && idx !== 4 && list9.length > 4) [list9[4], list9[idx]] = [list9[idx], list9[4]];
	return list9;
}

/* 相依: 2 lighter + 2 darker shades of the same hue, plus 4 neighbors 20-70 degrees away */
function classy(c, pool) {
	const a = ok(c);
	const chromatic = a.C >= NEUTRAL_C;
	const tol = hueTol(a.C);
	const same = pool.filter((o) => {
		const p = ok(o);
		return chromatic ? hueDiff(p.h, a.h) <= tol : p.C < NEUTRAL_C * 1.5;
	});
	const near = (o) => dOk(ok(o), a);
	// shades step 0.07 and 0.14 in lightness away from the anchor, staying close in hue and chroma
	const shade = (sideC, targets, chosen) => {
		const got = [];
		targets.forEach((t) => {
			const [best] = pick(sideC, (o) => Math.abs(ok(o).L - t) + Math.abs(ok(o).C - a.C) * 0.5 + (hueDiff(ok(o).h, a.h) / 180) * 0.1, 1, [...chosen, ...got]);
			if (best) got.push(best);
		});
		return got;
	};
	const light = shade(same.filter((o) => ok(o).L > a.L), [Math.min(0.97, a.L + 0.07), Math.min(0.97, a.L + 0.14)], [c]);
	const dark = shade(same.filter((o) => ok(o).L < a.L), [Math.max(0.1, a.L - 0.07), Math.max(0.1, a.L - 0.14)], [c, ...light]);
	let neighbors = [];
	if (chromatic) {
		const side = (sign) =>
			pool.filter((o) => {
				const p = ok(o);
				const d = hueSigned(a.h, p.h) * sign;
				return p.C >= NEUTRAL_C && d >= 20 && d <= 70;
			});
		const minus = pick(side(-1), near, 2, [c, ...light, ...dark]);
		const plus = pick(side(1), near, 2, [c, ...light, ...dark, ...minus]);
		neighbors = [...minus, ...plus];
	} else {
		neighbors = pick(pool.filter((o) => ok(o).C >= NEUTRAL_C && ok(o).C < 0.09), near, 4, [c, ...light, ...dark]);
	}
	return finish([c, ...light, ...dark, ...neighbors], c, pool);
}

/* 留白: 4 light + 4 dark neutrals at even lightness steps, undertone matched to the anchor */
function spot(c, pool, termIdx) {
	const a = ok(c);
	const neutrals = pool.filter((o) => o.hue === "neutral" || ok(o).C < NEUTRAL_C);
	const undertone = (n) => {
		const p = ok(n);
		if (a.C < NEUTRAL_C || p.C < 0.008) return 0.02;
		return (hueDiff(p.h, a.h) / 180) * 0.04;
	};
	const pickSteps = (targets, chosen) => {
		const got = [];
		targets.forEach((t) => {
			const [best] = pick(
				neutrals,
				(n) => Math.abs(ok(n).L - t) + undertone(n) + termDistance(termIdx, n.categoryHans, c.categoryHans) * 0.002,
				1,
				[...chosen, ...got],
			);
			if (best) got.push(best);
		});
		return got;
	};
	const lights = pickSteps([0.97, 0.92, 0.86, 0.8], [c]);
	const darks = pickSteps([0.62, 0.5, 0.38, 0.26], [c, ...lights]);
	return finish([...lights, c, ...darks], c, neutrals.length >= 8 ? neutrals : pool);
}

/* 相生: two colors per element in the generation order, matched in lightness */
function five(c, pool, termIdx) {
	const a = ok(c);
	const order = ["wood", "fire", "earth", "metal", "water"];
	const byElem = (e) => pool.filter((o) => o.fiveElements === e);
	const score = (o) => termDistance(termIdx, o.categoryHans, c.categoryHans) * 50 + Math.abs(ok(o).L - a.L) * 100;
	const out = [];
	if (c.fiveElements) {
		order.forEach((e) => {
			if (e === c.fiveElements) out.push(c, ...pick(byElem(e), score, 1, [c, ...out]));
			else out.push(...pick(byElem(e), score, 2, [c, ...out]));
		});
	} else {
		// Anchor has no element label (Wada colors): cap 2 per element, nearest first
		const counts = {};
		const ranked = pool.filter((o) => o.fiveElements).sort((p, q) => dOk(ok(p), a) - dOk(ok(q), a));
		ranked.forEach((o) => {
			counts[o.fiveElements] = counts[o.fiveElements] || 0;
			if (out.length < 8 && counts[o.fiveElements] < 2 && distinct(o, [c, ...out])) {
				out.push(o);
				counts[o.fiveElements]++;
			}
		});
	}
	return finish(out, c, pool);
}

/* 交错: straight OKLab path from the anchor to its opposite-hue color; midpoints mute toward gray */
function complementary(c, pool) {
	const a = ok(c);
	let h;
	let C;
	if (a.C >= NEUTRAL_C) {
		h = (a.h + 180) % 360;
		C = clamp(a.C, 0.05, 0.14);
	} else {
		h = ((a.C > 0.008 ? a.h : 75) + 180) % 360; // opposite of the undertone (warm gray -> cool)
		C = 0.09;
	}
	// push the opposite hue toward the middle of the lightness range so the pair has value contrast
	const target = fromLCh(clamp(a.L >= 0.6 ? a.L - 0.25 : a.L + 0.25, 0.2, 0.9), C, h);
	const [comp] = pick(pool.filter((o) => ok(o).C >= NEUTRAL_C), (o) => dOk(ok(o), target), 1, [c]);
	if (!comp) return finish([c], c, pool);
	const b = ok(comp);
	const out = [c];
	for (let i = 1; i < 8; i++) {
		const t = i / 8;
		const p = { L: a.L + (b.L - a.L) * t, a: a.a + (b.a - a.a) * t, b: a.b + (b.b - a.b) * t };
		out.push(...pick(pool, (o) => dOk(ok(o), p), 1, [...out, comp]));
	}
	out.push(comp);
	return finish(out, c, pool);
}

/* 淡墨: same-hue ladder, 4 lighter + 4 darker at equal lightness steps */
function dilution(c, pool) {
	const a = ok(c);
	const TRAD_WHITES = ["缟羽", "皦玉", "吉量"];
	const TRAD_BLACKS = ["绀蝶", "京元", "深大青"];
	let tol = hueTol(a.C);
	const inWindow = (o) => {
		const p = ok(o);
		return a.C >= NEUTRAL_C ? hueDiff(p.h, a.h) <= tol : p.C < NEUTRAL_C * 1.5;
	};
	let cands = pool.filter(inWindow);
	while (
		a.C >= NEUTRAL_C &&
		tol < 180 &&
		(cands.filter((o) => ok(o).L > a.L).length < 4 || cands.filter((o) => ok(o).L < a.L).length < 4)
	) {
		tol = Math.min(180, tol * 1.6);
		cands = pool.filter(inWindow);
	}
	const ladder = (side, chosen) => {
		const sideC = cands.filter((o) => (side > 0 ? ok(o).L > a.L + 0.02 : ok(o).L < a.L - 0.02));
		if (!sideC.length) return [];
		const end = side > 0 ? Math.min(0.97, Math.max(...sideC.map((o) => ok(o).L))) : Math.max(0.15, Math.min(...sideC.map((o) => ok(o).L)));
		const got = [];
		for (let i = 1; i <= 4; i++) {
			const t = a.L + ((end - a.L) * i) / 4;
			const [best] = pick(
				sideC,
				(o) => Math.abs(ok(o).L - t) + Math.abs(ok(o).C - a.C) * 0.5 + (hueDiff(ok(o).h, a.h) / 180) * 0.1,
				1,
				[...chosen, ...got],
			);
			if (best) got.push(best);
		}
		return got;
	};
	const lights = ladder(1, [c]);
	const darks = ladder(-1, [c, ...lights]);
	const pad = (names, have, extra) => {
		names.forEach((n) => {
			const o = pool.find((x) => x.nameHans === n);
			if (o && extra.length + have.length < 4 && distinct(o, [c, ...lights, ...darks, ...extra])) extra.push(o);
		});
		return extra;
	};
	const padLight = lights.length < 4 ? pad(TRAD_WHITES, lights, []) : [];
	const padDark = darks.length < 4 ? pad(TRAD_BLACKS, darks, []) : [];
	return finish([...lights, ...padLight, c, ...darks, ...padDark], c, cands.length >= 8 ? cands : pool);
}

/* 烟雨: a hue wheel at the anchor's own lightness and a muted chroma, 40 degrees apart */
function misty(c, pool) {
	const a = ok(c);
	const L = clamp(a.L, 0.55, 0.88);
	const C = clamp(a.C, 0.04, 0.1);
	const slots = new Map([[0, c]]);
	[1, -1, 2, -2, 3, -3, 4, -4].forEach((k) => {
		const t = fromLCh(L, C, a.h + 40 * k);
		const [best] = pick(
			pool.filter((o) => ok(o).C >= NEUTRAL_C),
			(o) => dOk(ok(o), t),
			1,
			[...slots.values()],
		);
		if (best) slots.set(k, best);
	});
	const ordered = [...slots.entries()].sort((p, q) => p[0] - q[0]).map(([, o]) => o);
	return finish(ordered, c, pool);
}

export function calculatePalette(key, c, db, termIdx = () => -1) {
	if (!c) return [];
	const pool = db.filter((o) => o.hex !== c.hex && distinct(o, [c]));
	switch (key) {
		case "classy":
			return classy(c, pool);
		case "spot":
			return spot(c, pool, termIdx);
		case "five":
			return five(c, pool, termIdx);
		case "complementary":
			return complementary(c, pool);
		case "dilution":
			return dilution(c, pool);
		default:
			return misty(c, pool);
	}
}

/** Wada combos containing color c: [{ id, colors: [color, ...] }], smaller combos first. */
export function getWadaCombos(c, db, combos) {
	if (!c || !combos) return [];
	const byHex = new Map(db.filter((o) => o.source === "wada").map((o) => [o.hex, o]));
	return combos
		.filter((cb) => cb.hex.includes(c.hex))
		.map((cb) => ({ id: cb.id, colors: cb.hex.map((h) => byHex.get(h)).filter(Boolean) }))
		.sort((p, q) => p.colors.length - q.colors.length || p.id - q.id);
}
