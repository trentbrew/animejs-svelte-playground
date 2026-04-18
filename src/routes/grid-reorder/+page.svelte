<script>
	// @ts-nocheck
	import { onMount, tick } from 'svelte';
	import { createDraggable, animate, utils, eases } from 'animejs';

	const COLS = 3;
	const CELL = 70;
	const GAP = 10;
	const PAD = 20;

	let items = $state(Array.from({ length: 9 }, (_, i) => ({ id: i + 1 })));
	let draggables = [];
	let containerRef;

	const cellStride = CELL + GAP;
	const gridW = COLS * cellStride - GAP;
	const gridH = $derived(Math.ceil(items.length / COLS) * cellStride - GAP);

	let bodySticky;
	let snapHistory = []; // { time, from, to } per snap event
	let oscillations = 0; // A→B→A reversals
	let lastSnapFrom = -1;
	let lastSnapTo = -1;
	let lastSnapTime = 0;
	const SNAP_LOCK_MS = 150; // min time between snaps for same item
	let snapLockUntil = 0;

	const recordSnap = (from, to) => {
		const now = performance.now();
		snapHistory.push({ time: now, from, to });

		// Detect oscillation: if this snap reverses the previous one (A→B then B→A)
		if (lastSnapFrom !== -1 && from === lastSnapTo && to === lastSnapFrom) {
			const gap = now - lastSnapTime;
			if (gap < 500) {
				// reversal within 500ms = oscillation
				oscillations++;
				console.warn(
					`[quality] Oscillation #${oscillations}: ${from}→${to} reverses ${lastSnapFrom}→${lastSnapTo} (${gap.toFixed(0)}ms gap)`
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
		snapLockUntil = 0;
	};

	// Check pixel alignment of all cells against expected grid positions
	const checkAlignment = () => {
		const misaligned = [];
		items.forEach((item, i) => {
			const expected = indexToXY(i);
			const dx = Math.abs(draggables[i].x - expected.x);
			const dy = Math.abs(draggables[i].y - expected.y);
			if (dx > 0.5 || dy > 0.5) {
				misaligned.push({
					index: i,
					x: draggables[i].x,
					y: draggables[i].y,
					expectedX: expected.x,
					expectedY: expected.y,
					dx,
					dy
				});
			}
		});
		return misaligned;
	};

	const displayQualityReport = (misaligned) => {
		const el = document.getElementById('jank-meter');
		if (!el) return;
		const totalSnaps = snapHistory.length;
		const misCount = misaligned.length;
		const maxOffset = misaligned.reduce((max, m) => Math.max(max, m.dx, m.dy), 0);

		el.innerHTML = [
			`snaps: ${totalSnaps} | oscillations: ${oscillations}`,
			`misaligned: ${misCount}/${items.length} | max offset: ${maxOffset.toFixed(1)}px`,
			misCount === 0 && oscillations === 0 ? '✓ PASS' : '✗ FAIL'
		].join('<br>');
		el.style.opacity = '1';
		el.style.color =
			misCount === 0 && oscillations === 0 ? 'rgba(100,255,100,0.7)' : 'rgba(255,100,100,0.7)';

		console.log(
			`[quality] snaps=${totalSnaps}, oscillations=${oscillations}, misaligned=${misCount}, maxOffset=${maxOffset.toFixed(1)}px`
		);
		if (misaligned.length) {
			console.warn('[quality] Misaligned cells:', misaligned);
		}
	};

	// Run alignment check after animations settle
	const runPostInteractionCheck = () => {
		// Wait for reflow animations to finish (elastic ease can take ~1.5s to fully settle)
		setTimeout(() => {
			const misaligned = checkAlignment();
			displayQualityReport(misaligned);
		}, 1600);
	};

	const indexToXY = (i) => ({
		x: (i % COLS) * cellStride,
		y: Math.floor(i / COLS) * cellStride
	});

	const xyToIndex = (px, py, maxIndex) => {
		const col = utils.clamp(Math.round(px / cellStride), 0, COLS - 1);
		const row = utils.clamp(Math.round(py / cellStride), 0, Math.ceil(items.length / COLS) - 1);
		const idx = row * COLS + col;
		return Math.min(idx, maxIndex);
	};

	const reflow = (skipIndex, dragAxis = 'vertical') => {
		draggables.forEach((item, i) => {
			if (i === skipIndex) return;
			const { x: targetX, y: targetY } = indexToXY(i);
			const dx = Math.abs(item.x - targetX);
			const dy = Math.abs(item.y - targetY);
			if (dx < 0.5 && dy < 0.5) return;

			if (dragAxis === 'vertical') {
				if (dy > 0.5) animate(item, { y: targetY, duration: 360, ease: eases.outBack(1.5) });
				if (dx > 0.5)
					animate(item, {
						x: targetX,
						duration: 200,
						ease: eases.outQuart,
						delay: dy > 0.5 ? 160 : 0
					});
			} else {
				if (dx > 0.5) animate(item, { x: targetX, duration: 360, ease: eases.outBack(1.5) });
				if (dy > 0.5)
					animate(item, {
						y: targetY,
						duration: 200,
						ease: eases.outQuart,
						delay: dx > 0.5 ? 160 : 0
					});
			}
		});
	};

	const createDraggableFor = (el, i) => {
		const d = createDraggable(el, {
			container: '#grid-reorder .grid-bounds',
			containerPadding: 0,
			snap: cellStride,
			onGrab: (self) => {
				resetQuality();
				self.$target.classList.add('dragging');
				animate(self.$target, { scale: 1.1, duration: 150, ease: 'cubicBezier(0.2, 0, 0, 1)' });
			},
			onRelease: (self) => {
				const idx = draggables.indexOf(self);
				const { x, y } = indexToXY(idx);
				animate(self, {
					x,
					y,
					duration: 300,
					ease: eases.outBack(1.3),
					onComplete: () => {
						if (self.$target.classList.contains('dragging')) return;
						utils.set(self, { x, y });
					}
				});
				animate(self.$target, {
					scale: 1.0,
					duration: 220,
					ease: eases.outQuart,
					onComplete: () => self.$target.classList.remove('dragging')
				});
				runPostInteractionCheck();
			},
			onSnap: (self) => {
				const now = performance.now();
				if (now < snapLockUntil) return;

				const from = draggables.indexOf(self);
				const to = xyToIndex(self.destX, self.destY, draggables.length - 1);
				if (to === from) {
					const { x, y } = indexToXY(from);
					animate(self, { x, y, duration: 400, ease: eases.outBack(1.2) });
					return;
				}

				recordSnap(from, to);
				snapLockUntil = now + SNAP_LOCK_MS;

				const fromCol = from % COLS;
				const fromRow = Math.floor(from / COLS);
				const toCol = to % COLS;
				const toRow = Math.floor(to / COLS);
				const dragAxis =
					Math.abs(toRow - fromRow) >= Math.abs(toCol - fromCol) ? 'vertical' : 'horizontal';

				const [movedItem] = items.splice(from, 1);
				items.splice(to, 0, movedItem);
				const [movedDrag] = draggables.splice(from, 1);
				draggables.splice(to, 0, movedDrag);
				reflow(to, dragAxis);
			}
		});

		const { x, y } = indexToXY(i);
		d.x = x;
		d.y = y;
		utils.set(el, { willChange: 'transform' });
		return d;
	};

	const addBox = () => {
		const newId = items.length > 0 ? Math.max(...items.map((i) => i.id)) + 1 : 1;
		items = [...items, { id: newId }];
		tick().then(() => {
			const newIndex = items.length - 1;
			const el = document.querySelectorAll('#grid-reorder .draggable')[newIndex];
			if (el) {
				draggables[newIndex] = createDraggableFor(el, newIndex);
				const { x, y } = indexToXY(newIndex);
				animate(draggables[newIndex], { x, y, duration: 380, ease: eases.outBack(2.2) });
			}
		});
	};

	const deleteBox = (index) => {
		if (draggables[index]) {
			draggables[index].destroy?.();
		}
		draggables.splice(index, 1);
		items = items.filter((_, i) => i !== index);
		tick().then(() => {
			reflow(-1, 'vertical');
		});
	};

	onMount(async () => {
		await tick();
		utils.$('#grid-reorder .draggable').forEach((el, i) => {
			draggables[i] = createDraggableFor(el, i);
		});
	});
</script>

<div class="example">
	<div class="example-content example-content-vertical">
		<div id="grid-reorder" class="margin container">
			<div id="jank-meter"></div>
			<div class="controls">
				<button class="add-btn" onclick={addBox}>+ Add Box</button>
			</div>
			<div class="grid-bounds" style="width: {gridW}px; height: {gridH}px; padding: {PAD}px;">
				{#each items as item, i (item.id)}
					<div class="draggable grid-cell" class:color-b={item.id % 2 === 0}>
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
	#grid-reorder {
		position: relative;
		display: flex;
		align-items: center;
		justify-content: center;
	}
	#jank-meter {
		position: absolute;
		top: -1.5rem;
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
		width: 70px;
		height: 70px;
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
</style>
