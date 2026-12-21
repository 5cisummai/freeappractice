<script lang="ts">
	import { onDestroy, onMount, type Snippet } from 'svelte';
	import PracticeStatus from './practice-status.svelte';
	import QuestionPlaceholder from './question-placeholder.svelte';
	import FullQuestion from '#lib/components/questions/full-question.svelte';
	import FrqResponse from '#lib/components/questions/frq-response.svelte';
	import FrqFeedback from '#lib/components/questions/frq-feedback.svelte';
	import QuestionTutor from '#lib/components/questions/question-tutor.svelte';
	import { createFrqCore } from '#lib/components/questions/frq-core.svelte.js';
	import { presentedStemFromFrq } from '#lib/components/questions/presented-question.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { FrqAttemptView } from '#lib/question-bank/frq/types.js';
	import type { ExamNavItem, TutorMode } from '#lib/question-bank/mcq/types.js';

	type FrqSessionProps = {
		selectedCourse: string;
		selectedUnit: string;
		selectedFormat?: string;
		requestVersion: number;
		presetQuestionId?: string;
		tutorMode?: TutorMode;
		showFirstUseHint?: boolean;
		onGraded?: (attempt: FrqAttemptView) => void;
		onSkipped?: () => void;
		setupControls?: Snippet<[disabled?: boolean]>;
		cardShadow?: boolean;
		nextAfterGrade?: boolean;
		examSection?: {
			responses: Record<string, string>;
			remainingMs: number | null;
			onChange: (responses: Record<string, string>) => void;
			onNext: () => void;
			onPrevious: () => void;
			onGoTo: (index: number) => void;
			onFinish: () => void;
			index: number;
			count: number;
		};
	};

	let {
		selectedCourse,
		selectedUnit,
		selectedFormat = '',
		requestVersion,
		presetQuestionId = '',
		tutorMode = 'free',
		showFirstUseHint = false,
		onGraded,
		onSkipped,
		setupControls,
		cardShadow = false,
		nextAfterGrade = true,
		examSection
	}: FrqSessionProps = $props();

	let mounted = $state(false);
	let flagged = $state(false);
	let stage = $state<'question' | 'review'>('question');

	const core = createFrqCore({
		getSelectedCourse: () => selectedCourse,
		getSelectedUnit: () => selectedUnit,
		getSelectedFormat: () => selectedFormat,
		getRequestVersion: () => requestVersion,
		getPresetQuestionId: () => presetQuestionId,
		getMounted: () => mounted,
		getOnGraded: () => onGraded,
		getOnSkip: () => onSkipped,
		getIsExam: () => Boolean(examSection),
		getExamResponses: () => examSection?.responses,
		onExamResponse: (responses) => examSection?.onChange(responses)
	});

	let expanded = $state(false);
	const navItems = $derived.by((): ExamNavItem[] =>
		Array.from({ length: examSection?.count ?? 1 }, (_, index) => ({
			index,
			loaded: true,
			answered: index === (examSection?.index ?? 0) && (core.hasResponse || Boolean(core.grade)),
			flagged: index === (examSection?.index ?? 0) && flagged,
			failed: false
		}))
	);

	$effect(() => {
		core.syncRequestVersion();
	});

	onMount(() => {
		mounted = true;
	});

	onDestroy(() => {
		mounted = false;
		core.destroy();
	});

	function enterReview(): void {
		stage = 'review';
	}

	function exitReviewTo(_index: number): void {
		stage = 'question';
	}

	function handleSkip(): void {
		flagged = false;
		stage = 'question';
		core.skip();
	}

	function handleNextQuestion(): void {
		flagged = false;
		stage = 'question';
		void core.nextQuestion();
	}
</script>

{#snippet controls()}
	{@render setupControls?.(core.isLoading || core.isGrading)}
{/snippet}

{#snippet practiceActions()}
	<div class="flex flex-wrap items-center justify-end gap-2">
		{#if core.grade}
			{#if nextAfterGrade}<Button onclick={handleNextQuestion}>Next question</Button>{/if}
		{:else}
			<Button variant="outline" onclick={handleSkip} disabled={core.isGrading}>Skip</Button>
			<Button onclick={() => void core.submit()} disabled={!core.hasResponse || core.isGrading}>
				{core.isGrading ? 'Grading…' : 'Submit for feedback'}
			</Button>
		{/if}
	</div>
{/snippet}

{#if core.isPoolWarming}
	<PracticeStatus
		header={setupControls ? controls : undefined}
		extraShadow={cardShadow}
		title="Written-response practice is warming up"
		message={core.statusMessage || 'This course unit is still being prepared. Your class and unit selection are unchanged.'}
		waitSeconds={core.poolWarmingRetryAfterSeconds}
		busy={core.isLoading}
		retry={() => void core.retryWarmingLoad()}
	/>
{:else if setupControls && (core.isLoading || (!core.question && !core.errorMessage))}
	<QuestionPlaceholder {controls} loading extraShadow={cardShadow} />
{:else if core.isLoading || (!core.question && !core.errorMessage)}
	<PracticeStatus extraShadow={cardShadow} title="Loading written-response practice…" busy />
{:else if core.errorMessage && !core.question}
	<PracticeStatus
		header={setupControls ? controls : undefined}
		extraShadow={cardShadow}
		title="We couldn’t load this question"
		message={core.errorMessage}
		retry={() => void core.loadQuestion()}
	/>
{:else if core.question}
	{@const question = core.question}
	<FullQuestion
		layout={examSection || expanded ? 'fullscreen' : 'compact'}
		class={cardShadow && !expanded && !examSection ? 'shadow-md' : ''}
		setupControls={setupControls ? controls : undefined}
		footerActions={examSection ? undefined : practiceActions}
		onExpand={() => (expanded = true)}
		stem={presentedStemFromFrq(question)}
		questionNumber={examSection ? examSection.index + 1 : 1}
		totalQuestions={examSection?.count ?? 1}
		title="Free Response"
		reviewTitle="Free Response"
		{stage}
		{flagged}
		{navItems}
		elapsedMs={core.elapsedMs}
		remainingMs={examSection?.remainingMs}
		isLastQuestion={examSection ? examSection.index === examSection.count - 1 : true}
		prevDisabled={!examSection || examSection.index === 0}
		nextActionLabel={examSection && examSection.index < examSection.count - 1 ? 'Next' : 'Review'}
		onToggleFlag={examSection ? () => (flagged = !flagged) : undefined}
		onPrev={() => examSection?.onPrevious()}
		onNext={() =>
			examSection && examSection.index < examSection.count - 1
				? examSection.onNext()
				: enterReview()}
		onGoTo={(index) => {
			if (examSection) examSection.onGoTo(index);
			else exitReviewTo(index);
		}}
		onEnterReview={enterReview}
		onSubmit={examSection?.onFinish}
		onClose={examSection ? undefined : () => (expanded = false)}
	>
		{#snippet response()}
			{#if core.grade}
				<FrqFeedback
					grade={core.grade}
					disagreementReported={core.disagreementReported}
					onReportDisagreement={core.reportDisagreement}
				/>
			{/if}
			<FrqResponse
				{question}
				responses={core.responses}
				grade={core.grade}
				disabled={Boolean(core.grade) || core.isGrading}
				onUpdate={core.updateResponse}
			/>
			{#if core.errorMessage}<p role="alert" class="mt-3 text-sm text-destructive">
					{core.errorMessage}
				</p>{/if}
		{/snippet}

		{#snippet tools()}
			{#key question.questionId}
				<QuestionTutor
					{tutorMode}
					course={question.course}
					unit={question.unit}
					questionId={question.questionId}
					frqQuestionId={question.questionId}
					frqAttemptId={core.attemptId}
					topic={question.formatId}
					{showFirstUseHint}
				/>
			{/key}
		{/snippet}
	</FullQuestion>
{/if}
