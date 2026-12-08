/* Kit mockup helpers (mockup only, not loaded by the app).
 * Browser script, no imports: build_kits.mjs / build_six.mjs inline color-math.js and palette-engine.js first,
 * so oklab, dOk, hueDiff, fromLCh, cvdHex, contrast, ryb, pick, distinct, hueTol, NEUTRAL_C,
 * nudge, shadeRamp, series, grays, uiKit, divergingPartner are globals here.
 * Method everywhere: design rule -> ideal OKLCH target -> snap to the nearest color in the set. */

const K = (c) => oklab(c.hex);
const kc = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const dSafeObj = (x, y) => dSafe(x.hex, y.hex);

function minPair(list, f = (x, y) => dOk(K(x), K(y))) {
	let m = 9;
	for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) m = Math.min(m, f(list[i], list[j]));
	return list.length > 1 ? m : null;
}
function seriesStats(list) {
	const p = list.map(K);
	return {
		n: list.length,
		normal: minPair(list),
		safe: minPair(list, dSafeObj),
		tritan: minPair(list, (x, y) => dOk(oklab(cvdHex(x.hex, "tritan")), oklab(cvdHex(y.hex, "tritan")))),
		Lr: [Math.min(...p.map((x) => x.L)), Math.max(...p.map((x) => x.L))],
		Cr: [Math.min(...p.map((x) => x.C)), Math.max(...p.map((x) => x.C))],
	};
}

/* ---------- ink dilution, 墨分五彩 (5 steps, mockup comparison) ---------- */
function inkRamp(c, pool, db) {
	const neutrals = db.filter((o) => K(o).C < 0.03);
	const paper = neutrals.reduce((p, q) => (K(q).L > K(p).L ? q : p));
	const ink = neutrals.reduce((p, q) => (K(q).L < K(p).L ? q : p));
	const a = K(c);
	const mix = (b, t) => ({ L: a.L + (b.L - a.L) * t, a: a.a + (b.a - a.a) * t, b: a.b + (b.b - a.b) * t });
	const steps = [["焦", ink, 0.55], ["浓", ink, 0.28], ["重", null, 0], ["淡", paper, 0.45], ["清", paper, 0.78]];
	const used = [c];
	return {
		paper,
		ink,
		steps: steps.map(([lab, to, t]) => {
			if (!to) return { lab, c, err: 0, anchor: true };
			const tgt = mix(K(to), t);
			const [o] = pick(pool, (x) => dOk(K(x), tgt), 1, used);
			if (o) used.push(o);
			return { lab, c: o, err: o ? dOk(K(o), tgt) : null };
		}),
	};
}

/* ---------- classic wheel harmonies (RYB) with 60-30-10 roles ---------- */
const HARM = {
	complementary: { t: "互补", d: [180] },
	split: { t: "分补", d: [150, 210] },
	triad: { t: "三角", d: [120, 240] },
	square: { t: "四方", d: [90, 180, 270] },
	analogous: { t: "类似", d: [-30, 30] },
};
function harmony(c, pool, key) {
	const a = K(c);
	const r0 = ryb(c.hex);
	const tC = kc(a.C, 0.06, 0.16);
	const chrom = pool.filter((o) => K(o).C >= 0.04);
	const used = [c];
	const parts = HARM[key].d.map((d, i) => {
		const tr = (r0 + d + 360) % 360;
		const tL = key === "analogous" ? a.L + (i ? 0.07 : -0.07) : a.L;
		const [o] = pick(chrom, (x) => hueDiff(ryb(x.hex), tr) / 30 + Math.abs(K(x).L - tL) * 2 + Math.abs(K(x).C - tC) * 3, 1, used);
		if (o) used.push(o);
		return { c: o, tr, err: o ? hueDiff(ryb(o.hex), tr) : null };
	});
	const [ground] = pick(pool.filter((o) => K(o).C < 0.035 && K(o).L > 0.88), (o) => Math.abs(K(o).L - 0.94) + hueDiff(K(o).h, a.h) / 3600, 1, used);
	return { r0, parts, ground };
}

/* ---------- chart kit ---------- */
function diverging(c, db) {
	const partner = divergingPartner(c, db);
	const ramp = (x) => shadeRamp(x, db.filter((o) => o.hex !== x.hex), { n: 4, lo: 0.3, hi: 0.86 }).map((s) => s.c).filter(Boolean);
	const L = ramp(c).reverse(); // dark -> light
	const R = ramp(partner); // light -> dark
	const [mid] = pick(db.filter((o) => K(o).C < 0.025 && K(o).L > 0.93), (o) => -K(o).L, 1, [...L, ...R]);
	return { partner, list: [...L, mid, ...R].filter(Boolean) };
}
function chartKit(c, db) {
	const ser = series(c, db);
	const gr = grays(c, db);
	const ramps = ser.slice(0, 4).map((s) => shadeRamp(s, db.filter((o) => o.hex !== s.hex), { n: 5, lo: 0.32, hi: 0.92 }));
	return { _db: db, series: ser, soft: series(c, db, { soft: true }), grays: gr, ramps, div: diverging(c, db), ref: gr[2].c };
}

/* ---------- PowerPoint theme: 12 Office slots ---------- */
function pptTheme(kit, c) {
	const g = kit.grays;
	const bg = g[0].c;
	const darks = shadeRamp(c, kit._db.filter((o) => o.hex !== c.hex), { n: 7 }).map((x) => x.c).filter((o) => o && K(o).L <= K(c).L);
	const linkC = [c, ...darks].find((o) => contrast(o.hex, bg.hex) >= 4.5) || g[4].c;
	const fol = kit.series.find((o) => o !== linkC && contrast(o.hex, bg.hex) >= 3) || g[3].c;
	return [
		["dk1", "Text / dark 1", g[4].c],
		["lt1", "Background / light 1", bg],
		["dk2", "Text / dark 2", pickDark(c, kit)],
		["lt2", "Background / light 2", g[1].c],
		...kit.series.slice(0, 6).map((o, i) => ["accent" + (i + 1), "Accent " + (i + 1), o]),
		["hlink", "Hyperlink", linkC],
		["folHlink", "Followed hyperlink", fol],
	];
}
/** Dark, low-chroma color in the anchor's hue (the role 青黛 plays in the r-plot-style kit). */
function pickDark(c, kit) {
	const a = K(c);
	const cand = kit._db.filter((o) => { const p = K(o); return p.L < 0.45 && p.L > 0.25 && p.C < 0.07; });
	const [o] = pick(cand, (x) => { const p = K(x); return Math.abs(p.L - 0.38) + (a.C >= NEUTRAL_C ? hueDiff(p.h, a.h) / 360 : 0) + Math.abs(p.C - 0.04); }, 1, []);
	return o || kit.grays[4].c;
}
function pptXml(slots, name) {
	return `<a:clrScheme name="${name}">\n` + slots.map(([k, , o]) => `  <a:${k}><a:srgbClr val="${o.hex.slice(1)}"/></a:${k}>`).join("\n") + "\n</a:clrScheme>";
}

/* ---------- web UI kit: engine roles + semantic colors (kit page only; 留白 drops them) ---------- */
function uiKitFull(c, db) {
	const u = uiKit(c, db);
	const a = K(c);
	const used = [c, u.primaryStrong, u.container, u.secondary, u.tertiary, ...u.accents, ...u.grays.map((x) => x.c)].filter(Boolean);
	const pool = db.filter((o) => o.hex !== c.hex && distinct(o, [c]));
	const SEM = [["success", 145, 0.55], ["warning", 75, 0.72], ["danger", 27, 0.55], ["info", 245, 0.55]];
	u.semantic = SEM.map(([k, hh, L]) => {
		if (k === "info" && a.C >= 0.06 && hueDiff(a.h, hh) < 35) return [k, c, "= primary"];
		const t = fromLCh(L, 0.13, hh);
		const [o] = pick(pool.filter((x) => K(x).C >= 0.07 && hueDiff(K(x).h, hh) < 25), (x) => dOk(K(x), t), 1, used);
		if (o) used.push(o);
		return [k, o, o ? "" : "missing"];
	});
	return u;
}

/* ---------- reference: the hand-built r-plot-style kit (all colors from this set) ---------- */
const HAND = {
	base: "#45465E",
	reference: "#A8A19C",
	series: ["#3271AE", "#C12C1F", "#4C8045", "#C67915", "#A76283", "#3D8E86", "#EA5514", "#6B798E", "#BA5140"],
};
