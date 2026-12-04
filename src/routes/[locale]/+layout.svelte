<script lang="ts">
	import { page } from '$app/state';
	import { features } from '#lib/config/features.ts';
	import PharaohGuide from '#lib/components/guide/PharaohGuide.svelte';
	import {
		AuthDialog,
		SiteFooter,
		SiteHeader
	} from '#lib/components/layout';
	import { Button, StatusBanner } from '#lib/components/ui';
	import { getDictionary, LOCALE_STORAGE_KEY } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();

	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	let relativePath = $derived.by(() => {
		const pathname = page.url.pathname;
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

	let section = $derived(relativePath.split('/')[2] ?? '');

	let showGuide = $derived(
		features.botAnkhAmonGuide &&
			(isHome ||
				['gallery', 'explore', 'identify', 'results', 'artifacts'].includes(section))
	);

	let pageTitle = $derived.by(() => {
		const map: Record<string, string> = {
			explore: dict.explore,
			gallery: dict.gallery,
			artifacts: dict.collection,
			identify: dict.identify,
			guest: dict.guest,
			profile: dict.profile,
			favorites: dict.favorites,
			history: dict.history,
			admin: dict.admin,
			about: dict.about,
			contact: dict.contact,
			privacy: dict.privacy,
			terms: dict.terms,
			hieroglyphs: dict.hieroglyphs,
			chat: dict.chat
		};
		const sectionTitle = map[section];
		return sectionTitle
			? `${sectionTitle} · ${dict.brandName}`
			: `${dict.brandName} — ${locale === 'ar' ? 'اكتشف مصر بعمق' : 'See Egypt deeper'}`;
	});

	$effect(() => {
		if (typeof document === 'undefined') return;
		document.documentElement.lang = locale;
		document.documentElement.dir = locale === 'ar' ? 'rtl' : 'ltr';
		try {
			window.localStorage.setItem(LOCALE_STORAGE_KEY, locale);
		} catch {
			// URL still carries the selected locale.
		}
	});

	$effect(() => {
		if (typeof window === 'undefined') return;
		relativePath;
		const frame = window.requestAnimationFrame(() => {
			document.getElementById('main')?.focus({ preventScroll: true });
		});
		window.scrollTo(0, 0);
		return () => window.cancelAnimationFrame(frame);
	});

	function focusMain(event: MouseEvent) {
		event.preventDefault();
		document.getElementById('main')?.focus();
	}
</script>

<svelte:head>
	<title>{pageTitle}</title>
</svelte:head>

<a class="skip-link" href="#main" onclick={focusMain}>
	{dict.skipToContent}
</a>

<SiteHeader {locale} />

<main id="main" tabindex="-1" class="main">
	<svelte:boundary>
		{@render children()}
		{#snippet failed(_error, reset)}
			<section class="panel narrow stack" role="alert">
				<StatusBanner tone="error">{dict.fatal}</StatusBanner>
				<div class="actions">
					<Button onclick={reset}>{dict.reload}</Button>
				</div>
			</section>
		{/snippet}
	</svelte:boundary>
</main>

<SiteFooter {locale} home={isHome} />

{#if showGuide}
	<PharaohGuide {locale} />
{/if}

<AuthDialog {locale} />
