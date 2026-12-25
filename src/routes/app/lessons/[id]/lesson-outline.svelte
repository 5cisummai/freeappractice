<script lang="ts">
	import { resolve } from '$app/paths';
	import { Item } from '#lib/components/ui/item/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { useSidebar } from '#lib/components/ui/sidebar/context.svelte.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import Check from '@tabler/icons-svelte/icons/check';
	import type { LessonDetail } from '#lib/lessons/store.server.js';
	let {
		lesson,
		index,
		labels,
		busy,
		onselect
	}: {
		lesson: LessonDetail;
		index: number;
		labels: Record<string, string>;
		busy: boolean;
		onselect: (index: number) => void;
	} = $props();
	const sidebar = useSidebar();
	const blocks = $derived(lesson.document.blocks);
	const completed = $derived(new Set(lesson.progress.completedBlockIds));
	const resume = $derived(blocks.findIndex((b) => !completed.has(b.id)));
</script>

<Sidebar.Root variant="inset">
	<Sidebar.Header class="px-2">
		<a
			href={resolve('/app')}
			class="flex items-center gap-2 rounded-md p-2 text-sm font-semibold tracking-tight hover:bg-sidebar-accent"
		>
			<img src="/logo.png" class="size-7 rounded-sm" alt="" /> Free AP Practice
		</a>
	</Sidebar.Header>
	<Sidebar.Content>
		<div class="space-y-2 px-4 py-3">
			<p class="text-sm font-semibold">Lesson outline</p>
			<div class="flex justify-between gap-1 text-xs text-muted-foreground">
				<span>{completed.size} of {blocks.length} complete</span><span>
					{lesson.document.estimateMinutes} min
				</span>
			</div>
			<Progress
				class="h-1.5 bg-foreground/10"
				aria-label="Lesson progress"
				value={completed.size}
				max={blocks.length}
			/>
		</div>
		<nav aria-label="Lesson outline" class="space-y-1 px-2">
			{#each blocks as step, i (step.id)}
				{const current = $derived(i === index)}
				{const done = $derived(completed.has(step.id))}
				<Item
					aria-current={current ? 'step' : undefined}
					disabled={busy || (!done && i !== resume && !current)}
					class={[
						'gap-2.5 rounded-md px-2 py-2.5 disabled:pointer-events-none disabled:text-muted-foreground',
						current && 'bg-primary/10 font-medium text-primary hover:bg-primary/10',
						!current && 'hover:bg-sidebar-accent'
					]}
					onclick={() => {
						sidebar.setOpenMobile(false);
						if (!current) onselect(i);
					}}
				>
					<span
						aria-hidden="true"
						class={[
							'grid size-5 shrink-0 place-items-center rounded-full',
							done
								? 'bg-foreground text-background'
								: current
									? 'border-2 border-primary'
									: 'border-2 border-muted-foreground/35'
						]}
					>
						{#if done}<Check class="size-3 stroke-[3]" />{/if}
					</span>
					<span class="sr-only">{done ? 'Completed step' : 'Step'} {i + 1}</span>
					<span class="line-clamp-2 wrap-anywhere">
						{step.type === 'concept'
							? step.title
							: step.type === 'knowledge_check'
								? step.prompt
								: labels[step.type]}
					</span>
				</Item>
			{/each}
		</nav>
	</Sidebar.Content>
</Sidebar.Root>
