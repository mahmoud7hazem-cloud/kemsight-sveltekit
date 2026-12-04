import { catalogChanges, fixtures, resetCatalogChanges } from '../fixtures';
import type { KemSightClient } from '../interfaces';
import {
	ServiceError,
	wait,
	type AuthSession,
	type RecognitionHistoryEntry,
	type RecognitionResult,
	type Scenario,
	type UserProfile
} from '../types';

let currentScenario: Scenario = 'matched';

export function getScenario(): Scenario {
	return currentScenario;
}

export function setScenario(next: Scenario): void {
	currentScenario = next;
}

export const demoCounts = {
	requests: 0,
	successful: 0,
	unrecognized: 0
};

export const demoHistory: RecognitionHistoryEntry[] = [];

export function recordDemoResult(result: RecognitionResult): void {
	if (!result.fixture) return;
	demoHistory.unshift({ result, time: Date.now() });
	if (demoHistory.length > 50) demoHistory.pop();
}

const demoProfiles = new Map<string, { profile: UserProfile; digest: string }>();

async function digestPassword(password: string): Promise<string> {
	const data = new TextEncoder().encode(password);
	const hash = await crypto.subtle.digest('SHA-256', data);
	return new Uint8Array(hash).join(',');
}

export function demoAdminSession(): AuthSession {
	return {
		key: crypto.randomUUID(),
		role: 'admin',
		profile: {
			full_name: 'Demo Administrator',
			email: 'admin@example.invalid',
			role: 'admin'
		}
	};
}

export function resetMockState(): void {
	currentScenario = 'matched';
	demoCounts.requests = 0;
	demoCounts.successful = 0;
	demoCounts.unrecognized = 0;
	demoHistory.length = 0;
	demoProfiles.clear();
	resetCatalogChanges();
}

export interface MockClientOptions {
	basePath?: string;
	delayScale?: number;
}

export function createMockClient(
	basePathOrOptions: string | MockClientOptions = ''
): KemSightClient {
	const basePath =
		typeof basePathOrOptions === 'string'
			? basePathOrOptions
			: (basePathOrOptions.basePath ?? '');
	const delayScale =
		typeof basePathOrOptions === 'string' ? 1 : (basePathOrOptions.delayScale ?? 1);
	const pause = (ms: number, signal?: AbortSignal) => wait(Math.round(ms * delayScale), signal);

	return {
		artifacts: {
			async list(input, signal) {
				await pause(250, signal);
				if (currentScenario === 'server-error') {
					throw new ServiceError('SERVICE_UNAVAILABLE', true);
				}
				if (currentScenario === 'offline') {
					throw new ServiceError('NETWORK', true);
				}

				const all =
					currentScenario === 'empty-gallery'
						? []
						: fixtures(input.locale, basePath).filter((artifact) => {
								const query = (input.query ?? '').trim().toLowerCase();
								const searchable = [
									artifact.title,
									artifact.summary ?? '',
									...artifact.facts.map((fact) => fact.value ?? '')
								]
									.join(' ')
									.toLowerCase();
								const matchesQuery = !query || searchable.includes(query);
								const matchesPeriod =
									!input.period || artifact.historicalPeriod === input.period;
								const matchesAbroad =
									input.isAbroad === undefined || artifact.isAbroad === input.isAbroad;
								return matchesQuery && matchesPeriod && matchesAbroad;
							});

				const start = (input.page - 1) * input.pageSize;
				return {
					items: all.slice(start, start + input.pageSize),
					page: input.page,
					pageSize: input.pageSize,
					total: all.length
				};
			},

			async getById(id, locale, signal) {
				await pause(180, signal);
				if (currentScenario === 'server-error') {
					throw new ServiceError('SERVICE_UNAVAILABLE', true);
				}
				if (currentScenario === 'offline') {
					throw new ServiceError('NETWORK', true);
				}
				const item = fixtures(locale, basePath).find((artifact) => artifact.id === id);
				if (!item) throw new ServiceError('NOT_FOUND');
				return item;
			},

			async create(draft, session, signal) {
				await pause(120, signal);
				if (session.role !== 'admin') throw new ServiceError('FORBIDDEN');
				const id = crypto.randomUUID();
				catalogChanges.set(id, { draft, pictures: [] });
				const created = fixtures('en', basePath).find((artifact) => artifact.id === id);
				if (!created) throw new ServiceError('UNKNOWN');
				return created;
			},

			async update(id, draft, session, signal) {
				await pause(120, signal);
				if (session.role !== 'admin') throw new ServiceError('FORBIDDEN');
				const existing = catalogChanges.get(id);
				if (existing === null) throw new ServiceError('NOT_FOUND');
				catalogChanges.set(id, {
					draft,
					pictures: existing?.pictures ?? []
				});
				const updated = fixtures('en', basePath).find((artifact) => artifact.id === id);
				if (!updated) throw new ServiceError('NOT_FOUND');
				return updated;
			},

			async remove(id, session, signal) {
				await pause(100, signal);
				if (session.role !== 'admin') throw new ServiceError('FORBIDDEN');
				const existing = catalogChanges.get(id);
				if (existing) {
					for (const picture of existing.pictures) {
						if (picture.url.startsWith('blob:') && typeof URL !== 'undefined') {
							URL.revokeObjectURL(picture.url);
						}
					}
				}
				catalogChanges.set(id, null);
			},

			async uploadImage(id, input, session, signal) {
				await pause(150, signal);
				if (session.role !== 'admin') throw new ServiceError('FORBIDDEN');
				const target = fixtures('en', basePath).find((artifact) => artifact.id === id);
				if (!target) throw new ServiceError('NOT_FOUND');

				const existing = catalogChanges.get(id);
				const currentDraft = existing?.draft ?? {
					class_label: id,
					name_en: target.title,
					name_ar: target.title,
					description_en: target.description ?? '',
					description_ar: target.description ?? '',
					historical_period: target.historicalPeriod ?? '',
					current_location: 'Museum catalog pending',
					is_abroad: Boolean(target.isAbroad)
				};

				const url =
					typeof URL !== 'undefined' && typeof URL.createObjectURL === 'function'
						? URL.createObjectURL(input.file)
						: `blob:mock/${crypto.randomUUID()}`;
				const previousPictures = existing?.pictures ?? [];
				const primary = input.primary || !target.image;
				const nextPictures = [
					...previousPictures.map((pic) => ({ ...pic, primary: pic.primary && !primary })),
					{
						url,
						sourceUrl: input.sourceUrl || undefined,
						license: input.license,
						primary
					}
				];
				catalogChanges.set(id, { draft: currentDraft, pictures: nextPictures });
				const updated = fixtures('en', basePath).find((artifact) => artifact.id === id);
				if (!updated) throw new ServiceError('NOT_FOUND');
				return updated;
			}
		},

		recognition: {
			async identify(input, options = {}) {
				const { signal, onPhase } = options;
				const selected = currentScenario;
				onPhase?.('uploading');
				await pause(350, signal);
				onPhase?.('analyzing');
				await pause(selected === 'timeout' ? 60000 : 750, signal);

				demoCounts.requests += 1;
				if (selected === 'offline') throw new ServiceError('NETWORK', true);
				if (selected === 'server-error') throw new ServiceError('SERVICE_UNAVAILABLE', true);
				if (selected === 'timeout') throw new ServiceError('TIMEOUT', true);

				const items = fixtures(input.locale, basePath);
				const candidate = (index: number) => ({
					artifact: items[index],
					reason: null
				});
				const requestId = crypto.randomUUID();

				if (selected === 'no-match' || items.length === 0) {
					demoCounts.unrecognized += 1;
					const result: RecognitionResult = {
						requestId,
						fixture: true,
						outcome: { kind: 'no-match', suggestionCode: 'CLEARER_PHOTO' }
					};
					recordDemoResult(result);
					return result;
				}

				if (selected === 'uncertain' && items.length > 1) {
					const result: RecognitionResult = {
						requestId,
						fixture: true,
						outcome: {
							kind: 'uncertain',
							candidates: [candidate(0), candidate(1)]
						}
					};
					recordDemoResult(result);
					return result;
				}

				demoCounts.successful += 1;
				const result: RecognitionResult = {
					requestId,
					fixture: true,
					outcome: {
						kind: 'matched',
						candidate: candidate(0)
					}
				};
				recordDemoResult(result);
				return result;
			},

			async getHistory(_session, signal) {
				await pause(80, signal);
				return [...demoHistory];
			}
		},

		auth: {
			async login(input, signal) {
				await pause(150, signal);
				const record = demoProfiles.get(input.email.trim().toLowerCase());
				if (!record || record.digest !== (await digestPassword(input.password))) {
					throw new ServiceError('UNAUTHORIZED');
				}
				return {
					key: crypto.randomUUID(),
					role: record.profile.role,
					profile: record.profile
				};
			},

			async register(input, signal) {
				await pause(150, signal);
				const key = input.email.trim().toLowerCase();
				if (demoProfiles.has(key)) throw new ServiceError('CONFLICT');
				const passwordDigest = await digestPassword(input.password);
				demoProfiles.set(key, {
					digest: passwordDigest,
					profile: {
						full_name: input.full_name,
						email: input.email.trim(),
						role: 'user',
						points: 0,
						created_at: new Date().toISOString()
					}
				});
			},

			async me(session, signal) {
				await pause(80, signal);
				if (session.profile) return session.profile;
				throw new ServiceError('NOT_FOUND');
			},

			async logout() {
				// No-op in mock mode.
			}
		},

		admin: {
			async getStats(session, signal) {
				await pause(100, signal);
				if (session.role !== 'admin') throw new ServiceError('FORBIDDEN');
				return {
					total_artifacts: fixtures('en', basePath).length,
					recognition_requests: demoCounts.requests,
					successful_recognitions: demoCounts.successful,
					unrecognized_requests: demoCounts.unrecognized
				};
			}
		},

		chat: {
			async sendMessage({ locale, messages }, signal) {
				await pause(200, signal);
				const last = messages.at(-1)?.content.toLowerCase() ?? '';
				const ar = locale === 'ar';
				if (last.includes('compare') || last.includes('قارن') || last.includes('نتيجة')) {
					return {
						reply: ar
							? 'قارن المادة والشكل والتفاصيل الظاهرة بسجلات الفهرس والمصادر المرجعية قبل الوصول إلى استنتاج.'
							: 'Compare the visible material, shape, and details with the catalog entry and museum references before drawing a conclusion.'
					};
				}
				return {
					reply: ar
						? 'الإجابات المباشرة بانتظار خدمة الذكاء الاصطناعي. استكشف المجموعة وسجلاتها المرجعية الآن.'
						: 'Live answers are awaiting an AI service. For now, explore the collection and its catalog records.'
				};
			}
		}
	};
}

export const mockClient = createMockClient();
