<script lang="ts">
	import type { Snippet } from 'svelte';
	import BottomCtaSection from './bottom-cta-section.svelte';
	import HomeSectionDivider from './home-section-divider.svelte';
	import PublicPageHero from './public-page-hero.svelte';

	let {
		title,
		description,
		meta,
		children
	}: {
		title?: string;
		description?: string;
		meta?: string;
		children: Snippet;
	} = $props();
</script>

<main id="main-content" class="relative flex-1">
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-x-[3px] inset-y-0 mx-auto max-w-7xl border-x border-border/40"
	></div>
	{#if title}
		<div class="px-5 py-12 sm:px-8 lg:py-16">
			<PublicPageHero {title} {description} {meta} />
		</div>
		<HomeSectionDivider />
	{/if}
	{@render children()}
	<div class="mt-12 lg:mt-16">
		<HomeSectionDivider />
		<div
			class="relative isolate mx-auto w-full max-w-7xl bg-[url('/signup-bg.webp')] bg-size-[100%_100%] bg-center bg-no-repeat px-5 py-20 sm:px-8 lg:px-10 lg:py-24 dark:bg-slate-950/80 dark:bg-blend-multiply"
		>
			<BottomCtaSection />
		</div>
	</div>
</main>
