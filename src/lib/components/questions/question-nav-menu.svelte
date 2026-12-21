<script lang="ts">
	import type { ExamNavItem } from '#lib/question-bank/mcq/types.js';
	import QuestionNavGrid from '#lib/components/questions/question-nav-grid.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import ChevronUpIcon from '@tabler/icons-svelte/icons/chevron-up';
	import XIcon from '@tabler/icons-svelte/icons/x';

	let {
		items,
		currentIndex,
		label,
		title,
		onGoTo,
		onEnterReview,
		reviewDisabled = false
	}: {
		items: ExamNavItem[];
		currentIndex: number;
		label: string;
		title: string;
		onGoTo?: (index: number) => void;
		onEnterReview?: () => void;
		reviewDisabled?: boolean;
	} = $props();

	let open = $state(false);
</script>

<Popover.Root bind:open>
	<Popover.Trigger>
		{#snippet child({ props })}
			<Button variant="secondary" size="sm" {...props}>
				<span class="tabular-nums">{label}</span>
				<ChevronUpIcon class="size-4 opacity-70" />
			</Button>
		{/snippet}
	</Popover.Trigger>
	<Popover.Content
		align="center"
		side="top"
		sideOffset={10}
		class="max-h-[calc(100vh-2rem)] w-[min(42rem,calc(100vw-2rem))] gap-0 overflow-y-auto p-0"
	>
		<Popover.Header class="relative border-none px-4 py-3 text-center">
			<Popover.Title class="text-base font-semibold">{title}</Popover.Title>
			<Popover.Close
				class="absolute top-3 right-3 rounded-sm text-muted-foreground transition-colors hover:text-foreground"
			>
				<XIcon class="size-4" />
				<span class="sr-only">Close question menu</span>
			</Popover.Close>
		</Popover.Header>
		<div class="px-4 py-4">
			<QuestionNavGrid {items} {currentIndex} {onGoTo} />
		</div>
		{#if onEnterReview}
			<div class="flex justify-center px-4 py-4">
				<Button
					variant="outline"
					class="rounded-full border-blue-700 px-6 text-blue-700 hover:bg-blue-50 hover:text-blue-800 dark:hover:bg-blue-950/40"
					disabled={reviewDisabled}
					onclick={() => {
						open = false;
						onEnterReview();
					}}
				>
					Go to Review Page
				</Button>
			</div>
		{/if}
	</Popover.Content>
</Popover.Root>
