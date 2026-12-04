<script lang="ts">
	import { MetricCard } from '#lib/components/portal/index.ts';
	import { api, isMockMode, ServiceError, type AdminStats } from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { Button, Skeleton, StatusBanner } from '#lib/components/ui';
	import { getDictionary, translateError } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	let stats = $state<AdminStats | null>(null);
	let loading = $state(false);
	let errorText = $state<string | null>(null);
	let reloadTick = $state(0);

	$effect(() => {
		reloadTick;
		const session = sessionStore.session;
		if (!session || !sessionStore.isAdmin) return;

		const controller = new AbortController();
		loading = true;
		errorText = null;

		void api.admin
			.getStats(session, controller.signal)
			.then((result) => {
				if (controller.signal.aborted) return;
				stats = result;
			})
			.catch((failure) => {
				if (controller.signal.aborted) return;
				if (failure instanceof ServiceError && failure.code === 'FORBIDDEN') {
					errorText = dict.denied;
				} else {
					const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
					errorText = translateError(code, locale);
				}
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					loading = false;
				}
			});

		return () => controller.abort();
	});
</script>

<PortalPage title={dict.admin} lead={dict.adminLead}>
	{#if isMockMode}
		<StatusBanner tone="info">{dict.demoAdminNote}</StatusBanner>
	{/if}

	{#if loading}
		<Skeleton variant="metric" count={4} />
	{:else if errorText}
		<div class="stack">
			<StatusBanner tone="error">{errorText}</StatusBanner>
			<div>
				<Button variant="secondary" onclick={() => { reloadTick += 1; }}>
					{dict.tryAgain}
				</Button>
			</div>
		</div>
	{:else if stats}
		<dl class="portal-metrics">
			<MetricCard label={dict.totals} value={stats.total_artifacts} {locale} />
			<MetricCard label={dict.requests} value={stats.recognition_requests} {locale} />
			<MetricCard label={dict.successful} value={stats.successful_recognitions} {locale} />
			<MetricCard label={dict.unrecognized} value={stats.unrecognized_requests} {locale} />
		</dl>
	{/if}

	<div>
		<Button href={appPath(`/${locale}/admin/artifacts`)}>{dict.adminArtifacts}</Button>
	</div>
</PortalPage>
