<script lang="ts">
	import SuperRequired from '#lib/components/app/super-required.svelte';
	import LessonPlayer from './lesson-player.svelte';
	import type { PageProps } from './$types';
	let { data }: PageProps = $props();
</script>

<svelte:head
	><title>{data.lesson?.title ?? 'Lessons from Dickie'} | Free AP Practice</title></svelte:head
>
{#if data.lesson}
	{#key data.lesson.id}
		<LessonPlayer initial={data.lesson} />
	{/key}
{:else}
	<SuperRequired feature="lessons" />
{/if}
