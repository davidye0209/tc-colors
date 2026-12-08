# Handoff: Wada (Sanzo) colors into tc-colors

Branch `sanzo-merge` (off `main`). Pushed; PR #1 open (https://github.com/davidye0209/tc-colors/pull/1).

## Goal
1. Record the Wada colors with Chinese names. 2. Expand the color space. 3. Improve combos and palettes.

## Done
- **Source data** (Figma REST API, read-only token at `~/.config/figma/token`, never commit it):
  - Colors list `6n1CT4a258cm2yUSZMXzAI` node `0-1`: 159 colors with Japanese name, reading, English name, hex, 6 categories.
  - Combos `SnR4Vpkkps6kbOypI7W25b`: nodes `0-1` (2-color, 120), `55-5` (3-color, 120), `55-6` (4-color, 108), index `69-2` (RGB/CMYK/LAB).
  - Cross-checked: hex matches 159/159, every combo color resolves to the index, `USED IN` matches derived membership.
- **Novelty** (CIEDE2000 vs existing set, `sanzo/nn_to_old.csv`): 115/159 are >= 3 from every old color, 47 >= 5. Not incremental. 44 are < 3 and carry `dupOf`.
- **Merged into `colors_db.js`** (the only data file the app loads): 384 old + 159 Wada = 543. Old entries unchanged except the `recommended*` fields, now removed (the engine computes at runtime). `window.wadaCombos` holds 348 combos as hex lists.
- **Wada entry fields:** `source:"wada"`, `wadaNum`, `wadaCategory` (red/yellow/green/blue/purple/neutral), `nameJa`, `readingJa`, `dupOf` (if ΔE < 3). Empty: `term`, `fiveElements`, `namePy`, poem fields. `categoryHans` is the placeholder `和田`.
- **Names:** Japanese shinjitai converted to traditional (reverse OpenCC JPVariants), simplified via OpenCC `t2s`. No pinyin. Overrides set by user: 92 鵐色, 93 鵐萌木, 112 瓶伺, 26 莓色, 77 櫸櫨色, 151 堇蒲色.
- **Palettes rewritten in OKLab/OKLCH:** `js/color-math.js`, `js/palette-engine.js` (pure, no DOM). `js/palettes.js` now just calls the engine. Colors closer than 0.02 OKLab never share a palette. `getWadaCombos(color, db, combos)` returns a color's Wada combos. Old colors have none (Wada combos stay among Wada colors).
- **`js/hero.js`:** Wada colors show Japanese name and reading in place of a poem; blank citation when no poem.
- **Evaluation:** `node scripts/eval_palettes.mjs` compares the old logic (read from `main`) with the new one. On 384 old colors: near-twin pairs 5-64% -> 0%, 淡墨 step unevenness 0.91 -> 0.44. These are mechanical checks only.

- **Palettes redesigned (2026-11-27) and ported to `js/palette-engine.js`.** Same six keys, all 9 colors, returned in **block order** (index 0..8 = Mondrian blocks a..i). Rule: design rule -> ideal OKLCH target -> snap to the nearest color in the set.
  - 相依 `classy`: subtle variations. Lighter row on top (a b d), anchor in the big block c with same-lightness muted (f) / vivid (e) neighbors, darker row at the bottom (h g i).
  - 相生 `five`: chart series. 8 colors picked greedily to stay distinct under normal, deutan and protan vision (Machado 2009 simulation, in `color-math.js`), plus a reference gray. Blocks by area: series 1 (anchor) in c, ..., gray in g. Five-elements logic removed.
  - 淡墨 `dilution`: 9-step ramp, equal OKLab lightness steps 0.96 -> 0.24. Light side mixed toward paper (chroma falls), dark side keeps chroma. Reading order a b c d f e h g i.
  - 烟雨 `misty`: unchanged rules, now in hue-wheel order. Works for Wada anchors (snap distance median 0.025 vs 0.023 old) but 21% of Wada anchors are much more saturated than their mist.
  - 留白 `spot`: web UI kit (Material 3 tonal-spot idea, WCAG contrast). Blocks by area: background, surface, primary, container, secondary, muted text, text, tertiary, accent. Semantic colors dropped.
  - 交错 `complementary`: diverging. Anchor ramp dark -> light, light neutral, partner ramp light -> dark, in reading order. Partner = color near the painter's (RYB) complement that stays distinct for deutan readers.
  - `getWadaCombos` now sorts 4-color, then 2, then 3 (`WADA_COMBO_ORDER`), and returns `size`.
  - Checks on all 543 anchors: 9 distinct colors, anchor present, no near-twins, ~8 ms per anchor for all six. `eval_palettes.mjs`: 淡墨 step unevenness 0.44 -> 0.24.
  - `js/palettes.js` no longer sorts by `hsl.l` (one-line change, needed for block order).
- **r-plot-style kit (`~/.claude/skills/r-plot-style`), checked:** all 37 tokens are from this set. Its `PALETTE_SERIES` has near-identical pairs for red-green colorblind readers (柘黄/黄丹 0.007, 紫茎屏风/铜青 0.009 OKLab). The generated series median is 0.074.

## Combo analysis (computed in CIELCh, not the artist's RYB wheel)
Larger combos get more contrast: median lightness range 27 / 40 / 48 for 2/3/4 colors, opposed-hue share 15% / 35% / 46%, 82% of 4-color combos span 3+ Sanzo categories. 335/348 use at least one new color. Old palettes are rule-based around one anchor. Wada combos are hand-picked, cross-hue, and usually a vivid accent over muted grounds. No rationale text exists in the Figma files.

## Done since (frontend, PowerPoint, search)
- **Frontend (PR #1, `sanzo-merge`):** Wada anchors show a 和田 配色 strip block (all curated combos containing the anchor, 4-color, then 2, then 3; 168px rows, names on hover) in the 烟雨 slot; old colors keep 烟雨. Hero badge no longer shows a dangling `·`. Title and logo are 中日传统色; footer is `中国传统色 | 配色事典` linked to the two Amazon pages. Needs HTTP, not `file://` (module scripts).
- **PowerPoint: done.** Final theme `powerpoint/theme-colors.xml` (12 slots; all PowerPoint finals live in `powerpoint/`, see its README): Bg1 白色 `#FFFFFF`, Text1 瑾瑜 `#1E2732`, Bg2 黄丹 `#EA5514`, Text2 珊瑚赫 `#C12C1F`, Accent1 鸦雏 `#6A5B6D` (brand), Accent2 迷楼灰 `#91828F` (brand), Accent3 青冥 `#3271AE`, Accent4 翠微 `#4C8045`, Accent5 柘黄 `#C67915`, Accent6 铜青 `#3D8E86`, hyperlink 青冥, followed 鸦雏. Not installed anywhere: enter the hex values via Design > Variants > Colors > Customize Colors (or try the Mac `Theme Colors` folder; path unverified). Chosen by taste: the user's r-plot-style series colors, judged on a white slide canvas (`scripts/powerpoint/build_bluegreen.mjs`), not by a search; the earlier CVD / hue-wheel / Wada-combo candidates (A, B, C) were rejected. Used mostly for shape fill, arrows, text-box background. Caveats: Text2 on Bg2 is 1.6:1 (assumed unused together); white text on 鸦雏 (6.3:1), dark text on 迷楼灰 (4.2:1); the picker's tint rows are computed by PowerPoint and land 0.03-0.05 OKLab from a set color (cannot be changed).
- **10x6 gradient swatch:** `scripts/powerpoint/build_gradients.mjs` -> `powerpoint/gradients.html`, `swatch-10x6.json`, `swatch-10x6.csv`. Columns 瑾瑜 鸦雏 迷楼灰 珊瑚赫 纁黄 黄丹 柘黄 翠微 铜青 青冥; base at step 4; every cell is a set color. Snap error mean 0.032, max 0.094 (dark saturated reds are sparse); 瑾瑜 column uneven. To do: review columns, hand-fix weak steps.
- **Mac color panel:** list swatch size is not controllable (hex-only names tested, no hack). Image Palettes works: `scripts/powerpoint/make_palette_images.swift` renders the flat-color PNG (460x300, pixels verified) to `powerpoint/`; `build_palette_images_preview.mjs` -> `powerpoint/palette_images.html` is the name/hex legend. Also a `.clr` list (`make_clr.swift`, small icons). The 12 hue lists (543 colors) and the hex-name test were dropped; `scripts/archive/make_clr.mjs` can regenerate the hue lists.
- **Search:** Wada colors now have pinyin (`namePy`, `pypinyin`, `色` forced to `se`), so `ban` finds 半色. Reading to settle: 瓶伺 is `PING CI`, may want `PING SI` (窥伺).
- Not committed: `powerpoint/`, `scripts/powerpoint/`, `scripts/archive/` (incl. `build_mockup.mjs`, moved from `scripts/`), `scripts/build_kits.mjs`, `kits.js`, `build_six.mjs`, and the pinyin change to `colors_db.js`, `scripts/build_wada_db.py`, `sanzo/name_review.csv`.

## Next
1. **Search:** Wada colors still not found by Japanese name, reading (`readingJa`), English name (in `sanzo/sanzo_colors.csv`, not in the DB), or `和田`. Plan: search `nameJa`, `readingJa`, `wadaNum`; add `nameEn` to the DB and search it.
2. **Frontend left:**
   - `paletteTypes` subtitles in `js/app.js`: 相生 `春生夏长, 秋收冬藏` no longer fits (now chart series); 留白 and 交错 also changed meaning. User will write new subtitles.
   - README lists English names (Variations, Series, Gradient, Misty, UI, Diverging); decide whether the UI shows them.
   - Wada grouping and the `categoryHans` label (placeholder `和田`). `hue` family on Wada colors is 1-NN on old labels (~69% leave-one-out); review before the Groups tab shows it.
3. **Kits: data viz and web UI still open** (PowerPoint is done). `scripts/build_kits.mjs` -> `mockups/kits.html` is a working draft: chart kit (series, soft series, ramps, diverging, grays, R export in `theme.R` format), web UI kit (+ semantic colors, CSS export). Lessons from PowerPoint: the user prefers hue-distinct colors at similar lightness and moderate-to-vivid chroma (like the r-plot-style series), brand purple is 鸦雏 / 迷楼灰 / 紫茎屏风, and judge candidates on a real canvas, not as swatches. Colorblind safety was dropped for PowerPoint; decide for charts.
4. **Cleanup:** `colors_flat.json`, `colors_grouped.json`, `colors.js`, `colors.json` are not updated and not loaded by the app. Regenerate from `colors_db.js` or delete once nothing outside the repo uses them. `colors_flat.json` has 384 entries but 379 unique hexes (5 old duplicates).
5. Commit the pending scripts and pinyin change, push to PR #1.

## Mockups (self-contained, gitignored, rebuild from repo root)
- `scripts/build_six.mjs` -> `mockups/six.html`: the palette panel as it should render.
- `scripts/build_kits.mjs` (+ `scripts/kits.js`) -> `mockups/kits.html`: chart and web UI kits draft, compared with the r-plot-style kit. Still active.
- `scripts/powerpoint/build_bluegreen.mjs` -> `mockups/bluegreen.html`: blue/green options on a slide canvas.
- `scripts/archive/` (paths fixed, still run): `build_ppt.mjs` -> `ppt.html` (rejected PowerPoint candidates A, B, C, V1-V5, U, U2; reusable picker tint-variant math and tint-fit check), `build_mockup.mjs` -> `palettes.html` (engine vs legacy), `build_proposals.mjs` + `proposals.js` -> `proposals.html` (earlier exploration; its critique text describes the pre-redesign palettes; ideas kept for later: 借和 (borrow Wada combos for old colors with a near-twin, 287/384 within 0.04 OKLab), 时令 (solar-term palette), 同字 (colors sharing a name character)), `make_clr.mjs` (hue-list `.clr` files).

## Rebuild
- `scripts/extract.py`, `extract2.py`, `nn.py`, `combo.py` read raw Figma JSON from `/tmp/figma_work` (not saved; refetch with `curl -H "X-Figma-Token: $(cat ~/.config/figma/token)" "https://api.figma.com/v1/files/<KEY>/nodes?ids=<NODE>&depth=10"`) and have absolute output paths. They produce the CSVs in `sanzo/`.
- `/tmp/venv_oc/bin/python scripts/build_wada_db.py` (run from repo root; needs `opencc-python-reimplemented` and `pypinyin`) rebuilds `colors_db.js` from `sanzo/*.csv`. It is idempotent.
- Scripts and names to review live in `sanzo/name_review.csv`.
