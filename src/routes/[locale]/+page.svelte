<script lang="ts">
	import { examples } from '#lib/api';
	import IdentifyWorkflow from '#lib/components/identify/IdentifyWorkflow.svelte';
	import { ArtifactImage } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));
	let featuredExamples = $derived(examples.slice(0, 3));

	let steps = $derived([
		{ num: '01', title: dict.stepPhotograph, body: dict.stepPhotographBody },
		{ num: '02', title: dict.stepCompare, body: dict.stepCompareBody },
		{ num: '03', title: dict.stepExplore, body: dict.stepExploreBody }
	]);

	let faqItems = $derived([
		{ question: dict.faqTryTitle, answer: dict.faqTryBody },
		{ question: dict.faqPhotoTitle, answer: dict.faqPhotoBody },
		{ question: dict.faqPrivacyTitle, answer: dict.faqPrivacyBody }
	]);
</script>

<IdentifyWorkflow {locale} />

<div class="home-guide">
	<section class="field-steps" aria-label={dict.howItWorks}>
		{#each steps as step (step.num)}
			<div class="field-step">
				<span class="step-index">{step.num}</span>
				<div>
					<h2>{step.title}</h2>
					<p>{step.body}</p>
				</div>
			</div>
		{/each}
	</section>

	<section class="collection-preview" aria-labelledby="collection-title">
		<header class="section-heading">
			<div>
				<p class="eyebrow">{dict.fromTheCollection}</p>
				<h2 id="collection-title">{dict.collectionPreviewTitle}</h2>
			</div>
			<a class="text-link" href={appPath(`/${locale}/gallery`)}>
				{dict.browseGalleryArrow}
			</a>
		</header>

		<div class="object-grid">
			{#each featuredExamples as item, i (item.key)}
				{@const label = locale === 'ar' ? item.arabicTitle : item.displayTitle}
				<article class="object-card">
					<a href={appPath(`/${locale}/artifacts/sample-${i + 1}`)}>
						<div class="object-photo">
							<ArtifactImage image={null} title={label} {locale} />
						</div>
						<div class="object-copy">
							<span class="eyebrow">{item.date}</span>
							<h3>{label}</h3>
							<span class="object-link">
								{dict.exploreObject} <span aria-hidden="true">↗</span>
							</span>
						</div>
					</a>
				</article>
			{/each}
		</div>
	</section>

	<section class="field-notes" aria-labelledby="field-notes-title">
		<div>
			<p class="eyebrow">{dict.beforeYouBegin}</p>
			<h2 id="field-notes-title">{dict.curiosityTitle}</h2>
			<p>{dict.curiosityBody}</p>
		</div>
		<div class="field-notes-list">
			{#each faqItems as item (item.question)}
				<details>
					<summary>{item.question}</summary>
					<p>{item.answer}</p>
				</details>
			{/each}
		</div>
	</section>
</div>

<style>
	.home-guide {
		margin-block-start: var(--ks-space-4);
	}

	/* 3-Step Strip */
	.field-steps {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--ks-space-8);
		padding-block: var(--ks-space-8);
		border-block: 1px solid #bca575;
	}

	.field-step {
		display: flex;
		gap: var(--ks-space-4);
		min-inline-size: 0;
	}

	.step-index {
		color: var(--ks-gold-deep);
		font-size: 0.75rem;
		font-weight: 600;
		padding-block-start: 5px;
		flex-shrink: 0;
	}

	.field-step h2 {
		font-size: 1.375rem;
		letter-spacing: -0.02em;
		margin-block-end: 6px;
	}

	.field-step p {
		font-size: 0.875rem;
		color: var(--ks-muted);
		max-inline-size: 28ch;
	}

	/* From the Collection */
	.collection-preview {
		padding-block: var(--ks-space-16);
	}

	.section-heading {
		display: flex;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--ks-space-8);
		margin-block-end: var(--ks-space-8);
	}

	.section-heading .eyebrow {
		margin-block-end: var(--ks-space-2);
	}

	.section-heading h2,
	.field-notes h2 {
		font-size: clamp(1.75rem, 1.3rem + 1.4vw, 2.25rem);
		line-height: 1.2;
		max-inline-size: 34rem;
	}

	.text-link {
		display: inline-flex;
		align-items: center;
		min-block-size: 48px;
		font-size: 0.875rem;
		font-weight: 600;
		color: var(--ks-primary);
		text-underline-offset: 6px;
		white-space: nowrap;
		padding-block: var(--ks-space-3);
	}

	.object-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--ks-space-6);
	}

	.object-card {
		min-inline-size: 0;
	}

	.object-card > a {
		display: block;
		text-decoration: none;
		color: var(--ks-ink);
	}

	.object-photo :global(.ks-artifact-image) {
		border-radius: 3px;
	}

	.object-copy {
		padding-block-start: 20px;
	}

	.object-copy .eyebrow {
		display: block;
		font-size: 0.6875rem;
		font-weight: 500;
		color: var(--ks-gold-deep);
	}

	.object-copy h3 {
		font-size: 1.5rem;
		line-height: 1.25;
		margin-block: 10px 14px;
	}

	.object-link {
		font-size: 0.8125rem;
		font-weight: 600;
		color: var(--ks-primary);
	}

	/* Before You Begin FAQ */
	.field-notes {
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 80px;
		padding-block: var(--ks-space-12);
		border-block-start: 1px solid #bca575;
	}

	.field-notes .eyebrow {
		margin-block-end: var(--ks-space-2);
	}

	.field-notes > div > p:last-child {
		font-size: 0.9375rem;
		color: var(--ks-muted);
		max-inline-size: 35ch;
		margin-block-start: var(--ks-space-4);
	}

	.field-notes-list details {
		border-block-end: 1px solid var(--ks-line);
	}

	.field-notes-list details:first-child {
		border-block-start: 1px solid var(--ks-line);
	}

	.field-notes-list summary {
		min-block-size: 48px;
		padding-block: 20px;
		font-size: 0.9375rem;
		font-weight: 600;
		cursor: pointer;
		line-height: 1.5;
	}

	.field-notes-list details p {
		font-size: 0.875rem;
		color: var(--ks-muted);
		padding-block: 0 20px;
	}

	@media (max-width: 1199px) {
		.field-notes {
			gap: var(--ks-space-10);
		}
	}

	@media (max-width: 767px) {
		.field-steps {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--ks-space-6);
			padding-block: var(--ks-space-6);
		}

		.field-step p {
			max-inline-size: none;
		}

		.collection-preview {
			padding-block: var(--ks-space-10);
		}

		.section-heading {
			display: block;
			margin-block-end: var(--ks-space-6);
		}

		.text-link {
			margin-block-start: var(--ks-space-2);
		}

		.object-grid {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--ks-space-8);
		}

		.field-notes {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--ks-space-6);
			padding-block: var(--ks-space-8);
		}
	}
</style>
