<script lang="ts">
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Item } from '#lib/components/ui/item/index.js';
	import ExternalLink from '@tabler/icons-svelte/icons/external-link';
	import { onDestroy } from 'svelte';
	import Brain from '@tabler/icons-svelte/icons/brain';
	import CalendarCheck from '@tabler/icons-svelte/icons/calendar-check';
	import Book from '@tabler/icons-svelte/icons/book';
	import World from '@tabler/icons-svelte/icons/world';
	import type { MessageContext } from '#lib/dickie/message-context.js';

	let { context }: { context: MessageContext } = $props();
	let hovering = false;
	let active = $state<string>();
	let closeTimer: ReturnType<typeof setTimeout>;
	function keepOpen() {
		clearTimeout(closeTimer);
	}
	function leave(event: PointerEvent) {
		if (!hovering || event.pointerType !== 'mouse') return;
		keepOpen();
		closeTimer = setTimeout(() => (active = undefined), 200);
	}
	onDestroy(keepOpen);

	const actions = {
		remember: [Brain, 'Added to memory'],
		update: [Brain, 'Updated memory'],
		forget: [Brain, 'Removed from memory'],
		plan: [CalendarCheck, 'Added to study plan'],
		lesson: [Book, 'Lesson saved']
	} as const;
</script>

<div role="status" class="mt-1.5 flex items-center gap-1.5 px-2 text-xs text-muted-foreground">
	{#if context.kind === 'search'}
		<World class="size-3.5" />
		Searched {context.count}
		{context.count === 1 ? 'source' : 'sources'}
		<span class="ml-0.5 flex flex-wrap -space-x-1">
			{#each context.domains as domain (domain)}
				{@const pages = context.sources?.filter((source) => source.domain === domain)}
				{#snippet favicon()}
					<span
						class="grid size-5 place-items-center rounded-full bg-white text-slate-600 ring-2 ring-background"
					>
						<World class="col-start-1 row-start-1 size-3.5" />
						<img
							class="col-start-1 row-start-1 size-5 rounded-full bg-white p-0.5"
							src={`https://www.google.com/s2/favicons?domain=${encodeURIComponent(domain)}&sz=32`}
							alt=""
							referrerpolicy="no-referrer"
							loading="lazy"
							onerror={(event) => event.currentTarget.setAttribute('hidden', '')}
						/>
					</span>
				{/snippet}
				{#if pages?.length}
					<Popover.Root
						open={active === domain}
						onOpenChange={(open) => {
							keepOpen();
							if (open) hovering = false;
							if (open || active === domain) active = open ? domain : undefined;
						}}
					>
						<Popover.Trigger
							aria-label={`Sources from ${domain}`}
							class="relative cursor-pointer rounded-full hover:z-10 focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-ring"
							onpointerenter={(event) => {
								if (event.pointerType === 'mouse') {
									keepOpen();
									hovering = true;
									active = domain;
								}
							}}
							onpointerleave={leave}
						>
							{@render favicon()}
						</Popover.Trigger>
						<Popover.Content
							side="top"
							sideOffset={7}
							collisionPadding={12}
							class="max-h-64 max-w-[calc(100vw-2rem)] gap-0 overflow-y-auto rounded-xl p-1.5"
							onpointerenter={keepOpen}
							onpointerleave={leave}
							onOpenAutoFocus={(event) => hovering && event.preventDefault()}
							onCloseAutoFocus={(event) => hovering && event.preventDefault()}
						>
							<div class="flex items-center gap-2 px-2 py-1.5 text-xs text-muted-foreground">
								{@render favicon()}<span class="truncate">{domain}</span>
							</div>
							{#each pages as page (page.url)}
								<Item
									href={page.url}
									target="_blank"
									rel="noopener noreferrer"
									class="justify-between rounded-lg px-2 py-2"
								>
									<span class="line-clamp-3 wrap-anywhere">{page.title}</span>
									<ExternalLink class="size-3.5 shrink-0 text-muted-foreground" />
								</Item>
							{/each}
						</Popover.Content>
					</Popover.Root>
				{:else}
					<span title={domain}>{@render favicon()}</span>
				{/if}
			{/each}
		</span>
	{:else}
		{@const [Icon, label] = actions[context.kind]}
		<Icon class="size-3.5" />
		{label}
	{/if}
</div>
