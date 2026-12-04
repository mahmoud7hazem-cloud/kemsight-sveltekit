<script lang="ts">
	import { untrack } from 'svelte';
	import type { Locale } from '#lib/api';
	import { Button, Dialog, StatusBanner } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';

	interface Props {
		open: boolean;
		locale: Locale;
		onCapture: (file: File) => void;
		onUploadInstead: () => void;
	}

	let {
		open = $bindable(false),
		locale,
		onCapture,
		onUploadInstead
	}: Props = $props();

	let dict = $derived(getDictionary(locale));

	let videoEl: HTMLVideoElement | undefined = $state();
	let stream: MediaStream | null = null;
	let cameraGeneration = 0;

	let cameraState = $state<'requesting' | 'ready' | 'error'>('requesting');
	let cameraError = $state('');
	let capturing = $state(false);

	function stopCamera() {
		cameraGeneration += 1;
		stream?.getTracks().forEach((track) => track.stop());
		stream = null;
		if (videoEl) {
			videoEl.srcObject = null;
		}
		capturing = false;
	}

	async function startCamera() {
		const generation = ++cameraGeneration;
		cameraState = 'requesting';
		cameraError = '';
		capturing = false;

		if (
			typeof window === 'undefined' ||
			!window.isSecureContext ||
			!navigator.mediaDevices?.getUserMedia
		) {
			cameraState = 'error';
			cameraError = dict.cameraUnavailable;
			return;
		}

		try {
			const nextStream = await navigator.mediaDevices.getUserMedia({
				video: { facingMode: { ideal: 'environment' } },
				audio: false
			});

			if (!open || generation !== cameraGeneration) {
				nextStream.getTracks().forEach((track) => track.stop());
				return;
			}

			stream = nextStream;
			if (videoEl) {
				videoEl.srcObject = nextStream;
				await videoEl.play();
			}
			if (open && generation === cameraGeneration) {
				cameraState = 'ready';
			}
		} catch (error) {
			if (!open || generation !== cameraGeneration) {
				return;
			}
			stopCamera();
			const name = error instanceof DOMException ? error.name : '';
			cameraState = 'error';
			cameraError =
				name === 'NotAllowedError'
					? dict.cameraBlocked
					: name === 'NotFoundError'
						? dict.cameraNotFound
						: dict.cameraStartError;
		}
	}

	function closeDialog() {
		stopCamera();
		open = false;
	}

	function handleUploadInstead() {
		closeDialog();
		onUploadInstead();
	}

	function captureFrame() {
		const video = videoEl;
		if (!video?.videoWidth || !video.videoHeight || capturing) return;

		capturing = true;
		const canvas = document.createElement('canvas');
		const scale = Math.min(1, 2400 / Math.max(video.videoWidth, video.videoHeight));
		canvas.width = Math.round(video.videoWidth * scale);
		canvas.height = Math.round(video.videoHeight * scale);
		const context = canvas.getContext('2d');
		if (!context) {
			capturing = false;
			cameraError = dict.cameraCaptureFailed;
			return;
		}

		context.drawImage(video, 0, 0, canvas.width, canvas.height);
		const generation = cameraGeneration;
		canvas.toBlob(
			(blob) => {
				if (!open || generation !== cameraGeneration) return;
				capturing = false;
				if (!blob) {
					cameraError = dict.cameraCaptureFailed;
					return;
				}
				closeDialog();
				onCapture(new File([blob], 'artifact-photo.jpg', { type: 'image/jpeg' }));
			},
			'image/jpeg',
			0.9
		);
	}

	$effect(() => {
		if (open) {
			untrack(() => {
				void startCamera();
			});
		} else {
			untrack(() => {
				stopCamera();
			});
		}

		return () => {
			stopCamera();
		};
	});

	$effect(() => {
		if (typeof document === 'undefined') return;
		function onVisibilityChange() {
			if (document.hidden && open) {
				closeDialog();
			}
		}
		document.addEventListener('visibilitychange', onVisibilityChange);
		return () => document.removeEventListener('visibilitychange', onVisibilityChange);
	});
</script>

<Dialog
	bind:open
	title={dict.cameraTitle}
	closeLabel={dict.close}
	onClose={stopCamera}
	class="ks-camera-dialog"
>
	<div class="ks-camera-body stack">
		<p class="muted">{dict.cameraHint}</p>

		<div class="ks-video-wrap">
			<video
				bind:this={videoEl}
				autoplay
				playsinline
				muted
				aria-label={dict.liveCameraPreview}
			></video>
		</div>

		<div class="ks-camera-status" role="status" aria-live="polite">
			{#if cameraState === 'requesting'}
				<p class="muted">{dict.waitingForCamera}</p>
			{/if}
		</div>

		{#if cameraError}
			<StatusBanner tone="error">{cameraError}</StatusBanner>
		{/if}

		<div class="actions ks-camera-actions">
			<Button
				disabled={cameraState !== 'ready' || capturing}
				busy={capturing}
				onclick={captureFrame}
			>
				{capturing ? dict.capturing : dict.capturePhoto}
			</Button>
			<Button variant="secondary" onclick={handleUploadInstead}>
				{dict.uploadInstead}
			</Button>
		</div>
	</div>
</Dialog>

<style>
	:global(.ks-camera-dialog) {
		inline-size: min(45rem, calc(100% - 2rem));
	}

	.ks-camera-body {
		gap: var(--ks-space-4);
	}

	.ks-video-wrap {
		aspect-ratio: 4 / 3;
		background: #0f1113;
		border-radius: var(--ks-radius-lg);
		overflow: hidden;
		border: 1px solid var(--ks-line);
	}

	.ks-video-wrap video {
		display: block;
		inline-size: 100%;
		block-size: 100%;
		object-fit: contain;
	}

	.ks-camera-status:empty {
		display: none;
	}

	.ks-camera-actions > :global(*) {
		flex: 1;
	}

	@media (max-width: 767px) {
		:global(.ks-camera-dialog) {
			inline-size: 100%;
			max-inline-size: none;
			block-size: 100dvh;
			max-block-size: 100dvh;
			margin: 0;
			border: 0;
			border-radius: 0;
		}

		.ks-camera-actions {
			flex-direction: column;
			align-items: stretch;
		}
	}
</style>
