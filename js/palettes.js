/* ES Module: Intent-Based Palettes Component (意境配盘) */

import { state, paletteTypes, CHRONO_TERMS, showToast } from "./app.js";
import { selectViewerColor } from "./hero.js";
import { calculatePalette, getWadaCombos } from "./palette-engine.js";

// Palette logic lives in palette-engine.js (pure, OKLab-based). This wrapper supplies the DB and term order.
export function calculatePaletteColors(paletteKey, c) {
	return calculatePalette(paletteKey, c, state.colorsDb, (name) =>
		CHRONO_TERMS.findIndex((t) => t.name === name),
	);
}

// Renders all 6 intention palettes stacked vertically in the active tab's palettes grid
export function renderPalettes() {
	const c = state.activeViewerColor;
	if (!c) return;

	// Fallback if base color isn't set
	if (!state.activePaletteBaseColor) state.activePaletteBaseColor = c;
	
	const baseColor = state.activePaletteBaseColor;

	// Identify active target container
	let gridId = "groupPalettesGrid";
	if (state.activeMainTab === "seasons") {
		gridId = "seasonPalettesGrid";
	}

	const grid = document.getElementById(gridId);
	if (!grid) return;
	grid.innerHTML = "";

	// Stack all 6 palettes vertically based on the BASE color
	Object.keys(paletteTypes).forEach((key) => {
		const typeInfo = paletteTypes[key];
		// Wada anchors: 烟雨 slot shows their Wada combos instead
		if (key === "misty" && baseColor.source === "wada") {
			grid.appendChild(buildWadaCombos(baseColor));
			return;
		}
		const paletteColors = calculatePaletteColors(key, baseColor);

		// The engine returns colors in block order ([0] = block a ... [8] = block i); do not re-sort.
		const sortedColors = paletteColors.filter(Boolean);

		// Create palette block container
		const blockContainer = document.createElement("div");
		blockContainer.className = "palette-group-block";

		// Title on top
		const titleEl = document.createElement("div");
		titleEl.className = "palette-group-title";
		titleEl.innerHTML = `${typeInfo.title} <span>${typeInfo.sub}</span>`;
		blockContainer.appendChild(titleEl);

		// Mondrian Bookmark Container
		const bookmark = document.createElement("div");
		bookmark.className = "mondrian-bookmark";

		const blockIds = ["a", "b", "c", "d", "e", "f", "g", "h", "i"];

		sortedColors.forEach((node, idx) => {
			if (!node || idx >= 9) return;
			const blockId = blockIds[idx];
			const card = document.createElement("div");
			
			const isActive = state.activeViewerColor && state.activeViewerColor.hex === node.hex;
			const isDifferentFromBase = node.hex !== baseColor.hex;
			
			card.className = `mondrian-block ${blockId} ${isActive ? "active" : ""}`;
			card.id = `palette-block-${key}-${node.hex.replace("#", "")}`;
			
			const txtColor = node.fontColor || "#FFFFFF";
			card.style.backgroundColor = node.hex;
			card.style.color = txtColor;
			
			card.onclick = () => selectViewerColor(node, "palettes");

			// 1. Color Name
			const nameEl = document.createElement("span");
			nameEl.className = "mondrian-name";
			nameEl.innerText = node.nameHans;
			card.appendChild(nameEl);

			// 2. Clickable Hex Code
			const hexEl = document.createElement("span");
			hexEl.className = "mondrian-hex";
			hexEl.innerText = node.hex;
			hexEl.onclick = (e) => {
				e.stopPropagation();
				copyHexToClipboard(node.hex, e);
			};
			card.appendChild(hexEl);

			// 3. Refresh Indicator (for colors different from base)
			if (isDifferentFromBase) {
				const refreshEl = document.createElement("span");
				refreshEl.className = "mondrian-refresh";
				refreshEl.innerText = "↻";
				refreshEl.title = "以此色重构配盘";
				refreshEl.onclick = (e) => {
					e.stopPropagation();
					reconstructInline(node.hex, e);
				};
				card.appendChild(refreshEl);
			}

			bookmark.appendChild(card);
		});

		blockContainer.appendChild(bookmark);
		grid.appendChild(blockContainer);
	});
}

// Wada anchors: all curated combos containing the anchor (4-color, then 2, then 3) as strip rows, in the 烟雨 slot.
// Names show on hover only.
function buildWadaCombos(baseColor) {
	const block = document.createElement("div");
	block.className = "palette-group-block";
	const title = document.createElement("div");
	title.className = "palette-group-title";
	title.innerHTML = "和田 <span>配色</span>";
	block.appendChild(title);

	const list = document.createElement("div");
	list.className = "wada-combo-list";
	let prevSize = null;
	getWadaCombos(baseColor, state.colorsDb, window.wadaCombos).forEach((cb) => {
		const row = document.createElement("div");
		row.className = "wada-combo" + (prevSize !== null && cb.size !== prevSize ? " group-start" : "");
		prevSize = cb.size;
		cb.colors.forEach((node) => {
			const sw = document.createElement("div");
			sw.className = "wada-combo-swatch";
			sw.style.backgroundColor = node.hex;
			sw.title = `${node.nameHans} ${node.hex}`;
			sw.onclick = () => selectViewerColor(node, "palettes");
			row.appendChild(sw);
		});
		list.appendChild(row);
	});
	block.appendChild(list);
	return block;
}

// Global handler for inline reconstruct button
export function reconstructInline(hex, event) {
	if (event) event.stopPropagation();
	const targetNode = state.colorsDb.find((c) => c.hex === hex);
	if (targetNode) {
		state.activePaletteBaseColor = targetNode;
		renderPalettes();
		showToast(`已将「${targetNode.nameHans}」设为配盘主色！`);
	}
}

