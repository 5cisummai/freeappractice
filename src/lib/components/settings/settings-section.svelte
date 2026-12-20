<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { ClassValue, HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.js';

	type SettingsSectionLevel = 'page' | 'group';
	type SettingsSectionTone = 'default' | 'danger';

	let {
		title,
		description,
		headingId,
		level = 'group',
		tone = 'default',
		class: className,
		action,
		children,
		...restProps
	}: {
		title?: string;
		description?: string;
		headingId?: string;
		level?: SettingsSectionLevel;
		tone?: SettingsSectionTone;
		class?: ClassValue;
		action?: Snippet;
		children?: Snippet;
	} & HTMLAttributes<HTMLElement> = $props();

	const uid = $props.id();
	const resolvedHeadingId = $derived(headingId ?? (title ? `${uid}-title` : undefined));

	const headingClass = $derived.by(() => {
		switch (tone) {
			case 'danger':
				return 'font-semibold text-destructive';
			case 'default':
				return 'font-semibold';
			default: {
				const _exhaustive: never = tone;
				return _exhaustive;
			}
		}
	});
</script>

{#if level === 'page'}
	<section
		aria-labelledby={resolvedHeadingId}
		class={cn('flex w-full min-w-0 flex-col gap-8', className)}
		{...restProps}
	>
		<div class="flex items-start justify-between gap-3">
			<div class="flex min-w-0 flex-col gap-1">
				<h2 id={resolvedHeadingId} class="text-2xl font-semibold tracking-tight">{title}</h2>
				{#if description}
					<p class="text-sm text-muted-foreground">{description}</p>
				{/if}
			</div>
			{#if action}
				<div class="shrink-0">{@render action()}</div>
			{/if}
		</div>
		{@render children?.()}
	</section>
{:else if title}
	<section
		aria-labelledby={resolvedHeadingId}
		class={cn('flex flex-col gap-2', className)}
		{...restProps}
	>
		<h3 id={resolvedHeadingId} class={cn('text-sm', headingClass)}>{title}</h3>
		<div class="divide-y divide-border/60 border-t border-border/60">
			{@render children?.()}
		</div>
	</section>
{:else}
	<div class={cn('divide-y divide-border/60 border-t border-border/60', className)} {...restProps}>
		{@render children?.()}
	</div>
{/if}
