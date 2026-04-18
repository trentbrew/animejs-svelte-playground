<script>
	// @ts-nocheck
	import { onMount, tick } from 'svelte';
	import { createDraggable, animate, utils, eases } from 'animejs';

	const COLS = 3;
	const BASE_ROWS = 4;
	const CELL = 70;
	const GAP = 10;
	const PAD = 20;
	const SNAP_LOCK_MS = 120;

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
	let snapLockUntil = 0;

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

	const reflow = (currentPositions, skipIndex) => {
		draggables.forEach((d, i) => {
			if (i === skipIndex) return;
			const p = currentPositions[i];
			if (!p) return;
			animate(d, {
				x: p.col * cellStride,
				y: p.row * cellStride,
				duration: 360,
				ease: eases.outBack(1.5)
			});
		});
	};

	const createDraggableFor = (el, i) => {
		const d = createDraggable(el, {
			container: '#grid-reorder-2 .grid-bounds',
			containerPadding: 0,
			snap: cellStride,
			onGrab: (self) => {
				snapLockUntil = 0;
				self.$target.classList.add('dragging');
				animate(self.$target, { scale: 1.08, duration: 150, ease: 'cubicBezier(0.2, 0, 0, 1)' });
			},
			onRelease: (self) => {
				animate(self.$target, {
					scale: 1.0,
					duration: 220,
					ease: eases.outQuart,
					onComplete: () => self.$target.classList.remove('dragging')
				});
			},
			onSnap: (self) => {
				const now = performance.now();
				if (now < snapLockUntil) return;

				const from = draggables.indexOf(self);
				const col = utils.clamp(Math.round(self.destX / cellStride), 0, COLS - 1);
				const row = utils.clamp(
					Math.round(self.destY / cellStride),
					0,
					Math.ceil(items.length / COLS) + 1
				);
				const to = findInsertIndex(col, row, from, positions);
				if (to === from) {
					animate(self, {
						x: positions[from].col * cellStride,
						y: positions[from].row * cellStride,
						duration: 400,
						ease: eases.outBack(1.2)
					});
					return;
				}

				snapLockUntil = now + SNAP_LOCK_MS;

				const [movedList] = draggables.splice(from, 1);
				const [movedItem] = items.splice(from, 1);
				draggables.splice(to, 0, movedList);
				items.splice(to, 0, movedItem);
				positions = pack(items);
				reflow(positions, to);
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
		});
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
			<div class="controls">
				<button class="add-btn" onclick={addBox}>+ Add Box</button>
			</div>
			<div class="grid-bounds" style="width: {gridW}px; min-height: {gridH}px; padding: {PAD}px;">
				{#each items as item, i (item.id)}
					{@const s = sizeOf(item)}
					<div class="draggable grid-cell" style="width: {s.w}px; height: {s.h}px;">
						<span class="box-number">{item.id}</span>
						<button class="delete-btn" onclick={() => deleteBox(i)} aria-label="Delete box"
							>×</button
						>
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
	.grid-cell:nth-child(even) {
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
</style>
