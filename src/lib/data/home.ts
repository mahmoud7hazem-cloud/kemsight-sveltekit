export type Lang = 'en' | 'ar';

export interface ArtifactPreview {
	id: string;
	date: string;
	dateAr: string;
	title: string;
	titleAr: string;
	period: string;
	periodAr: string;
	material: string;
	materialAr: string;
	image: string;
	alt: string;
	metUrl: string;
}

export const DEMO_EXAMPLES: ArtifactPreview[] = [
	{
		id: 'sphinx-amenhotep-iii',
		date: 'ca. 1386–1347 BCE',
		dateAr: 'حوالي ١٣٨٦–١٣٤٧ ق.م',
		title: 'Sphinx of Amenhotep III',
		titleAr: 'أبو الهول لأمنحتب الثالث',
		period: 'New Kingdom',
		periodAr: 'الدولة الحديثة',
		material: 'Blue faience',
		materialAr: 'الفيانس الأزرق',
		image: 'https://images.metmuseum.org/CRDImages/eg/web-large/DT539.jpg',
		alt: 'Sphinx of Amenhotep III, possibly from a Model of a Temple',
		metUrl: 'https://www.metmuseum.org/art/collection/search/544498'
	},
	{
		id: 'pharaoh-hatshepsut',
		date: 'ca. 1479–1458 BCE',
		dateAr: 'حوالي ١٤٧٩–١٤٥٨ ق.م',
		title: 'Pharaoh Hatshepsut',
		titleAr: 'الملكة حتشبسوت',
		period: 'New Kingdom',
		periodAr: 'الدولة الحديثة',
		material: 'Indurated limestone',
		materialAr: 'الحجر الجيري الصلب',
		image: 'https://images.metmuseum.org/CRDImages/eg/web-large/DP-24215-002.jpg',
		alt: 'Seated Statue of Hatshepsut',
		metUrl: 'https://www.metmuseum.org/art/collection/search/544450'
	}
];

export const FEATURED_COLLECTION: ArtifactPreview[] = [
	DEMO_EXAMPLES[0],
	{
		id: 'cat-statuette',
		date: '332–30 BCE',
		dateAr: '٣٣٢–٣٠ ق.م',
		title: 'Cat statuette',
		titleAr: 'تمثال قطة',
		period: 'Ptolemaic Period',
		periodAr: 'العصر البطلمي',
		material: 'Leaded bronze',
		materialAr: 'برونز مرصّص',
		image: 'https://images.metmuseum.org/CRDImages/eg/web-large/DP241036.jpg',
		alt: 'Cat Statuette intended to contain a mummified cat',
		metUrl: 'https://www.metmuseum.org/art/collection/search/544118'
	},
	{
		id: 'hippopotamus-william',
		date: 'ca. 1961–1878 B.C.',
		dateAr: 'حوالي ١٩٦١–١٨٧٨ ق.م',
		title: 'Hippopotamus “William”',
		titleAr: 'فرس النهر «ويليام»',
		period: 'Middle Kingdom',
		periodAr: 'الدولة الوسطى',
		material: 'Faience',
		materialAr: 'الفيانس',
		image: 'https://images.metmuseum.org/CRDImages/eg/web-large/DP248993.jpg',
		alt: 'Hippopotamus ("William")',
		metUrl: 'https://www.metmuseum.org/art/collection/search/544227'
	}
];

export const COPY = {
	en: {
		tagline: 'SEE EGYPT DEEPER',
		demoBanner:
			'Interactive demo · Photos stay on your device. Recognition results are illustrative.',
		nav: {
			identify: 'Identify',
			gallery: 'Gallery',
			explore: 'Explore artifacts',
			signIn: 'Sign in',
			menu: 'Menu',
			langToggle: 'العربية'
		},
		hero: {
			title: 'Egyptian artifact recognition',
			subtitle:
				'See an object. Start a discovery. Take a photo to identify Egyptian artifacts and explore museum records.'
		},
		upload: {
			heading: 'What caught your eye?',
			body: 'Choose a clear photo of one object. You’ll review it before any recognition runs.',
			uploadBtn: 'Upload a photo',
			cameraBtn: 'Take a photo',
			dropHint: 'Or drop an image here · JPG, PNG, WebP · up to 10 MB',
			selectedLabel: 'Selected photo',
			identifyBtn: 'Run recognition',
			clearBtn: 'Choose another',
			matchLabel: 'Illustrative match',
			confidence: '94% visual similarity'
		},
		demo: {
			eyebrow: 'SPHINXES & PHARAOHS',
			tag: 'Demo examples',
			caption: 'The Met collection · Open Access photographs'
		},
		steps: [
			{
				num: '01',
				title: 'Photograph',
				body: 'One object. Clear light. All the details.'
			},
			{
				num: '02',
				title: 'Compare',
				body: 'Review a possible match with your photo.'
			},
			{
				num: '03',
				title: 'Explore',
				body: 'Read the object record. Follow the sources.'
			}
		],
		collection: {
			eyebrow: 'FROM THE COLLECTION',
			heading: 'A few things worth a closer look.',
			browseLink: 'Browse the gallery →',
			exploreObject: 'Explore object ↗',
			credits:
				'Illustrative demo records · Photography and catalog data from The Met Open Access collection.'
		},
		faq: {
			eyebrow: 'BEFORE YOU BEGIN',
			heading: 'Curiosity, with a little context.',
			body: 'A photo can open a door. Sources help you go further.',
			items: [
				{
					q: 'What can I try in this demo?',
					a: 'Upload or capture a photo, review it, and explore an illustrative artifact match alongside Open Access museum records.'
				},
				{
					q: 'How do I take a useful photo?',
					a: 'Use even light, show the entire object, and keep your subject centered against a calm background.'
				},
				{
					q: 'What happens to my photo?',
					a: 'In this demo, it stays in your browser session. Recognition results are illustrative previews.'
				}
			]
		},
		footer: {
			tagline: 'See Egypt deeper. One object at a time.',
			note: 'A frontend demonstration · content awaiting review'
		}
	},
	ar: {
		tagline: 'شاهد مصر بعمق أكبر',
		demoBanner: 'عرض تفاعلي · تبقى الصور على جهازك. نتائج التعرّف توضيحية.',
		nav: {
			identify: 'تعرّف',
			gallery: 'المعرض',
			explore: 'استكشف الآثار',
			signIn: 'تسجيل الدخول',
			menu: 'القائمة',
			langToggle: 'English'
		},
		hero: {
			title: 'التعرّف على الآثار المصرية',
			subtitle:
				'شاهد قطعة أثرية وابدأ رحلة اكتشاف. التقط صورة للتعرّف على القطعة واستعراض سجلات المتاحف.'
		},
		upload: {
			heading: 'ما الذي لفت انتباهك؟',
			body: 'اختر صورة واضحة لقطعة واحدة. ستراجعها قبل بدء التعرّف.',
			uploadBtn: 'رفع صورة',
			cameraBtn: 'التقاط صورة',
			dropHint: 'أو أسقط صورة هنا · JPG, PNG, WebP · حتى ١٠ ميجابايت',
			selectedLabel: 'الصورة المختارة',
			identifyBtn: 'بدء التعرّف',
			clearBtn: 'اختيار صورة أخرى',
			matchLabel: 'تطابق توضيحي',
			confidence: 'تشابه بصري ٩٤٪'
		},
		demo: {
			eyebrow: 'أبو الهول والفراعنة',
			tag: 'أمثلة تجريبية',
			caption: 'مجموعة متحف المتروبوليتان · صور مفتوحة المصدر'
		},
		steps: [
			{
				num: '01',
				title: 'صوّر',
				body: 'قطعة واحدة. إضاءة واضحة. كل التفاصيل.'
			},
			{
				num: '02',
				title: 'قارن',
				body: 'راجع التطابق المحتمل مع صورتك.'
			},
			{
				num: '03',
				title: 'استكشف',
				body: 'اقرأ سجل القطعة وتابع المصادر.'
			}
		],
		collection: {
			eyebrow: 'من المجموعة',
			heading: 'قطع تستحق نظرة أقرب.',
			browseLink: 'تصفح المعرض ←',
			exploreObject: 'استكشف القطعة ↗',
			credits: 'سجلات تجريبية توضيحية · الصور وبيانات الفهرس من مجموعة المتروبوليتان المفتوحة.'
		},
		faq: {
			eyebrow: 'قبل أن تبدأ',
			heading: 'فضول معرفي مع سياق موثوق.',
			body: 'الصورة تفتح الباب، والمصادر تساعدك على التعمّق.',
			items: [
				{
					q: 'ماذا يمكنني تجربته في هذا العرض؟',
					a: 'ارفع صورة أو التقطها، ثم راجعها واستكشف تطابقًا توضيحيًا مع سجلات المتاحف.'
				},
				{
					q: 'كيف ألتقط صورة واضحة؟',
					a: 'استخدم إضاءة متوازنة وأظهر القطعة كاملة في منتصف الإطار.'
				},
				{
					q: 'ماذا يحدث لصورتي؟',
					a: 'في هذا العرض التجريبي تبقى الصورة في جلسة المتصفح فقط.'
				}
			]
		},
		footer: {
			tagline: 'شاهد مصر بعمق أكبر. قطعة تلو الأخرى.',
			note: 'عرض واجهة أمامية · المحتوى قيد المراجعة'
		}
	}
} as const;
