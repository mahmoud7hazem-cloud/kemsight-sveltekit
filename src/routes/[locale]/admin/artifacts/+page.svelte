<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import '#lib/components/portal/portal.css';
	import {
		api,
		isMockMode,
		ServiceError,
		type ArtifactSummary,
		type PaginatedArtifacts
	} from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import {
		Button,
		Dialog,
		Field,
		Pagination,
		Skeleton,
		StatusBanner
	} from '#lib/components/ui';
	import { getDictionary, translateError, translatePeriod } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';
	import type { PageProps } from './$types';

	const PAGE_SIZE = 12;

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));
	let baseHref = $derived(appPath(`/${locale}/admin/artifacts`));

	let queryParam = $derived((page.url.searchParams.get('q') ?? '').slice(0, 200));
	let locationParam = $derived(page.url.searchParams.get('is_abroad') ?? '');
	let currentPage = $derived(
		Math.max(1, Number.parseInt(page.url.searchParams.get('page') ?? '', 10) || 1)
	);

	let draftQuery = $state('');
	let draftLocation = $state('');

	$effect(() => {
		draftQuery = queryParam;
		draftLocation = locationParam;
	});

	let catalog = $state<PaginatedArtifacts | null>(null);
	let loading = $state(false);
	let loadError = $state<string | null>(null);
	let reloadTick = $state(0);

	let pendingDelete = $state<ArtifactSummary | null>(null);
	let deleteDialogOpen = $state(false);
	let deleting = $state(false);
	let deleteError = $state<string | null>(null);

	$effect(() => {
		reloadTick;
		const currentLocale = locale;
		const q = queryParam;
		const abroad = locationParam;
		const pageNum = currentPage;
		const controller = new AbortController();

		loading = true;
		loadError = null;

		void api.artifacts
			.list(
				{
					locale: currentLocale,
					query: q,
					page: pageNum,
					pageSize: PAGE_SIZE,
					isAbroad: abroad === 'true' ? true : abroad === 'false' ? false : undefined
				},
				controller.signal
			)
			.then((result) => {
				if (controller.signal.aborted) return;
				catalog = result;
			})
			.catch((failure) => {
				if (controller.signal.aborted) return;
				const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
				loadError = translateError(code, currentLocale);
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					loading = false;
				}
			});

		return () => controller.abort();
	});

	function updateSearchUrl(next: { q?: string; is_abroad?: string; page?: number }) {
		const params = new URLSearchParams();
		const q = (next.q ?? '').trim();
		const abroad = (next.is_abroad ?? '').trim();
		const p = next.page ?? 1;
		if (q) params.set('q', q);
		if (abroad) params.set('is_abroad', abroad);
		if (p > 1) params.set('page', String(p));
		const qs = params.toString();
		void goto(`${baseHref}${qs ? `?${qs}` : ''}`);
	}

	function handleFilterSubmit(event: SubmitEvent) {
		event.preventDefault();
		updateSearchUrl({ q: draftQuery, is_abroad: draftLocation, page: 1 });
	}

	function handleClear() {
		draftQuery = '';
		draftLocation = '';
		updateSearchUrl({});
	}

	function handlePageChange(nextPage: number) {
		updateSearchUrl({ q: queryParam, is_abroad: locationParam, page: nextPage });
	}

	function openDeleteDialog(artifact: ArtifactSummary) {
		pendingDelete = artifact;
		deleteError = null;
		deleteDialogOpen = true;
	}

	async function confirmDelete() {
		if (!pendingDelete || deleting) return;
		const session = sessionStore.session;
		if (!session) return;

		deleting = true;
		deleteError = null;

		try {
			await api.artifacts.remove(pendingDelete.id, session);
			const wasLastOnPage = catalog?.items.length === 1 && currentPage > 1;
			deleteDialogOpen = false;
			pendingDelete = null;
			if (wasLastOnPage) {
				handlePageChange(currentPage - 1);
			} else {
				reloadTick += 1;
			}
		} catch (failure) {
			const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
			deleteError = translateError(code, locale);
		} finally {
			deleting = false;
		}
	}
</script>

<PortalPage title={dict.adminArtifacts}>
	{#if isMockMode}
		<StatusBanner tone="info">{dict.demoAdminNote}</StatusBanner>
	{/if}

	<div>
		<Button href={`${baseHref}/new`}>{dict.newArtifact}</Button>
	</div>

	<search>
		<form class="panel portal-panel portal-form" onsubmit={handleFilterSubmit}>
			<div class="portal-two">
				<Field label={dict.search} forId="admin-catalog-q">
					<input
						id="admin-catalog-q"
						type="search"
						name="q"
						maxlength="200"
						bind:value={draftQuery}
					/>
				</Field>

				<Field label={dict.location} forId="admin-catalog-location">
					<select id="admin-catalog-location" name="is_abroad" bind:value={draftLocation}>
						<option value="">{dict.allLocations}</option>
						<option value="false">{dict.inEgypt}</option>
						<option value="true">{dict.outsideEgypt}</option>
					</select>
				</Field>
			</div>

			<div class="actions">
				<Button type="submit">{dict.filter}</Button>
				{#if queryParam || locationParam}
					<Button variant="secondary" type="button" onclick={handleClear}>
						{dict.clear}
					</Button>
				{/if}
			</div>
		</form>
	</search>

	{#if loading}
		<div class="panel portal-panel stack">
			<Skeleton count={5} />
		</div>
	{:else if loadError}
		<StatusBanner tone="error">{loadError}</StatusBanner>
		<div>
			<Button variant="secondary" onclick={() => { reloadTick += 1; }}>
				{dict.tryAgain}
			</Button>
		</div>
	{:else if !catalog || catalog.items.length === 0}
		<StatusBanner tone="info">{dict.noArtifacts}</StatusBanner>
	{:else}
		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div class="portal-table-wrapper" tabindex="0" role="region" aria-label={dict.adminArtifacts}>
			<table class="portal-table">
				<thead>
					<tr>
						<th scope="col">{dict.collection}</th>
						<th scope="col">{dict.period}</th>
						<th scope="col">{dict.location}</th>
						<th scope="col">{dict.admin}</th>
					</tr>
				</thead>
				<tbody>
					{#each catalog.items as artifact (artifact.id)}
						{@const encodedId = encodeURIComponent(artifact.id)}
						<tr>
							<td>
								<a href={appPath(`/${locale}/artifacts/${encodedId}`)}>
									<bdi>{artifact.title}</bdi>
								</a>
							</td>
							<td>
								{artifact.historicalPeriod
									? translatePeriod(artifact.historicalPeriod, locale)
									: dict.unknown}
							</td>
							<td>
								{artifact.isAbroad == null
									? dict.unknown
									: artifact.isAbroad
										? dict.outsideEgypt
										: dict.inEgypt}
							</td>
							<td>
								<div class="actions">
									<Button variant="secondary" size="sm" href={`${baseHref}/${encodedId}/images`}>
										{dict.images}
									</Button>
									<Button variant="secondary" size="sm" href={`${baseHref}/${encodedId}/edit`}>
										{dict.editArtifact}
									</Button>
									<Button
										variant="secondary"
										size="sm"
										onclick={() => openDeleteDialog(artifact)}
									>
										{dict.deleteArtifact}
									</Button>
								</div>
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>

		<Pagination
			page={currentPage}
			total={catalog.total}
			pageSize={PAGE_SIZE}
			{locale}
			label={dict.adminArtifacts}
			onPageChange={handlePageChange}
		/>
	{/if}

	<Dialog
		bind:open={deleteDialogOpen}
		title={dict.deleteConfirm}
		closeLabel={dict.close}
		onClose={() => {
			pendingDelete = null;
			deleteError = null;
		}}
	>
		<div class="stack">
			{#if pendingDelete}
				<p><bdi>{pendingDelete.title}</bdi></p>
			{/if}

			{#if deleteError}
				<StatusBanner tone="error">{deleteError}</StatusBanner>
			{/if}

			<div class="actions">
				<Button
					variant="secondary"
					disabled={deleting}
					onclick={() => {
						deleteDialogOpen = false;
					}}
				>
					{dict.cancel}
				</Button>
				<Button variant="danger" busy={deleting} onclick={confirmDelete}>
					{dict.deleteArtifact}
				</Button>
			</div>
		</div>
	</Dialog>
</PortalPage>
