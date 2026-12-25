<script lang="ts">
	import SimulationPanel from './simulation-panel.svelte';
	import { Card } from '#lib/components/ui/card/index.js';
	import { Item } from '#lib/components/ui/item/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import type { ChatWidget } from '#lib/dickie/message-context.js';
	import Pencil from '@tabler/icons-svelte/icons/pencil';
	import MessageCircle from '@tabler/icons-svelte/icons/message-circle';

	let {
		widget,
		active,
		disabled,
		answer,
		compose
	}: {
		widget: ChatWidget;
		active: boolean;
		disabled: boolean;
		answer: (text: string) => void;
		compose: () => void;
	} = $props();
</script>

{#if widget.kind === 'simulation'}
	<SimulationPanel simulation={widget} />
{:else}
	<Card class="my-2 w-md max-w-full gap-3 p-3.5">
		<div class="flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
			{#if widget.kind === 'practice'}
				<Pencil class="size-4" /> Practice question
			{:else}
				<MessageCircle class="size-4" /> Question
			{/if}
		</div>
		<RichText text={widget.prompt} blocks />
		{#if widget.options.length}
			<div class="grid gap-1.5">
				{#each widget.options as option, i (i)}
					{const practice = $derived(widget.kind === 'practice')}
					{const letter = $derived(String.fromCharCode(65 + i))}
					<Item
						variant="outline"
						class="gap-2.5 rounded-xl px-3 py-2.5 disabled:cursor-default disabled:hover:border-border disabled:hover:bg-card"
						disabled={!active || disabled}
						onclick={() => answer(practice ? letter : option)}
					>
						<span
							class="grid size-6 shrink-0 place-items-center rounded-full bg-muted text-xs font-medium"
						>
							{letter}
						</span>
						<span class="min-w-0"><RichText text={option} /></span>
					</Item>
				{/each}
			</div>
		{/if}
		{#if active}
			<Button
				variant="ghost"
				size="sm"
				class="self-start text-muted-foreground"
				{disabled}
				onclick={compose}
			>
				<Pencil class="size-4" /> Write a reply
			</Button>
		{/if}
	</Card>
{/if}
