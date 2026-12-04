<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		lead?: string;
		label?: string;
		class?: string;
		children: Snippet;
	}

	let {
		title,
		lead,
		label,
		class: className = '',
		children
	}: Props = $props();
</script>

<section class={`ks-portal-page stack ${className}`.trim()}>
	<header class="ks-portal-heading">
		{#if label}
			<p class="eyebrow">{label}</p>
		{/if}
		<h1>{title}</h1>
		{#if lead}
			<p class="lead">{lead}</p>
		{/if}
	</header>
	{@render children()}
</section>

<style>
	.ks-portal-page {
		max-inline-size: 65rem;
		margin-inline: auto;
		gap: 1.75rem;
	}

	.ks-portal-heading {
		padding-block-end: var(--ks-space-6);
		border-block-end: 1px solid var(--ks-gold);
	}

	.ks-portal-heading h1 {
		font-size: clamp(2.125rem, 1.5rem + 2.4vw, 3.25rem);
		margin: 0;
	}

	.ks-portal-heading .lead {
		max-inline-size: 58ch;
		margin-block: var(--ks-space-4) 0;
	}

	.ks-portal-heading .eyebrow {
		margin-block-end: var(--ks-space-2);
	}
</style>
