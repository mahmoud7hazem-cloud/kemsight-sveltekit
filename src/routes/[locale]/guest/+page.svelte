<script lang="ts">
	import '#lib/components/portal/portal.css';
	import { page } from '$app/state';
	import { PortalPage } from '#lib/components/layout';
	import { Button } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	let loginHref = $derived.by(() => {
		const params = new URLSearchParams(page.url.search);
		params.set('auth', 'login');
		const qs = params.toString();
		return `${page.url.pathname}${qs ? `?${qs}` : ''}`;
	});
</script>

<PortalPage title={dict.guest} lead={dict.guestLead}>
	<div class="panel portal-panel stack">
		<div class="actions">
			<Button href={appPath(`/${locale}/explore`)}>{dict.explore}</Button>
			<Button variant="secondary" href={appPath(`/${locale}/identify`)}>{dict.identify}</Button>
		</div>
		<p>{dict.guestFeatures}</p>
		<div class="actions">
			<a href={appPath(`/${locale}/favorites`)}>{dict.favorites}</a>
			{#if sessionStore.isAuthenticated}
				<a href={appPath(`/${locale}/profile`)}>{dict.profile}</a>
			{:else}
				<a href={loginHref} data-sveltekit-replacestate aria-haspopup="dialog">
					{dict.login}
				</a>
			{/if}
		</div>
	</div>
</PortalPage>
