<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import type { Locale } from '#lib/api';
	import { getDictionary, LOCALE_STORAGE_KEY } from '#lib/i18n';
	import { appPath, staticAsset } from '#lib/paths';
	import { identifyStore, sessionStore } from '#lib/stores';
	import DirectoryNav from './DirectoryNav.svelte';

	interface Props {
		locale: Locale;
	}

	let { locale }: Props = $props();

	let dict = $derived(getDictionary(locale));
	let otherLocale = $derived<Locale>(locale === 'ar' ? 'en' : 'ar');
	let disclosureEl: HTMLDetailsElement | undefined = $state();
	let summaryEl: HTMLElement | undefined = $state();

	let pathname = $derived(page.url.pathname);
	let relativePath = $derived.by(() => {
		const homeRoot = appPath(`/${locale}`);
		if (homeRoot !== `/${locale}` && pathname.startsWith(homeRoot.slice(0, -(`/${locale}`.length)))) {
			const prefix = homeRoot.slice(0, -(`/${locale}`.length));
			return pathname.slice(prefix.length) || '/';
		}
		return pathname;
	});

	let isHome = $derived(
		relativePath === `/${locale}` || relativePath === `/${locale}/`
	);
	let isIdentify = $derived(
		isHome || relativePath.startsWith(`/${locale}/identify`)
	);
	let isGallery = $derived(relativePath.startsWith(`/${locale}/gallery`));
	let isExplore = $derived(relativePath.startsWith(`/${locale}/explore`));
	let isProfile = $derived(relativePath.startsWith(`/${locale}/profile`));

	let loginHref = $derived.by(() => {
		const params = new URLSearchParams(page.url.search);
		params.set('auth', 'login');
		return `${pathname}?${params.toString()}`;
	});

	$effect(() => {
		// Close menu dropdown whenever route changes.
		pathname;
		if (disclosureEl) disclosureEl.open = false;
	});

	$effect(() => {
		if (typeof document === 'undefined') return;
		function onPointerDown(event: PointerEvent) {
			if (
				disclosureEl?.open &&
				event.target instanceof Node &&
				!disclosureEl.contains(event.target)
			) {
				disclosureEl.open = false;
			}
		}
		document.addEventListener('pointerdown', onPointerDown);
		return () => document.removeEventListener('pointerdown', onPointerDown);
	});

	function switchLocale() {
		try {
			window.localStorage.setItem(LOCALE_STORAGE_KEY, otherLocale);
		} catch {
			// URL carries the selected locale even if storage is blocked.
		}
		const switchedPath = relativePath.replace(/^\/(en|ar)(?=\/|$)/, `/${otherLocale}`);
		const target = `${appPath(switchedPath)}${page.url.search}`;
		void goto(target);
	}

	function handleMenuKeyDown(event: KeyboardEvent) {
		if (event.key === 'Escape' && disclosureEl?.open) {
			disclosureEl.open = false;
			summaryEl?.focus();
		}
	}

	function handleBrandClick(event: MouseEvent) {
		if (
			event.defaultPrevented ||
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey
		) {
			return;
		}
		if (disclosureEl) disclosureEl.open = false;
		identifyStore.reset();
		if (isHome && !page.url.search && typeof window !== 'undefined') {
			window.scrollTo(0, 0);
			document.getElementById('main')?.focus({ preventScroll: true });
		}
	}
</script>

<svelte:window onkeydown={handleMenuKeyDown} />

<header class="ks-site-header">
	<div class="ks-header-inner">
		<a class="ks-brand-lockup" href={appPath(`/${locale}`)} onclick={handleBrandClick}>
			<img
				class="ks-brand-logo"
				src={staticAsset('brand/eye-of-horus.png')}
				width="56"
				height="56"
				alt=""
			/>
			<span class="ks-brand-copy">
				<strong>{dict.brandName}</strong>
				<small>{dict.brandTagline}</small>
			</span>
		</a>

		<div class="ks-site-actions">
			<nav class="ks-site-shortcuts" aria-label={dict.mainNavigation}>
				<a href={appPath(`/${locale}`)} class:active={isIdentify} aria-current={isIdentify ? 'page' : undefined}>
					{dict.identifyShort}
				</a>
				<a href={appPath(`/${locale}/gallery`)} class:active={isGallery} aria-current={isGallery ? 'page' : undefined}>
					{dict.gallery}
				</a>
				<a href={appPath(`/${locale}/explore`)} class:active={isExplore} aria-current={isExplore ? 'page' : undefined}>
					{dict.explore}
				</a>
			</nav>

			<div class="ks-site-account">
				{#if sessionStore.session}
					<a
						class="ks-site-control"
						class:active={isProfile}
						href={appPath(`/${locale}/profile`)}
						aria-current={isProfile ? 'page' : undefined}
					>
						{dict.profile}
					</a>
				{:else}
					<a
						class="ks-site-control"
						href={loginHref}
						data-sveltekit-replacestate
						aria-haspopup="dialog"
					>
						{dict.login}
					</a>
				{/if}
			</div>

			<details class="ks-site-menu" bind:this={disclosureEl}>
				<summary class="ks-site-control" bind:this={summaryEl} aria-controls="site-directory">
					{dict.menu}
				</summary>
				<div class="ks-menu-popover">
					<DirectoryNav
						{locale}
						inHeader
						onSelect={() => {
							if (disclosureEl) disclosureEl.open = false;
							summaryEl?.focus();
						}}
					/>
				</div>
			</details>

			<button
				type="button"
				class="ks-language-button"
				lang={otherLocale}
				onclick={switchLocale}
			>
				{dict.switchLanguageLabel}
			</button>
		</div>
	</div>
</header>

<style>
	.ks-site-header {
		background: var(--ks-header);
		border-block-end: 1px solid #b69355;
		color: var(--ks-on-dark);
	}

	.ks-header-inner {
		position: relative;
		max-inline-size: var(--ks-max-width);
		margin-inline: auto;
		padding-block: var(--ks-space-4);
		padding-inline: var(--ks-space-8);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ks-space-6);
	}

	.ks-brand-lockup {
		display: inline-flex;
		align-items: center;
		gap: var(--ks-space-4);
		min-block-size: 48px;
		min-inline-size: 0;
		color: var(--ks-on-dark);
		text-decoration: none;
	}

	.ks-brand-logo {
		display: block;
		inline-size: 64px;
		block-size: 64px;
		object-fit: contain;
		border-radius: 3px;
		border: 1px solid #c6a66f;
		background: #e9d4b3;
		flex-shrink: 0;
	}

	.ks-brand-copy {
		display: grid;
		gap: 2px;
		min-inline-size: 0;
	}

	.ks-brand-copy strong {
		font-family: var(--ks-font-serif);
		font-size: 1.75rem;
		font-weight: 400;
		letter-spacing: -0.02em;
		line-height: 1.15;
		color: var(--ks-on-dark);
	}

	.ks-brand-copy small {
		font-size: 0.625rem;
		letter-spacing: 0.14em;
		font-weight: 600;
		color: var(--ks-on-dark-gold);
	}

	:global([dir='rtl']) .ks-brand-copy small {
		letter-spacing: 0;
	}

	.ks-site-actions {
		display: flex;
		align-items: center;
		gap: clamp(0.45rem, 1.3vw, 1.25rem);
	}

	.ks-site-shortcuts {
		display: flex;
		align-items: center;
		gap: clamp(0.65rem, 1.7vw, 1.75rem);
	}

	.ks-site-shortcuts a {
		display: inline-flex;
		align-items: center;
		min-block-size: 48px;
		color: #f4ebdd;
		font-size: 0.9375rem;
		font-weight: 500;
		text-decoration: none;
		white-space: nowrap;
	}

	.ks-site-shortcuts a:hover {
		text-decoration: underline;
		text-decoration-color: var(--ks-gold);
		text-underline-offset: 8px;
	}

	.ks-site-shortcuts a.active {
		text-decoration: underline;
		text-decoration-color: #e3bf7a;
		text-decoration-thickness: 2px;
		text-underline-offset: 8px;
	}

	.ks-site-control,
	.ks-language-button {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		white-space: nowrap;
		min-block-size: 48px;
		padding-inline: 0.875rem;
		font-size: 0.875rem;
		font-weight: 600;
		color: #f4ebdd;
		background: transparent;
		border: 1px solid #77958b;
		border-radius: var(--ks-radius-sm);
		text-decoration: none;
		cursor: pointer;
	}

	.ks-site-control:hover,
	.ks-language-button:hover,
	.ks-site-menu[open] > summary {
		background: #24564f;
	}

	.ks-site-menu > summary {
		list-style: none;
	}

	.ks-site-menu > summary::-webkit-details-marker {
		display: none;
	}

	.ks-menu-popover {
		position: absolute;
		z-index: 30;
		inset-block-start: calc(100% + 8px);
		inset-inline-end: var(--ks-space-8);
		inline-size: min(40rem, calc(100vw - 2rem));
		max-block-size: calc(100dvh - 6rem);
		overflow-y: auto;
		border-radius: var(--ks-radius-lg);
		box-shadow:
			0 20px 44px rgba(16, 47, 45, 0.26),
			0 4px 12px rgba(16, 47, 45, 0.14);
	}

	.ks-site-header :is(a, button, summary):focus-visible {
		outline: 3px solid #fff7e8;
		outline-offset: 3px;
		box-shadow: 0 0 0 3px var(--ks-header);
	}

	@media (max-width: 900px) {
		.ks-site-shortcuts {
			display: none;
		}
	}

	@media (max-width: 767px) {
		.ks-header-inner {
			padding-block: var(--ks-space-3);
			padding-inline: var(--ks-space-4);
			gap: var(--ks-space-3);
		}

		.ks-brand-logo {
			inline-size: 48px;
			block-size: 48px;
		}

		.ks-brand-lockup {
			gap: var(--ks-space-3);
		}

		.ks-brand-copy strong {
			font-size: 1.45rem;
		}

		.ks-brand-copy small {
			font-size: 0.5rem;
			letter-spacing: 0.08em;
		}

		.ks-menu-popover {
			inset-inline-end: var(--ks-space-4);
			inline-size: calc(100% - 2rem);
		}
	}

	@media (max-width: 480px) {
		.ks-site-account {
			display: none;
		}
	}

	@media (max-width: 400px) {
		.ks-header-inner {
			padding-inline: var(--ks-space-3);
			gap: var(--ks-space-2);
		}

		.ks-brand-lockup {
			gap: var(--ks-space-2);
		}

		.ks-brand-logo {
			inline-size: 40px;
			block-size: 40px;
		}

		.ks-brand-copy strong {
			font-size: 1.2rem;
		}

		.ks-brand-copy small {
			font-size: 0.45rem;
			letter-spacing: 0.04em;
		}

		.ks-site-actions {
			gap: 6px;
			flex-shrink: 0;
		}

		.ks-site-control,
		.ks-language-button {
			padding-inline: 0.625rem;
			font-size: 0.8125rem;
		}

		.ks-menu-popover {
			inset-inline-end: var(--ks-space-3);
			inline-size: calc(100% - 1.5rem);
		}
	}
</style>
