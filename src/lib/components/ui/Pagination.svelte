<script lang="ts">
	import type { Locale } from '#lib/api';
	import { formatNumber, getDictionary, t } from '#lib/i18n';
	import Button from './Button.svelte';

	interface Props {
		page: number;
		total: number;
		pageSize: number;
		locale?: Locale;
		label?: string;
		onPageChange: (page: number) => void;
	}

	let {
		page,
		total,
		pageSize,
		locale = 'en',
		label,
		onPageChange
	}: Props = $props();

	let dict = $derived(getDictionary(locale));
	let pages = $derived(Math.max(1, Math.ceil(total / Math.max(1, pageSize))));
	let pageText = $derived(
		t(
			locale,
			`Page ${formatNumber(locale, page)} of ${formatNumber(locale, pages)}`,
			`الصفحة ${formatNumber(locale, page)} من ${formatNumber(locale, pages)}`
		)
	);
</script>

{#if page > 1 || pages > 1}
	<nav class="ks-pagination" aria-label={label || dict.galleryResultsLabel}>
		<Button
			variant="secondary"
			disabled={page <= 1}
			onclick={() => onPageChange(Math.max(1, page - 1))}
		>
			{dict.previous}
		</Button>
		<span class="ks-pagination-status" aria-current="page">{pageText}</span>
		<Button
			variant="secondary"
			disabled={page >= pages}
			onclick={() => onPageChange(Math.min(pages, page + 1))}
		>
			{dict.next}
		</Button>
	</nav>
{/if}

<style>
	.ks-pagination {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--ks-space-4);
		padding-block-start: var(--ks-space-2);
	}

	.ks-pagination-status {
		color: var(--ks-muted);
		font-size: 0.9375rem;
		font-weight: 500;
	}
</style>
