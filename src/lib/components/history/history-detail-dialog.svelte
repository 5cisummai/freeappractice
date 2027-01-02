<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRightIcon from '@tabler/icons-svelte/icons/arrow-right';
	import type { HistoryItem } from '#lib/users/types.js';
	import type { FrqAttemptView } from '#lib/question-bank/frq/types.js';
	import { formatAttemptDate, formatTimeTaken } from '#lib/components/history/history-format.js';
	import { apiFetch, readJsonOrNull } from '#lib/client/api.js';
	import { getHistoryMcqQuestion } from '#lib/users/history-question.client.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import FullQuestion from '#lib/components/questions/full-question.svelte';
	import FrqResponse from '#lib/components/questions/frq-response.svelte';
	import FrqFeedback from '#lib/components/questions/frq-feedback.svelte';
	import {
		presentedStemFromMcq,
		presentedStemFromFrq
	} from '#lib/components/questions/presented-question.js';
	import { parseQuestionPayloadFromResponse } from '#lib/question-bank/mcq/payload.js';
	import { requestFrqQuestionById } from '#lib/question-bank/request.client.js';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';

	let {
		item = null,
		open = $bindable(false)
	}: {
		item: HistoryItem | null;
		open?: boolean;
	} = $props();

	const attemptDate = $derived(
		item?.attempt.attemptedAt ? formatAttemptDate(item.attempt.attemptedAt) : ''
	);

	const timeLabel = $derived(item ? formatTimeTaken(item.attempt.timeTakenMs) : null);

	async function loadFrqAttempt(attemptId: string): Promise<FrqAttemptView> {
		const response = await apiFetch(`/api/me/frq-attempt/${encodeURIComponent(attemptId)}`);
		const payload = await readJsonOrNull<{ attempt?: FrqAttemptView; error?: string }>(response);
		if (!response.ok || !payload?.attempt) {
			throw new Error(payload?.error ?? 'Could not load written-response feedback.');
		}
		return payload.attempt;
	}

	function practiceHref(): string {
		if (!item) return resolve('app/practice');
		const unitParam = item.attempt.unit ? `&unit=${encodeURIComponent(item.attempt.unit)}` : '';
		return `${resolve('app/practice')}?course=${encodeURIComponent(item.attempt.course)}${unitParam}`;
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Content
		class={item?.kind === 'quiz'
			? 'gap-0 p-0'
			: 'max-h-[90dvh] grid-rows-[auto_minmax(0,1fr)] gap-0 overflow-hidden p-0 sm:max-w-[min(94vw,64rem)]'}
	>
		{#if item}
			<Dialog.Header class="gap-1 border-b px-5 py-4 pr-14 text-left">
				<div class="flex flex-wrap items-center gap-2">
					<Dialog.Title class="text-base">{item.attempt.course}</Dialog.Title>
					{#if item.attempt.unit}
						<span class="text-sm text-muted-foreground">· {item.attempt.unit}</span>
					{/if}
					{#if item.kind === 'frq'}
						<Badge variant={item.attempt.percentage >= 70 ? 'secondary' : 'outline'}>
							{item.attempt.percentage}% · FRQ
						</Badge>
					{:else if item.kind === 'quiz'}
						<Badge variant={item.attempt.scorePercent >= 70 ? 'secondary' : 'outline'}>
							{item.attempt.scorePercent}% · {item.attempt.isLive ? 'Live Quiz' : 'Quiz'}
						</Badge>
					{:else}
						<Badge
							variant={item.attempt.wasCorrect === undefined
								? 'outline'
								: item.attempt.wasCorrect
									? 'secondary'
									: 'destructive'}
						>
							{item.attempt.wasCorrect === undefined
								? 'Revealed'
								: item.attempt.wasCorrect
									? 'Correct'
									: 'Incorrect'}
						</Badge>
					{/if}
				</div>
				<Dialog.Description>
					{attemptDate}
					{#if timeLabel}
						· {timeLabel}
					{/if}
					{#if item.kind === 'frq'}
						· {item.attempt.pointsEarned}/{item.attempt.pointsAvailable} points
					{:else if item.kind === 'quiz'}
						· {item.attempt.correctCount}/{item.attempt.requestedCount} correct
					{:else if item.attempt.selectedAnswer}
						· You chose {item.attempt.selectedAnswer}
					{/if}
				</Dialog.Description>
			</Dialog.Header>

			<div class="min-w-0 space-y-4 overflow-y-auto p-4 sm:p-5">
				{#if item.kind === 'frq'}
					{#key item.attempt.id}
						{#await Promise.all( [loadFrqAttempt(item.attempt.id), requestFrqQuestionById(item.attempt.questionId).catch(() => null)] )}
							<p class="text-sm text-muted-foreground">Loading written response…</p>
						{:then [detail, result]}
							{#if result}
								<FullQuestion
									layout="compact"
									questionNumber={1}
									stem={presentedStemFromFrq(result.question)}
								>
									{#snippet response()}
										<FrqFeedback grade={detail.grade} />
										<FrqResponse
											question={result.question}
											responses={detail.responses}
											grade={detail.grade}
											disabled
											onUpdate={() => {}}
										/>
									{/snippet}
								</FullQuestion>
							{:else}
								<p class="text-muted-foreground">The original prompt couldn’t be loaded.</p>
								<FrqFeedback grade={detail.grade} />
								{#each detail.grade.parts as part (part.id)}
									<div>
										<p class="font-medium">{part.label} · {part.points}/{part.pointsAvailable}</p>
										<p class="text-muted-foreground">{part.feedback}</p>
									</div>
								{/each}
							{/if}
						{:catch error}
							<p class="text-sm text-destructive">
								{error instanceof Error
									? error.message
									: 'Could not load written-response feedback.'}
							</p>
						{/await}
					{/key}
				{:else if item.kind === 'quiz'}
					<div class="space-y-4">
						<div>
							<p class="mb-2 text-xs font-medium tracking-wide text-muted-foreground uppercase">
								Quiz summary
							</p>
							<p class="text-sm leading-6">
								You answered {item.attempt.answeredCount} of {item.attempt.requestedCount} questions,
								with {item.attempt.correctCount} correct and {item.attempt.incorrectCount} incorrect.
							</p>
						</div>
						<div
							class="grid grid-cols-3 divide-x divide-border border-y border-border py-3 text-center"
						>
							<div>
								<p class="font-semibold text-emerald-600 dark:text-emerald-400">
									{item.attempt.correctCount}
								</p>
								<p class="text-xs text-muted-foreground">Correct</p>
							</div>
							<div>
								<p class="font-semibold text-red-600 dark:text-red-400">
									{item.attempt.incorrectCount}
								</p>
								<p class="text-xs text-muted-foreground">Incorrect</p>
							</div>
							<div>
								<p class="font-semibold text-muted-foreground">
									{item.attempt.requestedCount - item.attempt.answeredCount}
								</p>
								<p class="text-xs text-muted-foreground">Unanswered</p>
							</div>
						</div>
					</div>
				{:else}
					{#key item.attempt.questionId}
						{#await getHistoryMcqQuestion(item.attempt.questionId).then( (answer) => parseQuestionPayloadFromResponse( { answer } ) )}
							<p class="text-sm text-muted-foreground">Loading question…</p>
						{:then question}
							<FullQuestion
								layout="compact"
								questionNumber={1}
								stem={presentedStemFromMcq(question)}
								selectedOption={item.attempt.selectedAnswer}
								checkedSelection={item.attempt.selectedAnswer}
								correctAnswer={question.correctAnswer}
								choiceExplanations={question.choiceExplanations}
								hasCheckedAnswer
								showFeedback
							>
								{#snippet footerActions()}
									{#if question.explanation}
										<h3 class="mb-1 font-medium">Explanation</h3>
										<RichText text={question.explanation} class="text-sm text-muted-foreground" />
									{/if}
								{/snippet}
							</FullQuestion>
						{:catch error}
							<p class="text-sm text-destructive">
								{error instanceof Error ? error.message : 'Could not load this question.'}
							</p>
						{/await}
					{/key}
				{/if}

				<div class="border-t border-border/60 pt-5">
					<Button href={practiceHref()} variant="outline">
						Practice a similar question
						<ArrowRightIcon class="size-4" aria-hidden="true" />
					</Button>
				</div>
			</div>
		{/if}
	</Dialog.Content>
</Dialog.Root>
