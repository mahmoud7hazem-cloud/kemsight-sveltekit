<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import {
		api,
		isMockMode,
		periodNames,
		ServiceError,
		type Locale,
		type PaginatedArtifacts
	} from '#lib/api';
	import {
		ArtifactImage,
		Button,
		EmptyState,
		Field,
		Pagination,
		Skeleton,
		StatusBanner
	} from '#lib/components/ui';
	import {
		formatNumber,
		getDictionary,
		t,
		translateError,
		translatePeriod
	} from '#lib/i18n';
	import { appPath } from '#lib/paths';

	interface Props {
		locale: Locale;
		mode?: 'gallery' | 'explore';
	}

	let { locale, mode = 'gallery' }: Props = $props();

	let dict = $derived(getDictionary(locale));
	let isExplore = $derived(mode === 'explore');

	let urlQuery = $derived((page.url.searchParams.get('q') ?? '').slice(0, 200));
	let urlPeriod = $derived((page.url.searchParams.get('period') ?? '').slice(0, 200));
	let urlAbroadParam = $derived(page.url.searchParams.get('is_abroad'));
	let urlIsAbroad = $derived<boolean | undefined>(
		urlAbroadParam === 'true' ? true : urlAbroadParam === 'false' ? false : undefined
	);
	let rawPage = $derived(Number(page.url.searchParams.get('page') ?? '1'));
	let currentPage = $derived(
		Number.isSafeInteger(rawPage) && rawPage > 0 && rawPage < 1_000_000 ? rawPage : 1
	);
	let pageSize = $derived(isMockMode && isExplore ? 3 : isMockMode ? 6 : 12);

	let qInput = $state('');
	let periodInput = $state('');
	let abroadInput = $state('');

	$effect(() => {
		qInput = urlQuery;
		periodInput = urlPeriod;
		abroadInput =
			urlAbroadParam === 'true' ? 'true' : urlAbroadParam === 'false' ? 'false' : '';
	});

	let periodOptions = $derived(
		Array.from(new Set([...Object.keys(periodNames), ...(urlPeriod ? [urlPeriod] : [])]))
	);
	let filtered = $derived(Boolean(urlQuery || urlPeriod || urlIsAbroad !== undefined));

	let listing = $state<PaginatedArtifacts | null>(null);
	let loading = $state(true);
	let error = $state<ServiceError | null>(null);
	let retryCount = $state(0);

	$effect(() => {
		const input = {
			locale,
			query: urlQuery,
			period: urlPeriod || undefined,
			isAbroad: urlIsAbroad,
			page: currentPage,
			pageSize
		};
		retryCount;

		const controller = new AbortController();
		loading = true;
		error = null;

		api.artifacts
			.list(input, controller.signal)
			.then((data) => {
				if (controller.signal.aborted) return;
				listing = data;
				loading = false;
			})
			.catch((err) => {
				if (controller.signal.aborted) return;
				if (err instanceof ServiceError && err.code === 'CANCELED') return;
				error = err instanceof ServiceError ? err : new ServiceError('UNKNOWN', true);
				loading = false;
			});

		return () => controller.abort();
	});

	let total = $derived(listing?.total ?? 0);
	let items = $derived(listing?.items ?? []);
	let totalPages = $derived(Math.max(1, Math.ceil(total / Math.max(1, pageSize))));
	let skeletonCount = $derived(isMockMode && isExplore ? 3 : 6);

	let statusMessage = $derived.by(() => {
		if (loading) return dict.loadingCollection;
		if (error) return dict.collectionUnavailable;
		return t(
			locale,
			`${formatNumber(locale, total)} ${total === 1 ? 'object' : 'objects'}`,
			`${formatNumber(locale, total)} قطعة`
		);
	});

	function buildRouteUrl(params: URLSearchParams): string {
		const base = appPath(`/${locale}/${mode}`);
		const qs = params.toString();
		return `${base}${qs ? `?${qs}` : ''}`;
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		const next = new URLSearchParams();
		const cleanQuery = qInput.trim().slice(0, 200);
		const cleanPeriod = periodInput.trim().slice(0, 200);
		const cleanAbroad = abroadInput.trim();
		if (cleanQuery) next.set('q', cleanQuery);
		if (cleanPeriod) next.set('period', cleanPeriod);
		if (cleanAbroad === 'true' || cleanAbroad === 'false') {
			next.set('is_abroad', cleanAbroad);
		}
		void goto(buildRouteUrl(next), { reset: false });
	}

	function clearFilters() {
		void goto(appPath(`/${locale}/${mode}`), { reset: false });
	}

	function navigatePage(nextPage: number) {
		const next = new URLSearchParams(page.url.search);
		if (nextPage <= 1) next.delete('page');
		else next.set('page', String(nextPage));
		void goto(buildRouteUrl(next), { reset: true });
	}

	function retry() {
		retryCount += 1;
	}
</script>

<div class="ks-gallery-page">
	<header class="ks-gallery-heading">
		<p class="eyebrow">{dict.theGallery}</p>
		<h1>{isExplore ? dict.explore : dict.galleryHeading}</h1>
		<p class="lead">{isMockMode ? dict.galleryLeadMock : dict.galleryLeadLive}</p>
		{#if !isExplore}
			<a class="ks-gallery-explore-link" href={appPath(`/${locale}/explore`)}>
				{dict.explore}
			</a>
		{/if}
	</header>

	<search>
		<form class="ks-gallery-search" onsubmit={handleSubmit}>
			<Field label={dict.search} forId="gallery-query">
				<input
					id="gallery-query"
					type="search"
					name="q"
					maxlength={200}
					bind:value={qInput}
					placeholder={dict.searchPlaceholder}
					autocomplete="off"
				/>
			</Field>

			<div class="ks-gallery-filters">
				<Field label={dict.period} forId="gallery-period">
					<select id="gallery-period" name="period" bind:value={periodInput}>
						<option value="">{dict.allPeriods}</option>
						{#each periodOptions as periodKey (periodKey)}
							<option value={periodKey}>{translatePeriod(periodKey, locale)}</option>
						{/each}
					</select>
				</Field>

				<Field label={dict.location} forId="gallery-location">
					<select id="gallery-location" name="is_abroad" bind:value={abroadInput}>
						<option value="">{dict.allLocations}</option>
						<option value="false">{dict.inEgypt}</option>
						<option value="true">{dict.outsideEgypt}</option>
					</select>
				</Field>
			</div>

			<div class="actions">
				<Button type="submit">{dict.filter}</Button>
				{#if filtered}
					<Button type="button" variant="secondary" onclick={clearFilters}>
						{dict.clear}
					</Button>
				{/if}
			</div>
		</form>
	</search>

	<div class="ks-gallery-listing-header">
		<p class="muted" role="status" aria-atomic="true">
			{statusMessage}
		</p>
	</div>

	<section aria-label={dict.galleryResultsLabel} aria-busy={loading ? 'true' : undefined}>
		{#if loading && !listing}
			<Skeleton variant="card" count={skeletonCount} />
		{:else if error}
			<EmptyState title={dict.collectionLoadError} description={dict.collectionRetryNote}>
				<div class="ks-gallery-error-stack">
					<StatusBanner tone="error">
						{translateError(error.code, locale)}
					</StatusBanner>
					<div class="actions">
						<Button type="button" busy={loading} onclick={retry}>
							{dict.tryAgain}
						</Button>
					</div>
				</div>
			</EmptyState>
		{:else if items.length === 0}
			{#if currentPage > 1}
				<EmptyState
					title={dict.noArtifacts}
					description={t(
						locale,
						'This page has no artifacts. Return to an earlier page in the collection.',
						'لا توجد قطع في هذه الصفحة. يمكنك العودة إلى صفحة سابقة في المجموعة.'
					)}
				>
					<Button
						type="button"
						variant="secondary"
						onclick={() => navigatePage(Math.min(currentPage - 1, totalPages))}
					>
						{dict.previous}
					</Button>
				</EmptyState>
			{:else if filtered}
				<EmptyState
					title={dict.noArtifacts}
					description={t(
						locale,
						'Try adjusting your search terms or clearing active filters to see more objects.',
						'جرّب تعديل كلمات البحث أو مسح عوامل التصفية لعرض قطع أخرى.'
					)}
				>
					<Button type="button" variant="secondary" onclick={clearFilters}>
						{dict.clear}
					</Button>
				</EmptyState>
			{:else}
				<EmptyState
					title={t(locale, 'The collection is empty.', 'المجموعة فارغة حاليًا.')}
					description={t(
						locale,
						'No catalog records are available yet. Start by identifying an object with a photograph.',
						'لا توجد سجلات متاحة في الفهرس بعد. يمكنك البدء بالتعرّف على قطعة عبر صورة.'
					)}
				>
					<Button href={appPath(`/${locale}/identify`)}>
						{dict.identify}
					</Button>
				</EmptyState>
			{/if}
		{:else}
			<div class="gallery-grid" class:is-refreshing={loading}>
				{#each items as artifact (artifact.id)}
					<article class="gallery-card">
						<ArtifactImage image={artifact.image} title={artifact.title} {locale} />
						<div class="gallery-card-copy">
							<h2>
								<a href={appPath(`/${locale}/artifacts/${encodeURIComponent(artifact.id)}`)}>
									<bdi>{artifact.title}</bdi>
								</a>
							</h2>
							{#if artifact.historicalPeriod}
								<p class="gallery-item-kind">
									{translatePeriod(artifact.historicalPeriod, locale)}
								</p>
							{/if}
							{#if artifact.isAbroad != null}
								<p class="gallery-card-location">
									{artifact.isAbroad ? dict.outsideEgypt : dict.inEgypt}
								</p>
							{/if}
						</div>
					</article>
				{/each}
			</div>

			<Pagination
				page={currentPage}
				{total}
				{pageSize}
				{locale}
				label={t(locale, 'Gallery pages', 'صفحات المعرض')}
				onPageChange={navigatePage}
			/>
		{/if}
	</section>
</div>

<style>
	.ks-gallery-page {
		display: grid;
		gap: var(--ks-space-8);
	}

	.ks-gallery-heading {
		max-inline-size: 45rem;
	}

	.ks-gallery-heading h1 {
		font-size: clamp(2rem, 1.5rem + 2vw, 3rem);
		margin-block: var(--ks-space-3) var(--ks-space-4);
	}

	.ks-gallery-explore-link {
		display: inline-flex;
		align-items: center;
		min-block-size: 48px;
		padding-block: var(--ks-space-2);
		margin-block-start: var(--ks-space-2);
		color: var(--ks-gold-deep);
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 4px;
	}

	.ks-gallery-explore-link:hover {
		color: var(--ks-ink);
	}

	.ks-gallery-search {
		display: grid;
		gap: var(--ks-space-4);
		max-inline-size: 55rem;
	}

	.ks-gallery-filters {
		display: grid;
		gap: var(--ks-space-4);
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.ks-gallery-listing-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ks-space-4);
		flex-wrap: wrap;
		border-block-end: 1px solid var(--ks-line);
		padding-block-end: var(--ks-space-4);
	}

	.ks-gallery-listing-header p {
		margin: 0;
		overflow-wrap: anywhere;
	}

	.ks-gallery-error-stack {
		display: grid;
		gap: var(--ks-space-4);
		inline-size: 100%;
	}

	.gallery-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ks-space-6);
		transition: opacity 160ms ease-out;
	}

	.gallery-grid.is-refreshing {
		opacity: 0.65;
	}

	.gallery-card {
		min-inline-size: 0;
		background: var(--ks-surface);
		border: 1px solid var(--ks-line);
		border-radius: var(--ks-radius-lg);
		overflow: hidden;
		display: flex;
		flex-direction: column;
	}

	.gallery-card :global(.ks-artifact-image) {
		border-radius: 0;
		border: 0;
		border-block-end: 1px solid var(--ks-line);
	}

	.gallery-card-copy {
		padding: var(--ks-space-6);
		display: grid;
		gap: var(--ks-space-2);
	}

	.gallery-card h2 {
		font-size: 1.375rem;
		line-height: 1.35;
		margin: 0;
		overflow-wrap: anywhere;
	}

	.gallery-card h2 a {
		display: inline-flex;
		align-items: center;
		min-block-size: 48px;
		color: var(--ks-ink);
		text-decoration-thickness: 1px;
		text-underline-offset: 4px;
	}

	.gallery-card h2 a:hover {
		color: var(--ks-gold-deep);
	}

	.gallery-item-kind {
		text-transform: uppercase;
		letter-spacing: 0.06em;
		font-size: 0.75rem;
		font-weight: 600;
		color: var(--ks-muted);
		margin: 0;
	}

	:global([dir='rtl']) .gallery-item-kind {
		letter-spacing: 0;
		text-transform: none;
	}

	.gallery-card-location {
		color: var(--ks-muted);
		font-size: 0.875rem;
		line-height: 1.5;
		margin: 0;
	}

	@media (min-width: 768px) {
		.gallery-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}

	@media (min-width: 1200px) {
		.gallery-grid {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}

	@media (max-width: 650px) {
		.ks-gallery-filters {
			grid-template-columns: minmax(0, 1fr);
		}
	}

	@media (max-width: 389px) {
		.gallery-card-copy {
			padding: var(--ks-space-4);
		}
	}
</style>
