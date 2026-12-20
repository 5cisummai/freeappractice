<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRightIcon from '@tabler/icons-svelte/icons/arrow-right';
	import ChevronDownIcon from '@tabler/icons-svelte/icons/chevron-down';
	import { getBrowseCoursesWithUnits } from '#lib/catalog/practice-pages.js';
	import { getCoursePresentation } from '#lib/onboarding-courses.js';

	const courses = getBrowseCoursesWithUnits().map((course) => ({
		...course,
		...getCoursePresentation(course.course)
	}));
</script>

<section
	id="courses"
	aria-label="Choose an AP course"
	class="mx-auto max-w-6xl px-5 pt-8 sm:px-8 sm:pt-12"
>
	<h2 class="mb-6 font-display text-2xl font-medium tracking-tight sm:text-3xl">
		{courses.length} courses
	</h2>
	<ul class="grid items-start gap-3 lg:grid-cols-2">
		{#each courses as course (course.slug)}
			{@const Icon = course.icon}
			<li
				class="relative rounded-2xl border border-border/70 bg-card transition-colors hover:border-primary/40"
			>
				<a
					href={resolve(`practice/${course.slug}`)}
					class="group flex min-h-24 items-center gap-4 rounded-2xl px-4 py-4 sm:px-5"
				>
					<span class="grid size-11 shrink-0 place-items-center rounded-xl {course.iconClass}"
						><Icon class="size-6" /></span
					>
					<span
						class="flex-1 font-medium tracking-tight group-hover:text-primary {course.units.length
							? 'pb-6'
							: ''}">{course.course}</span
					>
					<ArrowRightIcon
						class="size-5 shrink-0 text-muted-foreground group-hover:text-primary motion-safe:transition-transform motion-safe:group-hover:translate-x-1"
					/>
				</a>
				{#if course.units.length}
					<details class="group/units">
						<summary
							class="absolute left-19 -mt-11 flex cursor-pointer list-none items-center gap-1 py-1 text-sm text-muted-foreground hover:text-primary sm:left-20 [&::-webkit-details-marker]:hidden"
						>
							{course.units.length}
							{course.units.length === 1 ? 'unit' : 'units'}
							<ChevronDownIcon class="size-3.5 group-open/units:rotate-180" />
						</summary>
						<ul class="mx-5 divide-y border-t">
							{#each course.units as unit (unit.slug)}
								<li>
									<a
										class="flex items-baseline gap-3 py-3 text-sm hover:text-primary"
										href={resolve(`practice/${unit.slug}`)}
									>
										<span class="shrink-0 text-xs text-muted-foreground">{unit.shortLabel}</span>
										<span>{unit.label}</span>
									</a>
								</li>
							{/each}
						</ul>
					</details>
				{/if}
			</li>
		{/each}
	</ul>
</section>
