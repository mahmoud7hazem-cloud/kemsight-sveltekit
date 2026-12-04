import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';

export const SCREENSHOT_DIR =
	'C:/Users/mahmoud hazem/.gemini/antigravity/brain/f64dafe2-3142-4401-b314-5f41eeb5d8cd/qa-screenshots';

export function ensureScreenshotDir(): void {
	mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

export function screenshotPath(filename: string): string {
	ensureScreenshotDir();
	return join(SCREENSHOT_DIR, filename);
}

export interface RuntimeMonitor {
	consoleErrors: string[];
	pageErrors: string[];
	failedRequests: Array<{ url: string; status: number }>;
	requestedUrls: string[];
	allowNotFoundPath: (pathFragment: string | null) => void;
	assertClean: (contextLabel: string) => void;
}

export function attachRuntimeGuards(page: Page): RuntimeMonitor {
	const consoleErrors: string[] = [];
	const pageErrors: string[] = [];
	const failedRequests: Array<{ url: string; status: number }> = [];
	const requestedUrls: string[] = [];
	let ignoredNotFoundFragment: string | null = null;

	page.on('console', (msg) => {
		if (msg.type() === 'error') {
			const text = msg.text();
			if (ignoredNotFoundFragment && text.includes('404')) {
				return;
			}
			consoleErrors.push(text);
		}
	});

	page.on('pageerror', (err) => {
		pageErrors.push(err.message);
	});

	page.on('request', (req) => {
		requestedUrls.push(req.url());
	});

	page.on('response', (res) => {
		const url = res.url();
		const status = res.status();
		if (status >= 400 && url.startsWith('http://127.0.0.1:4173')) {
			if (ignoredNotFoundFragment && status === 404 && url.includes(ignoredNotFoundFragment)) {
				return;
			}
			failedRequests.push({ url, status });
		}
	});

	return {
		consoleErrors,
		pageErrors,
		failedRequests,
		requestedUrls,
		allowNotFoundPath(fragment: string | null) {
			ignoredNotFoundFragment = fragment;
		},
		assertClean(contextLabel: string) {
			expect(consoleErrors, `${contextLabel}: console.error`).toEqual([]);
			expect(pageErrors, `${contextLabel}: pageerror`).toEqual([]);
			expect(failedRequests, `${contextLabel}: failed requests (>=400)`).toEqual([]);
		}
	};
}

export async function waitForFontsAndImages(page: Page): Promise<void> {
	await page.evaluate(async () => {
		await document.fonts.ready;
		const imgs = Array.from(document.querySelectorAll('img'));
		await Promise.all(
			imgs.map((img) => {
				if (img.loading === 'lazy') {
					img.loading = 'eager';
				}
				if (img.complete && img.naturalWidth > 0) return Promise.resolve();
				return img.decode().catch(() => undefined);
			})
		);
	});
}

export async function checkLayoutAndMedia(
	page: Page,
	locale: 'en' | 'ar',
	width: number,
	label: string
): Promise<void> {
	await waitForFontsAndImages(page);

	const htmlDir = await page.locator('html').getAttribute('dir');
	expect(htmlDir, `${label} dir`).toBe(locale === 'ar' ? 'rtl' : 'ltr');

	const htmlLang = await page.locator('html').getAttribute('lang');
	expect(htmlLang, `${label} lang`).toBe(locale);

	const overflowInfo = await page.evaluate(() => {
		const vw = window.innerWidth;
		const sw = document.documentElement.scrollWidth;
		if (sw <= vw) return null;
		const culprits: Array<{
			tag: string;
			cls: string;
			left: number;
			right: number;
			width: number;
			text: string;
		}> = [];
		for (const el of document.querySelectorAll('*')) {
			const r = el.getBoundingClientRect();
			if (r.width > 0 && (r.right > vw + 1 || r.left < -1)) {
				culprits.push({
					tag: el.tagName,
					cls: typeof el.className === 'string' ? el.className : '',
					left: Math.round(r.left),
					right: Math.round(r.right),
					width: Math.round(r.width),
					text: (el.textContent || '').trim().slice(0, 40)
				});
			}
		}
		return { vw, sw, culprits: culprits.slice(0, 12) };
	});
	expect(overflowInfo, `${label} horizontal overflow at ${width}px`).toBeNull();

	const brokenImages = await page.locator('img').evaluateAll((imgs) =>
		imgs
			.filter((img) => img.offsetParent !== null || img.getAttribute('src'))
			.filter((img) => !img.complete || img.naturalWidth === 0)
			.map((img) => img.getAttribute('src') || img.alt || '(unknown)')
	);
	expect(brokenImages, `${label} broken images`).toEqual([]);

	const fontStatus = await page.evaluate(() => document.fonts.status);
	expect(fontStatus, `${label} document.fonts.status`).toBe('loaded');
}

export async function checkAccessibility(page: Page, label: string): Promise<void> {
	const results = await new AxeBuilder({ page })
		.withTags(['wcag2a', 'wcag2aa', 'wcag21aa', 'wcag22aa'])
		.analyze();

	const summary = results.violations.map((v) => ({
		id: v.id,
		impact: v.impact,
		help: v.help,
		nodes: v.nodes.map((n) => ({ target: n.target, failureSummary: n.failureSummary }))
	}));

	expect(summary, `${label} axe WCAG 2.2 AA violations`).toEqual([]);
}
