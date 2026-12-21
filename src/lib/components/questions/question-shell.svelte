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
		extraShadow = false,
		split = false,
		animateFooter = true,
		class: className
	}: {
		label: string;
		controls?: Snippet;
		header?: Snippet;
		children: Snippet;
		footer?: Snippet;
		busy?: boolean;
		extraShadow?: boolean;
		split?: boolean;
		animateFooter?: boolean;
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
		'shadow-xs',
		extraShadow && 'shadow-md',
		className
	)}
>
	{#if header || (controls && !outside)}
		<header class={cn('px-4 py-3 sm:px-5', header && 'border-b border-border/70')}>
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
			class={cn(
				'border-t border-border/70 px-4 py-3 sm:px-5',
				animateFooter && 'motion-safe:animate-[question-fade-in_200ms_ease-out_120ms_both]'
			)}
		>
			{@render footer()}
		</footer>
	{/if}
</section>
