import { describe, expect, it, vi } from 'vitest';
import { z } from 'zod';
import { apiFetch, parseRetryAfter, sanitizeUrl, ServiceError } from '#lib/api';

describe('http helpers', () => {
	it('sanitizes URLs to http/https only', () => {
		expect(sanitizeUrl('https://www.metmuseum.org/art/544498')).toBe(
			'https://www.metmuseum.org/art/544498'
		);
		expect(sanitizeUrl('http://localhost:8000/img.jpg')).toBe('http://localhost:8000/img.jpg');
		expect(sanitizeUrl('/media/sphinx.jpg', 'https://api.kemsight.org/api/v1')).toBe(
			'https://api.kemsight.org/media/sphinx.jpg'
		);
		expect(sanitizeUrl('javascript:alert(1)')).toBeUndefined();
		expect(sanitizeUrl('data:text/html,<script>alert(1)</script>')).toBeUndefined();
		expect(sanitizeUrl('')).toBeUndefined();
	});

	it('parses Retry-After numeric and HTTP-date headers', () => {
		expect(parseRetryAfter('42')).toBe(42);
		expect(parseRetryAfter('0')).toBe(0);
		expect(parseRetryAfter(null)).toBeUndefined();

		const future = new Date(Date.now() + 15000).toUTCString();
		const parsed = parseRetryAfter(future);
		expect(parsed).toBeDefined();
		expect(parsed).toBeGreaterThanOrEqual(13);
		expect(parsed).toBeLessThanOrEqual(16);
	});

	it('maps HTTP status codes and Retry-After to ServiceError', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(JSON.stringify({ detail: 'rate limit' }), {
				status: 429,
				headers: { 'Retry-After': '17' }
			})
		);

		await expect(
			apiFetch('/predict/artifact', z.object({ ok: z.boolean() }), {
				baseUrl: 'https://api.example.com/api/v1',
				fetchImpl
			})
		).rejects.toMatchObject({
			name: 'ServiceError',
			code: 'RATE_LIMITED',
			retryable: true,
			retryAfterSeconds: 17
		});
	});

	it('preserves structured error envelope metadata', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(
				JSON.stringify({
					error: {
						code: 'IMAGE_TOO_LARGE',
						retryable: false,
						requestId: 'req-42',
						field: 'image'
					}
				}),
				{ status: 413 }
			)
		);

		await expect(
			apiFetch('/recognitions', z.unknown(), {
				baseUrl: 'https://api.example.com/api/v1',
				fetchImpl
			})
		).rejects.toMatchObject({
			code: 'IMAGE_TOO_LARGE',
			retryable: false,
			requestId: 'req-42',
			field: 'image'
		});
	});

	it('validates response JSON with Zod and throws BAD_RESPONSE on mismatch', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(JSON.stringify({ count: 'not-a-number' }), { status: 200 })
		);

		await expect(
			apiFetch('/artifacts', z.object({ count: z.number() }), {
				baseUrl: 'https://api.example.com/api/v1',
				fetchImpl
			})
		).rejects.toMatchObject({
			code: 'BAD_RESPONSE',
			retryable: false
		});
	});

	it('attaches Bearer token and maps AbortSignal & timeout cleanly', async () => {
		const authFetch = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(JSON.stringify({ ok: true }), { status: 200 })
		);

		const result = await apiFetch('/auth/me', z.object({ ok: z.boolean() }), {
			baseUrl: 'https://api.example.com/api/v1',
			token: 'jwt-123',
			fetchImpl: authFetch
		});
		expect(result).toEqual({ ok: true });
		const [, init] = authFetch.mock.calls[0];
		expect(new Headers(init?.headers).get('Authorization')).toBe('Bearer jwt-123');

		const controller = new AbortController();
		controller.abort();
		await expect(
			apiFetch('/auth/me', z.unknown(), {
				baseUrl: 'https://api.example.com/api/v1',
				signal: controller.signal,
				fetchImpl: authFetch
			})
		).rejects.toMatchObject({ code: 'CANCELED' });

		const slowFetch = vi.fn<typeof fetch>().mockImplementation(
			(_url, reqInit) =>
				new Promise((_resolve, reject) => {
					reqInit?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')));
				})
		);
		await expect(
			apiFetch('/slow', z.unknown(), {
				baseUrl: 'https://api.example.com/api/v1',
				timeoutMs: 15,
				fetchImpl: slowFetch
			})
		).rejects.toBeInstanceOf(ServiceError);
	});
});
