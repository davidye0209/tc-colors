/* Pure color math (no DOM). OKLab / OKLCH, Bjorn Ottosson 2020. */

const lin = (v) => {
	v /= 255;
	return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
};

const cache = new Map();

/** hex -> { L (0..1), a, b, C (chroma), h (hue degrees 0..360) }. Memoized. */
export function oklab(hex) {
	const key = hex.toUpperCase();
	let o = cache.get(key);
	if (o) return o;
	const r = lin(parseInt(key.slice(1, 3), 16));
	const g = lin(parseInt(key.slice(3, 5), 16));
	const bl = lin(parseInt(key.slice(5, 7), 16));
	const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl);
	const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl);
	const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	o = { L, a, b, C: Math.hypot(a, b), h: ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360 };
	cache.set(key, o);
	return o;
}

/** Euclidean distance in OKLab (~0.02 is about one just-noticeable difference). */
export function dOk(p, q) {
	return Math.hypot(p.L - q.L, p.a - q.a, p.b - q.b);
}

/** Smallest angle between two hues, 0..180. */
export function hueDiff(h1, h2) {
	const d = Math.abs(h1 - h2) % 360;
	return d > 180 ? 360 - d : d;
}

/** Signed hue offset from h1 to h2 in (-180, 180]. */
export function hueSigned(h1, h2) {
	let d = (h2 - h1) % 360;
	if (d > 180) d -= 360;
	if (d <= -180) d += 360;
	return d;
}

/** OKLCH target -> OKLab point (for distance comparisons). */
export function fromLCh(L, C, h) {
	const r = (h * Math.PI) / 180;
	return { L, a: C * Math.cos(r), b: C * Math.sin(r), C, h: ((h % 360) + 360) % 360 };
}

/* ---------- color-vision deficiency, contrast, painter's wheel ---------- */

/** sRGB hex -> linear RGB [0..1]^3. */
export function hexLin(hex) {
	return [1, 3, 5].map((i) => lin(parseInt(hex.slice(i, i + 2), 16)));
}

/** Linear RGB -> sRGB hex (clamped). */
export function linHex(v) {
	const g = (x) => (x <= 0.0031308 ? 12.92 * x : 1.055 * Math.pow(x, 1 / 2.4) - 0.055);
	return "#" + v.map((x) => Math.round(Math.min(1, Math.max(0, g(Math.min(1, Math.max(0, x))))) * 255).toString(16).padStart(2, "0")).join("").toUpperCase();
}

/** CVD simulation matrices, Machado et al. 2009, severity 1.0, applied in linear RGB. */
export const CVD = {
	deutan: [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
	protan: [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
	tritan: [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const cvdCache = new Map();

/** hex as seen with a color-vision deficiency ("deutan" | "protan" | "tritan"). Memoized. */
export function cvdHex(hex, type) {
	const key = hex + type;
	let o = cvdCache.get(key);
	if (!o) {
		const v = hexLin(hex);
		o = linHex(CVD[type].map((r) => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]));
		cvdCache.set(key, o);
	}
	return o;
}

/** Worst-case OKLab distance across normal, deutan and protan vision. */
export function dSafe(h1, h2) {
	let d = dOk(oklab(h1), oklab(h2));
	for (const t of ["deutan", "protan"]) d = Math.min(d, dOk(oklab(cvdHex(h1, t)), oklab(cvdHex(h2, t))));
	return d;
}

/** WCAG 2.x relative luminance and contrast ratio. */
export function luminance(hex) {
	const [r, g, b] = hexLin(hex);
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
export function contrast(h1, h2) {
	const a = luminance(h1);
	const b = luminance(h2);
	return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/* Painter's (RYB, Itten-style) wheel: red<->green, blue<->orange, yellow<->violet.
 * Piecewise map from HSL hue; an approximation used for classic complementary rules. */
const RGB_H = [0, 35, 60, 120, 180, 240, 300, 360];
const RYB_H = [0, 60, 120, 180, 210, 240, 300, 360];

/** hex -> RYB hue angle 0..360. */
export function ryb(hex) {
	const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
	const mx = Math.max(r, g, b);
	const d = mx - Math.min(r, g, b);
	let h = 0;
	if (d) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
	h = (h * 60 + 360) % 360;
	for (let i = 0; i < RGB_H.length - 1; i++)
		if (h <= RGB_H[i + 1]) return RYB_H[i] + ((h - RGB_H[i]) / (RGB_H[i + 1] - RGB_H[i])) * (RYB_H[i + 1] - RYB_H[i]);
	return 0;
}
