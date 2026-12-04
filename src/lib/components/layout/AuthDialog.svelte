<script lang="ts">
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import { ServiceError, type Locale } from '#lib/api';
	import { Button, Dialog, Field, StatusBanner } from '#lib/components/ui';
	import { getDictionary } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import { sessionStore } from '#lib/stores';

	interface Props {
		locale: Locale;
	}

	let { locale }: Props = $props();

	const AUTH_PROMPT_KEY = 'kemsight.authPromptSeen';

	let dict = $derived(getDictionary(locale));
	let modeParam = $derived(page.url.searchParams.get('auth'));
	let autoPrompt = $state(false);
	let mode = $derived<'login' | 'register' | null>(
		modeParam === 'register'
			? 'register'
			: modeParam === 'login'
				? 'login'
				: autoPrompt && !sessionStore.session
					? 'login'
					: null
	);
	let open = $derived(mode !== null);

	function markPromptSeen() {
		autoPrompt = false;
		if (typeof window === 'undefined') return;
		try {
			window.sessionStorage.setItem(AUTH_PROMPT_KEY, '1');
		} catch {
			// Ignore sessionStorage restrictions.
		}
	}

	$effect(() => {
		if (typeof window === 'undefined') return;
		if (sessionStore.session || modeParam || page.url.pathname.endsWith('/guest')) return;
		try {
			if (window.sessionStorage.getItem(AUTH_PROMPT_KEY) !== '1') {
				autoPrompt = true;
			}
		} catch {
			autoPrompt = true;
		}
	});

	let fullName = $state('');
	let email = $state('');
	let password = $state('');
	let showPassword = $state(false);
	let busy = $state(false);
	let registeredBanner = $state(false);
	let errorKey = $state<'invalidCredentials' | 'duplicate' | 'invalidFields' | 'unavailable' | null>(
		null
	);
	let abortController: AbortController | null = null;

	$effect(() => {
		// Reset form errors when switching between login & register modes.
		mode;
		errorKey = null;
		password = '';
		if (mode === 'register') registeredBanner = false;
	});

	function buildAuthUrl(nextMode?: 'login' | 'register'): string {
		const params = new URLSearchParams(page.url.search);
		if (nextMode) params.set('auth', nextMode);
		else params.delete('auth');
		const qs = params.toString();
		return `${page.url.pathname}${qs ? `?${qs}` : ''}`;
	}

	function dismiss() {
		abortController?.abort();
		abortController = null;
		busy = false;
		markPromptSeen();
		if (modeParam) {
			void goto(buildAuthUrl(undefined), { replace: true, reset: false });
		}
	}

	async function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		if (busy || !mode) return;
		errorKey = null;

		const cleanName = fullName.trim();
		const cleanEmail = email.trim();

		if (mode === 'register' && (!cleanName || password.length < 8)) {
			errorKey = 'invalidFields';
			return;
		}
		if (!cleanEmail || !password) {
			errorKey = 'invalidFields';
			return;
		}

		abortController?.abort();
		const controller = new AbortController();
		abortController = controller;
		busy = true;

		try {
			if (mode === 'register') {
				await sessionStore.register(
					{ full_name: cleanName, email: cleanEmail, password },
					controller.signal
				);
				if (controller.signal.aborted) return;
				registeredBanner = true;
				await goto(buildAuthUrl('login'), { replace: true, reset: false });
			} else {
				await sessionStore.login({ email: cleanEmail, password }, controller.signal);
				if (controller.signal.aborted) return;
				markPromptSeen();
				const redirectParam = page.url.searchParams.get('redirect');
				const safeRedirect =
					redirectParam && /^\/(en|ar)\/(profile|admin)(?:[/?]|$)/.test(redirectParam)
						? appPath(redirectParam.replace(/^\/(en|ar)/, `/${locale}`))
						: appPath(`/${locale}/profile`);
				await goto(safeRedirect, { replace: true });
			}
		} catch (failure) {
			if (controller.signal.aborted) return;
			const code = failure instanceof ServiceError ? failure.code : null;
			errorKey =
				code === 'UNAUTHORIZED'
					? 'invalidCredentials'
					: code === 'CONFLICT'
						? 'duplicate'
						: code === 'VALIDATION'
							? 'invalidFields'
							: 'unavailable';
		} finally {
			if (!controller.signal.aborted) {
				busy = false;
			}
		}
	}

	async function continueAsGuest() {
		markPromptSeen();
		await sessionStore.logout();
		await goto(appPath(`/${locale}/guest`), { replace: true });
	}
</script>

{#if open && mode}
	<Dialog
		open={true}
		title={dict[mode]}
		closeLabel={dict.closeSignIn}
		onClose={dismiss}
		class="ks-auth-dialog"
	>
		<div class="stack">
			{#if mode === 'login' && registeredBanner}
				<StatusBanner tone="success">{dict.signupSuccess}</StatusBanner>
			{/if}

			<form class="ks-auth-form" method="post" onsubmit={handleSubmit}>
				{#if mode === 'register'}
					<Field label={dict.name} forId="auth-full-name" required>
						<input
							id="auth-full-name"
							name="full_name"
							type="text"
							autocomplete="name"
							required
							maxlength="100"
							dir="auto"
							bind:value={fullName}
						/>
					</Field>
				{/if}

				<Field label={dict.email} forId="auth-email" required>
					<input
						id="auth-email"
						name="email"
						type="email"
						autocomplete="username"
						required
						maxlength="254"
						dir="ltr"
						bind:value={email}
					/>
				</Field>

				<Field
					label={dict.password}
					forId="auth-password"
					hint={mode === 'register' ? dict.passwordLength : undefined}
					hintId={mode === 'register' ? 'auth-password-help' : undefined}
					required
				>
					<input
						id="auth-password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						autocomplete={mode === 'register' ? 'new-password' : 'current-password'}
						minlength={mode === 'register' ? 8 : undefined}
						aria-describedby={mode === 'register' ? 'auth-password-help' : undefined}
						required
						dir="ltr"
						bind:value={password}
					/>
				</Field>

				<div>
					<Button
						type="button"
						variant="secondary"
						size="sm"
						aria-pressed={showPassword}
						onclick={() => {
							showPassword = !showPassword;
						}}
					>
						{showPassword ? dict.hidePassword : dict.showPassword}
					</Button>
				</div>

				{#if errorKey}
					<StatusBanner tone="error">{dict[errorKey]}</StatusBanner>
				{/if}

				<div class="actions">
					<Button type="submit" {busy}>
						{busy ? dict.loading : dict[mode]}
					</Button>
					<a
						class="ks-auth-switch"
						href={buildAuthUrl(mode === 'register' ? 'login' : 'register')}
						data-sveltekit-replacestate
					>
						{dict[mode === 'register' ? 'login' : 'register']}
					</a>
				</div>
			</form>

			<div class="ks-auth-guest">
				<Button variant="secondary" onclick={continueAsGuest}>
					{dict.continueAsGuest}
				</Button>
			</div>
		</div>
	</Dialog>
{/if}

<style>
	.ks-auth-form {
		display: grid;
		gap: var(--ks-space-4);
	}

	.ks-auth-switch {
		display: inline-flex;
		align-items: center;
		min-block-size: 48px;
		padding-inline: var(--ks-space-2);
		color: var(--ks-primary);
		font-weight: 600;
	}

	.ks-auth-guest {
		border-block-start: 1px solid var(--ks-line);
		padding-block-start: var(--ks-space-4);
		display: grid;
	}
</style>
