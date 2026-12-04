<script lang="ts">
	type Variant = 'card' | 'detail' | 'line' | 'metric';

	interface Props {
		variant?: Variant;
		count?: number;
		short?: boolean;
		class?: string;
	}

	let {
		variant = 'line',
		count = 1,
		short = false,
		class: className = ''
	}: Props = $props();

	let items = $derived(Array.from({ length: Math.max(1, count) }, (_, i) => i));
</script>

{#if variant === 'card'}
	<div class={`ks-skeleton-grid ${className}`.trim()} aria-hidden="true">
		{#each items as idx (idx)}
			<div class="ks-skeleton-card">
				<div class="ks-skeleton-block ks-skeleton-photo"></div>
				<div class="ks-skeleton-copy">
					<div class="ks-skeleton-block ks-skeleton-line"></div>
					<div class="ks-skeleton-block ks-skeleton-line is-short"></div>
				</div>
			</div>
		{/each}
	</div>
{:else if variant === 'detail'}
	<div class={`ks-skeleton-detail ${className}`.trim()} aria-hidden="true">
		<div class="ks-skeleton-block ks-skeleton-photo"></div>
		<div class="stack">
			<div class="ks-skeleton-block ks-skeleton-line"></div>
			<div class="ks-skeleton-block ks-skeleton-line"></div>
			<div class="ks-skeleton-block ks-skeleton-line is-short"></div>
		</div>
	</div>
{:else if variant === 'metric'}
	<div class={`ks-skeleton-metrics ${className}`.trim()} aria-hidden="true">
		{#each items as idx (idx)}
			<div class="panel ks-skeleton-metric">
				<div class="ks-skeleton-block ks-skeleton-line is-short"></div>
				<div class="ks-skeleton-block ks-skeleton-metric-value"></div>
			</div>
		{/each}
	</div>
{:else}
	{#each items as idx (idx)}
		<div
			class={`ks-skeleton-block ks-skeleton-line ${short ? 'is-short' : ''} ${className}`.trim()}
			aria-hidden="true"
		></div>
	{/each}
{/if}

<style>
	.ks-skeleton-block {
		border-radius: var(--ks-radius-sm);
		background: linear-gradient(90deg, var(--ks-photo-mat) 25%, var(--ks-sand) 50%, var(--ks-photo-mat) 75%);
		background-size: 200% 100%;
		animation: ks-shimmer 1.6s ease-in-out infinite;
	}

	@keyframes ks-shimmer {
		0% {
			background-position: 200% 0;
		}
		100% {
			background-position: -200% 0;
		}
	}

	.ks-skeleton-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: var(--ks-space-6);
	}

	.ks-skeleton-card {
		display: grid;
		gap: var(--ks-space-3);
	}

	.ks-skeleton-photo {
		aspect-ratio: 4 / 3;
		border-radius: var(--ks-radius-md);
	}

	.ks-skeleton-copy {
		display: grid;
		gap: var(--ks-space-2);
	}

	.ks-skeleton-line {
		block-size: 1rem;
		inline-size: 100%;
	}

	.ks-skeleton-line.is-short {
		inline-size: 62%;
	}

	.ks-skeleton-detail {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--ks-space-8);
		align-items: start;
	}

	.ks-skeleton-metrics {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: var(--ks-space-4);
	}

	.ks-skeleton-metric {
		display: grid;
		gap: var(--ks-space-3);
	}

	.ks-skeleton-metric-value {
		block-size: 2rem;
		inline-size: 40%;
	}

	@media (max-width: 900px) {
		.ks-skeleton-grid {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
		.ks-skeleton-detail {
			grid-template-columns: 1fr;
		}
	}

	@media (max-width: 600px) {
		.ks-skeleton-grid,
		.ks-skeleton-metrics {
			grid-template-columns: 1fr;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.ks-skeleton-block {
			animation: none;
			background: var(--ks-photo-mat);
		}
	}
</style>
