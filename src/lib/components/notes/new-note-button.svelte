<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { useSidebar } from '#lib/components/ui/sidebar/context.svelte.js';
	import { getCoursePresentation } from './course-icon.js';
	import { useNotesState } from './notes-context.svelte.js';
	import { cn } from '#lib/utils.js';
	import PlusIcon from '@tabler/icons-svelte/icons/plus';

	const notesState = useNotesState();
	const sidebar = useSidebar();

	const courses = $derived(notesState.storageAvailable ? notesState.courses : []);
	const buttonClass =
		'mb-1 flex h-8 w-full items-center gap-2 rounded-md px-2 text-sm text-sidebar-foreground transition-colors hover:bg-sidebar-accent hover:text-sidebar-accent-foreground';

	function create(course: string) {
		const id = notesState.createNote(course);
		sidebar.setOpenMobile(false);
		if (id) void goto(resolve('/app/notes/[id]', { id }));
	}
</script>

{#if courses.length === 0}
	<button
		type="button"
		disabled
		title="Pick your AP courses in Free AP Practice first"
		class={cn(buttonClass, 'cursor-not-allowed opacity-50 hover:bg-transparent')}
	>
		<PlusIcon class="size-4" />
		New note
	</button>
{:else}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<button type="button" {...props} class={buttonClass}>
					<PlusIcon class="size-4" />
					New note
				</button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content class="w-56 rounded-lg" align="start" sideOffset={6}>
			<DropdownMenu.Label>New note in…</DropdownMenu.Label>
			<DropdownMenu.Group>
				{#each courses as course (course.id)}
					{@const presentation = getCoursePresentation(course.name)}
					<DropdownMenu.Item onclick={() => create(course.name)}>
						<presentation.icon class={cn('size-4 shrink-0', presentation.iconTextClass)} />
						<span class="truncate">{course.displayName}</span>
					</DropdownMenu.Item>
				{/each}
			</DropdownMenu.Group>
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/if}
