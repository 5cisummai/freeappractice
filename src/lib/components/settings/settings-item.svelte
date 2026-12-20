<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue } from 'svelte/elements';
	import { Label } from '#lib/components/ui/label/index.js';
	import { cn } from '#lib/utils.js';

	type SettingsItemTone = 'default' | 'danger';

	let {
		title,
		description,
		controlId,
		tone = 'default',
		class: className,
		children
	}: {
		title: string;
		description?: string;
		controlId?: string;
		tone?: SettingsItemTone;
		class?: ClassValue;
		children?: Snippet;
	} = $props();

	const titleClass = $derived.by(() => {
		switch (tone) {
			case 'danger':
				return 'text-sm font-medium text-destructive';
			case 'default':
				return 'text-sm font-medium text-foreground';
			default: {
				const _exhaustive: never = tone;
				return _exhaustive;
			}
		}
	});
</script>

<div
	data-slot="settings-item"
	class={cn('flex items-center justify-between gap-4 py-4', className)}
>
	<div class="flex min-w-0 flex-1 flex-col gap-0.5">
		{#if controlId}
			<Label for={controlId} class={titleClass}>{title}</Label>
		{:else}
			<p class={titleClass}>{title}</p>
		{/if}
		{#if description}
			<p class="text-sm text-muted-foreground">{description}</p>
		{/if}
	</div>
	{#if children}
		<div class="shrink-0">{@render children()}</div>
	{/if}
</div>
