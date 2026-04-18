import { createDraggable, animate, utils, eases } from 'animejs';
import { createGridQuality } from './grid-quality.svelte.js';

/**
 * Composable for uniform-cell grid reorder with animejs Draggable.
 * Handles drag lifecycle, snap-lock debounce, preview reflow, and quality tracking.
 *
 * @param {object} opts
 * @param {string} opts.containerSelector - CSS selector for the grid bounds container
 * @param {number} opts.cols
 * @param {number} opts.cell
 * @param {number} opts.gap
 * @param {number} opts.pad
 * @param {() => any[]} opts.getItems - Reactive getter for items array
 * @param {(items: any[]) => void} opts.setItems - Reactive setter for items array
 * @param {any[]} opts.draggables - Mutable draggables array reference
 * @param {number} [opts.snapLockMs=150]
 * @param {number} [opts.reflowDuration=650]
 * @param {number} [opts.previewDuration=400]
 * @param {any} [opts.reflowEase=eases.outElastic(0.9, 1)]
 * @param {any} [opts.previewEase=eases.outElastic(0.9, 1)]
 * @param {number} [opts.grabScale=1.1]
 * @param {string} [opts.meterId='jank-meter']
 */
export function createGridReorder(opts) {
	const {
		containerSelector,
		cols,
		cell,
		gap,
		pad,
		getItems,
		setItems,
		draggables,
		snapLockMs = 150,
		reflowDuration = 650,
		previewDuration = 400,
		reflowEase = eases.outElastic(0.9, 1),
		previewEase = eases.outElastic(0.9, 1),
		grabScale = 1.1,
		meterId = 'jank-meter'
	} = opts;

	const cellStride = cell + gap;

	const gridW = cols * cellStride - gap;

	const indexToXY = (/** @type {number} */ i) => ({
		x: (i % cols) * cellStride,
		y: Math.floor(i / cols) * cellStride
	});

	const xyToIndex = (
		/** @type {number} */ px,
		/** @type {number} */ py,
		/** @type {number} */ maxIndex
	) => {
		const col = utils.clamp(Math.round(px / cellStride), 0, cols - 1);
		const row = utils.clamp(
			Math.round(py / cellStride),
			0,
			Math.ceil(getItems().length / cols) - 1
		);
		const idx = row * cols + col;
		return Math.min(idx, maxIndex);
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

	const reflow = (/** @type {number} */ skipIndex) => {
		draggables.forEach((item, i) => {
			if (i === skipIndex) return;
			const { x, y } = indexToXY(i);
			animate(item, { x, y, duration: reflowDuration, ease: reflowEase });
		});
	};

	const previewReflow = (/** @type {number} */ from, /** @type {number} */ to) => {
		const items = getItems();
		const simulatedIndices = items.map((_, i) => {
			if (i === from) return to;
			if (from < to) {
				if (i > from && i <= to) return i - 1;
			} else {
				if (i >= to && i < from) return i + 1;
			}
			return i;
		});

		draggables.forEach((item, i) => {
			const targetIndex = simulatedIndices[i];
			const { x, y } = indexToXY(targetIndex);
			animate(item, { x, y, duration: previewDuration, ease: previewEase });
		});
	};

	const executeReorder = (/** @type {number} */ from, /** @type {number} */ to) => {
		const items = getItems();
		const [movedItem] = items.splice(from, 1);
		items.splice(to, 0, movedItem);
		setItems([...items]);

		const [movedDrag] = draggables.splice(from, 1);
		draggables.splice(to, 0, movedDrag);

		const { x, y } = indexToXY(to);
		animate(movedDrag, { x, y, duration: reflowDuration, ease: reflowEase });
		reflow(to);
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
				utils.set(self.$target, { z: 20 });
				animate(self.$target, { scale: grabScale, duration: 300 });
				if (document.scrollingElement) {
					bodySticky = utils.set(document.scrollingElement, { position: 'sticky' });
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
					duration: 400,
					onComplete: () => utils.set(self.$target, { z: 10 })
				});
				if (bodySticky) {
					bodySticky.revert();
					bodySticky = null;
				}
			},
			onSnap: (self) => {
				if (quality.isSnapLocked()) return;

				const from = draggables.indexOf(self);
				const to = xyToIndex(self.destX, self.destY, draggables.length - 1);
				if (to === from) {
					quality.clearPendingReorder();
					return;
				}

				quality.lockSnap();
				quality.setPendingReorder(from, to);
				previewReflow(from, to);
			}
		});

		const { x, y } = indexToXY(i);
		d.x = x;
		d.y = y;
		utils.set(el, { willChange: 'transform', z: 10 });
		return d;
	};

	return {
		cellStride,
		gridW,
		indexToXY,
		xyToIndex,
		quality,
		reflow,
		previewReflow,
		executeReorder,
		createDraggableFor
	};
}
