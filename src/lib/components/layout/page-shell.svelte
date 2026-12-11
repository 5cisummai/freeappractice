<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.js';

	let {
		title,
		description = undefined,
		maskTitle = false,
		class: className,
		actions,
		children
	}: {
		title?: string;
		description?: string;
		/** When true, the title is hashed in PostHog session recordings. */
		maskTitle?: boolean;
		class?: string;
		actions?: Snippet;
		children?: Snippet;
	} = $props();
</script>

<div
	class={cn('mx-auto w-full max-w-6xl space-y-8 px-5 py-10 sm:px-8 sm:py-12 lg:px-10', className)}
>
	{#if title || description || actions}
		<header class="flex items-start justify-between gap-4">
			<div class="min-w-0 space-y-2">
				{#if title}
					<h1
						class="font-display text-3xl leading-[1.12] font-medium tracking-tight text-balance sm:text-4xl"
						class:ph-mask-pii={maskTitle}
					>
						{title}
					</h1>
				{/if}
				{#if description}
					<p class="text-base leading-7 text-muted-foreground">{description}</p>
				{/if}
			</div>
			{#if actions}
				<div class="shrink-0 pt-1.5">
					{@render actions()}
				</div>
			{/if}
		</header>
	{/if}

	<div class="space-y-8">
		{#if children}
			{@render children()}
		{/if}
	</div>
</div>
