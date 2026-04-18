import { createDraggable, animate, utils, eases } from 'animejs';
import { createGridQuality } from './grid-quality.svelte.js';

/**
 * Composable for packed (variable-size) grid reorder with animejs Draggable.
 * Uses a custom pack() layout function for colspan/rowspan items.
 *
 * @param {object} opts
 * @param {string} opts.containerSelector
 * @param {number} opts.cols
 * @param {number} opts.cell
 * @param {number} opts.gap
 * @param {number} opts.pad
 * @param {() => any[]} opts.getItems
 * @param {(items: any[]) => void} opts.setItems
 * @param {any[]} opts.draggables
 * @param {(items: any[]) => { col: number, row: number }[]} opts.packFn - Layout function
 * @param {(col: number, row: number, skipFrom: number, positions: { col: number, row: number }[]) => number} opts.findInsertFn - Hit-test function
 * @param {number} [opts.snapLockMs=150]
 * @param {number} [opts.reflowDuration=650]
 * @param {number} [opts.previewDuration=400]
 * @param {any} [opts.reflowEase=eases.outElastic(0.9, 1)]
 * @param {any} [opts.previewEase=eases.outElastic(0.9, 1)]
 * @param {number} [opts.grabScale=1.08]
 * @param {string} [opts.meterId='jank-meter']
 */
export function createPackedGridReorder(opts) {
	const {
		containerSelector,
		cols,
		cell,
		gap,
		pad,
		getItems,
		setItems,
		draggables,
		packFn,
		findInsertFn,
		snapLockMs = 120,
		reflowDuration = 360,
		previewDuration = 200,
		reflowEase = eases.outBack(1.5),
		previewEase = eases.outCubic,
		grabScale = 1.08,
		meterId = 'jank-meter'
	} = opts;

	const cellStride = cell + gap;
	const gridW = cols * cellStride - gap;

	/** @type {{ col: number, row: number }[]} */
	let positions = [];

	const getPositions = () => positions;
	const setPositions = (/** @type {{ col: number, row: number }[]} */ p) => {
		positions = p;
	};

	const indexToXY = (/** @type {number} */ i) => {
		const p = positions[i];
		if (!p) return { x: 0, y: 0 };
		return {
			x: p.col * cellStride,
			y: p.row * cellStride
		};
	};

	const quality = createGridQuality({
		cols,
		getItems,
		getDraggables: () => draggables,
		indexToXY,
		snapLockMs,
		meterId
	});

	/** @type {ReturnType<typeof utils.set> | null} */
	let bodySticky = null;

	const reflow = (/** @type {{ col: number, row: number }[]} */ currentPositions, /** @type {number} */ skipIndex) => {
		draggables.forEach((d, i) => {
			if (i === skipIndex) return;
			const p = currentPositions[i];
			if (!p) return;
			animate(d, {
				x: p.col * cellStride,
				y: p.row * cellStride,
				duration: reflowDuration,
				ease: reflowEase
			});
		});
	};

	const previewReflow = (/** @type {number} */ from, /** @type {number} */ to) => {
		const items = getItems();
		const simulatedItems = [...items];
		const [movedItem] = simulatedItems.splice(from, 1);
		simulatedItems.splice(to, 0, movedItem);
		const previewPositions = packFn(simulatedItems);
		draggables.forEach((d, i) => {
			if (i === from) return;
			const p = previewPositions[i];
			if (!p) return;
			animate(d, {
				x: p.col * cellStride,
				y: p.row * cellStride,
				duration: previewDuration,
				ease: previewEase
			});
		});
	};

	const executeReorder = (/** @type {number} */ from, /** @type {number} */ to) => {
		const items = getItems();
		const [movedDrag] = draggables.splice(from, 1);
		const [movedItem] = items.splice(from, 1);
		draggables.splice(to, 0, movedDrag);
		items.splice(to, 0, movedItem);
		setItems([...items]);

		positions = packFn(items);
		const destPos = positions[to];
		animate(movedDrag, {
			x: destPos.col * cellStride,
			y: destPos.row * cellStride,
			duration: reflowDuration,
			ease: reflowEase
		});
		reflow(positions, to);
	};

	/**
	 * @param {HTMLElement} el
	 * @param {number} i
	 */
	const createDraggableFor = (el, i) => {
		const d = createDraggable(el, {
			container: containerSelector,
			containerPadding: 0,
			snap: cellStride,
			onGrab: (self) => {
				quality.reset();
				self.$target.classList.add('dragging');
				animate(self.$target, {
					scale: grabScale,
					duration: 150,
					ease: 'cubicBezier(0.2, 0, 0, 1)'
				});
				if (!bodySticky && document.scrollingElement) {
					bodySticky = utils.set(document.scrollingElement, { overflow: 'hidden' });
				}
			},
			onRelease: (self) => {
				const pending = quality.getPendingReorder();
				if (pending && pending.from !== pending.to) {
					quality.recordSnap(pending.from, pending.to);
					executeReorder(pending.from, pending.to);
				}
				quality.clearPendingReorder();

				quality.runPostInteractionCheck();
				animate(self.$target, {
					scale: 1.0,
					duration: 220,
					ease: eases.outQuart,
					onComplete: () => self.$target.classList.remove('dragging')
				});
				if (bodySticky) {
					bodySticky.revert();
					bodySticky = null;
				}
			},
			onSnap: (self) => {
				if (quality.isSnapLocked()) return;

				const from = draggables.indexOf(self);
				const col = utils.clamp(Math.round(self.destX / cellStride), 0, cols - 1);
				const row = utils.clamp(
					Math.round(self.destY / cellStride),
					0,
					Math.ceil(getItems().length / cols) + 1
				);
				const to = findInsertFn(col, row, from, positions);
				if (to === from) {
					quality.clearPendingReorder();
					animate(self, {
						x: positions[from].col * cellStride,
						y: positions[from].row * cellStride,
						duration: 400,
						ease: eases.outBack(1.2)
					});
					return;
				}

				quality.lockSnap();
				quality.setPendingReorder(from, to);
				previewReflow(from, to);
			}
		});

		const p = positions[i];
		if (p) {
			d.x = p.col * cellStride;
			d.y = p.row * cellStride;
		}
		utils.set(el, { willChange: 'transform', z: 10 });
		return d;
	};

	return {
		cellStride,
		gridW,
		get positions() { return positions; },
		getPositions,
		setPositions,
		indexToXY,
		quality,
		reflow,
		previewReflow,
		executeReorder,
		createDraggableFor
	};
}
