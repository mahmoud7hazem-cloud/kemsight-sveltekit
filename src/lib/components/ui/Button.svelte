<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';

	type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
	type Size = 'md' | 'sm';

	interface BaseProps {
		variant?: Variant;
		size?: Size;
		busy?: boolean;
		href?: string;
		class?: string;
		children: Snippet;
	}

	type Props = BaseProps &
		Omit<HTMLButtonAttributes, 'class' | 'children'> &
		Omit<HTMLAnchorAttributes, 'class' | 'children' | 'href'>;

	let {
		variant = 'primary',
		size = 'md',
		busy = false,
		href,
		class: className = '',
		disabled = false,
		type = 'button',
		children,
		...rest
	}: Props = $props();

	let classes = $derived(
		`ks-btn ks-btn-${variant} ks-btn-${size} ${className}`.trim()
	);
</script>

{#if href && !disabled}
	<a {href} class={classes} {...rest}>
		{@render children()}
	</a>
{:else}
	<button
		{type}
		class={classes}
		disabled={disabled || busy}
		aria-busy={busy ? 'true' : undefined}
		{...rest}
	>
		{@render children()}
	</button>
{/if}

<style>
	.ks-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: var(--ks-space-2);
		min-block-size: 48px;
		min-inline-size: 48px;
		padding-block: var(--ks-space-3);
		padding-inline: var(--ks-space-6);
		border-radius: var(--ks-radius-sm);
		border: 1px solid var(--ks-primary);
		font-size: 0.9375rem;
		font-weight: 600;
		line-height: 1.4;
		text-decoration: none;
		cursor: pointer;
	}

	.ks-btn-sm {
		min-block-size: 44px;
		padding-block: var(--ks-space-2);
		padding-inline: var(--ks-space-4);
		font-size: 0.875rem;
	}

	.ks-btn-primary {
		background: var(--ks-primary);
		border-color: var(--ks-primary);
		color: var(--ks-surface);
	}

	.ks-btn-primary:hover:not(:disabled) {
		background: var(--ks-primary-hover);
		border-color: var(--ks-primary-hover);
	}

	.ks-btn-secondary {
		background: transparent;
		border-color: var(--ks-border);
		color: var(--ks-primary);
	}

	.ks-btn-secondary:hover:not(:disabled) {
		background: var(--ks-sand);
	}

	.ks-btn-ghost {
		background: transparent;
		border-color: transparent;
		color: var(--ks-primary);
	}

	.ks-btn-ghost:hover:not(:disabled) {
		background: var(--ks-sand);
	}

	.ks-btn-danger {
		background: var(--ks-error);
		border-color: var(--ks-error);
		color: var(--ks-surface);
	}

	.ks-btn-danger:hover:not(:disabled) {
		background: #7f2727;
		border-color: #7f2727;
	}

	.ks-btn:disabled {
		background: #e2e5de;
		color: #4b554f;
		border-color: #cdd2ca;
		cursor: default;
	}
</style>
