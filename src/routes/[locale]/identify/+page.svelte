<script lang="ts">
	import IdentifyWorkflow from '#lib/components/identify/IdentifyWorkflow.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<IdentifyWorkflow locale={data.locale} />
