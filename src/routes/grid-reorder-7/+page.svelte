<script>
	// @ts-nocheck
	import { onMount, tick } from 'svelte';
	import { createDraggable, animate, utils, eases } from 'animejs';

	const COLS = 3;
	const ROWS = 3;
	const CELL = 70;
	const GAP = 10;
	const PAD = 20;

	const ITEMS = Array.from({ length: 7 }, (_, i) => i + 1);

	const cellStride = CELL + GAP;
	const gridW = COLS * cellStride - GAP;
	const gridH = ROWS * cellStride - GAP;

	onMount(async () => {
		await tick();

		const list = [];
		let bodySticky;

		const indexToXY = (i) => ({
			x: (i % COLS) * cellStride,
			y: Math.floor(i / COLS) * cellStride
		});

		const xyToIndex = (px, py) => {
			const col = utils.clamp(Math.round(px / cellStride), 0, COLS - 1);
			const row = utils.clamp(Math.round(py / cellStride), 0, ROWS - 1);
			const idx = row * COLS + col;
			return Math.min(idx, list.length - 1);
		};

		const reflow = (skipIndex) => {
			list.forEach((item, i) => {
				if (i === skipIndex) return;
				const { x, y } = indexToXY(i);
				animate(item, {
					x,
					y,
					duration: 650,
					ease: eases.outElastic(0.9, 1)
				});
			});
		};

		utils.$('#grid-reorder-7 .draggable').forEach((el, i) => {
			const d = createDraggable(el, {
				container: '#grid-reorder-7 .grid-bounds',
				containerPadding: 0,
				snap: cellStride,
				onGrab: (self) => {
					utils.set(self.$target, { z: 20 });
					animate(self.$target, { scale: 1.1, duration: 300 });
					bodySticky = utils.set(document.scrollingElement, { position: 'sticky' });
				},
				onRelease: (self) => {
					animate(self.$target, {
						scale: 1.0,
						duration: 400,
						onComplete: () => utils.set(self.$target, { z: 10 })
					});
					if (bodySticky) bodySticky.revert();
				},
				onSnap: (self) => {
					const from = list.indexOf(self);
					const to = xyToIndex(self.destX, self.destY);
					if (to === from) return;
					list.splice(from, 1);
					list.splice(to, 0, self);
					reflow(to);
				}
			});

			const { x, y } = indexToXY(i);
			d.x = x;
			d.y = y;
			utils.set(el, { willChange: 'transform', z: 10 });
			list.push(d);
		});
	});
</script>

<div class="example">
	<div class="example-content example-content-vertical">
		<div id="grid-reorder-7" class="margin container">
			<div class="grid-bounds" style="width: {gridW}px; height: {gridH}px; padding: {PAD}px;">
				{#each ITEMS as n}
					<div class="draggable grid-cell">{n}</div>
				{/each}
			</div>
		</div>
	</div>
</div>

<style>
	#grid-reorder-7 {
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
	}
	.grid-cell {
		position: absolute;
		top: 0;
		left: 0;
		width: 70px;
		height: 70px;
		background-color: var(--red, #ff4b4b);
		border-radius: 0.5rem;
		display: flex;
		align-items: center;
		justify-content: center;
		color: white;
		font-family: monospace;
		font-size: 2rem;
		font-weight: bold;
		user-select: none;
		box-shadow: 0 4px 10px rgba(0, 0, 0, 0.2);
	}
	.grid-cell:nth-child(even) {
		background-color: var(--yellow, #ffd166);
		color: var(--black, #1a1a1a);
	}
</style>