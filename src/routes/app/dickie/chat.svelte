<script lang="ts">
	import { Skeleton } from '#lib/components/ui/skeleton/index.js';
	import SuperRequired from '#lib/components/app/super-required.svelte';
	import DickieAvatar from '#lib/components/app/dickie-avatar.svelte';
	import { settingsHref } from '#lib/client/settings-link.js';
	import { timestamp } from '#lib/dickie/timestamp.js';
	import DickieLive from './live.svelte';
	import MessageReactions from './message-reactions.svelte';
	import type { Reaction } from '#lib/dickie/reactions.js';
	import { SvelteDate, SvelteMap } from 'svelte/reactivity';
	import { tick, untrack } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade, fly } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import { goto } from '$app/navigation';
	import ConversationHistory from './conversation-history.svelte';
	import { Chat } from '@ai-sdk/svelte';
	import { DefaultChatTransport, type UIMessage } from 'ai';
	import { apiFetch, readJsonOrNull } from '#lib/client/api.js';
	import * as Conversation from '#lib/components/ai-elements/conversation/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Confirmation from '#lib/components/ai-elements/confirmation/index.js';
	import MessageActivity from './message-context.svelte';
	import ChatWidget from './chat-widget.svelte';
	import type {
		ChatWidget as Widget,
		MessagePart,
		MessageContext
	} from '#lib/dickie/message-context.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import type { Proposal } from '#lib/dickie/tools.server.js';
	import Plus from '@tabler/icons-svelte/icons/plus';
	import ArrowUp from '@tabler/icons-svelte/icons/arrow-up';
	import Square from '@tabler/icons-svelte/icons/square-filled';
	import MessagePlus from '@tabler/icons-svelte/icons/message-plus';
	import Brain from '@tabler/icons-svelte/icons/brain';
	import Settings from '@tabler/icons-svelte/icons/settings';
	import ChevronRight from '@tabler/icons-svelte/icons/chevron-right';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Item } from '#lib/components/ui/item/index.js';

	import type { PageProps } from './$types';

	let { pageData }: { pageData: PageProps['data'] } = $props();

	type Pending = { id: string; proposal: Proposal };
	type Activity = [emoji: string, label: string] | null;
	type Turn = UIMessage<
		{ createdAt: string; clientId?: string | null },
		{
			proposal: Pending;
			context: MessageContext;
			activity: Activity;
			widget: Widget;
			reaction: Reaction;
		}
	>;
	type HistoryPage = {
		active: { id: string; message: string } | null;
		messages: {
			id: string;
			role: 'assistant' | 'user';
			content: string;
			createdAt: string;
			pending: Pending | null;
			parts: MessagePart[];
			clientMessageId: string | null;
		}[];
		nextBefore: number | null;
	};
	// Capture the keyed chat ID so a late response or voice recap cannot follow navigation.
	const conversationId = untrack(() => pageData.conversationId);
	const encodedId = encodeURIComponent(conversationId);
	const endpoint = '/api/dickie?conversationId=' + encodedId;
	const historyEndpoint = '/api/dickie/history';
	const legacy = $derived(pageData.legacy);
	// Sent automatically as the student on the first visit; its bubble stays hidden.
	const INTRO_PROMPT = 'Hello, I am new. Introduce yourself.';
	let introStarted = false;
	let draft = $state('');
	let input = $state<HTMLTextAreaElement | null>(null);
	let viewport = $state<HTMLDivElement | null>(null);
	let before = $state<number | null>(null);
	let loading = $state(true);
	let changing = $state(false);
	let calling = $state(false);
	let ready = $state(false);
	let access = $state('');
	const locked = $derived(!pageData.dickieIncluded || access === 'plan_required');
	let notice = $state('');
	let deciding = $state(false);
	let decision = $state('');
	let activity = $state<Activity>(null);
	let interrupted = false;
	let waitingForReply = $state(false);
	let queued = $state('');
	const reactions = new SvelteMap<string, Reaction[]>();
	let streamReady = false;
	let disposed = false;
	let background = $state<HistoryPage['active']>(null);
	let refreshTimer: ReturnType<typeof setTimeout>;

	async function checkBackground() {
		if (disposed || !background) return;
		try {
			const res = await apiFetch(endpoint + '&status');
			if (!res.ok) throw new Error();
			const { active } = await res.json();
			if (disposed || !background) return;
			if (active?.id !== background.id) {
				const previous = background;
				const history = await loadHistory();
				if (history && !history.messages.some((m) => m.clientMessageId === previous.id)) {
					if (previous.message !== INTRO_PROMPT)
						draft = [previous.message, draft].filter(Boolean).join('\n\n');
					notice = 'Reply stopped. You can resend your message.';
				}
				if (history) return;
			}
		} catch {
			notice = 'Could not check the reply. Retrying…';
		}
		if (!disposed) refreshTimer = setTimeout(checkBackground, 2000);
	}

	async function stopReply() {
		const id = background?.id ?? replyTo;
		if (!id) return;
		try {
			const res = await apiFetch(endpoint, {
				method: 'PATCH',
				body: JSON.stringify({ stop: id })
			});
			if (!res.ok) throw new Error();
			if (!background && replyTo === id) await chat.stop();
		} catch {
			notice = 'Could not stop the reply. Try again.';
		}
	}

	async function interruptForFollowUp() {
		const id = replyTo;
		try {
			const res = await apiFetch(endpoint, {
				method: 'PATCH',
				body: JSON.stringify({ steer: id })
			});
			if (!res.ok) throw new Error();
		} catch {
			if (replyTo === id && queued) notice = 'Your message will send when this reply finishes.';
		}
	}

	function submitDraft() {
		if (!canSend) return;
		if (!waitingForReply) {
			void send();
			return;
		}
		queued = draft.trim();
		draft = '';
		if (streamReady) void interruptForFollowUp();
	}
	let notesInput = $state<HTMLInputElement>();

	async function insertNotes(event: Event & { currentTarget: HTMLInputElement }) {
		const file = event.currentTarget.files?.[0];
		event.currentTarget.value = '';
		if (!file) return;
		if (!/\.(txt|md|markdown)$/i.test(file.name) || file.size > 32000) {
			notice = 'Choose a text or Markdown file that fits within 8,000 characters.';
			return;
		}
		try {
			const notes = (await file.text()).trim();
			const combined = draft ? draft + '\n\n' + notes : notes;
			if (!notes || combined.length > 8000) {
				notice = notes
					? 'The message and notes together exceed 8,000 characters.'
					: 'This file is empty.';
				return;
			}
			notice = '';
			draft = combined;
			await tick();
			input?.focus();
		} catch {
			notice = 'Could not read the file. Try another text or Markdown file.';
		}
	}

	let composerHeight = $state(0);
	let replyTo = $state<string | null>(null);
	function messageEnter(node: HTMLElement, expand: boolean) {
		if (!expand || prefersReducedMotion.current) return { duration: 0 };

		const bottom = Math.max(0, node.clientHeight - 36);
		return {
			duration: 320,
			easing: (t: number) => 1 - Math.pow(1 - t, 3),
			css: (t: number, u: number) =>
				`clip-path: inset(0 ${u * Math.max(0, node.clientWidth - 64)}px ${u * bottom}px 0 round 20px); opacity: ${0.6 + t * 0.4};`
		};
	}
	let sendAnimation: Animation | undefined;
	function animateSentBubble(id: string, from: DOMRect, textFrom: DOMRect) {
		if (prefersReducedMotion.current || !viewport || !input) return;
		const bubble = viewport.querySelector<HTMLElement>(`[data-message-id="${CSS.escape(id)}"]`);
		if (!bubble) return;
		const to = bubble.getBoundingClientRect();
		if (!to.width || !to.height) return;
		sendAnimation?.cancel();
		const shell = document.createElement('div');
		const style = getComputedStyle(bubble);
		const text = document.createElement('div');
		text.textContent = bubble.textContent;
		Object.assign(text.style, {
			position: 'absolute',
			whiteSpace: 'pre-wrap',
			overflowWrap: 'anywhere',
			font: style.font,
			lineHeight: style.lineHeight
		});
		Object.assign(shell.style, {
			position: 'fixed',
			pointerEvents: 'none',
			zIndex: '50',
			overflow: 'hidden'
		});
		shell.setAttribute('aria-hidden', 'true');
		shell.appendChild(text);
		const finalText = text.cloneNode(true) as HTMLDivElement;
		shell.appendChild(finalText);
		document.body.appendChild(shell);
		const timing = { duration: 300, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' };
		const motion = shell.animate(
			[
				{
					left: `${from.left}px`,
					top: `${from.top}px`,
					width: `${from.width}px`,
					height: `${from.height}px`,
					borderRadius: getComputedStyle(input.closest('form') ?? input).borderRadius,
					backgroundColor: getComputedStyle(input.closest('form') ?? input).backgroundColor
				},
				{
					left: `${to.left}px`,
					top: `${to.top}px`,
					width: `${to.width}px`,
					height: `${to.height}px`,
					borderRadius: style.borderRadius,
					backgroundColor: style.backgroundColor
				}
			],
			{ ...timing, fill: 'both' }
		);
		const start = {
			left: `${textFrom.left - from.left + parseFloat(getComputedStyle(input).paddingLeft)}px`,
			top: `${textFrom.top - from.top + parseFloat(getComputedStyle(input).paddingTop)}px`
		};
		const end = { left: style.paddingLeft, top: style.paddingTop };
		// Keep both text layouts fixed in width while they move and crossfade.
		text.style.width = `${textFrom.width - parseFloat(getComputedStyle(input).paddingLeft) - parseFloat(getComputedStyle(input).paddingRight)}px`;
		text.style.color = getComputedStyle(input).color;
		finalText.style.width = `${to.width - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight)}px`;
		finalText.style.color = style.color;
		const textMotion = [text, finalText].map((layer) =>
			layer.animate([start, end], { ...timing, fill: 'both' })
		);
		const fades = [
			text.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 220, fill: 'both' }),
			finalText.animate([{ opacity: 0 }, { opacity: 1 }], {
				duration: 220,
				fill: 'both'
			})
		];
		const reveal = bubble.animate([{ opacity: 0 }, { opacity: 0 }], {
			duration: 300,
			fill: 'both'
		});
		sendAnimation = motion;
		const cleanup = () => {
			shell.remove();
			textMotion.forEach((animation) => animation.cancel());
			fades.forEach((animation) => animation.cancel());
			reveal.cancel();
		};
		motion.onfinish = cleanup;
		motion.oncancel = cleanup;
	}
	const chat = new Chat<Turn>({
		transport: new DefaultChatTransport<Turn>({
			api: endpoint,
			fetch: async (url, init) => {
				const res = await apiFetch(String(url), init);
				if (!res.ok)
					throw new Error(
						(await readJsonOrNull<{ error: string }>(res))?.error || 'Could not reach Dickie.'
					);
				streamReady = true;
				if (queued) void interruptForFollowUp();
				return res;
			},
			prepareSendMessagesRequest: ({ messages }) => {
				const last = messages.at(-1)!;
				return {
					body: {
						clientMessageId: last.id,
						message: last.parts.find((p) => p.type === 'text')?.text,
						activity: { page: 'dickie' }
					}
				};
			}
		}),
		onData: (part) => {
			if (part.type === 'data-reaction' && replyTo) reactions.set(replyTo, [part.data]);
			if (part.type === 'data-activity') activity = part.data;
		},
		onFinish: ({ isAbort, isError, isDisconnect, finishReason }) => {
			interrupted = isAbort || isError || isDisconnect || !finishReason;
		}
	});
	const busy = $derived(!!background || chat.status === 'submitted' || chat.status === 'streaming');
	const canReply = $derived(
		ready && !legacy && !changing && !calling && !busy && !waitingForReply && !loading && !deciding
	);
	const canSend = $derived(
		ready &&
			!legacy &&
			!changing &&
			!background &&
			!calling &&
			!loading &&
			!deciding &&
			!queued &&
			draft.trim().length > 0 &&
			draft.length <= 8000
	);

	function handleComposerKeydown(event: KeyboardEvent & { currentTarget: HTMLTextAreaElement }) {
		if (event.key !== 'Enter' || event.shiftKey || event.isComposing) return;
		event.preventDefault();
		if (canSend) event.currentTarget.form?.requestSubmit();
	}

	const today = new SvelteDate();
	$effect(() => {
		const midnight = new SvelteDate(today.getTime());
		midnight.setHours(24, 0, 0, 0);
		const timer = setTimeout(() => today.setTime(Date.now()), midnight.getTime() - Date.now());
		return () => clearTimeout(timer);
	});
	const timeline = $derived.by(() => {
		let previous: Date | undefined;
		return chat.messages.flatMap((message) => {
			if (!legacy && message.role === 'user' && message.metadata?.clientId?.startsWith('live:'))
				return [];
			if (
				!message.parts.some(
					(part) =>
						part.type === 'data-widget' ||
						(part.type === 'text' &&
							part.text &&
							!(!legacy && message.role === 'user' && part.text === INTRO_PROMPT))
				)
			)
				return [];
			const at = new SvelteDate(message.metadata?.createdAt ?? '');
			const stamp = timestamp(at, previous, today);
			previous = at;
			return [{ message, stamp }];
		});
	});
	const lastMessage = $derived(chat.messages.at(-1));
	const streamingReply = $derived(
		waitingForReply &&
			lastMessage?.role === 'assistant' &&
			chat.messages.at(-2)?.id === replyTo &&
			lastMessage.parts.some(
				(part) => part.type === 'data-widget' || (part.type === 'text' && part.text)
			)
			? lastMessage
			: undefined
	);
	$effect.pre(() => {
		if (!streamingReply || !viewport) return;
		streamingReply.parts.map((part) => part.type === 'text' && part.text.length);
		const atBottom =
			untrack(() => viewport!.scrollHeight - viewport!.scrollTop - viewport!.clientHeight) < 120;
		if (atBottom) void tick().then(() => viewport?.scrollTo({ top: viewport.scrollHeight }));
	});
	const pending = $derived(
		chat.messages.at(-1)?.parts.find((p) => p.type === 'data-proposal')?.data
	);

	async function loadHistory(cursor: number | null = null) {
		loading = true;
		notice = '';
		try {
			const url = legacy ? historyEndpoint + '?id=' + encodedId : endpoint;
			const res = await apiFetch(url + (cursor ? '&before=' + cursor : ''));
			if (!res.ok) {
				const failure = await readJsonOrNull<{ code?: string; error: string }>(res);
				access = failure?.code ?? '';
				notice = failure?.error ?? 'Could not load Dickie.';
				if (res.status === 403) ready = false;
				return;
			}
			const data: HistoryPage = await res.json();
			if (!cursor) reactions.clear();
			for (const message of data.messages) {
				const emojis = message.parts.flatMap((part) =>
					part.type === 'data-reaction' ? [part.data] : []
				);
				if (emojis.length) reactions.set(message.id, emojis);
			}
			const entries = data.messages.map(
				({ id, role, content, createdAt, clientMessageId, pending, parts }): Turn => ({
					id,
					role,
					metadata: { createdAt, clientId: clientMessageId },
					parts: [
						...(parts.some((part) => part.type === 'data-widget')
							? []
							: [{ type: 'text' as const, text: content }]),
						...parts,
						...(pending ? [{ type: 'data-proposal' as const, data: pending }] : [])
					]
				})
			);
			if (!cursor && !disposed) {
				clearTimeout(refreshTimer);
				background = data.active;
				if (background) {
					if (!entries.some((entry) => entry.metadata?.clientId === background?.id)) {
						entries.push({
							id: background.id,
							role: 'user',
							metadata: { createdAt: new SvelteDate().toISOString() },
							parts: [{ type: 'text', text: background.message }]
						});
					}
					refreshTimer = setTimeout(checkBackground, 1500);
				}
			}
			const height = viewport?.scrollHeight ?? 0;
			chat.messages = cursor ? [...entries, ...chat.messages] : entries;
			before = data.nextBefore;
			ready = true;
			await tick();
			if (viewport)
				viewport.scrollTop = cursor ? viewport.scrollHeight - height : viewport.scrollHeight;
			return data;
		} catch {
			notice = 'Could not load messages. Check your connection and try again.';
		} finally {
			loading = false;
		}
	}
	$effect(() => {
		if (!pageData.dickieIncluded) return;
		disposed = false;
		access = '';
		untrack(
			() =>
				void loadHistory().then((history) => {
					if (
						!disposed &&
						history &&
						pageData.introduce &&
						!legacy &&
						!history.active &&
						!history.messages.length &&
						!introStarted
					) {
						introStarted = true;
						void send(true);
					}
				})
		);
		return () => {
			disposed = true;
			sendAnimation?.cancel();
			clearTimeout(refreshTimer);
		};
	});

	async function send(intro = false, choice?: string, followUp = false) {
		if (intro ? busy || waitingForReply || deciding : choice ? !canReply : !canSend) return;
		let failed = false;
		function restoreDraft() {
			failed = true;
			const unsent = [!intro && (!choice || followUp) ? text : '', queued, draft];
			draft = unsent.filter(Boolean).join('\n\n');
			queued = '';
		}
		const text = intro ? INTRO_PROMPT : (choice ?? draft.trim());
		const id = crypto.randomUUID();
		const composerBounds =
			intro || choice ? undefined : input?.closest('form')?.getBoundingClientRect();
		const textBounds = intro || choice ? undefined : input?.getBoundingClientRect();
		const previous = chat.messages.slice();
		streamReady = false;
		waitingForReply = true;
		replyTo = id;
		if (!intro && !choice) draft = '';
		notice = '';
		decision = '';
		interrupted = false;
		try {
			const result = chat.sendMessage({
				id,
				role: 'user',
				metadata: { createdAt: new SvelteDate().toISOString() },
				parts: [{ type: 'text', text }]
			});
			await tick();
			viewport?.scrollTo({
				top: viewport.scrollHeight,
				behavior: 'instant'
			});
			if (composerBounds && textBounds) animateSentBubble(id, composerBounds, textBounds);
			await result;
			if (disposed) return;
			if (interrupted || chat.error) {
				const reason = chat.error?.message;
				chat.messages = previous;
				chat.clearError();
				const fresh = await loadHistory();
				if (fresh?.active?.id !== id && !fresh?.messages.some((m) => m.clientMessageId === id)) {
					restoreDraft();
					notice = reason || 'Reply stopped. You can resend your message.';
				}
			}
		} catch (error) {
			chat.messages = previous;
			chat.clearError();
			restoreDraft();
			notice = error instanceof Error ? error.message : 'Could not send your message. Try again.';
		} finally {
			activity = null;
			waitingForReply = false;
			streamReady = false;
			if (!failed && queued && !disposed) {
				const next = queued;
				queued = '';
				void send(false, next, true);
			}
			await tick();
			if (!disposed && document.activeElement === document.body) input?.focus();
		}
	}
	async function decide(approve: boolean) {
		if (!pending || deciding || busy) return;
		const id = pending.id;
		deciding = true;
		try {
			const res = await apiFetch(endpoint, {
				method: 'PATCH',
				body: JSON.stringify({ id, approve })
			});
			if (!res.ok) throw new Error();
			if (approve) {
				const { part } = await res.json();
				chat.messages = chat.messages.map((message) =>
					message.id === id
						? {
								...message,
								parts: message.parts.map((old) => (old.type === 'data-proposal' ? part : old))
							}
						: message
				);
				await tick();
				viewport?.scrollTo({ top: viewport.scrollHeight });
			} else {
				decision = 'Skipped.';
			}
		} catch {
			decision =
				'Could not confirm the change. Check your settings or plan before asking Dickie again.';
		} finally {
			deciding = false;
		}
	}
	let menuOpen = $state(false);
	const unavailable = $derived(
		calling || changing || loading || deciding || busy || waitingForReply
	);
	async function startConversation(action: 'create' | 'continue') {
		if (unavailable) return;
		changing = true;
		menuOpen = false;
		notice = '';
		try {
			const res = await apiFetch(historyEndpoint, {
				method: 'POST',
				body: JSON.stringify(action === 'create' ? { action } : { action, id: conversationId })
			});
			const result = await readJsonOrNull<{ id?: string; error?: string }>(res);
			if (!res.ok || !result?.id)
				throw new Error(result?.error || 'Could not start a new conversation.');
			await goto(resolve(`app/dickie?conversationId=${encodeURIComponent(result.id)}`));
		} catch (error) {
			notice = error instanceof Error ? error.message : 'Could not start a new conversation.';
		} finally {
			changing = false;
		}
	}
</script>

<svelte:head><title>Dickie | Free AP Practice</title></svelte:head>
<div class="relative flex h-full min-h-0 flex-col">
	{#if !locked}
		<div
			class="pointer-events-none absolute inset-x-0 top-0 z-[1] flex justify-center bg-gradient-to-b from-background via-background/90 to-transparent pt-2 pb-6"
		>
			<Popover.Root bind:open={menuOpen}>
				<Popover.Trigger
					aria-label="Dickie options"
					class="group pointer-events-auto flex flex-col items-center gap-1 rounded-2xl focus-visible:outline-2 focus-visible:outline-ring"
				>
					<DickieAvatar
						class="size-14"
						state={chat.status === 'submitted'
							? 'thinking'
							: chat.status === 'streaming'
								? 'working'
								: 'idle'}
					/>
					<span
						class="flex items-center rounded-full bg-muted py-1 pr-2 pl-3 text-sm font-medium text-muted-foreground group-hover:text-foreground"
					>
						Dickie<ChevronRight class="size-4 transition-transform group-aria-expanded:rotate-90" />
					</span>
				</Popover.Trigger>
				<Popover.Content
					align="center"
					class="max-h-[min(32rem,70dvh)] w-[min(21rem,92vw)] gap-0 overflow-y-auto p-1"
				>
					<Item
						class="rounded-sm px-3 py-2 disabled:opacity-50"
						disabled={unavailable || !ready}
						onclick={() => startConversation('create')}
					>
						<MessagePlus class="size-4 text-muted-foreground" />New conversation
					</Item>
					<ConversationHistory {conversationId} disabled={unavailable} />
					<Item class="rounded-sm px-3 py-2" href={resolve('app/settings/memory')}>
						<Brain class="size-4 text-muted-foreground" />Memories
					</Item>
					<Item
						class="rounded-sm px-3 py-2"
						data-sveltekit-reset={false}
						href={settingsHref('dickie')}
						onclick={() => (menuOpen = false)}
					>
						<Settings class="size-4 text-muted-foreground" />Dickie settings
					</Item>
				</Popover.Content>
			</Popover.Root>
		</div>
	{/if}
	{#if ready && !locked}
		<Conversation.Root class="min-h-0 flex-1" aria-label="Conversation with Dickie">
			<Conversation.Content
				bind:ref={viewport}
				class="min-h-0 flex-1 gap-0 overflow-y-auto [mask-image:linear-gradient(to_bottom,transparent,black_5rem,black_calc(100%_-_5rem),transparent)] p-0"
			>
				<div
					class="mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-1.5 px-4 pt-28"
					style:padding-bottom={`${composerHeight + 48}px`}
				>
					{#if before}
						<Button
							variant="outline"
							size="sm"
							class="my-3 self-center"
							disabled={loading || waitingForReply || !!background}
							onclick={() => loadHistory(before)}
						>
							{loading ? 'Loading…' : 'Earlier messages'}
						</Button>
					{/if}
					{#if !timeline.length && !loading && !busy && !waitingForReply}
						<p class="mt-8 text-center text-sm text-muted-foreground">
							{legacy ? 'No saved messages in this chat.' : 'What would you like to work on?'}
						</p>
					{/if}
					{#each timeline as { message, stamp }, index (message.id)}
						{const outgoing = $derived(message.role === 'user')}
						{const followsSameRole = $derived(
							!stamp && timeline[index - 1]?.message.role === message.role
						)}
						{const precedesSameRole = $derived(
							!timeline[index + 1]?.stamp && timeline[index + 1]?.message.role === message.role
						)}
						{#if stamp}
							<time
								datetime={message.metadata?.createdAt}
								class="mt-4 mb-1 self-center [font-family:system-ui] text-xs font-normal text-neutral-600 dark:text-neutral-400"
							>
								{stamp}
							</time>
						{/if}
						<MessageReactions
							{endpoint}
							id={outgoing ? (message.metadata?.clientId ?? message.id) : message.id}
							{outgoing}
							disabled={legacy ||
								(waitingForReply && (message.id === replyTo || message.id === streamingReply?.id))}
							selected={reactions.get(message.id) ?? []}
							change={(next) => reactions.set(message.id, next)}
							failed={() => (notice = 'Could not save the reaction. Try again.')}
						>
							<div
								aria-label={outgoing ? 'You' : 'Dickie'}
								role="group"
								data-message-id={message.id}
								class={[
									'rounded-[1.25rem] px-3.5 py-2 text-base [overflow-wrap:anywhere]',
									index > 0 && !followsSameRole && 'mt-2',
									outgoing
										? [
												'self-end bg-primary whitespace-pre-wrap text-primary-foreground',
												followsSameRole && 'rounded-tr-md',
												precedesSameRole && 'rounded-br-md'
											]
										: [
												'bg-muted text-foreground',
												followsSameRole && 'rounded-tl-md',
												precedesSameRole && 'rounded-bl-md'
											]
								]}
								in:messageEnter={message.id === streamingReply?.id}
							>
								{#each message.parts as part, i (i)}
									{#if part.type === 'text' && part.text}
										{#if outgoing}{part.text}{:else}<RichText text={part.text} blocks />{/if}
									{:else if part.type === 'data-widget'}
										<ChatWidget
											widget={part.data}
											active={message.id === lastMessage?.id}
											disabled={!canReply}
											answer={(choice) => void send(false, choice)}
											compose={() => input?.focus()}
										/>
									{/if}
								{/each}
							</div>
						</MessageReactions>
						{#each message.parts as part, i (i)}
							{#if part.type === 'data-context'}
								<MessageActivity context={part.data} />
							{/if}
						{/each}
					{/each}
					{#if background || (waitingForReply && !streamingReply)}
						<span
							role="status"
							in:fly={{ y: 10, duration: prefersReducedMotion.current ? 0 : 240 }}
							class="mt-2 flex w-fit items-center rounded-[1.25rem] bg-muted px-4 py-3"
							aria-label={activity?.[1] ?? 'Dickie is typing'}
						>
							<span
								aria-hidden="true"
								class={[
									'grid h-4 overflow-hidden motion-safe:transition-[width] motion-safe:duration-300 motion-safe:ease-out',
									activity ? 'w-6' : 'w-0'
								]}
							>
								{#if activity}
									{#key activity[0]}
										<span
											class="col-start-1 row-start-1 text-sm leading-4"
											transition:fade={{ duration: prefersReducedMotion.current ? 0 : 180 }}
										>
											{activity[0]}
										</span>
									{/key}
								{/if}
							</span>
							<span class="flex items-center gap-1.5">
								{#each [0, 1, 2] as dot (dot)}
									<span
										aria-hidden="true"
										class="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-[dickie-typing_1.2s_ease-in-out_infinite]"
										style:animation-delay={`${dot * 160}ms`}
									></span>
								{/each}
							</span>
						</span>
					{/if}
					{#if !legacy && pending && !busy}
						{const proposal = $derived(pending.proposal)}
						{#if decision}
							<p role="status" class="text-sm text-muted-foreground">{decision}</p>
						{:else}
							<Confirmation.Root
								approval={{ id: pending.id }}
								state="approval-requested"
								class="max-w-lg rounded-2xl"
							>
								{#if proposal.kind === 'lesson'}
									<strong>Save this lesson?</strong>
									<p>
										{proposal.lesson.title}<br />
										{proposal.lesson.course}{#if proposal.lesson.unit}
											· {proposal.lesson.unit}{/if} · {proposal.lesson.estimateMinutes} min
									</p>
								{:else}
									<strong>
										{proposal.change.action === 'forget'
											? 'Forget this memory?'
											: proposal.change.action === 'update'
												? 'Update this memory?'
												: 'Remember this?'}
									</strong>
									{#if proposal.previous}<p class="text-muted-foreground">
											{proposal.previous}
										</p>{/if}
									{#if proposal.change.action !== 'forget'}<p>{proposal.change.text}</p>{/if}
								{/if}
								<Confirmation.Actions>
									<Confirmation.Action
										variant="ghost"
										disabled={deciding}
										onclick={() => decide(false)}
									>
										Skip
									</Confirmation.Action>
									<Confirmation.Action disabled={deciding} onclick={() => decide(true)}>
										Confirm
									</Confirmation.Action>
								</Confirmation.Actions>
							</Confirmation.Root>
						{/if}
					{/if}
				</div>
			</Conversation.Content>
			<Conversation.ScrollButton
				aria-label="Jump to latest message"
				class="relative border bg-background shadow-none hover:shadow-none"
				style={`bottom: ${composerHeight}px`}
			/>
		</Conversation.Root>
	{:else if locked}
		<div class="flex min-h-0 flex-1 flex-col overflow-y-auto pb-4">
			<div class="my-auto">
				<SuperRequired feature="dickie" />
			</div>
		</div>
	{:else if loading}
		<div
			role="status"
			class="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col overflow-hidden mask-[linear-gradient(to_bottom,transparent_4rem,black_6rem)] px-4 pt-28"
			style:padding-bottom={`${composerHeight + 48}px`}
		>
			<span class="sr-only">Loading conversation with Dickie…</span>
			<div aria-hidden="true" class="flex shrink-0 flex-col gap-3.5">
				<Skeleton
					class="h-10 w-2/5 self-end rounded-[1.25rem] bg-primary/10 motion-reduce:animate-none"
				/>
				<Skeleton class="h-16 w-3/4 rounded-[1.25rem] motion-reduce:animate-none" />
				<Skeleton
					class="h-10 w-1/3 self-end rounded-[1.25rem] bg-primary/10 motion-reduce:animate-none"
				/>
				<Skeleton class="h-22 w-2/3 rounded-[1.25rem] rounded-bl-md motion-reduce:animate-none" />
				<Skeleton
					class="-mt-2 h-10 w-1/2 rounded-[1.25rem] rounded-tl-md motion-reduce:animate-none"
				/>
			</div>
		</div>
	{:else}
		<div class="flex-1"></div>
		<div
			role="status"
			class="mx-auto mb-auto max-w-md px-5 pb-3 text-center text-sm text-muted-foreground"
		>
			{notice}
			{#if access === 'age_required'}<a class="block underline" href={resolve('app/confirm-age')}>
					Confirm age
				</a>
			{:else if access === 'assistant_disabled'}
				<a class="block underline" data-sveltekit-reset="false" href={settingsHref()}>
					Open settings
				</a>
			{:else}<button class="mx-auto block underline" onclick={() => loadHistory()}>
					Retry
				</button>{/if}
		</div>
	{/if}
	{#if !locked && (ready || loading)}
		<div
			class="pointer-events-none absolute inset-x-0 bottom-0 z-10 mx-auto w-full max-w-3xl px-3 pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
			bind:clientHeight={composerHeight}
		>
			<div class="pointer-events-auto">
				{#if notice}
					<p role="status" class="mb-2 px-1 text-sm text-destructive">{notice}</p>
				{/if}
				{#if legacy}
					<div
						class="mx-auto flex w-fit flex-wrap items-center justify-center gap-3 rounded-2xl border bg-background p-3 shadow-sm"
					>
						<div class="text-center text-sm">
							<p>Legacy chat · Read only</p>
							<p class="text-xs text-muted-foreground">
								Continue with up to 40 recent text messages in a new chat.
							</p>
						</div>
						<Button disabled={unavailable || !ready} onclick={() => startConversation('continue')}>
							{changing ? 'Opening…' : 'Continue in Dickie'}
						</Button>
					</div>
				{:else}
					{#if draft.length > 8000}
						<p role="status" class="mb-2 px-1 text-xs text-destructive">
							Shorten your message to 8,000 characters.
						</p>
					{/if}
					{#if queued}
						<p
							role="status"
							class="mb-2 truncate rounded-xl bg-muted px-3 py-2 text-sm text-muted-foreground"
						>
							Sending next · {queued}
						</p>
					{/if}
					<form
						class={calling
							? 'mx-auto w-full max-w-md'
							: 'flex w-full items-end gap-2 rounded-[26px] border border-border/70 bg-background p-2 shadow-[0_2px_12px_rgb(0_0_0/0.08)] transition-colors focus-within:border-foreground/25 dark:bg-card'}
						onsubmit={(event) => {
							event.preventDefault();
							submitDraft();
						}}
					>
						{#if !calling}
							<input
								type="file"
								hidden
								accept=".txt,.md,.markdown"
								bind:this={notesInput}
								onchange={insertNotes}
							/>
							<Button
								type="button"
								variant="ghost"
								size="icon"
								class="size-9 shrink-0 rounded-full bg-muted hover:bg-muted/70"
								aria-label="Insert text or Markdown notes"
								title="Insert text or Markdown notes"
								disabled={!ready}
								onclick={() => notesInput?.click()}
							>
								<Plus class="size-5" />
							</Button>
							<textarea
								bind:this={input}
								bind:value={draft}
								placeholder={waitingForReply ? 'Steer Dickie…' : 'Message Dickie'}
								aria-label="Message"
								rows={1}
								onkeydown={handleComposerKeydown}
								class="field-sizing-content max-h-[min(8rem,30dvh)] min-h-0 min-w-0 flex-1 resize-none bg-transparent px-1 py-1.5 text-base leading-6 outline-none placeholder:text-muted-foreground"
							></textarea>
						{/if}
						{#if pageData.liveVoices.length}
							<DickieLive
								{conversationId}
								voices={pageData.liveVoices}
								bind:calling
								disabled={!canReply || !!pending}
								saved={() => loadHistory()}
							/>
						{/if}
						{#if !calling}
							{#if busy && !canSend && !queued}
								<Button
									type="button"
									size="icon"
									class="size-9 shrink-0 rounded-full"
									aria-label="Stop reply"
									onclick={stopReply}
									disabled={!background && chat.status === 'submitted'}
								>
									<Square />
								</Button>
							{:else}
								<Button
									type="submit"
									size="icon"
									disabled={!canSend}
									class="size-9 shrink-0 rounded-full disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
									aria-label={waitingForReply ? 'Steer reply' : 'Send message'}
								>
									<ArrowUp />
								</Button>
							{/if}
						{/if}
					</form>
				{/if}
			</div>
		</div>
	{/if}
</div>
