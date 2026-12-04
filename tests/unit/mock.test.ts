import { beforeEach, describe, expect, it } from 'vitest';
import {
	createMockClient,
	demoAdminSession,
	getScenario,
	resetMockState,
	ServiceError,
	setScenario
} from '#lib/api';

describe('mock adapter', () => {
	beforeEach(() => {
		resetMockState();
	});

	it('returns all 6 placeholder objects in EN and AR', async () => {
		const client = createMockClient({ delayScale: 0 });

		const en = await client.artifacts.list({ locale: 'en', page: 1, pageSize: 12 });
		expect(en.total).toBe(6);
		expect(en.items[0].title).toBe('Artifact Placeholder 01');
		expect(en.items[0].image).toBeNull();

		const ar = await client.artifacts.list({ locale: 'ar', page: 1, pageSize: 12 });
		expect(ar.total).toBe(6);
		expect(ar.items[0].title).toBe('قطعة أثرية ٠١');
	});

	it('supports deterministic recognition scenarios and records history', async () => {
		const client = createMockClient({ delayScale: 0 });
		const blob = new Blob(['test'], { type: 'image/jpeg' });

		expect(getScenario()).toBe('matched');
		const matched = await client.recognition.identify({
			image: blob,
			filename: 'a.jpg',
			locale: 'en'
		});
		expect(matched.outcome.kind).toBe('matched');

		setScenario('uncertain');
		const uncertain = await client.recognition.identify({
			image: blob,
			filename: 'b.jpg',
			locale: 'en'
		});
		expect(uncertain.outcome.kind).toBe('uncertain');
		if (uncertain.outcome.kind === 'uncertain') {
			expect(uncertain.outcome.candidates).toHaveLength(2);
		}

		setScenario('no-match');
		const noMatch = await client.recognition.identify({
			image: blob,
			filename: 'c.jpg',
			locale: 'en'
		});
		expect(noMatch.outcome.kind).toBe('no-match');

		const history = await client.recognition.getHistory();
		expect(history).toHaveLength(3);

		setScenario('server-error');
		await expect(
			client.recognition.identify({ image: blob, filename: 'd.jpg', locale: 'en' })
		).rejects.toMatchObject({ code: 'SERVICE_UNAVAILABLE', retryable: true });

		setScenario('offline');
		await expect(
			client.recognition.identify({ image: blob, filename: 'e.jpg', locale: 'en' })
		).rejects.toMatchObject({ code: 'NETWORK', retryable: true });

		setScenario('empty-gallery');
		const empty = await client.artifacts.list({ locale: 'en', page: 1, pageSize: 6 });
		expect(empty.total).toBe(0);
		expect(empty.items).toEqual([]);

		setScenario('timeout');
		await expect(
			client.recognition.identify({ image: blob, filename: 'f.jpg', locale: 'en' })
		).rejects.toMatchObject({ code: 'TIMEOUT', retryable: true });
	});

	it('aborts cleanly via AbortSignal', async () => {
		const client = createMockClient({ delayScale: 1 });
		const controller = new AbortController();
		controller.abort();
		await expect(
			client.artifacts.list({ locale: 'en', page: 1, pageSize: 6 }, controller.signal)
		).rejects.toMatchObject({ code: 'CANCELED' });
	});

	it('supports demo registration, login, admin CRUD, and stats', async () => {
		const client = createMockClient({ delayScale: 0 });
		await client.auth.register({
			full_name: 'Layla Hassan',
			email: 'layla@example.invalid',
			password: 'password123'
		});
		await expect(
			client.auth.register({
				full_name: 'Layla Hassan',
				email: 'layla@example.invalid',
				password: 'password123'
			})
		).rejects.toMatchObject({ code: 'CONFLICT' });

		const userSession = await client.auth.login({
			email: 'layla@example.invalid',
			password: 'password123'
		});
		expect(userSession.role).toBe('user');

		await expect(client.admin.getStats(userSession)).rejects.toBeInstanceOf(ServiceError);

		const admin = demoAdminSession();
		const created = await client.artifacts.create(
			{
				class_label: 'ushabti',
				name_en: 'Blue Faience Ushabti',
				name_ar: 'تمثال أوشابتي من الفيانس الأزرق',
				description_en: 'Funerary figurine.',
				description_ar: 'تمثال جنائزي.',
				historical_period: 'New Kingdom',
				current_location: 'Grand Egyptian Museum',
				is_abroad: false
			},
			admin
		);

		expect(created.title).toBe('Blue Faience Ushabti');
		const listAfterCreate = await client.artifacts.list({ locale: 'en', page: 1, pageSize: 12 });
		expect(listAfterCreate.total).toBe(7);

		await client.artifacts.remove(created.id, admin);
		const listAfterDelete = await client.artifacts.list({ locale: 'en', page: 1, pageSize: 12 });
		expect(listAfterDelete.total).toBe(6);

		const stats = await client.admin.getStats(admin);
		expect(stats.total_artifacts).toBe(6);
	});
});
