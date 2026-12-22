<script lang="ts">
	import { settingsHref } from '#lib/client/settings-link.js';
	import { Item } from '#lib/components/ui/item/index.js';
	import { resolve } from '$app/paths';
	import ArrowRightIcon from '@tabler/icons-svelte/icons/arrow-right';
	import DickieIcon from '@tabler/icons-svelte/icons/ghost-2-filled';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import ChevronRightIcon from '@tabler/icons-svelte/icons/chevron-right';
	import ClockIcon from '@tabler/icons-svelte/icons/clock';
	import FlameIcon from '@tabler/icons-svelte/icons/flame-filled';
	import { Button } from '#lib/components/ui/button/index.js';
	import EmptyState from '#lib/components/app/empty-state.svelte';
	import FirstUseHint from '#lib/components/onboarding/first-use-hint.svelte';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import type { StudyTask } from '#lib/agent/plans/types.js';
	import type { StatsData } from '#lib/users/types.js';
	import { onboardingCourses } from '#lib/onboarding-courses.js';
	const lightbulbImage = '/illustrations/lightbulb.png';

	let { data } = $props();

	const firstName = $derived.by(() => {
		const name = data.user.name?.trim();
		if (!name) return 'Student';
		return name.split(' ')[0] || 'Student';
	});

	const statsData = $derived(data.stats as StatsData);
	const recent = $derived(statsData.recentPerformance);
	const studyPlan = $derived(data.studyPlan);
	const canViewStudyPlan = $derived(data.canViewStudyPlan ?? false);
	const todaysTask = $derived(
		studyPlan?.tasks.find(
			(task) => task.status === 'todo' && task.date.slice(0, 10) === data.today
		) ?? null
	);
	const planTaskCount = $derived(studyPlan?.tasks.length ?? 0);
	const planCompletedCount = $derived(
		studyPlan?.tasks.filter((task) => task.status === 'done').length ?? 0
	);
	const compactPlanTasks = $derived.by(() => {
		const tasks = [...(studyPlan?.tasks ?? [])].sort((a, b) => a.date.localeCompare(b.date));
		const todos = tasks.filter((task) => task.status === 'todo');
		return todos.slice(0, 3);
	});
	const allPlanTasksComplete = $derived(planTaskCount > 0 && planCompletedCount === planTaskCount);
	const streak = $derived(statsData?.overview.currentStreak ?? 0);
	const hasActivity = $derived(
		(statsData?.overview.totalQuestions ?? 0) > 0 || (statsData?.overview.frqSubmissions ?? 0) > 0
	);
	const courseMeta = new Map(onboardingCourses.map((course) => [course.name, course]));
	const courseCards = $derived(
		data.courses.flatMap((course) => {
			const meta = courseMeta.get(course.name);
			if (!meta) return [];
			const unit = course.lastPracticedAt
				? data.progress.find(
						(entry) =>
							entry.course === course.name && entry.lastAttemptAt === course.lastPracticedAt
					)?.unit
				: undefined;
			return [{ ...course, icon: meta.icon, iconClass: meta.iconClass, unit }];
		})
	);
	const recommendation = $derived(
		courseCards.find((course) => course.name === data.recommendation.course?.name) ?? null
	);

	const shellTitle = $derived(
		hasActivity ? `Welcome back, ${firstName}` : `Welcome, ${firstName}!`
	);
	const focusHref = $derived(
		todaysTask
			? (todaysTask.practiceHref ?? resolve('app/plan'))
			: recommendation
				? resolve(
						`app/practice?course=${encodeURIComponent(recommendation.name)}${recommendation.unit ? '&unit=' + encodeURIComponent(recommendation.unit) : ''}`
					)
				: null
	);

	function taskTitle(task: StudyTask): string {
		return task.unit.trim() || task.course;
	}

	function modeLabel(mode: StudyTask['mode']): string {
		if (mode === 'frq') return 'Free response';
		if (mode === 'review') return 'Review';
		return 'MCQ';
	}

	function formatPlanTaskDate(dateKey: string): string {
		const date = new Date(`${dateKey.slice(0, 10)}T12:00:00.000Z`);
		return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', timeZone: 'UTC' });
	}

	function progressBarClass(iconClass: string): string {
		if (iconClass.includes('sky')) return 'bg-sky-500';
		if (iconClass.includes('emerald')) return 'bg-emerald-500';
		if (iconClass.includes('violet')) return 'bg-violet-500';
		if (iconClass.includes('indigo')) return 'bg-indigo-500';
		if (iconClass.includes('cyan')) return 'bg-cyan-500';
		if (iconClass.includes('purple')) return 'bg-purple-500';
		if (iconClass.includes('amber')) return 'bg-amber-500';
		if (iconClass.includes('teal')) return 'bg-teal-500';
		if (iconClass.includes('rose')) return 'bg-rose-500';
		if (iconClass.includes('orange')) return 'bg-orange-500';
		if (iconClass.includes('blue')) return 'bg-blue-500';
		return 'bg-primary';
	}
</script>

<svelte:head>
	<title>Home | Free AP Practice</title>
</svelte:head>

<PageShell class="@container" title={shellTitle} maskTitle>
	{#snippet actions()}
		<div
			class="flex items-center gap-1.5 px-2 text-orange-500"
			aria-label="{streak} day streak"
			title="Day streak"
		>
			<FlameIcon class="size-5 shrink-0" aria-hidden="true" />
			<span class="text-lg font-semibold tracking-tight tabular-nums">{streak}</span>
		</div>
	{/snippet}

	{#if focusHref}
		<div class="grid gap-4 @3xl:grid-cols-[1.55fr_1fr]">
			<Card.Root
				class="relative justify-between gap-5 rounded-2xl bg-primary/5 p-5 shadow-none ring-primary/15 @xl:p-6"
			>
				<div class="@xl:pr-[28%]">
					<h2 class="font-display text-2xl font-semibold tracking-tight text-balance @xl:text-3xl">
						{todaysTask?.course ?? recommendation?.name}
					</h2>
					<p class="mt-1 text-sm leading-6 text-muted-foreground">
						{#if todaysTask}
							{todaysTask.unit ? todaysTask.unit + ' · ' : ''}{modeLabel(todaysTask.mode)} · {todaysTask.durationMinutes}
							min
						{:else if recommendation?.unit}
							{recommendation.unit}
						{:else if recommendation?.answered}
							{recommendation.answered} MCQs answered
						{:else}
							Choose a unit or practice the whole course.
						{/if}
					</p>
				</div>
				<img
					src="/illustrations/target.png"
					alt=""
					class="absolute top-1/2 right-5 hidden w-1/4 -translate-y-1/2 object-contain @xl:block"
				/>
				<Button id="dashboard-practice-hint-target" href={focusHref} class="@xl:self-start">
					{todaysTask
						? 'Start task'
						: recommendation?.lastPracticedAt
							? 'Continue practicing'
							: 'Start practicing'}
					<ArrowRightIcon class="size-4" aria-hidden="true" />
				</Button>
				{#if !todaysTask}
					<FirstUseHint
						id="dashboard-practice"
						anchorId="dashboard-practice-hint-target"
						side="bottom"
						align="start"
					/>
				{/if}
			</Card.Root>

			<Card.Root class="justify-between gap-4 rounded-2xl p-5 shadow-none @xl:p-6">
				<div class="flex items-center justify-between">
					<h2 class="font-medium">Last 7 days</h2>
					<a class="text-sm text-primary hover:underline" href={resolve('app/progress')}
						>View progress</a
					>
				</div>
				<div class="flex gap-8 tabular-nums">
					<div>
						<p class="font-display text-3xl font-semibold tracking-tight">
							{recent.questionsLast7Days}
						</p>
						<p class="text-muted-foreground">MCQs answered</p>
					</div>
					<div>
						<p class="font-display text-3xl font-semibold tracking-tight">
							{recent.questionsLast7Days ? recent.accuracyLast7Days + '%' : '–'}
						</p>
						<p class="text-muted-foreground">MCQ accuracy</p>
					</div>
				</div>
				{#if data.frqEnabled}
					<div class="flex justify-between border-t pt-3">
						<span class="text-muted-foreground">FRQs submitted</span><span
							class="font-medium tabular-nums">{recent.frqSubmissionsLast7Days}</span
						>
					</div>
				{/if}
			</Card.Root>
		</div>
	{/if}

	{#if courseCards.length}
		<section class="space-y-4" aria-labelledby="your-courses">
			<div class="flex flex-wrap items-end justify-between gap-3">
				<h2 id="your-courses" class="font-display text-xl font-medium tracking-tight @xl:text-2xl">
					Your courses
				</h2>
				<!-- eslint-disable svelte/no-navigation-without-resolve -- settingsHref preserves the current resolved route -->
				<a
					data-sveltekit-reset="false"
					href={settingsHref()}
					class="text-sm font-medium text-primary underline-offset-4 hover:underline"
				>
					Manage courses
				</a>
				<!-- eslint-enable svelte/no-navigation-without-resolve -->
			</div>

			<div class="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
				{#each courseCards as course (course.name)}
					{@const CourseIcon = course.icon}
					<Item
						variant="outline"
						href={resolve(`app/practice?course=${encodeURIComponent(course.name)}`)}
						class="flex-col items-stretch gap-4 p-5"
					>
						<div class="flex items-center justify-between">
							<span class="grid size-10 place-items-center rounded-xl {course.iconClass}"
								><CourseIcon class="size-5" /></span
							>
							<ChevronRightIcon
								class="size-4 text-muted-foreground group-hover:text-primary"
								aria-hidden="true"
							/>
						</div>
						<div>
							<h3 class="font-display text-lg leading-snug font-semibold tracking-tight">
								{course.name}
							</h3>
							<p class="mt-1 truncate text-sm text-muted-foreground">
								{course.unit || (course.answered ? 'Mixed practice' : 'Start practicing')}
							</p>
						</div>
						<div class="mt-auto space-y-2">
							<p class="text-xs text-muted-foreground tabular-nums">
								{course.answered >= data.progressGoal
									? course.answered + ' MCQs · Goal reached'
									: course.answered + ' of ' + data.progressGoal + ' MCQs'}
							</p>
							<Progress
								value={course.shown}
								max={data.progressGoal}
								aria-label={course.name + ' MCQ goal'}
								indicatorClass={progressBarClass(course.iconClass)}
							/>
						</div>
					</Item>
				{/each}
			</div>
		</section>
	{:else}
		<EmptyState
			title="No courses selected yet"
			description="Choose the courses you want to see on your dashboard."
			imageUrl={lightbulbImage}
		>
			{#snippet button()}
				<Button href={resolve('app/onboarding?reset=1')} variant="outline">Choose courses</Button>
			{/snippet}
		</EmptyState>
	{/if}

	{#if canViewStudyPlan && studyPlan}
		<section class="space-y-4" aria-labelledby="my-plan-heading">
			<div class="flex items-center justify-between">
				<h2
					id="my-plan-heading"
					class="font-display text-xl font-medium tracking-tight @xl:text-2xl"
				>
					My plan
				</h2>
				<a href={resolve('app/plan')} class="text-sm font-medium text-primary hover:underline"
					>View plan</a
				>
			</div>
			<Card.Root class="gap-0 divide-y rounded-2xl py-0 shadow-none">
				<p class="px-5 py-4 text-muted-foreground">
					{!planTaskCount
						? 'This plan has no tasks yet.'
						: allPlanTasksComplete
							? 'All tasks complete.'
							: `${planCompletedCount} of ${planTaskCount} tasks complete`}
				</p>
				{#each compactPlanTasks as task (task.id)}
					<Item href={task.practiceHref ?? resolve('app/plan')}>
						<div class="min-w-0 flex-1">
							<p class="font-medium group-hover:text-primary">{taskTitle(task)}</p>
							<p class="mt-1 text-xs text-muted-foreground">
								{task.unit ? task.course + ' · ' : ''}{modeLabel(task.mode)} · {formatPlanTaskDate(
									task.date
								)}
							</p>
						</div>
						<span class="flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
							><ClockIcon class="size-4" aria-hidden="true" />{task.durationMinutes} min</span
						>
						<ChevronRightIcon class="size-4 text-muted-foreground" aria-hidden="true" />
					</Item>
				{/each}
			</Card.Root>
		</section>
	{/if}
	{#if data.assistantFeaturesEnabled}
		<Item variant="muted" href={resolve('app/dickie')} class="font-medium">
			<DickieIcon class="size-5 shrink-0 text-primary" aria-hidden="true" />
			Ask Dickie what to study next
			<ArrowRightIcon class="ml-auto size-4 shrink-0" aria-hidden="true" />
		</Item>
	{/if}
</PageShell>
