import AppKit
// Reads mockups/colors_clr.json, writes one .clr per list into mockups/clr/ (run from repo root).
struct Item: Decodable { let name: String; let hex: String }
struct Group: Decodable { let list: String; let items: [Item] }
let groups = try JSONDecoder().decode([Group].self, from: Data(contentsOf: URL(fileURLWithPath: CommandLine.arguments.count > 1 ? CommandLine.arguments[1] : "mockups/colors_clr.json")))
let dir = FileManager.default.currentDirectoryPath + "/" + (CommandLine.arguments.count > 2 ? CommandLine.arguments[2] : "mockups/clr")
try FileManager.default.createDirectory(atPath: dir, withIntermediateDirectories: true)
for g in groups {
	let list = NSColorList(name: g.list)
	for it in g.items {
		let v = UInt32(it.hex.dropFirst(), radix: 16)!
		list.setColor(NSColor(srgbRed: CGFloat((v >> 16) & 255) / 255, green: CGFloat((v >> 8) & 255) / 255, blue: CGFloat(v & 255) / 255, alpha: 1), forKey: it.name)
	}
	if !list.write(toFile: dir + "/" + g.list + ".clr") { print("write failed:", g.list) }
}
print("wrote \(groups.count) lists to \(dir)")
