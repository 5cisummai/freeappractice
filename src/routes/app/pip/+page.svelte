<script lang="ts">
	import { SvelteDate } from 'svelte/reactivity';
	import { onMount, tick } from 'svelte';
	import { prefersReducedMotion } from 'svelte/motion';
	import { fade } from 'svelte/transition';
	import { resolve } from '$app/paths';
	import { Chat } from '@ai-sdk/svelte';
	import { DefaultChatTransport, type UIMessage } from 'ai';
	import { apiFetch, readJsonOrNull } from '#lib/client/api.js';
	import * as Conversation from '#lib/components/ai-elements/conversation/index.js';
	import * as Message from '#lib/components/ai-elements/message/index.js';
	import * as Prompt from '#lib/components/ai-elements/prompt-input/index.js';
	import * as Confirmation from '#lib/components/ai-elements/confirmation/index.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import type { Proposal } from '#lib/pip/tools.server.js';
	import ArrowUp from '@tabler/icons-svelte/icons/arrow-up';
	import Square from '@tabler/icons-svelte/icons/square-filled';
	import ChevronRight from '@tabler/icons-svelte/icons/chevron-right';

	type Pending = { id: string; proposal: Proposal };
	type Turn = UIMessage<unknown, { proposal: Pending }>;
	type HistoryPage = {
		messages: {
			id: string;
			role: 'assistant' | 'user';
			content: string;
			pending: Pending | null;
			clientMessageId: string | null;
		}[];
		nextBefore: number | null;
	};
	const endpoint = '/api/super/pip';
	let draft = $state('');
	let input = $state<HTMLTextAreaElement | null>(null);
	let viewport = $state<HTMLDivElement | null>(null);
	let before = $state<number | null>(null);
	let loading = $state(true);
	let ready = $state(false);
	let access = $state('');
	let notice = $state('');
	let deciding = $state(false);
	let decision = $state('');
	let interrupted = false;
	let waitingForReply = $state(false);
	let revealReplyId = $state<string | null>(null);
	function messageEnter(node: HTMLElement, expand: boolean) {
		if (!expand || prefersReducedMotion.current) return { duration: 0 };
		const bubble = node.firstElementChild?.firstElementChild?.getBoundingClientRect();
		if (!bubble) return { duration: 0 };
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
		const motion = shell.animate([
			{
				left: `${from.left}px`, top: `${from.top}px`,
				width: `${from.width}px`, height: `${from.height}px`,
				borderRadius: getComputedStyle(input.closest('form') ?? input).borderRadius,
				backgroundColor: getComputedStyle(document.body).backgroundColor
			},
			{
				left: `${to.left}px`, top: `${to.top}px`,
				width: `${to.width}px`, height: `${to.height}px`,
				borderRadius: style.borderRadius, backgroundColor: style.backgroundColor
			}
		], { ...timing, fill: 'both' });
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
				duration: 220, fill: 'both'
			})
		];
		const reveal = bubble.animate([{ opacity: 0 }, { opacity: 0 }], {
			duration: 300, fill: 'both'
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
						(await readJsonOrNull<{ error: string }>(res))?.error || 'Could not reach Pip.'
					);
				return res;
			},
			prepareSendMessagesRequest: ({ messages }) => {
				const last = messages.at(-1)!;
				return {
					body: {
						clientMessageId: last.id,
						message: last.parts.find((p) => p.type === 'text')?.text,
						activity: { page: 'pip' }
					}
				};
			}
		}),
		onFinish: ({ isAbort, isError, isDisconnect, finishReason }) => {
			interrupted = isAbort || isError || isDisconnect || !finishReason;
		}
	});
	const busy = $derived(chat.status === 'submitted' || chat.status === 'streaming');
	const pending = $derived(
		chat.messages.at(-1)?.parts.find((p) => p.type === 'data-proposal')?.data
	);

	async function loadHistory(cursor: number | null = null) {
		loading = true;
		notice = '';
		try {
			const res = await apiFetch(endpoint + (cursor ? '?before=' + cursor : ''));
			if (!res.ok) {
				const failure = await readJsonOrNull<{ code?: string; error: string }>(res);
				access = failure?.code ?? '';
				notice = failure?.error ?? 'Could not load Pip.';
				if (res.status === 403) ready = false;
				return;
			}
			const data: HistoryPage = await res.json();
			const entries = data.messages.map(({ id, role, content, pending }): Turn => ({
				id,
				role,
				parts: [
					{ type: 'text', text: content },
					...(pending ? [{ type: 'data-proposal' as const, data: pending }] : [])
				]
			}));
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
	onMount(() => {
		void loadHistory();
		return () => {
			sendAnimation?.cancel();
			void chat.stop();
		};
	});

	async function send() {
		const text = draft.trim();
		if (!text || busy || loading || deciding || text.length > 8000) return;
		const id = crypto.randomUUID();
		const composerBounds = input?.closest('form')?.getBoundingClientRect();
		const textBounds = input?.getBoundingClientRect();
		const previous = chat.messages.slice();
		waitingForReply = true;
		draft = '';
		notice = '';
		decision = '';
		interrupted = false;
		try {
			const result = chat.sendMessage({ id, role: 'user', parts: [{ type: 'text', text }] });
			await tick();
			viewport?.scrollTo({
				top: viewport.scrollHeight,
				behavior: 'instant'
			});
			if (composerBounds && textBounds) animateSentBubble(id, composerBounds, textBounds);
			await result;
			if (chat.messages.at(-1)?.role === 'assistant') revealReplyId = chat.messages.at(-1)!.id;
			if (interrupted || chat.error) {
				const reason = chat.error?.message;
				chat.messages = previous;
				chat.clearError();
				const fresh = await loadHistory();
				if (!fresh?.messages.some((m) => m.clientMessageId === id)) {
					draft = text;
					notice = reason || 'Reply stopped. You can resend your message.';
				}
			}
		} catch (error) {
			chat.messages = previous;
			chat.clearError();
			draft = text;
			notice = error instanceof Error ? error.message : 'Could not send your message. Try again.';
		} finally {
			waitingForReply = false;
			await tick();
			if (document.activeElement === document.body) input?.focus();
		}
	}
	async function decide(approve: boolean) {
		if (!pending || deciding || busy) return;
		deciding = true;
		try {
			const res = await apiFetch(endpoint, {
				method: 'PATCH',
				body: JSON.stringify({ id: pending.id, approve })
			});
			if (!res.ok) throw new Error();
			decision = approve
				? pending.proposal.kind === 'plan'
					? 'Added to your plan.'
					: 'Memory updated.'
				: 'Skipped.';
		} catch {
			decision =
				'Could not confirm the change. Check your settings or plan before asking Pip again.';
		} finally {
			deciding = false;
		}
	}
	function taskDate(start: string, day: number) {
		const date = new SvelteDate(start + 'T12:00:00');
		date.setDate(date.getDate() + day);
		return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
	}
</script>

<svelte:head><title>Pip | Free AP Practice</title></svelte:head>
<div class="relative flex h-full min-h-0 flex-col">
	<div
		class="pointer-events-none absolute inset-x-0 top-0 z-[1] flex justify-center bg-gradient-to-b from-background via-background/90 to-transparent pt-2 pb-6"
	>
		<a
			href={resolve('app/settings/memory')}
			aria-label="Pip memory settings"
			class="pointer-events-auto flex flex-col items-center gap-1 rounded-2xl"
		>
			<svg aria-hidden="true" class="size-10" viewBox="0 0 24 24" shape-rendering="crispEdges">
				<path fill="#80afe1" d="M8 3h8v2h3v3h2v13h-3v-2h-3v3h-3v-2H9v2H6v-3H3V8h2V5h3z" />
				<path
					fill="#213351"
					d="M8 1h8v1H8zM5 2h3v2H5zM16 2h3v2h-3zM3 4h2v6H3zM19 4h2v6h-2zM1 9h4v6H1zM19 9h4v6h-4zM7 9h2v3H7zM15 9h2v3h-2zM10 14h4v1h-4z"
				/>
				<path fill="#ffcf92" d="M5 13h3v1H5zM16 13h3v1h-3z" />
			</svg>
			<span
				class="flex items-center rounded-full bg-background px-2 py-0.5 text-sm font-semibold shadow-sm"
				>Pip<ChevronRight class="size-3 text-muted-foreground" /></span
			>
		</a>
	</div>
	{#if ready}
		<Conversation.Root class="min-h-0 flex-1" aria-label="Conversation with Pip">
			<Conversation.Content bind:ref={viewport} class="min-h-0 flex-1 gap-0 overflow-y-auto p-0">
				<div class="mx-auto flex w-full max-w-3xl shrink-0 flex-col gap-3 px-4 pt-24 pb-8">
					{#if before}
						<button
							class="self-center text-sm text-muted-foreground hover:underline"
							disabled={loading}
							onclick={() => loadHistory(before)}
							>{loading ? 'Loading…' : 'Earlier messages'}</button
						>
					{/if}
					{#if !chat.messages.length}
						<Message.Root from="assistant"
							><Message.Content class="rounded-[1.25rem] bg-muted px-3.5 py-2 text-sm"
								>Hey, I’m Pip. What are you studying today?</Message.Content
							></Message.Root
						>
					{/if}
					{#each chat.messages as message (message.id)}
						{@const hasText = message.parts.some((part) => part.type === 'text' && part.text)}
						{#if (hasText || message.role === 'user') && !(waitingForReply && message.role === 'assistant' && message.id === chat.messages.at(-1)?.id)}
							<div
								class="flex w-full"
								in:messageEnter={message.id === revealReplyId}
							>
								<Message.Root
									from={message.role}
									class="max-w-[88%]"
									aria-label={message.role === 'user' ? 'You' : 'Pip'}
								>
									{#each message.parts as part, i (i)}
										{#if part.type === 'text' && part.text}
											<Message.Content
												data-message-id={message.role === 'user' ? message.id : undefined}
												class="rounded-[1.25rem] bg-muted px-3.5 py-2 text-sm leading-relaxed [overflow-wrap:anywhere] group-[.is-user]:rounded-[1.25rem] group-[.is-user]:bg-primary group-[.is-user]:px-3.5 group-[.is-user]:py-2 group-[.is-user]:whitespace-pre-wrap group-[.is-user]:text-primary-foreground"
											>
												{#if message.role === 'user'}{part.text}{:else}<RichText
														text={part.text}
														blocks
													/>{/if}
											</Message.Content>
										{/if}
									{/each}
								</Message.Root>
							</div>
						{/if}
					{/each}
					{#if waitingForReply && chat.messages.at(-1)?.role === 'assistant'}
						<span
							role="status"
							in:fade={{ duration: prefersReducedMotion.current ? 0 : 160 }}
							class="flex w-fit items-center gap-1.5 rounded-[1.25rem] bg-muted px-4 py-3"
							aria-label="Pip is typing"
						>
							{#each [0, 1, 2] as dot (dot)}
								<span
									aria-hidden="true"
									class="size-1.5 rounded-full bg-muted-foreground motion-safe:animate-[pip-typing_1.2s_ease-in-out_infinite]"
									style:animation-delay={`${dot * 160}ms`}
								></span>
							{/each}
						</span>
					{/if}
					{#if pending && !busy}
						{@const proposal = pending.proposal}
						{#if decision}
							<p role="status" class="text-sm text-muted-foreground">{decision}</p>
						{:else}
							<Confirmation.Root
								approval={{ id: pending.id }}
								state="approval-requested"
								class="max-w-lg rounded-2xl"
							>
								{#if proposal.kind === 'plan'}
									<strong>Add to your study plan?</strong>
									{#each proposal.tasks as task, i (i)}
										<p>
											{taskDate(proposal.startsOn, task.day)} · {task.minutes} min · {task.mode.toUpperCase()}<br
											/>{task.course} · {task.unit}
										</p>
									{/each}
								{:else}
									<strong
										>{proposal.change.action === 'forget'
											? 'Forget this memory?'
											: proposal.change.action === 'update'
												? 'Update this memory?'
												: 'Remember this?'}</strong
									>
									{#if proposal.previous}<p class="text-muted-foreground">
											{proposal.previous}
										</p>{/if}
									{#if proposal.change.action !== 'forget'}<p>{proposal.change.text}</p>{/if}
								{/if}
								<Confirmation.Actions>
									<Confirmation.Action
										variant="ghost"
										disabled={deciding}
										onclick={() => decide(false)}>Skip</Confirmation.Action
									>
									<Confirmation.Action disabled={deciding} onclick={() => decide(true)}
										>Confirm</Confirmation.Action
									>
								</Confirmation.Actions>
							</Confirmation.Root>
						{/if}
					{/if}
				</div>
			</Conversation.Content>
			<Conversation.ScrollButton aria-label="Jump to latest message" />
		</Conversation.Root>
	{:else}
		<div class="flex-1"></div>
	{/if}
	{#if notice || !ready}
		<div
			role="status"
			class={[
				'mx-auto max-w-md px-5 pb-3 text-center text-sm text-muted-foreground',
				!ready && 'mb-auto'
			]}
		>
			{notice || 'Loading Pip…'}
			{#if !ready && !loading}
				{#if access === 'subscription_required'}<a class="block underline" href={resolve('app/super/setup')}
						>See Super</a
					>
				{:else if access === 'age_required'}<a
						class="block underline"
						href={resolve('app/confirm-age')}>Confirm age</a
					>
				{:else if access === 'assistant_disabled'}<a
						class="block underline"
						href={resolve('app/settings')}>Open settings</a
					>
				{:else}<button class="mx-auto block underline" onclick={() => loadHistory()}>Retry</button
					>{/if}
			{/if}
		</div>
	{/if}
	{#if ready}
		<div class="mx-auto w-full max-w-3xl px-4 pb-[max(0.875rem,env(safe-area-inset-bottom))]">
			<Prompt.Root
				onSubmit={send}
				clearOnSubmit={false}
				maxFiles={0}
				class="flex items-end gap-2 rounded-[1.625rem] border-border/70 p-2 shadow-sm focus-within:border-foreground/25"
			>
				<Prompt.Textarea
					bind:ref={input}
					bind:value={draft}
					disabled={busy}
					placeholder="Send a message"
					class="min-h-9 min-w-0 flex-1 px-2.5 py-2 text-base leading-5 md:text-sm"
				/>
				<Prompt.Submit
					status={busy ? chat.status : 'ready'}
					onStop={() => chat.stop()}
					disabled={!busy && (!draft.trim() || draft.length > 8000 || loading || deciding)}
					class="size-9 shrink-0 rounded-full bg-primary text-primary-foreground hover:bg-primary/90 disabled:bg-muted disabled:text-muted-foreground disabled:opacity-100"
				>
					{#if busy}<Square />{:else}<ArrowUp class="size-5" />{/if}
				</Prompt.Submit>
			</Prompt.Root>
			{#if draft.length > 8000}<p class="text-sm text-destructive">
					Shorten your message to 8,000 characters.
				</p>{/if}
		</div>
	{/if}
</div>
