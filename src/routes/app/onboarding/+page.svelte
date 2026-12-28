<script lang="ts">
	import { enhance } from '$app/forms';
	import { fromAction } from 'svelte/attachments';
	import { resolve } from '$app/paths';
	import type { ActionData, SubmitFunction } from './$types';
	import ArrowLeftIcon from '@tabler/icons-svelte/icons/arrow-left';
	import BrainIcon from '@tabler/icons-svelte/icons/brain';
	import CalendarCheckIcon from '@tabler/icons-svelte/icons/calendar-check';
	import CheckIcon from '@tabler/icons-svelte/icons/check-filled';
	import ChevronRightIcon from '@tabler/icons-svelte/icons/chevron-right';
	import DickieIcon from '@tabler/icons-svelte/icons/ghost-2-filled';
	import SearchIcon from '@tabler/icons-svelte/icons/search';
	import TargetIcon from '@tabler/icons-svelte/icons/target';
	import TrendingUpIcon from '@tabler/icons-svelte/icons/trending-up';
	import type { Component } from 'svelte';
	import { selectableCourses } from '#lib/onboarding-courses.js';
	import { apiFetch, getResponseMessage, readJsonOrNull } from '#lib/client/api.js';
	import { MINIMUM_ACCOUNT_AGE } from '#lib/auth/age.js';
	import type { OnboardingGoal } from '#lib/onboarding.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Checkbox } from '#lib/components/ui/checkbox/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { untrack } from 'svelte';

	let { data, form } = $props();

	type SetupStep = 'welcome' | 'courses';
	type StudyGoal = OnboardingGoal;

	const initialData = untrack(() => data);
	const initialAgeConfirmed = Boolean(initialData.ageConfirmedAt);
	const welcomeName = initialData.userName?.trim().split(/\s+/)[0] || 'there';

	let selectedCourses = $state([...initialData.selectedCourses]);
	let ageConfirmed = $state(initialAgeConfirmed);
	let ageAttested = $state(initialAgeConfirmed);
	const DEFAULT_GOAL: StudyGoal = 'score_higher';
	let selectedGoals = $state<StudyGoal[]>(
		initialData.selectedGoals.length > 0 ? [...initialData.selectedGoals] : [DEFAULT_GOAL]
	);
	let courseSearch = $state('');
	let currentStep = $state<SetupStep>('welcome');
	let stepKey = $state(0);
	let saving = $state(false);
	let finishing = $state(false);
	let errorMessage = $state('');

	const steps: SetupStep[] = ['welcome', 'courses'];
	const stepIndex = $derived(Math.max(0, steps.indexOf(currentStep)));
	const current = $derived.by(() => {
		const content: Record<SetupStep, { title: string; description: string }> = {
			welcome: {
				title: `Welcome, ${welcomeName}!`,
				description: 'What are your goals? Select all that apply.'
			},
			courses: {
				title: 'What are you taking?',
				description: 'Choose the AP courses you want to practice. You can change them anytime.'
			}
		};
		return content[currentStep];
	});
	const isFirst = $derived(stepIndex === 0);
	const isLast = $derived(stepIndex === steps.length - 1);
	const needsAgeVerification = $derived(!ageConfirmed);
	const canContinueWelcome = $derived(selectedGoals.length > 0 && (ageConfirmed || ageAttested));
	const asIcon = (icon: unknown) => icon as Component<{ class?: string }>;
	const filteredCourses = $derived.by(() => {
		const query = courseSearch.trim().toLowerCase();
		if (!query) return selectableCourses;

		return selectableCourses.filter(
			(course) =>
				course.name.toLowerCase().includes(query) ||
				course.description.toLowerCase().includes(query)
		);
	});
	const studyGoalOptions: Array<{
		value: StudyGoal;
		icon: Component<{ class?: string }>;
		title: string;
		detail: string;
		checkedClass: string;
		iconClass: string;
	}> = [
		{
			value: 'score_higher',
			icon: asIcon(TrendingUpIcon),
			title: 'Score higher',
			detail: 'Push for a better result on exam day.',
			checkedClass:
				'has-[:checked]:border-emerald-400/70 has-[:checked]:bg-emerald-500/15 has-[:checked]:[&_.goal-icon]:bg-emerald-500 has-[:checked]:[&_.goal-icon]:text-white has-[:checked]:[&_.selection-check]:border-emerald-500 has-[:checked]:[&_.selection-check]:text-emerald-600 dark:has-[:checked]:[&_.selection-check]:text-emerald-400',
			iconClass: 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100'
		},
		{
			value: 'exam_prep',
			icon: asIcon(TargetIcon),
			title: 'Prepare for exam day',
			detail: 'Build confidence with realistic practice.',
			checkedClass:
				'has-[:checked]:border-sky-400/70 has-[:checked]:bg-sky-500/15 has-[:checked]:[&_.goal-icon]:bg-sky-500 has-[:checked]:[&_.goal-icon]:text-white has-[:checked]:[&_.selection-check]:border-sky-500 has-[:checked]:[&_.selection-check]:text-sky-600 dark:has-[:checked]:[&_.selection-check]:text-sky-400',
			iconClass: 'bg-sky-200 text-sky-900 dark:bg-sky-900 dark:text-sky-100'
		},
		{
			value: 'weak_topics',
			icon: asIcon(BrainIcon),
			title: 'Strengthen weak topics',
			detail: 'Focus on the units that need the most work.',
			checkedClass:
				'has-[:checked]:border-amber-400/70 has-[:checked]:bg-amber-500/15 has-[:checked]:[&_.goal-icon]:bg-amber-500 has-[:checked]:[&_.goal-icon]:text-white has-[:checked]:[&_.selection-check]:border-amber-500 has-[:checked]:[&_.selection-check]:text-amber-600 dark:has-[:checked]:[&_.selection-check]:text-amber-400',
			iconClass: 'bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100'
		},
		{
			value: 'stay_consistent',
			icon: asIcon(CalendarCheckIcon),
			title: 'Stay consistent',
			detail: 'Keep a steady study rhythm through the year.',
			checkedClass:
				'has-[:checked]:border-violet-400/70 has-[:checked]:bg-violet-500/15 has-[:checked]:[&_.goal-icon]:bg-violet-500 has-[:checked]:[&_.goal-icon]:text-white has-[:checked]:[&_.selection-check]:border-violet-500 has-[:checked]:[&_.selection-check]:text-violet-600 dark:has-[:checked]:[&_.selection-check]:text-violet-400',
			iconClass: 'bg-violet-200 text-violet-900 dark:bg-violet-900 dark:text-violet-100'
		}
	];

	function toggleGoal(goal: StudyGoal, checked: boolean) {
		if (checked) {
			if (!selectedGoals.includes(goal)) selectedGoals = [...selectedGoals, goal];
			return;
		}

		selectedGoals = selectedGoals.filter((selected) => selected !== goal);
	}

	function toggleCourse(course: string, checked: boolean) {
		if (checked) {
			if (!selectedCourses.includes(course)) selectedCourses = [...selectedCourses, course];
			return;
		}

		selectedCourses = selectedCourses.filter((selected) => selected !== course);
	}

	function wait(milliseconds: number): Promise<void> {
		return new Promise((resolve) => window.setTimeout(resolve, milliseconds));
	}

	function goTo(next: SetupStep) {
		if (!steps.includes(next)) return;
		window.scrollTo({ top: 0, behavior: 'instant' });
		currentStep = next;
		stepKey += 1;
	}

	function goBack() {
		const previous = steps[stepIndex - 1];
		if (previous) goTo(previous);
	}

	async function confirmAge() {
		if (ageConfirmed) return;
		const response = await apiFetch('/api/me/confirm-age', { method: 'POST' });
		const result = await readJsonOrNull<{ error?: string }>(response);
		if (!response.ok)
			throw new Error(getResponseMessage(result, 'Could not record your confirmation.'));
		ageConfirmed = true;
	}

	function submitFinish() {
		if (finishing) return;
		finishing = true;
		(document.getElementById('onboarding-form') as HTMLFormElement | null)?.requestSubmit();
	}

	async function advance() {
		if (saving || finishing) return;
		errorMessage = '';
		saving = true;
		try {
			if (currentStep === 'welcome') {
				if (selectedGoals.length === 0) {
					errorMessage = 'Choose at least one goal to continue.';
					return;
				}
				if (needsAgeVerification) {
					if (!ageAttested) {
						errorMessage = `Confirm that you are at least ${MINIMUM_ACCOUNT_AGE} to continue.`;
						return;
					}
					await confirmAge();
				}
				goTo('courses');
				return;
			}

			if (currentStep === 'courses') {
				if (selectedCourses.length === 0) {
					errorMessage = 'Choose at least one course to continue.';
					return;
				}
				submitFinish();
			}
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Could not continue.';
		} finally {
			saving = false;
		}
	}

	const handleSubmit: SubmitFunction = () => {
		finishing = true;
		return async ({ result, update }) => {
			if (result.type === 'redirect') {
				await wait(280);
				await update();
				return;
			}
			finishing = false;
			await update();
		};
	};
</script>

<svelte:head>
	<title>Set up your study space | Free AP Practice</title>
</svelte:head>

<div
	class="flex min-h-svh items-center justify-center bg-background px-4 py-5 text-foreground sm:px-8 sm:py-8"
>
	<div class="w-full max-w-3xl">
		<form
			id="onboarding-form"
			method="POST"
			{@attach fromAction(enhance<never, NonNullable<ActionData>>, () => handleSubmit)}
			class="flex min-h-[32rem] flex-col gap-8 rounded-3xl bg-background py-3 sm:min-h-[40rem] sm:gap-10 sm:p-8"
		>
			<header class="flex items-center justify-between gap-4">
				<div class="flex items-center gap-2 text-sm font-semibold tracking-tight">
					<img src="/logo.png" alt="" class="size-7 rounded-sm" />
					<span>Free AP Practice</span>
				</div>
				<div class="flex items-center gap-3 text-muted-foreground">
					<div class="flex items-center gap-1.5" aria-label="Onboarding progress">
						{#each steps as step, index (step)}
							<span
								class="size-2 rounded-full {index === stepIndex
									? 'bg-primary'
									: index < stepIndex
										? 'bg-primary/40'
										: 'bg-muted-foreground/20'}"
								aria-hidden="true"
							></span>
						{/each}
					</div>
					<span class="text-xs tabular-nums">{stepIndex + 1} of {steps.length}</span>
				</div>
			</header>

			{#each selectedCourses as course (course)}
				<input type="hidden" name="courses" value={course} />
			{/each}
			{#each selectedGoals as goal (goal)}
				<input type="hidden" name="goals" value={goal} />
			{/each}

			{#key stepKey}
				<section
					class="flex flex-1 animate-in flex-col gap-8 duration-500 fade-in slide-in-from-bottom-3 motion-reduce:animate-none sm:gap-10"
				>
					<div
						class="mx-auto flex w-full flex-1 flex-col {currentStep === 'courses'
							? 'max-w-none'
							: 'max-w-3xl'}"
					>
						<div class="text-center">
							<h1
								class="font-display text-3xl leading-tight font-semibold tracking-tight text-balance sm:text-4xl"
							>
								{#if currentStep === 'welcome'}
									<DickieIcon
										class="mr-1 inline-block size-8 -rotate-12 align-middle text-primary sm:size-10"
										aria-hidden="true"
									/>
								{/if}
								{current.title}
							</h1>
							<p class="mt-2 text-base text-muted-foreground sm:text-lg">
								{current.description}
							</p>
						</div>

						<div class="mt-8">
							{#if currentStep === 'courses'}
								<div class="space-y-6">
									<div class="relative">
										<SearchIcon
											class="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
											aria-hidden="true"
										/>
										<Input
											type="search"
											placeholder="Search AP courses"
											bind:value={courseSearch}
											class="pl-9"
											aria-label="Search AP courses"
										/>
									</div>
									{#if filteredCourses.length === 0}
										<p class="py-8 text-center text-sm text-muted-foreground">
											No courses match "{courseSearch.trim()}".
										</p>
									{:else}
										<div class="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
											{#each filteredCourses as course (course.name)}
												{const CourseIcon = $derived(course.icon)}
												<label
													class="group flex min-h-16 cursor-pointer scroll-mb-28 items-center gap-3 rounded-2xl border border-transparent bg-muted/50 px-4 py-3 text-sm transition-colors duration-200 hover:bg-muted/80 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring {course.checkedClass}"
												>
													<input
														type="checkbox"
														value={course.name}
														checked={selectedCourses.includes(course.name)}
														onchange={(event) =>
															toggleCourse(
																course.name,
																(event.currentTarget as HTMLInputElement).checked
															)}
														class="sr-only"
													/>
													<span
														class="course-icon flex size-9 shrink-0 items-center justify-center rounded-xl transition-colors {course.iconClass}"
													>
														<CourseIcon class="size-4" />
													</span>
													<span class="min-w-0 flex-1 font-medium">{course.name}</span>
													<CheckIcon
														class="invisible size-5 shrink-0 group-has-checked:visible"
														aria-hidden="true"
													/>
												</label>
											{/each}
										</div>
									{/if}
								</div>
							{:else if currentStep === 'welcome'}
								<div class="mx-auto w-full">
									<div class="grid gap-3 sm:grid-cols-2">
										{#each studyGoalOptions as option (option.value)}
											{const GoalIcon = $derived(option.icon)}
											<label
												class="group flex min-h-28 cursor-pointer flex-col justify-between rounded-2xl border border-transparent bg-muted/50 p-4 text-left transition-colors duration-200 hover:bg-muted/80 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring {option.checkedClass}"
											>
												<input
													type="checkbox"
													value={option.value}
													checked={selectedGoals.includes(option.value)}
													onchange={(event) =>
														toggleGoal(
															option.value,
															(event.currentTarget as HTMLInputElement).checked
														)}
													class="sr-only"
												/>
												<span class="flex items-start justify-between gap-3">
													<span
														class="goal-icon flex size-10 shrink-0 items-center justify-center rounded-xl transition-colors {option.iconClass}"
													>
														<GoalIcon class="size-4" />
													</span>
													<CheckIcon
														class="invisible size-5 shrink-0 group-has-checked:visible"
														aria-hidden="true"
													/>
												</span>
												<span class="mt-4">
													<span class="block text-sm font-medium">{option.title}</span>
													<span class="mt-1 block text-xs leading-5 text-muted-foreground">
														{option.detail}
													</span>
												</span>
											</label>
										{/each}
									</div>
									{#if needsAgeVerification}
										<div class="mt-8 space-y-3">
											<div
												class="flex items-start gap-3 rounded-2xl border border-border/70 bg-muted/40 px-4 py-3"
											>
												<Checkbox id="age-attestation" bind:checked={ageAttested} class="mt-0.5" />
												<Label
													for="age-attestation"
													class="cursor-pointer text-sm leading-5 font-normal text-foreground"
												>
													I am {MINIMUM_ACCOUNT_AGE} or older
												</Label>
											</div>
											<p class="text-xs leading-5 text-muted-foreground">
												Free AP Practice is for students {MINIMUM_ACCOUNT_AGE} and older. We save only
												this confirmation, not your birth date.
											</p>
										</div>
									{/if}
								</div>
							{/if}
						</div>

						{#if errorMessage || form?.error}<p
								class="mt-6 text-center text-sm text-destructive"
								role="alert"
							>
								{errorMessage || form?.error}
								{#if !errorMessage && form?.signInRequired}
									<a
										href={resolve(`login?redirect=${encodeURIComponent('/app/onboarding')}`)}
										target="_blank"
										rel="noopener"
										class="font-medium underline underline-offset-4"
									>
										Sign in
									</a>
								{/if}
							</p>{/if}
					</div>

					<div
						class="flex items-center justify-between gap-3 {currentStep === 'courses'
							? 'sticky bottom-0 z-10 flex-wrap border-t bg-background py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]'
							: ''}"
					>
						<div class="flex items-center gap-1">
							{#if !isFirst}<Button
									type="button"
									variant="ghost"
									onclick={goBack}
									disabled={saving || finishing}
								>
									<ArrowLeftIcon class="size-4" /> Back
								</Button>{/if}
						</div>
						{#if currentStep === 'courses'}
							<span role="status" class="text-sm text-muted-foreground tabular-nums">
								{selectedCourses.length} selected
							</span>
						{/if}
						<Button
							type="button"
							size="lg"
							onclick={advance}
							disabled={saving ||
								finishing ||
								(currentStep === 'courses' && !selectedCourses.length) ||
								(currentStep === 'welcome' && !canContinueWelcome)}
						>
							{#if saving}
								Saving…
							{:else if finishing}
								Opening your dashboard…
							{:else if isLast}
								Finish setup
							{:else}
								Continue
							{/if}{#if !saving && !finishing}
								<ChevronRightIcon class="size-4" />
							{/if}
						</Button>
					</div>
				</section>
			{/key}
		</form>
	</div>
</div>
