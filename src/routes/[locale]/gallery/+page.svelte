<script lang="ts">
	import CollectionBrowser from '#lib/components/collection/CollectionBrowser.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<CollectionBrowser locale={data.locale} mode="gallery" />
