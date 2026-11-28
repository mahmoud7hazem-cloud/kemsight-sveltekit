<script lang="ts">
	import KemSightLogo from '#lib/components/KemSightLogo.svelte';
	import { COPY, DEMO_EXAMPLES, FEATURED_COLLECTION, type ArtifactPreview, type Lang } from '#lib/data/home.ts';

	let lang = $state<Lang>('en');
	let menuOpen = $state(false);
	let signInOpen = $state(false);
	let dragActive = $state(false);

	let selectedImage = $state<string | null>(null);
	let selectedName = $state<string | null>(null);
	let matchedArtifact = $state<ArtifactPreview | null>(null);
	let isAnalyzing = $state(false);

	let fileInput: HTMLInputElement | undefined = $state();
	let cameraInput: HTMLInputElement | undefined = $state();

	const t = $derived(COPY[lang]);

	function toggleLang() {
		lang = lang === 'en' ? 'ar' : 'en';
	}

	function handleFiles(files: FileList | null) {
		if (!files || files.length === 0) return;
		const file = files[0];
		if (!file.type.startsWith('image/')) return;
		const reader = new FileReader();
		reader.onload = () => {
			selectedImage = typeof reader.result === 'string' ? reader.result : null;
			selectedName = file.name;
			matchedArtifact = null;
		};
		reader.readAsDataURL(file);
	}

	function onDrop(e: DragEvent) {
		e.preventDefault();
		dragActive = false;
		handleFiles(e.dataTransfer?.files ?? null);
	}

	function runRecognition() {
		if (!selectedImage) return;
		isAnalyzing = true;
		setTimeout(() => {
			matchedArtifact = DEMO_EXAMPLES[0];
			isAnalyzing = false;
		}, 450);
	}

	function testDemoExample(item: ArtifactPreview) {
		selectedImage = item.image;
		selectedName = lang === 'en' ? item.title : item.titleAr;
		matchedArtifact = item;
	}

	function clearSelection() {
		selectedImage = null;
		selectedName = null;
		matchedArtifact = null;
		isAnalyzing = false;
	}
</script>

<div class="page-shell" dir={lang === 'ar' ? 'rtl' : 'ltr'}>
	<!-- Header -->
	<header class="site-header">
		<div class="header-inner">
			<a href="#top" class="brand" id="top">
				<KemSightLogo size={72} />
				<div class="brand-text">
					<span class="brand-name">KemSight</span>
					<small class="brand-tagline">{t.tagline}</small>
				</div>
			</a>

			<div class="header-actions">
				<nav class="main-nav" aria-label="Main navigation">
					<a href="#identify-card" class="nav-link active">{t.nav.identify}</a>
					<a href="#collection" class="nav-link">{t.nav.gallery}</a>
					<a href="#before-you-begin" class="nav-link">{t.nav.explore}</a>
				</nav>

				<button type="button" class="btn-outline" onclick={() => (signInOpen = !signInOpen)}>
					{t.nav.signIn}
				</button>

				<div class="menu-wrap">
					<button
						type="button"
						class="btn-outline"
						aria-expanded={menuOpen}
						onclick={() => (menuOpen = !menuOpen)}
					>
						{t.nav.menu}
					</button>
					{#if menuOpen}
						<div class="menu-dropdown" role="menu">
							<a href="#identify-card" onclick={() => (menuOpen = false)}>{t.nav.identify}</a>
							<a href="#how-it-works" onclick={() => (menuOpen = false)}>{t.steps[0].title}</a>
							<a href="#collection" onclick={() => (menuOpen = false)}>{t.nav.gallery}</a>
							<a href="#before-you-begin" onclick={() => (menuOpen = false)}>{t.nav.explore}</a>
						</div>
					{/if}
				</div>

				<button type="button" class="btn-lang" onclick={toggleLang}>
					{t.nav.langToggle}
				</button>
			</div>
		</div>
	</header>

	<!-- Interactive Demo Notice Bar -->
	<div class="demo-banner">
		<p>{t.demoBanner}</p>
	</div>

	<main class="main-content">
		<!-- Hero + Upload + Demo Examples Section -->
		<section class="hero-section" id="identify-card">
			<div class="hero-grid">
				<div class="hero-left">
					<div class="hero-copy">
						<h1>{t.hero.title}</h1>
						<p class="hero-subtitle">{t.hero.subtitle}</p>
					</div>

					<!-- Demo Examples Figure -->
					<figure class="demo-figure">
						<div class="demo-figure-bar">
							<span class="eyebrow-xs">{t.demo.eyebrow}</span>
							<span class="demo-tag">{t.demo.tag}</span>
						</div>
						<div class="demo-cards">
							{#each DEMO_EXAMPLES as item}
								<a
									href={item.metUrl}
									target="_blank"
									rel="noreferrer"
									class="demo-card"
									onclick={(e) => {
										e.preventDefault();
										testDemoExample(item);
									}}
								>
									<div class="demo-img-wrap">
										<img src={item.image} alt={item.alt} loading="lazy" />
									</div>
									<div class="demo-card-title">
										<span>{lang === 'en' ? item.title : item.titleAr} ↗</span>
									</div>
								</a>
							{/each}
						</div>
						<figcaption class="demo-caption">{t.demo.caption}</figcaption>
					</figure>
				</div>

				<!-- Upload / Recognition Card -->
				<div
					class="upload-card"
					class:drag-active={dragActive}
					role="region"
					aria-label={t.upload.heading}
					ondragover={(e) => {
						e.preventDefault();
						dragActive = true;
					}}
					ondragleave={() => (dragActive = false)}
					ondrop={onDrop}
				>
					<div class="upload-icon-badge" aria-hidden="true">
						<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
							<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
							<circle cx="12" cy="13" r="4" />
						</svg>
					</div>

					{#if !selectedImage}
						<h2>{t.upload.heading}</h2>
						<p class="upload-body">{t.upload.body}</p>

						<div class="upload-actions">
							<button type="button" class="btn-primary" onclick={() => fileInput?.click()}>
								{t.upload.uploadBtn}
							</button>
							<button type="button" class="btn-secondary" onclick={() => cameraInput?.click()}>
								{t.upload.cameraBtn}
							</button>
						</div>

						<p class="drop-hint">{t.upload.dropHint}</p>
					{:else}
						<h2>{t.upload.selectedLabel}</h2>
						<div class="preview-frame">
							<img src={selectedImage} alt={selectedName ?? 'Selected artifact'} />
						</div>
						{#if selectedName}
							<p class="preview-name">{selectedName}</p>
						{/if}

						{#if matchedArtifact}
							<div class="match-box">
								<div class="match-meta">
									<span class="match-badge">{t.upload.matchLabel}</span>
									<span class="match-score">{t.upload.confidence}</span>
								</div>
								<h3>{lang === 'en' ? matchedArtifact.title : matchedArtifact.titleAr}</h3>
								<p>
									{lang === 'en' ? matchedArtifact.period : matchedArtifact.periodAr} ·
									{lang === 'en' ? matchedArtifact.date : matchedArtifact.dateAr} ·
									{lang === 'en' ? matchedArtifact.material : matchedArtifact.materialAr}
								</p>
								<a href={matchedArtifact.metUrl} target="_blank" rel="noreferrer" class="match-link">
									{t.collection.exploreObject}
								</a>
							</div>
						{/if}

						<div class="upload-actions">
							{#if !matchedArtifact}
								<button
									type="button"
									class="btn-primary"
									disabled={isAnalyzing}
									onclick={runRecognition}
								>
									{isAnalyzing ? '...' : t.upload.identifyBtn}
								</button>
							{/if}
							<button type="button" class="btn-secondary" onclick={clearSelection}>
								{t.upload.clearBtn}
							</button>
						</div>
					{/if}

					<input
						bind:this={fileInput}
						type="file"
						accept="image/jpeg,image/png,image/webp"
						class="sr-only"
						onchange={(e) => handleFiles((e.currentTarget as HTMLInputElement).files)}
					/>
					<input
						bind:this={cameraInput}
						type="file"
						accept="image/*"
						capture="environment"
						class="sr-only"
						onchange={(e) => handleFiles((e.currentTarget as HTMLInputElement).files)}
					/>
				</div>
			</div>
		</section>

		<!-- How it works -->
		<section class="steps-section" id="how-it-works">
			<div class="steps-grid">
				{#each t.steps as step}
					<div class="step-item">
						<span class="step-num">{step.num}</span>
						<div>
							<h2>{step.title}</h2>
							<p>{step.body}</p>
						</div>
					</div>
				{/each}
			</div>
		</section>

		<!-- From the Collection -->
		<section class="collection-section" id="collection">
			<div class="collection-header">
				<div>
					<p class="eyebrow">{t.collection.eyebrow}</p>
					<h2>{t.collection.heading}</h2>
				</div>
				<a href="#collection" class="browse-link">{t.collection.browseLink}</a>
			</div>

			<div class="collection-grid">
				{#each FEATURED_COLLECTION as item}
					<article class="artifact-card">
						<a href={item.metUrl} target="_blank" rel="noreferrer" class="artifact-card-link">
							<div class="artifact-img-box">
								<img src={item.image} alt={item.alt} loading="lazy" />
							</div>
							<div class="artifact-meta">
								<p class="artifact-date">{lang === 'en' ? item.date : item.dateAr}</p>
								<h3>{lang === 'en' ? item.title : item.titleAr}</h3>
								<span class="explore-link">{t.collection.exploreObject}</span>
							</div>
						</a>
					</article>
				{/each}
			</div>

			<p class="collection-credits">{t.collection.credits}</p>
		</section>

		<!-- Before You Begin (FAQ) -->
		<section class="faq-section" id="before-you-begin">
			<div class="faq-intro">
				<p class="eyebrow">{t.faq.eyebrow}</p>
				<h2>{t.faq.heading}</h2>
				<p class="faq-body">{t.faq.body}</p>
			</div>

			<div class="faq-list">
				{#each t.faq.items as item}
					<details class="faq-item">
						<summary>
							<span class="faq-caret" aria-hidden="true">▸</span>
							<span>{item.q}</span>
						</summary>
						<p class="faq-answer">{item.a}</p>
					</details>
				{/each}
			</div>
		</section>
	</main>

	<!-- Footer -->
	<footer class="site-footer">
		<div class="footer-inner">
			<div>
				<div class="footer-brand">KemSight</div>
				<p class="footer-tagline">{t.footer.tagline}</p>
			</div>
			<p class="footer-note">{t.footer.note}</p>
		</div>
	</footer>

	{#if signInOpen}
		<div
			class="modal-backdrop"
			role="presentation"
			onclick={() => (signInOpen = false)}
			onkeydown={(e) => e.key === 'Escape' && (signInOpen = false)}
		>
			<div
				class="modal-card"
				role="dialog"
				aria-modal="true"
				tabindex="-1"
				onclick={(e) => e.stopPropagation()}
				onkeydown={(e) => e.stopPropagation()}
			>
				<h3>{t.nav.signIn}</h3>
				<p class="upload-body">
					{lang === 'en'
						? 'Demo preview — sign-in and saved collections are disabled on the landing page demo.'
						: 'معاينة تجريبية — تسجيل الدخول والمجموعات المحفوظة غير مفعّلة في هذا العرض.'}
				</p>
				<button type="button" class="btn-primary" onclick={() => (signInOpen = false)}>
					{lang === 'en' ? 'Close' : 'إغلاق'}
				</button>
			</div>
		</div>
	{/if}
</div>

<style>
	.page-shell {
		min-height: 100vh;
		display: flex;
		flex-direction: column;
		background-color: var(--color-canvas);
		color: var(--color-ink);
	}

	/* Header */
	.site-header {
		background-color: var(--color-surface);
		border-bottom: 1px solid var(--color-line);
	}

	.header-inner {
		max-width: 1278px;
		margin: 0 auto;
		padding: 16px 40px;
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 24px;
		flex-wrap: wrap;
	}

	.brand {
		display: flex;
		align-items: center;
		gap: 16px;
	}

	.brand-text {
		display: flex;
		flex-direction: column;
	}

	.brand-name {
		font-size: 26px;
		font-weight: 700;
		line-height: 1.15;
		color: var(--color-ink);
		letter-spacing: -0.02em;
	}

	.brand-tagline {
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.14em;
		color: var(--color-muted);
		margin-top: 4px;
	}

	.header-actions {
		display: flex;
		align-items: center;
		gap: 16px;
		flex-wrap: wrap;
	}

	.main-nav {
		display: flex;
		align-items: center;
		gap: 22px;
	}

	.nav-link {
		font-size: 14px;
		font-weight: 500;
		color: var(--color-ink);
		padding: 8px 0;
		border-bottom: 2px solid transparent;
		transition: border-color 0.15s ease, color 0.15s ease;
	}

	.nav-link:hover,
	.nav-link.active {
		color: var(--color-primary);
		border-bottom-color: var(--color-gold);
	}

	.btn-outline {
		height: 44px;
		padding: 0 14px;
		background: var(--color-surface);
		color: var(--color-ink);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-sm);
		font-size: 14px;
		font-weight: 500;
	}

	.btn-outline:hover {
		background: var(--color-sand);
	}

	.btn-lang {
		height: 48px;
		padding: 0 16px;
		background: var(--color-header);
		color: var(--color-surface);
		border: 1px solid var(--color-header);
		border-radius: var(--radius-sm);
		font-size: 14px;
		font-weight: 500;
	}

	.btn-lang:hover {
		background: var(--color-primary);
	}

	.menu-wrap {
		position: relative;
	}

	.menu-dropdown {
		position: absolute;
		top: calc(100% + 8px);
		inset-inline-end: 0;
		min-width: 200px;
		background: var(--color-surface);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-md);
		box-shadow: 0 10px 25px rgba(20, 63, 60, 0.12);
		padding: 8px;
		display: flex;
		flex-direction: column;
		z-index: 20;
	}

	.menu-dropdown a {
		padding: 10px 12px;
		font-size: 14px;
		border-radius: var(--radius-sm);
	}

	.menu-dropdown a:hover {
		background: var(--color-sand);
	}

	/* Demo Banner */
	.demo-banner {
		background-color: var(--color-sand);
		border-bottom: 1px solid var(--color-line);
		padding: 8px 20px;
		text-align: center;
	}

	.demo-banner p {
		margin: 0;
		font-size: 13px;
		color: var(--color-ink);
	}

	/* Main */
	.main-content {
		width: 100%;
		max-width: 1278px;
		margin: 0 auto;
		padding: 40px 40px 64px;
		flex: 1;
	}

	/* Hero Section */
	.hero-section {
		background: var(--color-surface);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-md);
		padding: 44px;
	}

	.hero-grid {
		display: grid;
		grid-template-columns: minmax(0, 1.3fr) minmax(320px, 450px);
		gap: 48px;
		align-items: start;
	}

	.hero-copy h1 {
		margin: 0;
		font-size: clamp(34px, 4vw, 52px);
		line-height: 1.12;
		font-weight: 700;
		letter-spacing: -0.025em;
		color: var(--color-ink);
	}

	.hero-subtitle {
		margin: 18px 0 0;
		max-width: 480px;
		font-size: 16px;
		line-height: 1.55;
		color: var(--color-muted);
	}

	/* Demo Figure */
	.demo-figure {
		margin: 32px 0 0;
		border: 1px solid var(--color-line);
		border-radius: var(--radius-sm);
		background: var(--color-canvas);
		overflow: hidden;
	}

	.demo-figure-bar {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 10px 16px;
		border-bottom: 1px solid var(--color-line);
		background: var(--color-surface);
	}

	.eyebrow-xs {
		font-size: 11px;
		font-weight: 600;
		letter-spacing: 0.1em;
		color: var(--color-muted);
	}

	.demo-tag {
		font-size: 11px;
		font-weight: 500;
		color: var(--color-primary);
	}

	.demo-cards {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}

	.demo-card {
		display: flex;
		flex-direction: column;
		border-inline-end: 1px solid var(--color-line);
		background: var(--color-surface);
		transition: background-color 0.15s ease;
	}

	.demo-card:last-child {
		border-inline-end: none;
	}

	.demo-card:hover {
		background: var(--color-canvas);
	}

	.demo-img-wrap {
		padding: 12px 10px 0;
		height: 192px;
	}

	.demo-img-wrap img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		border-radius: 2px;
	}

	.demo-card-title {
		padding: 12px 16px;
		font-size: 14px;
		font-weight: 500;
		color: var(--color-ink);
	}

	.demo-caption {
		padding: 10px 16px;
		font-size: 12px;
		color: var(--color-muted);
		border-top: 1px solid var(--color-line);
		background: var(--color-surface);
	}

	/* Upload Card */
	.upload-card {
		background: var(--color-canvas);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-md);
		padding: 32px;
		display: flex;
		flex-direction: column;
		gap: 14px;
		transition: border-color 0.15s ease, background-color 0.15s ease;
	}

	.upload-card.drag-active {
		border-color: var(--color-primary);
		background: var(--color-sand);
	}

	.upload-icon-badge {
		width: 48px;
		height: 48px;
		border-radius: var(--radius-sm);
		background: var(--color-surface);
		border: 1px solid var(--color-line);
		display: grid;
		place-items: center;
		color: var(--color-primary);
	}

	.upload-card h2 {
		margin: 4px 0 0;
		font-size: 26px;
		font-weight: 600;
		line-height: 1.25;
	}

	.upload-body {
		margin: 0;
		font-size: 15px;
		color: var(--color-muted);
	}

	.upload-actions {
		display: flex;
		flex-direction: column;
		gap: 12px;
		margin-top: 6px;
	}

	.btn-primary {
		height: 50px;
		padding: 0 20px;
		background: var(--color-primary);
		color: var(--color-surface);
		border: 1px solid var(--color-primary);
		border-radius: var(--radius-sm);
		font-size: 15px;
		font-weight: 600;
	}

	.btn-primary:hover {
		background: var(--color-primary-hover);
	}

	.btn-secondary {
		height: 50px;
		padding: 0 20px;
		background: var(--color-surface);
		color: var(--color-ink);
		border: 1px solid var(--color-border);
		border-radius: var(--radius-sm);
		font-size: 15px;
		font-weight: 500;
	}

	.btn-secondary:hover {
		background: var(--color-sand);
	}

	.drop-hint {
		margin: 4px 0 0;
		font-size: 13px;
		color: var(--color-muted);
	}

	.preview-frame {
		border: 1px solid var(--color-line);
		border-radius: var(--radius-sm);
		overflow: hidden;
		background: var(--color-surface);
		max-height: 220px;
	}

	.preview-frame img {
		width: 100%;
		height: 220px;
		object-fit: cover;
	}

	.preview-name {
		margin: 0;
		font-size: 13px;
		color: var(--color-muted);
		word-break: break-word;
	}

	.match-box {
		background: var(--color-surface);
		border: 1px solid var(--color-gold);
		border-radius: var(--radius-sm);
		padding: 14px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.match-meta {
		display: flex;
		justify-content: space-between;
		align-items: center;
		font-size: 12px;
	}

	.match-badge {
		font-weight: 600;
		color: var(--color-primary);
	}

	.match-score {
		color: var(--color-muted);
	}

	.match-box h3 {
		margin: 0;
		font-size: 17px;
	}

	.match-box p {
		margin: 0;
		font-size: 13px;
		color: var(--color-muted);
	}

	.match-link {
		font-size: 13px;
		font-weight: 600;
		color: var(--color-primary);
		margin-top: 2px;
	}

	/* How it works */
	.steps-section {
		margin-top: 40px;
		border-top: 1px solid var(--color-line);
		border-bottom: 1px solid var(--color-line);
		padding: 32px 0;
	}

	.steps-grid {
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 32px;
	}

	.step-item {
		display: flex;
		align-items: flex-start;
		gap: 16px;
	}

	.step-num {
		font-size: 12px;
		font-weight: 600;
		color: var(--color-gold);
		padding-top: 5px;
	}

	.step-item h2 {
		margin: 0;
		font-size: 22px;
		font-weight: 600;
	}

	.step-item p {
		margin: 6px 0 0;
		font-size: 14px;
		color: var(--color-muted);
		max-width: 220px;
	}

	/* Collection */
	.collection-section {
		padding: 64px 0 48px;
		border-bottom: 1px solid var(--color-line);
	}

	.collection-header {
		display: flex;
		justify-content: space-between;
		align-items: flex-end;
		gap: 20px;
		flex-wrap: wrap;
	}

	.eyebrow {
		margin: 0;
		font-size: 12px;
		font-weight: 600;
		letter-spacing: 0.1em;
		color: var(--color-muted);
	}

	.collection-header h2,
	.faq-intro h2 {
		margin: 12px 0 0;
		font-size: clamp(26px, 3vw, 34px);
		font-weight: 600;
		line-height: 1.2;
	}

	.browse-link {
		font-size: 14px;
		font-weight: 500;
		color: var(--color-primary);
		padding: 8px 0;
	}

	.browse-link:hover {
		text-decoration: underline;
	}

	.collection-grid {
		margin-top: 28px;
		display: grid;
		grid-template-columns: repeat(3, minmax(0, 1fr));
		gap: 24px;
	}

	.artifact-card-link {
		display: flex;
		flex-direction: column;
	}

	.artifact-img-box {
		background: var(--color-surface);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-sm);
		height: 348px;
		overflow: hidden;
	}

	.artifact-img-box img {
		width: 100%;
		height: 100%;
		object-fit: cover;
		transition: transform 0.25s ease;
	}

	.artifact-card-link:hover .artifact-img-box img {
		transform: scale(1.02);
	}

	.artifact-meta {
		padding-top: 18px;
		display: flex;
		flex-direction: column;
		gap: 6px;
	}

	.artifact-date {
		margin: 0;
		font-size: 13px;
		color: var(--color-muted);
	}

	.artifact-meta h3 {
		margin: 0;
		font-size: 24px;
		font-weight: 600;
		line-height: 1.25;
	}

	.explore-link {
		font-size: 13px;
		font-weight: 500;
		color: var(--color-primary);
		margin-top: 4px;
	}

	.collection-credits {
		margin: 28px 0 0;
		font-size: 13px;
		color: var(--color-muted);
	}

	/* FAQ */
	.faq-section {
		padding: 48px 0 0;
		display: grid;
		grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
		gap: 64px;
		align-items: start;
	}

	.faq-body {
		margin: 14px 0 0;
		max-width: 340px;
		font-size: 15px;
		color: var(--color-muted);
	}

	.faq-list {
		display: flex;
		flex-direction: column;
	}

	.faq-item {
		border-bottom: 1px solid var(--color-line);
	}

	.faq-item:first-child {
		border-top: 1px solid var(--color-line);
	}

	.faq-item summary {
		list-style: none;
		padding: 20px 0;
		display: flex;
		align-items: center;
		gap: 12px;
		font-size: 16px;
		font-weight: 500;
		cursor: pointer;
	}

	.faq-item summary::-webkit-details-marker {
		display: none;
	}

	.faq-caret {
		color: var(--color-gold);
		transition: transform 0.15s ease;
	}

	.faq-item[open] .faq-caret {
		transform: rotate(90deg);
	}

	.faq-answer {
		margin: 0 0 20px;
		padding-inline-start: 22px;
		font-size: 14px;
		color: var(--color-muted);
		line-height: 1.55;
	}

	/* Footer */
	.site-footer {
		border-top: 1px solid var(--color-line);
		background: var(--color-surface);
	}

	.footer-inner {
		max-width: 1160px;
		margin: 0 auto;
		padding: 28px 40px;
		display: flex;
		justify-content: space-between;
		align-items: center;
		gap: 20px;
		flex-wrap: wrap;
	}

	.footer-brand {
		font-size: 22px;
		font-weight: 700;
		color: var(--color-ink);
	}

	.footer-tagline {
		margin: 4px 0 0;
		font-size: 14px;
		color: var(--color-muted);
	}

	.footer-note {
		margin: 0;
		font-size: 13px;
		color: var(--color-muted);
	}

	/* Modal */
	.modal-backdrop {
		position: fixed;
		inset: 0;
		background: rgba(20, 63, 60, 0.45);
		display: grid;
		place-items: center;
		padding: 20px;
		z-index: 50;
	}

	.modal-card {
		background: var(--color-surface);
		border: 1px solid var(--color-line);
		border-radius: var(--radius-md);
		padding: 28px;
		max-width: 400px;
		width: 100%;
		display: flex;
		flex-direction: column;
		gap: 16px;
	}

	.modal-card h3 {
		margin: 0;
		font-size: 22px;
	}

	.sr-only {
		position: absolute;
		width: 1px;
		height: 1px;
		padding: 0;
		margin: -1px;
		overflow: hidden;
		clip: rect(0, 0, 0, 0);
		white-space: nowrap;
		border: 0;
	}

	@media (max-width: 980px) {
		.hero-grid,
		.collection-grid,
		.steps-grid,
		.faq-section {
			grid-template-columns: 1fr;
		}

		.hero-section {
			padding: 24px;
		}

		.header-inner,
		.main-content,
		.footer-inner {
			padding-inline: 20px;
		}
	}

	@media (max-width: 600px) {
		.demo-cards {
			grid-template-columns: 1fr;
		}

		.demo-card {
			border-inline-end: none;
			border-bottom: 1px solid var(--color-line);
		}

		.demo-card:last-child {
			border-bottom: none;
		}
	}
</style>
