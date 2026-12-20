<script lang="ts">
	import PublicShell from '#lib/components/layout/public-shell.svelte';

	let { children } = $props();
</script>

<PublicShell>
	{@render children()}
</PublicShell>
