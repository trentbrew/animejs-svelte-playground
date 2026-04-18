<script>
	// @ts-nocheck
	import { onMount, tick } from 'svelte';
	import { createDraggable, animate, utils, eases } from 'animejs';

	const COLS = 3;
	const BASE_ROWS = 4;
	const CELL = 70;
	const GAP = 10;
	const PAD = 20;
	const MAX_ROWSPAN = 4;

	/**
	 * Area-ratio hysteresis threshold for footprint-based routing.
	 *
	 * The probe is the dragged block's rectangle (not the cursor). We compute
	 * which grid cell it overlaps most. A new max-overlap cell only replaces
	 * the currently committed stable cell when its overlap area exceeds the
	 * current cell's overlap by (HYSTERESIS × CELL²) — i.e., by this fraction
	 * of a full cell's area.
	 *
	 * Example at 0.6: if block currently overlaps cell A by 3000px² and cell B
	 * by 2200px², cell B must reach at least 3000 + 0.6 × CELL² to take over.
	 * With CELL=70 that's 3000 + 2940 = 5940px² — a substantial commitment.
	 *
	 * Higher = stickier (resists leaving current target). Lower = more responsive
	 * but jitter-prone near equal-overlap boundaries.
	 */
	const HYSTERESIS = 0.6;

	let items = $state([
		{ id: 1, colspan: 1, rowspan: 1 },
		{ id: 2, colspan: 2, rowspan: 1 },
		{ id: 3, colspan: 1, rowspan: 1 },
		{ id: 4, colspan: 1, rowspan: 1 },
		{ id: 5, colspan: 1, rowspan: 2 },
		{ id: 6, colspan: 1, rowspan: 1 },
		{ id: 7, colspan: 1, rowspan: 1 }
	]);
	let draggables = [];
	let positions = $state([]);
	let resizing = null;

	/**
	 * Drag state — alive from onGrab to onRelease.
	 *
	 * stableCol/Row: The grid cell currently "committed" as the block's anchor,
	 *   chosen as the cell with max area overlap against the block's footprint.
	 *   Only changes when a competing cell's overlap beats it by HYSTERESIS×CELL².
	 *   Grip-independent: grabbing a 2x2 block at any corner routes identically.
	 *
	 * currentTarget: The list index where the dragged item would insert if dropped
	 *   now. Used to suppress redundant pack() calls when the stable cell changes
	 *   but the insertion slot doesn't (e.g. both map to the same neighbor).
	 */
	let dragState = null;

	/**
	 * Ghost element — visual preview of where the dragged block will land.
	 *
	 * Rendered as a faded clone (opacity 0.25, same color class) at the position
	 * derived from the last-committed pack() result. Ghost updates:
	 * - On initial grab: positioned at origin
	 * - On hysteresis crossing that changes insertion index: repositioned to new target
	 * - On release: cleared
	 *
	 * The ghost is "the future self" — the dragged block is "the present".
	 * The gap between them is the commitment the user is about to make.
	 */
	let ghost = $state(null);

	/**
	 * Performance metric: counts pack() invocations per drag.
	 *
	 * pack() is O(items × rows × cols). Running it every frame during drag would
	 * waste compute. Instead we only pack when stable cell changes AND that
	 * change produces a different insertion index. In practice this is 1-3 calls
	 * per drag versus 60-120 calls per second.
	 */
	let packCalls = 0;

	let snapHistory = [];
	let oscillations = 0;
	let lastSnapFrom = -1;
	let lastSnapTo = -1;
	let lastSnapTime = 0;

	const recordSnap = (from, to) => {
		const now = performance.now();
		const movedId = items[from]?.id ?? '?';
		snapHistory.push({ time: now, from, to, movedId });

		if (lastSnapFrom !== -1 && from === lastSnapTo && to === lastSnapFrom) {
			const gap = now - lastSnapTime;
			if (gap < 500) {
				oscillations++;
				console.warn(
					`[quality] Oscillation #${oscillations}: item#${movedId} ${from}→${to} reverses ${lastSnapFrom}→${lastSnapTo} (${gap.toFixed(0)}ms gap)`
				);
			}
		}
		lastSnapFrom = from;
		lastSnapTo = to;
		lastSnapTime = now;
	};

	const resetQuality = () => {
		snapHistory = [];
		oscillations = 0;
		lastSnapFrom = -1;
		lastSnapTo = -1;
		lastSnapTime = 0;
		packCalls = 0;
	};

	/**
	 * Display quality report in the jank meter after animations settle.
	 *
	 * Runs 900ms after release to allow both the release animation (280ms)
	 * and any reflow animations to complete. Checks for:
	 * - Misaligned blocks (visual glitches)
	 * - Overlapping blocks (pack failure)
	 * - Oscillations (rapid back-and-forth routing during drag)
	 *
	 * Updates DOM directly via innerHTML for immediate feedback without
	 * reactive overhead.
	 */
	const runPostCheck = () => {
		setTimeout(() => {
			const misaligned = [];
			const overlaps = [];
			draggables.forEach((d, i) => {
				const p = positions[i];
				if (!p) return;
				const ex = p.col * cellStride;
				const ey = p.row * cellStride;
				const dx = Math.abs(d.x - ex);
				const dy = Math.abs(d.y - ey);
				if (dx > 1 || dy > 1) {
					misaligned.push({ id: items[i]?.id ?? i, dx: dx.toFixed(1), dy: dy.toFixed(1) });
				}
				for (let j = i + 1; j < draggables.length; j++) {
					const dj = draggables[j];
					const pj = positions[j];
					if (!pj) continue;
					if (
						d.x < dj.x + sizeOf(items[j]).w &&
						d.x + sizeOf(items[i]).w > dj.x &&
						d.y < dj.y + sizeOf(items[j]).h &&
						d.y + sizeOf(items[i]).h > dj.y
					) {
						overlaps.push(`${items[i]?.id ?? i}↔${items[j]?.id ?? j}`);
					}
				}
			});
			const el = document.getElementById('jank-meter-2');
			if (!el) return;
			const pass = misaligned.length === 0 && overlaps.length === 0 && oscillations === 0;
			el.style.opacity = '1';
			el.innerHTML = [
				`routes: ${snapHistory.length} | packs: ${packCalls} | oscillations: ${oscillations}`,
				`items: ${items.length} | misaligned: ${misaligned.length} | overlaps: ${overlaps.length}`,
				...misaligned.map((m) => `#${m.id} off by ${m.dx}×${m.dy}px`),
				...overlaps.map((o) => `overlap ${o}`),
				pass ? '✓ PASS' : '✗ FAIL'
			].join('<br>');
		}, 900);
	};

	const cellStride = CELL + GAP;
	const gridW = COLS * cellStride - GAP;
	const gridH = $derived(
		Math.max(BASE_ROWS, Math.ceil(items.length / COLS) + 1) * cellStride - GAP
	);

	const sizeOf = (item) => ({
		w: item.colspan * CELL + (item.colspan - 1) * GAP,
		h: item.rowspan * CELL + (item.rowspan - 1) * GAP
	});

	const pack = (orderArr) => {
		const rows = Math.ceil(orderArr.length / COLS) + 2;
		const occ = Array.from({ length: rows }, () => Array(COLS).fill(false));
		const pos = [];
		for (const item of orderArr) {
			const cw = item.colspan;
			const ch = item.rowspan;
			let spot = null;
			outer: for (let r = 0; r <= rows - ch; r++) {
				for (let c = 0; c <= COLS - cw; c++) {
					let ok = true;
					for (let dr = 0; dr < ch && ok; dr++) {
						for (let dc = 0; dc < cw && ok; dc++) {
							if (occ[r + dr]?.[c + dc]) ok = false;
						}
					}
					if (ok) {
						spot = { col: c, row: r };
						break outer;
					}
				}
			}
			if (!spot) spot = { col: 0, row: 0 };
			for (let dr = 0; dr < ch; dr++) {
				for (let dc = 0; dc < cw; dc++) {
					if (occ[spot.row + dr]) occ[spot.row + dr][spot.col + dc] = true;
				}
			}
			pos.push(spot);
		}
		return pos;
	};

	const findInsertIndex = (col, row, skipFrom, currentPositions) => {
		for (let i = 0; i < currentPositions.length; i++) {
			if (i === skipFrom) continue;
			const p = currentPositions[i];
			const it = items[i];
			if (col >= p.col && col < p.col + it.colspan && row >= p.row && row < p.row + it.rowspan) {
				return i;
			}
		}
		let best = skipFrom === 0 ? 1 : 0;
		let bestD = Infinity;
		for (let i = 0; i < currentPositions.length; i++) {
			if (i === skipFrom) continue;
			const p = currentPositions[i];
			const d = Math.abs(p.col - col) + Math.abs(p.row - row);
			if (d < bestD) {
				bestD = d;
				best = i;
			}
		}
		return best;
	};

	/**
	 * Animate displaced blocks to their new packed positions.
	 *
	 * Called after a successful hysteresis crossing causes re-routing.
	 * skipIndex: the dragged item's new index — its draggable handles its own
	 *   position via the ghost and release animation, so we skip it here.
	 *
	 * Duration 280ms with outQuart: snappy but not jarring. Previous axis-
	 * decomposed approach was removed — once routing is hysteretic and previewed
	 * via ghost, users accept diagonal motion because they see the commitment.
	 */
	const reflow = (currentPositions, skipIndex) => {
		draggables.forEach((d, i) => {
			if (i === skipIndex) return;
			const p = currentPositions[i];
			if (!p) return;
			const targetX = p.col * cellStride;
			const targetY = p.row * cellStride;
			if (Math.abs(d.x - targetX) < 0.5 && Math.abs(d.y - targetY) < 0.5) return;
			animate(d, {
				x: targetX,
				y: targetY,
				duration: 280,
				ease: eases.outQuart
			});
		});
	};

	/**
	 * 1-D overlap helper: length of intersection of [a1,a2] and [b1,b2].
	 */
	const overlap1D = (a1, a2, b1, b2) => Math.max(0, Math.min(a2, b2) - Math.max(a1, b1));

	/**
	 * Compute the intersection area between the dragged block's footprint
	 * (origin x,y with pixel size w,h) and a single grid cell at (col, row).
	 *
	 * Cell footprint spans [col*stride, col*stride + CELL] horizontally
	 * (same vertically). GAP sits between cells and is intentionally excluded
	 * from the cell rect — blocks hovering a gap produce smaller overlap with
	 * both neighbors, which is the right signal: neither cell is a good match.
	 */
	const cellOverlapArea = (x, y, w, h, col, row) => {
		const cx1 = col * cellStride;
		const cy1 = row * cellStride;
		return overlap1D(x, x + w, cx1, cx1 + CELL) * overlap1D(y, y + h, cy1, cy1 + CELL);
	};

	/**
	 * Pick the stable anchor cell for the dragged block using max-overlap
	 * with area-ratio hysteresis.
	 *
	 * Algorithm:
	 * 1. Iterate every cell that could plausibly overlap the block's rect
	 *    (at most (colspan+1) × (rowspan+1) cells).
	 * 2. Track the cell with greatest overlap area (ties: smaller row, then
	 *    smaller col — deterministic, biased top-left).
	 * 3. Apply hysteresis: only replace the current stable cell if the new
	 *    best cell's overlap exceeds the current cell's overlap by more than
	 *    HYSTERESIS × CELL². This creates a stability "moat" around the
	 *    committed cell proportional to the configured threshold.
	 *
	 * Grip-independent by construction: input is the block's rect, not the
	 * cursor. Grabbing any corner of the same block produces identical routing.
	 */
	const pickStableCell = (x, y, w, h, stableCol, stableRow) => {
		// Candidate range: cells whose rects can touch the block rect.
		const colStart = Math.max(0, Math.floor(x / cellStride));
		const colEnd = Math.floor((x + w) / cellStride);
		const rowStart = Math.max(0, Math.floor(y / cellStride));
		const rowEnd = Math.floor((y + h) / cellStride);

		let bestCol = stableCol;
		let bestRow = stableRow;
		let bestArea = -1;
		for (let r = rowStart; r <= rowEnd; r++) {
			for (let c = colStart; c <= colEnd; c++) {
				const a = cellOverlapArea(x, y, w, h, c, r);
				if (a > bestArea) {
					bestArea = a;
					bestCol = c;
					bestRow = r;
				}
			}
		}

		// Hysteresis: keep stable cell unless challenger wins by > threshold.
		const currentArea = cellOverlapArea(x, y, w, h, stableCol, stableRow);
		const threshold = HYSTERESIS * CELL * CELL;
		if (bestArea - currentArea <= threshold) {
			return { col: stableCol, row: stableRow };
		}
		return { col: bestCol, row: bestRow };
	};

	const createDraggableFor = (el, i) => {
		const d = createDraggable(el, {
			container: '#grid-reorder-2 .grid-bounds',
			containerPadding: 0,
			onGrab: (self) => {
				resetQuality();
				self.$target.classList.add('dragging');
				animate(self.$target, { scale: 1.08, duration: 150, ease: eases.outQuart });

				const from = draggables.indexOf(self);
				const fromPos = positions[from];

				/**
				 * Initialize drag state. Stable cell starts at the block's current
				 * grid position — which is trivially the max-overlap cell at rest.
				 * currentTarget starts as 'from' so an immediate release is a no-op.
				 *
				 * No grip offset: routing is footprint-based. Grabbing any corner of
				 * the same block produces identical behavior.
				 */
				dragState = {
					stableCol: fromPos?.col ?? 0,
					stableRow: fromPos?.row ?? 0,
					currentTarget: from
				};

				/**
				 * Ghost starts at origin — "future self" positioned where the block
				 * will land if released now. Same size, same color class, faded.
				 */
				ghost = fromPos
					? {
							col: fromPos.col,
							row: fromPos.row,
							colspan: items[from].colspan,
							rowspan: items[from].rowspan,
							id: items[from].id
						}
					: null;
			},
			onDrag: (self) => {
				if (!dragState) return;

				/**
				 * Probe = dragged block's footprint (not the cursor).
				 *
				 * self.x/y is the block's top-left in grid-local px. We feed its full
				 * rect into pickStableCell, which returns the cell with greatest area
				 * overlap — gated by area-ratio hysteresis against the current stable
				 * cell so jitter near equal-overlap boundaries is suppressed.
				 *
				 * This makes routing independent of where within the block the user
				 * grabbed: a 2x2 block grabbed at its corner routes the same as one
				 * grabbed at its center.
				 */
				const from = draggables.indexOf(self);
				const item = items[from];
				const { w: bw, h: bh } = sizeOf(item);
				const { col: newStableCol, row: newStableRow } = pickStableCell(
					self.x,
					self.y,
					bw,
					bh,
					dragState.stableCol,
					dragState.stableRow
				);
				if (newStableCol === dragState.stableCol && newStableRow === dragState.stableRow) {
					return; // Challenger didn't beat threshold — hysteresis absorbed it
				}

				/**
				 * Stable cell changed. Commit it and determine insertion index
				 * via hit-test or nearest-neighbor.
				 */
				dragState.stableCol = newStableCol;
				dragState.stableRow = newStableRow;

				const clampedCol = utils.clamp(newStableCol, 0, COLS - 1);
				const clampedRow = utils.clamp(newStableRow, 0, Math.ceil(items.length / COLS) + 1);
				const to = findInsertIndex(clampedCol, clampedRow, from, positions);

				/**
				 * Optimization: stable cell changed but insertion slot didn't.
				 *
				 * Example: dragging left-to-right through empty space between two
				 * occupied columns. Hysteresis commits col=1, then col=2, but
				 * findInsertIndex still returns the same nearest neighbor.
				 * No need to pack() or reflow.
				 */
				if (to === dragState.currentTarget) return;
				dragState.currentTarget = to;

				/**
				 * Dropping at origin (to === from) is a valid state.
				 *
				 * Reset ghost to origin position. No reorder, no pack(), no reflow.
				 * Quality tracking still records this as a "route" (the ghost moved).
				 */
				if (to === from) {
					ghost = {
						col: positions[from].col,
						row: positions[from].row,
						colspan: items[from].colspan,
						rowspan: items[from].rowspan,
						id: items[from].id
					};
					return;
				}

				/**
				 * Actual reorder occurred. Record for quality tracking, then:
				 * 1. Splice dragged item to new position in both items and draggables
				 * 2. Re-pack the grid (pack() determines new positions for everyone)
				 * 3. Reflow displaced items to their new packed positions
				 * 4. Update ghost to show where dragged item now sits in the pack
				 *
				 * Note: we splice both arrays synchronously. Svelte's reactivity
				 * sees the items change and will re-render, but draggables is
				 * a plain array — the index-based lookups in reflow remain valid
				 * because we mutated it in-place before pack() runs.
				 */
				recordSnap(from, to);

				const [movedList] = draggables.splice(from, 1);
				const [movedItem] = items.splice(from, 1);
				draggables.splice(to, 0, movedList);
				items.splice(to, 0, movedItem);
				positions = pack(items);
				packCalls++;
				reflow(positions, to);

				ghost = {
					col: positions[to].col,
					row: positions[to].row,
					colspan: items[to].colspan,
					rowspan: items[to].rowspan,
					id: items[to].id
				};
			},
			onRelease: (self) => {
				/**
				 * Release commits the interaction.
				 *
				 * The dragged item animates from its current drag position to the
				 * ghost's position — which is exactly where pack() already placed
				 * it in the data model. This guarantees consistency: ghost shows
				 * the truth, release animates to that truth.
				 *
				 * Edge case: if somehow the item was removed during drag (rare but
				 * possible via concurrent delete), idx will be -1 and we skip.
				 */
				const idx = draggables.indexOf(self);
				const p = positions[idx];
				if (p) {
					const ex = p.col * cellStride;
					const ey = p.row * cellStride;
					animate(self, {
						x: ex,
						y: ey,
						duration: 280,
						ease: eases.outQuart,
						onComplete: () => {
							/**
							 * Safety check: if 'dragging' class still present, another
							 * interaction started (unlikely but possible with rapid
							 * multi-touch). Don't stomp the new drag's position.
							 */
							if (self.$target.classList.contains('dragging')) return;
							utils.set(self, { x: ex, y: ey });
						}
					});
				}

				/**
				 * Scale back to 1.0, remove dragging class, clean up state.
				 * Ghost disappears immediately — no animation needed because the
				 * real block is now animating to exactly where the ghost was.
				 */
				animate(self.$target, {
					scale: 1.0,
					duration: 220,
					ease: eases.outQuart,
					onComplete: () => self.$target.classList.remove('dragging')
				});
				dragState = null;
				ghost = null;

				/**
				 * Quality check runs after animations settle. 900ms should cover
				 * both the release animation (280ms) and any reflow animations
				 * triggered during the drag (280ms). If something is still
				 * moving after that, it's genuinely broken.
				 */
				runPostCheck();
			}
		});

		const p = positions[i];
		if (p) {
			d.x = p.col * cellStride;
			d.y = p.row * cellStride;
		}
		utils.set(el, { willChange: 'transform' });
		return d;
	};

	const addBox = () => {
		const newId = items.length > 0 ? Math.max(...items.map((i) => i.id)) + 1 : 1;
		const sizeTypes = [
			{ colspan: 1, rowspan: 1 },
			{ colspan: 2, rowspan: 1 },
			{ colspan: 1, rowspan: 2 },
			{ colspan: 2, rowspan: 2 }
		];
		const size = sizeTypes[Math.floor(Math.random() * sizeTypes.length)];
		items = [...items, { id: newId, ...size }];
		positions = pack(items);
		tick().then(() => {
			const newIndex = items.length - 1;
			const el = document.querySelectorAll('#grid-reorder-2 .draggable')[newIndex];
			if (el) {
				const d = createDraggableFor(el, newIndex);
				draggables.push(d);
				const p = positions[newIndex];
				if (p) {
					animate(d, {
						x: p.col * cellStride,
						y: p.row * cellStride,
						duration: 380,
						ease: eases.outBack(2.2)
					});
				}
			}
			runPostCheck();
		});
	};

	const deleteBox = (index) => {
		if (draggables[index]) {
			draggables[index].destroy?.();
			draggables.splice(index, 1);
		}
		items = items.filter((_, i) => i !== index);
		positions = pack(items);
		tick().then(() => {
			reflow(positions);
			runPostCheck();
		});
	};

	const onResizeMove = (e) => {
		if (!resizing) return;
		const dx = e.clientX - resizing.startX;
		const dy = e.clientY - resizing.startY;
		const startW = resizing.startCS * CELL + (resizing.startCS - 1) * GAP;
		const startH = resizing.startRS * CELL + (resizing.startRS - 1) * GAP;
		const newCS = utils.clamp(Math.round((startW + dx) / cellStride), 1, COLS);
		const newRS = utils.clamp(Math.round((startH + dy) / cellStride), 1, MAX_ROWSPAN);
		const item = items[resizing.index];
		if (!item || (item.colspan === newCS && item.rowspan === newRS)) return;
		item.colspan = newCS;
		item.rowspan = newRS;
		positions = pack(items);
		draggables.forEach((d, i) => {
			const p = positions[i];
			if (!p) return;
			animate(d, {
				x: p.col * cellStride,
				y: p.row * cellStride,
				duration: 260,
				ease: eases.outQuart
			});
		});
	};

	const onResizeEnd = () => {
		resizing = null;
		window.removeEventListener('pointermove', onResizeMove);
		window.removeEventListener('pointerup', onResizeEnd);
		window.removeEventListener('pointercancel', onResizeEnd);
		runPostCheck();
	};

	const onResizeStart = (e, index) => {
		e.stopPropagation();
		e.preventDefault();
		const item = items[index];
		if (!item) return;
		resizing = {
			index,
			startX: e.clientX,
			startY: e.clientY,
			startCS: item.colspan,
			startRS: item.rowspan
		};
		window.addEventListener('pointermove', onResizeMove);
		window.addEventListener('pointerup', onResizeEnd);
		window.addEventListener('pointercancel', onResizeEnd);
	};

	onMount(async () => {
		await tick();
		positions = pack(items);
		utils.$('#grid-reorder-2 .draggable').forEach((el, i) => {
			draggables[i] = createDraggableFor(el, i);
		});
	});
</script>

<div class="example">
	<div class="example-content example-content-vertical">
		<div id="grid-reorder-2" class="margin container">
			<div id="jank-meter-2"></div>
			<div class="controls">
				<button class="add-btn" onclick={addBox}>+ Add Box</button>
			</div>
			<div class="grid-bounds" style="width: {gridW}px; min-height: {gridH}px; padding: {PAD}px;">
				{#if ghost}
					<div
						class="ghost grid-cell"
						class:color-b={ghost.id % 2 === 0}
						style="
							width: {ghost.colspan * CELL + (ghost.colspan - 1) * GAP}px;
							height: {ghost.rowspan * CELL + (ghost.rowspan - 1) * GAP}px;
							transform: translate({ghost.col * cellStride}px, {ghost.row * cellStride}px);
						"
					></div>
				{/if}
				{#each items as item, i (item.id)}
					{@const s = sizeOf(item)}
					<div
						class="draggable grid-cell"
						class:color-b={item.id % 2 === 0}
						style="width: {s.w}px; height: {s.h}px;"
					>
						<span class="box-number">{item.id}</span>
						<button class="delete-btn" onclick={() => deleteBox(i)} aria-label="Delete box"
							>×</button
						>
						<div
							class="resize-handle"
							role="slider"
							aria-label="Resize box"
							aria-valuenow={item.colspan * 10 + item.rowspan}
							tabindex="0"
							onpointerdown={(e) => onResizeStart(e, i)}
						></div>
					</div>
				{/each}
			</div>
		</div>
	</div>
</div>

<style>
	#grid-reorder-2 {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	#jank-meter-2 {
		position: absolute;
		top: -4rem;
		left: 0;
		right: 0;
		text-align: center;
		font-family: monospace;
		font-size: 0.7rem;
		color: rgba(255, 255, 255, 0.5);
		opacity: 0;
		transition: opacity 300ms ease;
		pointer-events: none;
		z-index: 100;
		line-height: 1.2;
	}
	.grid-bounds {
		position: absolute;
		top: 50%;
		left: 50%;
		transform: translate(-50%, -50%);
		box-sizing: border-box;
		touch-action: none;
	}
	.grid-cell {
		position: absolute;
		top: 0;
		left: 0;
		z-index: 10;
		background-color: var(--red, #ff4b4b);
		border-radius: 0.5rem;
		display: flex;
		align-items: flex-start;
		justify-content: flex-start;
		padding: 4px;
		color: white;
		font-family: monospace;
		font-size: 0.75rem;
		font-weight: bold;
		user-select: none;
		box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
	}
	.grid-cell:global(.dragging) {
		z-index: 20;
	}
	.ghost {
		opacity: 0.25;
		box-shadow: none !important;
		pointer-events: none;
		z-index: 5;
		transition:
			transform 180ms cubic-bezier(0.2, 0, 0, 1),
			width 180ms cubic-bezier(0.2, 0, 0, 1),
			height 180ms cubic-bezier(0.2, 0, 0, 1);
	}
	.grid-cell.color-b {
		background-color: var(--yellow, #ffd166);
		color: var(--black, #1a1a1a);
	}
	.controls {
		position: absolute;
		top: -2.5rem;
		left: 0;
		right: 0;
		display: flex;
		justify-content: center;
		gap: 0.5rem;
		z-index: 100;
	}
	.add-btn {
		background: var(--red, #ff4b4b);
		color: white;
		border: none;
		border-radius: 0.5rem;
		padding: 0.5rem 1rem;
		font-family: monospace;
		font-size: 0.875rem;
		font-weight: bold;
		cursor: pointer;
		transition:
			transform 0.15s ease,
			opacity 0.15s ease;
	}
	.add-btn:hover {
		transform: scale(1.05);
		opacity: 0.9;
	}
	.add-btn:active {
		transform: scale(0.95);
	}
	.box-number {
		position: absolute;
		top: 4px;
		left: 4px;
	}
	.delete-btn {
		position: absolute;
		top: 4px;
		right: 4px;
		width: 20px;
		height: 20px;
		background: rgba(0, 0, 0, 0.3);
		color: white;
		border: none;
		border-radius: 50%;
		font-size: 14px;
		line-height: 1;
		cursor: pointer;
		opacity: 0;
		transition:
			opacity 0.2s ease,
			background 0.2s ease;
		display: flex;
		align-items: center;
		justify-content: center;
		padding: 0;
		padding-bottom: 2px;
	}
	.grid-cell:hover .delete-btn {
		opacity: 1;
	}
	.delete-btn:hover {
		background: rgba(0, 0, 0, 0.5);
	}
	.resize-handle {
		position: absolute;
		right: 2px;
		bottom: 2px;
		width: 14px;
		height: 14px;
		cursor: nwse-resize;
		opacity: 0;
		background: linear-gradient(
			135deg,
			transparent 55%,
			rgba(255, 255, 255, 0.85) 55% 65%,
			transparent 65% 75%,
			rgba(255, 255, 255, 0.85) 75% 85%,
			transparent 85%
		);
		border-radius: 2px;
		transition: opacity 0.2s ease;
		touch-action: none;
	}
	.grid-cell:hover .resize-handle,
	.grid-cell:global(.dragging) .resize-handle {
		opacity: 0.9;
	}
	.resize-handle:hover {
		opacity: 1 !important;
	}
</style>
