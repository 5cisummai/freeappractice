<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import NoteShell from '#lib/components/notes/note-shell.svelte';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { useNotesState } from '#lib/components/notes/notes-context.svelte.js';
	import type { PageProps } from './$types';

	let { params }: PageProps = $props();
	const notesState = useNotesState();
	const note = $derived(notesState.notes.find((candidate) => candidate.id === params.id));

	function handleDelete(id: string) {
		notesState.deleteNote(id);
		void goto(resolve('app'));
	}
</script>

{#if note}
	{#key note.id}
		<NoteShell {note} onsave={notesState.saveNote} ondelete={handleDelete} />
	{/key}
{:else if notesState.storageAvailable}
	<PageShell>
		<div class="max-w-xl space-y-4">
			<h1 class="font-display text-2xl font-medium tracking-tight">Note not found</h1>
			<p class="text-sm leading-6 text-muted-foreground">
				This note may have been deleted, or it was saved in a different browser.
			</p>
			<Button href={resolve('app')} variant="outline">Back to home</Button>
		</div>
	</PageShell>
{/if}
