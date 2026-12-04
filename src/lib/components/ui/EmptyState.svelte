<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		description?: string;
		eyebrow?: string;
		class?: string;
		children?: Snippet;
	}

	let {
		title,
		description,
		eyebrow,
		class: className = '',
		children
	}: Props = $props();
</script>

<section class={`panel ks-empty-state stack ${className}`.trim()}>
	{#if eyebrow}
		<p class="eyebrow">{eyebrow}</p>
	{/if}
	<h2>{title}</h2>
	{#if description}
		<p class="muted">{description}</p>
	{/if}
	{#if children}
		<div class="actions">
			{@render children()}
		</div>
	{/if}
</section>

<style>
	.ks-empty-state {
		padding: var(--ks-space-8);
		gap: var(--ks-space-4);
	}

	.ks-empty-state h2 {
		font-size: clamp(1.35rem, 2.5vw, 1.75rem);
	}
</style>
