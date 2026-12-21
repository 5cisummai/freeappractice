<script lang="ts">
	import type { ExamNavItem } from '#lib/question-bank/mcq/types.js';
	import { cn } from '#lib/utils.js';
	import BookmarkFilledIcon from '@tabler/icons-svelte/icons/bookmark-filled';
	import MapPinIcon from '@tabler/icons-svelte/icons/map-pin';

	let {
		items,
		currentIndex,
		onGoTo
	}: {
		items: ExamNavItem[];
		currentIndex: number;
		onGoTo?: (index: number) => void;
	} = $props();
</script>

<div class="space-y-2">
	<div
		class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b border-border pb-2 text-sm text-foreground"
	>
		<span class="inline-flex items-center gap-2">
			<MapPinIcon class="size-4" aria-hidden="true" />
			Current
		</span>
		<span class="inline-flex items-center gap-2">
			<span
				class="inline-flex size-4 rounded-sm border border-dashed border-foreground bg-background"
				aria-hidden="true"
			></span>
			Unanswered
		</span>
		<span class="inline-flex items-center gap-2">
			<BookmarkFilledIcon class="size-4 text-red-600 dark:text-red-500" aria-hidden="true" />
			For Review
		</span>
	</div>

	<div class="flex flex-wrap justify-center gap-4">
		{#each items as item (item.index)}
			<div class="relative pt-4">
				{#if item.index === currentIndex}
					<MapPinIcon
						class="absolute top-0 left-1/2 size-3.5 -translate-x-1/2 text-foreground"
						aria-hidden="true"
					/>
				{/if}
				<button
					type="button"
					class={cn(
						'relative flex size-8 items-center justify-center rounded-sm text-sm font-semibold tabular-nums transition-colors',
						item.answered
							? 'bg-blue-700 text-white hover:bg-blue-800'
							: 'border border-dashed border-foreground bg-background text-blue-700 hover:bg-muted/40',
						!item.loaded && 'cursor-not-allowed opacity-50'
					)}
					disabled={!item.loaded || !onGoTo}
					aria-current={item.index === currentIndex ? 'true' : undefined}
					aria-label={`Question ${item.index + 1}${item.answered ? ', answered' : ', unanswered'}${item.flagged ? ', marked for review' : ''}`}
					onclick={() => onGoTo?.(item.index)}
				>
					{item.index + 1}
					{#if item.flagged}
						<BookmarkFilledIcon
							class="absolute -top-1.5 -right-1.5 size-3.5 text-red-600 dark:text-red-500"
							aria-hidden="true"
						/>
					{/if}
				</button>
			</div>
		{/each}
	</div>
</div>
