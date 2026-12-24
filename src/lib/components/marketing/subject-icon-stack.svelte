<script lang="ts">
	import { resolve } from '$app/paths';
	import ExternalLinkIcon from '@tabler/icons-svelte/icons/external-link';
	import { Popover } from 'bits-ui';
	import { onDestroy } from 'svelte';
	import { getSubjectsBrowsePracticePages } from '#lib/catalog/practice-pages.js';
	import { getCoursePresentation } from '#lib/onboarding-courses.js';

	const courses = ['AP Biology', 'AP Calculus AB', 'AP World History'].map((name) => ({
		name,
		...getCoursePresentation(name)
	}));
	const subjects = getSubjectsBrowsePracticePages().map(({ course, slug }) => ({
		course,
		slug,
		...getCoursePresentation(course)
	}));

	let open = $state(false);
	let openedByHover = false;
	let panel: HTMLDivElement | null = $state(null);
	let closeTimer: ReturnType<typeof setTimeout> | undefined;

	function openPreview(event: PointerEvent) {
		clearTimeout(closeTimer);
		if (event.pointerType !== 'mouse' || open) return;
		openedByHover = true;
		open = true;
	}

	function scheduleClose(event: PointerEvent) {
		if (event.pointerType !== 'mouse' || !openedByHover) return;
		closeTimer = setTimeout(() => {
			if (!panel?.contains(document.activeElement)) open = false;
		}, 180);
	}

	onDestroy(() => clearTimeout(closeTimer));
</script>

<Popover.Root
	bind:open
	onOpenChange={(nextOpen) => {
		clearTimeout(closeTimer);
		if (nextOpen) openedByHover = false;
	}}
>
	<Popover.Trigger
		aria-label="Browse all AP subjects"
		class="group inline-grid h-6 w-20 cursor-pointer place-items-center rounded-md align-middle focus-visible:outline-2 focus-visible:outline-ring"
		onpointerenter={openPreview}
		onpointerleave={scheduleClose}
	>
		{#each courses as course (course.name)}
			{const CourseIcon = $derived(course.icon)}
			<span
				aria-hidden="true"
				class="col-start-1 row-start-1 flex size-6 items-center justify-center rounded-md ring-1 ring-background transition-transform duration-500 ease-[linear(0,0.47,0.89,1.08,1.1,1.04,0.99,0.99,1)] first:-translate-x-4 first:group-data-open:-translate-x-7 last:translate-x-4 last:group-data-open:translate-x-7 motion-reduce:transition-none {course.iconClass}"
			>
				<CourseIcon class="size-3.5" />
			</span>
		{/each}
	</Popover.Trigger>

	<Popover.Portal>
		<Popover.Content
			bind:ref={panel}
			aria-label="AP subjects"
			sideOffset={6}
			collisionPadding={12}
			class="z-50 w-72 max-w-[calc(100vw-1.5rem)] origin-(--bits-popover-content-transform-origin) rounded-xl border border-border bg-popover p-1.5 text-sm text-popover-foreground shadow-lg outline-hidden motion-safe:animate-subject-list"
			onpointerenter={() => clearTimeout(closeTimer)}
			onpointerleave={scheduleClose}
			onOpenAutoFocus={(event) => {
				if (openedByHover) event.preventDefault();
			}}
			onCloseAutoFocus={(event) => {
				if (openedByHover && !panel?.contains(document.activeElement)) event.preventDefault();
			}}
		>
			<ul
				class="max-h-[min(18rem,var(--bits-popover-content-available-height))] overflow-y-auto overscroll-contain"
			>
				{#each subjects as subject (subject.slug)}
					{const CourseIcon = $derived(subject.icon)}
					<li>
						<a
							href={resolve(`practice/${subject.slug}`)}
							target="_blank"
							rel="noopener"
							class="flex items-center gap-2.5 rounded-md px-2 py-1.5 hover:bg-muted focus-visible:bg-muted focus-visible:outline-hidden"
						>
							<span
								aria-hidden="true"
								class="grid size-6 shrink-0 place-items-center rounded-md {subject.iconClass}"
							>
								<CourseIcon class="size-3.5" />
							</span>
							<span class="flex-1">{subject.course}</span>
							<ExternalLinkIcon aria-hidden="true" class="size-4 shrink-0 text-muted-foreground" />
							<span class="sr-only">(opens in a new tab)</span>
						</a>
					</li>
				{/each}
			</ul>
		</Popover.Content>
	</Popover.Portal>
</Popover.Root>
