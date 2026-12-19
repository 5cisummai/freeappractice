<script lang="ts">
	import { onDestroy, onMount, type Snippet } from 'svelte';
	import QuestionPlaceholder from '#lib/components/practice/question-placeholder.svelte';
	import { SvelteSet } from 'svelte/reactivity';
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import EmptyState from '#lib/components/app/empty-state.svelte';
	import McqAnswerChoices from '#lib/components/questions/mcq-answer-choices.svelte';
	import FullQuestion from '#lib/components/questions/full-question.svelte';
	import { presentedStemFromMcq } from '#lib/components/questions/presented-question.js';
	import { createExamCore } from '#lib/components/questions/exam-core.svelte.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { apiFetch, getResponseMessage, readJsonOrNull } from '#lib/client/api.js';
	import { resolveEffectiveUnit } from '#lib/catalog/courses.js';
	import { resolveQuestionMainTopic } from '#lib/question-bank/main-topic.js';
	import { requestMcqQuestion, requestMcqQuiz } from '#lib/question-bank/request.client.js';
	import {
		classifyQuizStartFailure,
		quizStartFailedProperties,
		quizStartedProperties,
		type QuizStartFailure
	} from '#lib/question-bank/mcq/quiz-start-failure.js';
	import { capturePostHogEvent } from '#lib/client/posthog-analytics.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import { createTextAnnotation } from '#lib/components/questions/text-annotation-dom.js';
	import type {
		AddTextAnnotationInput,
		ExamSnapshot,
		GeneratedQuestion,
		TextAnnotation
	} from '#lib/question-bank/mcq/types.js';
	import { savePendingSharedQuizRun } from '#lib/shared-practice/pending-runs.js';
	import type { PendingSharedQuizRun } from '#lib/shared-practice/types.js';
	import ChevronDownIcon from '@tabler/icons-svelte/icons/chevron-down';
	import CopyIcon from '@tabler/icons-svelte/icons/copy';
	import ShareIcon from '@tabler/icons-svelte/icons/share';

	type QuizSessionProps = {
		setupControls?: Snippet;
		cardShadow?: boolean;
		selectedCourse: string;
		selectedUnit: string;
		unitRange?: readonly number[];
		count: number;
		requestVersion: number;
		enabled?: boolean;
		isGenerating?: boolean;
		persistHistory?: boolean;
		showTimer?: boolean;
		showCoachReview?: boolean;
		initialQuestions?: GeneratedQuestion[] | null;
		sharedSlug?: string;
		title?: string;
		onExit?: () => void;
		examSection?: {
			startedAtMs: number;
			timeLimitMs: number | null;
			selections: Array<string | null>;
			onChange: (index: number, value: string | null) => void;
			onComplete: () => void;
		};
	};

	const trackedExplanationQuestions = new WeakSet<object>();

	let {
		setupControls,
		cardShadow = false,
		selectedCourse,
		selectedUnit,
		unitRange,
		count,
		requestVersion,
		enabled = true,
		isGenerating = $bindable(false),
		persistHistory = true,
		showTimer = true,
		showCoachReview = true,
		initialQuestions = null,
		sharedSlug = '',
		title,
		onExit,
		examSection
	}: QuizSessionProps = $props();

	let expanded = $state(false);
	let mounted = $state(false);
	let exitConfirmOpen = $state(false);
	let historyStatus = $state<'idle' | 'saving' | 'saved' | 'error'>('idle');
	let historyError = $state('');
	let shareStatus = $state('');
	let shareUrl = $state('');
	let shareCreating = $state(false);
	let shareOpen = $state(false);
	let showSignupPrompt = $state(false);
	let struckByQuestionId = $state<Record<string, string[]>>({});
	let annotationsByQuestionId = $state<Record<string, TextAnnotation[]>>({});
	let annotationsByStimulusId = $state<Record<string, TextAnnotation[]>>({});
	let stimulusScrollTopById = $state<Record<string, number>>({});
	let lastSnapshot = $state<ExamSnapshot | null>(null);
	let followUp = $state<{
		missedIds: string[];
		allIds: string[];
		missedTopics: string[];
		originalScore: string;
		matched: number;
	} | null>(null);
	let recapOpenByIndex = $state<Record<number, boolean>>({});
	let lastStartFailure = $state<QuizStartFailure | null>(null);
	let lastRequestVersion = 0;
	let lastSelectionKey = '';

	const exam = createExamCore({
		getMounted: () => mounted,
		loadQuestion: async (excludeIds) => {
			const unit = resolveEffectiveUnit(selectedCourse, selectedUnit, unitRange);
			const result = await requestMcqQuestion(selectedCourse, unit, excludeIds);
			if (!result.question.correctAnswer) {
				throw new Error('Question did not include an answer key.');
			}
			return result.question;
		},
		loadQuestions: async (requestedCount) => {
			const session = followUp;
			try {
				const result = await requestMcqQuiz(
					selectedCourse,
					selectedUnit,
					requestedCount,
					unitRange,
					session
						? {
								focusQuestionIds: session.missedIds,
								excludeQuestionIds: session.allIds
							}
						: undefined
				);
				if (session && result.focusMatchedCount !== undefined) {
					followUp = { ...session, matched: result.focusMatchedCount };
					capturePostHogEvent('fix_mistakes_started', {
						course: selectedCourse,
						unit: selectedUnit || 'All Units',
						missedCount: session.missedIds.length,
						requestedCount,
						focusMatchedCount: result.focusMatchedCount
					});
				}
				if (result.questions.some((question) => !question.correctAnswer)) {
					throw new Error('Quiz service returned a question without an answer key.');
				}
				return result.questions;
			} catch (error) {
				lastStartFailure = classifyQuizStartFailure(error);
				throw error;
			}
		},
		onComplete: (snapshot) => {
			if (examSection) {
				examSection.onComplete();
				return;
			}
			lastSnapshot = snapshot;
			if (followUp) {
				const missedTopicSet = new Set(
					followUp.missedTopics.map((topic) => topic.trim().toLowerCase()).filter(Boolean)
				);
				const improvedTopics = new SvelteSet<string>();
				for (let index = 0; index < exam.questions.length; index += 1) {
					const question = exam.questions[index];
					const answer = exam.answers[index];
					if (!question || answer?.isCorrect !== true) continue;
					const label = resolveQuestionMainTopic(question.mainTopic, question.topicsCovered)
						.trim()
						.toLowerCase();
					if (label && missedTopicSet.has(label)) improvedTopics.add(label);
				}
				capturePostHogEvent('fix_mistakes_completed', {
					course: selectedCourse,
					unit: selectedUnit || 'All Units',
					correct: exam.correctCount,
					total: exam.requestedCount,
					improvedTopicCount: improvedTopics.size
				});
			}
			if (page.data.userId) {
				if (persistHistory || sharedSlug) void persistQuizHistory(snapshot);
				return;
			}
			saveAnonymousRun(snapshot);
		}
	});

	const isSharedQuiz = $derived(Boolean(sharedSlug));
	const canShareQuiz = $derived(
		!followUp &&
			!isSharedQuiz &&
			exam.requestedCount > 0 &&
			exam.loadedCount === exam.requestedCount
	);
	const showFixMyMistakes = $derived(
		followUp === null &&
			exam.incorrectCount + exam.unansweredCount > 0 &&
			exam.status === 'complete'
	);
	const followUpRecap = $derived(followUp !== null && exam.status === 'complete');

	const followUpTopicAnalysis = $derived.by(() => {
		if (!followUpRecap || !followUp) {
			return { improved: [] as string[], stillNeedsPractice: [] as string[] };
		}
		const missedTopicSet = new Set(
			followUp.missedTopics.map((topic) => topic.trim().toLowerCase()).filter(Boolean)
		);
		const improved = new SvelteSet<string>();
		const stillNeeds = new SvelteSet<string>();
		for (let index = 0; index < exam.questions.length; index += 1) {
			const question = exam.questions[index];
			const answer = exam.answers[index];
			if (!question) continue;
			const label = resolveQuestionMainTopic(question.mainTopic, question.topicsCovered);
			const normalized = label.trim().toLowerCase();
			if (!normalized || !missedTopicSet.has(normalized)) continue;
			if (answer?.isCorrect === true) improved.add(label);
			else if (answer?.isCorrect === false || !answer) stillNeeds.add(label);
		}
		return {
			improved: [...improved],
			stillNeedsPractice: [...stillNeeds]
		};
	});
	const claimSignupHref = $derived(
		`${resolve('signup')}?redirect=${encodeURIComponent(resolve('app'))}`
	);

	const quizTitle = $derived(
		title ??
			(selectedUnit
				? `${selectedCourse} · ${selectedUnit}`
				: selectedCourse
					? `${selectedCourse} Quiz`
					: 'Graded Quiz')
	);
	const currentQuestionId = $derived(exam.currentQuestion?.questionId?.trim() ?? '');
	const currentStimulusId = $derived(exam.currentQuestion?.stimulusId?.trim() ?? '');
	const stimulusStateId = $derived(currentStimulusId || currentQuestionId);
	const currentStimulusScrollTop = $derived(
		stimulusStateId ? (stimulusScrollTopById[stimulusStateId] ?? 0) : 0
	);
	const currentStruck = $derived(
		currentQuestionId ? (struckByQuestionId[currentQuestionId] ?? []) : []
	);

	const currentAnnotations = $derived([
		...(currentQuestionId ? (annotationsByQuestionId[currentQuestionId] ?? []) : []),
		...(currentStimulusId ? (annotationsByStimulusId[currentStimulusId] ?? []) : [])
	]);
	const currentFlagged = $derived(exam.flaggedIndexes.includes(exam.currentIndex));
	const nextLabel = $derived(
		exam.isLastQuestion
			? exam.canFinish
				? 'Review'
				: 'Loading…'
			: exam.nextQuestionReady
				? 'Next'
				: 'Loading…'
	);
	const coachReviewHref = $derived.by(() => {
		const missedQuestions = exam.questions.flatMap((question, index) => {
			const answer = exam.answers[index];
			if (!question || answer?.isCorrect !== false) return [];
			return [
				`Question ${index + 1} (ID ${question.questionId ?? 'unknown'}): selected ${answer.selectedAnswer ?? 'unanswered'}, correct ${answer.correctAnswer}.`
			];
		});
		const missedSummary = missedQuestions.slice(0, 12);
		if (missedQuestions.length > missedSummary.length) {
			missedSummary.push(
				`Plus ${missedQuestions.length - missedSummary.length} more missed questions.`
			);
		}
		const unansweredPositions = exam.answers.flatMap((answer, index) =>
			answer ? [] : [index + 1]
		);
		const prompt = [
			'I just finished a graded practice quiz and want to review it with you.',
			`Quiz ID: ${exam.examId}.`,
			`Course: ${selectedCourse}. Unit: ${selectedUnit || 'All Units'}.`,
			`Score: ${exam.correctCount}/${exam.requestedCount} (${exam.scorePercent}%).`,
			missedSummary.length
				? `Missed questions:\n${missedSummary.join('\n')}`
				: 'I did not miss any questions.',
			unansweredPositions.length ? `Unanswered positions: ${unansweredPositions.join(', ')}.` : '',
			'Use read_quiz_attempt with the Quiz ID and the missed or unanswered question positions to inspect the canonical questions. Help me identify the concepts I should review and give me a short next-step plan.'
		]
			.filter(Boolean)
			.join('\n');

		return `${resolve('app/coach')}?q=${encodeURIComponent(prompt)}`;
	});

	function setGenerating(value: boolean): void {
		if (isGenerating === value) return;
		isGenerating = value;
	}

	function resetLocalSessionState(clearFollowUp = true): void {
		historyStatus = 'idle';
		historyError = '';
		shareStatus = '';
		shareUrl = '';
		shareCreating = false;
		shareOpen = false;
		showSignupPrompt = false;
		struckByQuestionId = {};
		annotationsByQuestionId = {};
		annotationsByStimulusId = {};
		stimulusScrollTopById = {};
		lastSnapshot = null;
		recapOpenByIndex = {};
		lastStartFailure = null;
		if (clearFollowUp) followUp = null;
	}

	function exitQuiz(): void {
		exitConfirmOpen = false;
		exam.resetRunState();
		resetLocalSessionState();
		lastRequestVersion = requestVersion;
		setGenerating(false);
		onExit?.();
	}

	function requestExit(): void {
		exitConfirmOpen = true;
	}

	function confirmExit(): void {
		exitConfirmOpen = false;
		queueMicrotask(() => exitQuiz());
	}

	function selectionKey(): string {
		return `${selectedCourse}::${selectedUnit}::${unitRange?.join(',') ?? ''}`;
	}

	function captureQuizStartFailed(
		requestedCount: number,
		focusMode: boolean,
		failure: QuizStartFailure
	): void {
		capturePostHogEvent(
			'quiz_start_failed',
			quizStartFailedProperties({
				course: selectedCourse,
				unit: selectedUnit || 'All Units',
				requestedCount,
				focusMode,
				failure
			})
		);
	}

	async function startQuiz(options?: { keepFollowUp?: boolean }): Promise<void> {
		if (!enabled) return;
		const session = options?.keepFollowUp ? followUp : null;
		const quizCount = session ? Math.min(5, Math.max(3, session.missedIds.length)) : count;
		const focusMode = Boolean(session);
		if (!selectedCourse) {
			const failure: QuizStartFailure = {
				reason: 'missing_course',
				errorCode: 'MISSING_COURSE',
				message: 'Choose a course before starting a quiz.',
				availableCount: null,
				retryable: false,
				status: null
			};
			lastStartFailure = failure;
			captureQuizStartFailed(quizCount, focusMode, failure);
			return;
		}
		resetLocalSessionState(!options?.keepFollowUp);
		if (session) followUp = session;
		setGenerating(true);
		try {
			await exam.start({
				count: quizCount,
				questions: !session && initialQuestions?.length ? initialQuestions : undefined,
				startedAtMs: examSection?.startedAtMs,
				timeLimitMs: examSection?.timeLimitMs,
				initialSelections: examSection?.selections,
				meta: {
					course: selectedCourse,
					unit: selectedUnit || 'All Units',
					kind: 'quiz'
				}
			});
			if (exam.status === 'error') {
				const failure = lastStartFailure ?? classifyQuizStartFailure(new Error(exam.errorMessage));
				lastStartFailure = failure;
				captureQuizStartFailed(quizCount, focusMode, failure);
				return;
			}
			if (exam.status === 'active' || exam.status === 'review') {
				capturePostHogEvent(
					'quiz_started',
					quizStartedProperties({
						course: selectedCourse,
						unit: selectedUnit || 'All Units',
						requestedCount: quizCount,
						selectedCount: exam.requestedCount,
						focusMode
					})
				);
			}
		} finally {
			setGenerating(false);
		}
	}

	function startUnitQuizFromError(): void {
		followUp = null;
		void startQuiz();
	}

	function collectMissedQuestionIds(): string[] {
		return exam.questions.flatMap((question, index) => {
			const id = question?.questionId?.trim();
			if (!id) return [];
			const answer = exam.answers[index];
			if (answer && answer.isCorrect !== false) return [];
			return [id];
		});
	}

	function collectAllQuestionIds(): string[] {
		return exam.questions.flatMap((question) => {
			const id = question?.questionId?.trim();
			return id ? [id] : [];
		});
	}

	function startFixMyMistakes(): void {
		const missedIds = collectMissedQuestionIds();
		if (!missedIds.length) return;
		const missedTopics = [
			...new Set(
				exam.questions.flatMap((question, index) => {
					const answer = exam.answers[index];
					if (answer && answer.isCorrect !== false) return [];
					const topic = resolveQuestionMainTopic(question?.mainTopic, question?.topicsCovered);
					return topic.trim() ? [topic.trim()] : [];
				})
			)
		];
		followUp = {
			missedIds,
			allIds: collectAllQuestionIds(),
			missedTopics,
			originalScore: `${exam.correctCount}/${exam.requestedCount} (${exam.scorePercent}%)`,
			matched: 0
		};
		void startQuiz({ keepFollowUp: true });
	}

	function startPracticeUnitFromRecap(): void {
		capturePostHogEvent('fix_mistakes_next_step', {
			course: selectedCourse,
			unit: selectedUnit || 'All Units',
			action: 'practice_unit'
		});
		followUp = null;
		void startQuiz();
	}

	function openCoachFromRecap(): void {
		capturePostHogEvent('fix_mistakes_next_step', {
			course: selectedCourse,
			unit: selectedUnit || 'All Units',
			action: 'coach'
		});
	}

	async function persistQuizHistory(snapshot: ExamSnapshot): Promise<void> {
		if (historyStatus === 'saving' || historyStatus === 'saved') return;
		const items = snapshot.items.map((item) => ({
			position: item.position,
			questionId: item.questionId,
			selectedAnswer: item.selectedAnswer,
			timeTakenMs: item.timeTakenMs
		}));
		if (items.some((item) => !item.questionId)) {
			historyStatus = 'error';
			historyError = 'This quiz could not be saved because a question ID was missing.';
			return;
		}

		historyStatus = 'saving';
		historyError = '';
		try {
			const response = await apiFetch('/api/me/quiz-attempts', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					quizId: snapshot.examId,
					...(sharedSlug ? { sharedSlug } : {}),
					course: selectedCourse,
					unit: selectedUnit || 'All Units',
					startedAt: snapshot.startedAt,
					items
				})
			});
			const payload = await readJsonOrNull<{ error?: string }>(response);
			if (response.status === 401) {
				saveAnonymousRun(snapshot);
				historyStatus = 'idle';
				return;
			}
			if (!response.ok) {
				throw new Error(getResponseMessage(payload, 'Could not save quiz history.'));
			}
			historyStatus = 'saved';
		} catch (error) {
			historyStatus = 'error';
			historyError = error instanceof Error ? error.message : 'Could not save quiz history.';
		}
	}

	function saveAnonymousRun(snapshot: ExamSnapshot): void {
		const run: PendingSharedQuizRun = {
			quizId: snapshot.examId,
			...(sharedSlug ? { sharedSlug } : {}),
			course: selectedCourse,
			unit: selectedUnit || 'All Units',
			startedAt: snapshot.startedAt,
			retryCount: 0,
			items: snapshot.items.map((item) => ({
				position: item.position,
				questionId: item.questionId,
				selectedAnswer: item.selectedAnswer,
				timeTakenMs: item.timeTakenMs
			}))
		};
		if (savePendingSharedQuizRun(run)) {
			historyStatus = 'idle';
			historyError = '';
			showSignupPrompt = true;
		} else {
			historyStatus = 'error';
			showSignupPrompt = false;
			historyError = 'This quiz could not be saved on this device. Please try again.';
		}
	}

	async function ensureShareUrl(): Promise<string> {
		if (!canShareQuiz) throw new Error('This quiz is not ready to share yet.');
		if (shareUrl) return shareUrl;

		shareCreating = true;
		shareStatus = 'Creating share link…';
		try {
			const questionIds = exam.questions
				.map((question) => question?.questionId?.trim() ?? '')
				.filter(Boolean);
			const response = await apiFetch('/api/shared-practice-sets', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({
					course: selectedCourse,
					unit: selectedUnit || 'All Units',
					questionIds
				})
			});
			const payload = await readJsonOrNull<{
				error?: string;
				sharedQuiz?: { url?: string };
			}>(response);
			if (!response.ok || !payload?.sharedQuiz?.url) {
				throw new Error(getResponseMessage(payload, 'Could not create a share link.'));
			}
			shareUrl = payload.sharedQuiz.url;
			return shareUrl;
		} finally {
			shareCreating = false;
		}
	}

	async function copyShareLink(): Promise<void> {
		try {
			const url = await ensureShareUrl();
			await navigator.clipboard.writeText(url);
			shareStatus = 'Share link copied.';
			shareOpen = false;
		} catch (error) {
			shareStatus = error instanceof Error ? error.message : 'Could not copy the quiz link.';
		}
	}

	function toggleStrike(optionId: string): void {
		if (!currentQuestionId) return;
		const existing = struckByQuestionId[currentQuestionId] ?? [];
		const next = existing.includes(optionId)
			? existing.filter((id) => id !== optionId)
			: [...existing, optionId];
		struckByQuestionId = {
			...struckByQuestionId,
			[currentQuestionId]: next
		};
		if (next.includes(optionId) && exam.currentDraft === optionId) {
			exam.setDraftCurrent(null);
		}
	}

	function addTextAnnotation(input: AddTextAnnotationInput): void {
		const useStimulusScope = input.target.kind === 'stimulus' && Boolean(currentStimulusId);
		const targetId = useStimulusScope ? currentStimulusId : currentQuestionId;
		if (!targetId) return;
		const annotation = createTextAnnotation(input);
		if (!annotation) return;
		if (useStimulusScope) {
			annotationsByStimulusId = {
				...annotationsByStimulusId,
				[targetId]: [...(annotationsByStimulusId[targetId] ?? []), annotation]
			};
		} else {
			annotationsByQuestionId = {
				...annotationsByQuestionId,
				[targetId]: [...(annotationsByQuestionId[targetId] ?? []), annotation]
			};
		}
	}

	function removeTextAnnotation(annotationId: string): void {
		if (currentQuestionId) {
			annotationsByQuestionId = {
				...annotationsByQuestionId,
				[currentQuestionId]: (annotationsByQuestionId[currentQuestionId] ?? []).filter(
					(annotation) => annotation.id !== annotationId
				)
			};
		}
		if (currentStimulusId) {
			annotationsByStimulusId = {
				...annotationsByStimulusId,
				[currentStimulusId]: (annotationsByStimulusId[currentStimulusId] ?? []).filter(
					(annotation) => annotation.id !== annotationId
				)
			};
		}
	}

	function updateStimulusScroll(scrollTop: number): void {
		if (!stimulusStateId || !Number.isFinite(scrollTop)) return;
		stimulusScrollTopById = {
			...stimulusScrollTopById,
			[stimulusStateId]: Math.max(0, scrollTop)
		};
	}

	onMount(() => {
		mounted = true;
		return () => {
			mounted = false;
			exam.destroy();
		};
	});

	onDestroy(() => {
		exam.destroy();
	});

	$effect(() => {
		if (!enabled || !mounted) return;
		const version = requestVersion;
		const key = selectionKey();
		if (key !== lastSelectionKey) {
			lastSelectionKey = key;
			lastRequestVersion = 0;
			if (exam.status !== 'idle') exam.resetRunState();
			setGenerating(false);
		}
		if (version === 0 || version === lastRequestVersion) return;
		lastRequestVersion = version;
		void startQuiz();
	});
</script>

{#snippet shareMenu(buttonClass = '')}
	<Popover.Root bind:open={shareOpen}>
		<Popover.Trigger>
			{#snippet child({ props })}
				<Button
					{...props}
					type="button"
					variant="outline"
					size="sm"
					class={buttonClass}
					disabled={shareCreating}
					aria-label="Share quiz"
				>
					<ShareIcon class="size-4" />
					Share quiz
					<ChevronDownIcon class="size-4 opacity-60" />
				</Button>
			{/snippet}
		</Popover.Trigger>
		<Popover.Content align="end" class="w-52 gap-0 p-1">
			<button
				type="button"
				class="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-muted"
				disabled={shareCreating}
				onclick={() => void copyShareLink()}
			>
				<CopyIcon class="size-4 text-muted-foreground" />
				Copy link
			</button>
		</Popover.Content>
	</Popover.Root>
{/snippet}

{#if setupControls && (exam.status === 'loading' || exam.status === 'error' || exam.status === 'complete' || (exam.status === 'idle' && lastStartFailure))}
	<div class="mb-4">{@render setupControls()}</div>
{/if}

{#if exam.status === 'idle' && !lastStartFailure && setupControls}
	<QuestionPlaceholder controls={setupControls} quiz shadow={cardShadow} />
{:else if exam.status === 'idle' && !lastStartFailure}
	<EmptyState
		title="No quiz yet"
		description="Choose a course and unit, then start a quiz."
		imageUrl="/illustrations/books.png"
	/>
{:else if exam.status === 'loading' || exam.status === 'error' || lastStartFailure}
	<Card.Root class="border-border/70 bg-transparent shadow-none ring-0">
		<Card.Content
			class="flex min-h-40 flex-col items-center justify-center gap-3 px-6 py-12 text-center"
		>
			{#if exam.status === 'loading'}
				<p class="text-lg font-medium text-muted-foreground">Loading your quiz…</p>
				<p class="text-sm text-muted-foreground/80">Loading {exam.requestedCount} questions.</p>
				<Button variant="outline" size="sm" onclick={requestExit}>Leave quiz</Button>
			{:else}
				<p class="text-lg font-medium text-muted-foreground">We couldn’t start this quiz</p>
				<p class="max-w-sm text-sm text-muted-foreground/80">
					{exam.errorMessage || lastStartFailure?.message || 'Please try again in a moment.'}
				</p>
				<div class="flex flex-wrap justify-center gap-2">
					{#if lastStartFailure?.reason === 'follow_up_empty'}
						<Button onclick={startUnitQuizFromError}>Practice this unit</Button>
					{:else if lastStartFailure?.retryable !== false}
						<Button onclick={() => void startQuiz({ keepFollowUp: Boolean(followUp) })}
							>Try again</Button
						>
					{/if}
					<Button variant="outline" onclick={requestExit}>Leave quiz</Button>
				</div>
			{/if}
		</Card.Content>
	</Card.Root>
{:else if exam.status === 'complete' && examSection}
	<p class="p-6 text-sm text-muted-foreground">Saving section…</p>
{:else if exam.status === 'complete'}
	<Card.Root class="border-border/70 bg-card/95 shadow-sm">
		<Card.Content class="space-y-8 px-6 py-10 text-center sm:px-10">
			<div class="mx-auto w-full max-w-lg space-y-6">
				<div class="space-y-2">
					<p class="text-sm font-medium tracking-wide text-muted-foreground uppercase">
						{followUpRecap ? 'Follow-up complete' : 'Quiz complete'}
					</p>
					<p class="font-display text-6xl font-medium tracking-tight text-foreground">
						{exam.correctCount}
						<span class="text-3xl text-muted-foreground">/ {exam.requestedCount}</span>
					</p>
					<p class="text-sm text-muted-foreground">{exam.scorePercent}% correct</p>
				</div>

				{#if followUpRecap && followUp}
					<div
						class="space-y-4 rounded-xl border border-border/70 bg-muted/30 px-4 py-4 text-left text-sm"
					>
						<div class="space-y-1">
							<p class="font-medium text-foreground">Recap</p>
							<p class="text-muted-foreground">
								Original quiz: {followUp.originalScore}.
								{#if followUp.missedTopics.length}
									Missed topics: {followUp.missedTopics.join(', ')}.
								{/if}
							</p>
							<p class="text-muted-foreground">
								Follow-up: {exam.correctCount}/{exam.requestedCount} ({exam.scorePercent}%).
							</p>
							<p class="text-muted-foreground">
								{followUp.matched} of {exam.requestedCount} questions matched the topics you missed; the
								rest came from the same units.
							</p>
							<p class="text-muted-foreground">
								A few correct answers is a good sign, not proof of mastery.
							</p>
						</div>
						{#if followUpTopicAnalysis.improved.length}
							<p class="text-emerald-700 dark:text-emerald-400">
								<span class="font-medium">Improved:</span>
								{followUpTopicAnalysis.improved.join(', ')}
							</p>
						{/if}
						{#if followUpTopicAnalysis.stillNeedsPractice.length}
							<p class="text-amber-800 dark:text-amber-300">
								<span class="font-medium">Still needs practice:</span>
								{followUpTopicAnalysis.stillNeedsPractice.join(', ')}
							</p>
						{/if}
						<div class="space-y-2 pt-1">
							<p class="text-xs font-medium tracking-wide text-muted-foreground uppercase">
								Question breakdown
							</p>
							{#each exam.questions as question, index (question?.questionId ?? index)}
								{#if question}
									{@const answer = exam.answers[index]}
									<Collapsible.Root
										open={recapOpenByIndex[index] ?? false}
										onOpenChange={(open) => {
											recapOpenByIndex = { ...recapOpenByIndex, [index]: open };
											if (
												open &&
												question.choiceExplanations &&
												!trackedExplanationQuestions.has(question)
											) {
												trackedExplanationQuestions.add(question);
												capturePostHogEvent('explanation_viewed', {
													question_id: question.questionId,
													topic: question.topic,
													source: question.source,
													is_correct: answer?.isCorrect
												});
											}
										}}
									>
										<Collapsible.Trigger
											class="flex w-full items-center justify-between gap-2 rounded-md border border-border/60 bg-background px-3 py-2 text-left hover:bg-muted/50"
										>
											<span class="font-medium text-foreground">
												Question {index + 1}
												{#if answer?.isCorrect === true}
													<span class="text-emerald-600 dark:text-emerald-400">· Correct</span>
												{:else}
													<span class="text-red-600 dark:text-red-400">· Missed</span>
												{/if}
											</span>
											<ChevronDownIcon class="size-4 shrink-0 opacity-60" />
										</Collapsible.Trigger>
										<Collapsible.Content
											class="space-y-2 border-x border-b border-border/60 bg-background px-3 py-3 text-left"
										>
											<p class="text-muted-foreground">
												Your answer:
												<span class="font-medium text-foreground"
													>{answer?.selectedAnswer ?? 'Unanswered'}</span
												>
												· Correct:
												<span class="font-medium text-foreground">{question.correctAnswer}</span>
											</p>
											{#if question.choiceExplanations}
												<McqAnswerChoices
													options={question.options}
													choiceExplanations={question.choiceExplanations}
													hasCheckedAnswer
													showFeedback
													correctAnswer={question.correctAnswer}
													selectedOption={answer?.selectedAnswer}
													onSelect={() => {}}
												/>
											{:else if question.explanation}
												<RichText
													text={question.explanation}
													blocks
													class="text-sm leading-6 text-foreground/90"
												/>
											{/if}
										</Collapsible.Content>
									</Collapsible.Root>
								{/if}
							{/each}
						</div>
					</div>
				{/if}

				<div class="grid grid-cols-3 py-4">
					<div class="space-y-1 px-3">
						<p class="text-xl font-semibold text-emerald-600 dark:text-emerald-400">
							{exam.correctCount}
						</p>
						<p class="text-xs text-muted-foreground">Correct</p>
					</div>
					<div class="space-y-1 px-3">
						<p class="text-xl font-semibold text-red-600 dark:text-red-400">
							{exam.incorrectCount}
						</p>
						<p class="text-xs text-muted-foreground">Incorrect</p>
					</div>
					<div class="space-y-1 px-3">
						<p class="text-xl font-semibold text-muted-foreground">{exam.unansweredCount}</p>
						<p class="text-xs text-muted-foreground">Unanswered</p>
					</div>
				</div>

				{#if persistHistory}
					{#if historyStatus === 'saving'}
						<p class="text-sm text-muted-foreground" role="status">Saving to your history…</p>
					{:else if historyStatus === 'saved'}
						<p class="text-sm text-emerald-600 dark:text-emerald-400" role="status">
							Saved to history
						</p>
					{:else if historyStatus === 'error'}
						<div class="space-y-2" role="alert">
							<p class="text-sm text-destructive">{historyError}</p>
							<Button
								variant="outline"
								size="sm"
								onclick={() => {
									if (!lastSnapshot) return;
									if (page.data.userId) void persistQuizHistory(lastSnapshot);
									else saveAnonymousRun(lastSnapshot);
								}}
							>
								Retry save
							</Button>
						</div>
					{/if}
				{/if}

				{#if showSignupPrompt}
					<div class="rounded-xl border border-primary/20 bg-primary/5 px-4 py-3" role="status">
						<p class="text-sm text-muted-foreground">Sign up to save your progress.</p>
					</div>
				{/if}

				{#if !persistHistory && historyError}
					<p class="text-sm text-destructive" role="alert">{historyError}</p>
				{/if}

				<div class="flex flex-wrap justify-center gap-2">
					{#if followUpRecap}
						<Button class="w-full sm:w-auto" onclick={() => startPracticeUnitFromRecap()}
							>Practice this unit</Button
						>
					{:else}
						<Button class="w-full sm:w-auto" onclick={() => void startQuiz()}
							>Try another quiz</Button
						>
					{/if}
					{#if showFixMyMistakes}
						<Button
							variant="secondary"
							class="w-full sm:w-auto"
							onclick={() => startFixMyMistakes()}>Fix my mistakes</Button
						>
					{/if}
					{#if showSignupPrompt}
						<Button href={claimSignupHref} variant="outline" class="w-full sm:w-auto"
							>Sign up to save</Button
						>
					{/if}
					{#if persistHistory && showCoachReview}
						{#if followUpRecap}
							<Button
								href={coachReviewHref}
								variant="outline"
								class="w-full sm:w-auto"
								onclick={() => openCoachFromRecap()}>Review with Pip</Button
							>
						{:else}
							<Button href={coachReviewHref} variant="outline" class="w-full sm:w-auto"
								>Review with Pip</Button
							>
						{/if}
					{/if}
					{#if canShareQuiz || shareUrl}
						{@render shareMenu('w-full sm:w-auto')}
						{#if shareStatus}
							<p class="basis-full text-xs text-muted-foreground" role="status">{shareStatus}</p>
						{/if}
					{/if}
				</div>
			</div>
		</Card.Content>
	</Card.Root>
{:else if exam.status === 'review'}
	{@const reviewQuestion = exam.currentQuestion ?? exam.questions.find((question) => question)}
	{#if reviewQuestion}
		<FullQuestion
			stem={presentedStemFromMcq(reviewQuestion)}
			questionNumber={exam.currentIndex + 1}
			totalQuestions={exam.requestedCount}
			title={quizTitle}
			stage="review"
			reviewTitle={quizTitle}
			navItems={exam.navItems}
			elapsedMs={showTimer ? exam.elapsedMs : undefined}
			remainingMs={exam.remainingMs}
			submitDisabled={!exam.canSubmit}
			onGoTo={(index) => exam.exitReviewTo(index)}
			onSubmit={() => void exam.submit()}
			onClose={requestExit}
		/>
	{/if}
{:else if exam.currentQuestion}
	{#if exam.failedIndexes.length > 0}
		<div
			class="fixed inset-x-0 bottom-16 z-60 mx-auto flex w-[min(40rem,calc(100%-1.5rem))] flex-wrap items-center justify-between gap-3 rounded-lg border border-amber-300/70 bg-amber-50 px-4 py-3 text-sm shadow-lg dark:border-amber-400/30 dark:bg-amber-950/90"
			role="status"
		>
			<p class="text-amber-900 dark:text-amber-100">
				Some questions still need to be loaded before you can finish.
			</p>
			<Button variant="outline" size="sm" onclick={() => void exam.retryFailed()}>
				Retry loading
			</Button>
		</div>
	{/if}

	{#snippet compactQuizHeader()}
		{#if setupControls}
			<div class="mb-4">{@render setupControls()}</div>
		{/if}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<span class="text-sm font-medium">{quizTitle}</span>
			<div class="flex items-center gap-3">
				{#if showTimer || exam.remainingMs != null}
					{@const seconds = Math.max(0, Math.floor((exam.remainingMs ?? exam.elapsedMs) / 1000))}
					<span class="text-sm font-semibold tabular-nums">{String(Math.floor(seconds / 60)).padStart(2, '0')}:{String(seconds % 60).padStart(2, '0')}</span>
				{/if}
				<Button variant="ghost" size="sm" onclick={requestExit}>Leave quiz</Button>
			</div>
		</div>
	{/snippet}
	{#snippet compactQuizFooter()}
		<div class="flex flex-wrap items-center justify-between gap-2">
			<Button variant="ghost" size="sm" onclick={() => exam.enterReview()} disabled={!exam.canFinish}>Review answers</Button>
			<Popover.Root>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button variant="secondary" size="sm" {...props}>Question {exam.currentIndex + 1} of {exam.requestedCount}</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content class="w-64">
					<div class="grid grid-cols-5 gap-2" aria-label="Question navigation">
						{#each exam.navItems as item (item.index)}
							<Button variant={item.index === exam.currentIndex ? 'default' : 'outline'} size="sm" disabled={!item.loaded} aria-label="Question {item.index + 1}{item.answered ? ', answered' : ''}{item.flagged ? ', marked for review' : ''}" onclick={() => exam.goTo(item.index)}>{item.index + 1}</Button>
						{/each}
					</div>
				</Popover.Content>
			</Popover.Root>
			<div class="flex gap-2">
				<Button variant="outline" size="sm" disabled={exam.currentIndex === 0} onclick={() => exam.prev()}>Back</Button>
				<Button size="sm" disabled={exam.isLastQuestion ? !exam.canFinish : !exam.nextQuestionReady} onclick={() => exam.next()}>{nextLabel}</Button>
			</div>
		</div>
	{/snippet}
	<FullQuestion
		class={cardShadow && !expanded && !examSection ? 'shadow-md' : ''}
		layout={expanded || examSection ? 'fullscreen' : 'compact'}
		compactHeader={expanded || examSection ? undefined : compactQuizHeader}
		footerActions={expanded || examSection ? undefined : compactQuizFooter}
		onExpand={() => (expanded = true)}
		stem={presentedStemFromMcq(exam.currentQuestion)}
		questionNumber={exam.currentIndex + 1}
		totalQuestions={exam.requestedCount}
		title={quizTitle}
		selectedOption={exam.currentDraft}
		flagged={currentFlagged}
		struckOptionIds={currentStruck}
		textAnnotations={currentAnnotations}
		stimulusScrollTop={currentStimulusScrollTop}
		onStimulusScroll={updateStimulusScroll}
		onAddTextAnnotation={addTextAnnotation}
		onRemoveTextAnnotation={removeTextAnnotation}
		navItems={exam.navItems}
		elapsedMs={showTimer ? exam.elapsedMs : undefined}
		remainingMs={exam.remainingMs}
		isLastQuestion={exam.isLastQuestion}
		nextDisabled={exam.isLastQuestion ? !exam.canFinish : !exam.nextQuestionReady}
		prevDisabled={exam.currentIndex === 0}
		nextActionLabel={nextLabel}
		onSelect={(id) => {
			exam.setDraftCurrent(id);
			examSection?.onChange(exam.currentIndex, id);
		}}
		onToggleFlag={() => exam.toggleFlag()}
		onToggleStrike={toggleStrike}
		onPrev={() => exam.prev()}
		onNext={() => exam.next()}
		onGoTo={(index) => exam.goTo(index)}
		onEnterReview={() => exam.enterReview()}
		reviewPageDisabled={!exam.canFinish}
		onClose={examSection ? requestExit : () => (expanded = false)}
	/>
{/if}

<AlertDialog.Root bind:open={exitConfirmOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Leave this quiz?</AlertDialog.Title>
			<AlertDialog.Description>
				Your progress on this attempt will not be saved.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel>Keep practicing</AlertDialog.Cancel>
			<AlertDialog.Action onclick={confirmExit}>Leave quiz</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
