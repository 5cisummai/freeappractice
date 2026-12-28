<script lang="ts">
	import { celebrate } from '#lib/client/celebrate.js';
	import { savePractice, type PracticeSnapshot } from '#lib/client/practice-storage.js';
	import { onMount, untrack, type Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import BugReportDialog from '#lib/components/questions/bug-report-dialog.svelte';
	import DesmosCalculator from '#lib/components/questions/desmos-calculator.svelte';
	import PracticeStatus from './practice-status.svelte';
	import QuestionPlaceholder from '#lib/components/practice/question-placeholder.svelte';
	import RichText from '#lib/components/content/rich-text.svelte';
	import { capturePostHogEvent } from '#lib/client/posthog-analytics.js';
	import FullQuestion from '#lib/components/questions/full-question.svelte';
	import { presentedStemFromMcq } from '#lib/components/questions/presented-question.js';
	import { createQuestionCore } from '#lib/components/questions/question-core.svelte.js';
	import QuestionTutor from '#lib/components/questions/question-tutor.svelte';
	import type { AnswerResult, BugReportContext, TutorMode } from '#lib/question-bank/mcq/types.js';
	import { getSubjectCalculator } from '#lib/question-bank/mcq/subject-calculator.js';
	import CalculatorIcon from '@tabler/icons-svelte/icons/calculator-filled';
	import EllipsisIcon from '@tabler/icons-svelte/icons/dots';
	import BookmarkIcon from '@tabler/icons-svelte/icons/bookmark';
	import BookmarkFilledIcon from '@tabler/icons-svelte/icons/bookmark-filled';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { toast } from 'svelte-sonner';

	let {
		sessionKey,
		restored,
		selectedCourse,
		selectedUnit,
		unitRange,
		requestVersion,
		presetQuestionId,
		tutorMode = 'free',
		setupControls,
		cardShadow = false,
		onAnswered
	}: {
		sessionKey: string;
		restored?: PracticeSnapshot;
		selectedCourse: string;
		selectedUnit: string;
		unitRange?: readonly number[];
		requestVersion: number;
		presetQuestionId?: string;
		tutorMode?: TutorMode;
		setupControls: Snippet;
		cardShadow?: boolean;
		onAnswered?: (result: AnswerResult) => void;
	} = $props();
	let selectedOption = $state<string | null>(null);
	let expanded = $state(false);

	let mounted = $state(false);
	let bugReportOpen = $state(false);
	let bugReportContext = $state<BugReportContext | null>(null);
	let calculatorOpen = $state(false);
	let moreActionsOpen = $state(false);

	const calculatorType = $derived(getSubjectCalculator(selectedCourse));
	const hasCalculator = $derived(calculatorType !== 'none');

	let correctRun = 0;
	function checkAnswer(event: MouseEvent) {
		if (core.hasCheckedAnswer || !selectedOption) return;
		const choice = (event.currentTarget as HTMLElement)
			.closest('section, [role="dialog"]')
			?.querySelector('[data-option-id][aria-checked="true"]');
		core.checkAnswer();
		correctRun = core.answerResult?.isCorrect ? correctRun + 1 : 0;
		if (correctRun) void celebrate(correctRun % 5 === 0 ? 'stars' : 'correct', choice);
	}

	const core = createQuestionCore({
		getSelectedCourse: () => selectedCourse,
		getSelectedUnit: () => selectedUnit,
		getUnitRange: () => unitRange,
		getRequestVersion: () => requestVersion,
		getPresetQuestionId: () => presetQuestionId,
		getQuestionNumber: () => '',
		getQuizMode: () => false,
		getQuizQuestion: () => null,
		getQuizAnswer: () => null,
		getAutoShowExplanation: () => true,
		getSelectedOption: () => selectedOption,
		getMounted: () => mounted,
		setSelectedOption: (value) => {
			selectedOption = value;
		},
		onAnswered: (result) => onAnswered?.(result)
	});

	let bookmarkedIds = $state<string[]>([]);
	let bookmarkPending = $state(false);
	const currentQuestionId = $derived(core.currentQuestion?.questionId);
	const isBookmarked = $derived(
		currentQuestionId ? bookmarkedIds.includes(currentQuestionId) : false
	);

	async function loadBookmarkedIds(): Promise<void> {
		try {
			// Plain fetch: guests get a 401 and should simply see no bookmarks.
			const response = await fetch('/api/me/bookmarks?ids=1');
			if (!response.ok) return;
			const data = (await response.json()) as { questionIds?: string[] };
			bookmarkedIds = data.questionIds ?? [];
		} catch {
			// Bookmark state is optional; the toggle still works without it.
		}
	}

	async function toggleBookmark(): Promise<void> {
		const questionId = currentQuestionId;
		if (!questionId || bookmarkPending) return;
		bookmarkPending = true;
		try {
			const response = await fetch('/api/me/bookmarks', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ questionId })
			});
			if (response.status === 401) {
				toast.error('Sign in to bookmark questions.');
				return;
			}
			if (!response.ok) throw new Error('Bookmark request failed');
			const { bookmarked } = (await response.json()) as { bookmarked: boolean };
			bookmarkedIds = bookmarked
				? [...bookmarkedIds.filter((id) => id !== questionId), questionId]
				: bookmarkedIds.filter((id) => id !== questionId);
			toast.success(bookmarked ? 'Question bookmarked.' : 'Bookmark removed.');
		} catch {
			toast.error('Could not update bookmark. Please try again.');
		} finally {
			bookmarkPending = false;
		}
	}

	function handleReportBugAction(): void {
		const ctx: BugReportContext = {
			questionId: core.currentQuestion?.questionId,
			questionNumber: core.effectiveQuestionNumber,
			selectedCourse,
			selectedUnit,
			prompt: core.currentQuestion?.prompt,
			correctAnswer: core.currentQuestion?.correctAnswer,
			hasStimulus: Boolean(core.currentQuestion?.hasStimulus)
		};
		bugReportContext = ctx;
		bugReportOpen = true;
	}

	function openExplanation(): void {
		if (core.currentQuestion?.choiceExplanations) return;
		core.setShowExplanation(true);
		capturePostHogEvent('explanation_viewed', {
			question_id: core.currentQuestion?.questionId,
			course: selectedCourse,
			unit: selectedUnit,
			topic: core.currentQuestion?.topic,
			source: core.currentQuestion?.source,
			is_correct: core.answerResult?.isCorrect
		});
	}

	const trackedInlineQuestions = new WeakSet<object>();
	$effect(() => {
		const question = core.currentQuestion;
		if (
			core.hasCheckedAnswer &&
			question?.choiceExplanations &&
			!trackedInlineQuestions.has(question)
		) {
			trackedInlineQuestions.add(question);
			capturePostHogEvent('explanation_viewed', {
				question_id: question.questionId,
				course: selectedCourse,
				unit: selectedUnit,
				topic: question.topic,
				source: question.source,
				is_correct: core.answerResult?.isCorrect
			});
		}
	});

	const showQuestionSkeleton = $derived(
		!core.currentQuestion &&
			(core.isLoading || (requestVersion > 0 && !core.showWarmingState && !core.showErrorState))
	);
	onMount(() => {
		mounted = true;
		void core.init();
		void loadBookmarkedIds();

		return () => core.destroy();
	});

	let lastLoadedRequestVersion = 0;
	$effect(() => {
		const version = requestVersion;
		if (!mounted || version === 0 || version === lastLoadedRequestVersion) return;
		lastLoadedRequestVersion = version;
		correctRun = 0;
		untrack(() => {
			if (restored && version === 1) {
				core.restore(restored);
				if (core.currentQuestion) trackedInlineQuestions.add(core.currentQuestion);
			} else {
				savePractice(sessionKey, null);
				void core.loadQuestion();
			}
		});
	});

	$effect(() => {
		const snapshot = core.snapshot;
		if (sessionKey && snapshot)
			savePractice(sessionKey, {
				...snapshot,
				course: selectedCourse,
				unit: selectedUnit,
				range: unitRange
			});
	});

	$effect(() => {
		if (!hasCalculator) calculatorOpen = false;
	});
</script>

{#if core.showWarmingState}
	<PracticeStatus
		header={setupControls}
		extraShadow={cardShadow}
		title="No questions available right now"
		warming
		busy={core.isLoading}
		retry={() => void core.retryWarmingLoad()}
	/>
{:else if core.showErrorState}
	<PracticeStatus
		header={setupControls}
		extraShadow={cardShadow}
		title="We couldn’t load this question"
		message="Please try again in a moment."
		busy={core.isLoading}
		retry={() => void core.loadQuestion()}
	/>
{:else if !core.currentQuestion}
	<QuestionPlaceholder
		controls={setupControls}
		loading={showQuestionSkeleton}
		extraShadow={cardShadow}
	/>
{:else if core.currentQuestion}
	<FullQuestion
		class={cardShadow ? 'shadow-md' : ''}
		layout={expanded ? 'fullscreen' : 'compact'}
		title={[selectedCourse, selectedUnit].filter(Boolean).join(' · ')}
		onExpand={() => (expanded = true)}
		onClose={() => (expanded = false)}
		{setupControls}
		stem={presentedStemFromMcq(core.currentQuestion)}
		questionNumber={core.effectiveQuestionNumber}
		choiceExplanations={core.currentQuestion.choiceExplanations}
		{selectedOption}
		struckOptionIds={core.optionMarks.struckOptionIds}
		hasCheckedAnswer={core.hasCheckedAnswer}
		checkedSelection={core.checkedSelection}
		correctAnswer={core.currentQuestion.correctAnswer}
		showFeedback
		onSelect={core.selectOption}
		onToggleStrike={core.toggleOptionStrike}
	>
		{#snippet toolbarActions()}
			{#if hasCalculator}
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Open Calculator"
					aria-pressed={calculatorOpen}
					onclick={() => (calculatorOpen = !calculatorOpen)}
				>
					<CalculatorIcon class="size-4" />
				</Button>
			{/if}
			{#if currentQuestionId}
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label={isBookmarked ? 'Remove bookmark' : 'Bookmark question'}
					aria-pressed={isBookmarked}
					disabled={bookmarkPending}
					onclick={() => void toggleBookmark()}
				>
					{#if isBookmarked}
						<BookmarkFilledIcon class="size-4" />
					{:else}
						<BookmarkIcon class="size-4" />
					{/if}
				</Button>
			{/if}
		{/snippet}
		{#snippet footerActions()}
			<div class="flex flex-wrap items-center justify-between gap-3">
				{#if core.hasCheckedAnswer}
					<p class="text-sm text-muted-foreground" role="status">{core.feedbackMessage}</p>
				{:else}
					<div class="flex flex-wrap gap-1">
						<Button
							variant="ghost"
							size="sm"
							onclick={() => void core.skip()}
							disabled={core.isLoading}
						>
							Skip
						</Button>
						<Button
							variant="ghost"
							size="sm"
							class="hidden sm:inline-flex"
							onclick={() => void core.notLearned()}
							disabled={core.isLoading}
						>
							I haven't learned this yet
						</Button>
						<Button
							variant="ghost"
							size="sm"
							class="hidden sm:inline-flex"
							onclick={handleReportBugAction}
						>
							Report a bug
						</Button>
						<Popover.Root bind:open={moreActionsOpen}>
							<Popover.Trigger>
								{#snippet child({ props })}
									<Button
										{...props}
										variant="ghost"
										size="icon-sm"
										class="sm:hidden"
										aria-label="More question actions"
									>
										<EllipsisIcon class="size-4" />
									</Button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content align="start" class="w-56 gap-0.5 p-1">
								<Button
									variant="ghost"
									class="h-9 w-full justify-start px-2 font-normal"
									disabled={core.isLoading}
									onclick={() => {
										moreActionsOpen = false;
										void core.notLearned();
									}}
								>
									I haven't learned this yet
								</Button>
								<Button
									variant="ghost"
									class="h-9 w-full justify-start px-2 font-normal"
									onclick={() => {
										moreActionsOpen = false;
										handleReportBugAction();
									}}
								>
									Report a bug
								</Button>
							</Popover.Content>
						</Popover.Root>
					</div>
				{/if}
				<div class="ml-auto flex flex-wrap gap-2">
					{#if core.hasCheckedAnswer}
						{#if core.currentQuestion?.explanation && !core.currentQuestion.choiceExplanations}
							<Button variant="outline" size="sm" onclick={openExplanation}>
								Show Explanation
							</Button>
						{/if}
						<Button size="sm" onclick={() => void core.next()} disabled={core.isLoading}>
							Next Question
						</Button>
					{:else}
						<Button size="sm" disabled={!selectedOption || core.isLoading} onclick={checkAnswer}>
							Check Answer
						</Button>
					{/if}
				</div>
			</div>
		{/snippet}
	</FullQuestion>

	{#if core.currentQuestion && tutorMode !== 'hidden'}
		{#key core.currentQuestion.questionId ?? core.currentQuestion.prompt}
			<QuestionTutor
				{tutorMode}
				course={selectedCourse}
				unit={selectedUnit}
				questionId={core.currentQuestion.questionId}
				topic={core.currentQuestion.topic}
			/>
		{/key}
	{/if}

	<BugReportDialog
		bind:open={bugReportOpen}
		context={bugReportContext}
		{selectedCourse}
		{selectedUnit}
	/>

	{#if calculatorOpen && calculatorType !== 'none'}
		<DesmosCalculator type={calculatorType} onClose={() => (calculatorOpen = false)} />
	{/if}

	{#if core.hasCheckedAnswer && core.currentQuestion?.choiceExplanations}
		<div class="mt-3 flex flex-wrap gap-1">
			{#if core.questionFeedbackReason}
				<p class="text-xs text-muted-foreground">
					{core.questionFeedbackNeedsSignIn
						? 'Sign in to send question feedback.'
						: 'Thanks, this helps improve future questions.'}
				</p>
			{:else}
				<Button
					variant="ghost"
					size="xs"
					onclick={() => core.submitQuestionFeedback('answer_incorrect')}
				>
					Answer is wrong
				</Button>
				<Button
					variant="ghost"
					size="xs"
					onclick={() => core.submitQuestionFeedback('question_unclear')}
				>
					Question is unclear
				</Button>
				<Button
					variant="ghost"
					size="xs"
					onclick={() => core.submitQuestionFeedback('explanation_unclear')}
				>
					Explanation is unclear
				</Button>
			{/if}
		</div>
	{/if}

	{#if core.currentQuestion?.explanation && !core.currentQuestion?.choiceExplanations}
		<Dialog.Root open={core.showExplanation} onOpenChange={(open) => core.setShowExplanation(open)}>
			<Dialog.Content
				class="max-h-[min(85vh,40rem)] w-full max-w-2xl gap-0 overflow-y-auto sm:max-w-2xl"
				showCloseButton={true}
			>
				<Dialog.Header class="gap-2 text-left">
					{const isCorrect = $derived(core.checkedSelection === core.currentQuestion.correctAnswer)}
					{const showCorrectAnswer = $derived(
						Boolean(core.currentQuestion.correctAnswer) && !isCorrect
					)}
					<Dialog.Title>
						{isCorrect ? 'Correct!' : 'Review Explanation'}
					</Dialog.Title>
					{#if showCorrectAnswer}
						<Dialog.Description>
							Correct answer:
							<span class="font-semibold text-foreground">
								{core.currentQuestion.correctAnswer}
							</span>
						</Dialog.Description>
					{:else}
						<Dialog.Description class="sr-only">
							Detailed explanation for this question.
						</Dialog.Description>
					{/if}
				</Dialog.Header>
				<RichText
					text={core.currentQuestion.explanation}
					blocks
					class="mt-2 text-sm leading-6 text-foreground/90"
				/>
				<Dialog.Footer class="mt-6 sm:justify-end">
					<Dialog.Close>
						{#snippet child({ props })}
							<Button variant="outline" {...props}>Close</Button>
						{/snippet}
					</Dialog.Close>
				</Dialog.Footer>
				<div class="mt-8 pt-3">
					{#if core.questionFeedbackReason}
						<p class="mt-1.5 text-xs text-muted-foreground/70">
							{core.questionFeedbackNeedsSignIn
								? 'Sign in to send question feedback.'
								: 'Thanks, this helps improve future questions.'}
						</p>
					{:else}
						<div class="mt-1 flex flex-wrap gap-0.5">
							<Button
								variant="ghost"
								size="xs"
								class="text-muted-foreground"
								onclick={() => core.submitQuestionFeedback('answer_incorrect')}
							>
								Answer is wrong
							</Button>
							<Button
								variant="ghost"
								size="xs"
								class="text-muted-foreground"
								onclick={() => core.submitQuestionFeedback('question_unclear')}
							>
								Question is unclear
							</Button>
							<Button
								variant="ghost"
								size="xs"
								class="text-muted-foreground"
								onclick={() => core.submitQuestionFeedback('explanation_unclear')}
							>
								Explanation is unclear
							</Button>
						</div>
					{/if}
				</div>
			</Dialog.Content>
		</Dialog.Root>
	{/if}
{/if}
