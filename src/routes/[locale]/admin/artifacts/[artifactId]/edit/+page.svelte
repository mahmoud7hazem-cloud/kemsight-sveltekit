<script lang="ts">
	import { page } from '$app/state';
	import { ArtifactEditor } from '#lib/components/portal/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let artifactId = $derived(page.params.artifactId ?? '');
</script>

<ArtifactEditor locale={data.locale} {artifactId} />
