import { z } from 'zod';

export type Locale = 'en' | 'ar';

export const localeSchema = z.enum(['en', 'ar']);

export const artifactImageSchema = z.object({
	url: z.string(),
	alt: z.string(),
	width: z.number().positive(),
	height: z.number().positive(),
	sourceUrl: z.string().optional(),
	license: z.string().optional()
});
export type ArtifactImage = z.infer<typeof artifactImageSchema>;

export const artifactSourceSchema = z.object({
	id: z.string(),
	title: z.string(),
	url: z.string().optional(),
	publisher: z.string().optional(),
	fixture: z.boolean()
});
export type ArtifactSource = z.infer<typeof artifactSourceSchema>;

export const artifactFactSchema = z.object({
	id: z.string(),
	label: z.string(),
	value: z.string().nullable(),
	sourceIds: z.array(z.string())
});
export type ArtifactFact = z.infer<typeof artifactFactSchema>;

export const artifactSummarySchema = z.object({
	id: z.string(),
	title: z.string(),
	image: artifactImageSchema.nullable(),
	fixture: z.boolean(),
	historicalPeriod: z.string().nullish(),
	isAbroad: z.boolean().nullish(),
	description: z.string().nullish()
});
export type ArtifactSummary = z.infer<typeof artifactSummarySchema>;

export const artifactDetailSchema = artifactSummarySchema.extend({
	summary: z.string().nullable(),
	images: z.array(artifactImageSchema).optional(),
	facts: z.array(artifactFactSchema),
	sources: z.array(artifactSourceSchema)
});
export type ArtifactDetail = z.infer<typeof artifactDetailSchema>;

export const recognitionCandidateSchema = z.object({
	artifact: artifactSummarySchema,
	reason: z.string().nullable()
});
export type RecognitionCandidate = z.infer<typeof recognitionCandidateSchema>;

export const recognitionOutcomeSchema = z.discriminatedUnion('kind', [
	z.object({
		kind: z.literal('matched'),
		candidate: recognitionCandidateSchema
	}),
	z.object({
		kind: z.literal('uncertain'),
		candidates: z.array(recognitionCandidateSchema).min(1).max(3)
	}),
	z.object({
		kind: z.literal('no-match'),
		suggestionCode: z.enum(['CLEARER_PHOTO', 'ONE_OBJECT', 'UNSUPPORTED_SUBJECT', 'UNKNOWN'])
	})
]);
export type RecognitionOutcome = z.infer<typeof recognitionOutcomeSchema>;

export const recognitionResultSchema = z.object({
	requestId: z.string(),
	fixture: z.boolean(),
	confidence: z.number().min(0).max(1).optional(),
	outcome: recognitionOutcomeSchema
});
export type RecognitionResult = z.infer<typeof recognitionResultSchema>;

export const paginatedArtifactsSchema = z.object({
	items: z.array(artifactSummarySchema),
	page: z.number().int().positive(),
	pageSize: z.number().int().positive(),
	total: z.number().int().nonnegative()
});
export type PaginatedArtifacts = z.infer<typeof paginatedArtifactsSchema>;

export const userProfileSchema = z.object({
	full_name: z.string(),
	email: z.string(),
	role: z.string(),
	points: z.number().nullish(),
	created_at: z.string().nullish()
});
export type UserProfile = z.infer<typeof userProfileSchema>;

export const authSessionSchema = z.object({
	key: z.string(),
	role: z.string(),
	token: z.string().optional(),
	profile: userProfileSchema.optional()
});
export type AuthSession = z.infer<typeof authSessionSchema>;

export const adminStatsSchema = z.object({
	total_artifacts: z.number().int().nonnegative().optional(),
	recognition_requests: z.number().int().nonnegative().optional(),
	successful_recognitions: z.number().int().nonnegative().optional(),
	unrecognized_requests: z.number().int().nonnegative().optional()
});
export type AdminStats = z.infer<typeof adminStatsSchema>;

export const artifactFields = [
	'class_label',
	'name_en',
	'name_ar',
	'description_en',
	'description_ar',
	'historical_period',
	'current_location'
] as const;

export const artifactDraftSchema = z.object({
	class_label: z.string().min(1),
	name_en: z.string().min(1),
	name_ar: z.string().min(1),
	description_en: z.string().default(''),
	description_ar: z.string().default(''),
	historical_period: z.string().default(''),
	current_location: z.string().default(''),
	is_abroad: z.boolean()
});
export type ArtifactDraft = z.infer<typeof artifactDraftSchema>;

export interface ImageUploadInput {
	file: Blob;
	filename?: string;
	sourceUrl?: string;
	license: string;
	primary: boolean;
}

export const chatProviderSchema = z.enum(['gemini', 'nvidia']);
export type ChatProvider = z.infer<typeof chatProviderSchema>;

export const chatMessageSchema = z.object({
	role: z.enum(['user', 'assistant']),
	content: z.string().min(1).max(12000),
	sources: z
		.array(
			z.object({
				title: z.string(),
				url: z.string().optional()
			})
		)
		.optional()
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

export type ErrorCode =
	| 'INVALID_IMAGE'
	| 'UNSUPPORTED_IMAGE'
	| 'IMAGE_TOO_LARGE'
	| 'NETWORK'
	| 'TIMEOUT'
	| 'RATE_LIMITED'
	| 'SERVICE_UNAVAILABLE'
	| 'NOT_FOUND'
	| 'BAD_RESPONSE'
	| 'CANCELED'
	| 'UNKNOWN'
	| 'UNAUTHORIZED'
	| 'FORBIDDEN'
	| 'CONFLICT'
	| 'VALIDATION';

export const errorCodeSchema = z.enum([
	'INVALID_IMAGE',
	'UNSUPPORTED_IMAGE',
	'IMAGE_TOO_LARGE',
	'NETWORK',
	'TIMEOUT',
	'RATE_LIMITED',
	'SERVICE_UNAVAILABLE',
	'NOT_FOUND',
	'BAD_RESPONSE',
	'CANCELED',
	'UNKNOWN',
	'UNAUTHORIZED',
	'FORBIDDEN',
	'CONFLICT',
	'VALIDATION'
]);

export class ServiceError extends Error {
	constructor(
		public readonly code: ErrorCode,
		public readonly retryable = false,
		public readonly retryAfterSeconds?: number,
		public readonly requestId?: string,
		public readonly field?: 'image'
	) {
		super(code);
		this.name = 'ServiceError';
	}
}

export type RecognitionPhase = 'uploading' | 'analyzing';

export type Scenario =
	| 'matched'
	| 'uncertain'
	| 'no-match'
	| 'server-error'
	| 'offline'
	| 'timeout'
	| 'empty-gallery';

export interface RecognitionHistoryEntry {
	result: RecognitionResult;
	time: number;
}

export function wait(ms: number, signal?: AbortSignal): Promise<void> {
	return new Promise<void>((resolve, reject) => {
		if (signal?.aborted) {
			reject(new ServiceError('CANCELED'));
			return;
		}
		const onAbort = () => {
			clearTimeout(timer);
			reject(new ServiceError('CANCELED'));
		};
		const timer = setTimeout(() => {
			signal?.removeEventListener('abort', onAbort);
			resolve();
		}, ms);
		signal?.addEventListener('abort', onAbort, { once: true });
	});
}
