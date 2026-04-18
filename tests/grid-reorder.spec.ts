import { test, expect } from '@playwright/test';
import { dragFromTo, waitForMeterPass, readMeter, collectWarnings } from './helpers';

test.describe('grid-reorder (uniform 1x1)', () => {
	test.beforeEach(async ({ page }) => {
		await page.goto('/grid-reorder');
		await page.waitForSelector('#grid-reorder .draggable');
	});

	test('reorder 0 -> 4', async ({ page }) => {
		const warnings = collectWarnings(page);
		const boxes = page.locator('#grid-reorder .draggable');
		await dragFromTo(page, boxes.nth(0), boxes.nth(4));
		await waitForMeterPass(page, 'jank-meter');
		const text = await readMeter(page, 'jank-meter');
		expect(text).toContain('PASS');
		expect(warnings.filter((w) => w.includes('[quality]'))).toEqual([]);
	});

	test('reorder 8 -> 0', async ({ page }) => {
		const boxes = page.locator('#grid-reorder .draggable');
		await dragFromTo(page, boxes.nth(8), boxes.nth(0));
		await waitForMeterPass(page, 'jank-meter');
	});

	test('add then reorder new box', async ({ page }) => {
		await page.click('#grid-reorder .add-btn');
		await page.waitForTimeout(500);
		const boxes = page.locator('#grid-reorder .draggable');
		expect(await boxes.count()).toBe(10);
		await dragFromTo(page, boxes.nth(9), boxes.nth(0));
		await waitForMeterPass(page, 'jank-meter');
	});

	test('double grab interrupt', async ({ page }) => {
		const boxes = page.locator('#grid-reorder .draggable');
		await dragFromTo(page, boxes.nth(0), boxes.nth(2));
		await dragFromTo(page, boxes.nth(1), boxes.nth(7));
		await waitForMeterPass(page, 'jank-meter');
	});
});
