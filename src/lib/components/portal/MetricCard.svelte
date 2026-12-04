<script lang="ts">
	import type { Locale } from '#lib/api';
	import { formatNumber, getDictionary } from '#lib/i18n';

	interface Props {
		label: string;
		value?: number | null;
		locale: Locale;
	}

	let { label, value, locale }: Props = $props();
	let dict = $derived(getDictionary(locale));
	let formatted = $derived(
		value == null ? dict.unknown : formatNumber(locale, value)
	);
</script>

<div class="panel ks-metric-card">
	<dt>{label}</dt>
	<dd>{formatted}</dd>
</div>

<style>
	.ks-metric-card {
		display: grid;
		gap: var(--ks-space-2);
	}

	.ks-metric-card dt {
		color: var(--ks-muted);
		font-size: 0.9375rem;
	}

	.ks-metric-card dd {
		margin: 0;
		font-family: var(--ks-font-serif);
		font-size: clamp(1.75rem, 3vw, 2.25rem);
		font-weight: 400;
		line-height: 1.15;
		color: var(--ks-ink);
	}

	:global([dir='rtl']) .ks-metric-card dd {
		font-family: var(--ks-font-arabic);
		font-weight: 600;
	}
</style>
