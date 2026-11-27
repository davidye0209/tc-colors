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

## Combo analysis (computed in CIELCh, not the artist's RYB wheel)
Larger combos get more contrast: median lightness range 27 / 40 / 48 for 2/3/4 colors, opposed-hue share 15% / 35% / 46%, 82% of 4-color combos span 3+ Sanzo categories. 335/348 use at least one new color. Old palettes are rule-based around one anchor. Wada combos are hand-picked, cross-hue, and usually a vivid accent over muted grounds. No rationale text exists in the Figma files.

## Next
1. **Look at it in a browser** (nothing has been run visually). Judge the six palettes and the new colors in the Groups tab.
2. **Frontend:**
   - `renderPalettes` still sorts swatches by `hsl.l`. Switch to OKLCH lightness (`oklab(hex).L`).
   - Wada combo panel with an empty state for old colors.
   - Decide the Wada grouping and the `categoryHans` label (placeholder `和田`).
3. **`hue` family for Wada colors is weak:** 1-NN on old labels, ~69% leave-one-out accuracy. Review, or replace with a rule.
4. **相生 (five elements):** Wada colors have no element label, so the palette is weak for them (lightness range 0.11). Label them by rule or drop the palette.
5. **Retune if wanted:** 相依 neighbor window (20-70 degrees) and the 0.02 separation floor.
6. **Other data files** (`colors_flat.json`, `colors_grouped.json`, `colors.js`, `colors.json`) are not updated and not loaded by the app. Regenerate from `colors_db.js` or delete, once you know nothing outside the repo uses them.
7. `colors_flat.json` has 384 entries but 379 unique hexes (5 old duplicates). The "348" earlier may have been the combo count.
8. Push and open a PR when ready.

## Rebuild
- `scripts/extract.py`, `extract2.py`, `nn.py`, `combo.py` read raw Figma JSON from `/tmp/figma_work` (not saved; refetch with `curl -H "X-Figma-Token: $(cat ~/.config/figma/token)" "https://api.figma.com/v1/files/<KEY>/nodes?ids=<NODE>&depth=10"`) and have absolute output paths. They produce the CSVs in `sanzo/`.
- `/tmp/venv_oc/bin/python scripts/build_wada_db.py` (run from repo root; needs `opencc-python-reimplemented`) rebuilds `colors_db.js` from `sanzo/*.csv`. It is idempotent.
- Scripts and names to review live in `sanzo/name_review.csv`.
