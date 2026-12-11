<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { slide } from 'svelte/transition';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { useSidebar } from '#lib/components/ui/sidebar/context.svelte.js';
	import { cn } from '#lib/utils.js';
	import { getCoursePresentation } from './course-icon.js';
	import { useNotesState } from './notes-context.svelte.js';
	import type { NoteDetail } from '#lib/notes/types.js';
	import ChevronDownIcon from '@tabler/icons-svelte/icons/chevron-down';
	import FileTextIcon from '@tabler/icons-svelte/icons/file-text';

	const notesState = useNotesState();
	const sidebar = useSidebar();

	const slideDuration =
		typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
			? 0
			: 200;

	const courses = $derived(notesState.visibleCourses);
	const notes = $derived(notesState.notes);
	// The URL is the source of truth on a note page (deep links included);
	// the context value covers the brief moment before navigation lands.
	const routeNoteId = $derived.by(() => {
		const match = page.url.pathname.match(/\/app\/notes\/([^/]+)$/);
		return match?.[1] ? decodeURIComponent(match[1]) : undefined;
	});
	const activeNoteId = $derived(routeNoteId ?? notesState.activeNoteId);

	function notesForCourse(courseName: string): NoteDetail[] {
		return notes.filter((note) => note.course === courseName);
	}

	// Expand the active note's course (or the first course) by default;
	// explicit toggles override the default for that course.
	let openOverrides = $state<Record<string, boolean>>({});
	const defaultOpenCourse = $derived.by(() => {
		const active = notes.find((note) => note.id === activeNoteId);
		return active?.course ?? courses[0]?.name;
	});

	function isCourseOpen(courseName: string): boolean {
		return openOverrides[courseName] ?? courseName === defaultOpenCourse;
	}

	function toggleCourse(courseName: string) {
		openOverrides[courseName] = !isCourseOpen(courseName);
	}

	function selectNote(id: string) {
		notesState.selectNote(id);
		sidebar.setOpenMobile(false);
		void goto(resolve('/app/notes/[id]', { id }));
	}
</script>

<Sidebar.Menu>
	{#if courses.length === 0}
		<Sidebar.MenuItem>
			<span class="block px-2 py-1.5 text-xs leading-5 text-muted-foreground">
				No courses yet. Pick your AP courses in Free AP Practice and they’ll show up here.
			</span>
		</Sidebar.MenuItem>
	{/if}
	{#each courses as course (course.id)}
		{@const presentation = getCoursePresentation(course.name)}
		{@const courseNotes = notesForCourse(course.name)}
		{@const isOpen = isCourseOpen(course.name)}
		<Sidebar.MenuItem>
			<Sidebar.MenuButton
				tooltipContent={course.displayName}
				aria-expanded={isOpen}
				onclick={() => toggleCourse(course.name)}
			>
				<presentation.icon class={cn('size-4 shrink-0', presentation.iconTextClass)} />
				<span class="truncate">{course.displayName}</span>
				{#if courseNotes.length > 0}
					<span class="ms-auto text-xs text-muted-foreground tabular-nums">
						{courseNotes.length}
					</span>
				{/if}
				<ChevronDownIcon
					class={cn(
						'size-4 shrink-0 text-muted-foreground transition-transform',
						courseNotes.length > 0 ? '' : 'ms-auto',
						isOpen && 'rotate-180'
					)}
				/>
			</Sidebar.MenuButton>
			{#if isOpen}
				<div transition:slide={{ duration: slideDuration }}>
					<Sidebar.MenuSub>
						{#each courseNotes as note (note.id)}
							<Sidebar.MenuSubItem>
								<Sidebar.MenuSubButton isActive={note.id === activeNoteId} class="w-full">
									{#snippet child({ props })}
										<button type="button" {...props} onclick={() => selectNote(note.id)}>
											<FileTextIcon />
											<span class="ph-mask-pii truncate">{note.title}</span>
										</button>
									{/snippet}
								</Sidebar.MenuSubButton>
							</Sidebar.MenuSubItem>
						{:else}
							<Sidebar.MenuSubItem>
								<span class="block px-2 py-1 text-xs text-muted-foreground">No notes yet</span>
							</Sidebar.MenuSubItem>
						{/each}
					</Sidebar.MenuSub>
				</div>
			{/if}
		</Sidebar.MenuItem>
	{/each}
</Sidebar.Menu>
