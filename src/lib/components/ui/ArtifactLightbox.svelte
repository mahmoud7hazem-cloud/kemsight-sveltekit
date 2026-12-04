<script lang="ts">
	import type { ArtifactImage as ArtifactImageData, Locale } from '#lib/api';
	import { formatNumber, getDictionary } from '#lib/i18n';
	import { staticAsset } from '#lib/paths';
	import Button from './Button.svelte';

	interface Props {
		open: boolean;
		images: ArtifactImageData[];
		activeIndex?: number;
		title?: string;
		locale?: Locale;
		onClose?: () => void;
	}

	let {
		open = $bindable(false),
		images,
		activeIndex = $bindable(0),
		title,
		locale = 'en',
		onClose
	}: Props = $props();

	let dialogEl: HTMLDialogElement | undefined = $state();
	let dict = $derived(getDictionary(locale));
	let safeIndex = $derived(
		images.length ? Math.max(0, Math.min(activeIndex, images.length - 1)) : 0
	);
	let current = $derived(images[safeIndex] ?? null);

	$effect(() => {
		const el = dialogEl;
		if (!el) return;
		if (open && !el.open) {
			el.showModal();
		} else if (!open && el.open) {
			el.close();
		}
	});

	function resolveUrl(url: string): string {
		if (/^(https?:|blob:|data:)/i.test(url)) return url;
		return staticAsset(url);
	}

	function handleClose() {
		if (open) {
			open = false;
			onClose?.();
		}
	}

	function handleKeyDown(event: KeyboardEvent) {
		if (!open || images.length <= 1) return;
		if (event.key === 'ArrowLeft') {
			activeIndex = locale === 'ar'
				? Math.min(images.length - 1, safeIndex + 1)
				: Math.max(0, safeIndex - 1);
		} else if (event.key === 'ArrowRight') {
			activeIndex = locale === 'ar'
				? Math.max(0, safeIndex - 1)
				: Math.min(images.length - 1, safeIndex + 1);
		}
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialogEl}
	class="ks-lightbox"
	aria-label={title || dict.artifactPhotographs}
	onclose={handleClose}
	onkeydown={handleKeyDown}
	onclick={(event) => {
		if (event.target === dialogEl) dialogEl?.close();
	}}
>
	<div class="ks-lightbox-frame">
		<header class="ks-lightbox-header">
			<p class="ks-lightbox-title">{title || dict.artifactPhotographs}</p>
			<button
				type="button"
				class="ks-lightbox-close"
				aria-label={dict.closePhotograph}
				onclick={() => dialogEl?.close()}
			>
				<span aria-hidden="true">×</span>
			</button>
		</header>

		{#if current}
			<div class="ks-lightbox-media">
				<img src={resolveUrl(current.url)} alt={current.alt || title || ''} />
			</div>
		{/if}

		<footer class="ks-lightbox-actions">
			{#if images.length > 1}
				<Button
					variant="secondary"
					disabled={safeIndex === 0}
					onclick={() => {
						activeIndex = Math.max(0, safeIndex - 1);
					}}
				>
					{dict.previous}
				</Button>
				<span class="ks-lightbox-counter" aria-live="polite">
					{formatNumber(locale, safeIndex + 1)} / {formatNumber(locale, images.length)}
				</span>
				<Button
					variant="secondary"
					disabled={safeIndex === images.length - 1}
					onclick={() => {
						activeIndex = Math.min(images.length - 1, safeIndex + 1);
					}}
				>
					{dict.next}
				</Button>
			{/if}
			<Button onclick={() => dialogEl?.close()}>{dict.closePhotograph}</Button>
		</footer>
	</div>
</dialog>

<style>
	.ks-lightbox {
		inline-size: min(56rem, calc(100% - 2rem));
		max-block-size: calc(100dvh - 2rem);
		margin: auto;
		padding: clamp(1rem, 3vw, 1.5rem);
		background: var(--ks-surface);
		color: var(--ks-ink);
		border: 1px solid var(--ks-gold);
		border-radius: var(--ks-radius-modal);
		box-shadow: var(--ks-shadow-modal);
		overflow: auto;
		overscroll-behavior: contain;
	}

	/* High-opacity Horus backdrop to keep focus on the enlarged image without background text bleed-through */
	.ks-lightbox::backdrop {
		background: rgba(16, 47, 45, 0.82);
		backdrop-filter: blur(4px);
		overscroll-behavior: contain;
	}

	.ks-lightbox-frame {
		display: grid;
		gap: var(--ks-space-4);
	}

	.ks-lightbox-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ks-space-4);
	}

	.ks-lightbox-title {
		font-family: var(--ks-font-serif);
		font-size: 1.25rem;
		color: var(--ks-ink);
		margin: 0;
	}

	:global([dir='rtl']) .ks-lightbox-title {
		font-family: var(--ks-font-arabic);
		font-weight: 600;
	}

	.ks-lightbox-close {
		display: grid;
		place-items: center;
		inline-size: 48px;
		block-size: 48px;
		background: transparent;
		color: var(--ks-ink);
		border: 1px solid var(--ks-line);
		border-radius: var(--ks-radius-sm);
		font-size: 1.5rem;
		line-height: 1;
	}

	.ks-lightbox-close:hover {
		background: var(--ks-sand);
	}

	.ks-lightbox-media {
		background: var(--ks-photo-mat);
		border: 1px solid var(--ks-line);
		border-radius: var(--ks-radius-md);
		padding: var(--ks-space-4);
		display: grid;
		place-items: center;
	}

	.ks-lightbox-media img {
		display: block;
		max-inline-size: 100%;
		max-block-size: min(65dvh, 34rem);
		object-fit: contain;
		mix-blend-mode: multiply;
	}

	.ks-lightbox-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: flex-end;
		gap: var(--ks-space-3);
	}

	.ks-lightbox-counter {
		margin-inline-end: auto;
		color: var(--ks-muted);
		font-size: 0.9375rem;
		font-weight: 500;
	}
</style>
