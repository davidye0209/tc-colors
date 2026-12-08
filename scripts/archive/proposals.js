/* Proposed palettes (mockup only, not loaded by the app).
 * Browser script, no imports: build_proposals.mjs inlines color-math.js and palette-engine.js first,
 * so oklab, dOk, hueDiff, fromLCh, pick, distinct, hueTol, NEUTRAL_C, MIN_SEP are globals here.
 * Each generator returns { items: [{ c, role, w }], note } where w is relative area. */

const P_ok = (c) => oklab(c.hex);
const P_clamp = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const ROLE = { main: "主", ground: "地", support: "辅", accent: "点", member: "" };

/* ---------- derived labels for Wada colors ---------- */

/** Five-element rule from OKLCH. Agrees with the book's labels on 317/384 old colors (82.6%). */
function elemRule(c) {
	const p = P_ok(c);
	if (p.C < 0.035) return p.L > 0.7 ? "metal" : p.L < 0.45 ? "water" : "earth";
	if (p.L < 0.4) return "water";
	if (p.h >= 300 && p.h < 340) return "water";
	if (p.h < 60 || p.h >= 340) return "fire";
	if (p.h < 115) return "earth";
	return "wood";
}
const elemOf = (c) => c.fiveElements || elemRule(c);

/** Solar term: own label, or the nearest old color's term for Wada colors. */
function makeTermOf(db) {
	const old = db.filter((o) => o.source !== "wada");
	const memo = new Map();
	return (c) => {
		if (c.source !== "wada") return c.categoryHans;
		if (!memo.has(c.hex)) {
			let best = old[0];
			let bd = 9;
			old.forEach((o) => {
				const d = dOk(P_ok(o), P_ok(c));
				if (d < bd) [bd, best] = [d, o];
			});
			memo.set(c.hex, best.categoryHans);
		}
		return memo.get(c.hex);
	};
}

/* ---------- 点染: learned from Wada combos ---------- */
/* One vivid accent over muted grounds, wide lightness range, at least one opposed hue.
 * Wada 4-color medians (CIELCh): L range 48, opposed-hue share 46%, 82% span 3+ categories. */
function dianran(c, pool) {
	const a = P_ok(c);
	const vivid = a.C >= 0.1;
	const used = [c];
	const take = (cands, score) => {
		const [o] = pick(cands, score, 1, used);
		if (o) used.push(o);
		return o;
	};
	if (vivid) {
		const g1 = take(pool.filter((o) => P_ok(o).C < 0.05 && P_ok(o).L > 0.8), (o) => Math.abs(P_ok(o).L - 0.9) + P_ok(o).C + hueDiff(P_ok(o).h, a.h) / 1800);
		const g2 = take(
			pool.filter((o) => { const p = P_ok(o); return p.C >= 0.03 && p.C < 0.085 && hueDiff(p.h, a.h) >= 110 && Math.abs(p.L - a.L) >= 0.18; }),
			(o) => Math.abs(P_ok(o).L - P_clamp(a.L - 0.25, 0.35, 0.75)) + P_ok(o).C,
		);
		const g3 = take(pool.filter((o) => P_ok(o).L < 0.42 && P_ok(o).C < 0.08), (o) => P_ok(o).L + P_ok(o).C);
		return {
			items: [
				{ c: g1, role: "ground", w: 45 },
				{ c: g2, role: "support", w: 28 },
				{ c: g3, role: "support", w: 15 },
				{ c, role: "accent", w: 12 },
			].filter((x) => x.c),
			note: "锚色鲜 → 作点色; 配浅灰地 + 对向浊色 + 深色压底",
		};
	}
	const acc = take(
		pool.filter((o) => { const p = P_ok(o); return p.C >= 0.12 && hueDiff(p.h, a.h) >= 100 && Math.abs(p.L - a.L) >= 0.12; }),
		(o) => -P_ok(o).C + Math.abs(P_ok(o).L - 0.6) * 0.3,
	);
	const g2 = take(
		pool.filter((o) => { const p = P_ok(o); return p.C < 0.07 && Math.abs(p.L - a.L) >= 0.3; }),
		(o) => P_ok(o).C + (hueDiff(P_ok(o).h, a.h) / 180) * 0.03,
	);
	const g3 = take(
		pool.filter((o) => { const p = P_ok(o); return p.C >= 0.04 && p.C < 0.1 && acc && hueDiff(p.h, P_ok(acc).h) < 50; }),
		(o) => Math.abs(P_ok(o).L - (a.L + P_ok(g2 || c).L) / 2),
	);
	return {
		items: [
			{ c, role: "ground", w: 45 },
			{ c: g2, role: "ground", w: 25 },
			{ c: g3, role: "support", w: 18 },
			{ c: acc, role: "accent", w: 12 },
		].filter((x) => x.c),
		note: "锚色浊 → 作地; 加对向鲜色点睛 + 明度反差的第二地色",
	};
}

/* ---------- 借和: transfer hand-picked Wada combos to any anchor ---------- */
/** Combos with a member within maxD of c. Matched member replaced by c; others optionally mapped to old colors. */
function borrowWada(c, db, combos, { maxD = 0.04, mapOld = false, n = 3 } = {}) {
	const wada = new Map(db.filter((o) => o.source === "wada").map((o) => [o.hex, o]));
	const old = db.filter((o) => o.source !== "wada");
	const a = P_ok(c);
	const hits = combos
		.map((cb) => {
			const cols = cb.hex.map((h) => wada.get(h)).filter(Boolean);
			let bi = -1;
			let bd = 9;
			cols.forEach((o, i) => {
				const d = dOk(P_ok(o), a);
				if (d < bd) [bd, bi] = [d, i];
			});
			return { id: cb.id, cols, bi, bd };
		})
		.filter((h) => h.bd <= maxD)
		.sort((p, q) => p.bd - q.bd || q.cols.length - p.cols.length);
	const seen = new Set();
	const out = [];
	for (const h of hits) {
		if (out.length >= n) break;
		const key = h.cols.map((o) => o.hex).sort().join();
		if (seen.has(key)) continue;
		seen.add(key);
		let fid = 0;
		const items = h.cols.map((o, i) => {
			if (i === h.bi) return { c, role: "main", w: 1, from: o };
			if (!mapOld) return { c: o, role: "member", w: 1 };
			let best = old[0];
			let bd = 9;
			old.forEach((x) => {
				const d = dOk(P_ok(x), P_ok(o));
				if (d < bd) [bd, best] = [d, x];
			});
			fid = Math.max(fid, bd);
			return { c: best, role: "member", w: 1, from: o };
		});
		out.push({ id: h.id, d: h.bd, fid, items });
	}
	return out;
}

/* ---------- 时令: colors of the anchor's season ---------- */
/** Pool = anchor's solar term ±1 (48 old colors). Farthest-point sampling from the anchor gives spread. */
function shiling(c, db, termOf, termIdx, n = 5) {
	const ti = termIdx(termOf(c));
	const near = (o) => {
		const j = termIdx(termOf(o));
		const d = Math.abs(ti - j);
		return Math.min(d, 24 - d) <= 1;
	};
	const pool = db.filter((o) => o.source !== "wada" && o.hex !== c.hex && near(o) && distinct(o, [c]));
	const chosen = [c];
	while (chosen.length < n && pool.length) {
		let best = null;
		let bd = -1;
		pool.forEach((o) => {
			if (chosen.includes(o) || !distinct(o, chosen)) return;
			const d = Math.min(...chosen.map((x) => dOk(P_ok(x), P_ok(o))));
			if (d > bd) [bd, best] = [d, o];
		});
		if (!best) break;
		chosen.push(best);
	}
	return { items: quietFirst(chosen, c), note: `${termOf(c)} ±1 节气 (${pool.length} 色) 中最大离散取样` };
}

/* ---------- 相生 / 相克 with rule labels ---------- */
const CYCLE = ["wood", "fire", "earth", "metal", "water"];
const ELEM_HANS = { wood: "木", fire: "火", earth: "土", metal: "金", water: "水" };
function wuxing(c, pool, mode) {
	const e = elemOf(c);
	const i = CYCLE.indexOf(e);
	// 相生: mother (生我) and child (我生). 相克: 克我 (i-2) and 我克 (i+2).
	const others = mode === "sheng" ? [CYCLE[(i + 4) % 5], CYCLE[(i + 1) % 5]] : [CYCLE[(i + 3) % 5], CYCLE[(i + 2) % 5]];
	const a = P_ok(c);
	const used = [c];
	const pickE = (el, k, score) => {
		const got = pick(pool.filter((o) => elemOf(o) === el), score, k, used);
		used.push(...got);
		return got;
	};
	// keep chroma near the anchor so the set reads as one family; spread lightness
	const sc = (tL) => (o) => Math.abs(P_ok(o).L - tL) + Math.abs(P_ok(o).C - a.C) * 1.5;
	const self = pickE(e, 1, sc(a.L > 0.6 ? a.L - 0.2 : a.L + 0.2));
	const m = pickE(others[0], 2, sc(a.L));
	const k = pickE(others[1], 2, sc(a.L));
	const items = quietFirst([c, ...self, ...m, ...k], c);
	const lab = (x) => ELEM_HANS[x];
	return {
		items,
		note:
			mode === "sheng"
				? `${lab(others[0])}生${lab(e)}生${lab(others[1])}${c.fiveElements ? "" : " (规则标注)"}`
				: `${lab(others[0])}克${lab(e)}克${lab(others[1])}${c.fiveElements ? "" : " (规则标注)"}`,
	};
}

/* ---------- common types ---------- */
/** Split complementary: anchor + two hues at ±150 deg, plus a neutral ground with the anchor's undertone. */
function splitComp(c, pool) {
	const a = P_ok(c);
	const h = a.C >= NEUTRAL_C ? a.h : 75;
	const C = P_clamp(a.C, 0.06, 0.12);
	const used = [c];
	const near = (t) => {
		const [o] = pick(pool.filter((x) => P_ok(x).C >= NEUTRAL_C), (x) => dOk(P_ok(x), t), 1, used);
		if (o) used.push(o);
		return o;
	};
	const L2 = P_clamp(a.L >= 0.6 ? a.L - 0.18 : a.L + 0.18, 0.3, 0.88);
	const s1 = near(fromLCh(L2, C, h + 150));
	const s2 = near(fromLCh(P_clamp(a.L >= 0.6 ? a.L - 0.3 : a.L + 0.3, 0.25, 0.9), C * 0.8, h - 150));
	const [g] = pick(pool.filter((x) => P_ok(x).C < 0.035 && P_ok(x).L > 0.85), (x) => Math.abs(P_ok(x).L - 0.92) + hueDiff(P_ok(x).h, h) / 3600, 1, used);
	return {
		items: [
			{ c: g, role: "ground", w: 38 },
			{ c, role: "main", w: 30 },
			{ c: s1, role: "support", w: 20 },
			{ c: s2, role: "accent", w: 12 },
		].filter((x) => x.c),
		note: "h±150°, 第二分补色更暗更浊",
	};
}

/** Muted triad: anchor + h±120 at low chroma and similar lightness, plus one dark for structure. */
function triad(c, pool) {
	const a = P_ok(c);
	const h = a.C >= NEUTRAL_C ? a.h : 75;
	const used = [c];
	const near = (t) => {
		const [o] = pick(pool.filter((x) => P_ok(x).C >= NEUTRAL_C), (x) => dOk(P_ok(x), t), 1, used);
		if (o) used.push(o);
		return o;
	};
	const L = P_clamp(a.L, 0.5, 0.82);
	const t1 = near(fromLCh(L, 0.06, h + 120));
	const t2 = near(fromLCh(L - 0.05, 0.06, h - 120));
	const [d] = pick(pool.filter((x) => P_ok(x).L < 0.4), (x) => P_ok(x).C + hueDiff(P_ok(x).h, h) / 1800, 1, used);
	return {
		items: [
			{ c, role: "main", w: 40 },
			{ c: t1, role: "support", w: 24 },
			{ c: t2, role: "support", w: 22 },
			{ c: d, role: "ground", w: 14 },
		].filter((x) => x.c),
		note: "h±120°, 彩度压至 ~0.06 以免艳俗",
	};
}

/** Tone ladder: same hue and lightness, chroma stepping toward gray (淡墨 varies L; this varies C). */
function tone(c, pool) {
	const a = P_ok(c);
	if (a.C < 0.05) return { items: [{ c, role: "main", w: 1 }], note: "锚色彩度过低, 无褪色阶" };
	const tol = hueTol(a.C) + 10;
	const cands = pool.filter((o) => {
		const p = P_ok(o);
		return Math.abs(p.L - a.L) < 0.1 && (p.C < 0.03 || hueDiff(p.h, a.h) <= tol);
	});
	const out = [c];
	[0.72, 0.5, 0.3, 0.12].forEach((f) => {
		const [o] = pick(cands, (x) => Math.abs(P_ok(x).C - a.C * f) + Math.abs(P_ok(x).L - a.L) * 0.5, 1, out);
		if (o) out.push(o);
	});
	return { items: quietFirst(out, c), note: `同色相同明度, 彩度 ${a.C.toFixed(2)} → ~${(a.C * 0.12).toFixed(2)}` };
}

/* ---------- 同字: the range a name character covers ---------- */
const STOP = new Set([..."色子大老之"]);
function sameChar(c, db) {
	const freq = new Map();
	db.forEach((o) => [...new Set(o.nameHans)].forEach((k) => freq.set(k, (freq.get(k) || 0) + 1)));
	const chars = [...new Set(c.nameHans)].filter((k) => !STOP.has(k) && (freq.get(k) || 0) >= 3);
	if (!chars.length) return { items: [{ c, role: "main", w: 1 }], note: "名中无常见字", char: null };
	const ch = chars.sort((p, q) => freq.get(q) - freq.get(p))[0];
	const members = db.filter((o) => o.hex !== c.hex && o.nameHans.includes(ch));
	// widest coverage: farthest-point from the anchor
	const chosen = [c];
	while (chosen.length < 9) {
		let best = null;
		let bd = -1;
		members.forEach((o) => {
			if (chosen.includes(o) || !distinct(o, chosen)) return;
			const d = Math.min(...chosen.map((x) => dOk(P_ok(x), P_ok(o))));
			if (d > bd) [bd, best] = [d, o];
		});
		if (!best) break;
		chosen.push(best);
	}
	return {
		items: chosen.map((o) => ({ c: o, role: o === c ? "main" : "member", w: 1 })),
		note: `「${ch}」共 ${members.length + 1} 色, 取覆盖最广的 ${chosen.length}`,
		char: ch,
	};
}

/* ---------- area rule ---------- */
/** Larger area to quieter (lower chroma) colors, smallest to the most vivid; anchor keeps at least the median. */
function quietFirst(list, anchor) {
	const W = [34, 24, 18, 13, 11, 8, 6, 5, 4].slice(0, list.length);
	const sorted = [...list].sort((p, q) => P_ok(p).C - P_ok(q).C);
	return sorted.map((o, i) => ({ c: o, role: o === anchor ? "main" : P_ok(o).C >= 0.12 && i === sorted.length - 1 ? "accent" : "member", w: W[i] }));
}
