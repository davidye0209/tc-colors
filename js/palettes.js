/* ES Module: Intent-Based Palettes Component (意境配盘) */

import { state, paletteTypes, CHRONO_TERMS, showToast } from "./app.js";
import { selectViewerColor } from "./hero.js";
import { calculatePalette } from "./palette-engine.js";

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
		const paletteColors = calculatePaletteColors(key, baseColor);

		// Ensure we have 9 colors and sort them strictly by Lightness (Descending)
		// This makes the mapping predictable: [0]=A (Top Left), [1]=B (Top Right)... [8]=I (Bottom Right)
		const sortedColors = [...paletteColors]
			.filter(Boolean)
			.sort((a, b) => b.hsl.l - a.hsl.l);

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

