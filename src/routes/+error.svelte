<script lang="ts">
	import { browser } from '$app/env';
	import { page } from '$app/state';
	import type { Locale } from '#lib/api';
	import { Button, StatusBanner } from '#lib/components/ui';
	import { getDictionary, isValidLocale, LOCALE_STORAGE_KEY, normalizeLocale } from '#lib/i18n';
	import { appPath } from '#lib/paths';

	let locale = $derived.by<Locale>(() => {
		if (isValidLocale(page.params.locale)) return page.params.locale;
		const segment = page.url.pathname.split('/').find((part) => isValidLocale(part));
		if (segment && isValidLocale(segment)) return segment;
		if (browser) {
			try {
				return normalizeLocale(window.localStorage.getItem(LOCALE_STORAGE_KEY));
			} catch {
				return 'en';
			}
		}
		return 'en';
	});

	let dict = $derived(getDictionary(locale));
	let isNotFound = $derived(page.status === 404);
	let heading = $derived(isNotFound ? dict.notFoundHeading : dict.fatal);
</script>

<svelte:head>
	<title>{heading} · {dict.brandName}</title>
</svelte:head>

<section
	class="ks-error-shell"
	dir={locale === 'ar' ? 'rtl' : 'ltr'}
	lang={locale}
	aria-labelledby="error-page-heading"
>
	<div class="panel narrow stack ks-error-card">
		<p class="eyebrow">{page.status}</p>
		<h1 id="error-page-heading">{heading}</h1>
		{#if !isNotFound && page.error?.message}
			<StatusBanner tone="error">{page.error.message}</StatusBanner>
		{/if}
		<div class="actions">
			<Button href={appPath(`/${locale}`)}>{dict.home}</Button>
			<Button variant="secondary" href={appPath(`/${locale}/gallery`)}>{dict.theGallery}</Button>
			{#if !isNotFound && browser}
				<Button variant="ghost" onclick={() => window.location.reload()}>{dict.reload}</Button>
			{/if}
		</div>
	</div>
</section>

<style>
	.ks-error-shell {
		padding-block: var(--ks-space-10);
		padding-inline: var(--ks-space-4);
	}

	.ks-error-card {
		padding: clamp(1.25rem, 3vw, 2.25rem);
	}

	.ks-error-card h1 {
		font-size: clamp(1.75rem, 3vw, 2.5rem);
	}
</style>
