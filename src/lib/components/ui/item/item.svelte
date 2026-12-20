<script lang="ts" module>
	import type { HTMLAnchorAttributes, HTMLButtonAttributes } from 'svelte/elements';
	import { tv, type VariantProps } from 'tailwind-variants';
	import { cn } from '#lib/utils.js';

	const itemVariants = tv({
		base: 'group flex w-full min-w-0 items-center gap-3 px-5 py-4 text-left text-sm text-foreground transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring',
		variants: {
			variant: {
				default: 'hover:bg-muted/50',
				outline:
					'rounded-2xl border bg-card text-card-foreground hover:border-primary/40 hover:bg-muted/25',
				muted: 'rounded-2xl bg-muted/60 hover:bg-muted'
			}
		},
		defaultVariants: { variant: 'default' }
	});

	export type ItemProps = HTMLAnchorAttributes &
		HTMLButtonAttributes &
		VariantProps<typeof itemVariants>;
</script>

<script lang="ts">
	let { href, variant, class: className, children, ...rest }: ItemProps = $props();
	const classes = $derived(cn(itemVariants({ variant }), className));
</script>

{#if href}
	<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
	<a data-slot="item" {href} class={classes} {...rest}>
		{@render children?.()}
	</a>
{:else}
	<button data-slot="item" type="button" class={classes} {...rest}>
		{@render children?.()}
	</button>
{/if}
