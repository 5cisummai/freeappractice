<script lang="ts">
	import { resolve } from '$app/paths';
	import type { BlogRelatedLink } from '#lib/blog/types.js';

	let {
		relatedPosts
	}: {
		relatedPosts: BlogRelatedLink[];
	} = $props();
</script>

{#if relatedPosts.length > 0}
	<aside class="mt-12 border-t border-border/70 pt-8" aria-label="Related links">
		<section>
			<h2 class="mb-4 text-lg font-semibold tracking-tight">Related reading</h2>
			<ul class="grid gap-3 sm:grid-cols-2">
				{#each relatedPosts as post (post.href)}
					<li>
						<a
							href={resolve(post.href)}
							class="group flex h-full flex-col rounded-xl border border-border bg-card px-4 py-3 transition-colors hover:bg-muted/40"
						>
							<span class="font-medium group-hover:text-primary">{post.label}</span>
							{#if post.description}
								<span class="mt-1 text-sm text-muted-foreground">{post.description}</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	</aside>
{/if}
