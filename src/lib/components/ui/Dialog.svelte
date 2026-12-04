<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		open: boolean;
		title: string;
		closeLabel?: string;
		onClose?: () => void;
		class?: string;
		opaqueBackdrop?: boolean;
		children: Snippet;
	}

	let {
		open = $bindable(false),
		title,
		closeLabel = 'Close dialog',
		onClose,
		class: className = '',
		opaqueBackdrop = false,
		children
	}: Props = $props();

	let dialogEl: HTMLDialogElement | undefined = $state();
	const titleId = `ks-dialog-${Math.random().toString(36).slice(2, 9)}`;

	$effect(() => {
		const el = dialogEl;
		if (!el) return;
		if (open && !el.open) {
			el.showModal();
		} else if (!open && el.open) {
			el.close();
		}
	});

	function handleClose() {
		if (open) {
			open = false;
			onClose?.();
		}
	}

	function handleBackdropClick(event: MouseEvent) {
		if (event.target === dialogEl) {
			dialogEl?.close();
		}
	}
</script>

<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
<dialog
	bind:this={dialogEl}
	class={`ks-dialog ${opaqueBackdrop ? 'is-opaque-backdrop' : ''} ${className}`.trim()}
	aria-labelledby={titleId}
	onclose={handleClose}
	onclick={handleBackdropClick}
>
	<div class="ks-dialog-surface stack">
		<header class="ks-dialog-header">
			<h2 id={titleId}>{title}</h2>
			<button
				type="button"
				class="ks-dialog-close"
				aria-label={closeLabel}
				onclick={() => dialogEl?.close()}
			>
				<span aria-hidden="true">×</span>
			</button>
		</header>
		<div class="ks-dialog-content">
			{@render children()}
		</div>
	</div>
</dialog>

<style>
	.ks-dialog {
		inline-size: min(32rem, calc(100% - 2rem));
		max-block-size: calc(100dvh - 2rem);
		margin: auto;
		padding: clamp(1rem, 4vw, 1.75rem);
		color: var(--ks-ink);
		background: var(--ks-surface);
		border: 1px solid var(--ks-gold);
		border-radius: var(--ks-radius-modal);
		box-shadow: var(--ks-shadow-modal);
		overflow: auto;
		overscroll-behavior: contain;
	}

	.ks-dialog::backdrop {
		background: rgba(16, 47, 45, 0.58);
		backdrop-filter: blur(3px);
		overscroll-behavior: contain;
	}

	.ks-dialog.is-opaque-backdrop::backdrop {
		background: rgba(16, 47, 45, 0.8);
		backdrop-filter: blur(4px);
	}

	.ks-dialog-header {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--ks-space-3);
	}

	.ks-dialog-header h2 {
		margin: 0;
		font-size: clamp(1.5rem, 4vw, 2rem);
	}

	.ks-dialog-close {
		display: grid;
		place-items: center;
		inline-size: 48px;
		block-size: 48px;
		flex-shrink: 0;
		background: transparent;
		color: var(--ks-ink);
		border: 1px solid var(--ks-line);
		border-radius: var(--ks-radius-sm);
		font-size: 1.5rem;
		line-height: 1;
	}

	.ks-dialog-close:hover {
		background: var(--ks-sand);
	}
</style>
