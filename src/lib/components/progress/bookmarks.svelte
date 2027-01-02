<script lang="ts">
	import { apiFetch } from '#lib/client/api.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import ExamfigDiagram from '#lib/components/questions/examfig-diagram.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { StoredQuestion } from '#lib/question-bank/mcq/repository.server.js';

	let { course }: { course: string | null } = $props();

	async function loadBookmarks(): Promise<StoredQuestion[]> {
		const response = await apiFetch('/api/me/bookmarks');
		if (!response.ok) throw new Error('Could not load bookmarks.');
		return (await response.json()).bookmarks;
	}
</script>

{#await loadBookmarks()}
	<p role="status" class="py-10 text-center text-sm text-muted-foreground">Loading bookmarks…</p>
{:then bookmarks}
	{#each bookmarks.filter((q) => !course || q.course === course) as q (q.id)}
		{const diagram = $derived(q.stimulus?.diagramSpec ?? q.diagramSpec)}
		<Card.Root>
			<Card.Content class="space-y-4">
				<p class="text-sm text-muted-foreground">{[q.course, q.unit].filter(Boolean).join(' · ')}</p>
				{#if q.stimulus?.text}
					<RichText text={q.stimulus.text} blocks />
				{/if}
				{#if diagram}
					<ExamfigDiagram spec={diagram} />
				{/if}
				<RichText text={q.question} blocks />
				<ol class="list-[upper-alpha] space-y-2 pl-6 text-sm">
					{#each [q.optionA, q.optionB, q.optionC, q.optionD] as option, i (i)}
						<li><RichText text={option} /></li>
					{/each}
				</ol>
				<details class="border-t pt-4 text-sm">
					<summary class="cursor-pointer font-medium">Answer and explanation</summary>
					<p class="my-2 font-medium">Correct answer: {q.correctAnswer}</p>
					<RichText text={q.explanation} blocks />
				</details>
			</Card.Content>
		</Card.Root>
	{:else}
		<p class="py-10 text-center text-sm text-muted-foreground">
			{course ? 'No bookmarks for this course.' : 'Bookmark a question during practice to review it here.'}
		</p>
	{/each}
{:catch}
	<p role="alert" class="py-10 text-center text-sm">Couldn’t load bookmarks. Refresh to try again.</p>
{/await}
