<script lang="ts">
	import '#lib/components/portal/portal.css';
	import { api, type ArtifactDetail } from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { ArtifactImage, Button, EmptyState, Skeleton, StatusBanner } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { favoritesStore } from '#lib/stores';
	import type { PageProps } from './$types';

	interface FavoriteCardState {
		status: 'loading' | 'loaded' | 'error';
		artifact?: ArtifactDetail;
	}

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	let entries = $state<Record<string, FavoriteCardState>>({});
	let reloadTick = $state(0);

	$effect(() => {
		reloadTick;
		const currentLocale = locale;
		const ids = [...favoritesStore.ids];

		if (ids.length === 0) {
			entries = {};
			return;
		}

		const controller = new AbortController();
		const nextState: Record<string, FavoriteCardState> = {};
		for (const id of ids) {
			nextState[id] = { status: 'loading' };
		}
		entries = nextState;

		for (const id of ids) {
			void api.artifacts
				.getById(id, currentLocale, controller.signal)
				.then((artifact) => {
					if (controller.signal.aborted) return;
					entries = { ...entries, [id]: { status: 'loaded', artifact } };
				})
				.catch(() => {
					if (controller.signal.aborted) return;
					entries = { ...entries, [id]: { status: 'error' } };
				});
		}

		return () => controller.abort();
	});

	function retryItem(id: string) {
		entries = { ...entries, [id]: { status: 'loading' } };
		void api.artifacts
			.getById(id, locale)
			.then((artifact) => {
				entries = { ...entries, [id]: { status: 'loaded', artifact } };
			})
			.catch(() => {
				entries = { ...entries, [id]: { status: 'error' } };
			});
	}
</script>

<PortalPage title={dict.favorites} lead={dict.localFavorites}>
	{#if favoritesStore.error}
		<StatusBanner tone="error">{dict.unavailable}</StatusBanner>
	{/if}

	{#if favoritesStore.ids.length === 0}
		<EmptyState title={dict.emptyFavorites}>
			<Button href={appPath(`/${locale}/explore`)}>{dict.explore}</Button>
		</EmptyState>
	{:else}
		<div class="portal-cards-grid">
			{#each favoritesStore.ids as id (id)}
				{@const entry = entries[id] ?? { status: 'loading' }}
				<article class="portal-card">
					{#if entry.status === 'loaded' && entry.artifact}
						<ArtifactImage image={entry.artifact.image} title={entry.artifact.title} {locale} />
						<div class="portal-card-copy">
							<h2>
								<a href={appPath(`/${locale}/artifacts/${encodeURIComponent(id)}`)}>
									<bdi>{entry.artifact.title}</bdi>
								</a>
							</h2>
						</div>
					{:else if entry.status === 'error'}
						<StatusBanner tone="error">{dict.missingArtifact}</StatusBanner>
						<div>
							<Button variant="secondary" size="sm" onclick={() => retryItem(id)}>
								{dict.tryAgain}
							</Button>
						</div>
					{:else}
						<Skeleton variant="card" count={1} />
						<StatusBanner tone="info">{dict.loading}</StatusBanner>
					{/if}

					<div class="actions">
						<Button variant="secondary" size="sm" onclick={() => favoritesStore.remove(id)}>
							{dict.remove}
						</Button>
					</div>
				</article>
			{/each}
		</div>
	{/if}
</PortalPage>
