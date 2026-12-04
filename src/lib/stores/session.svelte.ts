import {
	api,
	demoAdminSession,
	isMockMode,
	type AuthSession,
	type UserProfile
} from '#lib/api';

class SessionStore {
	session = $state<AuthSession | null>(null);
	profile = $state<UserProfile | null>(null);

	get isAuthenticated(): boolean {
		return this.session !== null;
	}

	get isAdmin(): boolean {
		return this.session?.role === 'admin';
	}

	async login(input: { email: string; password: string }, signal?: AbortSignal): Promise<AuthSession> {
		const next = await api.auth.login(input, signal);
		this.session = next;
		this.profile = next.profile ?? null;
		return next;
	}

	async register(
		input: { email: string; password: string; full_name: string },
		signal?: AbortSignal
	): Promise<void> {
		await api.auth.register(input, signal);
	}

	async fetchProfile(signal?: AbortSignal): Promise<UserProfile | null> {
		if (!this.session) return null;
		const loaded = await api.auth.me(this.session, signal);
		this.profile = loaded;
		return loaded;
	}

	async logout(): Promise<void> {
		const current = this.session;
		this.session = null;
		this.profile = null;
		await api.auth.logout(current);
	}

	demoAdmin(): AuthSession {
		if (!isMockMode) {
			throw new Error('Demo admin session is only available in mock mode.');
		}
		const admin = demoAdminSession();
		this.session = admin;
		this.profile = admin.profile ?? null;
		return admin;
	}

	setSession(next: AuthSession | null): void {
		this.session = next;
		this.profile = next?.profile ?? null;
	}
}

export const sessionStore = new SessionStore();
