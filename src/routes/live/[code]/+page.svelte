<script lang="ts">
	import LiveRoom from '#lib/components/practice/live-room.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head>
	<title>Live quiz · Free AP Practice</title><meta name="robots" content="noindex" />
</svelte:head>
{#key data.code}
	<LiveRoom code={data.code} signedIn={!!data.userId} />
{/key}
