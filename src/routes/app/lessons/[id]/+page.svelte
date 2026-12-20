<script lang="ts">
	import LessonPlayer from './lesson-player.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.lesson.title} | Free AP Practice</title></svelte:head>
{#key data.lesson.id}
	<LessonPlayer initial={data.lesson} />
{/key}
