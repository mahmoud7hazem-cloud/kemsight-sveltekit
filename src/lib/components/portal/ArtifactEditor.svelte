<script lang="ts">
	import { goto } from '$app/navigation';
	import {
		api,
		catalogChange,
		isMockMode,
		seededDraft,
		ServiceError,
		type ArtifactDraft,
		type Locale
	} from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { Button, Field, Skeleton, StatusBanner } from '#lib/components/ui';
	import { getDictionary, translateError } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';

	interface Props {
		locale: Locale;
		artifactId?: string;
	}

	let { locale, artifactId }: Props = $props();

	let dict = $derived(getDictionary(locale));
	let isCreate = $derived(!artifactId);
	let title = $derived(isCreate ? dict.newArtifact : dict.editArtifact);
	let listHref = $derived(appPath(`/${locale}/admin/artifacts`));

	let classLabel = $state('');
	let nameEn = $state('');
	let nameAr = $state('');
	let descriptionEn = $state('');
	let descriptionAr = $state('');
	let historicalPeriod = $state('');
	let currentLocation = $state('');
	let isAbroad = $state(false);

	let loading = $state(false);
	let missing = $state(false);
	let loadError = $state<string | null>(null);
	let saving = $state(false);
	let saveError = $state<string | null>(null);
	let reloadTick = $state(0);

	$effect(() => {
		reloadTick;
		saveError = null;
		missing = false;
		loadError = null;

		if (!artifactId) {
			classLabel = '';
			nameEn = '';
			nameAr = '';
			descriptionEn = '';
			descriptionAr = '';
			historicalPeriod = '';
			currentLocation = '';
			isAbroad = false;
			loading = false;
			return;
		}

		const existingChange = isMockMode ? catalogChange(artifactId) : undefined;
		if (existingChange === null) {
			missing = true;
			loading = false;
			return;
		}
		const seed = isMockMode ? (existingChange?.draft ?? seededDraft(artifactId)) : undefined;
		if (seed) {
			classLabel = seed.class_label;
			nameEn = seed.name_en;
			nameAr = seed.name_ar;
			descriptionEn = seed.description_en;
			descriptionAr = seed.description_ar;
			historicalPeriod = seed.historical_period;
			currentLocation = seed.current_location;
			isAbroad = seed.is_abroad;
			loading = false;
			return;
		}

		const controller = new AbortController();
		loading = true;

		void Promise.all([
			api.artifacts.getById(artifactId, 'en', controller.signal),
			api.artifacts.getById(artifactId, 'ar', controller.signal)
		])
			.then(([enItem, arItem]) => {
				if (controller.signal.aborted) return;
				const locationFact = enItem.facts.find((fact) => fact.id === 'location')?.value ?? '';
				classLabel = artifactId;
				nameEn = enItem.title;
				nameAr = arItem.title;
				descriptionEn = enItem.description ?? '';
				descriptionAr = arItem.description ?? '';
				historicalPeriod = enItem.historicalPeriod ?? '';
				currentLocation = locationFact;
				isAbroad = Boolean(enItem.isAbroad);
			})
			.catch((failure) => {
				if (controller.signal.aborted) return;
				if (failure instanceof ServiceError && failure.code === 'NOT_FOUND') {
					missing = true;
				} else {
					const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
					loadError = translateError(code, locale);
				}
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					loading = false;
				}
			});

		return () => controller.abort();
	});

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (saving) return;

		const session = sessionStore.session;
		if (!session) return;

		const draft: ArtifactDraft = {
			class_label: classLabel.trim(),
			name_en: nameEn.trim(),
			name_ar: nameAr.trim(),
			description_en: descriptionEn.trim(),
			description_ar: descriptionAr.trim(),
			historical_period: historicalPeriod.trim(),
			current_location: currentLocation.trim(),
			is_abroad: isAbroad
		};

		if (!draft.class_label || !draft.name_en || !draft.name_ar) {
			saveError = dict.invalidFields;
			return;
		}

		saving = true;
		saveError = null;

		try {
			if (artifactId) {
				await api.artifacts.update(artifactId, draft, session);
			} else {
				await api.artifacts.create(draft, session);
			}
			await goto(listHref);
		} catch (failure) {
			const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
			saveError = translateError(code, locale);
		} finally {
			saving = false;
		}
	}
</script>

<PortalPage {title} lead={isMockMode ? dict.demoAdminNote : undefined}>
	{#if loading}
		<div class="panel portal-panel stack">
			<Skeleton count={6} />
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
	{:else}
		<form class="panel portal-panel portal-form" method="post" onsubmit={handleSubmit}>
			<Field label={dict.classLabel} forId="artifact-class-label" required>
				<input
					id="artifact-class-label"
					name="class_label"
					maxlength="200"
					dir="auto"
					required
					bind:value={classLabel}
				/>
			</Field>

			<div class="portal-two">
				<Field label={dict.englishName} forId="artifact-name-en" required>
					<input
						id="artifact-name-en"
						name="name_en"
						maxlength="200"
						dir="ltr"
						required
						bind:value={nameEn}
					/>
				</Field>

				<Field label={dict.arabicName} forId="artifact-name-ar" required>
					<input
						id="artifact-name-ar"
						name="name_ar"
						maxlength="200"
						dir="rtl"
						required
						bind:value={nameAr}
					/>
				</Field>
			</div>

			<Field label={dict.englishDesc} forId="artifact-desc-en">
				<textarea
					id="artifact-desc-en"
					name="description_en"
					maxlength="10000"
					dir="ltr"
					bind:value={descriptionEn}
				></textarea>
			</Field>

			<Field label={dict.arabicDesc} forId="artifact-desc-ar">
				<textarea
					id="artifact-desc-ar"
					name="description_ar"
					maxlength="10000"
					dir="rtl"
					bind:value={descriptionAr}
				></textarea>
			</Field>

			<div class="portal-two">
				<Field label={dict.period} forId="artifact-period">
					<input
						id="artifact-period"
						name="historical_period"
						maxlength="200"
						dir="auto"
						bind:value={historicalPeriod}
					/>
				</Field>

				<Field label={dict.location} forId="artifact-location">
					<input
						id="artifact-location"
						name="current_location"
						maxlength="200"
						dir="auto"
						bind:value={currentLocation}
					/>
				</Field>
			</div>

			<Field label={dict.abroad} forId="artifact-is-abroad" checkbox>
				<input
					id="artifact-is-abroad"
					name="is_abroad"
					type="checkbox"
					bind:checked={isAbroad}
				/>
			</Field>

			{#if saveError}
				<StatusBanner tone="error">{saveError}</StatusBanner>
			{/if}

			<div class="actions">
				<Button type="submit" busy={saving}>
					{saving ? dict.saving : dict.save}
				</Button>
				<Button variant="secondary" href={listHref}>{dict.cancel}</Button>
			</div>
		</form>
	{/if}
</PortalPage>
