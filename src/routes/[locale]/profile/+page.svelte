<script lang="ts">
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import '#lib/components/portal/portal.css';
	import { api, ServiceError, type UserProfile } from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { Button, Skeleton, StatusBanner } from '#lib/components/ui';
	import { formatDate, formatNumber, getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	let account = $state<UserProfile | null>(null);
	let loading = $state(false);
	let errorText = $state<string | null>(null);
	let reloadTick = $state(0);

	$effect(() => {
		reloadTick;
		const session = sessionStore.session;

		if (!session) {
			account = null;
			loading = false;
			errorText = null;
			if (browser) {
				const target = `${appPath(`/${locale}/guest`)}?auth=login&redirect=${encodeURIComponent(`/${locale}/profile`)}`;
				void goto(target, { replaceState: true });
			}
			return;
		}

		const controller = new AbortController();
		loading = true;
		errorText = null;

		void api.auth
			.me(session, controller.signal)
			.then((profile) => {
				if (controller.signal.aborted) return;
				account = profile;
				sessionStore.profile = profile;
			})
			.catch((failure) => {
				if (controller.signal.aborted) return;
				const isNotFound = failure instanceof ServiceError && failure.code === 'NOT_FOUND';
				errorText = isNotFound ? dict.pendingProfile : dict.unavailable;
			})
			.finally(() => {
				if (!controller.signal.aborted) {
					loading = false;
				}
			});

		return () => controller.abort();
	});

	async function handleSignOut() {
		await sessionStore.logout();
		await goto(appPath(`/${locale}/guest`), { replaceState: true });
	}
</script>

<PortalPage title={dict.profile}>
	{#if !sessionStore.isAuthenticated}
		<div class="panel portal-panel stack">
			<StatusBanner tone="info">{dict.signInRequired}</StatusBanner>
			<div class="actions">
				<Button
					href={`${appPath(`/${locale}/guest`)}?auth=login&redirect=${encodeURIComponent(`/${locale}/profile`)}`}
				>
					{dict.login}
				</Button>
			</div>
		</div>
	{:else}
		<div class="panel portal-panel stack">
			{#if loading}
				<p class="muted">{dict.loading}</p>
				<Skeleton count={5} />
			{:else if errorText}
				<StatusBanner tone="error">{errorText}</StatusBanner>
				<div>
					<Button variant="secondary" onclick={() => { reloadTick += 1; }}>
						{dict.tryAgain}
					</Button>
				</div>
			{:else if account}
				<dl class="portal-fact-list">
					<div>
						<dt>{dict.name}</dt>
						<dd><bdi>{account.full_name}</bdi></dd>
					</div>
					<div>
						<dt>{dict.email}</dt>
						<dd><bdi>{account.email}</bdi></dd>
					</div>
					<div>
						<dt>{dict.role}</dt>
						<dd>
							<bdi>
								{account.role === 'admin'
									? dict.administrator
									: account.role === 'user'
										? dict.user
										: account.role}
							</bdi>
						</dd>
					</div>
					<div>
						<dt>{dict.points}</dt>
						<dd>
							{account.points == null ? dict.unknown : formatNumber(locale, account.points)}
						</dd>
					</div>
					<div>
						<dt>{dict.joined}</dt>
						<dd>
							{account.created_at
								? formatDate(locale, account.created_at, { dateStyle: 'long' })
								: dict.unknown}
						</dd>
					</div>
				</dl>
			{/if}

			<div class="actions">
				<Button href={appPath(`/${locale}/favorites`)}>{dict.favorites}</Button>
				{#if sessionStore.isAdmin || account?.role === 'admin'}
					<Button variant="secondary" href={appPath(`/${locale}/admin`)}>{dict.admin}</Button>
				{/if}
				<Button variant="secondary" onclick={handleSignOut}>{dict.signOut}</Button>
			</div>
		</div>
	{/if}
</PortalPage>
