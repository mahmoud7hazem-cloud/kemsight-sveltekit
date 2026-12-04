<script lang="ts">
	import { page } from '$app/state';
	import type { Locale } from '#lib/api';
	import { features } from '#lib/config/features.ts';
	import { getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';

	interface Props {
		locale: Locale;
		inHeader?: boolean;
		onSelect?: () => void;
	}

	let { locale, inHeader = false, onSelect }: Props = $props();

	let dict = $derived(getDictionary(locale));

	type DirectoryPath =
		| 'home'
		| 'gallery'
		| 'explore'
		| 'identify'
		| 'favorites'
		| 'hieroglyphs'
		| 'chat'
		| 'login'
		| 'register'
		| 'guest'
		| 'profile'
		| 'history'
		| 'admin'
		| 'about'
		| 'contact'
		| 'privacy'
		| 'terms';

	let groups = $derived.by<Array<{ label: string; paths: DirectoryPath[] }>>(() => {
		const collectionPaths: DirectoryPath[] = ['home', 'gallery', 'explore', 'identify', 'favorites'];
		if (features.hieroglyphsNav) collectionPaths.push('hieroglyphs');
		if (features.askBotAnkhAmonNav) collectionPaths.push('chat');

		return [
			{
				label: dict.collection,
				paths: collectionPaths
			},
			{
				label: dict.account,
				paths: ['login', 'register', 'guest', 'profile', 'history', 'admin']
			},
			{
				label: dict.brandName,
				paths: ['about', 'contact', 'privacy', 'terms']
			}
		];
	});

	function buildAuthHref(mode: 'login' | 'register'): string {
		const params = new URLSearchParams(page.url.search);
		params.set('auth', mode);
		const qs = params.toString();
		return `${page.url.pathname}${qs ? `?${qs}` : ''}`;
	}

	function buildPathHref(path: DirectoryPath): string {
		if (path === 'login' || path === 'register') return buildAuthHref(path);
		if (path === 'home') return appPath(`/${locale}`);
		return appPath(`/${locale}/${path}`);
	}
</script>

<nav
	id={inHeader ? 'site-directory' : undefined}
	class={`ks-directory ${inHeader ? 'is-header' : ''}`.trim()}
	aria-label={inHeader ? dict.menu : dict.more}
>
	{#each groups as group (group.label)}
		<ul class="ks-directory-group">
			<li class="eyebrow">{group.label}</li>
			{#each group.paths as path (path)}
				<li>
					{#if path === 'login' || path === 'register'}
						<a
							href={buildAuthHref(path)}
							data-sveltekit-replacestate
							aria-haspopup="dialog"
							onclick={() => onSelect?.()}
						>
							{dict[path]}
						</a>
					{:else}
						<a href={buildPathHref(path)} onclick={() => onSelect?.()}>
							{dict[path]}
						</a>
					{/if}
				</li>
			{/each}
		</ul>
	{/each}
</nav>

<style>
	.ks-directory {
		display: flex;
		align-items: flex-start;
		flex-wrap: wrap;
		gap: 1.25rem 2.5rem;
	}

	.ks-directory.is-header {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		align-items: start;
		gap: var(--ks-space-4) var(--ks-space-6);
		padding: var(--ks-space-6);
		background: #fdf9f1;
		color: var(--ks-ink);
		border: 1px solid var(--ks-gold);
		border-radius: var(--ks-radius-lg);
		box-shadow: none;
	}

	.ks-directory-group {
		list-style: none;
		padding: 0;
		margin: 0;
		min-inline-size: 0;
	}

	.ks-directory-group li + li {
		margin-block-start: 0.125rem;
	}

	.ks-directory.is-header .eyebrow {
		color: #7c5e22;
		padding-inline: 0.625rem;
		padding-block-end: var(--ks-space-2);
		margin-block-end: var(--ks-space-2);
		border-block-end: 1px solid var(--ks-line);
	}

	.ks-directory a {
		display: flex;
		align-items: center;
		min-block-size: 44px;
		padding-block: 0.25rem;
		color: var(--ks-primary);
		text-decoration: underline;
		text-underline-offset: 0.2em;
		overflow-wrap: anywhere;
	}

	.ks-directory.is-header a {
		box-sizing: border-box;
		inline-size: 100%;
		min-block-size: 40px;
		padding: 0.45rem 0.625rem;
		border-radius: var(--ks-radius-sm);
		color: var(--ks-ink);
		font-size: 0.9375rem;
		font-weight: 500;
		text-decoration: none;
		transition:
			background-color 140ms ease,
			color 140ms ease;
	}

	.ks-directory a:hover {
		color: var(--ks-primary-hover);
	}

	.ks-directory.is-header a:hover {
		background: rgba(28, 89, 83, 0.09);
		color: var(--ks-primary);
	}

	.ks-directory a:focus-visible {
		outline: 3px solid var(--ks-ink);
		outline-offset: 2px;
		box-shadow: none;
	}

	@media (max-width: 640px) {
		.ks-directory.is-header {
			grid-template-columns: repeat(2, minmax(0, 1fr));
			padding: var(--ks-space-4);
			gap: var(--ks-space-4);
		}
	}

	@media (max-width: 400px) {
		.ks-directory.is-header {
			grid-template-columns: minmax(0, 1fr);
		}
	}
</style>
