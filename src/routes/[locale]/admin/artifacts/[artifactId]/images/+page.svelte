<script lang="ts">
	import { page } from '$app/state';
	import { PreviewFileState } from '#lib/components/portal/index.ts';
	import { api, ServiceError, type ArtifactDetail } from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { ArtifactImage, Button, Field, Skeleton, StatusBanner } from '#lib/components/ui';
	import { getDictionary, translateError } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));
	let artifactId = $derived(page.params.artifactId ?? '');
	let listHref = $derived(appPath(`/${locale}/admin/artifacts`));

	const preview = new PreviewFileState();
	let fileInputEl = $state<HTMLInputElement | undefined>(undefined);
	let sourceInputEl = $state<HTMLInputElement | undefined>(undefined);

	let entry = $state<ArtifactDetail | null>(null);
	let loading = $state(false);
	let missing = $state(false);
	let loadError = $state<string | null>(null);
	let reloadTick = $state(0);

	let sourceUrl = $state('');
	let license = $state('');
	let isPrimary = $state(true);
	let uploading = $state(false);
	let uploadError = $state<string | null>(null);

	$effect(() => {
		return () => preview.destroy();
	});

	$effect(() => {
		reloadTick;
		const id = artifactId;
		const currentLocale = locale;

		if (!id) {
			entry = null;
			missing = true;
			loading = false;
			return;
		}

		const controller = new AbortController();
		loading = true;
		missing = false;
		loadError = null;

		void api.artifacts
			.getById(id, currentLocale, controller.signal)
			.then((artifact) => {
				if (controller.signal.aborted) return;
				entry = artifact;
			})
			.catch((failure) => {
				if (controller.signal.aborted) return;
				if (failure instanceof ServiceError && failure.code === 'NOT_FOUND') {
					missing = true;
				} else {
					const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
					loadError = translateError(code, currentLocale);
				}
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					loading = false;
				}
			});

		return () => controller.abort();
	});

	function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		uploadError = null;
		void preview.choose(input.files?.[0]);
	}

	async function handleUpload(event: SubmitEvent) {
		event.preventDefault();
		if (!preview.file || !entry || preview.loading || uploading) return;

		const session = sessionStore.session;
		if (!session) return;

		const cleanSource = sourceUrl.trim();
		if (cleanSource && !/^https?:\/\//i.test(cleanSource)) {
			sourceInputEl?.setCustomValidity(dict.invalidFields);
			sourceInputEl?.reportValidity();
			return;
		}

		const cleanLicense = license.trim();
		if (!cleanLicense) {
			uploadError = dict.invalidFields;
			return;
		}

		uploading = true;
		uploadError = null;

		try {
			const updated = await api.artifacts.uploadImage(
				artifactId,
				{
					file: preview.file,
					filename: preview.file.name,
					sourceUrl: cleanSource || undefined,
					license: cleanLicense,
					primary: isPrimary
				},
				session
			);
			// Re-fetch in current locale so localized title/facts stay consistent after upload.
			entry = await api.artifacts.getById(artifactId, locale).catch(() => updated);
			await preview.choose(null);
			if (fileInputEl) fileInputEl.value = '';
			sourceUrl = '';
			license = '';
			isPrimary = true;
		} catch (failure) {
			const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
			uploadError = translateError(code, locale);
		} finally {
			uploading = false;
		}
	}
</script>

<PortalPage title={dict.images} lead={entry?.title}>
	{#if loading}
		<div class="panel portal-panel stack">
			<Skeleton variant="detail" />
		</div>
	{:else if missing}
		<StatusBanner tone="warning">{dict.missingArtifact}</StatusBanner>
		<div>
			<Button variant="secondary" href={listHref}>{dict.back}</Button>
		</div>
	{:else if loadError}
		<StatusBanner tone="error">{loadError}</StatusBanner>
		<div class="actions">
			<Button variant="secondary" onclick={() => { reloadTick += 1; }}>
				{dict.tryAgain}
			</Button>
			<Button variant="secondary" href={listHref}>{dict.back}</Button>
		</div>
	{:else if entry}
		<div class="portal-two">
			<form class="panel portal-panel portal-form" method="post" onsubmit={handleUpload}>
				<Field
					label={dict.chooseImage}
					forId="artifact-image-upload"
					hint={dict.imageHelp}
					hintId="artifact-image-help"
					required
				>
					<input
						bind:this={fileInputEl}
						id="artifact-image-upload"
						type="file"
						name="image"
						accept="image/jpeg,image/png,image/webp"
						aria-describedby="artifact-image-help"
						required
						onchange={handleFileChange}
					/>
				</Field>

				{#if preview.invalid}
					<StatusBanner tone="error">{dict.badImage}</StatusBanner>
				{/if}

				{#if preview.url}
					<img class="portal-media" src={preview.url} alt={dict.imagePreview} />
				{/if}

				<Field label={dict.imageSource} forId="artifact-image-source">
					<input
						bind:this={sourceInputEl}
						id="artifact-image-source"
						name="source"
						type="url"
						dir="ltr"
						bind:value={sourceUrl}
						oninput={(event) => event.currentTarget.setCustomValidity('')}
					/>
				</Field>

				<Field label={dict.license} forId="artifact-image-license" required>
					<input
						id="artifact-image-license"
						name="license"
						maxlength="100"
						required
						bind:value={license}
					/>
				</Field>

				<Field label={dict.primary} forId="artifact-image-primary" checkbox>
					<input
						id="artifact-image-primary"
						name="primary"
						type="checkbox"
						bind:checked={isPrimary}
					/>
				</Field>

				{#if uploadError}
					<StatusBanner tone="error">{uploadError}</StatusBanner>
				{/if}

				<div class="actions">
					<Button
						type="submit"
						disabled={!preview.file || preview.loading}
						busy={uploading}
					>
						{uploading ? dict.saving : dict.save}
					</Button>
					<Button variant="secondary" href={listHref}>{dict.back}</Button>
				</div>
			</form>

			<div class="panel portal-panel stack">
				<h2>{dict.primary}</h2>
				<ArtifactImage image={entry.image} title={entry.title} {locale} />
				{#if entry.image?.license}
					<p><bdi>{entry.image.license}</bdi></p>
				{/if}
			</div>
		</div>
	{/if}
</PortalPage>
