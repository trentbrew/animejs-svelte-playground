import { test, expect } from '@playwright/test';
import {
	dragFromTo,
	dragByOffset,
	waitForMeterPass,
	readMeter,
	collectWarnings
} from './helpers';

test.describe('grid-reorder-2 (packed, resizable)', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/grid-reorder-2');
		await page.waitForSelector('#grid-reorder-2 .draggable');
	});

	test('reorder 1x1 -> other 1x1', async ({ page }) => {
		const warnings = collectWarnings(page);
		const boxes = page.locator('#grid-reorder-2 .draggable');
		await dragFromTo(page, boxes.nth(0), boxes.nth(3));
		await waitForMeterPass(page, 'jank-meter-2');
		const text = await readMeter(page, 'jank-meter-2');
		expect(text).toContain('PASS');
		expect(warnings.filter((w) => w.includes('[grid-2]'))).toEqual([]);
	});

	test('reorder 2x1 box', async ({ page }) => {
		const boxes = page.locator('#grid-reorder-2 .draggable');
		await dragFromTo(page, boxes.nth(1), boxes.nth(5));
		await waitForMeterPass(page, 'jank-meter-2');
	});

	test('reorder 1x2 box', async ({ page }) => {
		const boxes = page.locator('#grid-reorder-2 .draggable');
		await dragFromTo(page, boxes.nth(4), boxes.nth(0));
		await waitForMeterPass(page, 'jank-meter-2');
	});

	test('add box then reorder', async ({ page }) => {
		await page.click('#grid-reorder-2 .add-btn');
		await page.waitForTimeout(500);
		await waitForMeterPass(page, 'jank-meter-2');
		const boxes = page.locator('#grid-reorder-2 .draggable');
		await dragFromTo(page, boxes.last(), boxes.nth(0));
		await waitForMeterPass(page, 'jank-meter-2');
	});

	test('delete box settles', async ({ page }) => {
		const initial = await page.locator('#grid-reorder-2 .draggable').count();
		await page
			.locator('#grid-reorder-2 .grid-cell')
			.nth(1)
			.hover();
		await page
			.locator('#grid-reorder-2 .grid-cell')
			.nth(1)
			.locator('.delete-btn')
			.click();
		await page.waitForTimeout(500);
		expect(await page.locator('#grid-reorder-2 .draggable').count()).toBe(initial - 1);
		await waitForMeterPass(page, 'jank-meter-2');
	});

	test('resize grow 1x1 -> 2x2', async ({ page }) => {
		const handles = page.locator('#grid-reorder-2 .resize-handle');
		await handles.nth(0).hover({ force: true });
		await dragByOffset(page, handles.nth(0), 160, 160, 20);
		await waitForMeterPass(page, 'jank-meter-2');
		const text = await readMeter(page, 'jank-meter-2');
		expect(text).toContain('PASS');
	});

	test('resize shrink 2x1 -> 1x1', async ({ page }) => {
		const handles = page.locator('#grid-reorder-2 .resize-handle');
		await handles.nth(1).hover({ force: true });
		await dragByOffset(page, handles.nth(1), -80, 0, 20);
		await waitForMeterPass(page, 'jank-meter-2');
	});

	test('rapid double drag', async ({ page }) => {
		const boxes = page.locator('#grid-reorder-2 .draggable');
		await dragFromTo(page, boxes.nth(0), boxes.nth(3));
		await dragFromTo(page, boxes.nth(2), boxes.nth(0));
		await waitForMeterPass(page, 'jank-meter-2');
	});

	test('no overlap when filled with 2x2 items', async ({ page }) => {
		for (let i = 0; i < 5; i++) {
			await page.click('#grid-reorder-2 .add-btn');
			await page.waitForTimeout(100);
		}
		await page.waitForTimeout(500);
		await waitForMeterPass(page, 'jank-meter-2');
		const text = await readMeter(page, 'jank-meter-2');
		expect(text).not.toContain('overlap');
	});
});
