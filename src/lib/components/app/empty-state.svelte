<script lang="ts">
	import type { Snippet } from 'svelte';

	let {
		title,
		description,
		imageUrl,
		imageAlt = '',
		button,
		border = true
	}: {
		title: string;
		description: string;
		imageUrl: string;
		imageAlt?: string;
		button?: Snippet;
		border?: boolean;
	} = $props();
</script>

<div class="rounded-2xl p-10 text-center {border ? 'border border-dashed border-border/70' : ''}">
	<img
		src={imageUrl}
		alt={imageAlt}
		loading="lazy"
		decoding="async"
		class="mx-auto mb-4 h-64 w-auto max-w-xs dark:invert"
	/>
	<h2 class="font-medium text-muted-foreground">{title}</h2>
	<p class="mt-1 text-sm text-muted-foreground">{description}</p>
	{#if button}
		<div class="mt-4">
			{@render button()}
		</div>
	{/if}
</div>
