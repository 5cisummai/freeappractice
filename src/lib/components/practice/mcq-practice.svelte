<script lang="ts">
	import { onMount, type Snippet } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import BugReportDialog from '#lib/components/questions/bug-report-dialog.svelte';
	import DesmosCalculator from '#lib/components/questions/desmos-calculator.svelte';
	import QuestionPlaceholder from '#lib/components/practice/question-placeholder.svelte';
	import QuestionCardSkeleton from '#lib/components/questions/question-card-skeleton.svelte';
	import EmptyState from '#lib/components/app/empty-state.svelte';
	import RichText from '#lib/components/content/rich-text.svelte';
	import { capturePostHogEvent } from '#lib/client/posthog-analytics.js';
	import FullQuestion from '#lib/components/questions/full-question.svelte';
	import { presentedStemFromMcq } from '#lib/components/questions/presented-question.js';
	import { createQuestionCore } from '#lib/components/questions/question-core.svelte.js';
	import QuestionTutor from '#lib/components/questions/question-tutor.svelte';
	import FirstUseHint from '#lib/components/onboarding/first-use-hint.svelte';
	import type { AnswerResult, BugReportContext, TutorMode } from '#lib/question-bank/mcq/types.js';
	import { getSubjectCalculator } from '#lib/question-bank/mcq/subject-calculator.js';
	import CalculatorIcon from '@tabler/icons-svelte/icons/calculator-filled';

	const lightbulbImage = '/illustrations/lightbulb.png';

	let {
		selectedCourse,
		selectedUnit,
		unitRange,
		requestVersion,
		presetQuestionId,
		showFirstUseHint = false,
		tutorMode = 'free',
		setupControls,
		cardShadow = false,
		onAnswered
	}: {
		selectedCourse: string;
		selectedUnit: string;
		unitRange?: readonly number[];
		requestVersion: number;
		presetQuestionId?: string;
		showFirstUseHint?: boolean;
		tutorMode?: TutorMode;
		setupControls?: Snippet;
		cardShadow?: boolean;
		onAnswered?: (result: AnswerResult) => void;
	} = $props();
	let selectedOption = $state<string | null>(null);
	let expanded = $state(false);

	let mounted = $state(false);
	let bugReportOpen = $state(false);
	let bugReportContext = $state<BugReportContext | null>(null);
	let calculatorOpen = $state(false);

	const calculatorType = $derived(getSubjectCalculator(selectedCourse));
	const hasCalculator = $derived(calculatorType !== 'none');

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
	const showQuestion = $derived(
		core.currentQuestion &&
			!core.showWarmingState &&
			!core.showEmptyState &&
			!core.showErrorState
	);

	onMount(() => {
		mounted = true;
		void core.init();

		return () => core.destroy();
	});

	let lastLoadedRequestVersion = 0;
	$effect(() => {
		const version = requestVersion;
		if (!mounted || version === 0 || version === lastLoadedRequestVersion) return;
		lastLoadedRequestVersion = version;
		void core.loadQuestion();
	});

	$effect(() => {
		if (!hasCalculator) calculatorOpen = false;
	});
</script>

{#if setupControls && !showQuestion && (core.showWarmingState || core.showErrorState)}
	<div class="mb-4">
		{@render setupControls()}
	</div>
{/if}

{#if core.showWarmingState}
	<Card.Root class="relative overflow-visible bg-transparent shadow-none ring-0">
		<Card.Content
			class="relative flex min-h-40 flex-col items-center justify-center gap-3 px-6 pb-12 text-center"
		>
			<p class="text-lg font-medium text-muted-foreground sm:text-xl">Practice is warming up</p>
			<p class="max-w-sm text-sm text-muted-foreground/80">
				{core.statusMessage ||
					'This course unit is still being prepared. Your class and unit selection are unchanged — retry in a moment.'}
			</p>
			<p class="text-xs text-muted-foreground/70">
				Typical wait about {core.poolWarmingRetryAfterSeconds}s
			</p>
			<Button onclick={() => void core.retryWarmingLoad()} disabled={core.isLoading}>
				{core.isLoading ? 'Checking…' : 'Retry now'}
			</Button>
		</Card.Content>
	</Card.Root>
{:else if setupControls && !core.currentQuestion && !core.showErrorState}
	<QuestionPlaceholder controls={setupControls} loading={showQuestionSkeleton} shadow={cardShadow} />
{:else if showQuestionSkeleton}
	<QuestionCardSkeleton />
{:else if core.showEmptyState}
	<EmptyState
		title="Ready When You Are"
		description="Select a course and unit, then start practicing."
		imageUrl={lightbulbImage}
	/>
{:else if core.showErrorState}
	<Card.Root class="relative overflow-visible bg-transparent shadow-none ring-0">
		<Card.Content
			class="relative flex min-h-40 flex-col items-center justify-center gap-3 px-6 pb-12 text-center"
		>
			<p class="text-lg font-medium text-muted-foreground sm:text-xl">
				We couldn’t load this question
			</p>
			<p class="max-w-sm text-sm text-muted-foreground/80">
				Sorry about that — we’ve noted this so we can get it fixed. Please try again in a moment.
			</p>
			<Button onclick={() => void core.loadQuestion()} disabled={core.isLoading}>Try again</Button>
		</Card.Content>
	</Card.Root>
{:else if core.currentQuestion}
	<FullQuestion
		class={cardShadow ? 'shadow-md' : ''}
		layout={expanded ? "fullscreen" : "compact"}
		title={[selectedCourse, selectedUnit].filter(Boolean).join(" · ")}
		onExpand={() => (expanded = true)}
		onClose={() => (expanded = false)}
		compactHeader={setupControls}
		stem={presentedStemFromMcq(core.currentQuestion)}
		questionNumber={core.effectiveQuestionNumber}
		choiceExplanations={core.currentQuestion.choiceExplanations}
		{selectedOption}
		struckOptionIds={core.optionMarks.struckOptionIds}
		textAnnotations={core.textAnnotations}
		hasCheckedAnswer={core.hasCheckedAnswer}
		checkedSelection={core.checkedSelection}
		correctAnswer={core.currentQuestion.correctAnswer}
		showFeedback
		onSelect={core.selectOption}
		onToggleStrike={core.toggleOptionStrike}
		onAddTextAnnotation={core.addTextAnnotation}
		onRemoveTextAnnotation={core.removeAnnotation}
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
		{/snippet}
		{#snippet footerActions()}
			<div class="flex flex-wrap items-center justify-between gap-3">
				{#if core.hasCheckedAnswer}
					<p class="text-sm text-muted-foreground" role="status">{core.feedbackMessage}</p>
				{:else}
					<div id="question-tools-hint-target" class="flex flex-wrap gap-1">
						<Button
							variant="ghost"
							size="sm"
							onclick={() => void core.skip()}
							disabled={core.isLoading}>Skip</Button
						>
						<Button
							variant="ghost"
							size="sm"
							onclick={() => void core.notLearned()}
							disabled={core.isLoading}>I haven't learned this yet</Button
						>
						<Button variant="ghost" size="sm" onclick={handleReportBugAction}>Report a bug</Button>
					</div>
				{/if}
				<div class="ml-auto flex flex-wrap gap-2">
					{#if core.hasCheckedAnswer}
						{#if core.currentQuestion?.explanation && !core.currentQuestion.choiceExplanations}
							<Button variant="outline" size="sm" onclick={openExplanation}>Show Explanation</Button
							>
						{/if}
						<Button size="sm" onclick={() => void core.next()} disabled={core.isLoading}
							>Next Question</Button
						>
					{:else}
						<Button
							size="sm"
							disabled={!selectedOption || core.isLoading}
							onclick={core.checkAnswer}>Check Answer</Button
						>
					{/if}
				</div>
			</div>
		{/snippet}
	</FullQuestion>

	{#if showFirstUseHint}
		<FirstUseHint
			id="question-tools"
			anchorId="question-tools-hint-target"
			active={Boolean(core.currentQuestion && !core.hasCheckedAnswer)}
			skipWhenInactive={core.hasCheckedAnswer}
			side="top"
			align="start"
		/>
	{/if}
	{#if core.currentQuestion && tutorMode !== 'hidden'}
		{#key core.currentQuestion.questionId ?? core.currentQuestion.prompt}
			<QuestionTutor
				{tutorMode}
				course={selectedCourse}
				unit={selectedUnit}
				questionId={core.currentQuestion.questionId}
				topic={core.currentQuestion.topic}
				{showFirstUseHint}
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
				<p class="text-xs text-muted-foreground">Thanks, this helps improve future questions.</p>
			{:else}
				<Button
					variant="ghost"
					size="xs"
					onclick={() => core.submitQuestionFeedback('answer_incorrect')}>Answer is wrong</Button
				>
				<Button
					variant="ghost"
					size="xs"
					onclick={() => core.submitQuestionFeedback('question_unclear')}
					>Question is unclear</Button
				>
				<Button
					variant="ghost"
					size="xs"
					onclick={() => core.submitQuestionFeedback('explanation_unclear')}
					>Explanation is unclear</Button
				>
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
					{@const isCorrect = core.checkedSelection === core.currentQuestion.correctAnswer}
					{@const showCorrectAnswer = Boolean(core.currentQuestion.correctAnswer) && !isCorrect}
					<Dialog.Title>
						{isCorrect ? 'Correct!' : 'Review Explanation'}
					</Dialog.Title>
					{#if showCorrectAnswer}
						<Dialog.Description>
							Correct answer:
							<span class="font-semibold text-foreground">{core.currentQuestion.correctAnswer}</span
							>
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
							Thanks, this helps improve future questions.
						</p>
					{:else}
						<div class="mt-1 flex flex-wrap gap-0.5">
							<Button
								variant="ghost"
								size="xs"
								class="text-muted-foreground"
								onclick={() => core.submitQuestionFeedback('answer_incorrect')}
								>Answer is wrong</Button
							>
							<Button
								variant="ghost"
								size="xs"
								class="text-muted-foreground"
								onclick={() => core.submitQuestionFeedback('question_unclear')}
								>Question is unclear</Button
							>
							<Button
								variant="ghost"
								size="xs"
								class="text-muted-foreground"
								onclick={() => core.submitQuestionFeedback('explanation_unclear')}
								>Explanation is unclear</Button
							>
						</div>
					{/if}
				</div>
			</Dialog.Content>
		</Dialog.Root>
	{/if}
{/if}
