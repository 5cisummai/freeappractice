<script lang="ts">
	import Chat from './chat.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

{#key data.conversationId}
	<Chat pageData={data} />
{/key}
