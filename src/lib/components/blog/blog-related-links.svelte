<script lang="ts">
	import { resolve } from '$app/paths';
	import { Item } from '#lib/components/ui/item/index.js';
	import ArrowRightIcon from '@tabler/icons-svelte/icons/arrow-right';
	import type { BlogRelatedLink } from '#lib/blog/types.js';

	let {
		relatedPosts
	}: {
		relatedPosts: BlogRelatedLink[];
	} = $props();
</script>

{#if relatedPosts.length > 0}
	<aside class="mt-14 border-t pt-8" aria-labelledby="related-reading">
		<h2 id="related-reading" class="mb-3 font-display text-2xl font-medium tracking-tight">
			Related reading
		</h2>
		<ul class="-mx-3 divide-y">
			{#each relatedPosts as post (post.href)}
				<li>
					<Item href={resolve(post.href)} class="justify-between rounded-lg px-3">
						<span class="flex flex-col gap-1">
							<span class="text-base font-medium">{post.label}</span>
							{#if post.description}
								<span class="text-muted-foreground">{post.description}</span>
							{/if}
						</span>
						<ArrowRightIcon
							class="size-5 shrink-0 text-muted-foreground group-hover:text-primary"
							aria-hidden="true"
						/>
					</Item>
				</li>
			{/each}
		</ul>
	</aside>
{/if}
