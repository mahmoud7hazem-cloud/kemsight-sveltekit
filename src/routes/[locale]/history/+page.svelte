<script lang="ts">
	import '#lib/components/portal/portal.css';
	import {
		api,
		isMockMode,
		ServiceError,
		type RecognitionHistoryEntry
	} from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { Button, Skeleton, StatusBanner } from '#lib/components/ui';
	import { formatDate, getDictionary, translateError } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	let entries = $state<RecognitionHistoryEntry[]>([]);
	let loading = $state(false);
	let errorText = $state<string | null>(null);
	let reloadTick = $state(0);

	$effect(() => {
		reloadTick;
		const session = sessionStore.session;
		const currentLocale = locale;
		const controller = new AbortController();

		loading = true;
		errorText = null;

		void api.recognition
			.getHistory(session, controller.signal)
			.then((rows) => {
				if (controller.signal.aborted) return;
				entries = rows;
			})
			.catch((failure) => {
				if (controller.signal.aborted) return;
				const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
				errorText = translateError(code, currentLocale);
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					loading = false;
				}
			});

		return () => controller.abort();
	});
</script>

<PortalPage title={dict.history} lead={isMockMode ? dict.historyPreview : dict.historyPending}>
	{#if loading}
		<div class="panel portal-panel stack">
			<Skeleton count={4} />
		</div>
	{:else if errorText}
		<StatusBanner tone="error">{errorText}</StatusBanner>
		<div>
			<Button variant="secondary" onclick={() => { reloadTick += 1; }}>
				{dict.tryAgain}
			</Button>
		</div>
	{:else if entries.length > 0}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="portal-table-wrapper" tabindex="0" role="region" aria-label={dict.history}>
			<table class="portal-table">
				<thead>
					<tr>
						<th scope="col">{dict.date}</th>
						<th scope="col">{dict.identify}</th>
						<th scope="col">{dict.collection}</th>
					</tr>
				</thead>
				<tbody>
					{#each entries as entry (entry.result.requestId + '-' + entry.time)}
						{@const outcome = entry.result.outcome}
						<tr>
							<td>
								{formatDate(locale, entry.time, {
									dateStyle: 'medium',
									timeStyle: 'short'
								})}
							</td>
							<td>{dict[outcome.kind === 'no-match' ? 'noMatch' : outcome.kind]}</td>
							<td>
								{#if outcome.kind === 'matched'}
									<a
										href={appPath(
											`/${locale}/artifacts/${encodeURIComponent(outcome.candidate.artifact.id)}`
										)}
									>
										<bdi>{outcome.candidate.artifact.title}</bdi>
									</a>
								{:else}
									—
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{:else}
		<p class="panel portal-panel">{dict.noHistory}</p>
	{/if}
</PortalPage>
