<script lang="ts">
	import type { Snippet } from 'svelte';
	import { on } from 'svelte/events';
	import { backOut } from 'svelte/easing';
	import { prefersReducedMotion } from 'svelte/motion';
	import { scale } from 'svelte/transition';
	import MoodSmile from '@tabler/icons-svelte/icons/mood-smile';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { reactions, type Reaction } from '#lib/dickie/reactions.js';
	import { apiFetch } from '#lib/client/api.js';

	let {
		endpoint,
		children,
		id,
		outgoing,
		disabled,
		selected,
		change,
		failed
	}: {
		endpoint: string;
		children: Snippet;
		id: string;
		outgoing: boolean;
		disabled: boolean;
		selected: Reaction[];
		change: (next: Reaction[]) => void;
		failed: () => void;
	} = $props();
	let open = $state(false);
	let saving = $state(false);

	async function toggle(emoji: Reaction) {
		if (disabled || saving) return;
		open = false;
		saving = true;
		const before = selected;
		const active = !before.includes(emoji);
		change(active ? [...before, emoji] : before.filter((item) => item !== emoji));
		try {
			const response = await apiFetch(endpoint, {
				method: 'PATCH',
				body: JSON.stringify({ id, role: outgoing ? 'user' : 'assistant', emoji, active })
			});
			if (!response.ok) throw new Error();
		} catch {
			change(before);
			failed();
		} finally {
			saving = false;
		}
	}

	function shortcuts(node: HTMLElement) {
		function interactive(event: MouseEvent) {
			return (
				disabled ||
				(event.target instanceof Element &&
					event.target.closest('a, button, input, textarea, [role="button"]'))
			);
		}
		const doubleClick = on(node, 'dblclick', (event) => {
			if (!interactive(event)) void toggle('❤️');
		});
		const menu = on(node, 'contextmenu', (event) => {
			if (interactive(event) || window.getSelection()?.toString()) return;
			event.preventDefault();
			open = true;
		});
		return () => {
			doubleClick();
			menu();
		};
	}
</script>

<div
	{@attach shortcuts}
	class={[
		'group/message relative w-fit max-w-[88%] min-w-0',
		outgoing && 'self-end',
		selected.length && 'mb-4'
	]}
>
	{@render children()}
	{#if !disabled}
		<Popover.Root bind:open>
			<Popover.Trigger
				aria-label="React to message"
				title="React"
				class={[
					'absolute top-1/2 grid size-8 -translate-y-1/2 cursor-pointer place-items-center rounded-full text-muted-foreground transition-opacity group-hover/message:opacity-100 hover:bg-muted focus-visible:opacity-100 focus-visible:ring-2 focus-visible:ring-ring aria-expanded:opacity-100 pointer-fine:opacity-0',
					outgoing ? 'right-full' : 'left-full'
				]}
			>
				<MoodSmile class="size-4" />
			</Popover.Trigger>
			<Popover.Content
				side="top"
				collisionPadding={10}
				aria-label="Reactions"
				class="w-auto flex-row gap-0 rounded-full p-1"
			>
				{#each reactions as emoji (emoji)}
					<Button
						variant="ghost"
						size="icon"
						class="rounded-full text-lg aria-pressed:bg-muted"
						aria-pressed={selected.includes(emoji)}
						disabled={saving}
						onclick={() => toggle(emoji)}
					>
						{emoji}
					</Button>
				{/each}
			</Popover.Content>
		</Popover.Root>
	{/if}
	{#if selected.length}
		<div
			class={[
				'absolute bottom-0 z-10 flex w-fit translate-y-3/4 items-center rounded-full border bg-background px-1 ring-3 ring-background',
				outgoing ? 'right-3' : 'left-3'
			]}
		>
			{#each selected as emoji (emoji)}
				<span
					in:scale={{
						duration: prefersReducedMotion.current ? 0 : 350,
						start: 0.4,
						easing: backOut
					}}
				>
					<Button
						variant="ghost"
						size="icon"
						class="size-5 rounded-full text-sm disabled:opacity-100"
						disabled={saving || disabled}
						aria-label={`Remove ${emoji} reaction`}
						onclick={() => toggle(emoji)}
					>
						{emoji}
					</Button>
				</span>
			{/each}
		</div>
	{/if}
</div>
