<script lang="ts">
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import LiveJoin from '#lib/components/practice/live-join.svelte';
</script>

<svelte:head><title>Join a live quiz · Free AP Practice</title></svelte:head>
<PageShell title="Live quizzes" class="max-w-xl">
	<LiveJoin />
</PageShell>
