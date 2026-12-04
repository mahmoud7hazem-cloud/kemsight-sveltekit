<script lang="ts">
	import type { ArtifactImage as ArtifactImageData, Locale } from '#lib/api';
	import { getDictionary } from '#lib/i18n';
	import { staticAsset } from '#lib/paths';

	interface Props {
		image: ArtifactImageData | null;
		title?: string;
		locale?: Locale;
		loading?: 'lazy' | 'eager';
		class?: string;
	}

	let {
		image,
		title,
		locale = 'en',
		loading = 'lazy',
		class: className = ''
	}: Props = $props();

	let failed = $state(false);
	let dict = $derived(getDictionary(locale));

	$effect(() => {
		// Reset error state whenever image URL changes.
		image?.url;
		failed = false;
	});

	let resolvedSrc = $derived.by(() => {
		if (!image?.url) return '';
		if (/^(https?:|blob:|data:)/i.test(image.url)) return image.url;
		return staticAsset(image.url);
	});
</script>

<div class={`ks-artifact-image ${className}`.trim()}>
	{#if image && !failed && resolvedSrc}
		<img
			src={resolvedSrc}
			alt={image.alt || title || dict.artifactPhotographFallback}
			width={image.width}
			height={image.height}
			{loading}
			onerror={() => {
				failed = true;
			}}
		/>
	{:else}
		<div class="ks-artifact-placeholder">
			<span class="ks-placeholder-icon" aria-hidden="true">
				<svg viewBox="0 0 36 36" fill="none">
					<rect
						x="1"
						y="1"
						width="34"
						height="34"
						rx="6"
						fill="#f5efe2"
						stroke="#c4a564"
						stroke-width="1.25"
					/>
					<rect
						x="18"
						y="9.5"
						width="12"
						height="12"
						rx="2"
						transform="rotate(45 18 9.5)"
						fill="#8b6f35"
					/>
				</svg>
			</span>
			<span>{title || dict.artifactPhotographFallback}</span>
			<small>{dict.imagePlaceholderNote}</small>
		</div>
	{/if}
</div>

<style>
	.ks-artifact-image {
		border-radius: var(--ks-radius-md);
		overflow: hidden;
		background: #e9e1d2;
		border: 1px solid #d7c6a9;
		aspect-ratio: 4 / 3;
	}

	.ks-artifact-image > img {
		inline-size: 100%;
		block-size: 100%;
		object-fit: contain;
		mix-blend-mode: multiply;
	}

	.ks-artifact-placeholder {
		block-size: 100%;
		min-block-size: 180px;
		display: flex;
		flex-direction: column;
		justify-content: center;
		align-items: center;
		padding: var(--ks-space-5);
		gap: var(--ks-space-2);
		text-align: center;
		color: #465348;
		background: #e9e1d2;
	}

	.ks-placeholder-icon {
		display: grid;
		place-items: center;
		inline-size: 40px;
		block-size: 40px;
	}

	.ks-placeholder-icon svg {
		inline-size: 36px;
		block-size: 36px;
	}

	.ks-artifact-placeholder small {
		font-size: 0.75rem;
		color: var(--ks-muted);
	}
</style>
