import type { ArtifactDetail, ArtifactDraft, Locale } from './types';

export interface ExampleArtifact {
	key: string;
	title: string;
	medium: string;
	date: string;
	url: string;
	photo: string;
	credit: string;
	displayTitle: string;
	arabicTitle: string;
}

export const examples: ExampleArtifact[] = [
	{
		key: 'artifact-1',
		title: 'Artifact Placeholder 01',
		medium: 'Faience',
		date: 'New Kingdom · Placeholder date',
		url: '',
		photo: '',
		credit: '',
		displayTitle: 'Artifact Placeholder 01',
		arabicTitle: 'قطعة أثرية ٠١'
	},
	{
		key: 'artifact-2',
		title: 'Artifact Placeholder 02',
		medium: 'Bronze',
		date: 'Ptolemaic Period · Placeholder date',
		url: '',
		photo: '',
		credit: '',
		displayTitle: 'Artifact Placeholder 02',
		arabicTitle: 'قطعة أثرية ٠٢'
	},
	{
		key: 'artifact-3',
		title: 'Artifact Placeholder 03',
		medium: 'Faience',
		date: 'Middle Kingdom · Placeholder date',
		url: '',
		photo: '',
		credit: '',
		displayTitle: 'Artifact Placeholder 03',
		arabicTitle: 'قطعة أثرية ٠٣'
	},
	{
		key: 'artifact-4',
		title: 'Artifact Placeholder 04',
		medium: 'Glazed steatite',
		date: 'Middle Kingdom · Placeholder date',
		url: '',
		photo: '',
		credit: '',
		displayTitle: 'Artifact Placeholder 04',
		arabicTitle: 'قطعة أثرية ٠٤'
	},
	{
		key: 'artifact-5',
		title: 'Artifact Placeholder 05',
		medium: 'Faience',
		date: 'Late Period · Placeholder date',
		url: '',
		photo: '',
		credit: '',
		displayTitle: 'Artifact Placeholder 05',
		arabicTitle: 'قطعة أثرية ٠٥'
	},
	{
		key: 'artifact-6',
		title: 'Artifact Placeholder 06',
		medium: 'Limestone',
		date: 'New Kingdom · Placeholder date',
		url: '',
		photo: '',
		credit: '',
		displayTitle: 'Artifact Placeholder 06',
		arabicTitle: 'قطعة أثرية ٠٦'
	}
];

export const periodNames = {
	'New Kingdom': 'الدولة الحديثة',
	'Middle Kingdom': 'الدولة الوسطى',
	'Ptolemaic Period': 'العصر البطلمي',
	'Third Intermediate Period–Late Period': 'عصر الانتقال الثالث–العصر المتأخر'
} as const;

const periods = [
	'New Kingdom',
	'Ptolemaic Period',
	'Middle Kingdom',
	'Middle Kingdom',
	'Third Intermediate Period–Late Period',
	'New Kingdom'
] as const;

const descriptions = [
	[
		'Placeholder catalog record for an ancient Egyptian faience object. Verified museum descriptions, provenance, and photography populate when connected to the catalog backend.',
		'سجل فهرسة مؤقت لقطعة أثرية مصرية قديمة من الفيانس. ستظهر البيانات المتحفية والصور الموثّقة عند الربط بالخادم.'
	],
	[
		'Placeholder catalog record for a Ptolemaic Period bronze object. Verified descriptions and photography populate from the catalog backend.',
		'سجل فهرسة مؤقت لقطعة برونزية من العصر البطلمي. ستظهر الأوصاف والصور الموثّقة عند الربط بالخادم.'
	],
	[
		'Placeholder catalog record for a Middle Kingdom faience figurine. Verified descriptions and photography populate from the catalog backend.',
		'سجل فهرسة مؤقت لقطعة من الفيانس تعود للدولة الوسطى. ستظهر الأوصاف والصور الموثّقة عند الربط بالخادم.'
	],
	[
		'Placeholder catalog record for an inscribed Middle Kingdom steatite seal. Verified descriptions and photography populate from the catalog backend.',
		'سجل فهرسة مؤقت لختم منقوش من الحجر الصابوني يعود للدولة الوسطى. ستظهر الأوصاف والصور الموثّقة عند الربط بالخادم.'
	],
	[
		'Placeholder catalog record for an ancient Egyptian faience amulet. Verified descriptions and photography populate from the catalog backend.',
		'سجل فهرسة مؤقت لتميمة مصرية قديمة من الفيانس. ستظهر الأوصاف والصور الموثّقة عند الربط بالخادم.'
	],
	[
		'Placeholder catalog record for a New Kingdom limestone statue. Verified descriptions and photography populate from the catalog backend.',
		'سجل فهرسة مؤقت لتمثال من الحجر الجيري يعود للدولة الحديثة. ستظهر الأوصاف والصور الموثّقة عند الربط بالخادم.'
	]
] as const;

export interface CatalogPicture {
	url: string;
	sourceUrl?: string;
	license: string;
	primary: boolean;
}

export interface CatalogChange {
	draft: ArtifactDraft;
	pictures: CatalogPicture[];
}

export const catalogChanges = new Map<string, CatalogChange | null>();

export function catalogChange(id: string): CatalogChange | null | undefined {
	return catalogChanges.get(id);
}

export function periodName(period: string, locale: Locale): string {
	return locale === 'ar'
		? (periodNames[period as keyof typeof periodNames] ?? period)
		: period;
}

export function seededDraft(id: string): ArtifactDraft | undefined {
	const index = examples.findIndex((_, i) => id === `sample-${i + 1}`);
	const item = examples[index];
	if (!item) return undefined;
	return {
		class_label: item.key,
		name_en: item.displayTitle,
		name_ar: item.arabicTitle,
		description_en: descriptions[index][0],
		description_ar: descriptions[index][1],
		historical_period: periods[index],
		current_location: 'Museum catalog pending',
		is_abroad: true
	};
}

export function resetCatalogChanges(): void {
	for (const change of catalogChanges.values()) {
		if (change) {
			for (const picture of change.pictures) {
				if (picture.url.startsWith('blob:') && typeof URL !== 'undefined') {
					URL.revokeObjectURL(picture.url);
				}
			}
		}
	}
	catalogChanges.clear();
}

export function buildAssetUrl(assetPath: string, basePath = ''): string {
	const cleanBase = basePath.replace(/\/$/, '');
	const cleanAsset = assetPath.replace(/^\//, '');
	return `${cleanBase}/${cleanAsset}`;
}

export function fixtures(locale: Locale, basePath = ''): ArtifactDetail[] {
	const ids = new Set([
		...examples.map((_, i) => `sample-${i + 1}`),
		...catalogChanges.keys()
	]);
	const list: ArtifactDetail[] = [];

	for (const id of ids) {
		const change = catalogChanges.get(id);
		if (change === null) continue;
		const seed = seededDraft(id);
		const draft = change?.draft ?? seed;
		if (!draft) continue;

		const sampleIndex = examples.findIndex((_, index) => id === `sample-${index + 1}`);
		const item = examples[sampleIndex];
		const ar = locale === 'ar';
		const title = ar ? draft.name_ar || draft.name_en : draft.name_en;
		const fallback =
			item && item.photo
				? {
						url: buildAssetUrl(item.photo, basePath),
						sourceUrl: item.url || undefined,
						license: item.credit ? 'CC0' : undefined
					}
				: null;
		const pictures = change?.pictures ?? [];
		const images = [
			...pictures.filter((picture) => picture.primary),
			...(fallback ? [fallback] : []),
			...pictures.filter((picture) => !picture.primary)
		].map((image) => ({
			...image,
			alt: title,
			width: 800,
			height: 800
		}));

		const sourceIds: string[] = [];
		const facts: ArtifactDetail['facts'] = [
			{
				id: 'period',
				label: ar ? 'العصر' : 'Historical period',
				value: periodName(draft.historical_period, locale) || null,
				sourceIds
			},
			{
				id: 'location',
				label: ar ? 'الموقع الحالي' : 'Current location',
				value:
					ar && draft.current_location === 'Museum catalog pending'
						? 'سجل المتحف قيد الإعداد'
						: draft.current_location || null,
				sourceIds
			},
			{
				id: 'abroad',
				label: ar ? 'داخل مصر أو خارجها' : 'In Egypt or abroad',
				value: draft.is_abroad ? (ar ? 'خارج مصر' : 'Abroad') : ar ? 'داخل مصر' : 'In Egypt',
				sourceIds
			}
		];

		if (item) {
			facts.unshift(
				{ id: 'material', label: ar ? 'المادة' : 'Material', value: item.medium, sourceIds },
				{ id: 'date', label: ar ? 'التاريخ' : 'Date', value: item.date, sourceIds }
			);
		}

		const description = (ar ? draft.description_ar || draft.description_en : draft.description_en) || null;

		list.push({
			id,
			title,
			image: images[0] ?? null,
			images,
			facts,
			fixture: false,
			historicalPeriod: draft.historical_period,
			isAbroad: draft.is_abroad,
			summary: description,
			description,
			sources: []
		});
	}

	return list;
}
