<script lang="ts">
	import { afterNavigate } from '$app/navigation';
	import {
		api,
		sanitizeUrl,
		ServiceError,
		type ArtifactDetail,
		type ArtifactSummary,
		type Locale
	} from '#lib/api';
	import {
		ArtifactImage,
		ArtifactLightbox,
		Button,
		EmptyState,
		Skeleton,
		StatusBanner
	} from '#lib/components/ui';
	import { formatNumber, getDictionary, t, translateError } from '#lib/i18n';
	import { appPath, staticAsset } from '#lib/paths';
	import { favoritesStore } from '#lib/stores';

	interface Props {
		artifactId: string;
		locale: Locale;
	}

	let { artifactId, locale }: Props = $props();

	let dict = $derived(getDictionary(locale));
	let defaultBackHref = $derived(appPath(`/${locale}/gallery`));
	let backHref = $state('');

	afterNavigate(({ from }) => {
		if (from?.url) {
			const galleryPath = appPath(`/${locale}/gallery`);
			const explorePath = appPath(`/${locale}/explore`);
			if (from.url.pathname === galleryPath || from.url.pathname === explorePath) {
				backHref = `${from.url.pathname}${from.url.search}`;
				return;
			}
		}
		backHref = '';
	});

	let resolvedBackHref = $derived(backHref || defaultBackHref);

	let artifact = $state<ArtifactDetail | null>(null);
	let loading = $state(true);
	let error = $state<ServiceError | null>(null);
	let retryCount = $state(0);

	let related = $state<ArtifactSummary[]>([]);

	let activeImageIndex = $state(0);
	let lightboxOpen = $state(false);
	let shareState = $state<'copied' | 'failed' | null>(null);
	let canWebShare = $state(false);
	let currentPageUrl = $state('');

	$effect(() => {
		if (typeof window === 'undefined') return;
		canWebShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function';
		currentPageUrl = window.location.href;
	});

	$effect(() => {
		artifactId;
		activeImageIndex = 0;
		lightboxOpen = false;
		shareState = null;
	});

	$effect(() => {
		const id = artifactId;
		const currentLocale = locale;
		retryCount;

		if (!id) {
			artifact = null;
			loading = false;
			error = new ServiceError('NOT_FOUND');
			return;
		}

		const controller = new AbortController();
		loading = true;
		error = null;
		related = [];

		api.artifacts
			.getById(id, currentLocale, controller.signal)
			.then((data) => {
				if (controller.signal.aborted) return;
				artifact = data;
				loading = false;
			})
			.catch((err) => {
				if (controller.signal.aborted) return;
				if (err instanceof ServiceError && err.code === 'CANCELED') return;
				artifact = null;
				error = err instanceof ServiceError ? err : new ServiceError('UNKNOWN', true);
				loading = false;
			});

		return () => controller.abort();
	});

	$effect(() => {
		const period = artifact?.historicalPeriod;
		const currentId = artifact?.id;
		const currentLocale = locale;

		if (!period || !currentId) {
			related = [];
			return;
		}

		const controller = new AbortController();
		api.artifacts
			.list(
				{
					locale: currentLocale,
					period,
					page: 1,
					pageSize: 4
				},
				controller.signal
			)
			.then((res) => {
				if (controller.signal.aborted) return;
				related = res.items.filter((item) => item.id !== currentId).slice(0, 3);
			})
			.catch(() => {
				if (!controller.signal.aborted) related = [];
			});

		return () => controller.abort();
	});

	let images = $derived.by(() => {
		if (!artifact) return [];
		if (artifact.images && artifact.images.length > 0) return artifact.images;
		return artifact.image ? [artifact.image] : [];
	});
	let safeImageIndex = $derived(
		images.length > 0 ? Math.min(activeImageIndex, images.length - 1) : 0
	);
	let currentImage = $derived(images[safeImageIndex] ?? null);
	let currentImageSourceUrl = $derived(sanitizeUrl(currentImage?.sourceUrl));
	let isFavorite = $derived(artifact ? favoritesStore.has(artifact.id) : false);
	let isNotFound = $derived(error?.code === 'NOT_FOUND');

	function resolveThumbUrl(url: string): string {
		if (/^(https?:|blob:|data:)/i.test(url)) return url;
		return staticAsset(url);
	}

	function jumpTo(id: string) {
		const target = document.getElementById(id);
		if (!target) return;
		target.focus({ preventScroll: true });
		target.scrollIntoView({ block: 'start' });
	}

	async function copyLink() {
		if (typeof window === 'undefined') return;
		currentPageUrl = window.location.href;
		try {
			await navigator.clipboard.writeText(currentPageUrl);
			shareState = 'copied';
		} catch {
			shareState = 'failed';
		}
	}

	async function shareArtifact(title: string) {
		if (typeof window === 'undefined') return;
		currentPageUrl = window.location.href;
		if (typeof navigator === 'undefined' || typeof navigator.share !== 'function') {
			await copyLink();
			return;
		}
		try {
			await navigator.share({ title, url: currentPageUrl });
		} catch (err) {
			if (!(err instanceof DOMException && err.name === 'AbortError')) {
				await copyLink();
			}
		}
	}

	function retry() {
		retryCount += 1;
	}
</script>

{#if loading}
	<section class="ks-reading-loading stack" aria-busy="true">
		<h1>{dict.loadingDetails}</h1>
		<p role="status">{dict.loadingDetailsLead}</p>
		<Skeleton variant="detail" />
	</section>
{:else if error || !artifact}
	<EmptyState
		eyebrow={dict.artifactDetails}
		title={isNotFound ? dict.missingArtifactHeading : dict.detailLoadError}
		description={isNotFound ? dict.missingArtifactLead : dict.detailRetryNote}
		class="ks-reading-recovery"
	>
		<div class="ks-recovery-actions">
			{#if !isNotFound && error}
				<StatusBanner tone="error">
					{translateError(error.code, locale)}
				</StatusBanner>
			{/if}
			<div class="actions">
				{#if !isNotFound}
					<Button type="button" busy={loading} onclick={retry}>
						{dict.tryAgain}
					</Button>
				{/if}
				<Button variant="secondary" href={resolvedBackHref}>
					{dict.backToGallery}
				</Button>
			</div>
		</div>
	</EmptyState>
{:else}
	{@const currentArtifact = artifact}
	<article class="ks-reading-page stack">
		<a class="ks-reading-back" href={resolvedBackHref}>
			<span class="ks-reading-back-arrow" aria-hidden="true">←</span>
			{dict.theGallery}
		</a>

		<div class="ks-reading-layout">
			<div class="ks-reading-visual stack">
				{#if currentImage}
					<button
						type="button"
						class="ks-reading-view"
						aria-label={dict.enlargePhotograph}
						onclick={() => {
							lightboxOpen = true;
						}}
					>
						<ArtifactImage
							image={currentImage}
							title={artifact.title}
							{locale}
							loading="eager"
						/>
					</button>
				{:else}
					<ArtifactImage image={null} title={artifact.title} {locale} loading="eager" />
				{/if}

				{#if images.length > 1}
					<div
						class="ks-reading-thumbnails"
						role="group"
						aria-label={dict.artifactPhotographs}
					>
						{#each images as photo, idx (photo.url + '-' + idx)}
							<button
								type="button"
								aria-label={t(
									locale,
									`Photograph ${formatNumber(locale, idx + 1)}`,
									`الصورة ${formatNumber(locale, idx + 1)}`
								)}
								aria-pressed={safeImageIndex === idx}
								onclick={() => {
									activeImageIndex = idx;
								}}
							>
								<img
									loading="lazy"
									src={resolveThumbUrl(photo.url)}
									width="56"
									height="56"
									alt=""
								/>
							</button>
						{/each}
					</div>
				{/if}

				{#if currentImage}
					<p class="ks-reading-caption">
						{#if currentImageSourceUrl}
							<a
								class="ks-reading-link-inline"
								href={currentImageSourceUrl}
								target="_blank"
								rel="noopener noreferrer"
							>
								{dict.photographSource} ↗
							</a>
						{:else}
							{dict.artifactImage}
						{/if}
						{#if currentImage.license}
							· <bdi>{currentImage.license}</bdi>
						{/if}
					</p>
				{/if}
			</div>

			<header class="ks-reading-summary stack">
				<p class="eyebrow">{dict.aCloserLook}</p>
				<h1><bdi>{artifact.title}</bdi></h1>

				<p class="lead ks-reading-description" dir="auto">
					{artifact.summary || dict.descriptionUnavailable}
				</p>

				<a
					class="ks-reading-link"
					href="#artifact-sources"
					onclick={(event) => {
						event.preventDefault();
						jumpTo('artifact-sources');
					}}
				>
					{dict.seeSources} ↓
				</a>

				<div class="actions">
					<Button
						variant="secondary"
						type="button"
						aria-pressed={isFavorite}
						onclick={() => favoritesStore.toggle(currentArtifact.id)}
					>
						{isFavorite ? dict.removeArtifact : dict.saveArtifact}
					</Button>

					<Button variant="secondary" type="button" onclick={copyLink}>
						{dict.copyLink}
					</Button>

					{#if canWebShare}
						<Button
							variant="secondary"
							type="button"
							onclick={() => void shareArtifact(currentArtifact.title)}
						>
							{dict.share}
						</Button>
					{/if}
				</div>

				{#if favoritesStore.error}
					<StatusBanner tone="error">{dict.unavailable}</StatusBanner>
				{/if}

				{#if shareState === 'copied'}
					<StatusBanner tone="success">{dict.linkCopied}</StatusBanner>
				{:else if shareState === 'failed'}
					<label class="ks-copy-fallback">
						<span>{dict.copyLinkFieldLabel}</span>
						<input
							readonly
							value={currentPageUrl}
							dir="ltr"
							onfocus={(event) => event.currentTarget.select()}
						/>
					</label>
				{/if}
			</header>
		</div>

		<div class="ks-reading-details">
			<section class="stack">
				<p class="eyebrow">{dict.theObject}</p>
				<h2 class="ks-section-title">{dict.detailsWithContext}</h2>

				{#if artifact.facts.length > 0}
					<dl class="ks-fact-list">
						{#each artifact.facts as fact (fact.id)}
							<div class="ks-fact-row">
								<dt>{fact.label}</dt>
								<dd>
									<bdi>{fact.value || dict.informationUnavailable}</bdi>
									{#each fact.sourceIds as sourceId (sourceId)}
										{@const sourceIndex = artifact.sources.findIndex(
											(source) => source.id === sourceId
										)}
										{#if sourceIndex !== -1}
											{@const targetId = `source-${sourceIndex + 1}`}
											<a
												class="ks-fact-citation"
												href={`#${targetId}`}
												aria-label={t(
													locale,
													`[${sourceIndex + 1}] Source for ${fact.label}`,
													`[${sourceIndex + 1}] مصدر ${fact.label}`
												)}
												onclick={(event) => {
													event.preventDefault();
													jumpTo(targetId);
												}}
											>
												[{formatNumber(locale, sourceIndex + 1)}]
											</a>
										{/if}
									{/each}
								</dd>
							</div>
						{/each}
					</dl>
				{:else}
					<p class="panel">{dict.factsPending}</p>
				{/if}
			</section>

			<section id="artifact-sources" class="panel ks-source-panel stack" tabindex="-1">
				<p class="eyebrow">{dict.followEvidence}</p>
				<h2>{dict.sourcesAndReferences}</h2>

				{#if artifact.sources.length > 0}
					<ol class="ks-source-list">
						{#each artifact.sources as source, index (source.id)}
							{@const safeHref = sanitizeUrl(source.url)}
							<li id={`source-${index + 1}`} tabindex="-1">
								<h3><bdi>{source.title}</bdi></h3>
								{#if source.publisher}
									<p class="muted"><bdi>{source.publisher}</bdi></p>
								{/if}
								{#if safeHref && !source.fixture}
									<a
										class="ks-reading-link"
										href={safeHref}
										target="_blank"
										rel="noopener noreferrer"
									>
										{dict.readSourceNewTab} ↗
									</a>
								{:else}
									<p class="muted">{dict.sourcePending}</p>
								{/if}
							</li>
						{/each}
					</ol>
				{:else}
					<p class="muted">{dict.sourcesPending}</p>
				{/if}
			</section>
		</div>

		{#if related.length > 0}
			<section class="stack">
				<h2>{dict.exploreSamePeriod}</h2>
				<div class="gallery-grid">
					{#each related as item (item.id)}
						<article class="gallery-card">
							<ArtifactImage image={item.image} title={item.title} {locale} />
							<div class="gallery-card-copy">
								<h3>
									<a href={appPath(`/${locale}/artifacts/${encodeURIComponent(item.id)}`)}>
										<bdi>{item.title}</bdi>
									</a>
								</h3>
							</div>
						</article>
					{/each}
				</div>
			</section>
		{/if}

		<div class="ks-reading-next panel">
			<div>
				<p class="eyebrow">{dict.keepLookingCloser}</p>
				<h2>{dict.anotherObjectHeading}</h2>
			</div>
			<Button href={appPath(`/${locale}/identify`)}>
				{dict.identify}
			</Button>
		</div>
	</article>

	<ArtifactLightbox
		bind:open={lightboxOpen}
		{images}
		bind:activeIndex={activeImageIndex}
		title={artifact.title}
		{locale}
	/>
{/if}

<style>
	.ks-reading-page {
		gap: var(--ks-space-12);
	}

	.ks-reading-loading {
		gap: var(--ks-space-8);
	}

	.ks-recovery-actions {
		display: grid;
		gap: var(--ks-space-4);
		inline-size: 100%;
	}

	.ks-reading-back {
		align-self: flex-start;
		min-block-size: 48px;
		display: inline-flex;
		align-items: center;
		gap: var(--ks-space-2);
		color: var(--ks-muted);
		text-decoration: none;
		font-weight: 500;
	}

	.ks-reading-back:hover {
		text-decoration: underline;
		color: var(--ks-ink);
	}

	:global([dir='rtl']) .ks-reading-back-arrow {
		display: inline-block;
		transform: scaleX(-1);
	}

	.ks-reading-layout {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		gap: var(--ks-space-12);
		align-items: start;
	}

	.ks-reading-visual {
		min-inline-size: 0;
		gap: var(--ks-space-3);
	}

	.ks-reading-view {
		border: 0;
		padding: 0;
		background: transparent;
		display: block;
		cursor: zoom-in;
		inline-size: 100%;
		border-radius: var(--ks-radius-md);
	}

	.ks-reading-thumbnails {
		display: flex;
		flex-wrap: wrap;
		gap: var(--ks-space-2);
	}

	.ks-reading-thumbnails button {
		min-inline-size: 48px;
		min-block-size: 48px;
		padding: 3px;
		display: grid;
		place-items: center;
		background: var(--ks-sand);
		border: 1px solid var(--ks-border);
		border-radius: var(--ks-radius-sm);
	}

	.ks-reading-thumbnails button[aria-pressed='true'] {
		outline: 2px solid var(--ks-primary);
		outline-offset: 2px;
	}

	.ks-reading-thumbnails img {
		display: block;
		inline-size: 56px;
		block-size: 56px;
		object-fit: contain;
		mix-blend-mode: multiply;
	}

	.ks-reading-caption {
		font-size: 0.75rem;
		line-height: 1.65;
		color: var(--ks-muted);
		margin: 0;
	}

	.ks-reading-link-inline {
		color: var(--ks-gold-deep);
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 4px;
	}

	.ks-reading-summary {
		padding-block: var(--ks-space-4);
		gap: var(--ks-space-6);
	}

	.ks-reading-summary h1 {
		font-size: clamp(2rem, 1.5rem + 2vw, 3rem);
		margin: 0;
	}

	.ks-reading-description {
		white-space: pre-line;
	}

	.ks-reading-link {
		color: var(--ks-gold-deep);
		text-decoration: underline;
		text-underline-offset: 4px;
		display: inline-flex;
		align-items: center;
		min-block-size: 48px;
		padding-block: var(--ks-space-2);
		font-weight: 600;
		overflow-wrap: anywhere;
		align-self: flex-start;
	}

	.ks-reading-link:hover {
		color: var(--ks-ink);
	}

	.ks-copy-fallback {
		display: grid;
		gap: var(--ks-space-2);
		font-weight: 600;
		color: var(--ks-ink);
	}

	.ks-copy-fallback input {
		min-block-size: 48px;
		padding-block: var(--ks-space-2);
		padding-inline: var(--ks-space-3);
		border: 1px solid var(--ks-border);
		border-radius: var(--ks-radius-sm);
		background: var(--ks-surface);
		color: var(--ks-ink);
		inline-size: 100%;
	}

	.ks-reading-details {
		display: grid;
		grid-template-columns: minmax(0, 7fr) minmax(0, 5fr);
		gap: var(--ks-space-12);
		align-items: start;
	}

	.ks-section-title {
		font-size: clamp(1.5rem, 1.25rem + 1vw, 2rem);
	}

	.ks-fact-list {
		margin: 0;
	}

	.ks-fact-row {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 2fr);
		gap: var(--ks-space-6);
		padding-block: var(--ks-space-6);
		border-block-start: 1px solid var(--ks-line);
	}

	.ks-fact-row dt {
		font-weight: 600;
		color: var(--ks-ink);
	}

	.ks-fact-row dd {
		margin: 0;
		overflow-wrap: anywhere;
		color: var(--ks-muted);
	}

	.ks-fact-citation {
		display: inline-flex;
		align-items: center;
		min-block-size: 32px;
		padding-block: var(--ks-space-1);
		padding-inline: var(--ks-space-2);
		margin-inline-start: var(--ks-space-2);
		color: var(--ks-gold-deep);
		font-weight: 600;
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.ks-source-panel {
		padding: var(--ks-space-8);
		gap: var(--ks-space-4);
		scroll-margin-top: var(--ks-space-6);
	}

	.ks-source-panel h2 {
		font-size: 1.5rem;
		margin: 0;
	}

	.ks-source-list {
		padding-inline-start: var(--ks-space-6);
		margin: 0;
	}

	.ks-source-list li {
		padding-block: var(--ks-space-4);
		scroll-margin-top: var(--ks-space-6);
	}

	.ks-source-list li + li {
		border-block-start: 1px solid var(--ks-line);
	}

	.ks-source-list h3 {
		font-size: 1rem;
		margin-block: 0 var(--ks-space-2);
	}

	.ks-source-list p {
		font-size: 0.875rem;
		line-height: 1.65;
		margin: 0;
	}

	.gallery-grid {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: var(--ks-space-6);
	}

	.gallery-card {
		min-inline-size: 0;
		background: var(--ks-surface);
		border: 1px solid var(--ks-line);
		border-radius: var(--ks-radius-lg);
		overflow: hidden;
	}

	.gallery-card :global(.ks-artifact-image) {
		border-radius: 0;
		border: 0;
		border-block-end: 1px solid var(--ks-line);
	}

	.gallery-card-copy {
		padding: var(--ks-space-6);
	}

	.gallery-card h3 {
		font-size: 1.25rem;
		line-height: 1.35;
		margin: 0;
		overflow-wrap: anywhere;
	}

	.gallery-card h3 a {
		display: inline-flex;
		align-items: center;
		min-block-size: 48px;
		color: var(--ks-ink);
		text-decoration-thickness: 1px;
		text-underline-offset: 4px;
	}

	.gallery-card h3 a:hover {
		color: var(--ks-gold-deep);
	}

	.ks-reading-next {
		padding: var(--ks-space-8);
		background: var(--ks-sand);
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ks-space-6);
		flex-wrap: wrap;
	}

	.ks-reading-next h2 {
		font-size: 1.5rem;
		line-height: 1.35;
		margin-block: var(--ks-space-2) 0;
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

	@media (max-width: 1199px) {
		.ks-reading-layout,
		.ks-reading-details {
			gap: var(--ks-space-8);
		}

		.ks-reading-summary {
			padding-block: 0;
		}
	}

	@media (max-width: 767px) {
		.ks-reading-page {
			gap: var(--ks-space-8);
		}

		.ks-reading-layout,
		.ks-reading-details {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--ks-space-6);
		}

		.ks-reading-summary {
			gap: var(--ks-space-4);
		}

		.ks-source-panel,
		.ks-reading-next {
			padding: var(--ks-space-6);
		}

		.ks-reading-next {
			flex-direction: column;
			align-items: stretch;
		}

		.ks-fact-row {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--ks-space-2);
			padding-block: var(--ks-space-4);
		}
	}
</style>
