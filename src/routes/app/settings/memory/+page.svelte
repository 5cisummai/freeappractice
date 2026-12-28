<script lang="ts">
	import { resolve } from '$app/paths';
	import SuperRequired from '#lib/components/app/super-required.svelte';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';

	let { data } = $props();

	function formatDate(value: string | null): string {
		if (!value) return 'Date not available';
		const date = new Date(value);
		return Number.isFinite(date.getTime())
			? new Intl.DateTimeFormat(undefined, {
					month: 'short',
					day: 'numeric',
					year: 'numeric'
				}).format(date)
			: 'Date not available';
	}
</script>

<svelte:head>
	<title>Dickie memory | Free AP Practice</title>
</svelte:head>

<PageShell
	title="Dickie memory"
	description="Review the learning memories Dickie uses in chats and live calls."
>
	<div class="space-y-5">
		<Button href={resolve('app?settings=dickie')} variant="outline" size="sm">
			{data.needsDisclosure ? 'Review and enable memory in Settings' : 'Back to settings'}
		</Button>

		{#if data.needsDisclosure}
			<p class="text-sm text-muted-foreground">
				Memory is off until you review and accept the disclosure in Dickie settings.
			</p>
		{/if}

		{#if data.accessCode === 'plan_required'}
			<SuperRequired feature="memory" />
		{:else if data.accessCode === 'age_required'}
			<Button href={resolve('app/confirm-age')}>Confirm age to view memories</Button>
		{:else if data.loadError}
			<Card.Root class="border-border/70 shadow-sm">
				<Card.Content class="p-5 text-sm text-muted-foreground" role="status">
					Your memories could not be loaded right now. Please try again later.
				</Card.Content>
			</Card.Root>
		{:else if data.memories.length}
			<p class="text-sm text-muted-foreground">
				{data.memories.length}
				{data.memories.length === 1 ? 'memory' : 'memories'} stored
			</p>
			<ul class="space-y-3">
				{#each data.memories as memory (memory.id)}
					<li>
						<Card.Root class="border-border/70 shadow-sm">
							<Card.Content class="space-y-3 p-5">
								<p class="ph-mask-pii text-sm leading-6 break-words whitespace-pre-wrap">
									{memory.text}
								</p>
								<time
									class="block text-xs text-muted-foreground"
									datetime={memory.createdAt ?? undefined}
								>
									Saved {formatDate(memory.createdAt)}
								</time>
							</Card.Content>
						</Card.Root>
					</li>
				{/each}
			</ul>
		{:else if !data.memoryAvailable}
			<Card.Root class="border-border/70 shadow-sm">
				<Card.Content class="space-y-2 p-5" role="status">
					<p class="font-medium">Dickie memory is unavailable</p>
					<p class="text-sm text-muted-foreground">
						{#if !data.memoryConfiguration?.gateway && !data.memoryConfiguration?.database}
							The server is missing both an AI Gateway credential and a database connection URL.
						{:else if !data.memoryConfiguration?.gateway}
							The server is missing an AI Gateway credential.
						{:else}
							The server is missing a database connection URL.
						{/if}
						Dickie can still answer questions while memory is unavailable.
					</p>
				</Card.Content>
			</Card.Root>
		{:else}
			<Card.Root class="border-border/70 shadow-sm">
				<Card.Content class="space-y-2 p-5">
					<p class="font-medium">No saved memories</p>
					<p class="text-sm text-muted-foreground">
						Dickie has not stored any learning memories yet.
					</p>
				</Card.Content>
			</Card.Root>
		{/if}
	</div>
</PageShell>
