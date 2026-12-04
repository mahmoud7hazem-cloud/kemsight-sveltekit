<script lang="ts">
	import { InfoPage } from '#lib/components/portal/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<InfoPage page="contact" locale={data.locale} />
