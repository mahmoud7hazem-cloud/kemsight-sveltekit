<script lang="ts">
	import { apiConfig, type Locale } from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { Button } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';

	interface Props {
		page: 'about' | 'contact' | 'privacy' | 'terms';
		locale: Locale;
	}

	let { page, locale }: Props = $props();
	let dict = $derived(getDictionary(locale));
	let contactEmail = $derived(apiConfig.contactEmail.trim());
	let hasValidEmail = $derived(
		/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/.test(contactEmail)
	);
</script>

<PortalPage title={dict[page]} lead={page === 'about' ? dict.aboutLead : undefined}>
	<div class="panel portal-panel stack">
		{#if page === 'about'}
			<p>{dict.aboutBody}</p>
			<h2>{dict.how}</h2>
			<p>{dict.howBody}</p>
			<div class="actions">
				<Button href={appPath(`/${locale}/identify`)}>{dict.identify}</Button>
				<Button variant="secondary" href={appPath(`/${locale}/explore`)}>{dict.explore}</Button>
			</div>
		{:else if page === 'contact'}
			{#if hasValidEmail}
				<div>
					<Button href={`mailto:${contactEmail}`}>{dict.sendEmail}</Button>
				</div>
			{:else}
				<p>{dict.contactPending}</p>
			{/if}
		{:else}
			<h2>{dict.legalPending}</h2>
			<p>{dict.legalBody}</p>
		{/if}
	</div>
</PortalPage>
