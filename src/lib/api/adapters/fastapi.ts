import { z } from 'zod';
import {
	apiFetch,
	getApiBaseUrl,
	getPublicEnv,
	jsonBody,
	sanitizeUrl,
	type ApiFetchOptions
} from '../http';
import type { KemSightClient } from '../interfaces';
import {
	adminStatsSchema,
	artifactDetailSchema,
	paginatedArtifactsSchema,
	recognitionResultSchema,
	ServiceError,
	userProfileSchema,
	wait,
	type ArtifactDetail,
	type ArtifactSummary,
	type AuthSession,
	type Locale,
	type RecognitionResult
} from '../types';

export type RecognitionMode = 'sync' | 'async';

export interface FastApiClientConfig {
	baseUrl: string;
	recognitionMode: RecognitionMode;
	chatApiUrl: string;
	fetchImpl?: typeof fetch;
}

const optionalText = z.string().nullish();
const recordId = z.union([z.string().min(1), z.number().int()]).transform(String);

const imageRecordSchema = z.object({
	id: recordId.optional(),
	url: optionalText,
	image_url: optionalText,
	alt: optionalText,
	source_url: optionalText,
	license: optionalText,
	license_type: optionalText,
	is_primary: z.boolean().optional()
});

const sourceRecordSchema = z.object({
	id: recordId.optional(),
	title: z.string(),
	url: optionalText,
	publisher: optionalText
});

const summaryRecordSchema = z.object({
	id: recordId,
	name_en: optionalText,
	name_ar: optionalText,
	historical_period: optionalText,
	is_abroad: z.boolean().nullish(),
	primary_image_url: optionalText,
	description_en: optionalText,
	description_ar: optionalText
});

const artifactRecordSchema = summaryRecordSchema.extend({
	current_location: optionalText,
	images: z.array(imageRecordSchema).nullish(),
	sources: z.array(sourceRecordSchema).nullish()
});

const listResponseSchema = z.object({
	total: z.number().int().nonnegative(),
	page: z.number().int().positive(),
	items: z.array(summaryRecordSchema)
});

const searchResponseSchema = z.union([
	z.array(summaryRecordSchema),
	z.object({ items: z.array(summaryRecordSchema) }).transform((value) => value.items)
]);

const syncPredictionSchema = z.discriminatedUnion('recognized', [
	z.object({
		recognized: z.literal(true),
		confidence: z.number().min(0).max(1),
		artifact: summaryRecordSchema
	}),
	z.object({
		recognized: z.literal(false),
		confidence: z.number().min(0).max(1)
	})
]);

const asyncQueuedSchema = z.object({
	requestId: z.string(),
	status: z.literal('queued'),
	pollAfterMs: z.number()
});

const asyncPollSchema = z.discriminatedUnion('status', [
	z.object({
		status: z.enum(['queued', 'processing']),
		requestId: z.string(),
		pollAfterMs: z.number()
	}),
	z.object({
		status: z.literal('complete'),
		requestId: z.string(),
		result: recognitionResultSchema
	}),
	z.object({
		status: z.literal('failed'),
		requestId: z.string(),
		error: z.object({
			code: z.enum([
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
				'UNKNOWN'
			]),
			retryable: z.boolean(),
			retryAfterSeconds: z.number().optional()
		})
	})
]);

const tokenSchema = z.object({
	access_token: z.string().min(1),
	token_type: z.string(),
	role: z.string()
});

const chatReplySchema = z.object({
	reply: z.string().min(1),
	sources: z
		.array(
			z.object({
				title: z.string(),
				url: z.string().optional()
			})
		)
		.optional()
});

const historyResponseSchema = z.array(
	z.object({
		result: recognitionResultSchema,
		time: z.number()
	})
);

type SummaryRow = z.infer<typeof summaryRecordSchema>;
type ArtifactRow = z.infer<typeof artifactRecordSchema>;

function localized(locale: Locale, en?: string | null, ar?: string | null): string | null {
	return (locale === 'ar' ? ar || en : en || ar) ?? null;
}

function mapSummary(row: SummaryRow, locale: Locale, baseUrl: string): ArtifactSummary {
	const title = localized(locale, row.name_en, row.name_ar) || (locale === 'ar' ? 'قطعة أثرية' : 'Artifact');
	const url = sanitizeUrl(row.primary_image_url, baseUrl);
	return {
		id: row.id,
		title,
		image: url ? { url, alt: title, width: 800, height: 800 } : null,
		fixture: false,
		historicalPeriod: row.historical_period,
		isAbroad: row.is_abroad,
		description: localized(locale, row.description_en, row.description_ar)
	};
}

function mapArtifactDetail(row: ArtifactRow, locale: Locale, baseUrl: string): ArtifactDetail {
	const info = mapSummary(row, locale, baseUrl);
	const ar = locale === 'ar';
	const images = [...(row.images ?? [])]
		.sort((a, b) => Number(Boolean(b.is_primary)) - Number(Boolean(a.is_primary)))
		.flatMap((image) => {
			const url = sanitizeUrl(image.url ?? image.image_url, baseUrl);
			return url
				? [
						{
							url,
							alt: image.alt || info.title,
							width: 800,
							height: 800,
							sourceUrl: sanitizeUrl(image.source_url, baseUrl),
							license: image.license ?? image.license_type ?? undefined
						}
					]
				: [];
		});

	return {
		...info,
		image: images[0] ?? info.image,
		images,
		summary: info.description ?? null,
		facts: [
			{
				id: 'period',
				label: ar ? 'العصر' : 'Historical period',
				value: row.historical_period ?? null,
				sourceIds: []
			},
			{
				id: 'location',
				label: ar ? 'الموقع الحالي' : 'Current location',
				value: row.current_location ?? null,
				sourceIds: []
			},
			{
				id: 'abroad',
				label: ar ? 'داخل مصر أو خارجها' : 'In Egypt or abroad',
				value:
					row.is_abroad == null
						? null
						: row.is_abroad
							? ar
								? 'خارج مصر'
								: 'Abroad'
							: ar
								? 'داخل مصر'
								: 'In Egypt',
				sourceIds: []
			}
		],
		sources: (row.sources ?? []).map((source, index) => ({
			id: source.id ?? String(index),
			title: source.title,
			url: sanitizeUrl(source.url, baseUrl),
			publisher: source.publisher ?? undefined,
			fixture: false
		}))
	};
}

export function resolveFastApiConfig(): FastApiClientConfig {
	const rawMode = getPublicEnv('PUBLIC_RECOGNITION_MODE', 'sync').toLowerCase();
	return {
		baseUrl: getApiBaseUrl(),
		recognitionMode: rawMode === 'async' ? 'async' : 'sync',
		chatApiUrl: getPublicEnv('PUBLIC_CHAT_API_URL', '')
	};
}

export function createFastApiClient(overrides: Partial<FastApiClientConfig> = {}): KemSightClient {
	const defaults = resolveFastApiConfig();
	const config: FastApiClientConfig = {
		baseUrl: (overrides.baseUrl ?? defaults.baseUrl).replace(/\/$/, '') || '/api/v1',
		recognitionMode: overrides.recognitionMode ?? defaults.recognitionMode,
		chatApiUrl: overrides.chatApiUrl ?? defaults.chatApiUrl,
		fetchImpl: overrides.fetchImpl
	};

	const request = <S extends z.ZodTypeAny>(
		path: string,
		schema: S,
		opts: ApiFetchOptions = {}
	) =>
		apiFetch(path, schema, {
			baseUrl: config.baseUrl,
			fetchImpl: config.fetchImpl,
			...opts
		});

	return {
		artifacts: {
			async list({ locale, query = '', page, pageSize, period, isAbroad }, signal) {
				if (query.trim()) {
					const rows = await request(
						`/artifacts/search?${new URLSearchParams({ q: query.trim() })}`,
						searchResponseSchema,
						{ signal }
					);
					const filtered = rows.filter(
						(row) =>
							(!period || row.historical_period === period) &&
							(isAbroad === undefined || row.is_abroad === isAbroad)
					);
					return paginatedArtifactsSchema.parse({
						items: filtered
							.slice((page - 1) * pageSize, page * pageSize)
							.map((row) => mapSummary(row, locale, config.baseUrl)),
						page,
						pageSize,
						total: filtered.length
					});
				}

				const params = new URLSearchParams({
					page: String(page),
					limit: String(pageSize)
				});
				if (period) params.set('period', period);
				if (isAbroad !== undefined) params.set('is_abroad', String(isAbroad));

				const result = await request(`/artifacts?${params}`, listResponseSchema, { signal });
				return paginatedArtifactsSchema.parse({
					total: result.total,
					page: result.page,
					pageSize,
					items: result.items.map((row) => mapSummary(row, locale, config.baseUrl))
				});
			},

			async getById(id, locale, signal) {
				const row = await request(
					`/artifacts/${encodeURIComponent(id)}`,
					artifactRecordSchema,
					{ signal }
				);
				return artifactDetailSchema.parse(mapArtifactDetail(row, locale, config.baseUrl));
			},

			async create(draft, session, signal) {
				if (!session.token) throw new ServiceError('UNAUTHORIZED');
				const row = await request('/admin/artifacts', artifactRecordSchema, {
					...jsonBody(draft, 'POST'),
					token: session.token,
					signal
				});
				return artifactDetailSchema.parse(mapArtifactDetail(row, 'en', config.baseUrl));
			},

			async update(id, draft, session, signal) {
				if (!session.token) throw new ServiceError('UNAUTHORIZED');
				const row = await request(
					`/admin/artifacts/${encodeURIComponent(id)}`,
					artifactRecordSchema,
					{
						...jsonBody(draft, 'PUT'),
						token: session.token,
						signal
					}
				);
				return artifactDetailSchema.parse(mapArtifactDetail(row, 'en', config.baseUrl));
			},

			async remove(id, session, signal) {
				if (!session.token) throw new ServiceError('UNAUTHORIZED');
				await request(`/admin/artifacts/${encodeURIComponent(id)}`, z.unknown(), {
					method: 'DELETE',
					token: session.token,
					signal
				});
			},

			async uploadImage(id, input, session, signal) {
				if (!session.token) throw new ServiceError('UNAUTHORIZED');
				const form = new FormData();
				form.set('file', input.file, input.filename ?? 'artifact.jpg');
				if (input.sourceUrl) form.set('source_url', input.sourceUrl);
				form.set('license', input.license);
				form.set('is_primary', String(input.primary));
				const row = await request(
					`/admin/artifacts/${encodeURIComponent(id)}/images`,
					artifactRecordSchema,
					{
						method: 'POST',
						body: form,
						token: session.token,
						signal
					}
				);
				return artifactDetailSchema.parse(mapArtifactDetail(row, 'en', config.baseUrl));
			}
		},

		recognition: {
			async identify({ image, filename, locale }, options = {}) {
				const { signal, onPhase, idempotencyKey = crypto.randomUUID() } = options;
				const deadline = new AbortController();
				let timedOut = false;
				const onCallerAbort = () => deadline.abort();
				signal?.addEventListener('abort', onCallerAbort, { once: true });
				if (signal?.aborted) throw new ServiceError('CANCELED');

				const timer = setTimeout(() => {
					timedOut = true;
					deadline.abort();
				}, 60000);

				try {
					if (config.recognitionMode === 'async') {
						const form = new FormData();
						form.append('image', image, filename);
						form.append('locale', locale);
						onPhase?.('uploading');
						const job = await request('/recognitions', asyncQueuedSchema, {
							method: 'POST',
							body: form,
							headers: { 'Idempotency-Key': idempotencyKey },
							signal: deadline.signal,
							timeoutMs: 60000
						});
						onPhase?.('analyzing');
						let delay = job.pollAfterMs;
						while (true) {
							await wait(Math.min(5000, Math.max(1000, delay)), deadline.signal);
							const statusResp = await request(
								`/recognitions/${encodeURIComponent(job.requestId)}?locale=${locale}`,
								asyncPollSchema,
								{ signal: deadline.signal, timeoutMs: 30000 }
							);
							if (statusResp.requestId !== job.requestId) {
								throw new ServiceError('BAD_RESPONSE');
							}
							if (statusResp.status === 'complete') {
								if (statusResp.result.requestId !== job.requestId) {
									throw new ServiceError('BAD_RESPONSE');
								}
								return statusResp.result;
							}
							if (statusResp.status === 'failed') {
								throw new ServiceError(
									statusResp.error.code,
									statusResp.error.retryable,
									statusResp.error.retryAfterSeconds
								);
							}
							delay = statusResp.pollAfterMs;
						}
					}

					// Default sync FastAPI endpoint: POST /predict/artifact
					const form = new FormData();
					form.set('file', image, filename);
					onPhase?.('uploading');
					const pending = request('/predict/artifact', syncPredictionSchema, {
						method: 'POST',
						body: form,
						headers: { 'Idempotency-Key': idempotencyKey },
						signal: deadline.signal,
						timeoutMs: 60000
					});
					onPhase?.('analyzing');
					const result = await pending;
					const mapped: RecognitionResult = {
						requestId: crypto.randomUUID(),
						fixture: false,
						confidence: result.confidence,
						outcome: result.recognized
							? {
									kind: 'matched',
									candidate: {
										artifact: mapSummary(result.artifact, locale, config.baseUrl),
										reason: null
									}
								}
							: {
									kind: 'no-match',
									suggestionCode: 'CLEARER_PHOTO'
								}
					};
					return mapped;
				} catch (error) {
					if (timedOut) throw new ServiceError('TIMEOUT', true);
					if (error instanceof ServiceError) throw error;
					if (signal?.aborted) throw new ServiceError('CANCELED');
					throw error;
				} finally {
					clearTimeout(timer);
					signal?.removeEventListener('abort', onCallerAbort);
				}
			},

			async getHistory(session, signal) {
				if (!session?.token) return [];
				try {
					return await request('/recognitions/history', historyResponseSchema, {
						token: session.token,
						signal
					});
				} catch (error) {
					if (error instanceof ServiceError && error.code === 'NOT_FOUND') {
						return [];
					}
					throw error;
				}
			}
		},

		auth: {
			async login(input, signal) {
				const token = await request('/auth/login', tokenSchema, {
					...jsonBody(input, 'POST'),
					signal
				});
				if (token.token_type.toLowerCase() !== 'bearer') {
					throw new ServiceError('BAD_RESPONSE');
				}
				return {
					key: crypto.randomUUID(),
					role: token.role,
					token: token.access_token
				};
			},

			async register(input, signal) {
				await request('/auth/register', z.unknown(), {
					...jsonBody(input, 'POST'),
					signal
				});
			},

			async me(session, signal) {
				if (session.profile) return session.profile;
				if (!session.token) throw new ServiceError('UNAUTHORIZED');
				return request('/auth/me', userProfileSchema, {
					token: session.token,
					signal
				});
			},

			async logout(_session, _signal) {
				// Stateless Bearer JWT logout clears client session state.
			}
		},

		admin: {
			async getStats(session, signal) {
				if (!session.token) throw new ServiceError('UNAUTHORIZED');
				return request('/admin/stats', adminStatsSchema, {
					token: session.token,
					signal
				});
			}
		},

		chat: {
			async sendMessage({ provider, locale, messages }, signal) {
				const endpoint = config.chatApiUrl.trim();
				if (!endpoint) {
					throw new ServiceError('SERVICE_UNAVAILABLE', false);
				}
				return apiFetch('', chatReplySchema, {
					baseUrl: endpoint,
					fetchImpl: config.fetchImpl,
					...jsonBody({ provider, locale, messages }, 'POST'),
					signal,
					timeoutMs: 30000
				});
			}
		}
	};
}

export const fastApiClient = createFastApiClient();
