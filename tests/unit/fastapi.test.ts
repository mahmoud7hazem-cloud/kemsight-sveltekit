import { describe, expect, it, vi } from 'vitest';
import { createFastApiClient, ServiceError } from '#lib/api';

const sphinxRow = {
	id: 1,
	name_en: 'Sphinx of Amenhotep III',
	name_ar: 'أبو الهول لأمنحتب الثالث',
	historical_period: 'New Kingdom',
	is_abroad: true,
	primary_image_url: 'https://images.example.com/sphinx.jpg',
	description_en: 'Blue faience sphinx.',
	description_ar: 'تمثال من الفيانس الأزرق.',
	current_location: 'The Metropolitan Museum of Art',
	images: [
		{
			id: 10,
			url: 'https://images.example.com/sphinx.jpg',
			source_url: 'https://www.metmuseum.org/art/collection/search/544498',
			license: 'CC0',
			is_primary: true
		},
		{
			id: 11,
			url: 'javascript:alert(1)',
			is_primary: false
		}
	],
	sources: [
		{
			id: 1,
			title: 'The Met Record',
			url: 'https://www.metmuseum.org/art/collection/search/544498',
			publisher: 'The Metropolitan Museum of Art'
		}
	]
};

describe('fastApi adapter', () => {
	it('lists and searches artifacts with period and abroad filtering', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async (input) => {
			const url = String(input);
			if (url.includes('/artifacts/search')) {
				return new Response(
					JSON.stringify([
						sphinxRow,
						{
							...sphinxRow,
							id: 2,
							name_en: 'Cat Statuette',
							historical_period: 'Ptolemaic Period',
							is_abroad: false
						}
					]),
					{ status: 200 }
				);
			}
			return new Response(
				JSON.stringify({ total: 1, page: 1, items: [sphinxRow] }),
				{ status: 200 }
			);
		});

		const client = createFastApiClient({
			baseUrl: 'https://api.kemsight.test/api/v1',
			fetchImpl
		});

		const listed = await client.artifacts.list({ locale: 'ar', page: 1, pageSize: 12 });
		expect(listed.total).toBe(1);
		expect(listed.items[0].id).toBe('1');
		expect(listed.items[0].title).toBe('أبو الهول لأمنحتب الثالث');
		expect(listed.items[0].fixture).toBe(false);

		const searched = await client.artifacts.list({
			locale: 'en',
			query: 'sphinx',
			period: 'New Kingdom',
			isAbroad: true,
			page: 1,
			pageSize: 6
		});
		expect(searched.total).toBe(1);
		expect(searched.items[0].title).toBe('Sphinx of Amenhotep III');
	});

	it('sanitizes unsafe image URLs in getById', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(JSON.stringify(sphinxRow), { status: 200 })
		);
		const client = createFastApiClient({
			baseUrl: 'https://api.kemsight.test/api/v1',
			fetchImpl
		});

		const detail = await client.artifacts.getById('1', 'en');
		expect(detail.images).toHaveLength(1);
		expect(detail.images?.[0].url).toBe('https://images.example.com/sphinx.jpg');
		expect(detail.facts).toHaveLength(3);
	});

	it('recognizes via sync /predict/artifact with phase callbacks and Idempotency-Key', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockResolvedValue(
			new Response(
				JSON.stringify({
					recognized: true,
					confidence: 0.94,
					artifact: sphinxRow
				}),
				{ status: 200 }
			)
		);
		const client = createFastApiClient({
			baseUrl: 'https://api.kemsight.test/api/v1',
			recognitionMode: 'sync',
			fetchImpl
		});

		const phases: string[] = [];
		const result = await client.recognition.identify(
			{
				image: new Blob(['img'], { type: 'image/jpeg' }),
				filename: 'sphinx.jpg',
				locale: 'en'
			},
			{
				idempotencyKey: 'idem-abc',
				onPhase: (phase) => phases.push(phase)
			}
		);

		expect(phases).toEqual(['uploading', 'analyzing']);
		expect(result.fixture).toBe(false);
		expect(result.confidence).toBe(0.94);
		expect(result.outcome.kind).toBe('matched');
		const [, init] = fetchImpl.mock.calls[0];
		expect(new Headers(init?.headers).get('Idempotency-Key')).toBe('idem-abc');
	});

	it('supports async queued recognition polling when recognitionMode=async', async () => {
		let pollCount = 0;
		const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async (input) => {
			const url = String(input);
			if (url.endsWith('/recognitions')) {
				return new Response(
					JSON.stringify({
						requestId: 'req-async-1',
						status: 'queued',
						pollAfterMs: 1
					}),
					{ status: 202 }
				);
			}
			pollCount += 1;
			if (pollCount === 1) {
				return new Response(
					JSON.stringify({
						requestId: 'req-async-1',
						status: 'processing',
						pollAfterMs: 1
					}),
					{ status: 200 }
				);
			}
			return new Response(
				JSON.stringify({
					requestId: 'req-async-1',
					status: 'complete',
					result: {
						requestId: 'req-async-1',
						fixture: false,
						outcome: {
							kind: 'no-match',
							suggestionCode: 'CLEARER_PHOTO'
						}
					}
				}),
				{ status: 200 }
			);
		});

		const client = createFastApiClient({
			baseUrl: 'https://api.kemsight.test/api/v1',
			recognitionMode: 'async',
			fetchImpl
		});

		const result = await client.recognition.identify({
			image: new Blob(['img'], { type: 'image/jpeg' }),
			filename: 'photo.jpg',
			locale: 'en'
		});
		expect(result.requestId).toBe('req-async-1');
		expect(result.outcome.kind).toBe('no-match');
		expect(pollCount).toBe(2);
	});

	it('handles auth login, me, admin stats, and chat unavailable error', async () => {
		const fetchImpl = vi.fn<typeof fetch>().mockImplementation(async (input) => {
			const url = String(input);
			if (url.endsWith('/auth/login')) {
				return new Response(
					JSON.stringify({ access_token: 'tok-99', token_type: 'bearer', role: 'admin' }),
					{ status: 200 }
				);
			}
			if (url.endsWith('/auth/me')) {
				return new Response(
					JSON.stringify({ full_name: 'Nadia', email: 'nadia@example.com', role: 'admin' }),
					{ status: 200 }
				);
			}
			if (url.endsWith('/admin/stats')) {
				return new Response(JSON.stringify({ total_artifacts: 12 }), { status: 200 });
			}
			return new Response('{}', { status: 404 });
		});

		const client = createFastApiClient({
			baseUrl: 'https://api.kemsight.test/api/v1',
			chatApiUrl: '',
			fetchImpl
		});

		const session = await client.auth.login({ email: 'nadia@example.com', password: 'secret' });
		expect(session.token).toBe('tok-99');
		const profile = await client.auth.me(session);
		expect(profile.full_name).toBe('Nadia');
		const stats = await client.admin.getStats(session);
		expect(stats.total_artifacts).toBe(12);

		await expect(
			client.chat.sendMessage({
				provider: 'gemini',
				locale: 'en',
				messages: [{ role: 'user', content: 'Hello' }]
			})
		).rejects.toBeInstanceOf(ServiceError);
	});
});
