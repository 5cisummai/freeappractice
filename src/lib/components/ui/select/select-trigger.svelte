<script lang="ts">
	import { Select as SelectPrimitive } from 'bits-ui';
	import SelectorIcon from '@tabler/icons-svelte/icons/selector';
	import { buttonVariants } from '#lib/components/ui/button/button.svelte';
	import { cn, type WithoutChild } from '#lib/utils.js';

	let {
		ref = $bindable(null),
		class: className,
		children,
		size = 'default',
		...restProps
	}: WithoutChild<SelectPrimitive.TriggerProps> & {
		size?: 'sm' | 'default';
	} = $props();
</script>

<SelectPrimitive.Trigger
	bind:ref
	data-slot="select-trigger"
	data-size={size}
	class={cn(
		buttonVariants({ variant: 'outline', size }),
		'w-fit justify-between font-normal data-placeholder:text-muted-foreground *:data-[slot=select-value]:flex *:data-[slot=select-value]:items-center *:data-[slot=select-value]:gap-1.5',
		className
	)}
	{...restProps}
>
	{@render children?.()}
	<SelectorIcon class="ml-2 size-4 shrink-0 opacity-50" />
</SelectPrimitive.Trigger>
