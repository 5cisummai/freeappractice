<script lang="ts" generics="T">
	import type { Snippet } from 'svelte';

	let {
		load,
		pending,
		error,
		fallback,
		children
	}: {
		load: () => Promise<T>;
		pending: string;
		error: string;
		fallback?: Snippet<[message: string, retry?: () => void]>;
		children: Snippet<[T]>;
	} = $props();

	let attempt = $state(0);
</script>

{#key attempt}
	{#await load()}
		{#if fallback}
			{@render fallback(pending)}
		{:else}
			<p class="py-8 text-center text-sm text-muted-foreground">{pending}</p>
		{/if}
	{:then loaded}
		{@render children(loaded)}
	{:catch}
		{#if fallback}
			{@render fallback(error, () => (attempt += 1))}
		{:else}
			<p class="py-8 text-center text-sm text-destructive">
				{error}
				<button
					type="button"
					class="ml-1 font-medium underline underline-offset-4"
					onclick={() => (attempt += 1)}
				>
					Retry
				</button>
			</p>
		{/if}
	{/await}
{/key}
