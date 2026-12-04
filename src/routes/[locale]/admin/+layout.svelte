<script lang="ts">
	import { browser } from '$app/env';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import '#lib/components/portal/portal.css';
	import { isMockMode } from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { Button, StatusBanner } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';
	import type { LayoutProps } from './$types';

	let { data, children }: LayoutProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));

	let relativePath = $derived.by(() => {
		const pathname = page.url.pathname;
		const homeRoot = appPath(`/${locale}`);
		if (homeRoot !== `/${locale}`) {
			const prefix = homeRoot.slice(0, -`/${locale}`.length);
			if (pathname.startsWith(prefix)) {
				return pathname.slice(prefix.length) || '/';
			}
		}
		return pathname;
	});

	let isOverview = $derived(
		relativePath === `/${locale}/admin` || relativePath === `/${locale}/admin/`
	);
	let isArtifacts = $derived(relativePath.startsWith(`/${locale}/admin/artifacts`));

	let loginRedirectHref = $derived(
		`${appPath(`/${locale}/guest`)}?auth=login&redirect=${encodeURIComponent(
			`${relativePath}${page.url.search}`
		)}`
	);

	$effect(() => {
		if (!browser) return;
		if (!isMockMode && !sessionStore.isAuthenticated) {
			void goto(loginRedirectHref, { replaceState: true });
		}
	});
</script>

{#if isMockMode && !sessionStore.isAdmin}
	<PortalPage title={dict.denied} lead={dict.demoAdminNote}>
		<div>
			<Button onclick={() => sessionStore.demoAdmin()}>{dict.demoAdmin}</Button>
		</div>
	</PortalPage>
{:else if !sessionStore.isAuthenticated}
	<PortalPage title={dict.denied}>
		<div class="panel portal-panel stack">
			<StatusBanner tone="info">{dict.signInRequired}</StatusBanner>
			<div>
				<Button href={loginRedirectHref}>{dict.login}</Button>
			</div>
		</div>
	</PortalPage>
{:else if !sessionStore.isAdmin}
	<PortalPage title={dict.denied} lead={dict.deniedDescription}>
		<div>
			<Button variant="secondary" onclick={() => void sessionStore.logout()}>
				{dict.signOut}
			</Button>
		</div>
	</PortalPage>
{:else}
	<div class="ks-admin-shell stack">
		<nav class="ks-admin-nav actions" aria-label={dict.admin}>
			<a
				href={appPath(`/${locale}/admin`)}
				class:is-active={isOverview}
				aria-current={isOverview ? 'page' : undefined}
			>
				{dict.admin}
			</a>
			<a
				href={appPath(`/${locale}/admin/artifacts`)}
				class:is-active={isArtifacts}
				aria-current={isArtifacts ? 'page' : undefined}
			>
				{dict.adminArtifacts}
			</a>
			<a href={appPath(`/${locale}/profile`)}>{dict.profile}</a>
		</nav>

		{@render children()}
	</div>
{/if}

<style>
	.ks-admin-shell {
		max-inline-size: 65rem;
		margin-inline: auto;
	}

	.ks-admin-nav {
		padding-block-end: var(--ks-space-3);
		border-block-end: 1px solid var(--ks-line);
	}

	.ks-admin-nav a {
		display: inline-flex;
		align-items: center;
		min-block-size: 44px;
		padding-inline: var(--ks-space-3);
		border-radius: var(--ks-radius-sm);
		color: var(--ks-primary);
		font-weight: 600;
		text-decoration: none;
		border: 1px solid transparent;
	}

	.ks-admin-nav a:hover {
		background: var(--ks-sand);
	}

	.ks-admin-nav a.is-active {
		background: var(--ks-surface);
		border-color: var(--ks-gold);
		color: var(--ks-ink);
	}
</style>
