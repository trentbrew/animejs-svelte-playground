import { eases } from 'animejs';

/**
 * Quality tracking composable for grid reorder interactions.
 * Detects snap oscillations and pixel misalignment after interactions settle.
 *
 * @param {object} opts
 * @param {number} opts.cols - Grid column count
 * @param {() => any[]} opts.getItems - Returns current items array
 * @param {() => any[]} opts.getDraggables - Returns current draggables array
 * @param {(i: number) => {x: number, y: number}} opts.indexToXY - Maps list index to pixel position
 * @param {number} [opts.snapLockMs=150] - Min ms between snap reorders
 * @param {number} [opts.settleMs=2200] - Ms to wait before checking alignment
 * @param {string} [opts.meterId='jank-meter'] - DOM id for the quality overlay
 */
export function createGridQuality(opts) {
	const {
		cols,
		getItems,
		getDraggables,
		indexToXY,
		snapLockMs = 150,
		settleMs = 2200,
		meterId = 'jank-meter'
	} = opts;

	/** @type {{ time: number, from: number, to: number, movedId: number|string }[]} */
	let snapHistory = [];
	/** @type {number} */
	let oscillations = 0;
	/** @type {number} */
	let lastSnapFrom = -1;
	/** @type {number} */
	let lastSnapTo = -1;
	/** @type {number} */
	let lastSnapTime = 0;
	/** @type {number} */
	let snapLockUntil = 0;
	/** @type {{ from: number, to: number } | null} */
	let pendingReorder = null;

	/**
	 * @param {number} index
	 */
	const cellLabel = (index) => {
		const col = index % cols;
		const row = Math.floor(index / cols);
		const id = getItems()[index]?.id ?? '?';
		return `item#${id} @ [${col},${row}]`;
	};

	/**
	 * @param {number} from
	 * @param {number} to
	 */
	const recordSnap = (from, to) => {
		const now = performance.now();
		const movedId = getItems()[from]?.id ?? '?';

		snapHistory.push({ time: now, from, to, movedId });

		if (lastSnapFrom !== -1 && from === lastSnapTo && to === lastSnapFrom) {
			const gap = now - lastSnapTime;
			if (gap < 500) {
				oscillations++;
				const dCol = (to % cols) - (from % cols);
				const dRow = Math.floor(to / cols) - Math.floor(from / cols);
				const parts = [];
				if (dCol > 0) parts.push('right');
				if (dCol < 0) parts.push('left');
				if (dRow > 0) parts.push('down');
				if (dRow < 0) parts.push('up');
				const direction = parts.join('+') || 'same';
				console.warn(
					`[quality] Oscillation #${oscillations}: item#${movedId} snapped ${direction} to [${to % cols},${Math.floor(to / cols)}], then back within ${gap.toFixed(0)}ms — likely dragging near cell boundary`
				);
			}
		}
		lastSnapFrom = from;
		lastSnapTo = to;
		lastSnapTime = now;
	};

	const reset = () => {
		snapHistory = [];
		oscillations = 0;
		lastSnapFrom = -1;
		lastSnapTo = -1;
		lastSnapTime = 0;
		snapLockUntil = 0;
		pendingReorder = null;
	};

	const isSnapLocked = () => performance.now() < snapLockUntil;

	const lockSnap = () => {
		snapLockUntil = performance.now() + snapLockMs;
	};

	/**
	 * @param {number} from
	 * @param {number} to
	 */
	const setPendingReorder = (from, to) => {
		pendingReorder = { from, to };
	};

	const clearPendingReorder = () => {
		pendingReorder = null;
	};

	/**
	 * Gets the pending reorder operation.
	 * @returns {{ from: number, to: number } | null}
	 */
	const getPendingReorder = () => pendingReorder;

	/**
	 * Checks the alignment of items in the grid.
	 * @returns {{ id: number, index: number, col: number, row: number, direction: string, offset: string, adx: number, ady: number }[]}
	 */
	const checkAlignment = () => {
		/** @type {{ id: number, index: number, col: number, row: number, direction: string, offset: string, adx: number, ady: number }[]} */
		const misaligned = [];
		const items = getItems();
		const draggables = getDraggables();
		items.forEach((item, i) => {
			if (!draggables[i]) return;
			const expected = indexToXY(i);
			const dx = draggables[i].x - expected.x;
			const dy = draggables[i].y - expected.y;
			const adx = Math.abs(dx);
			const ady = Math.abs(dy);
			if (adx > 0.5 || ady > 0.5) {
				const dir = [];
				if (dx > 0.5) dir.push('right');
				if (dx < -0.5) dir.push('left');
				if (dy > 0.5) dir.push('down');
				if (dy < -0.5) dir.push('up');
				misaligned.push({
					id: item.id,
					index: i,
					col: i % cols,
					row: Math.floor(i / cols),
					direction: dir.join('+'),
					offset: `${adx.toFixed(1)}×${ady.toFixed(1)}px`,
					adx,
					ady
				});
			}
		});
		return misaligned;
	};

	/**
	 * @param {{ id: number, index: number, col: number, row: number, direction: string, offset: string, adx: number, ady: number }[]} misaligned
	 */
	const displayReport = (misaligned) => {
		const el = document.getElementById(meterId);
		if (!el) return;
		const items = getItems();
		const totalSnaps = snapHistory.length;
		const misCount = misaligned.length;
		const maxOffset = misaligned.reduce(
			(/** @type {number} */ max, m) => Math.max(max, m.adx, m.ady),
			0
		);
		const pass = misCount === 0 && oscillations === 0;

		const snapSummary =
			snapHistory.length > 0
				? snapHistory
						.map(
							(s) =>
								`item#${s.movedId}:[${s.from % cols},${Math.floor(s.from / cols)}]→[${s.to % cols},${Math.floor(s.to / cols)}]`
						)
						.join(', ')
				: 'none';

		el.innerHTML = [
			`snaps: ${totalSnaps} | oscillations: ${oscillations}`,
			`misaligned: ${misCount}/${items.length} | max offset: ${maxOffset.toFixed(1)}px`,
			...misaligned.map(
				(m) => `item#${m.id} @ [${m.col},${m.row}] shifted ${m.direction} ${m.offset}`
			),
			pass ? '✓ PASS' : '✗ FAIL'
		].join('<br>');
		el.style.opacity = '1';
		el.style.color = pass ? 'rgba(100,255,100,0.7)' : 'rgba(255,100,100,0.7)';

		console.log(
			`[quality] snaps=${totalSnaps} (${snapSummary}), oscillations=${oscillations}, misaligned=${misCount}, maxOffset=${maxOffset.toFixed(1)}px`
		);
		misaligned.forEach((m) => {
			console.warn(
				`[quality] item#${m.id} at grid [${m.col},${m.row}] is shifted ${m.direction} by ${m.offset} — animation not settled or position not snapped to grid`
			);
		});
	};

	const runPostInteractionCheck = () => {
		setTimeout(() => {
			const misaligned = checkAlignment();
			displayReport(misaligned);
		}, settleMs);
	};

	return {
		recordSnap,
		reset,
		isSnapLocked,
		lockSnap,
		setPendingReorder,
		clearPendingReorder,
		getPendingReorder,
		checkAlignment,
		displayReport,
		runPostInteractionCheck
	};
}
