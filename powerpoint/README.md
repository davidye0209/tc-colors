# PowerPoint kit (中日传统色)

| File | Use |
|---|---|
| `theme-colors.xml` | The 12 theme slots (Bg1 白色, Text1 瑾瑜, Bg2 黄丹, Text2 珊瑚赫, Accent1-6 鸦雏 迷楼灰 青冥 翠微 柘黄 铜青, hyperlink 青冥, followed 鸦雏). Enter the hex values via Design > Variants > Colors > Customize Colors. |
| `中日传统色 PPT 10x6.png` | Image Palettes tab of the macOS color panel (Add Image...). 46x50 px flat blocks, sRGB, pixels verified. Columns = 瑾瑜 鸦雏 迷楼灰 珊瑚赫 纁黄 黄丹 柘黄 翠微 铜青 青冥; rows = step 1 (lightest) to 6 (darkest), step 4 = the base color. |
| `中日传统色 PPT 10x6.clr` | Same 60 colors as a color list (copy to `~/Library/Colors/`; small icons, named `step.column name`). |
| `swatch-10x6.csv` / `.json` | The 60 colors (step, column, name, hex); the JSON feeds the swift scripts. |
| `gradients.html`, `palette_images.html` | Legends (hover for name and hex). |

Rebuild (repo root): `node --no-warnings scripts/powerpoint/build_gradients.mjs`, then
`swift scripts/powerpoint/make_clr.swift powerpoint/swatch-10x6.json powerpoint`,
`swift scripts/powerpoint/make_palette_images.swift powerpoint/swatch-10x6.json powerpoint 10 6 46 50`,
`node --no-warnings scripts/powerpoint/build_palette_images_preview.mjs`.
`theme-colors.xml` is hand-written (not generated).
