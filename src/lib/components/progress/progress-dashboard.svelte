<script lang="ts">
	import { Item } from '#lib/components/ui/item/index.js';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { onboardingCourses } from '#lib/onboarding-courses.js';
	import CircleAlertIcon from '@lucide/svelte/icons/circle-alert';
	import * as Alert from '#lib/components/ui/alert/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import EmptyState from '#lib/components/app/empty-state.svelte';
	import * as Progress from '#lib/components/ui/progress/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import type { HistoryItem, ProgressEntry, StatsData } from '#lib/users/types.js';
	import Bookmarks from './bookmarks.svelte';
	import PracticeActivityDataTable from './practice-activity-data-table.svelte';
	import StackedProgressChart from './stacked-progress-chart.svelte';
	import {
		ALL_COURSES,
		availableCourses,
		filterHistory,
		filterProgress,
		hasPracticeActivity,
		practiceHref,
		selectNextFocus,
		type CourseFilter
	} from './progress-metrics.js';

	let {
		stats,
		progress,
		historyItems,
		historyError = false,
		selectedCourses = []
	}: {
		stats: StatsData;
		progress: ProgressEntry[];
		historyItems: HistoryItem[];
		historyError?: boolean;
		selectedCourses?: string[];
	} = $props();

	let selectedCourse = $state<CourseFilter>(ALL_COURSES);

	const courses = $derived(availableCourses(progress, stats, selectedCourses));
	let view = $state('overview');
	let historyTab = $state<HTMLButtonElement | null>(null);
	let missedOnly = $state(false);
	const all = $derived(selectedCourse === ALL_COURSES);
	const courseHistory = $derived(filterHistory(historyItems, selectedCourse));
	const missed = $derived(
		courseHistory.filter((item) => item.kind === 'mcq' && item.attempt.wasCorrect === false)
	);
	const scoped = $derived(filterProgress(progress, selectedCourse));
	const nextFocus = $derived(selectNextFocus(scoped));
	const practiced = $derived(hasPracticeActivity(stats, progress));
	const selectedCourseLabel = $derived(all ? 'All courses' : selectedCourse);
	const courseStats = $derived(stats.courseBreakdown.find((row) => row.course === selectedCourse));
	const total = $derived(all ? stats.overview.totalQuestions : (courseStats?.total ?? 0));
	const correct = $derived(all ? stats.overview.correctAnswers : (courseStats?.correct ?? 0));
	const frqs = $derived(all ? stats.overview.frqSubmissions : (courseStats?.frqAttempts ?? 0));
	const frqAverage = $derived(
		all ? stats.overview.frqAveragePercentage : courseStats?.frqAveragePercentage
	);
	const summary = $derived([
		{ label: 'MCQs answered', value: total.toLocaleString('en-US') },
		{ label: 'MCQ accuracy', value: total ? Math.round((correct / total) * 100) + '%' : '–' },
		{ label: 'FRQs submitted', value: frqs.toLocaleString('en-US') },
		{
			label: 'Average FRQ score',
			value: frqs && frqAverage != null ? Math.round(frqAverage) + '%' : '–'
		}
	]);
	const courseMeta = new Map(onboardingCourses.map((course) => [course.name, course]));
	const rows = $derived.by(() => {
		const entries = all
			? stats.courseBreakdown.map((row) => ({
					label: row.course,
					count: row.total,
					accuracy: row.total ? row.accuracy : null,
					delta: undefined,
					frqs: row.frqAttempts,
					average: row.frqAveragePercentage
				}))
			: scoped.map((row) => ({
					label: row.unit,
					count: row.totalAttempts,
					delta: row.recentDelta,
					accuracy:
						row.correctAttempts == null || !row.totalAttempts
							? null
							: Math.round((100 * row.correctAttempts) / row.totalAttempts),
					frqs: row.frqAttempts ?? 0,
					average: row.frqAveragePercentage
				}));
		return entries
			.filter((row) => row.count || row.frqs)
			.sort((a, b) => (a.accuracy ?? 101) - (b.accuracy ?? 101) || b.count - a.count);
	});

	function handleCourseChange(value: string | undefined) {
		selectedCourse = value || ALL_COURSES;
		missedOnly = false;
	}
</script>

{#snippet courseSelect()}
	<Select.Root type="single" value={selectedCourse} onValueChange={handleCourseChange}>
		<Select.Trigger class="h-10 w-full min-w-48 @xl:w-56" aria-label="Filter progress by course">
			<span class="truncate">{selectedCourseLabel}</span>
		</Select.Trigger>
		<Select.Content>
			<Select.Group>
				<Select.Label>Courses</Select.Label>
				<Select.Item value={ALL_COURSES} label="All courses">All courses</Select.Item>
				{#each courses as course (course)}
					<Select.Item value={course} label={course}>{course}</Select.Item>
				{/each}
			</Select.Group>
		</Select.Content>
	</Select.Root>
{/snippet}

<PageShell title="Progress" class="@container">
	{#snippet actions()}
		{#if courses.length}
			<div class="hidden @xl:block">{@render courseSelect()}</div>
		{/if}
	{/snippet}
	{#if courses.length}
		<div class="@xl:hidden">{@render courseSelect()}</div>
	{/if}
	{#if historyError}
		<Alert.Root>
			<CircleAlertIcon /><Alert.Title>Recent activity couldn’t load.</Alert.Title>
			<Alert.Description>
				Refresh to try again. Your overall scores are still available.
			</Alert.Description>
		</Alert.Root>
	{/if}
	<Tabs.Root bind:value={view} class="min-w-0 gap-6">
		<Tabs.List variant="line" class="w-full justify-start border-b" aria-label="Progress view">
			<Tabs.Trigger value="overview" class="flex-none px-1 text-xs sm:px-3 sm:text-sm">Overview</Tabs.Trigger>
			<Tabs.Trigger bind:ref={historyTab} value="history" class="flex-none px-1 text-xs sm:px-3 sm:text-sm">
				Question history
			</Tabs.Trigger>
			<Tabs.Trigger value="bookmarks" class="flex-none px-1 text-xs sm:px-3 sm:text-sm">Bookmarks</Tabs.Trigger>
		</Tabs.List>
		<Tabs.Content value="overview" class="min-w-0 space-y-8">
			{#if !practiced && !historyItems.length && !historyError}
				<EmptyState
					title="See how you’re doing"
					description="Answer a few questions to see your scores and find units to review."
					imageUrl="/illustrations/target.png"
				>
					{#snippet button()}
						<Button href={practiceHref(all ? '' : selectedCourse)} variant="outline">
							Start practicing
						</Button>
					{/snippet}
				</EmptyState>
			{:else}
				{#if total || frqs}
					<Card.Root class="rounded-2xl p-5 shadow-none @xl:p-6">
						<dl class="grid grid-cols-2 gap-x-4 gap-y-5 @2xl:grid-cols-4">
							{#each summary as stat (stat.label)}
								<div
									class="flex flex-col @2xl:border-l @2xl:pl-6 @2xl:first:border-0 @2xl:first:pl-0"
								>
									<dt class="order-last text-muted-foreground">{stat.label}</dt>
									<dd class="font-display text-3xl font-semibold tracking-tight tabular-nums">
										{stat.value}
									</dd>
								</div>
							{/each}
						</dl>
					</Card.Root>
				{/if}

				<Card.Root
					class="gap-4 rounded-2xl bg-primary/5 p-5 shadow-none ring-primary/15 @3xl:flex-row @3xl:items-center"
				>
					<div class="min-w-0 flex-1 space-y-1">
						{#if nextFocus}
							<h2 class="font-display text-xl leading-snug font-semibold tracking-tight">
								{nextFocus.topic ?? nextFocus.unit}
							</h2>
							<p class="text-sm text-muted-foreground">
								{nextFocus.course}{nextFocus.topic ? ' · ' + nextFocus.unit : ''} · {#if nextFocus.attempts >= 3}{nextFocus.mastery}%
									mastery ·
								{/if}{nextFocus.attempts}
								{nextFocus.attempts === 1 ? 'attempt' : 'attempts'}
							</p>
						{:else}
							<p>Answer a few multiple-choice questions to get a unit recommendation.</p>
						{/if}
					</div>
					<div class="flex flex-col gap-2 @lg:flex-row @lg:items-center">
						{#if missed.length}
							<Button
								variant="outline"
								class="order-last @lg:order-first"
								onclick={() => {
									missedOnly = true;
									view = 'history';
									historyTab?.focus();
									historyTab?.scrollIntoView({ block: 'center' });
								}}
							>
								Review {missed.length} missed {missed.length === 1 ? 'MCQ' : 'MCQs'}
							</Button>
						{/if}
						<Button
							href={nextFocus
								? practiceHref(nextFocus.course, nextFocus.unit)
								: practiceHref(all ? '' : selectedCourse)}
						>
							{nextFocus ? 'Practice this unit' : 'Start practicing'}
							<ArrowRight />
						</Button>
					</div>
				</Card.Root>
				<section class="min-w-0 space-y-4">
					<div class="flex items-center justify-between gap-2">
						<h2 class="font-display text-xl font-medium tracking-tight @xl:text-2xl">
							{all ? 'Your courses' : 'Unit breakdown'}
						</h2>
						{#if !all}
							<button
								class="text-sm font-medium text-primary hover:underline"
								onclick={() => handleCourseChange(ALL_COURSES)}
							>
								All courses
							</button>
						{/if}
					</div>
					{#if rows.length}
						<Card.Root class="gap-0 rounded-2xl py-0 shadow-none">
							{#each rows as row (row.label)}
								{const meta = $derived(all ? courseMeta.get(row.label) : null)}
								{const score = $derived(row.count ? row.accuracy : row.average)}
								<Item
									class="px-4 not-last:border-b @xl:px-5"
									href={all
										? undefined
										: practiceHref(selectedCourse, row.label, row.count ? undefined : 'frq')}
									onclick={all ? () => handleCourseChange(row.label) : undefined}
								>
									{#if meta}
										{const Icon = $derived(meta.icon)}
										<span
											class="grid size-9 shrink-0 place-items-center rounded-xl {meta.iconClass}"
										>
											<Icon class="size-5" />
										</span>
									{/if}
									<span class="min-w-0 flex-1 space-y-1">
										<span class="block font-medium">{row.label || 'Mixed practice'}</span>
										<span class="block text-xs font-normal text-muted-foreground">
											{#if row.count}{row.count}
												{row.count === 1 ? 'MCQ' : 'MCQs'}{/if}{#if row.count && row.frqs}
												·
											{/if}{#if row.frqs}{row.frqs} {row.frqs === 1 ? 'FRQ' : 'FRQs'}{/if}
										</span>
										{#if row.delta != null && row.delta !== 0}
											<span class="block text-xs font-normal text-muted-foreground">
												Last 10 MCQs · {row.delta > 0 ? '+' : ''}{row.delta}
												{Math.abs(row.delta) === 1 ? 'pt' : 'pts'} vs. previous set
											</span>
										{/if}
									</span>
									{#if score != null}
										<Progress.Root
											class="hidden w-1/4 max-w-52 @2xl:flex"
											value={score}
											aria-label={row.count ? 'MCQ accuracy' : 'FRQ average'}
										/>
										<span class="w-24 shrink-0 text-right tabular-nums">
											<span class="block font-semibold">{Math.round(score)}%</span>
											<span class="block text-xs font-normal text-muted-foreground">
												{row.count ? 'MCQ accuracy' : 'FRQ average'}
											</span>
										</span>
									{/if}
									<ChevronRight class="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
								</Item>
							{/each}
						</Card.Root>
					{:else}
						<p class="text-sm text-muted-foreground">
							No practice recorded for {selectedCourseLabel} yet.
						</p>
					{/if}
				</section>

				{#if !historyError && courseHistory.length}
					<StackedProgressChart
						items={historyItems}
						course={selectedCourse}
						priorityLabels={selectedCourses}
					/>
				{/if}
			{/if}
		</Tabs.Content>
		<Tabs.Content value="history" class="min-w-0 space-y-4">
			{#if !historyError}
				<div class="flex flex-wrap items-center justify-between gap-3">
					<p class="text-sm text-muted-foreground">
						{missedOnly ? 'Missed MCQs' : 'Recent attempts'} from the last 90 days
					</p>
					<Button
						variant={missedOnly ? 'secondary' : 'outline'}
						size="sm"
						onclick={() => (missedOnly = !missedOnly)}
					>
						{missedOnly ? 'Show all attempts' : 'Missed MCQs (' + missed.length + ')'}
					</Button>
				</div>
				{#key [selectedCourse, missedOnly].join(':')}
					{#if (missedOnly ? missed : courseHistory).length}
						<PracticeActivityDataTable items={missedOnly ? missed : courseHistory} />
					{:else}
						<p class="py-10 text-center text-sm text-muted-foreground">
							{missedOnly
								? 'No missed MCQs in this history.'
								: 'No recent attempts for this selection.'}
						</p>
					{/if}
				{/key}
			{/if}
		</Tabs.Content>
		<Tabs.Content value="bookmarks" class="min-w-0 space-y-4">
			<Bookmarks course={all ? null : selectedCourse} />
		</Tabs.Content>
	</Tabs.Root>
</PageShell>
