import {
	getScenario as getApiScenario,
	setScenario as setApiScenario,
	type RecognitionResult,
	type Scenario
} from '#lib/api';

class IdentifyStore {
	photo = $state<File | null>(null);
	previewUrl = $state<string>('');
	result = $state<RecognitionResult | null>(null);
	scenario = $state<Scenario>(getApiScenario());
	resetCount = $state(0);

	private revokeCurrentPreview(): void {
		if (this.previewUrl && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
			URL.revokeObjectURL(this.previewUrl);
		}
		this.previewUrl = '';
	}

	setPhoto(file: File | null): void {
		this.revokeCurrentPreview();
		this.photo = file;
		if (file && typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function') {
			this.previewUrl = URL.createObjectURL(file);
		}
	}

	clearPhoto(): void {
		this.revokeCurrentPreview();
		this.photo = null;
		this.result = null;
	}

	reset(): void {
		this.clearPhoto();
		this.resetCount += 1;
	}

	setResult(next: RecognitionResult | null): void {
		this.result = next;
	}

	setScenario(next: Scenario): void {
		this.scenario = next;
		setApiScenario(next);
	}
}

export const identifyStore = new IdentifyStore();
