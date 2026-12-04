<script lang="ts">
	import { PreviewFileState } from '#lib/components/portal/index.ts';
	import { PortalPage } from '#lib/components/layout';
	import { Button, Field, StatusBanner } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	const preview = new PreviewFileState();
	let stage = $state<'ready' | 'loading' | 'result'>('ready');
	let timerId: number | undefined;

	$effect(() => {
		return () => {
			if (timerId !== undefined) window.clearTimeout(timerId);
			preview.destroy();
		};
	});

	function handleFileChange(event: Event) {
		const input = event.currentTarget as HTMLInputElement;
		stage = 'ready';
		void preview.choose(input.files?.[0]);
	}

	function runPreview() {
		if (!preview.file || preview.loading || stage === 'loading') return;
		stage = 'loading';
		if (timerId !== undefined) window.clearTimeout(timerId);
		timerId = window.setTimeout(() => {
			stage = 'result';
			timerId = undefined;
		}, 250);
	}
</script>

<PortalPage title={dict.hieroglyphs} label={dict.phase2} lead={dict.glyphLead}>
	<div class="portal-two">
		<div class="panel portal-panel stack">
			<p>{dict.glyphPreview}</p>

			<Field
				label={dict.chooseImage}
				forId="hieroglyph-image-input"
				hint={dict.imageHelp}
				hintId="glyph-size"
			>
				<input
					id="hieroglyph-image-input"
					type="file"
					name="image"
					accept="image/jpeg,image/png,image/webp"
					aria-describedby="glyph-size"
					disabled={stage === 'loading'}
					onchange={handleFileChange}
				/>
			</Field>

			{#if preview.invalid}
				<StatusBanner tone="error">{dict.badImage}</StatusBanner>
			{/if}

			{#if preview.url}
				<img class="portal-media" src={preview.url} alt={dict.imagePreview} />
			{/if}

			<div>
				<Button
					type="button"
					disabled={!preview.file || preview.loading}
					busy={stage === 'loading'}
					onclick={runPreview}
				>
					{stage === 'loading' ? dict.processing : dict.runPreview}
				</Button>
			</div>
		</div>

		{#if stage === 'result'}
			<div class="panel portal-panel stack" aria-live="polite">
				<p class="portal-glyph" aria-hidden="true">{String.fromCodePoint(0x1313f)}</p>
				<dl class="portal-fact-list">
					<div>
						<dt>{dict.gardiner}</dt>
						<dd><bdi>G1</bdi></dd>
					</div>
					<div>
						<dt>{dict.unicode}</dt>
						<dd><bdi>U+1313F</bdi></dd>
					</div>
					<div>
						<dt>{dict.phonetic}</dt>
						<dd><bdi>ꜣ</bdi></dd>
					</div>
					<div>
						<dt>{dict.meaning}</dt>
						<dd>{dict.vulture}</dd>
					</div>
				</dl>
				<div>
					<a href="https://www.unicode.org/charts/PDF/U13000.pdf" target="_blank" rel="noreferrer">
						{dict.source} · Unicode
					</a>
				</div>
			</div>
		{/if}
	</div>
</PortalPage>
