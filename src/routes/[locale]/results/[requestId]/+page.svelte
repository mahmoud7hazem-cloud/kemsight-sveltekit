<script lang="ts">
	import { page } from '$app/state';
	import { ArtifactImage, Button } from '#lib/components/ui';
	import { getDictionary, translatePeriod } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { identifyStore } from '#lib/stores';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));
	let requestId = $derived(page.params.requestId ?? '');

	let result = $derived(identifyStore.result);
	let valid = $derived(Boolean(result && result.requestId === requestId));

	let candidates = $derived.by(() => {
		if (!result) return [];
		if (result.outcome.kind === 'matched') return [result.outcome.candidate];
		if (result.outcome.kind === 'uncertain') return result.outcome.candidates;
		return [];
	});
</script>

{#if !valid || !result}
	<section class="reading-recovery panel stack">
		<p class="eyebrow">{dict.yourDiscovery}</p>
		<h1>{dict.startWithPhotoHeading}</h1>
		<p class="lead">{dict.resultUnavailableSession}</p>
		<div class="actions">
			<Button href={appPath(`/${locale}/identify`)}>{dict.addPhoto}</Button>
			<Button variant="secondary" href={appPath(`/${locale}/gallery`)}>
				{dict.exploreGallery}
			</Button>
		</div>
	</section>
{:else}
	{@const outcome = result.outcome}
	<div class="reading-page stack">
		<a class="reading-back" href={appPath(`/${locale}/identify`)}>
			<span class="reading-back-arrow" aria-hidden="true">←</span>
			{dict.yourPhoto}
		</a>

		<div class="reading-layout">
			<div class="reading-visual">
				{#if identifyStore.previewUrl}
					<div class="reading-upload">
						<img src={identifyStore.previewUrl} alt={dict.submittedPhotoAlt} />
					</div>
				{:else}
					<ArtifactImage
						image={candidates[0]?.artifact.image ?? null}
						title={dict.submittedPhotoUnavailable}
						{locale}
					/>
				{/if}
				<p class="reading-caption">{dict.yourPhotoSessionNote}</p>
			</div>

			<section class="reading-summary stack">
				<p class="eyebrow">{dict.recognitionResult}</p>
				<h1>
					{outcome.kind === 'matched'
						? dict.possibleDiscovery
						: outcome.kind === 'uncertain'
							? dict.fewPossibilities
							: dict.noMatchThisTime}
				</h1>
				<p class="lead">
					{outcome.kind === 'matched'
						? dict.matchedLead
						: outcome.kind === 'uncertain'
							? dict.uncertainLead
							: dict.noMatchLead}
				</p>

				{#if candidates.length > 0}
					<p class="muted">
						{outcome.kind === 'uncertain'
							? dict.uncertainDisclaimer
							: dict.matchedDisclaimer}
					</p>
				{/if}

				{#if candidates.length > 0}
					<ul class="candidate-list">
						{#each candidates as candidate, index (candidate.artifact.id)}
							<li class="panel candidate-item">
								<div class="candidate-number" aria-hidden="true">
									{String(index + 1).padStart(2, '0')}
								</div>
								<div class="stack candidate-body">
									<h2><bdi>{candidate.artifact.title}</bdi></h2>
									{#if candidate.artifact.image}
										<ArtifactImage
											image={candidate.artifact.image}
											title={candidate.artifact.title}
											{locale}
										/>
									{/if}
									{#if candidate.artifact.historicalPeriod}
										<p class="eyebrow">
											{translatePeriod(candidate.artifact.historicalPeriod, locale)}
										</p>
									{/if}
									{#if candidate.artifact.description}
										<p dir="auto">{candidate.artifact.description}</p>
									{/if}
									{#if candidate.reason}
										<p class="muted">{candidate.reason}</p>
									{/if}
									<a
										class="reading-link"
										href={appPath(
											`/${locale}/artifacts/${encodeURIComponent(candidate.artifact.id)}`
										)}
									>
										{dict.viewDetailsAndSources}
										<span aria-hidden="true"> ↗</span>
									</a>
								</div>
							</li>
						{/each}
					</ul>
				{/if}

				{#if outcome.kind === 'no-match'}
					<div class="panel reading-tip">
						<h2>{dict.clearerViewHeading}</h2>
						<ul>
							<li>{dict.tipSteady}</li>
							<li>{dict.tipReflections}</li>
							<li>{dict.tipCompleteObject}</li>
						</ul>
					</div>
				{/if}

				<div class="actions">
					<Button variant="secondary" href={appPath(`/${locale}/identify`)}>
						{dict.tryAnotherPhoto}
					</Button>
					<a class="reading-link" href={appPath(`/${locale}/gallery`)}>
						{dict.exploreGallery}
					</a>
				</div>
			</section>
		</div>
	</div>
{/if}

<style>
	.reading-page {
		gap: var(--ks-space-10);
	}

	.reading-back {
		align-self: flex-start;
		min-block-size: 48px;
		display: inline-flex;
		align-items: center;
		gap: var(--ks-space-2);
		color: var(--ks-muted);
		text-decoration: none;
		font-weight: 500;
	}

	.reading-back:hover {
		text-decoration: underline;
		color: var(--ks-ink);
	}

	:global([dir='rtl']) .reading-back-arrow {
		display: inline-block;
		transform: scaleX(-1);
	}

	.reading-layout {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		gap: var(--ks-space-12);
		align-items: start;
	}

	.reading-layout > * {
		min-inline-size: 0;
	}

	.reading-visual {
		min-inline-size: 0;
	}

	.reading-upload {
		display: grid;
		place-items: center;
		min-block-size: 320px;
		background: var(--ks-photo-mat);
		border: 1px solid #d7c6a9;
		aspect-ratio: 4 / 5;
		overflow: hidden;
		border-radius: var(--ks-radius-md);
	}

	.reading-upload img {
		inline-size: 100%;
		block-size: 100%;
		max-block-size: 620px;
		object-fit: contain;
	}

	.reading-caption {
		font-size: 0.75rem;
		line-height: 1.65;
		color: var(--ks-muted);
		margin-block: var(--ks-space-3) 0;
	}

	.reading-summary {
		padding-block: var(--ks-space-4);
		gap: var(--ks-space-6);
	}

	.reading-summary h1 {
		font-size: clamp(2rem, 1.5rem + 1.8vw, 2.75rem);
		margin: 0;
	}

	.candidate-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
		gap: var(--ks-space-4);
	}

	.candidate-item {
		display: flex;
		align-items: flex-start;
		gap: var(--ks-space-4);
		padding: var(--ks-space-6);
	}

	.candidate-number {
		font-size: 0.75rem;
		font-weight: 600;
		line-height: 1.8;
		color: var(--ks-primary);
		padding-block-start: 4px;
		flex-shrink: 0;
	}

	.candidate-body {
		gap: var(--ks-space-3);
		flex: 1;
		min-inline-size: 0;
	}

	.candidate-item h2 {
		font-size: 1.5rem;
		line-height: 1.3;
		margin: 0;
	}

	.reading-link {
		color: var(--ks-primary);
		text-decoration: underline;
		text-underline-offset: 4px;
		display: inline-flex;
		align-items: center;
		gap: 4px;
		min-block-size: 48px;
		padding-block: var(--ks-space-3);
		font-weight: 600;
		overflow-wrap: anywhere;
	}

	.reading-link:hover {
		color: var(--ks-ink);
	}

	.reading-tip {
		padding: var(--ks-space-6);
	}

	.reading-tip h2 {
		font-size: 1.25rem;
		margin-block: 0 var(--ks-space-4);
	}

	.reading-tip ul {
		margin: 0;
		padding-inline-start: var(--ks-space-6);
		line-height: 1.8;
	}

	.reading-recovery {
		max-inline-size: 47.5rem;
		margin-block: var(--ks-space-8);
		margin-inline: auto;
		padding: var(--ks-space-8);
		gap: var(--ks-space-6);
	}

	@media (max-width: 1199px) {
		.reading-layout {
			gap: var(--ks-space-8);
		}

		.reading-summary {
			padding-block: 0;
		}
	}

	@media (max-width: 767px) {
		.reading-page {
			gap: var(--ks-space-8);
		}

		.reading-layout {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--ks-space-6);
		}

		.reading-upload {
			min-block-size: 240px;
			aspect-ratio: 4 / 3;
		}

		.reading-summary {
			gap: var(--ks-space-4);
		}

		.reading-recovery {
			padding: var(--ks-space-6);
		}

		.candidate-item {
			padding: var(--ks-space-4);
		}
	}
</style>
