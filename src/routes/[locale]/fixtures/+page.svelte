<script lang="ts">
	import { goto } from '$app/navigation';
	import { isMockMode, type Scenario } from '#lib/api';
	import { Button } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { identifyStore } from '#lib/stores';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	const scenarios: readonly Scenario[] = [
		'matched',
		'uncertain',
		'no-match',
		'server-error',
		'offline',
		'timeout',
		'empty-gallery'
	];

	async function selectScenario(scenario: Scenario) {
		identifyStore.setScenario(scenario);
		await goto(appPath(`/${locale}${scenario === 'empty-gallery' ? '/gallery' : ''}`));
	}
</script>

{#if !isMockMode}
	<section class="narrow stack panel">
		<h1>{dict.notFoundHeading}</h1>
		<div class="actions">
			<Button href={appPath(`/${locale}`)}>{dict.startWithPhoto}</Button>
		</div>
	</section>
{:else}
	<section class="narrow stack">
		<p class="eyebrow">{dict.devDemoEyebrow}</p>
		<h1>{dict.fixturesHeading}</h1>
		<p class="lead">{dict.fixturesLead}</p>

		<div class="fixtures-grid">
			{#each scenarios as scenario (scenario)}
				<Button
					variant={identifyStore.scenario === scenario ? 'primary' : 'secondary'}
					aria-pressed={identifyStore.scenario === scenario ? 'true' : 'false'}
					onclick={() => void selectScenario(scenario)}
				>
					{scenario}
				</Button>
			{/each}
		</div>
	</section>
{/if}

<style>
	.fixtures-grid {
		display: flex;
		flex-direction: column;
		gap: var(--ks-space-3);
	}
</style>
