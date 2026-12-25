<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRightIcon from '@tabler/icons-svelte/icons/arrow-right';
	import type { PracticePage } from '#lib/catalog/practice-pages.js';
	import {
		formatUnitLabel,
		formatUnitShortLabel,
		getCoursePracticePageFor,
		getUnitPagesForCourse
	} from '#lib/catalog/practice-pages.js';

	let { page }: { page: PracticePage } = $props();

	const coursePage = $derived(getCoursePracticePageFor(page));
	const unitPages = $derived(getUnitPagesForCourse(page.course));
</script>

<nav class="space-y-8" aria-label="Practice hub navigation">
	{#if page.type === 'unit' || page.type === 'course'}
		{#if unitPages.length > 0}
			<section>
				<h2 class="mb-6 font-display text-2xl font-medium tracking-tight sm:text-3xl">
					Practice by unit in {page.course}
				</h2>
				<ul class="grid gap-3 sm:grid-cols-2">
					{#each unitPages as unitPage (unitPage.slug)}
						<li>
							<a
								href={resolve(`practice/${unitPage.slug}`)}
								class="group flex items-center justify-between gap-4 rounded-xl border px-5 py-4 transition-colors {unitPage.slug ===
								page.slug
									? 'border-primary/50 bg-primary/5'
									: 'border-border bg-card hover:bg-muted/40'}"
								aria-current={unitPage.slug === page.slug ? 'page' : undefined}
							>
								<span class="flex flex-col gap-1 text-sm font-medium group-hover:text-primary">
									<span class="text-xs text-muted-foreground">
										{formatUnitShortLabel(unitPage)}
									</span>
									{formatUnitLabel(unitPage)}
								</span>
								<ArrowRightIcon class="size-4 shrink-0 text-muted-foreground" />
							</a>
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	{/if}

	{#if coursePage && page.type !== 'course'}
		<section>
			<a
				href={resolve(`practice/${coursePage.slug}`)}
				class="inline-flex items-center gap-1.5 text-sm text-primary underline-offset-4 hover:underline"
			>
				All {page.course} practice
				<ArrowRightIcon class="size-4" />
			</a>
		</section>
	{/if}
</nav>
