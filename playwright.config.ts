import { defineConfig } from '@playwright/test';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

function resolveChromiumExecutable(): string | undefined {
	if (process.env.CHROMIUM_PATH && existsSync(process.env.CHROMIUM_PATH)) {
		return process.env.CHROMIUM_PATH;
	}
	const installations = 'C:/Users/mahmoud hazem/AppData/Local/ms-playwright';
	if (!existsSync(installations)) return undefined;
	const folder = readdirSync(installations).find((name) => name.startsWith('chromium-'));
	if (!folder) return undefined;
	const candidate = join(installations, folder, 'chrome-win64', 'chrome.exe');
	return existsSync(candidate) ? candidate : undefined;
}

const executablePath = resolveChromiumExecutable();

export default defineConfig({
	testDir: './tests/e2e',
	fullyParallel: false,
	workers: 1,
	timeout: 60_000,
	expect: {
		timeout: 15_000
	},
	reporter: [['list']],
	use: {
		baseURL: 'http://127.0.0.1:4173',
		headless: true,
		permissions: ['clipboard-read', 'clipboard-write'],
		launchOptions: executablePath ? { executablePath } : undefined
	},
	webServer: {
		command: 'npm run preview -- --host 127.0.0.1 --port 4173',
		url: 'http://127.0.0.1:4173/en',
		reuseExistingServer: true,
		timeout: 60_000
	}
});
