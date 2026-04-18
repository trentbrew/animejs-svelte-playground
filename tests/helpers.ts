import type { Page, Locator } from '@playwright/test';

export async function centerOf(loc: Locator): Promise<{ x: number; y: number }> {
	const box = await loc.boundingBox();
	if (!box) throw new Error('locator has no bounding box');
	return { x: box.x + box.width / 2, y: box.y + box.height / 2 };
}

export async function dragFromTo(
	page: Page,
	fromLoc: Locator,
	toLoc: Locator,
	steps = 20
) {
	const from = await centerOf(fromLoc);
	const to = await centerOf(toLoc);
	await page.mouse.move(from.x, from.y);
	await page.mouse.down();
	for (let i = 1; i <= steps; i++) {
		const t = i / steps;
		await page.mouse.move(
			from.x + (to.x - from.x) * t,
			from.y + (to.y - from.y) * t,
			{ steps: 1 }
		);
	}
	await page.mouse.up();
}

export async function dragByOffset(
	page: Page,
	loc: Locator,
	dx: number,
	dy: number,
	steps = 20
) {
	const start = await centerOf(loc);
	await page.mouse.move(start.x, start.y);
	await page.mouse.down();
	for (let i = 1; i <= steps; i++) {
		const t = i / steps;
		await page.mouse.move(start.x + dx * t, start.y + dy * t, { steps: 1 });
	}
	await page.mouse.up();
}

export async function waitForMeterPass(page: Page, meterId: string, timeout = 3_000) {
	await page.waitForFunction(
		(id) => {
			const el = document.getElementById(id);
			return !!el && /PASS/.test(el.textContent || '');
		},
		meterId,
		{ timeout }
	);
}

export async function readMeter(page: Page, meterId: string): Promise<string> {
	return await page.evaluate((id) => {
		const el = document.getElementById(id);
		return el?.textContent || '';
	}, meterId);
}

export function collectWarnings(page: Page): string[] {
	const warnings: string[] = [];
	page.on('console', (msg) => {
		if (msg.type() === 'warning') warnings.push(msg.text());
	});
	return warnings;
}
