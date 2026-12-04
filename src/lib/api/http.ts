import { z } from 'zod';
import { errorCodeSchema, ServiceError, type ErrorCode } from './types';

function readPublicEnv(): Record<string, string | undefined> {
	// Support Vite/SvelteKit PUBLIC_* env vars safely in browser, SSR, and Vitest.
	const metaEnv = (import.meta as ImportMeta & { env?: Record<string, string | undefined> }).env ?? {};
	const procEnv =
		(globalThis as { process?: { env?: Record<string, string | undefined> } }).process?.env ?? {};
	return { ...procEnv, ...metaEnv };
}

export function getPublicEnv(name: string, fallback = ''): string {
	const env = readPublicEnv();
	const value = env[name];
	return typeof value === 'string' ? value.trim() : fallback;
}

export function getApiBaseUrl(): string {
	const raw = getPublicEnv('PUBLIC_API_BASE_URL', '/api/v1') || '/api/v1';
	return raw.replace(/\/$/, '') || '/api/v1';
}

export function sanitizeUrl(value?: string | null, baseUrl = getApiBaseUrl()): string | undefined {
	if (!value) return undefined;
	try {
		const fallbackOrigin =
			typeof window !== 'undefined' && window.location?.href
				? window.location.href
				: 'http://localhost';
		const resolvedBase = new URL(baseUrl, fallbackOrigin).origin;
		const url = new URL(value, resolvedBase);
		return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : undefined;
	} catch {
		return undefined;
	}
}

export function parseRetryAfter(headerValue: string | null): number | undefined {
	if (!headerValue) return undefined;
	const trimmed = headerValue.trim();
	if (!trimmed) return undefined;
	const numeric = Number(trimmed);
	if (Number.isFinite(numeric) && numeric >= 0) {
		return Math.ceil(numeric);
	}
	const targetMs = Date.parse(trimmed);
	if (!Number.isNaN(targetMs)) {
		return Math.max(0, Math.ceil((targetMs - Date.now()) / 1000));
	}
	return undefined;
}

const HTTP_STATUS_CODES: Record<number, ErrorCode> = {
	400: 'INVALID_IMAGE',
	401: 'UNAUTHORIZED',
	403: 'FORBIDDEN',
	404: 'NOT_FOUND',
	409: 'CONFLICT',
	413: 'IMAGE_TOO_LARGE',
	415: 'UNSUPPORTED_IMAGE',
	422: 'VALIDATION',
	429: 'RATE_LIMITED',
	503: 'SERVICE_UNAVAILABLE'
};

const errorEnvelopeSchema = z.object({
	error: z.object({
		code: errorCodeSchema.optional(),
		retryable: z.boolean().optional(),
		requestId: z.string().optional(),
		retryAfterSeconds: z.number().nonnegative().optional(),
		field: z.literal('image').optional()
	})
});

export interface ApiFetchOptions extends Omit<RequestInit, 'signal'> {
	token?: string;
	signal?: AbortSignal;
	timeoutMs?: number;
	baseUrl?: string;
	fetchImpl?: typeof fetch;
}

function mapHttpStatusToCode(status: number): ErrorCode {
	return HTTP_STATUS_CODES[status] ?? (status >= 500 ? 'SERVICE_UNAVAILABLE' : 'UNKNOWN');
}

export async function apiFetch<S extends z.ZodTypeAny>(
	path: string,
	schema: S,
	options: ApiFetchOptions = {}
): Promise<z.output<S>> {
	const {
		token,
		signal,
		timeoutMs = 30000,
		baseUrl = getApiBaseUrl(),
		fetchImpl = globalThis.fetch,
		headers: rawHeaders,
		...init
	} = options;

	if (signal?.aborted) {
		throw new ServiceError('CANCELED');
	}

	const headers = new Headers(rawHeaders);
	if (token) {
		headers.set('Authorization', `Bearer ${token}`);
	}

	const controller = new AbortController();
	let timedOut = false;
	const onCallerAbort = () => controller.abort();
	signal?.addEventListener('abort', onCallerAbort, { once: true });

	const timer =
		timeoutMs > 0 && Number.isFinite(timeoutMs)
			? setTimeout(() => {
					timedOut = true;
					controller.abort();
				}, timeoutMs)
			: undefined;

	const normalizedBase = baseUrl.replace(/\/$/, '');
	const normalizedPath = path.startsWith('/') ? path : `/${path}`;

	try {
		const response = await fetchImpl(`${normalizedBase}${normalizedPath}`, {
			...init,
			headers,
			credentials: init.credentials ?? 'omit',
			signal: controller.signal
		});

		if (!response.ok) {
			const headerRetryAfter = parseRetryAfter(response.headers.get('Retry-After'));
			const fallbackCode = mapHttpStatusToCode(response.status);
			const fallbackRetryable = response.status >= 500 || response.status === 429;

			let parsedEnvelope: z.infer<typeof errorEnvelopeSchema>['error'] | undefined;
			try {
				const rawText = await response.text();
				if (rawText) {
					const parsed = errorEnvelopeSchema.safeParse(JSON.parse(rawText));
					if (parsed.success) {
						parsedEnvelope = parsed.data.error;
					}
				}
			} catch {
				// Ignore malformed error JSON and map deterministically by HTTP status.
			}

			throw new ServiceError(
				parsedEnvelope?.code ?? fallbackCode,
				parsedEnvelope?.retryable ?? fallbackRetryable,
				headerRetryAfter ?? parsedEnvelope?.retryAfterSeconds,
				parsedEnvelope?.requestId,
				parsedEnvelope?.field
			);
		}

		if (response.status === 204) {
			const parsed = schema.safeParse(undefined);
			if (!parsed.success) {
				throw new ServiceError('BAD_RESPONSE');
			}
			return parsed.data;
		}

		const body = await response.text();
		const payload: unknown = body ? JSON.parse(body) : undefined;
		const parsed = schema.safeParse(payload);
		if (!parsed.success) {
			throw new ServiceError('BAD_RESPONSE');
		}
		return parsed.data;
	} catch (error) {
		if (error instanceof ServiceError) throw error;
		if (timedOut) throw new ServiceError('TIMEOUT', true);
		if (signal?.aborted) throw new ServiceError('CANCELED');
		if (error instanceof SyntaxError || error instanceof z.ZodError) {
			throw new ServiceError('BAD_RESPONSE');
		}
		throw new ServiceError('NETWORK', true);
	} finally {
		if (timer !== undefined) clearTimeout(timer);
		signal?.removeEventListener('abort', onCallerAbort);
	}
}

export function jsonBody(payload: unknown, method: 'POST' | 'PUT' | 'PATCH' = 'POST'): RequestInit {
	return {
		method,
		headers: { 'Content-Type': 'application/json' },
		body: JSON.stringify(payload)
	};
}
