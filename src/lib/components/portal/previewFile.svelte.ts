import { validateImage } from './validateImage';

/** Stateful file validation & object-URL preview manager for portal upload forms. */
export class PreviewFileState {
	file = $state<File | null>(null);
	url = $state('');
	invalid = $state(false);
	loading = $state(false);
	private generation = 0;

	private revokeUrl(): void {
		if (this.url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
			URL.revokeObjectURL(this.url);
		}
		this.url = '';
	}

	async choose(input?: File | null): Promise<void> {
		const id = ++this.generation;
		this.invalid = false;
		this.file = null;
		this.revokeUrl();
		this.loading = Boolean(input);
		if (!input) return;

		try {
			const normalized = await validateImage(input);
			if (id !== this.generation) return;
			this.file = normalized;
			if (typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
				this.url = URL.createObjectURL(normalized);
			}
		} catch {
			if (id === this.generation) {
				this.invalid = true;
			}
		} finally {
			if (id === this.generation) {
				this.loading = false;
			}
		}
	}

	destroy(): void {
		this.generation += 1;
		this.revokeUrl();
	}
}
