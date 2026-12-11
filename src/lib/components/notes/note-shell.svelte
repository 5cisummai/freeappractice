<script lang="ts">
	import { untrack } from 'svelte';
	import { toast } from 'svelte-sonner';
	import type { JSONContent } from '@tiptap/core';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import NoteView from '#lib/components/notes/note-view.svelte';
	import { getCoursePresentation } from '#lib/components/notes/course-icon.js';
	import { cn } from '#lib/utils.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import TrashIcon from '@tabler/icons-svelte/icons/trash';
	import type { NoteDetail } from '#lib/notes/types.js';

	let {
		note,
		onsave,
		ondelete
	}: {
		note: NoteDetail;
		onsave: (note: NoteDetail) => void;
		ondelete: (id: string) => void;
	} = $props();

	const presentation = $derived(getCoursePresentation(note.course));
	let title = $state(untrack(() => note.title));
	let latestContent = untrack(() => note.content);
	let saveFailed = $state(false);
	let confirmDelete = $state(false);

	function save() {
		try {
			onsave({ ...note, title: title.trim() || 'Untitled', content: latestContent });
			saveFailed = false;
		} catch {
			saveFailed = true;
		}
	}

	function handleContentChange(content: JSONContent) {
		latestContent = content;
		save();
	}

	function handleDelete() {
		try {
			ondelete(note.id);
		} catch {
			toast.error('Couldn’t delete the note. Please try again.');
		}
	}
</script>

<PageShell>
	<div class="space-y-6">
		<div class="space-y-3">
			<div class="flex items-center gap-3">
				<input
					type="text"
					aria-label="Note title"
					placeholder="Untitled"
					bind:value={title}
					oninput={save}
					class="min-w-0 flex-1 bg-transparent pl-10 font-display text-2xl font-medium tracking-tight outline-none placeholder:text-muted-foreground/60"
				/>
				<span class="shrink-0 text-sm text-muted-foreground">
					{#if confirmDelete}
						<span class="inline-flex items-center gap-2">
							<span>Delete this note?</span>
							<Button type="button" variant="destructive" size="sm" onclick={handleDelete}>
								Yes, delete
							</Button>
							<Button
								type="button"
								variant="ghost"
								size="sm"
								onclick={() => (confirmDelete = false)}
							>
								Cancel
							</Button>
						</span>
					{:else}
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onclick={() => (confirmDelete = true)}
							class="text-muted-foreground hover:text-destructive"
						>
							<TrashIcon />
							Delete
						</Button>
					{/if}
				</span>
			</div>
			<div class="flex items-center gap-3 pl-10">
				<span
					class={cn(
						'inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium',
						presentation.iconClass
					)}
				>
					<presentation.icon class="size-3.5" />
					{note.course}
				</span>
				<span aria-live="polite" class="text-sm text-muted-foreground">
					{#if saveFailed}
						<strong class="font-medium text-destructive">Save failed</strong>
					{:else}
						Saved
					{/if}
				</span>
			</div>
		</div>

		<div class="ph-mask-pii">
			<NoteView content={note.content} onchange={handleContentChange} autofocus />
		</div>
	</div>
</PageShell>
