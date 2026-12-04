<script lang="ts">
	import type { Snippet } from 'svelte';

	type Tone = 'info' | 'success' | 'warning' | 'error';

	interface Props {
		tone?: Tone;
		title?: string;
		class?: string;
		children: Snippet;
	}

	let { tone = 'info', title, class: className = '', children }: Props = $props();
</script>

<div
	class={`ks-banner ks-banner-${tone} ${className}`.trim()}
	role={tone === 'error' ? 'alert' : 'status'}
	aria-live={tone === 'error' ? 'assertive' : 'polite'}
>
	{#if title}
		<strong class="ks-banner-title">{title}</strong>
	{/if}
	<div class="ks-banner-body">
		{@render children()}
	</div>
</div>

<style>
	.ks-banner {
		display: grid;
		gap: var(--ks-space-1);
		padding: var(--ks-space-4);
		border-radius: var(--ks-radius-sm);
		border-inline-start: 4px solid currentColor;
		line-height: 1.6;
	}

	.ks-banner-info {
		background: var(--ks-info-bg);
		color: var(--ks-info);
	}

	.ks-banner-success {
		background: var(--ks-success-bg);
		color: var(--ks-success);
	}

	.ks-banner-warning {
		background: var(--ks-warning-bg);
		color: var(--ks-warning);
	}

	.ks-banner-error {
		background: var(--ks-error-bg);
		color: var(--ks-error);
	}

	.ks-banner-title {
		font-weight: 600;
	}

	.ks-banner-body :global(p) {
		margin: 0;
	}
</style>
