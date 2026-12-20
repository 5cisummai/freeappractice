<script lang="ts">
	import type { Snippet } from 'svelte';
	import SiteFooter from './site-footer.svelte';
	import Topbar from './topbar.svelte';

	let { children }: { children: Snippet } = $props();
</script>

<div class="relative isolate flex min-h-screen flex-col bg-background text-foreground">
	<Topbar />
	{@render children()}
	<SiteFooter />
</div>
