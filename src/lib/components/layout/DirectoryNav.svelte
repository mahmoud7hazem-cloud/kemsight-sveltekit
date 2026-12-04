<script lang="ts">
	import { page } from '$app/state';
	import type { Locale } from '#lib/api';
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

	let groups = $derived<Array<{ label: string; paths: DirectoryPath[] }>>([
		{
			label: dict.collection,
			paths: ['home', 'gallery', 'explore', 'identify', 'favorites', 'hieroglyphs', 'chat']
		},
		{
			label: dict.account,
			paths: ['login', 'register', 'guest', 'profile', 'history', 'admin']
		},
		{
			label: dict.brandName,
			paths: ['about', 'contact', 'privacy', 'terms']
		}
	]);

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
		gap: 0.75rem 1rem;
		padding: var(--ks-space-4);
		background: var(--ks-surface);
		color: var(--ks-ink);
		border: 1px solid var(--ks-gold);
		border-radius: var(--ks-radius-sm);
		box-shadow: var(--ks-shadow-card);
	}

	.ks-directory-group {
		list-style: none;
		padding: 0;
		margin: 0;
	}

	.ks-directory-group li + li {
		margin-block-start: 0.25rem;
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

	.ks-directory a:hover {
		color: var(--ks-primary-hover);
	}

	.ks-directory a:focus-visible {
		outline: 3px solid var(--ks-ink);
		outline-offset: 2px;
		box-shadow: none;
	}

	@media (max-width: 480px) {
		.ks-directory.is-header {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
