<script lang="ts">
	import { celebrate } from '#lib/client/celebrate.js';
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import { invalidate, replaceState } from '$app/navigation';
	import { settingsHref } from '#lib/client/settings-link.js';
	import { Item } from '#lib/components/ui/item/index.js';
	import { resolve } from '$app/paths';
	import ArrowRightIcon from '@tabler/icons-svelte/icons/arrow-right';
	import DickieIcon from '@tabler/icons-svelte/icons/ghost-2-filled';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import ChevronRightIcon from '@tabler/icons-svelte/icons/chevron-right';
	import FlameIcon from '@tabler/icons-svelte/icons/flame-filled';
	import { Button } from '#lib/components/ui/button/index.js';
	import EmptyState from '#lib/components/app/empty-state.svelte';
	import BetaOffer from './beta-offer.svelte';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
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
	const streak = $derived(statsData?.overview.currentStreak ?? 0);
	let streakBadge: HTMLDivElement;
	onMount(() => {
		const checkout = page.url.searchParams.get('checkout_id');
		try {
			const key = 'fap:milestones:' + data.user.id;
			const previous = JSON.parse(localStorage.getItem(key) ?? 'null');
			const goals = data.courses.filter((c) => c.answered >= data.progressGoal).map((c) => c.id);
			localStorage.setItem(key, JSON.stringify({ goals, streak }));
			if (!checkout && previous) {
				if (goals.some((id) => !previous.goals.includes(id))) void celebrate('goal');
				else if (streak > previous.streak && (streak === 3 || streak % 7 === 0))
					void celebrate('streak', streakBadge);
			}
		} catch {
			// Milestone tracking is optional when browser storage is unavailable.
		}
		if (!checkout) return;
		let cancelled = false;
		let timer: ReturnType<typeof setTimeout>;
		function confirmUpgrade(attempt: number) {
			if (cancelled || page.url.searchParams.get('checkout_id') !== checkout) return;
			if (data.checkoutActive) {
				const url = new URL(page.url.href);
				url.searchParams.delete('checkout_id');
				replaceState(url, page.state);
				void celebrate('upgrade');
			} else if (attempt < 3) {
				timer = setTimeout(
					async () => {
						await invalidate('app:checkout').catch(() => {});
						confirmUpgrade(attempt + 1);
					},
					1500 * (attempt + 1)
				);
			}
		}
		confirmUpgrade(0);
		return () => {
			cancelled = true;
			clearTimeout(timer);
		};
	});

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
		recommendation
			? resolve(
					`app/practice?course=${encodeURIComponent(recommendation.name)}${recommendation.unit ? '&unit=' + encodeURIComponent(recommendation.unit) : ''}`
				)
			: null
	);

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
			bind:this={streakBadge}
			aria-label="{streak} day streak"
			title="Day streak"
		>
			<FlameIcon class="size-5 shrink-0" aria-hidden="true" />
			<span class="text-lg font-semibold tracking-tight tabular-nums">{streak}</span>
		</div>
	{/snippet}

	{#if data.betaOffer}
		<BetaOffer {firstName} />
	{/if}

	{#if focusHref}
		<div class="grid gap-4 @3xl:grid-cols-[1.55fr_1fr]">
			<Card.Root
				class="relative justify-between gap-5 rounded-2xl bg-primary/5 p-5 shadow-none ring-primary/15 @xl:p-6"
			>
				<div class="@xl:pr-[28%]">
					<h2 class="font-display text-2xl font-semibold tracking-tight text-balance @xl:text-3xl">
						{recommendation?.name}
					</h2>
					<p class="mt-1 text-sm leading-6 text-muted-foreground">
						{#if recommendation?.unit}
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
				<Button href={focusHref} class="@xl:self-start">
					{recommendation?.lastPracticedAt ? 'Continue practicing' : 'Start practicing'}
					<ArrowRightIcon class="size-4" aria-hidden="true" />
				</Button>
			</Card.Root>

			<Card.Root class="justify-between gap-4 rounded-2xl p-5 shadow-none @xl:p-6">
				<div class="flex items-center justify-between">
					<h2 class="font-medium">Last 7 days</h2>
					<a class="text-sm text-primary hover:underline" href={resolve('app/progress')}>
						View progress
					</a>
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
							class="font-medium tabular-nums"
						>
							{recent.frqSubmissionsLast7Days}
						</span>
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
				<a
					data-sveltekit-reset="false"
					href={settingsHref()}
					class="text-sm font-medium text-primary underline-offset-4 hover:underline"
				>
					Manage courses
				</a>
			</div>

			<div class="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
				{#each courseCards as course (course.name)}
					{const CourseIcon = $derived(course.icon)}
					<Item
						variant="outline"
						href={resolve(`app/practice?course=${encodeURIComponent(course.name)}`)}
						class="flex-col items-stretch gap-4 p-5"
					>
						<div class="flex items-center justify-between">
							<span class="grid size-10 place-items-center rounded-xl {course.iconClass}">
								<CourseIcon class="size-5" />
							</span>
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

	{#if data.assistantFeaturesEnabled}
		<Item variant="muted" href={resolve('app/dickie')} class="font-medium">
			<DickieIcon class="size-5 shrink-0 text-primary" aria-hidden="true" />
			Ask Dickie what to study next
			<ArrowRightIcon class="ml-auto size-4 shrink-0" aria-hidden="true" />
		</Item>
	{/if}
</PageShell>
