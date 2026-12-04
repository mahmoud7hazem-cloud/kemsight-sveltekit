import { expect, test } from '@playwright/test';
import {
	attachRuntimeGuards,
	checkAccessibility,
	checkLayoutAndMedia,
	screenshotPath
} from './helpers';

const WIDTHS = [320, 390, 768, 1440] as const;

const ROUTES: Array<{
	path: string;
	locale: 'en' | 'ar';
	readySelector: string;
	screenshotKey?: string;
	unlockAdmin?: boolean;
}> = [
	{
		path: '/en',
		locale: 'en',
		readySelector: 'h1',
		screenshotKey: 'home-en'
	},
	{
		path: '/ar',
		locale: 'ar',
		readySelector: 'h1',
		screenshotKey: 'home-ar'
	},
	{
		path: '/en/explore',
		locale: 'en',
		readySelector: 'h1',
		screenshotKey: 'explore-en'
	},
	{
		path: '/ar/explore',
		locale: 'ar',
		readySelector: 'h1'
	},
	{
		path: '/en/artifacts/sample-1',
		locale: 'en',
		readySelector: 'h1'
	},
	{
		path: '/ar/artifacts/sample-1',
		locale: 'ar',
		readySelector: 'h1'
	},
	{
		path: '/en/admin',
		locale: 'en',
		readySelector: 'h1',
		screenshotKey: 'admin-en',
		unlockAdmin: true
	},
	{
		path: '/ar/admin',
		locale: 'ar',
		readySelector: 'h1',
		unlockAdmin: true
	},
	{
		path: '/en/hieroglyphs',
		locale: 'en',
		readySelector: 'h1'
	},
	{
		path: '/ar/hieroglyphs',
		locale: 'ar',
		readySelector: 'h1'
	},
	{
		path: '/en/chat',
		locale: 'en',
		readySelector: 'h1'
	},
	{
		path: '/ar/chat',
		locale: 'ar',
		readySelector: 'h1'
	}
];

test.describe('Responsive, RTL, Asset, Font, Chunk & Axe WCAG 2.2 AA matrix', () => {
	test('initial homepage load does not fetch three.js chunks', async ({ page }) => {
		const monitor = attachRuntimeGuards(page);
		await page.addInitScript(() => window.sessionStorage.setItem('kemsight.authPromptSeen', '1'));
		await page.setViewportSize({ width: 1440, height: 900 });
		await page.goto('/en', { waitUntil: 'networkidle' });
		await checkLayoutAndMedia(page, 'en', 1440, 'home initial chunk check');

		// Confirm Three.js / PharaohScene chunks were not requested while sealed
		const threeRequests = monitor.requestedUrls.filter(
			(url) =>
				/three/i.test(url) ||
				/PharaohScene/i.test(url) ||
				/D628OPAW|C4h-S1jn|DEc9MMve|3bjRYLez|BVof7BkP|CcsdbdAV/.test(url)
		);
		expect(threeRequests, 'Three.js chunks loaded eagerly on sealed homepage').toEqual([]);
		monitor.assertClean('home initial chunk check');
	});

	for (const route of ROUTES) {
		test(`${route.path} (${route.locale}) across 320/390/768/1440`, async ({ page }) => {
			const monitor = attachRuntimeGuards(page);
			await page.addInitScript(() => window.sessionStorage.setItem('kemsight.authPromptSeen', '1'));

			for (const width of WIDTHS) {
				await page.setViewportSize({ width, height: 900 });
				await page.goto(route.path, { waitUntil: 'networkidle' });
				await page.locator(route.readySelector).first().waitFor({ state: 'visible' });

				// Wait for async artifact fetches to finish if loading skeletons appear
				await page.waitForFunction(
					() => !document.querySelector('[aria-busy="true"]'),
					undefined,
					{ timeout: 15_000 }
				);

				if (route.unlockAdmin) {
					const demoBtn = page.getByRole('button', {
						name: route.locale === 'ar' ? 'افتح تجربة الإدارة' : 'Open admin demo'
					});
					if (await demoBtn.isVisible().catch(() => false)) {
						await demoBtn.click();
						await page.locator('.portal-metrics').waitFor({ state: 'visible' });
					}
				}

				const label = `${route.path} @ ${width}px`;
				await checkLayoutAndMedia(page, route.locale, width, label);
				await checkAccessibility(page, label);

				if (route.screenshotKey === 'home-en' && (width === 1440 || width === 390)) {
					await page.screenshot({
						path: screenshotPath(`svelte-home-en-${width}.png`),
						fullPage: true
					});
				}
				if (route.screenshotKey === 'home-ar' && (width === 1440 || width === 390)) {
					await page.screenshot({
						path: screenshotPath(`svelte-home-ar-${width}.png`),
						fullPage: true
					});
				}
				if (route.screenshotKey === 'explore-en' && width === 1440) {
					await page.screenshot({
						path: screenshotPath('svelte-explore-en-1440.png'),
						fullPage: true
					});
				}
				if (route.screenshotKey === 'admin-en' && width === 1440) {
					await page.screenshot({
						path: screenshotPath('svelte-admin-1440.png'),
						fullPage: true
					});
				}
			}

			monitor.assertClean(route.path);
		});
	}
});
