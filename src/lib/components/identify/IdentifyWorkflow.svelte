<script lang="ts">
	import { goto } from '$app/navigation';
	import { api, examples, ServiceError, type ExampleArtifact, type Locale } from '#lib/api';
	import { ArtifactImage, Button, StatusBanner } from '#lib/components/ui';
	import { getDictionary, t } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { identifyStore } from '#lib/stores';
	import CameraDialog from './CameraDialog.svelte';
	import { validateImage } from './validateImage';

	interface Props {
		locale: Locale;
	}

	let { locale }: Props = $props();

	let dict = $derived(getDictionary(locale));
	let royalExamples = $derived(examples.slice(0, 2));

	let fileInputEl: HTMLInputElement | undefined = $state();
	let analyzeButtonEl: HTMLButtonElement | undefined = $state();

	let cameraOpen = $state(false);
	let error = $state('');
	let info = $state('');
	let validating = $state(false);
	let loadingSampleKey = $state<string | null>(null);
	let dragging = $state(false);
	let busy = $state(false);
	let phase = $state<'uploading' | 'analyzing'>('uploading');
	let delayed = $state(false);
	let retryAt = $state(0);
	let now = $state(Date.now());

	let remaining = $derived(Math.max(0, Math.ceil((retryAt - now) / 1000)));

	let active = true;
	let validationGeneration = 0;
	let activeController: AbortController | null = null;
	let lastResetCount = identifyStore.resetCount;

	$effect(() => {
		const count = identifyStore.resetCount;
		if (count === lastResetCount) return;
		lastResetCount = count;
		validationGeneration += 1;
		activeController?.abort();
		activeController = null;
		cameraOpen = false;
		validating = false;
		loadingSampleKey = null;
		dragging = false;
		busy = false;
		delayed = false;
		retryAt = 0;
		error = '';
		info = '';
		if (fileInputEl) {
			fileInputEl.value = '';
		}
	});

	function abortable<T>(task: Promise<T>, signal: AbortSignal): Promise<T> {
		return new Promise((resolve, reject) => {
			const onAbort = () => reject(new DOMException('Canceled', 'AbortError'));
			if (signal.aborted) {
				onAbort();
				return;
			}
			signal.addEventListener('abort', onAbort, { once: true });
			task.then(resolve, reject).finally(() => signal.removeEventListener('abort', onAbort));
		});
	}

	$effect(() => {
		active = true;
		return () => {
			active = false;
			validationGeneration += 1;
			activeController?.abort();
			activeController = null;
		};
	});

	$effect(() => {
		if (typeof window === 'undefined' || retryAt <= Date.now()) return;
		const timer = window.setInterval(() => {
			now = Date.now();
			if (now >= retryAt) {
				retryAt = 0;
			}
		}, 1000);
		return () => window.clearInterval(timer);
	});

	async function acceptFiles(files: File[]) {
		if (busy) return;
		error = '';
		info = '';

		if (files.length !== 1) {
			error = dict.onePhotoOnly;
			return;
		}

		const generation = ++validationGeneration;
		validating = true;

		try {
			const normalized = await validateImage(files[0]);
			if (!active || generation !== validationGeneration) return;
			identifyStore.setPhoto(normalized);
			identifyStore.setResult(null);
			info = dict.photoReady;
		} catch (e) {
			if (!active || generation !== validationGeneration) return;
			const code = e instanceof Error ? e.message : '';
			error =
				code === 'SIZE'
					? dict.photoTooLarge
					: code === 'PIXELS'
						? dict.photoTooManyPixels
						: code === 'TYPE'
							? dict.photoUnsupportedType
							: dict.photoUnreadable;
		} finally {
			if (active && generation === validationGeneration) {
				validating = false;
			}
			if (fileInputEl) {
				fileInputEl.value = '';
			}
		}
	}

	async function loadSample(item: ExampleArtifact) {
		if (busy || validating || loadingSampleKey) return;
		loadingSampleKey = item.key;
		error = '';
		info = '';

		try {
			const canvas = document.createElement('canvas');
			canvas.width = 480;
			canvas.height = 360;
			const ctx = canvas.getContext('2d');
			if (!ctx) throw new Error('CANVAS');
			ctx.fillStyle = '#e9e1d2';
			ctx.fillRect(0, 0, canvas.width, canvas.height);
			ctx.strokeStyle = '#c4a564';
			ctx.lineWidth = 4;
			ctx.strokeRect(20, 20, canvas.width - 40, canvas.height - 40);
			ctx.fillStyle = '#143f3c';
			ctx.font = '600 22px sans-serif';
			ctx.textAlign = 'center';
			ctx.fillText(item.displayTitle, canvas.width / 2, canvas.height / 2);

			const blob = await new Promise<Blob>((resolve, reject) => {
				canvas.toBlob(
					(result) => (result ? resolve(result) : reject(new Error('BLOB'))),
					'image/png'
				);
			});
			const file = new File([blob], `${item.key}.png`, { type: 'image/png' });
			await acceptFiles([file]);
		} catch {
			if (active) {
				error = dict.photoUnreadable;
			}
		} finally {
			if (active) {
				loadingSampleKey = null;
			}
		}
	}

	async function analyze() {
		const photo = identifyStore.photo;
		if (!photo || busy || validating || remaining > 0) return;

		const controller = new AbortController();
		activeController?.abort();
		activeController = controller;

		busy = true;
		error = '';
		info = '';
		delayed = false;
		phase = 'uploading';

		let timedOut = false;
		const delayTimer = window.setTimeout(() => {
			if (activeController === controller) {
				delayed = true;
			}
		}, 10000);
		const timeoutTimer = window.setTimeout(() => {
			timedOut = true;
			controller.abort();
		}, 60000);

		try {
			const result = await abortable(
				api.recognition.identify(
					{ image: photo, filename: photo.name, locale },
					{
						signal: controller.signal,
						onPhase: (next) => {
							if (active && activeController === controller && !controller.signal.aborted) {
								phase = next;
							}
						}
					}
				),
				controller.signal
			);

			if (!active || controller.signal.aborted || activeController !== controller) return;
			identifyStore.setResult(result);
			await goto(appPath(`/${locale}/results/${encodeURIComponent(result.requestId)}`));
		} catch (e) {
			if (!active || activeController !== controller) return;
			if (controller.signal.aborted && !timedOut) return;

			const failure = e as Partial<ServiceError> & { code?: string; retryAfterSeconds?: number };
			if (failure.code === 'CANCELED' && !timedOut) return;

			if (failure.code === 'RATE_LIMITED') {
				const seconds = Math.max(1, Math.min(3600, failure.retryAfterSeconds || 30));
				now = Date.now();
				retryAt = now + seconds * 1000;
			}

			error =
				timedOut || failure.code === 'TIMEOUT'
					? dict.analysisTimeout
					: failure.code === 'RATE_LIMITED'
						? dict.analysisRateLimited
						: dict.analysisUnavailable;
		} finally {
			window.clearTimeout(delayTimer);
			window.clearTimeout(timeoutTimer);
			if (active && activeController === controller) {
				busy = false;
				activeController = null;
			}
		}
	}

	function cancelAnalysis() {
		activeController?.abort();
		activeController = null;
		busy = false;
		delayed = false;
		info = dict.analysisCanceled;
		requestAnimationFrame(() => {
			analyzeButtonEl?.focus();
		});
	}

	function removePhoto() {
		validationGeneration += 1;
		identifyStore.clearPhoto();
		error = '';
		info = '';
	}

	function handleDragOver(event: DragEvent) {
		event.preventDefault();
		if (!busy) {
			dragging = true;
		}
	}

	function handleDragLeave(event: DragEvent) {
		const target = event.currentTarget as HTMLElement;
		if (!target.contains(event.relatedTarget as Node | null)) {
			dragging = false;
		}
	}

	function handleDrop(event: DragEvent) {
		event.preventDefault();
		dragging = false;
		const files = Array.from(event.dataTransfer?.files ?? []);
		if (files.length) {
			void acceptFiles(files);
		}
	}

	function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		const files = Array.from(input.files ?? []);
		if (files.length) {
			void acceptFiles(files);
		}
	}

	let analyzeButtonLabel = $derived(
		busy
			? dict.analyzing
			: remaining > 0
				? t(locale, `Try again in ${remaining}s`, `حاول مجدداً بعد ${remaining} ثانية`)
				: dict.analyzePhoto
	);

	let hasPhoto = $derived(Boolean(identifyStore.photo));
</script>

<section class={`identify-flow ${hasPhoto ? 'is-review' : 'is-entry'}`}>
	<div class="identify-heading">
		<h1 tabindex="-1">{dict.identifyHeading}</h1>
		<p class="lead">{dict.identifyLead}</p>
	</div>

	<div
		class={`panel identify-panel ${hasPhoto ? 'has-photo' : ''} ${dragging ? 'is-dragging' : ''}`}
		role="region"
		aria-label={hasPhoto ? dict.readyToLookCloser : dict.whatCaughtEye}
		ondragover={handleDragOver}
		ondragleave={handleDragLeave}
		ondrop={handleDrop}
	>
		<input
			bind:this={fileInputEl}
			type="file"
			accept="image/jpeg,image/png,image/webp"
			hidden
			aria-label={dict.uploadAriaLabel}
			onchange={handleFileChange}
		/>

		{#if identifyStore.photo && identifyStore.previewUrl}
			<div class="identify-image-wrap">
				<img
					class="identify-image"
					src={identifyStore.previewUrl}
					alt={dict.photoReviewAlt}
				/>
				<p class="identify-filename muted">
					<bdi>{identifyStore.photo.name}</bdi>
				</p>
			</div>
		{:else}
			<div class="identify-empty-mark" aria-hidden="true">
				<svg viewBox="0 0 48 48" fill="none">
					<path
						d="M16 6H6v10m26-10h10v10M6 32v10h10m26-10v10H32"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
					/>
					<path
						d="M15 19h5l2-3h5l2 3h4v14H15V19Z"
						stroke="currentColor"
						stroke-width="2"
					/>
					<circle cx="24" cy="25" r="4" stroke="currentColor" stroke-width="2" />
				</svg>
			</div>
		{/if}

		<div class="identify-controls">
			<h2 class="section-title">
				{busy
					? dict.analysisInProgress
					: hasPhoto
						? dict.readyToLookCloser
						: dict.whatCaughtEye}
			</h2>

			<p class="muted">
				{busy
					? dict.cancelAnalysisHint
					: hasPhoto
						? dict.reviewInstructions
						: dict.chooseClearPhoto}
			</p>

			<div class="actions identify-actions">
				{#if hasPhoto}
					<button
						bind:this={analyzeButtonEl}
						type="button"
						class="ks-btn ks-btn-primary identify-analyze-btn"
						disabled={busy || validating || remaining > 0}
						aria-busy={busy ? 'true' : undefined}
						onclick={() => void analyze()}
					>
						{analyzeButtonLabel}
					</button>
					<Button
						variant="secondary"
						disabled={busy || validating}
						onclick={() => fileInputEl?.click()}
					>
						{dict.replacePhoto}
					</Button>
				{:else}
					<Button
						disabled={validating || loadingSampleKey !== null}
						onclick={() => fileInputEl?.click()}
					>
						{dict.uploadPhoto}
					</Button>
					<Button
						variant="secondary"
						disabled={validating || loadingSampleKey !== null}
						onclick={() => {
							cameraOpen = true;
						}}
					>
						{dict.takePhoto}
					</Button>
				{/if}
			</div>

			{#if hasPhoto && !busy}
				<div class="identify-small-actions">
					<button
						type="button"
						class="identify-text-button"
						disabled={validating}
						onclick={() => {
							cameraOpen = true;
						}}
					>
						{dict.useCameraInstead}
					</button>
					<button
						type="button"
						class="identify-text-button"
						disabled={validating}
						onclick={removePhoto}
					>
						{dict.removePhoto}
					</button>
				</div>
			{/if}

			{#if !hasPhoto}
				<p class="identify-caption muted">{dict.dropImageHint}</p>
			{/if}

			<div class={busy ? 'identify-analysis' : undefined}>
				<div role="status" aria-live="polite" aria-atomic="true" class="identify-live">
					{#if validating}
						<p>{dict.checkingPhoto}</p>
					{/if}
					{#if busy}
						<div class="identify-status-copy">
							<strong>
								{phase === 'uploading' ? dict.preparingPhoto : dict.lookingForMatch}
							</strong>
							<p>{delayed ? dict.stillAnalyzing : dict.keepPageOpen}</p>
						</div>
					{/if}
					{#if !busy && !validating && info}
						<p class="identify-caption">{info}</p>
					{/if}
				</div>

				{#if busy}
					<Button variant="secondary" onclick={cancelAnalysis}>
						{dict.cancelAnalysis}
					</Button>
				{/if}
			</div>

			{#if error}
				<div class="identify-error-wrap">
					<StatusBanner tone="error" title={dict.tryAgainHeading}>
						<p>{error}</p>
					</StatusBanner>
				</div>
			{/if}
		</div>
	</div>

	{#if !hasPhoto}
		<div class="identify-example royal-example">
			<div class="example-topline">
				<span>{dict.sphinxesAndPharaohs}</span>
			</div>

			<div class="royal-examples">
				{#each royalExamples as item, index (item.key)}
					{@const label = locale === 'ar' ? item.arabicTitle : item.displayTitle}
					<div class="royal-card">
						<a
							class="royal-link"
							href={appPath(`/${locale}/artifacts/sample-${index + 1}`)}
						>
							<ArtifactImage image={null} title={label} {locale} />
							<span class="royal-object-name">
								{label}<span aria-hidden="true"> ↗</span>
							</span>
						</a>

						<div class="royal-card-actions">
							<button
								type="button"
								class="royal-sample-btn"
								disabled={busy || validating || loadingSampleKey !== null}
								onclick={() => void loadSample(item)}
							>
								{loadingSampleKey === item.key
									? dict.checkingPhoto
									: t(locale, 'Try this sample', 'جرّب هذا المثال')}
							</button>
						</div>
					</div>
				{/each}
			</div>
		</div>
	{/if}

	<CameraDialog
		bind:open={cameraOpen}
		{locale}
		onCapture={(file) => void acceptFiles([file])}
		onUploadInstead={() => fileInputEl?.click()}
	/>
</section>

<style>
	/* Entry Stage: Horus deep-teal hero with antique-gold border */
	.identify-flow.is-entry {
		display: grid;
		grid-template-columns: minmax(0, 1.15fr) minmax(0, 0.85fr);
		gap: 28px 48px;
		align-items: start;
		background: var(--ks-header);
		border: 1px solid var(--ks-gold);
		border-radius: 5px;
		padding: 44px;
		margin-block-end: var(--ks-space-10);
	}

	.identify-flow.is-entry .identify-heading {
		grid-column: 1;
		grid-row: 1;
		text-align: start;
		margin: 0;
		max-inline-size: 36rem;
	}

	.identify-flow.is-entry .identify-heading h1 {
		color: #fff7e8;
		font-size: clamp(2.125rem, 1.65rem + 2.6vw, 3.75rem);
		line-height: 1.08;
		letter-spacing: -0.035em;
	}

	:global([dir='rtl']) .identify-flow.is-entry .identify-heading h1 {
		font-size: clamp(1.75rem, 1.4rem + 1.55vw, 2.625rem);
		line-height: 1.45;
		letter-spacing: 0;
	}

	.identify-flow.is-entry .identify-heading .lead {
		color: var(--ks-on-dark-muted);
		font-size: 1rem;
		line-height: 1.7;
		max-inline-size: 45ch;
		margin-block: var(--ks-space-4) 0;
	}

	/* Royal Demo Examples Card */
	.identify-example.royal-example {
		grid-column: 1;
		grid-row: 2;
		margin: 0;
		min-inline-size: 0;
		border: 1px solid #bca575;
		border-radius: 3px;
		overflow: hidden;
		background: #f1e7d4;
		color: var(--ks-ink);
	}

	.example-topline {
		display: flex;
		justify-content: space-between;
		gap: var(--ks-space-3);
		padding: 10px 16px;
		font-size: 0.625rem;
		letter-spacing: 0.1em;
		color: #465348;
		background: #e9dcc0;
		border-block-end: 1px solid #cdb990;
		font-weight: 600;
	}

	:global([dir='rtl']) .example-topline {
		letter-spacing: 0;
	}

	.royal-examples {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.royal-card {
		display: flex;
		flex-direction: column;
		min-inline-size: 0;
	}

	.royal-card + .royal-card {
		border-inline-start: 1px solid #cdb990;
	}

	.royal-link {
		display: flex;
		flex-direction: column;
		flex: 1;
		min-inline-size: 0;
		color: var(--ks-ink);
		text-decoration: none;
	}

	.royal-link:hover {
		background: #e9dcc0;
	}

	.royal-link:focus-visible {
		outline: 3px solid var(--ks-ink);
		outline-offset: -3px;
	}

	.royal-link :global(.ks-artifact-image) {
		border: 0;
		border-block-end: 1px solid #cdb990;
		border-radius: 0;
	}

	.royal-object-name {
		padding: 0.75rem 1rem 0.5rem;
		font-family: var(--ks-font-serif);
		font-size: 1.0625rem;
		line-height: 1.45;
	}

	:global([dir='rtl']) .royal-object-name {
		font-family: inherit;
	}

	.royal-card-actions {
		padding: 0 1rem 0.75rem;
	}

	.royal-sample-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		min-block-size: 44px;
		padding-block: 6px;
		padding-inline: 12px;
		border: 1px solid var(--ks-border);
		border-radius: var(--ks-radius-sm);
		background: var(--ks-surface);
		color: var(--ks-primary);
		font-size: 0.8125rem;
		font-weight: 600;
		transition: background-color 160ms ease-out;
	}

	.royal-sample-btn:hover:not(:disabled) {
		background: #e9dcc0;
	}

	.royal-sample-btn:disabled {
		opacity: 0.6;
	}

	/* Upload Panel inside Entry Stage */
	.identify-flow.is-entry .identify-panel {
		grid-column: 2;
		grid-row: 1 / 3;
		align-self: center;
		inline-size: 100%;
		padding: 2rem;
		background: var(--ks-surface);
		color: var(--ks-ink);
		border: 1px solid var(--ks-gold);
		border-radius: var(--ks-radius-sm);
		box-shadow: 0 12px 30px #102f2d38;
		transition:
			border-color 160ms ease-out,
			background-color 160ms ease-out;
	}

	.is-entry .identify-panel.is-dragging {
		background: #efe5d2;
		outline: 3px solid var(--ks-gold);
		outline-offset: 2px;
	}

	.is-entry .identify-empty-mark {
		inline-size: 3rem;
		block-size: 3rem;
		padding: 10px;
		margin-block-end: 1rem;
		border: 1px solid #cdb990;
		border-radius: var(--ks-radius-lg);
		color: var(--ks-primary);
		background: #f5eddc;
	}

	.identify-empty-mark svg {
		inline-size: 100%;
		block-size: 100%;
	}

	.identify-controls {
		min-inline-size: 0;
	}

	.identify-controls > .section-title {
		color: var(--ks-ink);
		font-size: clamp(1.5rem, 1.25rem + 0.8vw, 2rem);
		line-height: 1.2;
		margin-block: 0 12px;
	}

	.identify-controls > .muted {
		color: var(--ks-muted);
		font-size: 0.9375rem;
		margin-block: 0 20px;
	}

	.identify-actions {
		display: flex;
		gap: var(--ks-space-3);
	}

	.is-entry .identify-actions {
		flex-direction: column;
		align-items: stretch;
	}

	.identify-actions > :global(*) {
		flex: 1;
	}

	.identify-caption {
		font-size: 0.75rem;
		line-height: 1.7;
		color: var(--ks-muted);
		margin-block: 16px 0;
	}

	/* Review & Analysis Stage */
	.identify-flow.is-review {
		padding-block: var(--ks-space-2) var(--ks-space-12);
	}

	.identify-flow.is-review .identify-heading {
		max-inline-size: 47.5rem;
		margin-inline: auto;
		margin-block-end: var(--ks-space-8);
		text-align: center;
	}

	.identify-flow.is-review .identify-heading h1 {
		font-size: clamp(2rem, 1.5rem + 2vw, 2.75rem);
		line-height: 1.12;
	}

	.identify-flow.is-review .identify-heading .lead {
		max-inline-size: 37.5rem;
		margin-inline: auto;
		margin-block: var(--ks-space-4) 0;
	}

	.identify-flow.is-review .identify-panel {
		max-inline-size: 65rem;
		margin-inline: auto;
		padding: var(--ks-space-8);
		background: var(--ks-surface);
		border: 1px solid var(--ks-line);
		border-radius: var(--ks-radius-md);
		transition:
			border-color 160ms ease-out,
			background-color 160ms ease-out;
	}

	.identify-flow.is-review .identify-panel.is-dragging {
		background: #efe5d2;
		outline: 3px solid var(--ks-gold);
		outline-offset: 2px;
	}

	.identify-panel.has-photo {
		display: grid;
		grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
		gap: var(--ks-space-8);
		align-items: start;
	}

	.identify-image-wrap {
		min-inline-size: 0;
	}

	.identify-image {
		display: block;
		inline-size: 100%;
		aspect-ratio: 4 / 3;
		object-fit: contain;
		background: var(--ks-photo-mat);
		border: 1px solid var(--ks-line);
		border-radius: var(--ks-radius-lg);
	}

	.identify-filename {
		font-size: 0.75rem;
		line-height: 1.6;
		overflow-wrap: anywhere;
		margin-block: var(--ks-space-2) 0;
	}

	.identify-analyze-btn {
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
		background: var(--ks-primary);
		color: var(--ks-surface);
		font-size: 0.9375rem;
		font-weight: 600;
		line-height: 1.4;
		cursor: pointer;
		transition:
			background-color 160ms ease-out,
			border-color 160ms ease-out;
	}

	.identify-analyze-btn:hover:not(:disabled) {
		background: var(--ks-primary-hover);
		border-color: var(--ks-primary-hover);
	}

	.identify-analyze-btn:disabled {
		background: #e2e5de;
		color: #65706a;
		border-color: #cdd2ca;
		cursor: default;
	}

	.identify-analyze-btn[aria-busy='true']:disabled {
		background: var(--ks-header);
		border-color: var(--ks-header);
		color: var(--ks-on-dark);
		cursor: wait;
	}

	.identify-small-actions {
		display: flex;
		justify-content: space-between;
		gap: var(--ks-space-3);
		flex-wrap: wrap;
		margin-block-start: var(--ks-space-2);
	}

	.identify-text-button {
		min-block-size: 48px;
		background: none;
		border: 0;
		padding-block: var(--ks-space-2);
		padding-inline: 0;
		font: inherit;
		font-size: 0.875rem;
		color: var(--ks-primary);
		text-decoration: underline;
		text-underline-offset: 3px;
		cursor: pointer;
	}

	.identify-text-button:hover:not(:disabled) {
		color: var(--ks-ink);
	}

	.identify-text-button:disabled {
		color: var(--ks-muted);
		cursor: default;
	}

	.identify-live:empty {
		display: none;
	}

	.identify-live > p {
		margin-block-start: var(--ks-space-4);
		color: var(--ks-ink);
		font-size: 0.875rem;
	}

	.identify-analysis {
		display: flex;
		flex-direction: column;
		gap: var(--ks-space-4);
		margin-block-start: var(--ks-space-6);
		padding: var(--ks-space-6);
		border: 1px solid var(--ks-line);
		border-radius: var(--ks-radius-lg);
		background: var(--ks-canvas);
	}

	.identify-status-copy strong {
		display: block;
		line-height: 1.5;
		color: var(--ks-ink);
	}

	.identify-status-copy p {
		margin-block-start: var(--ks-space-2);
		color: var(--ks-muted);
		font-size: 0.875rem;
		line-height: 1.65;
	}

	.identify-analysis > :global(.ks-btn) {
		align-self: flex-start;
	}

	.identify-error-wrap {
		margin-block-start: var(--ks-space-4);
	}

	/* Responsive breakpoints */
	@media (max-width: 1199px) {
		.identify-flow.is-entry {
			padding: 32px;
			gap: 24px 32px;
		}

		.identify-flow.is-entry .identify-panel {
			padding: 28px;
		}

		.royal-link img {
			block-size: 155px;
		}
	}

	@media (max-width: 899px) {
		.identify-panel.has-photo {
			grid-template-columns: minmax(0, 1fr);
			gap: var(--ks-space-6);
		}
	}

	@media (max-width: 767px) {
		.identify-flow.is-entry {
			display: flex;
			flex-direction: column;
			padding: 24px 16px;
			gap: 24px;
			margin-block-end: 28px;
		}

		.identify-flow.is-entry .identify-heading {
			order: 1;
		}

		.identify-flow.is-entry .identify-panel {
			order: 2;
			padding: 1.25rem;
		}

		.identify-example.royal-example {
			order: 3;
			inline-size: 100%;
		}

		.royal-examples {
			grid-template-columns: minmax(0, 1fr);
		}

		.royal-card + .royal-card {
			border-inline-start: 0;
			border-block-start: 1px solid #cdb990;
		}

		.royal-link img {
			block-size: 165px;
		}

		.identify-flow.is-review .identify-heading {
			text-align: start;
		}

		.identify-flow.is-review .identify-panel {
			padding: var(--ks-space-4);
		}

		.identify-actions {
			flex-direction: column;
			align-items: stretch;
		}

		.identify-analysis {
			padding: var(--ks-space-4);
		}

		.identify-analysis > :global(.ks-btn) {
			align-self: stretch;
			inline-size: 100%;
		}
	}

	@media (prefers-reduced-motion: reduce) {
		.identify-panel,
		.identify-analyze-btn,
		.royal-sample-btn {
			transition: none;
		}
	}
</style>
