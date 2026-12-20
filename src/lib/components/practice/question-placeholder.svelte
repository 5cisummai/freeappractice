<script lang="ts">
	import type { Snippet } from 'svelte';
	import EmptyState from '#lib/components/app/empty-state.svelte';
	let { controls, loading = false, quiz = false, shadow = false }: { controls: Snippet; loading?: boolean; quiz?: boolean; shadow?: boolean } = $props();
</script>

<section aria-label={loading ? "Loading question" : "Question placeholder"} aria-busy={loading} class="relative z-10 overflow-hidden rounded-xl border border-border/70 bg-card text-card-foreground {shadow ? 'shadow-md' : ''}">
		<header class="px-4 py-3 sm:px-5">
			{@render controls()}
		</header>
		{#if quiz}
			<div class="flex items-center justify-between gap-3 px-4 py-3 sm:px-5" aria-hidden="true">
				<div class="h-3 w-32 rounded-full bg-muted"></div>
				<div class="flex gap-3"><div class="h-3 w-12 rounded-full bg-muted"></div><div class="h-3 w-16 rounded-full bg-muted"></div></div>
			</div>
		{/if}
		<div class="flex min-h-128 min-w-0 flex-col p-4 sm:p-5">
			<div class="relative flex h-8 items-center rounded-sm bg-muted" aria-hidden="true">
				<span class="h-8 w-8 rounded-sm bg-muted-foreground/20"></span>
				{#if quiz}
					<span class="ml-2 h-3 w-20 rounded-full bg-muted-foreground/20"></span>
				{/if}
				<div class="ml-auto flex items-center gap-2 pr-2">
					<span class="size-4 rounded bg-muted-foreground/20"></span>
					<span class="size-4 rounded bg-muted-foreground/20"></span>
				</div>
			</div>
			<div class="min-h-4 max-h-7 grow basis-4"></div>
			<div class="space-y-3" aria-hidden="true">
				<div class="h-3 w-full rounded-full bg-muted"></div>
				<div class="h-3 w-4/5 rounded-full bg-muted"></div>
			</div>
			<div class="min-h-5 max-h-9 grow basis-5"></div>
			<div class="relative overflow-hidden">
				<div class="pointer-events-none absolute inset-y-0 left-0 flex w-1/2 flex-col justify-center gap-2 mask-[linear-gradient(to_right,black_55%,transparent)]" aria-hidden="true">
					{#each [0, 1, 2, 3] as option (option)}
						<div class="flex items-center gap-2.5 rounded-md border border-border bg-muted/40 px-3 py-2.5">
							<span class="size-7 shrink-0 rounded-full bg-muted-foreground/20"></span>
							<span class="h-2 w-2/3 rounded-full bg-muted"></span>
						</div>
					{/each}
				</div>
				<div class="relative">
					<EmptyState
						border={false}
						title="Ready When You Are"
						description={quiz ? "Select a course and unit, then start a quiz." : "Select a course and unit, then start practicing."}
						imageUrl="/illustrations/lightbulb.png"
					/>
				</div>
			</div>
		</div>
		<footer class="border-t border-border/70 px-4 py-3 sm:px-5" aria-hidden="true">
			<div class="flex flex-wrap items-center gap-3">
				{#if quiz}
					<div class="h-8 w-28 rounded-md bg-muted"></div>
					<div class="mx-auto h-8 w-32 rounded-md bg-muted"></div>
					<div class="h-8 w-16 rounded-md bg-muted"></div>
					<div class="h-8 w-16 rounded-md bg-muted"></div>
				{:else}
					<div class="h-8 w-12 rounded-md bg-muted"></div>
					<div class="h-8 w-36 rounded-md bg-muted"></div>
					<div class="h-8 w-24 rounded-md bg-muted"></div>
					<div class="ml-auto h-8 w-28 rounded-md bg-muted"></div>
				{/if}
			</div>
		</footer>
	</section>
