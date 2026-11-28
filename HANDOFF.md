# Handoff: Wada (Sanzo) colors into tc-colors

Branch `sanzo-merge` (off `main`). Not pushed, no PR yet.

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

## Next
1. **Frontend** (`js/palettes.js`, `js/app.js`, CSS):
   - Preview of the target: `node scripts/build_six.mjs` -> `mockups/six.html`. No extra labels in blocks.
   - Wada colors: replace the 烟雨 block with the Wada combos panel (`getWadaCombos`): 4-color combos on top, then 2, then 3. Old colors keep 烟雨.
   - `paletteTypes` subtitles in `js/app.js`: 相生 `春生夏长, 秋收冬藏` no longer fits (now chart series). Review the others.
   - README lists English names (Variations, Series, Gradient, Misty, UI, Diverging); decide whether the UI shows them.
   - Wada grouping and the `categoryHans` label (placeholder `和田`). `hue` family on Wada colors is 1-NN on old labels (~69% leave-one-out); review before the Groups tab shows it.
2. **Kits page (future).** `scripts/build_kits.mjs` -> `mockups/kits.html` is a working draft: variations grid, gradients, RYB harmonies (complementary, split, triad, square, analogous), chart kit (series, soft series, ramps, diverging, grays, R export in `theme.R` format), PowerPoint theme (12 Office slots + `<a:clrScheme>` XML), web UI kit (+ semantic colors, CSS export). To do: build a formal page, then decide the selections for each kit (which variants ship, series length, ramp steps, semantic colors, export formats).
3. **Cleanup:** `colors_flat.json`, `colors_grouped.json`, `colors.js`, `colors.json` are not updated and not loaded by the app. Regenerate from `colors_db.js` or delete once nothing outside the repo uses them. `colors_flat.json` has 384 entries but 379 unique hexes (5 old duplicates).
4. Push and open a PR when ready.

## Mockups (all self-contained, gitignored, rebuild from repo root)
- `build_six.mjs` -> `six.html`: the palette panel as it should render.
- `build_kits.mjs` (+ `scripts/kits.js`) -> `kits.html`: kits draft, compared with the r-plot-style kit.
- `build_mockup.mjs` -> `palettes.html`: engine vs legacy (`main`) palettes.
- `build_proposals.mjs` (+ `scripts/proposals.js`) -> `proposals.html`: earlier exploration. Its critique text describes the pre-redesign palettes. Ideas kept for later: 借和 (borrow Wada combos for old colors with a near-twin, 287/384 within 0.04 OKLab), 时令 (solar-term palette), 同字 (colors sharing a name character).

## Rebuild
- `scripts/extract.py`, `extract2.py`, `nn.py`, `combo.py` read raw Figma JSON from `/tmp/figma_work` (not saved; refetch with `curl -H "X-Figma-Token: $(cat ~/.config/figma/token)" "https://api.figma.com/v1/files/<KEY>/nodes?ids=<NODE>&depth=10"`) and have absolute output paths. They produce the CSVs in `sanzo/`.
- `/tmp/venv_oc/bin/python scripts/build_wada_db.py` (run from repo root; needs `opencc-python-reimplemented`) rebuilds `colors_db.js` from `sanzo/*.csv`. It is idempotent.
- Scripts and names to review live in `sanzo/name_review.csv`.
