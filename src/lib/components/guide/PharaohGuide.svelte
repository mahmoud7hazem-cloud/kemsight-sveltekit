<script lang="ts">
	import { onMount, tick } from 'svelte';
	import { api, apiConfig, sanitizeUrl, type ChatMessage, type ChatProvider, type Locale } from '#lib/api';
	import { getDictionary } from '#lib/i18n';
	import { appPath, staticAsset } from '#lib/paths';
	import { stoneCells, stonePath, WALL_HEIGHT, WALL_WIDTH } from './stoneWall';
	import type { PharaohPhase, PharaohPose } from './PharaohScene.svelte';
	import './guide.css';
	import './guide-motion.css';

	interface Props {
		locale: Locale;
	}

	type Stage = 'sealed' | PharaohPhase;
	type SceneComponentType = typeof import('./PharaohScene.svelte').default;

	interface FragmentStyle {
		style: string;
	}

	const fragments: FragmentStyle[] = stoneCells.map((cell, index) => {
		const poly = `polygon(${cell.points
			.map(([x, y]) => `${(x / WALL_WIDTH + 0.5) * 100}% ${(0.5 - y / WALL_HEIGHT) * 100}%`)
			.join(',')})`;
		const dx = `${cell.center[0] * 240}px`;
		const dy = `${90 + index * 3}px`;
		const rz = `${(index % 2 ? 1 : -1) * (15 + index * 7)}deg`;
		const rx = `${35 + index * 6}deg`;
		const delay = `${(index % 5) * 18}ms`;
		return {
			style: `--poly:${poly};--dx:${dx};--dy:${dy};--rz:${rz};--rx:${rx};--delay:${delay}`
		};
	});

	let { locale }: Props = $props();

	let dict = $derived(getDictionary(locale));
	let chatConfigured = $derived(Boolean(apiConfig.chatApiUrl.trim()));

	let stage: Stage = $state('sealed');
	let open = $state(false);
	let hidden = $state(false);
	let fallback = $state(false);
	let reduced = $state(false);
	let motionPaused = $state(false);
	let provider: ChatProvider = $state('gemini');
	let draft = $state('');
	let messages: ChatMessage[] = $state([]);
	let busy = $state(false);
	let speaking = $state(false);
	let error = $state('');

	let SceneComponent: SceneComponentType | null = $state(null);
	let sceneLoadStarted = false;

	let launcherEl: HTMLButtonElement | undefined = $state();
	let returnEl: HTMLButtonElement | undefined = $state();
	let inputEl: HTMLTextAreaElement | undefined = $state();
	let panelEl: HTMLElement | undefined = $state();
	let transcriptEl: HTMLDivElement | undefined = $state();

	let revealed = false;
	let requestController: AbortController | null = null;
	let speakingTimer: ReturnType<typeof setTimeout> | undefined;
	const timers: ReturnType<typeof setTimeout>[] = [];

	let pose: PharaohPose = $derived(busy ? 'thinking' : speaking ? 'speaking' : 'idle');

	function clearTimers(): void {
		while (timers.length > 0) {
			const timer = timers.pop();
			if (timer !== undefined) clearTimeout(timer);
		}
		if (speakingTimer !== undefined) {
			clearTimeout(speakingTimer);
			speakingTimer = undefined;
		}
	}

	onMount(() => {
		const media = window.matchMedia('(prefers-reduced-motion: reduce)');
		reduced = media.matches;
		const changed = () => {
			reduced = media.matches;
		};
		media.addEventListener('change', changed);

		return () => {
			media.removeEventListener('change', changed);
			clearTimers();
			requestController?.abort();
			requestController = null;
		};
	});

	$effect(() => {
		if (stage !== 'sealed' && !fallback && !SceneComponent && !sceneLoadStarted) {
			sceneLoadStarted = true;
			import('./PharaohScene.svelte')
				.then((mod) => {
					SceneComponent = mod.default;
				})
				.catch(() => {
					handleFailure();
				});
		}
	});

	$effect(() => {
		if (!open) return;
		const timer = window.setTimeout(() => {
			if (chatConfigured) {
				inputEl?.focus();
			} else {
				panelEl?.focus();
			}
		}, 100);
		return () => window.clearTimeout(timer);
	});

	$effect(() => {
		messages.length;
		busy;
		if (transcriptEl) {
			transcriptEl.scrollTop = transcriptEl.scrollHeight;
		}
	});

	function handleReady(): void {
		if (revealed) return;
		revealed = true;
		if (reduced) {
			stage = 'awake';
			open = true;
		} else {
			stage = 'breaking';
			timers.push(
				setTimeout(() => {
					stage = 'awake';
					open = true;
				}, 2050)
			);
		}
	}

	function handleFailure(): void {
		fallback = true;
		handleReady();
	}

	function awaken(): void {
		if (stage === 'sealed') {
			stage = 'loading';
		} else if (stage === 'awake') {
			if (open) {
				close();
			} else {
				open = true;
			}
		}
	}

	function close(): void {
		open = false;
		requestController?.abort();
		requestController = null;
		busy = false;
		window.setTimeout(() => launcherEl?.focus(), 0);
	}

	function replay(): void {
		close();
		clearTimers();
		revealed = false;
		fallback = false;
		motionPaused = false;
		speaking = false;
		if (!SceneComponent) sceneLoadStarted = false;
		stage = 'sealed';
		hidden = false;
	}

	async function hideGuide(): Promise<void> {
		hidden = true;
		await tick();
		returnEl?.focus();
	}

	async function showGuide(): Promise<void> {
		hidden = false;
		await tick();
		launcherEl?.focus();
	}

	async function send(content = draft): Promise<void> {
		const text = content.trim();
		if (!text || busy || !chatConfigured) return;

		const userMessage: ChatMessage = { role: 'user', content: text };
		const history: ChatMessage[] = [...messages, userMessage].slice(-10);
		messages = history;
		draft = '';
		error = '';
		busy = true;

		const controller = new AbortController();
		requestController = controller;
		const timeout = setTimeout(() => controller.abort(), 30000);

		try {
			const result = await api.chat.sendMessage(
				{ provider, locale, messages: history },
				controller.signal
			);
			if (typeof result.reply !== 'string' || !result.reply.trim()) {
				throw new Error('INVALID_REPLY');
			}
			const safeSources = result.sources
				?.map((source) => ({
					title: source.title,
					url: sanitizeUrl(source.url, apiConfig.chatApiUrl)
				}))
				.filter((source) => source.title);
			messages = [
				...history,
				{
					role: 'assistant',
					content: result.reply.slice(0, 12000),
					sources: safeSources?.length ? safeSources : undefined
				}
			];
			speaking = true;
			if (speakingTimer !== undefined) clearTimeout(speakingTimer);
			speakingTimer = setTimeout(() => {
				speaking = false;
				speakingTimer = undefined;
			}, 2500);
		} catch {
			if (controller.signal.aborted) {
				error = dict.guideChatInterrupted;
			} else {
				error = dict.guideChatError;
			}
			draft = text;
		} finally {
			clearTimeout(timeout);
			busy = false;
			if (requestController === controller) {
				requestController = null;
			}
		}
	}

	function handleDockKeydown(event: KeyboardEvent): void {
		if (event.key === 'Escape' && open) {
			event.stopPropagation();
			close();
		}
	}

	function handleComposerKeydown(event: KeyboardEvent): void {
		if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
			event.preventDefault();
			void send();
		}
	}

	function handleSubmit(event: SubmitEvent): void {
		event.preventDefault();
		void send();
	}

	let launchLabelText = $derived.by(() => {
		if (stage === 'sealed') return dict.guideAwaken;
		if (stage === 'loading') return dict.guideLoading;
		if (stage === 'breaking') return dict.guideBreaking;
		return open ? dict.guideCloseChat : dict.guideTitle;
	});
</script>

{#if hidden}
	<button type="button" class="guide-return" bind:this={returnEl} onclick={showGuide}>
		{dict.guideMeet} <span aria-hidden="true">✦</span>
	</button>
{:else}
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<aside
		class="guide-dock"
		class:chat-open={open}
		data-stage={stage}
		aria-label={dict.guideLabel}
		onkeydown={handleDockKeydown}
	>
		{#if open}
			<div
				id="kemi-chat"
				bind:this={panelEl}
				tabindex="-1"
				class="guide-panel"
				class:is-unavailable={!chatConfigured}
				role="dialog"
				aria-modal="false"
				aria-labelledby="guide-title"
			>
				<header class="guide-panel-header">
					<h2 id="guide-title">{dict.guideTitle}</h2>
					<button
						type="button"
						class="guide-icon-button"
						onclick={close}
						aria-label={dict.guideCloseChat}
					>
						×
					</button>
				</header>

				<div
					class="guide-transcript"
					bind:this={transcriptEl}
					role="log"
					aria-live="polite"
					aria-relevant="additions text"
					aria-label={dict.guideChatMessages}
				>
					<div class="guide-greeting">
						<span class="guide-greeting-icon" aria-hidden="true">☥</span>
						<h3>{dict.guideGreetingTitle}</h3>
						<p>{dict.guideGreetingBody}</p>
					</div>

					{#if !chatConfigured}
						<div class="guide-connection-note">
							<strong>{dict.guideComingSoonTitle}</strong>
							<p>{dict.guideComingSoonBody}</p>
							<a href={appPath(`/${locale}/gallery`)} onclick={close}>
								{dict.guideExploreCollection}
							</a>
						</div>
					{/if}

					{#each messages as message, index (index)}
						<div class={`guide-message ${message.role}`}>
							<span class="guide-message-author">
								{message.role === 'user' ? dict.guideYou : 'Bot Ankh Amon'}
							</span>
							<p>{message.content}</p>
							{#if message.sources?.length}
								<ul class="guide-message-sources">
									{#each message.sources as source, sourceIndex (sourceIndex)}
										<li>
											{#if source.url}
												<a href={source.url} target="_blank" rel="noopener noreferrer">
													{source.title}
												</a>
											{:else}
												<span>{source.title}</span>
											{/if}
										</li>
									{/each}
								</ul>
							{/if}
						</div>
					{/each}

					{#if busy}
						<p class="guide-thinking" role="status">{dict.guideThinking}</p>
					{/if}
				</div>

				{#if error}
					<p class="guide-chat-error" role="alert">{error}</p>
				{/if}

				<form class="guide-chat-form" onsubmit={handleSubmit}>
					<div class="guide-provider-label">
						<label for="guide-provider">{dict.guideProvider}</label>
						<select id="guide-provider" bind:value={provider} disabled={busy}>
							<option value="gemini">Google Gemini</option>
							<option value="nvidia">NVIDIA NIM</option>
						</select>
					</div>

					<div class="guide-composer">
						<label class="guide-sr-only" for="guide-message">{dict.chatPrompt}</label>
						<textarea
							id="guide-message"
							bind:this={inputEl}
							rows={2}
							maxlength={1500}
							bind:value={draft}
							disabled={!chatConfigured || busy}
							placeholder={chatConfigured ? dict.guidePlaceholder : dict.guidePlaceholderOffline}
							onkeydown={handleComposerKeydown}
						></textarea>
						<button
							type="submit"
							disabled={!chatConfigured || busy || !draft.trim()}
							aria-label={dict.guideSend}
						>
							↑
						</button>
					</div>

					<div class="guide-chat-footer">
						<small>{dict.guideDisclaimer}</small>
						<button type="button" onclick={replay}>{dict.guideReplay}</button>
					</div>
				</form>
			</div>
		{/if}

		<div
			class={`guide-stage is-${stage}`}
			class:is-reduced={reduced}
			class:is-fallback={fallback}
		>
			{#if !open}
				<button
					type="button"
					class="guide-hide"
					aria-label={dict.guideHide}
					onclick={hideGuide}
				>
					×
				</button>
			{/if}

			{#if stage === 'awake' && !reduced && !fallback}
				<button
					type="button"
					class="guide-motion-toggle"
					aria-label={motionPaused ? dict.guideResumeMotion : dict.guidePauseMotion}
					onclick={() => (motionPaused = !motionPaused)}
				>
					<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true">
						{#if motionPaused}
							<path d="m8 5 11 7-11 7Z" />
						{:else}
							<path d="M7 5h4v14H7zm6 0h4v14h-4Z" />
						{/if}
					</svg>
				</button>
			{/if}

			<button
				type="button"
				bind:this={launcherEl}
				class="guide-portal"
				onclick={awaken}
				disabled={stage === 'loading' || stage === 'breaking'}
				aria-busy={stage === 'loading' || stage === 'breaking'}
				aria-label={open ? dict.guideCloseChatFull : undefined}
				aria-expanded={open}
				aria-controls={open ? 'kemi-chat' : undefined}
			>
				<div class="pharaoh-reveal" aria-hidden="true">
					{#if stage !== 'sealed'}
						{#if fallback}
							<img
								class="pharaoh-fallback"
								src={staticAsset('/mascot/bot-ankh-amon.webp')}
								width="400"
								height="500"
								alt=""
								aria-hidden="true"
							/>
						{:else}
							<svelte:boundary onerror={() => handleFailure()}>
								{#if SceneComponent}
									<SceneComponent
										reducedMotion={reduced}
										paused={motionPaused}
										phase={stage}
										{pose}
										onReady={handleReady}
										onFailure={handleFailure}
									/>
								{/if}
								{#snippet failed()}{/snippet}
							</svelte:boundary>
						{/if}
					{/if}
				</div>

				{#if stage === 'sealed' || stage === 'loading' || stage === 'breaking'}
					<div class="guide-stone-wall" aria-hidden="true">
						<svg class="stone-surface" viewBox="0 0 156 160">
							<defs>
								<filter id="stone-grain">
									<feTurbulence
										baseFrequency=".62"
										numOctaves="3"
										seed="7"
										stitchTiles="stitch"
									/>
									<feColorMatrix type="saturate" values="0" />
									<feBlend in="SourceGraphic" mode="soft-light" />
								</filter>
							</defs>
							<g filter="url(#stone-grain)">
								{#each stoneCells as cell, index (index)}
									<path
										d={stonePath(cell)}
										fill={['#D1BA90', '#D7C39F', '#CCB58F'][index % 3]}
										stroke="#B39B72"
										stroke-width=".65"
									/>
								{/each}
							</g>
						</svg>

						<div class="stone-grid">
							{#each fragments as fragment, index (index)}
								<span class="stone-piece" style={fragment.style}></span>
							{/each}
						</div>

						<svg class="wall-emblem" viewBox="0 0 80 60" fill="none">
							<path
								d="M12 28Q40 2 68 28Q40 52 12 28ZM18 12Q40-2 64 10M28 40v14m11-14q5 20 17 10"
								stroke="currentColor"
								stroke-width="3"
								stroke-linecap="round"
							/>
							<circle cx="40" cy="28" r="6" fill="currentColor" />
						</svg>

						<svg class="wall-crack" viewBox="0 0 140 130">
							<path
								d="m70 0-8 24 12 16-15 17 12 17-10 24 13 32M59 57 31 68 19 91M74 40l30 10 21-8"
								fill="none"
								stroke="#263A30"
								stroke-width="2"
							/>
						</svg>

						<span class="wall-dust"></span>
					</div>
				{/if}

				<span class="guide-launch-label">
					{launchLabelText}<span aria-hidden="true">{stage === 'sealed' ? ' ↗' : ' ✦'}</span>
				</span>
			</button>
		</div>
	</aside>
{/if}
