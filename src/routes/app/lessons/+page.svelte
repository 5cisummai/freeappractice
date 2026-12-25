<script lang="ts">
	import SuperRequired from '#lib/components/app/super-required.svelte';
	import LessonCard from './lesson-card.svelte';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import EmptyState from '#lib/components/app/empty-state.svelte';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const sections = [
		{ source: 'handcrafted', label: 'Exam technique' },
		{ source: 'pip', label: 'From Dickie' }
	] as const;
</script>

<svelte:head><title>Lessons | Free AP Practice</title></svelte:head>

<PageShell
	class="@container"
	title="Lessons"
	description="Build AP exam skills with short lessons and personalized help from Dickie."
>
	{#if data.failed}
		<p role="alert">We couldn’t load your lessons. Refresh the page to try again.</p>
	{:else}
		<Tabs.Root
			value={data.lessons.some((l) => l.source === 'handcrafted')
				? 'handcrafted'
				: data.lessons.length
					? 'pip'
					: 'handcrafted'}
			class="gap-6"
		>
			<Tabs.List variant="line" class="w-full justify-start border-b" aria-label="Lesson type">
				{#each sections as section (section.source)}
					<Tabs.Trigger value={section.source} class="flex-none px-3">{section.label}</Tabs.Trigger>
				{/each}
			</Tabs.List>
			{#each sections as section (section.source)}
				{const lessons = $derived(
					data.lessons.filter((lesson) => lesson.source === section.source)
				)}
				<Tabs.Content value={section.source}>
					{#if lessons.length}
						<div class="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
							{#each lessons as lesson (lesson.id)}
								<LessonCard {lesson} />
							{/each}
						</div>
					{:else if section.source === 'handcrafted'}
						<EmptyState
							imageUrl="/illustrations/books.png"
							title="Exam technique lessons are coming soon"
							description="Learn how to break down prompts, manage your time, and earn points on free-response questions."
						/>
					{:else if !data.planIncludesDickie}
						<SuperRequired feature="lessons" />
					{:else}
						<EmptyState
							imageUrl="/illustrations/lightbulb.png"
							title={data.dickieAllowed
								? 'No lessons from Dickie yet'
								: 'Personalized lessons from Dickie'}
							description={data.dickieAllowed
								? 'Personalized lessons Dickie creates for you will appear here.'
								: 'Enable assistant features and confirm you are 13 or older to get lessons from Dickie.'}
						/>
					{/if}
				</Tabs.Content>
			{/each}
		</Tabs.Root>
	{/if}
</PageShell>
