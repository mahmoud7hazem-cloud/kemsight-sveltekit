<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		label: string;
		forId?: string;
		hint?: string;
		hintId?: string;
		error?: string;
		required?: boolean;
		checkbox?: boolean;
		class?: string;
		children: Snippet;
	}

	let {
		label,
		forId,
		hint,
		hintId,
		error,
		required = false,
		checkbox = false,
		class: className = '',
		children
	}: Props = $props();
</script>

<div class={`ks-field ${checkbox ? 'is-checkbox' : ''} ${className}`.trim()}>
	{#if checkbox}
		<label class="ks-field-checkbox-label" for={forId}>
			{@render children()}
			<span>
				{label}
				{#if required}<span class="ks-field-required" aria-hidden="true">*</span>{/if}
			</span>
		</label>
	{:else}
		{#if forId}
			<label class="ks-field-label" for={forId}>
				{label}
				{#if required}<span class="ks-field-required" aria-hidden="true">*</span>{/if}
			</label>
		{:else}
			<span class="ks-field-label">
				{label}
				{#if required}<span class="ks-field-required" aria-hidden="true">*</span>{/if}
			</span>
		{/if}
		<div class="ks-field-control">
			{@render children()}
		</div>
	{/if}

	{#if hint}
		<small id={hintId} class="ks-field-hint">{hint}</small>
	{/if}
	{#if error}
		<small class="ks-field-error" role="alert">{error}</small>
	{/if}
</div>

<style>
	.ks-field {
		display: grid;
		gap: 0.4rem;
		min-inline-size: 0;
	}

	.ks-field-label {
		font-weight: 600;
		color: var(--ks-ink);
	}

	.ks-field-required {
		color: var(--ks-error);
		margin-inline-start: 0.2rem;
	}

	.ks-field-checkbox-label {
		display: flex;
		align-items: center;
		gap: var(--ks-space-3);
		min-block-size: 48px;
		font-weight: 600;
		cursor: pointer;
	}

	.ks-field-control :global(input:not([type='checkbox']):not([type='radio'])),
	.ks-field-control :global(textarea),
	.ks-field-control :global(select) {
		font: inherit;
		min-block-size: 48px;
		min-inline-size: 0;
		inline-size: 100%;
		border: 1px solid var(--ks-border);
		border-radius: var(--ks-radius-sm);
		background: var(--ks-surface);
		color: var(--ks-ink);
		padding-block: 0.65rem;
		padding-inline: 0.75rem;
	}

	.ks-field-control :global(textarea) {
		resize: vertical;
		min-block-size: 7rem;
	}

	.ks-field-control :global(:user-invalid) {
		border-color: var(--ks-error);
	}

	.ks-field.is-checkbox :global(input[type='checkbox']) {
		accent-color: var(--ks-primary);
		inline-size: 1.25rem;
		block-size: 1.25rem;
		flex-shrink: 0;
	}

	.ks-field-hint {
		color: var(--ks-muted);
		font-size: 0.8125rem;
	}

	.ks-field-error {
		color: var(--ks-error);
		font-size: 0.875rem;
		font-weight: 500;
	}
</style>
