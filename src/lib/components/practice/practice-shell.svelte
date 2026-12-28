<script lang="ts">
	import { page } from '$app/state';
	import {
		storageKey,
		readPractice,
		practiceSchema,
		prunePractice,
		type PracticeSnapshot
	} from '#lib/client/practice-storage.js';
	import { onMount, setContext, untrack } from 'svelte';
	import McqPractice from '#lib/components/practice/mcq-practice.svelte';
	import QuestionSelector from '#lib/components/questions/question-selector.svelte';
	import type { AnswerResult, TutorMode } from '#lib/question-bank/mcq/types.js';
	import type { FrqAttemptView } from '#lib/question-bank/frq/types.js';
	import type { SharedQuizView } from '#lib/shared-practice/types.js';
	import { captureGenerateClicked } from '#lib/client/activation-analytics.js';
	import { createLazyComponentLoader } from '#lib/client/lazy-component.js';
	import LazyComponent from '#lib/components/app/lazy-component.svelte';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import { controlsPlacementKey } from '#lib/components/questions/question-shell.svelte';
	import * as Select from '#lib/components/ui/select/index.js';
	import PracticeStatus from './practice-status.svelte';
	import QuestionPlaceholder from './question-placeholder.svelte';

	export type PracticeMode = 'unlimited' | 'graded' | 'frq';
	export type PracticeInitialState = {
		selectedCourse?: string;
		selectedUnit?: string;
		unitRange?: number[];
		requestVersion?: number;
		presetQuestionId?: string;
		mode?: 'mcq' | 'frq';
	};
	export type PracticeCapabilities = {
		frqCourses?: readonly string[];
		tutorMode?: TutorMode;
	};
	export type PracticeQuizConfig = {
		count?: number;
		showTimer?: boolean;
		persistHistory?: boolean;
		sharedQuiz?: SharedQuizView | null;
	};
	export type PracticeEvent =
		| { type: 'selection-change'; selectedCourse: string; selectedUnit: string }
		| { type: 'mode-change'; mode: 'mcq' | 'frq' }
		| { type: 'generate'; selectedCourse: string; selectedUnit: string }
		| { type: 'answered'; result: AnswerResult }
		| { type: 'frq-graded'; attempt: FrqAttemptView }
		| { type: 'quiz-exit' };

	export type PracticeRunnerProps = {
		initial?: PracticeInitialState;
		capabilities?: PracticeCapabilities;
		quiz?: PracticeQuizConfig;
		presentation?: 'standard' | 'hero' | 'hero-card';
		cardShadow?: boolean;
		controlsPlacement?: 'inside' | 'outside';
		modeSwitcher?: 'select' | 'tabs';
		onEvent?: (event: PracticeEvent) => void;
	};

	let {
		initial = {},
		capabilities = {},
		quiz = {},
		presentation = 'standard',
		cardShadow,
		controlsPlacement = 'outside',
		modeSwitcher = 'select',
		onEvent
	}: PracticeRunnerProps = $props();

	setContext(controlsPlacementKey, () => controlsPlacement);

	const startingSelection = untrack(() => {
		const initialFrqCourses = capabilities.frqCourses ?? [];
		const startFrq = !quiz.sharedQuiz && initial.mode === 'frq' && initialFrqCourses.length > 0;
		let nextClass = initial.selectedCourse ?? '';
		let nextUnit = initial.selectedUnit ?? '';
		let nextRange = initial.unitRange;
		if (startFrq && nextClass && !initialFrqCourses.includes(nextClass)) {
			nextClass = '';
			nextUnit = '';
			nextRange = undefined;
		}
		const nextPracticeMode: PracticeMode = quiz.sharedQuiz
			? 'graded'
			: startFrq
				? 'frq'
				: 'unlimited';
		return {
			selectedCourse: nextClass,
			selectedUnit: nextUnit,
			unitRange: nextRange,
			practiceMode: nextPracticeMode
		};
	});

	let selectedCourse = $state(startingSelection.selectedCourse);
	let selectedUnit = $state(startingSelection.selectedUnit);
	let selectedFormat = $state('');
	let unitRange = $state<number[] | undefined>(startingSelection.unitRange);
	let requestVersion = $state(untrack(() => initial.requestVersion ?? 0));
	let quizRequestVersion = $state(0);
	let quizGenerating = $state(false);
	let presetQuestionId = $state(untrack(() => initial.presetQuestionId ?? ''));
	let count = $state(untrack(() => Math.min(50, Math.max(1, quiz.count ?? 10))));
	let practiceMode = $state<PracticeMode>(startingSelection.practiceMode);
	const loadQuizSession = createLazyComponentLoader(
		() => import('#lib/components/practice/quiz-session.svelte')
	);
	const loadFrqSession = createLazyComponentLoader(
		() => import('#lib/components/practice/frq-session.svelte')
	);

	const sharedQuiz = $derived(quiz.sharedQuiz ?? null);
	const persistQuizHistory = $derived(quiz.persistHistory ?? true);
	const frqCourses = $derived(capabilities.frqCourses ?? []);
	const frqEnabled = $derived(frqCourses.length > 0);
	const modeLabels = { unlimited: 'Unlimited MCQ', graded: 'Graded Quizzes', frq: 'Free Response' };
	const shortModeLabels = { unlimited: 'MCQ', graded: 'Quiz', frq: 'FRQ' };
	const availableModes = $derived<PracticeMode[]>(
		frqEnabled ? ['unlimited', 'graded', 'frq'] : ['unlimited', 'graded']
	);
	const tutorMode = $derived(capabilities.tutorMode ?? 'free');
	const mode = $derived<'mcq' | 'frq'>(practiceMode === 'frq' ? 'frq' : 'mcq');
	const activeQuizMode = $derived(Boolean(sharedQuiz) || practiceMode === 'graded');
	const showUnlimitedMcq = $derived(!activeQuizMode && practiceMode === 'unlimited');

	let sessionKey = $state('');
	let restored = $state.raw<PracticeSnapshot>();
	onMount(() => {
		prunePractice();
		sessionKey = storageKey(
			page.data.userId,
			'mcq',
			page.url.pathname,
			initial.selectedCourse,
			initial.selectedUnit,
			initial.unitRange,
			initial.presetQuestionId
		);
		if (!showUnlimitedMcq) return;
		restored = readPractice(sessionKey, practiceSchema);
		if (!restored) return;
		selectedCourse = restored.course;
		selectedUnit = restored.unit;
		unitRange = restored.range;
		requestVersion = 1;
	});

	function parsePracticeMode(next: string | undefined): PracticeMode {
		switch (next) {
			case 'graded':
				return 'graded';
			case 'frq':
				return frqEnabled ? 'frq' : 'unlimited';
			case 'unlimited':
				return 'unlimited';
			default:
				return 'unlimited';
		}
	}

	function setPracticeMode(next: string | undefined): void {
		const previous = practiceMode;
		const nextMode = parsePracticeMode(next);
		if (previous === nextMode) return;
		practiceMode = nextMode;
		restored = undefined;
		presetQuestionId = '';
		requestVersion = 0;
		quizRequestVersion = 0;
		quizGenerating = false;

		if (nextMode === 'frq') unitRange = undefined;
		if (nextMode === 'frq' && selectedCourse && !frqCourses.includes(selectedCourse)) {
			selectedCourse = '';
			selectedUnit = '';
			selectedFormat = '';
			unitRange = undefined;
			onEvent?.({ type: 'selection-change', selectedCourse: '', selectedUnit: '' });
		}

		const previousQuestionMode = previous === 'frq' ? 'frq' : 'mcq';
		const nextQuestionMode = nextMode === 'frq' ? 'frq' : 'mcq';
		if (nextQuestionMode !== previousQuestionMode) {
			onEvent?.({ type: 'mode-change', mode: nextQuestionMode });
		}
	}

	function handleSelectionChange(course: string, unit: string): void {
		restored = undefined;
		if (activeQuizMode) quizRequestVersion = 0;
		else requestVersion = 0;
		presetQuestionId = '';
		selectedCourse = course;
		selectedUnit = unit;
		onEvent?.({ type: 'selection-change', selectedCourse: course, selectedUnit: unit });
	}

	function handleQuizExit(): void {
		if (!sharedQuiz) quizRequestVersion = 0;
		onEvent?.({ type: 'quiz-exit' });
	}

	function handleFrqGraded(attempt: FrqAttemptView): void {
		onEvent?.({ type: 'frq-graded', attempt });
	}

	function handleGenerate(): void {
		restored = undefined;
		if (selectedCourse) captureGenerateClicked(selectedCourse, selectedUnit);
		if (activeQuizMode) {
			count = Math.min(50, Math.max(1, Math.floor(count || 10)));
			quizRequestVersion += 1;
		} else {
			requestVersion += 1;
		}
		onEvent?.({ type: 'generate', selectedCourse, selectedUnit });
	}
</script>

{#snippet modePicker()}
	<Select.Root type="single" value={practiceMode} onValueChange={setPracticeMode}>
		<Select.Trigger aria-label="Practice mode" class="w-full lg:w-auto">
			{modeLabels[practiceMode]}
		</Select.Trigger>
		<Select.Content>
			<Select.Group>
				{#each availableModes as value (value)}
					<Select.Item {value} label={modeLabels[value]}>{modeLabels[value]}</Select.Item>
				{/each}
			</Select.Group>
		</Select.Content>
	</Select.Root>
{/snippet}

{#snippet practiceControls(disabled = false)}
	{#if modeSwitcher === 'tabs'}
		<Tabs.Root value={practiceMode} onValueChange={setPracticeMode} class="mb-4">
			<Tabs.List variant="default" aria-label="Practice mode" class="w-full sm:w-fit">
				{#each availableModes as value (value)}
					<Tabs.Trigger {value}>
						<span class="sm:hidden">{shortModeLabels[value]}</span>
						<span class="hidden sm:inline">{modeLabels[value]}</span>
					</Tabs.Trigger>
				{/each}
			</Tabs.List>
		</Tabs.Root>
	{/if}
	<QuestionSelector
		modePicker={modeSwitcher === 'select' ? modePicker : undefined}
		bind:selectedCourse
		bind:selectedUnit
		bind:selectedFormat
		bind:unitRange
		{mode}
		allowedCourses={practiceMode === 'frq' ? frqCourses : undefined}
		quizMode={activeQuizMode}
		bind:count
		generateLabel={activeQuizMode
			? 'Start quiz'
			: requestVersion > 0
				? 'Next question'
				: 'Start practice'}
		generateDisabled={disabled || (activeQuizMode && quizGenerating)}
		onSelectionChange={handleSelectionChange}
		onGenerate={handleGenerate}
	/>
{/snippet}

{#snippet sessionFallback(message: string, retry?: () => void)}
	<PracticeStatus
		header={activeQuizMode && sharedQuiz ? undefined : practiceControls}
		extraShadow={cardShadow ?? presentation === 'hero-card'}
		title={message}
		busy={!retry}
		{retry}
	/>
{/snippet}

<div class="relative">
	<div class="mx-auto min-h-40 max-w-6xl">
		{#if practiceMode === 'frq' && !requestVersion}
			<QuestionPlaceholder
				controls={practiceControls}
				extraShadow={cardShadow ?? presentation === 'hero-card'}
			/>
		{:else if activeQuizMode}
			{#key `quiz:${selectedCourse}:${selectedUnit}:${unitRange?.join(',') ?? ''}:${sharedQuiz?.slug ?? ''}`}
				<LazyComponent
					fallback={sessionFallback}
					load={loadQuizSession}
					pending="Loading quiz…"
					error="Quiz could not be loaded."
				>
					{#snippet children(QuizSession)}
						<QuizSession
							cardShadow={cardShadow ?? presentation === 'hero-card'}
							setupControls={!sharedQuiz ? practiceControls : undefined}
							{selectedCourse}
							{selectedUnit}
							{unitRange}
							{count}
							requestVersion={sharedQuiz ? requestVersion : quizRequestVersion}
							bind:isGenerating={quizGenerating}
							persistHistory={persistQuizHistory}
							showTimer={quiz.showTimer}
							initialQuestions={sharedQuiz?.questions ?? null}
							sharedSlug={sharedQuiz?.slug ?? ''}
							title={sharedQuiz?.title}
							onExit={handleQuizExit}
						/>
					{/snippet}
				</LazyComponent>
			{/key}
		{:else if showUnlimitedMcq}
			{#key `${mode}:${selectedCourse}:${selectedUnit}:${unitRange?.join(',') ?? ''}`}
				<McqPractice
					{sessionKey}
					{restored}
					cardShadow={cardShadow ?? presentation === 'hero-card'}
					{selectedCourse}
					{selectedUnit}
					{unitRange}
					requestVersion={sessionKey ? requestVersion : 0}
					presetQuestionId={presetQuestionId || undefined}
					{tutorMode}
					setupControls={practiceControls}
					onAnswered={(result) => onEvent?.({ type: 'answered', result })}
				/>
			{/key}
		{:else if practiceMode === 'frq'}
			{#key `frq:${selectedCourse}:${selectedUnit}:${selectedFormat}`}
				<LazyComponent
					fallback={sessionFallback}
					load={loadFrqSession}
					pending="Loading free response…"
					error="Free response could not be loaded."
				>
					{#snippet children(FrqSession)}
						<FrqSession
							{selectedCourse}
							{selectedUnit}
							{selectedFormat}
							{requestVersion}
							{presetQuestionId}
							{tutorMode}
							onGraded={handleFrqGraded}
							setupControls={practiceControls}
							cardShadow={cardShadow ?? presentation === 'hero-card'}
						/>
					{/snippet}
				</LazyComponent>
			{/key}
		{/if}
	</div>
</div>
