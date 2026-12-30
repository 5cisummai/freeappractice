<script lang="ts">
	import { onDestroy, type Snippet } from 'svelte';
	import { resolve } from '$app/paths';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import Copy from '@tabler/icons-svelte/icons/copy';
	import Check from '@tabler/icons-svelte/icons/check';
	import Crown from '@tabler/icons-svelte/icons/crown-filled';
	import Play from '@tabler/icons-svelte/icons/player-play-filled';
	import Clock from '@tabler/icons-svelte/icons/clock';
	import Stack from '@tabler/icons-svelte/icons/stack-2';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card } from '#lib/components/ui/card/index.js';
	import type { Snapshot } from '#lib/practice/live/types.js';

	let {
		room,
		signedIn,
		busy,
		reconnecting,
		status,
		onStart
	}: {
		room: Snapshot;
		signedIn: boolean;
		busy: boolean;
		reconnecting: boolean;
		status: Snippet;
		onStart: () => void;
	} = $props();
	const host = $derived(room.players.find((p) => p.host));
	const isHost = $derived(host?.id === room.me);
	const ready = $derived(room.players.filter((p) => p.online).length >= 2);
	import { colors } from './live-colors.js';
	let copied = $state(false);
	let copyFailed = $state(false);
	let reset: ReturnType<typeof setTimeout>;
	onDestroy(() => clearTimeout(reset));
	async function copyInvite() {
		try {
			await navigator.clipboard.writeText(
				location.origin + resolve('/live/[code]', { code: room.code })
			);
			copyFailed = false;
			copied = true;
			clearTimeout(reset);
			reset = setTimeout(() => (copied = false), 2400);
		} catch {
			copyFailed = true;
			copied = false;
		}
	}
</script>

<PageShell title="Live quiz lobby" class="max-w-5xl">
	{#snippet actions()}
		<Button variant="outline" href={signedIn ? resolve('/app/live') : resolve('/live')}>
			Leave lobby
		</Button>
	{/snippet}
	<Card
		class="relative gap-0 rounded-2xl bg-primary p-0 text-primary-foreground shadow-none ring-0 sm:flex-row"
	>
		<div
			class="relative flex min-w-0 flex-1 flex-col justify-center gap-5 overflow-hidden p-5 sm:p-6"
		>
			<img
				src="/illustrations/target.png"
				alt=""
				class="pointer-events-none absolute -right-10 -bottom-16 size-64 -rotate-12 opacity-15 brightness-0 invert dark:invert-0"
			/>
			<div class="relative">
				<h2
					class="font-display text-2xl leading-tight font-semibold tracking-tight text-balance sm:text-3xl"
				>
					{room.course}
				</h2>
				<p class="mt-1 leading-6 text-primary-foreground/85">{room.unit || 'All units'}</p>
			</div>
			<div class="relative flex flex-wrap gap-x-5 gap-y-2 font-medium">
				<span class="flex items-center gap-2">
					<Stack class="size-4" />{room.count}
					{room.count === 1 ? 'question' : 'questions'}
				</span>
				<span class="flex items-center gap-2">
					<Clock class="size-4" />{room.seconds}s per question
				</span>
			</div>
		</div>
		<div
			class="relative flex flex-col items-center justify-center border-t-2 border-dashed border-primary-foreground/40 p-5 sm:w-72 sm:border-t-0 sm:border-l-2 sm:p-6"
		>
			<span class="absolute -top-3 -left-3 size-6 rounded-full bg-background"></span>
			<span
				class="absolute -top-3 -right-3 size-6 rounded-full bg-background sm:top-auto sm:-bottom-3 sm:-left-3"
			></span>
			<p class="text-sm font-medium text-primary-foreground/85">Room code</p>
			<strong class="mt-1 font-mono text-4xl tracking-[0.1em] sm:text-[2.5rem]">
				{room.code}
			</strong>
			<Button
				variant="secondary"
				class="mt-4 w-full max-w-60 bg-primary-foreground text-primary hover:bg-primary-foreground/90"
				onclick={copyInvite}
			>
				{#if copied}<Check class="size-4" />Link copied{:else}<Copy class="size-4" />Copy invite
					link{/if}
			</Button>
			{#if copyFailed}<p role="alert" class="mt-2 text-center">
					Copy the link from your address bar.
				</p>{/if}
		</div>
	</Card>

	<Card class="gap-5 rounded-2xl p-5 shadow-none sm:p-6">
		<div class="flex items-center justify-between">
			<h2 class="font-display text-xl font-medium tracking-tight sm:text-2xl">Players</h2>
			<span class="text-sm font-medium text-muted-foreground tabular-nums">
				{room.players.length} / 10
			</span>
		</div>
		<ul aria-live="polite" class="grid gap-3 sm:grid-cols-2">
			{#each room.players as player, i (player.id)}
				<li class="flex min-w-0 items-center gap-3 rounded-xl bg-muted/50 p-3">
					<span
						aria-hidden="true"
						class={[
							'relative grid size-10 shrink-0 place-items-center rounded-full text-base font-semibold',
							colors[i % colors.length]
						]}
					>
						{Array.from(player.name)[0]?.toUpperCase()}
						<span
							class={[
								'absolute right-0 bottom-0 size-3 rounded-full border-2 border-card',
								player.online ? 'bg-emerald-500' : 'bg-muted-foreground'
							]}
						></span>
					</span>
					<span class="truncate font-medium">
						{player.name}{#if player.id === room.me}<span class="ml-1 text-muted-foreground">
								(you)
							</span>{/if}
					</span>
					{#if !player.online}<span class="text-xs text-muted-foreground">Offline</span>{/if}
					{#if player.host}<span class="ml-auto flex items-center gap-1.5 text-xs font-medium">
							<Crown class="size-4 text-amber-500" />Host
						</span>{/if}
				</li>
			{/each}
			{#if room.players.length === 1}
				<li
					class="hidden items-center justify-center gap-2 rounded-xl border border-dashed text-muted-foreground sm:flex"
				>
					<span class="size-2 rounded-full bg-primary/60 motion-safe:animate-pulse"></span>Waiting
					for players…
				</li>
			{/if}
		</ul>
		<div class="flex flex-col gap-4 border-t pt-5 sm:flex-row sm:items-center sm:justify-between">
			<p class="text-sm text-muted-foreground" role="status">
				{#if isHost}{ready
						? 'Start when everyone is here.'
						: 'Invite at least one more player to start.'}
				{:else if host?.online}Waiting for {host.name} to start the quiz…
				{:else}The host has one minute to reconnect. Hosting then passes to a signed-in player. If
					none are online, the lobby closes.{/if}
			</p>
			{#if isHost}<Button
					class="sm:px-5"
					disabled={busy || !ready || reconnecting}
					onclick={onStart}
				>
					<Play class="size-4" />{busy ? 'Preparing quiz…' : 'Start quiz'}
				</Button>{/if}
		</div>
		{@render status()}
	</Card>
</PageShell>
