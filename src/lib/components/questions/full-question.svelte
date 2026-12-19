<script lang="ts">
	import type { Snippet } from 'svelte';
	import type {
		AddTextAnnotationInput,
		ExamNavItem,
		TextAnnotation
	} from '#lib/question-bank/mcq/types.js';
	import type { PresentedStem } from '#lib/components/questions/presented-question.js';
	import { IsMobile } from '#lib/hooks/is-mobile.svelte.js';
	import AnnotatableRichText from '#lib/components/questions/annotatable-rich-text.svelte';
	import McqAnswerChoices from '#lib/components/questions/mcq-answer-choices.svelte';
	import ExamfigDiagram from '#lib/components/questions/examfig-diagram.svelte';
	import RichText from '#lib/components/content/rich-text.svelte';
	import { portalToBody } from '#lib/components/questions/portal-to-body.svelte.js';
	import ThemeToggle from '#lib/components/layout/theme-toggle.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import * as Resizable from '#lib/components/ui/resizable/index.js';
	import * as Tooltip from '#lib/components/ui/tooltip/index.js';
	import { cn } from '#lib/utils.js';
	import BookmarkIcon from '@tabler/icons-svelte/icons/bookmark';
	import BookmarkFilledIcon from '@tabler/icons-svelte/icons/bookmark-filled';
	import CheckIcon from '@tabler/icons-svelte/icons/check';
	import ChevronUpIcon from '@tabler/icons-svelte/icons/chevron-up';
	import MapPinIcon from '@tabler/icons-svelte/icons/map-pin';
	import StrikethroughIcon from '@tabler/icons-svelte/icons/strikethrough';
	import XIcon from '@tabler/icons-svelte/icons/x';
	import MaximizeIcon from '@tabler/icons-svelte/icons/maximize';

	interface FullQuestionProps {
		stem: PresentedStem;
		layout?: 'fullscreen' | 'compact';
		choiceExplanations?: Record<string, string> | null;
		toolbarActions?: Snippet;
		compactHeader?: Snippet;
		footerActions?: Snippet;
		questionNumber: string | number;
		totalQuestions?: number;
		title?: string;
		selectedOption?: string | null;
		flagged?: boolean;
		struckOptionIds?: ReadonlySet<string> | string[];
		textAnnotations?: TextAnnotation[];
		stimulusScrollTop?: number;
		onStimulusScroll?: (scrollTop: number) => void;
		remainingMs?: number | null;
		elapsedMs?: number;
		navItems?: ExamNavItem[];
		isLastQuestion?: boolean;
		nextDisabled?: boolean;
		prevDisabled?: boolean;
		hasCheckedAnswer?: boolean;
		checkedSelection?: string | null;
		correctAnswer?: string;
		showFeedback?: boolean;
		checkLabel?: string;
		nextActionLabel?: string;
		stage?: 'question' | 'review';
		reviewTitle?: string;
		submitDisabled?: boolean;
		class?: string;
		response?: Snippet;
		tools?: Snippet;
		actions?: Snippet;
		onSelect?: (optionId: string | null) => void;
		onToggleFlag?: () => void;
		onToggleStrike?: (optionId: string) => void;
		onAddTextAnnotation?: (input: AddTextAnnotationInput) => void;
		onRemoveTextAnnotation?: (annotationId: string) => void;
		onPrev?: () => void;
		onNext?: () => void;
		onCheck?: () => void;
		onGoTo?: (index: number) => void;
		onEnterReview?: () => void;
		reviewPageDisabled?: boolean;
		onSubmit?: () => void;
		onClose?: () => void;
		onExpand?: () => void;
	}

	const FIVE_MIN_MS = 5 * 60 * 1000;

	let {
		stem,
		layout = 'fullscreen',
		choiceExplanations,
		toolbarActions,
		compactHeader,
		footerActions,
		questionNumber,
		totalQuestions,
		title,
		selectedOption = null,
		flagged = $bindable(false),
		struckOptionIds,
		textAnnotations = [],
		stimulusScrollTop = 0,
		onStimulusScroll,
		remainingMs = null,
		elapsedMs,
		navItems,
		isLastQuestion = false,
		nextDisabled = false,
		prevDisabled = false,
		hasCheckedAnswer = false,
		checkedSelection = null,
		correctAnswer,
		showFeedback = false,
		checkLabel = 'Check Answer',
		nextActionLabel,
		stage = 'question',
		reviewTitle,
		submitDisabled = false,
		class: className = '',
		response,
		tools,
		actions,
		onSelect,
		onToggleFlag,
		onToggleStrike,
		onAddTextAnnotation,
		onRemoveTextAnnotation,
		onPrev,
		onNext,
		onCheck,
		onGoTo,
		onEnterReview,
		reviewPageDisabled = false,
		onSubmit,
		onClose,
		onExpand
	}: FullQuestionProps = $props();

	let menuOpen = $state(false);
	let eliminatorActive = $state(false);
	let submitting = $state(false);
	let stimulusScrollNode = $state<HTMLElement | null>(null);
	const isMobile = new IsMobile();
	const isCompact = $derived(layout === 'compact');
	const isReviewStage = $derived(stage === 'review');
	const usesCustomResponse = $derived(Boolean(response));
	const hasStimulusPane = $derived(
		Boolean(stem.hasStimulus && (stem.leftPanel || stem.materials?.length || stem.diagramSpec))
	);
	const hasLongPrompt = $derived(
		isCompact && (stem.prompt.length > 450 || /```|\n\s{2,}|<code/i.test(stem.prompt))
	);
	const showSplit = $derived(
		!isReviewStage && !isMobile.current && (hasStimulusPane || hasLongPrompt)
	);
	const displayNumber = $derived(Number(questionNumber));
	const currentIndex = $derived(
		Number.isFinite(displayNumber) ? Math.max(0, displayNumber - 1) : 0
	);

	const progressLabel = $derived(
		totalQuestions != null
			? `Question ${questionNumber} of ${totalQuestions}`
			: `Question ${questionNumber}`
	);

	const timerMs = $derived(remainingMs != null ? remainingMs : (elapsedMs ?? 0));
	const timerUrgent = $derived(remainingMs != null && remainingMs <= FIVE_MIN_MS);
	const timerLabel = $derived(formatTimer(timerMs));
	const hasTimer = $derived(remainingMs != null || elapsedMs != null);
	const showCheckAction = $derived(Boolean(onCheck) && !hasCheckedAnswer && !usesCustomResponse);
	const showFooterNav = $derived(Boolean(onNext || onPrev || (isReviewStage && onSubmit)));
	const nextLabel = $derived(nextActionLabel ?? (isLastQuestion ? 'Review' : 'Next'));
	const reviewHeading = $derived(reviewTitle ?? title ?? 'Review your answers');
	const canUseEliminator = $derived(
		Boolean(onToggleStrike) && !hasCheckedAnswer && !usesCustomResponse
	);
	const canAnnotate = $derived(Boolean(onAddTextAnnotation) && !hasCheckedAnswer);
	const showQuestionChrome = $derived(isCompact || Boolean(onToggleFlag) || canUseEliminator);

	$effect(() => {
		if (stimulusScrollNode) stimulusScrollNode.scrollTop = stimulusScrollTop;
	});

	const menuItems = $derived.by((): ExamNavItem[] => {
		if (navItems?.length) return navItems;
		if (totalQuestions != null && totalQuestions > 0) {
			return Array.from({ length: totalQuestions }, (_, index) => ({
				index,
				loaded: true,
				answered: false,
				flagged: false,
				failed: false
			}));
		}
		return [];
	});

	function formatTimer(ms: number): string {
		const totalSeconds = Math.max(0, Math.floor(ms / 1000));
		const minutes = Math.floor(totalSeconds / 60);
		const seconds = totalSeconds % 60;
		return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
	}

	function toggleFlag(): void {
		flagged = !flagged;
		onToggleFlag?.();
	}

	function goTo(index: number): void {
		onGoTo?.(index);
	}

	function enterReviewPage(): void {
		menuOpen = false;
		onEnterReview?.();
	}

	function trapFocus(node: HTMLElement): () => void {
		const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
		const getFocusable = () =>
			Array.from(
				node.querySelectorAll<HTMLElement>(
					'button:not([disabled]), [href], input:not([disabled]), textarea:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])'
				)
			).filter((element) => !element.hasAttribute('disabled') && element.tabIndex !== -1);

		function handleKeydown(event: KeyboardEvent): void {
			if (event.key === 'Escape') {
				event.preventDefault();
				onClose?.();
				return;
			}
			if (event.key !== 'Tab') return;

			const focusable = getFocusable();
			if (focusable.length === 0) {
				event.preventDefault();
				node.focus();
				return;
			}

			const first = focusable[0];
			const last = focusable.at(-1);
			const active = document.activeElement;
			if (event.shiftKey && (active === first || active === node)) {
				event.preventDefault();
				last?.focus();
			} else if (!event.shiftKey && active === last) {
				event.preventDefault();
				first.focus();
			}
		}

		node.addEventListener('keydown', handleKeydown);
		return () => {
			node.removeEventListener('keydown', handleKeydown);
			if (opener?.isConnected) {
				requestAnimationFrame(() => opener.focus());
			}
		};
	}

	function focusQuestionOnChange(questionKey: string) {
		void questionKey;
		return (node: HTMLElement) => {
			eliminatorActive = false;
			const frame = requestAnimationFrame(() => node.focus());
			return () => cancelAnimationFrame(frame);
		};
	}
</script>

{#snippet stimulusContent()}
	{#if stem.leftPanel}
		<div class="space-y-4 font-serif text-[0.925rem] leading-7 text-foreground/80">
			{#each stem.leftPanel.content as paragraph, i (i)}
				<AnnotatableRichText
					text={paragraph}
					blocks
					target={{ kind: 'stimulus', paragraphIndex: i }}
					annotations={textAnnotations}
					disabled={!canAnnotate}
					onAddAnnotation={onAddTextAnnotation}
					onRemoveAnnotation={onRemoveTextAnnotation}
					class="max-w-none"
				/>
			{/each}
		</div>
	{/if}
	{#if stem.materials?.length}
		<div
			class={cn(
				'space-y-4 font-serif text-[0.925rem] leading-7 text-foreground/80',
				stem.leftPanel && 'mt-4'
			)}
		>
			{#each stem.materials as material (material.id)}
				<div class="space-y-1">
					{#if material.title}
						<p class="font-medium text-foreground">{material.title}</p>
					{/if}
					<RichText text={material.content} blocks class="max-w-none" />
				</div>
			{/each}
		</div>
	{/if}
{/snippet}

{#snippet stimulusPane()}
	{@render stimulusContent()}
	{#if stem.diagramSpec}
		<div class="mt-4">
			<ExamfigDiagram spec={stem.diagramSpec} />
		</div>
	{/if}
{/snippet}

{#snippet questionChrome()}
	<div class={cn('relative flex items-center gap-2 rounded-sm bg-muted', !isCompact && 'mb-2')}>
		<span
			class="flex h-8 min-w-8 shrink-0 items-center justify-center rounded-sm bg-foreground font-sans text-xs font-semibold text-background tabular-nums"
			aria-hidden="true"
		>
			{questionNumber}
		</span>

		{#if onToggleFlag}
			<Button
				variant={flagged ? 'secondary' : 'ghost'}
				size="sm"
				aria-pressed={flagged}
				onclick={toggleFlag}
			>
				{#if flagged}
					<BookmarkFilledIcon class="text-amber-600 dark:text-amber-400" />
				{:else}
					<BookmarkIcon />
				{/if}
				Mark for Review
			</Button>
		{/if}

		<div class="ms-auto flex items-center gap-1" role="group" aria-label="Question tools">
			{#if toolbarActions}{@render toolbarActions()}{/if}
			{#if canUseEliminator}
				<Button
					variant={eliminatorActive ? 'default' : 'ghost'}
					size="icon-sm"
					aria-pressed={eliminatorActive}
					aria-label="Answer eliminator"
					onclick={() => (eliminatorActive = !eliminatorActive)}
				>
					<StrikethroughIcon />
				</Button>
			{/if}
			{#if isCompact && onExpand}
				<Button variant="ghost" size="icon-sm" aria-label="Expand question" onclick={onExpand}>
					<MaximizeIcon />
				</Button>
			{/if}
		</div>
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-x-1 top-full mt-1 h-0.5 bg-[repeating-linear-gradient(90deg,var(--border)_0_10px,transparent_10px_14px,var(--border)_14px_24px,transparent_24px_28px,color-mix(in_oklab,var(--primary)_45%,var(--border))_28px_38px,transparent_38px_42px,var(--border)_42px_52px,transparent_52px_56px,color-mix(in_oklab,var(--color-teal-500)_45%,var(--border))_56px_66px,transparent_66px_70px,var(--border)_70px_80px,transparent_80px_84px,color-mix(in_oklab,var(--color-amber-500)_45%,var(--border))_84px_94px,transparent_94px_98px)]"
		></span>
	</div>
{/snippet}

{#snippet questionPane()}
	{#if showQuestionChrome}
		{@render questionChrome()}
	{:else}
		<div class={cn(!isCompact && 'mb-2')}>
			<span
				class="inline-flex h-8 min-w-8 items-center justify-center rounded-sm bg-foreground font-sans text-xs font-semibold text-background tabular-nums"
				aria-hidden="true"
			>
				{questionNumber}
			</span>
		</div>
	{/if}

	{#if !showSplit || hasStimulusPane}
		{#if isCompact}
			<div aria-hidden="true" class="min-h-4 max-h-7 grow basis-4"></div>
		{/if}
		{@render questionPrompt(isCompact)}
	{/if}
	{@render questionResponse()}
{/snippet}

{#snippet questionPrompt(useFlexibleSpacing = false)}
	<div class={cn('space-y-4', !useFlexibleSpacing && 'mt-4', isCompact && 'motion-safe:animate-[question-fade-in_200ms_ease-out_both]')}>
		{#if !showSplit && (stem.leftPanel || (stem.materials?.length ?? 0) > 0)}
			{@render stimulusContent()}
		{/if}
		{#if stem.rightPanel}
			<div class="space-y-3 font-serif text-[0.925rem] leading-7 text-foreground/80">
				{#each stem.rightPanel.content as paragraph, i (i)}
					<AnnotatableRichText
						text={paragraph}
						blocks
						target={{ kind: 'prompt', paragraphIndex: i }}
						annotations={textAnnotations}
						disabled={!canAnnotate}
						onAddAnnotation={onAddTextAnnotation}
						onRemoveAnnotation={onRemoveTextAnnotation}
						class="max-w-none"
					/>
				{/each}
			</div>
		{:else if stem.prompt}
			<div class="font-serif text-[0.925rem] leading-7 text-foreground/80">
				<AnnotatableRichText
					text={stem.prompt}
					blocks
					target={{ kind: 'prompt', paragraphIndex: 0 }}
					annotations={textAnnotations}
					disabled={!canAnnotate}
					onAddAnnotation={onAddTextAnnotation}
					onRemoveAnnotation={onRemoveTextAnnotation}
					class="max-w-none"
				/>
			</div>
		{/if}

		{#if stem.diagramSpec && (!showSplit || !hasStimulusPane)}
			<ExamfigDiagram spec={stem.diagramSpec} />
		{/if}
	</div>
{/snippet}

{#snippet questionResponse()}
	{#if response}
		<div class="mt-8">
			{@render response()}
		</div>
	{:else if stem.options}
		{#if isCompact}
			<div aria-hidden="true" class="min-h-5 max-h-9 grow basis-5"></div>
		{/if}
		<div class={cn(!isCompact && 'mt-8', isCompact && 'motion-safe:animate-[question-fade-in_200ms_ease-out_60ms_both]')}>
			<McqAnswerChoices
				variant={isCompact ? 'default' : 'exam'}
				{choiceExplanations}
				options={stem.options}
				{selectedOption}
				{struckOptionIds}
				{textAnnotations}
				{onAddTextAnnotation}
				{onRemoveTextAnnotation}
				annotationsDisabled={!canAnnotate}
				{hasCheckedAnswer}
				{checkedSelection}
				{correctAnswer}
				{showFeedback}
				{eliminatorActive}
				onSelect={(id) => onSelect?.(id)}
				{onToggleStrike}
			/>
		</div>
	{/if}

	{#if actions}
		<div class="mt-4 flex justify-end">
			{@render actions()}
		</div>
	{:else if showCheckAction}
		<div class="mt-4 flex justify-end">
			<Button
				variant="secondary"
				size="sm"
				disabled={!selectedOption}
				onclick={() => onCheck?.()}
				class="gap-1.5"
			>
				<CheckIcon class="size-3.5" />
				{checkLabel}
			</Button>
		</div>
	{/if}

	{#if tools}
		<div class="mt-6">
			{@render tools()}
		</div>
	{/if}
{/snippet}

{#snippet bluebookLegend()}
	<div
		class="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 border-b border-border pb-2 text-sm text-foreground"
	>
		<span class="inline-flex items-center gap-2">
			<MapPinIcon class="size-4" aria-hidden="true" />
			Current
		</span>
		<span class="inline-flex items-center gap-2">
			<span
				class="inline-flex size-4 rounded-sm border border-dashed border-foreground bg-background"
				aria-hidden="true"
			></span>
			Unanswered
		</span>
		<span class="inline-flex items-center gap-2">
			<BookmarkFilledIcon class="size-4 text-red-600 dark:text-red-500" aria-hidden="true" />
			For Review
		</span>
	</div>
{/snippet}

{#snippet bluebookNavGrid()}
	<div class="flex flex-wrap justify-center gap-4">
		{#each menuItems as item (item.index)}
			<div class="relative pt-4">
				{#if item.index === currentIndex}
					<MapPinIcon
						class="absolute top-0 left-1/2 size-3.5 -translate-x-1/2 text-foreground"
						aria-hidden="true"
					/>
				{/if}
				<button
					type="button"
					class={cn(
						'relative flex size-8 items-center justify-center rounded-sm text-sm font-semibold tabular-nums transition-colors',
						item.answered
							? 'bg-blue-700 text-white hover:bg-blue-800'
							: 'border border-dashed border-foreground bg-background text-blue-700 hover:bg-muted/40',
						!item.loaded && 'cursor-not-allowed opacity-50'
					)}
					disabled={!item.loaded || !onGoTo}
					aria-current={item.index === currentIndex ? 'true' : undefined}
					aria-label={`Question ${item.index + 1}${item.answered ? ', answered' : ', unanswered'}${item.flagged ? ', marked for review' : ''}`}
					onclick={() => goTo(item.index)}
				>
					{item.index + 1}
					{#if item.flagged}
						<BookmarkFilledIcon
							class="absolute -top-1.5 -right-1.5 size-3.5 text-red-600 dark:text-red-500"
							aria-hidden="true"
						/>
					{/if}
				</button>
			</div>
		{/each}
	</div>
{/snippet}

{#snippet reviewPane()}
	<div class="space-y-6">
		<div class="space-y-4 border-b border-border pb-6 text-center">
			<h2 class="text-lg font-semibold text-foreground sm:text-xl">{reviewHeading}</h2>
		</div>

		{@render bluebookLegend()}
		{@render bluebookNavGrid()}
	</div>
{/snippet}

{#snippet questionMenuPopover()}
	<div class="space-y-2">
		{@render bluebookLegend()}
		{@render bluebookNavGrid()}
	</div>
{/snippet}

<Tooltip.Provider>
	{#if isCompact}
		<section
			class={cn(
				'overflow-hidden rounded-xl border border-border/70 bg-card text-card-foreground',
				'relative z-10',
				className
			)}
			aria-label={`Question ${questionNumber}`}
		>
			{#if compactHeader}
				<header class="px-4 py-3 sm:px-5">
					{@render compactHeader()}
				</header>
			{/if}
			{#snippet compactQuestionPane()}
				{#key stem.questionId ?? stem.prompt}
					<div
						class="flex flex-auto flex-col"
						{@attach () => {
							eliminatorActive = false;
						}}
					>
						{@render questionPane()}
					</div>
				{/key}
			{/snippet}

			{#if showSplit}
				<Resizable.PaneGroup direction="horizontal" class="h-auto! min-h-128">
					<Resizable.Pane defaultSize={44} minSize={28} class="min-w-0">
						<div class="p-4 sm:p-5">
							{#if hasStimulusPane}
								{@render stimulusPane()}
							{:else}
								{@render questionPrompt()}
							{/if}
						</div>
					</Resizable.Pane>
					<Resizable.Handle withHandle />
					<Resizable.Pane defaultSize={56} minSize={28} class="min-w-0">
						<div class="flex min-h-128 flex-col p-4 sm:p-5">
							{@render compactQuestionPane()}
						</div>
					</Resizable.Pane>
				</Resizable.PaneGroup>
			{:else}
				<div class="flex min-h-128 min-w-0 flex-col p-4 sm:p-5">
					{@render compactQuestionPane()}
				</div>
			{/if}
			{#if footerActions}
				<footer class={cn("border-t border-border/70 px-4 py-3 sm:px-5", isCompact && "motion-safe:animate-[question-fade-in_200ms_ease-out_120ms_both]")}>
					{@render footerActions()}
				</footer>
			{/if}
		</section>
	{:else}
		<div
			{@attach portalToBody()}
			{@attach trapFocus}
			{@attach focusQuestionOnChange(stem.questionId ?? stem.prompt)}
			class={cn(
				'fixed inset-0 z-40 flex h-dvh w-screen flex-col bg-background text-foreground',
				className
			)}
			role="dialog"
			aria-modal="true"
			tabindex="-1"
			aria-label={isReviewStage ? 'Review your answers' : (title ?? `Question ${questionNumber}`)}
		>
			<header
				class="grid min-h-14 shrink-0 grid-cols-3 items-center border-b border-border px-3 py-2 sm:px-4"
			>
				<p class="min-w-0 truncate text-sm font-medium text-foreground">
					{title ?? 'Quiz'}
				</p>

				<div class="flex items-center justify-center">
					{#if hasTimer}
						<span
							class={cn(
								'text-lg leading-none font-semibold tabular-nums',
								timerUrgent ? 'text-destructive' : 'text-foreground'
							)}
							aria-live="polite"
						>
							{timerLabel}
						</span>
					{/if}
				</div>

				<div class="flex items-center justify-end gap-1">
					<ThemeToggle class="size-8 shrink-0" />
					{#if onClose}
						<Button
							variant="ghost"
							size="icon-sm"
							aria-label={footerActions ? "Close full screen" : "Leave quiz"}
							onclick={() => onClose?.()}
						>
							<XIcon class="size-4" />
						</Button>
					{/if}
				</div>
			</header>

			<main class="min-h-0 flex-1 overflow-hidden">
				{#if isReviewStage}
					<div class="h-full overflow-y-auto">
						<div class="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6 sm:py-8">
							{@render reviewPane()}
						</div>
					</div>
				{:else if showSplit}
					<Resizable.PaneGroup direction="horizontal" class="h-full">
						<Resizable.Pane defaultSize={50} minSize={28} class="min-h-0">
							<div
								bind:this={stimulusScrollNode}
								onscroll={(event) => onStimulusScroll?.(event.currentTarget.scrollTop)}
								class="h-full overflow-y-auto px-4 pt-8 pb-4 sm:px-5"
							>
								<div class="mx-auto w-full max-w-3xl">
									{@render stimulusPane()}
								</div>
							</div>
						</Resizable.Pane>
						<Resizable.Handle withHandle />
						<Resizable.Pane defaultSize={50} minSize={28} class="min-h-0">
							<div class="h-full overflow-y-auto px-4 pt-8 pb-4 sm:px-5">
								<div class="mx-auto w-full max-w-3xl">
									{@render questionPane()}
								</div>
							</div>
						</Resizable.Pane>
					</Resizable.PaneGroup>
				{:else}
					<div class="h-full overflow-y-auto">
						<div class="mx-auto w-full max-w-3xl px-4 pt-8 pb-5 sm:px-6">
							{@render questionPane()}
						</div>
					</div>
				{/if}
			</main>

			{#if footerActions}
				<footer class="shrink-0 border-t border-border bg-background px-4 py-3 sm:px-5">
					<div class="w-full">{@render footerActions()}</div>
				</footer>
			{:else}
			<footer
				class="relative flex h-12 shrink-0 items-center justify-end gap-2 border-t border-border bg-background px-3 sm:px-4"
			>
				<div class="absolute inset-x-0 z-10 flex justify-center">
					{#if menuItems.length > 0 && onGoTo}
						<Popover.Root bind:open={menuOpen}>
							<Popover.Trigger>
								{#snippet child({ props })}
									<Button variant="secondary" size="sm" {...props}>
										<span class="tabular-nums">
											{isReviewStage ? 'Review' : progressLabel}
										</span>
										<ChevronUpIcon class="size-4 opacity-70" />
									</Button>
								{/snippet}
							</Popover.Trigger>
							<Popover.Content
								align="center"
								side="top"
								sideOffset={10}
								class="max-h-[calc(100vh-2rem)] w-[min(42rem,calc(100vw-2rem))] gap-0 overflow-y-auto p-0"
							>
								<Popover.Header class="relative border-none px-4 py-3 text-center">
									<Popover.Title class="text-base font-semibold">
										{title ?? 'Quiz'}
									</Popover.Title>
									<Popover.Close
										class="absolute top-3 right-3 rounded-sm text-muted-foreground transition-colors hover:text-foreground"
									>
										<XIcon class="size-4" />
										<span class="sr-only">Close question menu</span>
									</Popover.Close>
								</Popover.Header>
								<div class="px-4 py-4">
									{@render questionMenuPopover()}
								</div>
								{#if onEnterReview && !isReviewStage}
									<div class="flex justify-center px-4 py-4">
										<Button
											variant="outline"
											class="rounded-full border-blue-700 px-6 text-blue-700 hover:bg-blue-50 hover:text-blue-800 dark:hover:bg-blue-950/40"
											disabled={reviewPageDisabled}
											onclick={enterReviewPage}
										>
											Go to Review Page
										</Button>
									</div>
								{/if}
							</Popover.Content>
						</Popover.Root>
					{:else if progressLabel}
						<span class="text-sm text-muted-foreground tabular-nums">
							{isReviewStage ? 'Review' : progressLabel}
						</span>
					{/if}
				</div>

				{#if showFooterNav}
					<div class="relative z-10 flex items-center gap-2">
						{#if isReviewStage}
							<Button
								variant="default"
								size="sm"
								disabled={submitDisabled || submitting || !onSubmit}
								onclick={() => {
									if (submitting || submitDisabled || !onSubmit) return;
									submitting = true;
									onSubmit();
								}}
							>
								{submitting ? 'Submitting…' : 'Submit quiz'}
							</Button>
						{:else}
							{#if onPrev}
								<Button
									variant="default"
									size="sm"
									disabled={prevDisabled}
									onclick={() => onPrev?.()}
								>
									Back
								</Button>
							{/if}
							{#if onNext}
								<Button
									variant="default"
									size="sm"
									disabled={nextDisabled}
									onclick={() => onNext?.()}
								>
									{nextLabel}
								</Button>
							{/if}
						{/if}
					</div>
				{/if}
			</footer>
			{/if}
		</div>
	{/if}
</Tooltip.Provider>
