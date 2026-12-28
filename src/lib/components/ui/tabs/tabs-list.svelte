<script lang="ts" module>
	import { tv, type VariantProps } from 'tailwind-variants';

	export const tabsListVariants = tv({
		base: 'relative isolate rounded-lg p-[3px] group-data-horizontal/tabs:h-9 data-[variant=line]:rounded-none group/tabs-list inline-flex w-fit items-center justify-center text-muted-foreground group-data-[orientation=vertical]/tabs:h-fit group-data-[orientation=vertical]/tabs:flex-col',
		variants: {
			variant: {
				default:
					'cn-tabs-list-variant-default bg-muted before:rounded-md before:border before:border-transparent before:bg-background before:shadow-sm dark:before:border-input dark:before:bg-input/30',
				line: 'cn-tabs-list-variant-line gap-1 bg-transparent before:bg-foreground'
			}
		},
		defaultVariants: {
			variant: 'line'
		}
	});

	export type TabsListVariant = VariantProps<typeof tabsListVariants>['variant'];
</script>

<script lang="ts">
	import { Tabs as TabsPrimitive } from 'bits-ui';
	import { cn } from '#lib/utils.js';

	let {
		ref = $bindable(null),
		variant = 'line',
		class: className,
		...restProps
	}: TabsPrimitive.ListProps & {
		variant?: TabsListVariant;
	} = $props();

	$effect(() => {
		if (!ref) return;
		const list = ref;

		function positionIndicator() {
			const active = list.querySelector<HTMLElement>('[role="tab"][aria-selected="true"]');
			if (!active) {
				delete list.dataset.indicator;
				return;
			}
			const line = list.dataset.variant === 'line';
			const vertical = list.getAttribute('aria-orientation') === 'vertical';
			const { offsetLeft: x, offsetTop: y, offsetWidth: w, offsetHeight: h } = active;
			list.style.setProperty('--tab-x', (line && vertical ? x + w + 1 : x) + 'px');
			list.style.setProperty('--tab-y', (line && !vertical ? y + h + 2 : y) + 'px');
			list.style.setProperty('--tab-width', (line && vertical ? 2 : w) + 'px');
			list.style.setProperty('--tab-height', (line && !vertical ? 2 : h) + 'px');
			list.dataset.indicator = '';
		}

		const resize = new ResizeObserver(positionIndicator);
		function observeTabs() {
			resize.disconnect();
			resize.observe(list);
			list.querySelectorAll('[role="tab"]').forEach((tab) => resize.observe(tab));
			positionIndicator();
		}
		const changes = new MutationObserver((records) => {
			if (records.some((record) => record.type === 'childList')) observeTabs();
			else positionIndicator();
		});
		changes.observe(list, {
			subtree: true,
			childList: true,
			attributes: true,
			attributeFilter: ['aria-selected', 'aria-orientation', 'data-variant']
		});
		observeTabs();
		return () => {
			resize.disconnect();
			changes.disconnect();
		};
	});
</script>

<TabsPrimitive.List
	bind:ref
	data-slot="tabs-list"
	data-variant={variant}
	class={cn(
		tabsListVariants({ variant }),
		'before:pointer-events-none before:absolute before:top-0 before:left-0 before:-z-10 before:hidden before:h-(--tab-height) before:w-(--tab-width) before:translate-x-(--tab-x) before:translate-y-(--tab-y) data-indicator:before:block motion-safe:before:transition-[translate,width,height] motion-safe:before:duration-200 motion-safe:before:ease-out',
		className
	)}
	{...restProps}
/>
