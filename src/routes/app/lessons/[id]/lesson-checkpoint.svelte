<script lang="ts">
	import { Item } from '#lib/components/ui/item/index.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import type { StudentLessonBlock } from '#lib/lessons/schema.js';
	let {
		block,
		label,
		checked,
		busy,
		selection = $bindable('')
	}: {
		block: Extract<StudentLessonBlock, { type: 'prediction' | 'knowledge_check' }>;
		label: string;
		checked: boolean;
		busy: boolean;
		selection: string;
	} = $props();
	function navigate(event: KeyboardEvent, i: number) {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		const delta = ['ArrowDown', 'ArrowRight'].includes(event.key)
			? 1
			: ['ArrowUp', 'ArrowLeft'].includes(event.key)
				? -1
				: 0;
		if (!delta) return;
		event.preventDefault();
		const rows = (event.currentTarget as HTMLElement)
			.closest('[role="radiogroup"]')
			?.querySelectorAll<HTMLButtonElement>('[role="radio"]');
		if (!rows) return;
		const next = (i + delta + rows.length) % rows.length;
		selection = block.choices[next];
		rows[next].focus();
	}
</script>

{#if block.stimulus}
	<div
		class="mb-7 rounded-2xl bg-sky-100 p-5 text-base leading-7 text-sky-950 sm:p-8 sm:text-lg sm:leading-8 dark:bg-sky-950 dark:text-sky-50"
	>
		<RichText blocks text={block.stimulus} />
	</div>
{/if}
<p class="mb-2 text-sm font-medium text-muted-foreground">{label}</p>
<div
	id="lesson-prompt"
	class="text-xl leading-snug font-medium tracking-tight sm:text-2xl sm:leading-snug"
>
	<RichText blocks text={block.prompt} />
</div>
<div class="mt-5 space-y-2.5" role="radiogroup" aria-labelledby="lesson-prompt">
	{#each block.choices as choice, i (i)}
		{const selected = $derived(selection === choice)}
		{const correct = $derived(checked && choice === block.answer)}
		<Item
			variant="outline"
			role="radio"
			aria-checked={selected}
			disabled={busy || checked}
			tabindex={selected || (!selection && i === 0) ? 0 : -1}
			onkeydown={(event) => navigate(event, i)}
			onclick={() => (selection = choice)}
			class={[
				'items-start rounded-xl px-4 py-3 text-base leading-6 disabled:pointer-events-none',
				correct
					? 'border-emerald-500/60 bg-emerald-500/10'
					: selected &&
						(checked
							? 'border-destructive/60 bg-destructive/10'
							: 'border-primary/60 bg-primary/5 hover:bg-primary/10')
			]}
		>
			<span
				aria-hidden="true"
				class={[
					'mt-1 grid size-4 shrink-0 place-items-center rounded-full border-2 border-muted-foreground/50',
					correct
						? 'border-emerald-600'
						: selected && (checked ? 'border-destructive' : 'border-primary')
				]}
			>
				{#if selected}<span
						class={[
							'size-2 rounded-full',
							correct ? 'bg-emerald-600' : checked ? 'bg-destructive' : 'bg-primary'
						]}
					></span>{/if}
			</span>
			<RichText inline text={choice} class="min-w-0 flex-1" />
			{#if correct}<span class="text-sm font-medium text-emerald-700 dark:text-emerald-400">
					Correct
				</span>{/if}
		</Item>
	{/each}
</div>
