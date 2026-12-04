<script lang="ts">
	import type { Locale } from '#lib/api';
	import { getDictionary } from '#lib/i18n';
	import DirectoryNav from './DirectoryNav.svelte';

	interface Props {
		locale: Locale;
		home?: boolean;
	}

	let { locale, home = false }: Props = $props();
	let dict = $derived(getDictionary(locale));
</script>

<footer class="ks-site-footer">
	<div class="ks-footer-brand">
		<strong>{dict.brandName}</strong>
		<p>{dict.footerTagline}</p>
	</div>

	{#if !home}
		<DirectoryNav {locale} />
	{/if}
</footer>

<style>
	.ks-site-footer {
		max-inline-size: calc(var(--ks-max-width) - var(--ks-space-16));
		margin-inline: auto;
		padding-block: var(--ks-space-8);
		padding-inline: var(--ks-space-4);
		border-block-start: 1px solid #bca575;
		display: flex;
		align-items: flex-start;
		justify-content: space-between;
		flex-wrap: wrap;
		gap: var(--ks-space-6);
		color: var(--ks-muted);
		font-size: 0.875rem;
	}

	.ks-footer-brand strong {
		display: block;
		font-family: var(--ks-font-serif);
		font-size: 1.5rem;
		font-weight: 400;
		color: var(--ks-ink);
		margin-block-end: var(--ks-space-1);
	}

	:global([dir='rtl']) .ks-footer-brand strong {
		font-family: var(--ks-font-arabic);
		font-weight: 600;
	}

	@media (max-width: 767px) {
		.ks-site-footer {
			flex-direction: column;
			padding-block: var(--ks-space-6);
			padding-inline: var(--ks-space-4);
		}
	}
</style>
