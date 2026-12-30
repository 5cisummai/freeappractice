<script lang="ts">
	import { colors } from './live-colors.js';
	import Clock from '@tabler/icons-svelte/icons/clock';
	import Check from '@tabler/icons-svelte/icons/check';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import ArrowRight from '@tabler/icons-svelte/icons/arrow-right';
	import User from '@tabler/icons-svelte/icons/user';
	import LiveLobby from './live-lobby.svelte';
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card } from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import FullQuestion from '#lib/components/questions/full-question.svelte';
	import RichText from '#lib/components/content/rich-text.svelte';
	import { liveAction, JoinRequired } from '#lib/practice/live/client.js';
	import type { Snapshot } from '#lib/practice/live/types.js';
	let { code, signedIn }: { code: string; signedIn: boolean } = $props();
	let room = $state.raw<Snapshot>();
	let exitConfirmOpen = $state(false);
	let joining = $state(false),
		busy = $state(false),
		connection = $state<'connected' | 'reconnecting' | 'closed'>('connected');
	let nickname = $state(''),
		message = $state(''),
		expanded = $state(false);
	let reviewIndex = $state(0),
		struck = $state<string[]>([]);
	let answer = $state<string | null>(null),
		seq = $state(0),
		saving = $state(false);
	let now = $state(Date.now()),
		offset = 0;
	let stream: EventSource | undefined;
	let disposed = false;
	const me = $derived(room?.players.find((p) => p.id === room?.me));
	const remaining = $derived(Math.max(0, (room?.deadline ?? 0) - now));
	const locked = $derived(!!me?.submitted || room?.phase !== 'question' || remaining === 0 || busy);
	const standings = $derived(room?.players.toSorted((a, b) => b.score - a.score) ?? []);
	const submitted = $derived(room?.players.filter((p) => p.submitted).length ?? 0);
	const reveal = $derived(room?.phase === 'reveal');
	const review = $derived(room?.review?.[reviewIndex]);

	function receive(next: Snapshot) {
		if (disposed || (room && next.revision < room.revision)) return;
		const changed =
			room?.round !== next.round || room.index !== next.index || room.phase !== next.phase;
		if (changed) {
			if (room && !expanded) window.scrollTo({ top: 0, behavior: 'instant' });
			message = '';
			struck = [];
			saving = false;
			reviewIndex = 0;
			if (next.phase === 'results' || next.phase === 'lobby') expanded = false;
		}
		if (changed || next.seq >= seq || next.players.find((p) => p.id === next.me)?.submitted) {
			answer = next.answer;
			seq = next.seq;
			saving = false;
		}
		if (!room || next.serverTime >= room.serverTime) {
			offset = next.serverTime - Date.now();
			now = next.serverTime;
		}
		room = next;
	}

	function listen() {
		stream?.close();
		const events = new EventSource('/api/live/' + code);
		stream = events;
		events.onmessage = (event) => {
			connection = 'connected';
			receive(JSON.parse(event.data));
		};
		events.onerror = () => {
			connection = events.readyState === EventSource.CLOSED ? 'closed' : 'reconnecting';
		};
		events.addEventListener('removed', () => {
			events.close();
			message =
				room?.phase === 'lobby'
					? 'The lobby closed or your spot expired. Return to Live quizzes to join another room.'
					: 'This room is no longer available.';
			room = undefined;
			connection = 'connected';
		});
	}

	async function act(
		action: 'resume' | 'join' | 'start' | 'rematch' | 'draft' | 'submit',
		choice = answer
	) {
		const draft = action === 'draft';
		const editing = draft || action === 'submit';
		if (editing) {
			if (locked) return;
			answer = choice;
			seq++;
			saving = true;
		}
		const sent = seq;
		const round = room?.round,
			index = room?.index;
		if (!draft) busy = true;
		message = '';
		try {
			const next = await liveAction({
				action,
				code,
				...(action === 'join' && !signedIn ? { name: nickname.trim() } : {}),
				round,
				...(editing ? { index, seq: sent, answer: choice } : {})
			});
			if (disposed) return;
			receive(next);
			if (action === 'join' || action === 'resume') {
				joining = false;
				listen();
			}
		} catch (error) {
			if (action === 'resume' && room) connection = 'closed';
			if (error instanceof JoinRequired) {
				room = undefined;
				connection = 'connected';
				joining = true;
				return;
			}
			if (
				editing &&
				(room?.round !== round ||
					room?.index !== index ||
					room?.phase !== 'question' ||
					sent !== seq)
			)
				return;
			if (editing) saving = false;
			message = error instanceof Error ? error.message : 'Connection lost. Try again.';
		} finally {
			if (!draft) busy = false;
		}
	}
	onMount(() => {
		void act('resume');
		const timer = setInterval(() => (now = Date.now() + offset), 250);
		return () => {
			disposed = true;
			stream?.close();
			clearInterval(timer);
		};
	});
</script>

{#snippet status()}
	{#if connection !== 'connected'}
		<div class="flex items-center justify-between gap-3">
			<p role="status" class="text-sm text-muted-foreground">
				{connection === 'closed' ? 'Connection lost.' : 'Reconnecting…'}
			</p>
			<Button
				size="sm"
				variant="outline"
				disabled={busy}
				onclick={() => {
					stream?.close();
					connection = 'reconnecting';
					void act('resume');
				}}
			>
				Retry connection
			</Button>
		</div>
	{/if}
	{#if message}<p role="alert" class="text-sm text-destructive">{message}</p>{/if}
{/snippet}

{#snippet rankings()}
	<ol class="divide-y divide-border">
		{#each standings as player, i (player.id)}
			<li
				class={['flex items-center gap-3 py-2 text-sm', player.id === room?.me && 'font-semibold']}
			>
				<span class="w-5 text-muted-foreground">
					{standings.findIndex((p) => p.score === player.score) + 1}
				</span>
				<span
					aria-hidden="true"
					class={[
						'grid size-8 shrink-0 place-items-center rounded-full font-semibold',
						colors[(room?.players.findIndex((p) => p.id === player.id) ?? 0) % colors.length]
					]}
				>
					{Array.from(player.name)[0]?.toUpperCase()}
				</span>
				<span class="min-w-0 flex-1 truncate">
					{player.name}{player.id === room?.me ? ' (you)' : ''}
				</span>
				<span class="tabular-nums">
					{player.score} / {room?.phase === 'results' ? room.count : (room?.index ?? i) + 1}
				</span>
			</li>
		{/each}
	</ol>
{/snippet}

<main
	class={!room || room.phase === 'lobby'
		? undefined
		: 'mx-auto max-w-6xl space-y-6 px-4 py-6 sm:py-10'}
>
	{#if room && room.phase !== 'lobby'}
		<header class="flex items-center justify-between gap-3">
			<h1 class="font-display text-2xl font-medium tracking-tight sm:text-3xl">
				{room.phase === 'results' ? 'Quiz results' : 'Live quiz'}
			</h1>
			<Button variant="outline" onclick={() => (exitConfirmOpen = true)}>Exit</Button>
			<AlertDialog.Root bind:open={exitConfirmOpen}>
				<AlertDialog.Content>
					<AlertDialog.Header>
						<AlertDialog.Title>Leave this quiz?</AlertDialog.Title>
						<AlertDialog.Description>
							{room.phase === 'results'
								? 'You’ll leave the results screen and return to Live quizzes.'
								: 'The quiz will continue without you. The timer won’t pause.'}
						</AlertDialog.Description>
					</AlertDialog.Header>
					<AlertDialog.Footer>
						<AlertDialog.Cancel>Stay</AlertDialog.Cancel>
						<AlertDialog.Action
							onclick={() => goto(signedIn ? resolve('/app/live') : resolve('/live'))}
						>
							Leave quiz
						</AlertDialog.Action>
					</AlertDialog.Footer>
				</AlertDialog.Content>
			</AlertDialog.Root>
		</header>
		<Card
			class="relative flex-row items-stretch gap-0 rounded-2xl bg-primary p-0 text-primary-foreground shadow-none ring-0"
		>
			<div class="relative min-w-0 flex-1 overflow-hidden p-4 sm:px-6 sm:py-5">
				<img
					src="/illustrations/target.png"
					alt=""
					class="pointer-events-none absolute -top-10 right-0 size-48 opacity-15 brightness-0 invert dark:invert-0"
				/>
				<h2
					class="relative font-display text-lg leading-tight font-semibold tracking-tight text-balance sm:text-2xl"
				>
					{room.course}
				</h2>
				<p class="relative mt-1 text-sm text-primary-foreground/85">
					{room.unit || 'All units'}<span class="hidden sm:inline">
						· {room.players.length} players
					</span>
				</p>
			</div>
			<div
				class="relative flex w-28 shrink-0 flex-col items-center justify-center border-l-2 border-dashed border-primary-foreground/40 sm:w-48"
			>
				<span class="absolute -top-2.5 -left-2.5 size-5 rounded-full bg-background"></span>
				<span class="absolute -bottom-2.5 -left-2.5 size-5 rounded-full bg-background"></span>
				<span class="text-xs font-medium text-primary-foreground/90">
					{room.phase === 'results'
						? 'Your score'
						: reveal
							? room.index + 1 === room.count
								? 'Results in'
								: 'Next in'
							: 'Time left'}
				</span>
				<span
					class="mt-1 flex items-center gap-2 font-display text-2xl font-semibold tabular-nums sm:text-3xl"
				>
					{#if room.phase === 'results'}{me?.score} / {room.count}{:else}<Clock
							class="hidden size-5 sm:block"
						/>{Math.ceil(remaining / 1000)}s{/if}
				</span>
			</div>
		</Card>
	{/if}
	{#if !room}
		<PageShell title="Join a quiz" class="max-w-xl space-y-5 sm:pt-[12vh]">
			{#snippet actions()}
				<Button variant="outline" href={signedIn ? resolve('/app/live') : resolve('/live')}>
					Exit
				</Button>
			{/snippet}
			<Card class="gap-0 rounded-2xl p-0 shadow-none">
				<div
					class="relative flex items-center justify-between gap-3 overflow-hidden bg-primary/5 px-6 py-5 sm:px-8"
				>
					<div>
						<p class="text-sm font-medium text-muted-foreground">Room code</p>
						<strong class="mt-1 block font-mono text-3xl tracking-[0.1em] text-primary sm:text-4xl">
							{code}
						</strong>
					</div>
					<img
						src="/illustrations/target.png"
						alt=""
						class="size-20 shrink-0 scale-125 object-contain brightness-0 sm:size-24 dark:invert"
					/>
				</div>
				<div class="relative space-y-5 border-t-2 border-dashed border-primary/25 p-6 sm:p-8">
					<span
						class="absolute -top-3 -left-3 size-6 rounded-full bg-background ring-1 ring-foreground/10"
					></span>
					<span
						class="absolute -top-3 -right-3 size-6 rounded-full bg-background ring-1 ring-foreground/10"
					></span>
					{@render status()}
					{#if joining}
						<form
							class="space-y-5"
							onsubmit={(event) => {
								event.preventDefault();
								void act('join');
							}}
						>
							{#if !signedIn}
								<div class="space-y-2">
									<label for="live-nickname" class="font-medium">Your nickname</label>
									<div class="relative">
										<span
											aria-hidden="true"
											class="pointer-events-none absolute top-1/2 left-2 grid size-7 -translate-y-1/2 place-items-center rounded-full bg-primary/10 font-semibold text-primary"
										>
											{#if nickname.trim()}{Array.from(
													nickname.trim()
												)[0]?.toUpperCase()}{:else}<User class="size-4" />{/if}
										</span>
										<Input
											id="live-nickname"
											class="h-11 rounded-lg pl-11"
											required
											maxlength={24}
											autocomplete="nickname"
											aria-describedby="nickname-help"
											placeholder="Enter a nickname"
											bind:value={nickname}
										/>
									</div>
									<p id="nickname-help" class="text-sm text-muted-foreground">
										Other players will see this name in the lobby and standings.
									</p>
								</div>
							{:else}
								<p class="text-muted-foreground">You’ll join with your account display name.</p>
							{/if}
							<Button
								type="submit"
								class="h-11 w-full rounded-lg"
								disabled={busy || (!signedIn && !nickname.trim())}
							>
								{busy ? 'Joining…' : 'Join lobby'}<ArrowRight class="size-4" aria-hidden="true" />
							</Button>
						</form>
					{:else if message}<Button class="w-full" disabled={busy} onclick={() => act('resume')}>
							Try again
						</Button>
					{:else}<p role="status" class="text-center text-muted-foreground">
							Connecting to the lobby…
						</p>{/if}
				</div>
			</Card>
		</PageShell>
	{:else if room.phase === 'lobby'}
		<LiveLobby
			{room}
			{signedIn}
			{busy}
			reconnecting={connection !== 'connected'}
			{status}
			onStart={() => act('start')}
		/>
	{:else if room.phase === 'results'}
		<div class="grid items-start gap-6 lg:grid-cols-[20rem_1fr]">
			<Card class="gap-4 px-6">
				<h2 class="text-xl font-semibold">Final standings</h2>
				<p>Your score · {me?.score} / {room.count}</p>
				{@render rankings()}
				{@render status()}
				{#if me?.host}<Button disabled={busy || room.savingResults} onclick={() => act('rematch')}>
						{room.savingResults ? 'Saving results…' : 'Try again'}
					</Button>
				{:else if room.players.some((p) => p.host && p.online)}<p>
						Only the host can start a rematch.
					</p>
				{:else}<p>The host is offline. Rematches are unavailable.</p>{/if}
			</Card>
			{#if review}
				<section class="min-w-0 space-y-4">
					<div class="flex items-center justify-between">
						<h2 class="font-semibold">Review · {reviewIndex + 1}/{room.count}</h2>
						<div class="flex gap-2">
							<Button
								size="sm"
								variant="outline"
								disabled={!reviewIndex}
								onclick={() => reviewIndex--}
							>
								Back
							</Button>
							<Button
								size="sm"
								disabled={reviewIndex + 1 >= room.count}
								onclick={() => reviewIndex++}
							>
								Next
							</Button>
						</div>
					</div>
					<FullQuestion
						stem={review}
						layout="compact"
						questionNumber={reviewIndex + 1}
						selectedOption={review.answer}
						checkedSelection={review.answer}
						correctAnswer={review.correctAnswer}
						hasCheckedAnswer
						showFeedback
					/>
					{#if review.explanation}<RichText text={review.explanation} />{/if}
				</section>
			{/if}
		</div>
	{:else if room.question}
		{#snippet summary()}
			{#if room}
				<div class="grid gap-5 sm:grid-cols-2 sm:gap-8">
					<div class="space-y-4">
						<div role="status">
							<h2 class="font-display text-xl font-semibold tracking-tight">
								{answer === room.question?.correctAnswer
									? 'Correct!'
									: answer
										? 'Not quite'
										: 'Time’s up'}
							</h2>
							<p class="mt-1 text-sm text-muted-foreground">
								Correct answer · {room.question?.correctAnswer}
							</p>
							{#if room.question?.options}
								<RichText
									text={room.question.options.find((o) => o.id === room?.question?.correctAnswer)
										?.text ?? ''}
								/>
							{/if}
						</div>
						<div class="space-y-2">
							{#each room.question?.options ?? [] as option (option.id)}
								{const correct = $derived(option.id === room.question?.correctAnswer)}
								{const votes = $derived(room.distribution?.[option.id] ?? 0)}
								<div
									class={[
										'flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium',
										correct
											? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
											: 'bg-muted/60'
									]}
								>
									<span>{option.id}</span>
									<Progress
										class="flex-1 bg-foreground/10"
										value={votes}
										max={room.players.length}
										indicatorClass={correct ? 'bg-emerald-500' : 'bg-primary/60'}
										aria-label={'Players choosing ' + option.id}
									/>
									<span class="tabular-nums">{votes}</span>
									{#if correct}<Check class="size-4" />{/if}
								</div>
							{/each}
						</div>
					</div>
					<div class="min-w-0">
						<h3 class="mb-2 font-display text-xl font-semibold tracking-tight">Standings</h3>
						{@render rankings()}
					</div>
				</div>
			{/if}
		{/snippet}
		{#snippet footerActions()}
			{#if room}
				{@render status()}
				{#if reveal}
					<div class="mx-auto max-h-[40dvh] max-w-4xl overflow-auto">{@render summary()}</div>
				{:else}
					<div class="flex flex-col gap-3 text-sm sm:flex-row sm:items-center sm:justify-between">
						<div class="flex items-center gap-3">
							<div class="flex -space-x-2" aria-hidden="true">
								{#each room.players.slice(0, 4) as player, i (player.id)}
									<span
										class={[
											'grid size-8 place-items-center rounded-full text-xs font-semibold ring-2 ring-card',
											player.submitted ? 'bg-emerald-600 text-white' : colors[i % colors.length]
										]}
									>
										{#if player.submitted}<Check class="size-4" />{:else}{Array.from(
												player.name
											)[0]?.toUpperCase()}{/if}
									</span>
								{/each}
							</div>
							<span class="text-muted-foreground tabular-nums">
								{submitted} / {room.players.length} submitted
							</span>
						</div>
						{#if me?.submitted}<span
								role="status"
								class="flex items-center gap-2 font-medium text-emerald-700 dark:text-emerald-300"
							>
								<Check class="size-4" />Answer locked · Waiting for others
							</span>
						{:else}
							<div class="flex flex-1 items-center justify-end gap-3">
								{#if saving}<span role="status" class="text-muted-foreground">
										Saving…
									</span>{:else if room.answer !== answer}<Button
										variant="outline"
										size="sm"
										onclick={() => act('draft')}
									>
										Retry save
									</Button>{/if}
								<Button
									class="flex-1 sm:flex-none"
									disabled={locked || !answer}
									onclick={() => act('submit')}
								>
									Submit answer<ArrowRight class="size-4" />
								</Button>
							</div>
						{/if}
					</div>
				{/if}
			{/if}
		{/snippet}
		{#snippet compactHeader()}
			{#if room}
				<div class="flex items-center gap-4 text-sm font-medium">
					<span>Question {room.index + 1} of {room.count}</span>
					<Progress
						class="flex-1"
						value={room.index + 1}
						max={room.count}
						aria-label="Quiz progress"
					/>
					<span class="text-muted-foreground tabular-nums">
						{me?.score}
						{me?.score === 1 ? 'point' : 'points'}
					</span>
				</div>
			{/if}
		{/snippet}
		{#if reveal && !expanded}
			<Card class="rounded-2xl p-5 shadow-none sm:p-6">{@render status()}{@render summary()}</Card>
		{:else}
			<FullQuestion
				class={expanded ? '' : 'rounded-2xl shadow-none [&>div]:min-h-0'}
				stem={room.question}
				questionNumber={room.index + 1}
				totalQuestions={room.count}
				title={room.course}
				remainingMs={remaining}
				layout={expanded ? 'fullscreen' : 'compact'}
				onExpand={() => (expanded = true)}
				onClose={() => (expanded = false)}
				{compactHeader}
				{footerActions}
				selectedOption={answer}
				onSelect={(id) => act('draft', id)}
				hasCheckedAnswer={locked}
				checkedSelection={answer}
				correctAnswer={room.question.correctAnswer}
				showFeedback={reveal}
				struckOptionIds={struck}
				onToggleStrike={(id) => {
					if (!locked)
						struck = struck.includes(id) ? struck.filter((x) => x !== id) : [...struck, id];
				}}
			/>
		{/if}
	{/if}
</main>
