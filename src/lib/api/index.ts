import { createFastApiClient, resolveFastApiConfig } from './adapters/fastapi';
import { createMockClient, demoAdminSession, getScenario, setScenario } from './adapters/mock';
import { getPublicEnv } from './http';
import type { KemSightClient } from './interfaces';

const rawUseMock = getPublicEnv('PUBLIC_USE_MOCK_API', '');
const rawDataSource = getPublicEnv('PUBLIC_DATA_SOURCE', '');

export const isMockMode: boolean = rawUseMock
	? rawUseMock !== 'false'
	: rawDataSource !== 'http';

const fastApiDefaults = resolveFastApiConfig();

export const apiConfig = {
	mockMode: isMockMode,
	apiBaseUrl: fastApiDefaults.baseUrl,
	recognitionMode: fastApiDefaults.recognitionMode,
	chatApiUrl: fastApiDefaults.chatApiUrl,
	contactEmail: getPublicEnv('PUBLIC_CONTACT_EMAIL', '')
} as const;

export const api: KemSightClient = isMockMode ? createMockClient() : createFastApiClient();

export { demoAdminSession, getScenario, setScenario };
export {
	createFastApiClient,
	resolveFastApiConfig,
	type FastApiClientConfig,
	type RecognitionMode
} from './adapters/fastapi';
export {
	createMockClient,
	demoCounts,
	demoHistory,
	recordDemoResult,
	resetMockState,
	type MockClientOptions
} from './adapters/mock';
export {
	buildAssetUrl,
	catalogChange,
	catalogChanges,
	examples,
	fixtures,
	periodName,
	periodNames,
	resetCatalogChanges,
	seededDraft,
	type CatalogChange,
	type CatalogPicture,
	type ExampleArtifact
} from './fixtures';
export { apiFetch, getApiBaseUrl, getPublicEnv, jsonBody, parseRetryAfter, sanitizeUrl } from './http';
export type {
	IdentifyArtifactInput,
	IdentifyArtifactOptions,
	KemSightClient,
	ListArtifactsInput
} from './interfaces';
export * from './types';
