// Usage (repo root): node --no-warnings scripts/build_npg.mjs -> mockups/npg.html + npg/npg-snapped.csv
// NPG Review extended palette (9 hues x 6 steps + 2 neutrals) and Regeneron-style soft series, snapped to our set.
import fs from "node:fs";
import vm from "node:vm";
import { oklab, dOk, cvdHex, dSafe } from "../js/color-math.js";
const ctx = { window: {} };
vm.runInNewContext(fs.readFileSync("colors_db.js", "utf8"), ctx);
const DB = ctx.window.colorsDatabase;
const K = (h) => (typeof h === "string" ? oklab(h) : h);
const D = (a, b) => dOk(K(a), K(b));

const REVIEW = {
	Stone: "F5F3EC DFDACA C2BCA6 A09B84 7C7962 585645", Grey: "E9E9EE C8CCD6 98A0B0 6B7487 465063 222E40",
	Olive: "F5F2AD DEE164 C7CA05 9DA604 6B7810 3A4912", Green: "D2E3C2 9CC877 63AF43 388D2A 1E6E24 124118",
	Teal: "C9E5EC 8FCBD2 48B0B7 00909E 006B7B 003E4E", Blue: "C8E5F8 94C7EB 5395CE 006FB3 004E8C 002B5C",
	Purple: "E5D2E6 C99FC9 AE6CAE 96408B 741E6B 49144A", Red: "F8D0CE EC9E9E DB6362 C73638 9A2322 711412",
	Orange: "FADAB7 F8B671 F28D35 E86B00 B64800 852E00", Yellow: "FCEEC0 F4DA7E E9C245 CA9B21 9C750E 6E530B",
	Skin: "F7E3D5 D6B8A1 B6937A 8D6B59 6B4E40 422E24",
};
for (const k in REVIEW) REVIEW[k] = REVIEW[k].split(" ").map((x) => "#" + x);

// snap a light->dark ramp: nearest set color, unused, strictly darker than previous step (gap 0.02)
function snapRamp(targets) {
	const out = [];
	for (const t of targets) {
		const prev = out.length ? K(out[out.length - 1].hex).L : 9;
		const used = new Set(out.map((o) => o.hex));
		const c = DB.filter((o) => !used.has(o.hex) && prev - K(o.hex).L >= 0.02).sort((a, b) => D(a.hex, t) - D(b.hex, t))[0];
		out.push(c);
	}
	return out;
}
const snapOne = (t) => DB.slice().sort((a, b) => D(a.hex, t) - D(b.hex, t))[0];
const ink = (h) => (K(h).L > 0.62 ? "#1E2732" : "#FFFFFF");
const cell = (h, name, err) => `<i style="background:${h};color:${ink(h)}">${name || ""}<small>${h}${err != null ? " Δ" + err.toFixed(3) : ""}</small></i>`;

// A. ramps
const ramps = {}, rows = [];
let errs = [];
for (const [n, t] of Object.entries(REVIEW)) {
	const s = snapRamp(t);
	ramps[n] = s;
	s.forEach((c, i) => { const e = D(c.hex, t[i]); errs.push(e); rows.push([n, i + 1, t[i], c.hex, c.nameHans, c.source || "old", e.toFixed(3)]); });
}
const meanE = errs.reduce((a, b) => a + b) / errs.length;
console.log("ramps snap Δ mean", meanE.toFixed(3), "max", Math.max(...errs).toFixed(3), "n>0.06:", errs.filter((e) => e > 0.06).length, "/", errs.length);
const Lstep = (arr) => arr.slice(1).map((x, i) => K(arr[i]).L - K(x).L);
const unevenOrig = Object.values(REVIEW).map((r) => { const s = Lstep(r); return Math.max(...s) - Math.min(...s); });
const unevenSnap = Object.values(ramps).map((r) => { const s = Lstep(r.map((c) => c.hex)); return Math.max(...s) - Math.min(...s); });
const mean = (a) => a.reduce((x, y) => x + y) / a.length;
console.log("L-step spread (max-min) mean: orig", mean(unevenOrig).toFixed(3), "snapped", mean(unevenSnap).toFixed(3));

// B. series: Review step-4 hues vs snapped
const SER = ["Blue", "Orange", "Teal", "Purple", "Yellow", "Red", "Green"];
const serT = SER.map((n) => REVIEW[n][3]);
const serS = serT.map(snapOne);
const stats = (list) => {
	const o = {};
	for (const t of ["normal", "deutan", "protan"]) {
		let m = 9, p = "";
		for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) {
			const a = t === "normal" ? list[i] : cvdHex(list[i], t), b = t === "normal" ? list[j] : cvdHex(list[j], t);
			const d = D(a, b); if (d < m) { m = d; p = i + "-" + j; }
		}
		o[t] = [m, p];
	}
	return o;
};
const fmt = (s) => Object.entries(s).map(([k, [m, p]]) => `${k} ${m.toFixed(3)} (${p})`).join(", ");
console.log("series Review:", fmt(stats(serT)));
console.log("series snapped:", fmt(stats(serS.map((c) => c.hex))));
// 7-hue series: reorder-free alternative swapping Green->Okabe bluish green #009E73 and Teal->sky? report only
// CVD-aware snap: coordinate ascent over candidates within TOL of each target, maximize worst-case pair dSafe
function cvdSnap(targets, tol) {
	const cands = targets.map((t) => DB.filter((o) => D(o.hex, t) <= tol).sort((a, b) => D(a.hex, t) - D(b.hex, t)).slice(0, 14));
	let pick = cands.map((c) => c[0]);
	const score = (L) => { let m = 9; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) m = Math.min(m, dSafe(L[i].hex, L[j].hex)); return m; };
	let best = score(pick);
	for (let it = 0; it < 6; it++) for (let i = 0; i < pick.length; i++) for (const c of cands[i]) {
		const t2 = pick.slice(); t2[i] = c; const sc = score(t2); if (sc > best + 1e-9) { best = sc; pick = t2; }
	}
	return pick;
}
const serC = cvdSnap(serT, 0.08);
console.log("series CVD-aware snap (tol 0.08):", serC.map((c, i) => c.hex + " " + c.nameHans + " Δ" + D(c.hex, serT[i]).toFixed(3)).join(" | "));
console.log("  ", fmt(stats(serC.map((c) => c.hex))));
const alt = serT.slice(); alt[2] = "#56B4E9"; alt[6] = "#009E73";
console.log("series Review w/ Okabe sky+bluish green:", fmt(stats(alt)));
const altS = alt.map(snapOne);
console.log("  snapped:", fmt(stats(altS.map((c) => c.hex))));

// C. Regeneron anchors vs ours
const REG = [["Slate Blue", "#5B75A3"], ["Forest Green", "#4A8266"], ["Sage", "#98C99E"], ["Sand", "#EBC890"], ["Dusty Rose", "#A97274"], ["Light Grey", "#D4D4D4"]];
const regS = REG.map(([n, h]) => { const c = snapOne(h); return [n, h, c, D(c.hex, h)]; });
console.log("regeneron snap:", regS.map(([n, h, c, e]) => `${n} ${h}->${c.hex} ${c.nameHans} Δ${e.toFixed(3)}`).join(" | "));
// soft series from our strong series: same hue, C*0.55 (cap 0.08), L pulled toward 0.6
import { fromLCh } from "../js/color-math.js";
const STRONG = ["#3271AE", "#C12C1F", "#4C8045", "#C67915", "#A76283", "#3D8E86", "#EA5514", "#6B798E", "#BA5140"];
const softT = STRONG.map((h) => { const p = K(h); return fromLCh(p.L + (0.62 - p.L) * 0.5, Math.min(0.08, p.C * 0.55), p.h); });
const softS = softT.map(snapOne);
console.log("soft series:", softS.map((c) => c.hex + " " + c.nameHans).join(" | "));
console.log("soft series Δ stats:", fmt(stats(softS.map((c) => c.hex))));
console.log("regeneron-set stats (orig):", fmt(stats(REG.map((r) => r[1]))), "| snapped:", fmt(stats(regS.map((r) => r[2].hex))));


// D. soft-6 options without teal: slate, olive-green, sand, rose, mauve, grey
const T6 = {
	"Regeneron as-is": REG.map((r) => r[1]),
	"No teal (olive green, mauve; sage dropped)": ["#5B75A3", fromLCh(0.58, 0.07, 130), "#EBC890", "#A97274", fromLCh(0.62, 0.07, 330), "#D4D4D4"].map((x) => (typeof x === "string" ? x : x)),
};
const pickSoft = (targets, tol) => { const objs = targets.map((t) => (typeof t === "string" ? t : t)); const cands = objs.map((t) => DB.filter((o) => D(o.hex, t) <= tol).sort((a, b) => D(a.hex, t) - D(b.hex, t)).slice(0, 14)); let pick = cands.map((c) => c[0]); const sc = (L) => { let m = 9; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) m = Math.min(m, dSafe(L[i].hex, L[j].hex)); return m; }; let b = sc(pick); for (let it = 0; it < 6; it++) for (let i = 0; i < pick.length; i++) for (const c of cands[i]) { const t2 = pick.slice(); t2[i] = c; const x = sc(t2); if (x > b + 1e-9) { b = x; pick = t2; } } return pick; };
const soft6 = {};
for (const [n, t] of Object.entries(T6)) {
	const near = t.map(snapOne), cv = pickSoft(t, 0.06);
	soft6[n] = { t, near, cv };
	console.log(n, "| nearest:", near.map((c) => c.hex + " " + c.nameHans).join(" "), "|", fmt(stats(near.map((c) => c.hex))));
	console.log("   CVD-aware:", cv.map((c, i) => c.hex + " " + c.nameHans + " Δ" + D(c.hex, typeof t[i] === "string" ? t[i] : t[i]).toFixed(3)).join(" | "), "|", fmt(stats(cv.map((c) => c.hex))));
}

// E. final soft-7: purple 拂紫绵, dark neutral 瑾瑜, grey options
const F = ["#5976BA", "#6C8650", "#E1C199", "#B27777", "#7E527F", "#1E2732"]; // grey slot appended below
const greyC = DB.filter((o) => { const p = K(o.hex); return p.C <= 0.03 && p.L >= 0.6 && p.L <= 0.9; }).map((o) => { let m = 9, w = ""; for (const b of F) { const d = dSafe(o.hex, b); if (d < m) { m = d; w = b; } } const p = K(o.hex); return { o, m, w, L: p.L, C: p.C, h: p.h }; }).sort((a, b) => b.m - a.m);
const greys = [greyC.find((g) => g.o.hex === "#D8D1C5"), ...greyC.slice(0, 5)].filter(Boolean);
console.log("grey options (worst-case Δ vs other 6):", greys.map((g) => `${g.o.hex} ${g.o.nameHans} L${g.L.toFixed(2)} C${g.C.toFixed(3)} h${g.h.toFixed(0)} min${g.m.toFixed(3)}(${g.w})`).join("\n  "));
const finals = greys.map((g) => { const hex = [...F.slice(0, 5), g.o.hex, F[5]]; return { g, hex }; });
finals.forEach((f) => console.log(f.g.o.hex, fmt(stats(f.hex))));
const chartMock = (cols) => `<svg width="420" height="150" style="background:#fff;border:1px solid #0002"><g>${cols.map((c, i) => `<rect x="${14 + i * 24}" y="${110 - (20 + ((i * 37) % 60))}" width="18" height="${20 + ((i * 37) % 60)}" fill="${c}"/>`).join("")}</g>${cols.map((c, i) => `<polyline fill="none" stroke="${c}" stroke-width="2.5" points="${[0, 1, 2, 3, 4].map((x) => `${200 + x * 50},${30 + ((i * 29 + x * 17 + i * x * 5) % 80)}`).join(" ")}"/>`).join("")}</svg>`;

fs.writeFileSync("npg/npg-snapped.csv", "hue,step,review_hex,our_hex,our_name,source,dOK\n" + rows.map((r) => r.join(",")).join("\n") + "\n");

// schematic mock: 3 boxes + arrows using step 1 fill / step 4 stroke-ish / step 6 text
const mock = (get, label) => {
	const hues = ["Blue", "Teal", "Green", "Orange", "Red", "Purple"];
	const box = (h, x) => `<g><rect x="${x}" y="20" width="96" height="56" rx="8" fill="${get(h, 0)}" stroke="${get(h, 3)}" stroke-width="2"/><text x="${x + 48}" y="54" text-anchor="middle" font-size="13" fill="${get(h, 5)}">${h}</text></g>`;
	return `<div><div class=k>${label}</div><svg width="720" height="100" style="background:#fff;border:1px solid #0002">${hues.map((h, i) => box(h, 12 + i * 116)).join("")}${hues.slice(1).map((h, i) => `<path d="M${12 + i * 116 + 96} 48 H${12 + (i + 1) * 116}" stroke="${get("Grey", 3)}" stroke-width="2"/>`).join("")}</svg></div>`;
};
const CSS = `body{font:13px/1.4 system-ui,"PingFang SC",sans-serif;margin:0;padding:16px 24px 60px;background:#f5f2ea;color:#222}h2{font-size:15px;border-bottom:1px solid #d8d2c4;margin:26px 0 6px}
.g{display:grid;grid-template-columns:70px repeat(6,104px);width:max-content;border:1px solid #0002;margin-bottom:6px}.g b{font-size:12px;padding:4px;align-self:center}
.g i{display:block;height:50px;padding:3px 4px;font-style:normal;font-size:11px;line-height:1.2;box-sizing:border-box}.g i small{display:block;font-size:9px;opacity:.8}
.k{color:#666;font-size:12px;margin:4px 0}.row{display:flex;gap:0}.row i{width:104px;height:64px;padding:3px 4px;font-style:normal;font-size:11px;box-sizing:border-box}.row i small{display:block;font-size:9px;opacity:.8}`;
const gridHtml = (get) => Object.keys(REVIEW).map((n) => `<div class=g><b>${n}</b>${[0, 1, 2, 3, 4, 5].map((i) => get(n, i)).join("")}</div>`).join("");
const html = `<!doctype html><html lang=zh><meta charset=utf-8><title>NPG palettes</title><style>${CSS}</style>
<h1 style="font-size:16px">NPG palettes in our colorspace</h1>
<p class=k>Snap Δ = OKLab distance to the Review hex. Mean ${meanE.toFixed(3)}, max ${Math.max(...errs).toFixed(3)} (≈0.02 = one JND). Ramps: unique per ramp, strictly darker per step.</p>
<h2>1 · Schematic: Review original vs ours <small>fill = step 1, stroke = step 4, text = step 6</small></h2>
${mock((h, i) => REVIEW[h][i], "Review original")}${mock((h, i) => ramps[h][i].hex, "Snapped to our set")}
<h2>2 · Review extended ramps, snapped <small>left-to-right: step 1 → 6; each pair: original row then ours</small></h2>
${Object.keys(REVIEW).map((n) => `<div class=g><b>${n}<br><small class=k>Review</small></b>${REVIEW[n].map((h) => cell(h)).join("")}</div><div class=g style="margin-bottom:14px"><b>${n}<br><small class=k>ours</small></b>${ramps[n].map((c, i) => cell(c.hex, c.nameHans + (c.source === "wada" ? " 和" : ""), D(c.hex, REVIEW[n][i]))).join("")}</div>`).join("")}
<h2>3 · Series (strong) <small>Review step-4 hues → snapped</small></h2>
<div class=k>Review: ${SER.join(", ")}</div><div class=row>${serT.map((h) => cell(h)).join("")}</div>
<div class=k>Ours</div><div class=row>${serS.map((c, i) => cell(c.hex, c.nameHans, D(c.hex, serT[i]))).join("")}</div>
<div class=k>Ours, CVD-aware (≤0.08 from Review hex, maximize worst-case pair)</div><div class=row>${serC.map((c, i) => cell(c.hex, c.nameHans, D(c.hex, serT[i]))).join("")}</div>
<div class=k>CVD min Δ (pair indexes follow order above) — Review: ${fmt(stats(serT))}<br>ours nearest: ${fmt(stats(serS.map((c) => c.hex)))}<br>ours CVD-aware: ${fmt(stats(serC.map((c) => c.hex)))}</div>
<h2>4 · Soft series <small>Regeneron anchors vs our soft series (strong series hue, chroma ×0.55 capped 0.08, L pulled halfway to 0.62)</small></h2>
<div class=k>Regeneron core</div><div class=row>${REG.map(([n, h]) => cell(h, n)).join("")}</div>
<div class=k>Regeneron snapped to our set</div><div class=row>${regS.map(([n, h, c, e]) => cell(c.hex, c.nameHans, e)).join("")}</div>
<div class=k>Our soft series (9, same order as strong series)</div><div class=row>${softS.map((c) => cell(c.hex, c.nameHans)).join("")}</div>
<div class=k>CVD min Δ — Regeneron: ${fmt(stats(REG.map((r) => r[1])))}<br>soft: ${fmt(stats(softS.map((c) => c.hex)))}</div>
<h2>5 · Soft 6, no teal</h2>
${Object.entries(soft6).map(([n, o]) => `<div class=k><b>${n}</b> — target</div><div class=row>${o.t.map((h) => cell(typeof h === "string" ? h : "#888888")).join("")}</div><div class=k>nearest snap: ${fmt(stats(o.near.map((c) => c.hex)))}</div><div class=row>${o.near.map((c) => cell(c.hex, c.nameHans)).join("")}</div><div class=k>CVD-aware (≤0.06): ${fmt(stats(o.cv.map((c) => c.hex)))}</div><div class=row>${o.cv.map((c) => cell(c.hex, c.nameHans)).join("")}</div>`).join("")}
<div class=k>Our strong series for reference</div><div class=row>${STRONG.map((h) => cell(h)).join("")}</div>
<h2>6 · Soft 7 (final candidate) <small>苍苍, 葱倩, 赤璋, 绛纱, 拂紫绵, grey, 瑾瑜 — rows differ only in the grey slot</small></h2>
${finals.map((f) => `<div class=k><b>grey = ${f.g.o.nameHans} ${f.g.o.hex}</b> (L ${f.g.L.toFixed(2)}, C ${f.g.C.toFixed(3)}) · ${fmt(stats(f.hex))}</div><div class=row>${f.hex.map((h) => { const o = DB.find((x) => x.hex.toUpperCase() === h.toUpperCase()); return cell(h, o ? o.nameHans : ""); }).join("")}</div>${chartMock(f.hex)}`).join("")}
</html>`;
fs.writeFileSync("mockups/npg.html", html);
console.log("wrote mockups/npg.html, npg/npg-snapped.csv");
