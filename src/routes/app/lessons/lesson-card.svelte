<script lang="ts">
	import { resolve } from '$app/paths';
	import ChevronRight from '@tabler/icons-svelte/icons/chevron-right';
	import { Item } from '#lib/components/ui/item/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import type { LessonSummary } from '#lib/lessons/store.server.js';
	import { getCoursePresentation } from '#lib/onboarding-courses.js';

	let { lesson }: { lesson: LessonSummary } = $props();
	const course = $derived(getCoursePresentation(lesson.course));
</script>

<Item
	variant="outline"
	href={resolve('/app/lessons/[id]', { id: lesson.id })}
	class="flex-col items-stretch gap-4 p-5"
>
	<div class="flex items-center justify-between">
		<span class="grid size-10 place-items-center rounded-xl {course.iconClass}">
			<course.icon class="size-5" />
		</span>
		<ChevronRight
			class="size-4 text-muted-foreground group-hover:text-primary"
			aria-hidden="true"
		/>
	</div>
	<div>
		<h2 class="font-display text-lg leading-snug font-semibold tracking-tight wrap-anywhere">
			{lesson.title}
		</h2>
		<p class="mt-1 truncate text-sm text-muted-foreground">
			{lesson.course}{lesson.unit ? ' · ' + lesson.unit : ''}
		</p>
	</div>
	<div class="mt-auto space-y-2">
		<div class="flex justify-between gap-2 text-xs text-muted-foreground tabular-nums">
			<span>{lesson.completedSteps} of {lesson.totalSteps} steps</span>
			<span
				>{lesson.completed
					? 'Review'
					: lesson.started
						? 'Resume'
						: lesson.estimateMinutes + ' min'}</span
			>
		</div>
		<Progress
			value={lesson.completedSteps}
			max={lesson.totalSteps}
			aria-label={lesson.title + ' progress'}
		/>
	</div>
</Item>
