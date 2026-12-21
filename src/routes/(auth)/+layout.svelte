<script lang="ts">
	import { resolve } from '$app/paths';
	import ThemeToggle from '#lib/components/layout/theme-toggle.svelte';
	import DitheredBackground from '#lib/components/marketing/dithered-background.svelte';

	let { children } = $props();
</script>

<main id="main-content" class="grid min-h-svh bg-background lg:grid-cols-2">
	<div class="flex min-h-svh flex-col px-6 sm:px-10 lg:px-12">
		<header class="flex items-center justify-between py-6">
			<a href={resolve('/')} class="flex items-center gap-3 font-semibold tracking-tight">
				<img src="/logo.png" alt="" class="size-7 rounded-sm" />
				Free AP Practice
			</a>
			<ThemeToggle />
		</header>
		<div class="mx-auto my-auto w-full max-w-sm py-10">
			{@render children()}
		</div>
	</div>
	<div
		class="relative isolate hidden overflow-hidden bg-[url('/auth-bg.webp')] bg-size-[100%_100%] bg-center bg-no-repeat lg:block dark:bg-slate-950/80 dark:bg-blend-multiply"
		aria-hidden="true"
	>
		<DitheredBackground image="/auth-bg.webp" />
	</div>
</main>
