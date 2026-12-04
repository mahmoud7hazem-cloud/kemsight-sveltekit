<script lang="ts">
	import '#lib/components/portal/portal.css';
	import {
		api,
		apiConfig,
		ServiceError,
		type ChatMessage,
		type ChatProvider
	} from '#lib/api';
	import { PortalPage } from '#lib/components/layout';
	import { Button, Field, StatusBanner } from '#lib/components/ui';
	import { getDictionary, translateError } from '#lib/i18n';
	import { appPath } from '#lib/paths';
	import type { PageProps } from './$types';

	interface ThreadItem {
		id: string;
		speaker: 'user' | 'assistant';
		text: string;
		sources?: Array<{ title: string; url?: string }>;
	}

	let { data }: PageProps = $props();
	let locale = $derived(data.locale);
	let dict = $derived(getDictionary(locale));
	let hasLiveChat = $derived(Boolean(apiConfig.chatApiUrl.trim()));

	let thread = $state<ThreadItem[]>([]);
	let promptText = $state('');
	let provider = $state<ChatProvider>('gemini');
	let busy = $state(false);
	let errorText = $state<string | null>(null);
	let timerId: number | undefined;
	let abortController: AbortController | null = null;

	$effect(() => {
		return () => {
			if (timerId !== undefined) window.clearTimeout(timerId);
			abortController?.abort();
		};
	});

	async function sendMessage(rawText: string, sample?: 'sphinx' | 'compare') {
		const trimmed = rawText.trim();
		if (!trimmed || busy) return;

		errorText = null;
		if (!sample) promptText = '';

		const userEntry: ThreadItem = {
			id: crypto.randomUUID(),
			speaker: 'user',
			text: trimmed
		};
		thread = [...thread, userEntry];
		busy = true;

		if (hasLiveChat) {
			abortController?.abort();
			const controller = new AbortController();
			abortController = controller;

			const historyPayload: ChatMessage[] = thread.map((item) => ({
				role: item.speaker,
				content: item.text,
				sources: item.sources
			}));

			try {
				const result = await api.chat.sendMessage(
					{ provider, locale, messages: historyPayload },
					controller.signal
				);
				if (controller.signal.aborted) return;
				thread = [
					...thread,
					{
						id: crypto.randomUUID(),
						speaker: 'assistant',
						text: result.reply,
						sources: result.sources
					}
				];
			} catch (failure) {
				if (controller.signal.aborted) return;
				const code = failure instanceof ServiceError ? failure.code : 'UNKNOWN';
				errorText = translateError(code, locale);
			} finally {
				if (!controller.signal.aborted) {
					busy = false;
				}
			}
			return;
		}

		if (timerId !== undefined) window.clearTimeout(timerId);
		timerId = window.setTimeout(() => {
			const response =
				sample === 'sphinx'
					? dict.sampleAnswer
					: sample === 'compare'
						? dict.sampleFollowAnswer
						: dict.chatOffline;

			thread = [
				...thread,
				{
					id: crypto.randomUUID(),
					speaker: 'assistant',
					text: response
				}
			];
			busy = false;
			timerId = undefined;
		}, 250);
	}

	function handleSubmit(event: SubmitEvent) {
		event.preventDefault();
		void sendMessage(promptText);
	}
</script>

<PortalPage title={dict.chat} lead={dict.chatLead} label={dict.phase2}>
	<div class="panel portal-panel stack">
		{#if !hasLiveChat}
			<p class="muted">{dict.chatOffline}</p>
		{/if}

		<div>
			<a href={appPath(`/${locale}/explore?q=${encodeURIComponent(dict.sampleContext)}`)}>
				{dict.sampleContext}
			</a>
		</div>

		<div role="log" aria-label={dict.chat} aria-live="polite" class="stack">
			{#if thread.length > 0}
				<ol class="portal-chat-log">
					{#each thread as message (message.id)}
						<li data-speaker={message.speaker}>
							<p dir="auto">{message.text}</p>
							{#if message.sources?.length}
								<div class="portal-chat-sources">
									{#each message.sources as source (source.title + (source.url ?? ''))}
										{#if source.url}
											<a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
										{:else}
											<span>{source.title}</span>
										{/if}
									{/each}
								</div>
							{/if}
						</li>
					{/each}
				</ol>
			{:else}
				<p>{dict.noConversation}</p>
			{/if}

			{#if busy}
				<p class="muted">{dict.processing}</p>
			{/if}
		</div>

		{#if errorText}
			<StatusBanner tone="error">{errorText}</StatusBanner>
		{/if}

		<div class="actions">
			<Button
				variant="secondary"
				disabled={busy}
				onclick={() => void sendMessage(dict.sampleQuestion, 'sphinx')}
			>
				{dict.sampleQuestion}
			</Button>
			<Button
				variant="secondary"
				disabled={busy}
				onclick={() => void sendMessage(dict.sampleFollowUp, 'compare')}
			>
				{dict.sampleFollowUp}
			</Button>
		</div>

		<form class="portal-form" method="post" onsubmit={handleSubmit}>
			{#if hasLiveChat}
				<Field label={dict.guideProvider} forId="kemi-provider">
					<select id="kemi-provider" name="provider" bind:value={provider} disabled={busy}>
						<option value="gemini">Google Gemini</option>
						<option value="nvidia">NVIDIA NIM</option>
					</select>
				</Field>
			{/if}

			<Field label={dict.chatPrompt} forId="kemi-message" required>
				<textarea
					id="kemi-message"
					name="message"
					bind:value={promptText}
					dir="auto"
					required
					maxlength="800"
				></textarea>
			</Field>

			<div>
				<Button type="submit" {busy}>{dict.chatSend}</Button>
			</div>
		</form>
	</div>
</PortalPage>
