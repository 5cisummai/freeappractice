<script lang="ts">
	import { page } from '$app/state';
</script>

<div aria-hidden="true" class="relative border-t border-border/40">
	{#if page.route.id === '/'}
		<div
			class="pointer-events-none absolute inset-x-[3px] -top-px z-10 mx-auto max-w-7xl before:absolute before:left-0 before:size-1.5 before:-translate-x-1/2 before:-translate-y-1/2 before:rounded-full before:bg-primary after:absolute after:right-0 after:size-1.5 after:translate-x-1/2 after:-translate-y-1/2 after:rounded-full after:bg-primary"
		></div>
	{/if}
</div>
