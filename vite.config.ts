import adapter from '@sveltejs/adapter-static';
import { sveltekit } from '@sveltejs/kit/vite';
import { defineConfig } from 'vite';

const rawBase =
	(globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env
		?.BASE_PATH ?? '';
const basePath: '' | `/${string}` = rawBase.startsWith('/') ? (rawBase as `/${string}`) : '';

export default defineConfig({
	plugins: [
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			adapter: adapter({
				pages: 'build',
				assets: 'build',
				fallback: 'index.html'
			}),
			paths: {
				base: basePath
			}
		})
	]
});
