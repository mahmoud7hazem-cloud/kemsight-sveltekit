import type {
	AdminStats,
	ArtifactDetail,
	ArtifactDraft,
	AuthSession,
	ChatMessage,
	ChatProvider,
	ImageUploadInput,
	Locale,
	PaginatedArtifacts,
	RecognitionHistoryEntry,
	RecognitionPhase,
	RecognitionResult,
	UserProfile
} from './types';

export interface ListArtifactsInput {
	locale: Locale;
	query?: string;
	page: number;
	pageSize: number;
	period?: string;
	isAbroad?: boolean;
}

export interface IdentifyArtifactInput {
	image: Blob;
	filename: string;
	locale: Locale;
}

export interface IdentifyArtifactOptions {
	signal?: AbortSignal;
	onPhase?: (phase: RecognitionPhase) => void;
	idempotencyKey?: string;
}

export interface KemSightClient {
	artifacts: {
		list(input: ListArtifactsInput, signal?: AbortSignal): Promise<PaginatedArtifacts>;
		getById(id: string, locale: Locale, signal?: AbortSignal): Promise<ArtifactDetail>;
		create(draft: ArtifactDraft, session: AuthSession, signal?: AbortSignal): Promise<ArtifactDetail>;
		update(
			id: string,
			draft: ArtifactDraft,
			session: AuthSession,
			signal?: AbortSignal
		): Promise<ArtifactDetail>;
		remove(id: string, session: AuthSession, signal?: AbortSignal): Promise<void>;
		uploadImage(
			id: string,
			input: ImageUploadInput,
			session: AuthSession,
			signal?: AbortSignal
		): Promise<ArtifactDetail>;
	};
	recognition: {
		identify(
			input: IdentifyArtifactInput,
			options?: IdentifyArtifactOptions
		): Promise<RecognitionResult>;
		getHistory(
			session?: AuthSession | null,
			signal?: AbortSignal
		): Promise<RecognitionHistoryEntry[]>;
	};
	auth: {
		login(input: { email: string; password: string }, signal?: AbortSignal): Promise<AuthSession>;
		register(
			input: { email: string; password: string; full_name: string },
			signal?: AbortSignal
		): Promise<void>;
		me(session: AuthSession, signal?: AbortSignal): Promise<UserProfile>;
		logout(session?: AuthSession | null, signal?: AbortSignal): Promise<void>;
	};
	admin: {
		getStats(session: AuthSession, signal?: AbortSignal): Promise<AdminStats>;
	};
	chat: {
		sendMessage(
			input: { provider: ChatProvider; locale: Locale; messages: ChatMessage[] },
			signal?: AbortSignal
		): Promise<{ reply: string; sources?: { title: string; url?: string }[] }>;
	};
}
