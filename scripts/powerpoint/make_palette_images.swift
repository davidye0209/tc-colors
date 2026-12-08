import AppKit
import CoreGraphics
import ImageIO
// Usage (repo root): swift scripts/make_palette_images.swift <json> <outdir> <cols> <rows> <cellW> <cellH>
// Renders each list in <json> as a flat-color grid PNG (sRGB, no text, no gaps, row-major, unused cells white) for the
// macOS color panel's Image Palettes tab, then reads every cell center back and checks it equals the intended color.
struct Item: Decodable { let name: String; let hex: String }
struct Group: Decodable { let list: String; let items: [Item] }
let a = CommandLine.arguments
let groups = try JSONDecoder().decode([Group].self, from: Data(contentsOf: URL(fileURLWithPath: a[1])))
let out = FileManager.default.currentDirectoryPath + "/" + a[2]
let cols = Int(a[3])!, rows = Int(a[4])!, cw = Int(a[5])!, ch = Int(a[6])!
try FileManager.default.createDirectory(atPath: out, withIntermediateDirectories: true)
let cs = CGColorSpace(name: CGColorSpace.sRGB)!
func rgb(_ hex: String) -> (UInt8, UInt8, UInt8) { let v = UInt32(hex.dropFirst(), radix: 16)!; return (UInt8((v >> 16) & 255), UInt8((v >> 8) & 255), UInt8(v & 255)) }
var bad = 0, total = 0
for g in groups {
	precondition(g.items.count <= cols * rows, "\(g.list) has \(g.items.count) colors > \(cols * rows) cells")
	let W = cols * cw, H = rows * ch
	let ctx = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
	ctx.setFillColor(CGColor(colorSpace: cs, components: [1, 1, 1, 1])!); ctx.fill(CGRect(x: 0, y: 0, width: W, height: H))
	for (i, it) in g.items.enumerated() {
		let (r, gg, b) = rgb(it.hex)
		ctx.setFillColor(CGColor(colorSpace: cs, components: [CGFloat(r) / 255, CGFloat(gg) / 255, CGFloat(b) / 255, 1])!)
		let x = (i % cols) * cw, y = H - ((i / cols) + 1) * ch // CG origin is bottom-left
		ctx.fill(CGRect(x: x, y: y, width: cw, height: ch))
	}
	let img = ctx.makeImage()!
	let url = URL(fileURLWithPath: out + "/" + g.list + ".png") as CFURL
	let dest = CGImageDestinationCreateWithURL(url, "public.png" as CFString, 1, nil)!
	CGImageDestinationAddImage(dest, img, nil); CGImageDestinationFinalize(dest)
	// read back the PNG (decoded to sRGB bytes) and verify every cell center
	let src = CGImageSourceCreateWithURL(url, nil)!
	let back = CGImageSourceCreateImageAtIndex(src, 0, nil)!
	let rc = CGContext(data: nil, width: W, height: H, bitsPerComponent: 8, bytesPerRow: 0, space: cs, bitmapInfo: CGImageAlphaInfo.premultipliedLast.rawValue)!
	rc.draw(back, in: CGRect(x: 0, y: 0, width: W, height: H))
	let px = rc.data!.assumingMemoryBound(to: UInt8.self), bpr = rc.bytesPerRow
	for (i, it) in g.items.enumerated() {
		let o = ((i / cols) * ch + ch / 2) * bpr + ((i % cols) * cw + cw / 2) * 4 // top-left origin rows
		let got = (px[o], px[o + 1], px[o + 2]), want = rgb(it.hex); total += 1
		if got != want { bad += 1; print("mismatch", g.list, i, it.hex, got) }
	}
	print("wrote", g.list + ".png", "\(W)x\(H)", g.items.count, "colors")
}
print("verified \(total) cells, \(bad) mismatches")
