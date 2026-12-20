<script lang="ts">
	import { resolve } from '$app/paths';
	import ThemeToggle from '#lib/components/layout/theme-toggle.svelte';
	import DitheredBackground from '#lib/components/marketing/dithered-background.svelte';
	import HomeSectionDivider from '#lib/components/marketing/home-section-divider.svelte';

	let { children } = $props();
</script>

<div class="flex min-h-svh flex-col bg-background">
	<header
		class="mx-auto flex h-16 w-full max-w-7xl items-center justify-between px-5 sm:h-18 sm:px-8"
	>
		<a href={resolve('/')} class="flex items-center gap-3 font-semibold tracking-tight">
			<img src="/logo.png" alt="" class="size-7 rounded-sm" />
			Free AP Practice
		</a>
		<ThemeToggle />
	</header>
	<HomeSectionDivider />
	<main
		id="main-content"
		class="relative isolate mx-auto flex w-[calc(100%-6px)] max-w-7xl flex-1 items-center justify-center border-x border-border/40 bg-[url('/auth-bg.webp')] bg-size-[100%_100%] bg-center bg-no-repeat px-3 py-6 sm:px-8 sm:py-12 dark:bg-slate-950/80 dark:bg-blend-multiply"
	>
		<DitheredBackground image="/auth-bg.webp" />
		<div class="w-full max-w-sm">
			{@render children()}
		</div>
	</main>
</div>
