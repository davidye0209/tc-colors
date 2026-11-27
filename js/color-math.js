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
