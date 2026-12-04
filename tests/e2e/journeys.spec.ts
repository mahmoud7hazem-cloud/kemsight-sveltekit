import { expect, test } from '@playwright/test';
import { resolve } from 'node:path';
import {
	attachRuntimeGuards,
	checkAccessibility,
	checkLayoutAndMedia,
	screenshotPath
} from './helpers';

const TEST_UPLOAD_IMAGE = resolve('tests/e2e/fixtures/test-upload.png');

test.describe('KemSight Core E2E Journeys', () => {
	test('1. Upload -> Review -> Analyze -> Results (no confidence/demo bar) -> Artifact Detail -> Favorites -> History (no confidence)', async ({
		page
	}) => {
		const monitor = attachRuntimeGuards(page);
		await page.setViewportSize({ width: 1440, height: 900 });

		await page.goto('/en', { waitUntil: 'networkidle' });
		await expect(page.locator('.ks-demo-bar')).toHaveCount(0);

		// Sign-in dialog auto-opens on first site visit
		const firstVisitAuth = page.locator('dialog.ks-auth-dialog[open]');
		await expect(firstVisitAuth).toBeVisible();
		await expect(firstVisitAuth.getByRole('heading', { name: 'Sign in' })).toBeVisible();
		await checkAccessibility(page, 'auto sign-in modal');
		await firstVisitAuth.getByRole('button', { name: 'Close account dialog' }).click();
		await expect(firstVisitAuth).toBeHidden();

		// Menu popover shows polished directory with future features hidden
		await page.locator('header.ks-site-header details summary').click();
		const menuDirectory = page.locator('#site-directory');
		await expect(menuDirectory).toBeVisible();
		await expect(menuDirectory.getByRole('link', { name: /Ask Bot Ankh Amon|Ask Kemi/i })).toHaveCount(0);
		await expect(menuDirectory.getByRole('link', { name: /Hieroglyph recognition/i })).toHaveCount(0);
		await checkAccessibility(page, 'redesigned menu popover');
		await page.screenshot({
			path: screenshotPath('svelte-menu-open-1440.png'),
			fullPage: false
		});
		await page.keyboard.press('Escape');
		await expect(menuDirectory).toBeHidden();

		await page.locator('input[type="file"]').setInputFiles(TEST_UPLOAD_IMAGE);

		// Review state
		await expect(page.getByRole('heading', { name: 'Ready to look closer?' })).toBeVisible();
		const analyzeBtn = page.getByRole('button', { name: 'Analyze photo', exact: true });
		await expect(analyzeBtn).toBeVisible();
		await analyzeBtn.click();

		// Results page (no user-facing confidence score)
		await page.waitForURL('**/en/results/**');
		await expect(page.getByRole('heading', { name: 'A possible discovery.' })).toBeVisible();
		await expect(page.getByText(/Model confidence/i)).toHaveCount(0);
		await checkLayoutAndMedia(page, 'en', 1440, 'results matched');
		await checkAccessibility(page, 'results matched');

		// Navigate to Artifact Detail
		await page.getByRole('link', { name: /View details and sources/i }).click();
		await page.waitForURL('**/en/artifacts/sample-1');
		await expect(
			page.getByRole('heading', { name: 'Artifact Placeholder 01', level: 1 })
		).toBeVisible();
		await expect(page.locator('.ks-artifact-placeholder').first()).toBeVisible();
		await checkLayoutAndMedia(page, 'en', 1440, 'artifact detail sample-1');

		// Save to favorites & verify persistence on /en/favorites
		const saveFavBtn = page.getByRole('button', { name: 'Save artifact' });
		await saveFavBtn.click();
		await expect(page.getByRole('button', { name: 'Remove from favorites' })).toBeVisible();

		// Copy link
		await page.getByRole('button', { name: 'Copy link' }).click();
		await expect(page.getByText('Link copied.')).toBeVisible();

		// Check Favorites page via SPA Menu
		await page.locator('header.ks-site-header details summary').click();
		await page.getByRole('link', { name: 'Saved artifacts' }).first().click();
		await page.waitForURL('**/en/favorites');
		await expect(page.getByRole('link', { name: 'Artifact Placeholder 01' })).toBeVisible();
		await checkAccessibility(page, 'favorites page');

		// Check History page via SPA Menu (must NOT have confidence column)
		await page.locator('header.ks-site-header details summary').click();
		await page.getByRole('link', { name: 'Recognition history' }).first().click();
		await page.waitForURL('**/en/history');
		await expect(page.getByRole('table')).toBeVisible();
		await expect(page.getByRole('columnheader', { name: /confidence/i })).toHaveCount(0);
		await checkAccessibility(page, 'history page');

		monitor.assertClean('Journey 1');
	});

	test('2. Fixtures scenarios: uncertain (multiple candidates) and no-match (tips)', async ({
		page
	}) => {
		const monitor = attachRuntimeGuards(page);
		await page.addInitScript(() => window.sessionStorage.setItem('kemsight.authPromptSeen', '1'));
		await page.setViewportSize({ width: 1440, height: 900 });

		// Uncertain scenario
		await page.goto('/en/fixtures', { waitUntil: 'networkidle' });
		await page.getByRole('button', { name: 'uncertain', exact: true }).click();
		await page.waitForURL('**/en');

		await page.locator('input[type="file"]').setInputFiles(TEST_UPLOAD_IMAGE);
		await page.getByRole('button', { name: 'Analyze photo', exact: true }).click();
		await page.waitForURL('**/en/results/**');
		await expect(page.getByRole('heading', { name: 'A few possibilities.' })).toBeVisible();
		expect(await page.locator('.candidate-list .candidate-item').count()).toBeGreaterThan(1);
		await checkAccessibility(page, 'results uncertain');

		// No-match scenario
		await page.goto('/en/fixtures', { waitUntil: 'networkidle' });
		await page.getByRole('button', { name: 'no-match', exact: true }).click();
		await page.waitForURL('**/en');

		await page.locator('input[type="file"]').setInputFiles(TEST_UPLOAD_IMAGE);
		await page.getByRole('button', { name: 'Analyze photo', exact: true }).click();
		await page.waitForURL('**/en/results/**');
		await expect(page.getByRole('heading', { name: 'No match this time.' })).toBeVisible();
		await expect(page.getByRole('heading', { name: 'A clearer view may help' })).toBeVisible();
		await expect(page.getByText('Keep the camera steady.')).toBeVisible();
		await checkAccessibility(page, 'results no-match');

		monitor.assertClean('Journey 2');
	});

	test('3. Gallery & Explore: search faience, period & location filters, empty state, pagination', async ({
		page
	}) => {
		const monitor = attachRuntimeGuards(page);
		await page.addInitScript(() => window.sessionStorage.setItem('kemsight.authPromptSeen', '1'));
		await page.setViewportSize({ width: 1440, height: 900 });

		await page.goto('/en/explore', { waitUntil: 'networkidle' });
		await expect(page.getByText('Page 1 of 2')).toBeVisible();

		// Pagination Next -> Page 2 -> Previous -> Page 1
		await page.getByRole('button', { name: 'Next', exact: true }).click();
		await page.waitForURL('**/en/explore?page=2');
		await expect(page.getByText('Page 2 of 2')).toBeVisible();
		await page.getByRole('button', { name: 'Previous', exact: true }).click();
		await page.waitForURL('**/en/explore');
		await expect(page.getByText('Page 1 of 2')).toBeVisible();

		// Search 'faience'
		await page.locator('#gallery-query').fill('faience');
		await page.getByRole('button', { name: 'Search', exact: true }).click();
		await page.waitForURL('**/en/explore?q=faience');
		await expect(page.getByText('3 objects')).toBeVisible();
		await expect(page.getByRole('heading', { name: 'Artifact Placeholder 01' })).toBeVisible();

		// Filter by period New Kingdom + Abroad
		await page.locator('#gallery-period').selectOption('New Kingdom');
		await page.locator('#gallery-location').selectOption('true');
		await page.getByRole('button', { name: 'Search', exact: true }).click();
		await expect(page.getByText('1 object')).toBeVisible();

		// Filter by In Egypt -> empty search state
		await page.locator('#gallery-location').selectOption('false');
		await page.getByRole('button', { name: 'Search', exact: true }).click();
		await expect(page.getByRole('heading', { name: 'No artifacts match the current view.' })).toBeVisible();
		await checkAccessibility(page, 'explore empty search state');

		// Clear filters
		await page.getByRole('button', { name: 'Clear filters' }).first().click();
		await page.waitForURL('**/en/explore');
		await expect(page.getByText('6 objects')).toBeVisible();

		monitor.assertClean('Journey 3');
	});

	test('4. Auth Modal: Register demo account -> Sign in -> Profile -> Sign out -> Guest', async ({
		page
	}) => {
		const monitor = attachRuntimeGuards(page);
		await page.addInitScript(() => window.sessionStorage.setItem('kemsight.authPromptSeen', '1'));
		await page.setViewportSize({ width: 1440, height: 900 });

		// Open Register modal
		await page.goto('/en?auth=register', { waitUntil: 'networkidle' });
		const authDialog = page.locator('dialog.ks-auth-dialog[open]');
		await expect(authDialog).toBeVisible();
		await checkAccessibility(page, 'auth register modal');
		await page.screenshot({
			path: screenshotPath('svelte-auth-register-1440.png'),
			fullPage: false
		});

		await page.locator('#auth-full-name').fill('Nadia Hassan');
		await page.locator('#auth-email').fill('nadia@example.invalid');
		await page.locator('#auth-password').fill('SecretPass123');
		await authDialog.getByRole('button', { name: 'Create an account' }).click();

		// Redirects to login mode with success banner
		await page.waitForURL('**auth=login**');
		await expect(
			authDialog.getByText('Account created. Sign in to continue.')
		).toBeVisible();
		await checkAccessibility(page, 'auth login modal');

		await page.locator('#auth-email').fill('nadia@example.invalid');
		await page.locator('#auth-password').fill('SecretPass123');
		await authDialog.getByRole('button', { name: 'Sign in' }).click();

		// Profile page
		await page.waitForURL('**/en/profile');
		await expect(page.getByRole('heading', { name: 'Your profile', level: 1 })).toBeVisible();
		await expect(page.getByText('Nadia Hassan')).toBeVisible();
		await expect(page.getByText('nadia@example.invalid')).toBeVisible();
		await checkAccessibility(page, 'profile page');

		// Sign out -> Guest page
		await page.getByRole('button', { name: 'Sign out' }).click();
		await page.waitForURL('**/en/guest');
		await expect(page.getByRole('heading', { name: 'Guest access', level: 1 })).toBeVisible();
		await checkAccessibility(page, 'guest page');

		monitor.assertClean('Journey 4');
	});

	test('5. Admin Suite: Demo Admin -> Overview KPIs -> Manage -> Create -> Edit -> Image editor -> Delete', async ({
		page
	}) => {
		const monitor = attachRuntimeGuards(page);
		await page.addInitScript(() => window.sessionStorage.setItem('kemsight.authPromptSeen', '1'));
		await page.setViewportSize({ width: 1440, height: 900 });

		await page.goto('/en/admin', { waitUntil: 'networkidle' });
		await page.getByRole('button', { name: 'Open admin demo' }).click();

		// Overview KPIs
		await expect(page.locator('.portal-metrics')).toBeVisible();
		await expect(page.getByText('Total artifacts')).toBeVisible();
		await expect(page.getByText('Recognition requests')).toBeVisible();
		await checkAccessibility(page, 'admin overview');

		// Manage artifacts
		await page.getByRole('link', { name: 'Manage artifacts' }).first().click();
		await page.waitForURL('**/en/admin/artifacts');
		await expect(page.getByRole('table')).toBeVisible();
		await checkAccessibility(page, 'admin artifacts list');

		// Create new artifact
		await page.getByRole('link', { name: 'Add artifact' }).click();
		await page.waitForURL('**/en/admin/artifacts/new');
		await page.locator('#artifact-class-label').fill('qa_canopic_jar');
		await page.locator('#artifact-name-en').fill('QA Canopic Jar');
		await page.locator('#artifact-name-ar').fill('إناء كانوبي تجريبي');
		await page.locator('#artifact-desc-en').fill('Alabaster vessel created during QA verification.');
		await page.locator('#artifact-desc-ar').fill('إناء من المرمر أُنشئ أثناء التحقق.');
		await page.locator('#artifact-period').fill('New Kingdom');
		await page.locator('#artifact-location').fill('Egyptian Museum, Cairo');
		await checkAccessibility(page, 'admin create artifact');
		await page.getByRole('button', { name: 'Save changes' }).click();

		await page.waitForURL('**/en/admin/artifacts');
		await expect(page.getByRole('link', { name: 'QA Canopic Jar' })).toBeVisible();

		// Edit artifact
		const createdRow = page.locator('tr', { hasText: 'QA Canopic Jar' });
		await createdRow.getByRole('link', { name: 'Edit artifact' }).click();
		await page.waitForURL('**/en/admin/artifacts/**/edit');
		await page.locator('#artifact-name-en').fill('QA Canopic Jar Edited');
		await page.getByRole('button', { name: 'Save changes' }).click();

		await page.waitForURL('**/en/admin/artifacts');
		const editedRow = page.locator('tr', { hasText: 'QA Canopic Jar Edited' });
		await expect(editedRow).toBeVisible();

		// Image editor
		await editedRow.getByRole('link', { name: 'Manage images' }).click();
		await page.waitForURL('**/en/admin/artifacts/**/images');
		await page.locator('#artifact-image-upload').setInputFiles(TEST_UPLOAD_IMAGE);
		await page.locator('#artifact-image-license').fill('CC0');
		await expect(page.getByRole('button', { name: 'Save changes' })).toBeEnabled();
		await checkAccessibility(page, 'admin image editor');
		await page.getByRole('button', { name: 'Save changes' }).click();
		await expect(page.locator('.portal-table, img.portal-media, .ks-artifact-image img').first()).toBeVisible();

		// Back to Manage artifacts and delete
		await page.getByRole('link', { name: 'Manage artifacts' }).first().click();
		await page.waitForURL('**/en/admin/artifacts');
		const rowToDelete = page.locator('tr', { hasText: 'QA Canopic Jar Edited' });
		await rowToDelete.getByRole('button', { name: 'Delete artifact' }).click();

		const confirmDialog = page.locator('dialog.ks-dialog[open]');
		await expect(confirmDialog).toBeVisible();
		await confirmDialog.getByRole('button', { name: 'Delete artifact' }).click();
		await expect(confirmDialog).toBeHidden();
		await expect(page.getByRole('link', { name: 'QA Canopic Jar Edited' })).toHaveCount(0);

		monitor.assertClean('Journey 5');
	});

	test('6. Project & Previews: About, Contact, Privacy, Terms, Hieroglyphs, Ask Bot Ankh Amon Chat, Localized 404', async ({
		page
	}) => {
		const monitor = attachRuntimeGuards(page);
		await page.addInitScript(() => window.sessionStorage.setItem('kemsight.authPromptSeen', '1'));
		await page.setViewportSize({ width: 1440, height: 900 });

		for (const sub of [
			{ path: '/en/about', heading: 'About KemSight' },
			{ path: '/en/contact', heading: 'Contact' },
			{ path: '/en/privacy', heading: 'Privacy' },
			{ path: '/en/terms', heading: 'Terms of use' }
		]) {
			await page.goto(sub.path, { waitUntil: 'networkidle' });
			await expect(page.getByRole('heading', { name: sub.heading, level: 1 })).toBeVisible();
			await checkLayoutAndMedia(page, 'en', 1440, sub.path);
			await checkAccessibility(page, sub.path);
		}

		// Hieroglyphs: upload preview image -> Show sample result -> Gardiner G1 U+1313F
		await page.goto('/en/hieroglyphs', { waitUntil: 'networkidle' });
		await page.locator('#hieroglyph-image-input').setInputFiles(TEST_UPLOAD_IMAGE);
		await expect(page.locator('img.portal-media')).toBeVisible();
		await page.getByRole('button', { name: 'Show sample result' }).click();
		await expect(page.getByText('G1', { exact: true })).toBeVisible();
		await expect(page.getByText('U+1313F', { exact: true })).toBeVisible();
		await checkAccessibility(page, 'hieroglyphs result');

		// Ask Kemi Chat: click sample prompt -> verify reply
		await page.goto('/en/chat', { waitUntil: 'networkidle' });
		await page
			.getByRole('button', { name: 'Where can I read more about an artifact?' })
			.click();
		await expect(
			page.getByText(/Open the artifact catalog entry to inspect its historical period/)
		).toBeVisible();
		await checkAccessibility(page, 'chat sample reply');

		// Localized 404 recovery (EN and AR)
		monitor.allowNotFoundPath('does-not-exist');
		await page.goto('/en/does-not-exist', { waitUntil: 'networkidle' });
		await expect(
			page.getByRole('heading', { name: 'This page could not be found', level: 1 })
		).toBeVisible();
		await expect(page.locator('.ks-error-shell')).toHaveAttribute('dir', 'ltr');
		await checkAccessibility(page, 'localized 404 en');

		await page.goto('/ar/does-not-exist', { waitUntil: 'networkidle' });
		await expect(page.locator('.ks-error-shell')).toHaveAttribute('dir', 'rtl');
		await checkAccessibility(page, 'localized 404 ar');
		monitor.allowNotFoundPath(null);

		monitor.assertClean('Journey 6');
	});

	test('7. Future Phase 2 features: Bot Ankh Amon floating guide dock stays hidden until enabled', async ({
		page
	}) => {
		const monitor = attachRuntimeGuards(page);
		await page.addInitScript(() => window.sessionStorage.setItem('kemsight.authPromptSeen', '1'));
		await page.setViewportSize({ width: 1440, height: 900 });

		await page.goto('/en', { waitUntil: 'networkidle' });
		await expect(page.locator('.guide-dock')).toHaveCount(0);

		monitor.assertClean('Journey 7');
	});
});
