import { isMockMode } from '#lib/api';

const FAVORITES_KEY = `kemsight:favorites:${isMockMode ? 'demo' : 'live'}`;

function readStoredFavorites(): string[] {
	if (typeof window === 'undefined') return [];
	try {
		const raw = window.localStorage.getItem(FAVORITES_KEY);
		if (!raw) return [];
		const parsed: unknown = JSON.parse(raw);
		return Array.isArray(parsed) ? parsed.filter((id): id is string => typeof id === 'string') : [];
	} catch {
		return [];
	}
}

class FavoritesStore {
	ids = $state<string[]>(readStoredFavorites());
	error = $state<boolean>(false);
	private listening = false;

	constructor() {
		this.attachStorageListener();
	}

	private attachStorageListener(): void {
		if (this.listening || typeof window === 'undefined') return;
		this.listening = true;
		window.addEventListener('storage', (event) => {
			if (event.key === FAVORITES_KEY || event.key === null) {
				this.ids = readStoredFavorites();
			}
		});
	}

	private persist(next: string[]): void {
		this.ids = next;
		if (typeof window === 'undefined') return;
		try {
			window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(next));
			this.error = false;
		} catch {
			this.error = true;
		}
	}

	has(id: string): boolean {
		return this.ids.includes(id);
	}

	toggle(id: string): void {
		const next = this.ids.includes(id)
			? this.ids.filter((item) => item !== id)
			: [...this.ids, id];
		this.persist(next);
	}

	add(id: string): void {
		if (!this.ids.includes(id)) {
			this.persist([...this.ids, id]);
		}
	}

	remove(id: string): void {
		if (this.ids.includes(id)) {
			this.persist(this.ids.filter((item) => item !== id));
		}
	}

	clear(): void {
		this.persist([]);
	}
}

export const favoritesStore = new FavoritesStore();
