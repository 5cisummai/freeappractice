<script lang="ts">
	import type {
		AddTextAnnotationInput,
		QuestionOption,
		TextAnnotation
	} from '#lib/question-bank/mcq/types.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import AnnotatableRichText from '#lib/components/questions/annotatable-rich-text.svelte';
	import { ANNOTATION_ID_ATTR } from '#lib/components/questions/text-annotation-dom.js';
	import { cn } from '#lib/utils.js';
	import StrikethroughIcon from '@tabler/icons-svelte/icons/strikethrough';

	let {
		options,
		choiceExplanations = null,
		selectedOption = null,
		struckOptionIds,
		hasCheckedAnswer = false,
		checkedSelection = null,
		correctAnswer,
		onSelect,
		onToggleStrike,
		textAnnotations = [],
		onAddTextAnnotation,
		onRemoveTextAnnotation,
		annotationsDisabled = false,
		showFeedback = false,
		compact = false,
		variant = 'default',
		eliminatorActive = false
	}: {
		options: QuestionOption[];
		choiceExplanations?: Record<string, string> | null;
		selectedOption?: string | null;
		struckOptionIds?: ReadonlySet<string> | string[];
		hasCheckedAnswer?: boolean;
		checkedSelection?: string | null;
		correctAnswer?: string;
		onSelect: (optionId: string | null) => void;
		onToggleStrike?: (optionId: string) => void;
		textAnnotations?: readonly TextAnnotation[];
		onAddTextAnnotation?: (input: AddTextAnnotationInput) => void;
		onRemoveTextAnnotation?: (annotationId: string) => void;
		annotationsDisabled?: boolean;
		showFeedback?: boolean;
		compact?: boolean;
		variant?: 'default' | 'exam';
		eliminatorActive?: boolean;
	} = $props();

	const isExam = $derived(variant === 'exam');

	const struckSet = $derived(
		struckOptionIds instanceof Set
			? struckOptionIds
			: new Set(Array.isArray(struckOptionIds) ? struckOptionIds : [])
	);
	const firstAvailableOptionId = $derived(
		options.find((option) => !struckSet.has(option.id))?.id ?? options[0]?.id ?? null
	);
	const focusOptionId = $derived(
		selectedOption && !struckSet.has(selectedOption) ? selectedOption : firstAvailableOptionId
	);

	function isStruck(optionId: string): boolean {
		return struckSet.has(optionId);
	}

	function handleSelect(optionId: string): void {
		if (hasCheckedAnswer) return;
		if (isStruck(optionId)) return;
		onSelect(selectedOption === optionId ? null : optionId);
	}

	function handleKeydown(event: KeyboardEvent, optionId: string): void {
		if (event.target instanceof Element && event.target.closest('[data-text-annotation-control]'))
			return;

		if (event.key === ' ' || event.key === 'Enter') {
			event.preventDefault();
			handleSelect(optionId);
			return;
		}

		if (!['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft'].includes(event.key)) return;
		if (event.shiftKey || event.altKey || event.ctrlKey || event.metaKey) return;
		const currentIndex = options.findIndex((option) => option.id === optionId);
		if (currentIndex < 0 || hasCheckedAnswer) return;
		const direction = event.key === 'ArrowDown' || event.key === 'ArrowRight' ? 1 : -1;
		const availableIndexes = options
			.map((option, index) => (!isStruck(option.id) ? index : -1))
			.filter((index) => index >= 0);
		if (availableIndexes.length === 0) return;
		const currentAvailableIndex = availableIndexes.indexOf(currentIndex);
		const nextAvailableIndex =
			(currentAvailableIndex + direction + availableIndexes.length) % availableIndexes.length;
		const nextOptionId = options[availableIndexes[nextAvailableIndex]]?.id;
		if (!nextOptionId) return;
		event.preventDefault();
		const groupElement =
			event.currentTarget instanceof HTMLElement
				? event.currentTarget.closest<HTMLElement>('[role="radiogroup"]')
				: null;
		Array.from(groupElement?.querySelectorAll<HTMLElement>('[data-option-id]') ?? [])
			.find((element) => element.dataset.optionId === nextOptionId)
			?.focus();
		onSelect(nextOptionId);
	}

	function handleChoiceClick(optionId: string, event: MouseEvent): void {
		const target = event.target;
		if (target instanceof Element && target.closest('[data-text-annotation-control]')) return;
		if (target instanceof Element && target.closest(`[${ANNOTATION_ID_ATTR}]`)) return;
		const selection = window.getSelection();
		if (selection?.type === 'Range' && selection.toString().length > 0) return;
		if (event.detail > 1) return;
		handleSelect(optionId);
	}

	function feedbackTone(optionId: string): 'none' | 'selected' | 'correct' | 'incorrect' {
		if (showFeedback && hasCheckedAnswer) {
			if (correctAnswer && optionId === correctAnswer) return 'correct';
			if ((checkedSelection ?? selectedOption) === optionId && optionId !== correctAnswer) {
				return 'incorrect';
			}
		}
		if (selectedOption === optionId && !isStruck(optionId)) return 'selected';
		return 'none';
	}
	const choiceBorders = {
		none: 'border-[color-mix(in_oklab,var(--border),var(--foreground)_12%)]',
		selected: 'border-primary/50',
		correct: 'border-emerald-500/70',
		incorrect: 'border-destructive/60'
	} as const;
</script>

<div
	role="radiogroup"
	aria-label="Answer choices"
	class={cn('flex w-full flex-col', isExam ? 'gap-2' : compact ? 'gap-1.5' : 'gap-2')}
>
	{#each options as option (option.id)}
		{@const struck = isStruck(option.id)}
		{@const tone = feedbackTone(option.id)}
		{@const borderColor = isExam && tone === 'selected' ? 'border-primary' : choiceBorders[tone]}
		{@const selected = selectedOption === option.id && !struck}
		{@const showEliminatorButton = eliminatorActive && Boolean(onToggleStrike) && !hasCheckedAnswer}
		<div class={cn('flex items-center', showEliminatorButton && 'gap-2')}>
			<div
				role="radio"
				aria-checked={selected}
				aria-disabled={struck || hasCheckedAnswer}
				tabindex={struck || hasCheckedAnswer ? -1 : option.id === focusOptionId ? 0 : -1}
				data-option-id={option.id}
				class={cn(
					'flex min-w-0 flex-1 items-center gap-2.5 border text-left transition-colors',
					'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
					isExam
						? 'rounded-lg border px-3 py-2.5'
						: cn('rounded-md border', compact ? 'px-2.5 py-2' : 'px-3 py-2.5'),
					struck && 'opacity-55',
					borderColor,
					tone === 'none' &&
						(isExam ? 'bg-background hover:bg-muted/30' : 'bg-muted/25 hover:bg-muted/60'),
					tone === 'selected' &&
						(isExam ? 'ring-1 ring-primary' : 'bg-primary/5 ring-1 ring-primary/30'),
					tone === 'correct' && 'bg-emerald-500/10 ring-1 ring-emerald-500/25',
					tone === 'incorrect' && 'bg-destructive/10 ring-1 ring-destructive/20',
					struck && 'hover:bg-background',
					!hasCheckedAnswer && 'cursor-pointer',
					hasCheckedAnswer && !showFeedback && 'pointer-events-none opacity-60'
				)}
				onclick={(event) => handleChoiceClick(option.id, event)}
				onkeydown={(event) => handleKeydown(event, option.id)}
			>
				<span
					class={cn(
						'flex shrink-0 items-center justify-center rounded-full border font-sans text-xs font-semibold tabular-nums select-none',
						isExam ? 'size-7' : compact ? 'size-6 leading-none' : 'size-7 leading-none',
						struck && 'line-through opacity-70',
						borderColor,
						tone === 'selected' && 'bg-primary text-primary-foreground',
						tone === 'correct' && 'bg-emerald-500 text-white',
						tone === 'incorrect' && 'bg-destructive text-white',
						tone === 'none' && 'bg-transparent text-foreground'
					)}
					aria-hidden="true"
				>
					{option.label}
				</span>
				<span
					class={cn(
						'min-w-0 flex-1 font-serif text-foreground/80',
						isExam
							? 'text-sm leading-7'
							: compact
								? 'text-sm leading-5'
								: 'text-[0.95rem] leading-6',
						struck && 'text-muted-foreground line-through'
					)}
				>
					<AnnotatableRichText
						text={option.text}
						inline
						target={{ kind: 'option', optionId: option.id }}
						annotations={textAnnotations}
						disabled={annotationsDisabled}
						onAddAnnotation={onAddTextAnnotation}
						onRemoveAnnotation={onRemoveTextAnnotation}
						class="[&_*]:font-inherit"
					/>
				</span>
			</div>

			{#if showEliminatorButton}
				<button
					type="button"
					class={cn(
						'flex size-8 shrink-0 items-center justify-center rounded-full border-2 transition-colors',
						'focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none',
						struck
							? 'border-foreground bg-foreground text-background'
							: 'border-foreground/50 bg-background text-foreground hover:bg-muted'
					)}
					aria-label={struck
						? `Restore option ${option.label}`
						: `Eliminate option ${option.label}`}
					aria-pressed={struck}
					onclick={(event) => {
						event.stopPropagation();
						onToggleStrike?.(option.id);
					}}
				>
					<StrikethroughIcon class="size-4" aria-hidden="true" />
				</button>
			{/if}
		</div>
		{#if showFeedback && hasCheckedAnswer && choiceExplanations?.[option.id]}
			<div class="px-3 pb-3 text-sm leading-6 text-foreground/90">
				<RichText text={choiceExplanations[option.id]} blocks />
			</div>
		{/if}
	{/each}
</div>
