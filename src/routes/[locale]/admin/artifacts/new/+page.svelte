<script lang="ts">
	import { ArtifactEditor } from '#lib/components/portal/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<ArtifactEditor locale={data.locale} />
