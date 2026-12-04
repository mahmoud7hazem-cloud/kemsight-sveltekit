<script lang="ts">
	import ArtifactDetailView from '#lib/components/collection/ArtifactDetailView.svelte';
	import type { PageProps } from './$types';

	let { data, params }: PageProps = $props();
</script>

<ArtifactDetailView artifactId={params.artifactId ?? ''} locale={data.locale} />
