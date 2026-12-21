<script lang="ts" module>
	export const controlsPlacementKey = Symbol('controlsPlacement');
</script>

<script lang="ts">
	import { getContext, type Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	let {
		label,
		controls,
		header,
		children,
		footer,
		busy = false,
		shadow = false,
		split = false,
		class: className
	}: {
		label: string;
		controls?: Snippet;
		header?: Snippet;
		children: Snippet;
		footer?: Snippet;
		busy?: boolean;
		shadow?: boolean;
		split?: boolean;
		class?: string;
	} = $props();

	const placement = getContext<(() => 'inside' | 'outside') | undefined>(controlsPlacementKey);
	const outside = $derived(placement?.() === 'outside');
</script>

{#if outside && controls}
	<div class="relative z-10 mb-4">{@render controls()}</div>
{/if}
<section
	aria-label={label}
	aria-busy={busy}
	class={cn(
		'relative z-10 overflow-hidden rounded-xl border border-border/70 bg-card text-card-foreground',
		shadow && 'shadow-md',
		className
	)}
>
	{#if header || (controls && !outside)}
		<header class="px-4 py-3 sm:px-5">
			{#if controls && !outside}
				<div class={header ? 'mb-4' : undefined}>{@render controls()}</div>
			{/if}
			{@render header?.()}
		</header>
	{/if}
	{#if split}
		{@render children()}
	{:else}
		<div class="flex min-h-128 min-w-0 flex-col p-4 sm:p-5">
			{@render children()}
		</div>
	{/if}
	{#if footer}
		<footer
			class="border-t border-border/70 px-4 py-3 motion-safe:animate-[question-fade-in_200ms_ease-out_120ms_both] sm:px-5"
		>
			{@render footer()}
		</footer>
	{/if}
</section>
