<script lang="ts">
	import { getCourses, isMcqPracticeCourse } from '#lib/catalog/courses.js';
	import { frqPracticeFor } from '#lib/question-bank/frq/practice.js';
	import { getFocusedPracticeHref } from '#lib/catalog/practice-pages.js';
	import { tick, type Snippet } from 'svelte';
	import BugIcon from '@tabler/icons-svelte/icons/bug-filled';
	import CheckIcon from '@tabler/icons-svelte/icons/check-filled';
	import SelectorIcon from '@tabler/icons-svelte/icons/selector';
	import CopyIcon from '@tabler/icons-svelte/icons/copy';
	import EllipsisIcon from '@tabler/icons-svelte/icons/dots';
	import RotateCcwIcon from '@tabler/icons-svelte/icons/rotate-2';
	import ShareIcon from '@tabler/icons-svelte/icons/share';
	import SlidersHorizontalIcon from '@tabler/icons-svelte/icons/adjustments-horizontal';
	import BugReportDialog from '#lib/components/questions/bug-report-dialog.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { Slider } from '#lib/components/ui/slider/index.js';
	import * as Command from '#lib/components/ui/command/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { cn } from '#lib/utils.js';
	import { capturePracticeSelectorUsed } from '#lib/client/activation-analytics.js';
	import { capturePostHogEvent } from '#lib/client/posthog-analytics.js';

	const questionCounts = Array.from({ length: 50 }, (_, index) => index + 1);

	type QuestionSelectorProps = {
		modePicker?: Snippet;
		courseFieldsOnly?: boolean;
		selectedCourse?: string;
		selectedUnit?: string;
		unitRange?: number[];
		quizMode?: boolean;
		mode?: 'mcq' | 'frq';
		selectedFormat?: string;
		count?: number;
		generateDisabled?: boolean;
		generateLabel?: string;
		allowedCourses?: readonly string[];
		onGenerate?: () => void;
		onSelectionChange?: (selectedCourse: string, selectedUnit: string) => void;
	};

	let {
		modePicker,
		courseFieldsOnly = false,
		selectedCourse = $bindable(''),
		selectedUnit = $bindable(''),
		unitRange = $bindable<number[] | undefined>(undefined),
		quizMode = false,
		mode = 'mcq',
		selectedFormat = $bindable(''),
		count = $bindable(10),
		generateDisabled = false,
		generateLabel = 'Practice',
		allowedCourses,
		onGenerate,
		onSelectionChange
	}: QuestionSelectorProps = $props();

	const courses = $derived.by(() => {
		const catalog = getCourses().filter((course) => isMcqPracticeCourse(course.name));
		if (!allowedCourses?.length) return catalog;
		const allowed = new Set(allowedCourses);
		return catalog.filter((course) => allowed.has(course.name));
	});

	const activeCourse = $derived(courses.find((c) => c.name === selectedCourse));
	const unitOptions = $derived(
		activeCourse ? [...activeCourse.semester1, ...activeCourse.semester2] : []
	);
	const frqPractice = $derived(mode === 'frq' ? frqPracticeFor(selectedCourse) : null);
	const taskControl = $derived(frqPractice?.control === 'task');
	const taskOptions = $derived(frqPractice?.tasks ?? []);
	const scopeLabel = $derived(taskControl ? 'Task' : 'Unit');
	const shareHref = $derived(getFocusedPracticeHref(selectedCourse, selectedUnit));
	const shareText = $derived(
		selectedUnit
			? `Practice ${selectedCourse}, ${selectedUnit}, with your AP class.`
			: `Practice ${selectedCourse} with your AP class.`
	);
	const unitRangeStart = $derived(unitRange?.[0] ?? 0);
	const unitRangeEnd = $derived(unitRange?.[1] ?? Math.max(unitOptions.length - 1, 0));

	let classOpen = $state(false);
	let unitOpen = $state(false);
	let classTriggerRef = $state<HTMLButtonElement>(null!);
	let unitTriggerRef = $state<HTMLButtonElement>(null!);
	let bugReportOpen = $state(false);
	let optionsOpen = $state(false);
	let shareStatus = $state('');

	function notifySelectionChange(): void {
		shareStatus = '';
		onSelectionChange?.(selectedCourse, selectedUnit);
		if (selectedCourse) capturePracticeSelectorUsed(selectedCourse, selectedUnit);
	}

	function selectClass(name: string): void {
		selectedCourse = name;
		selectedUnit = '';
		selectedFormat = '';
		unitRange = undefined;
		classOpen = false;
		tick().then(() => classTriggerRef?.focus());
		notifySelectionChange();
	}

	$effect(() => {
		if (!taskControl) return;
		if (taskOptions.some((task) => task.formatId === selectedFormat)) return;
		const first = taskOptions[0]?.formatId;
		if (first) selectedFormat = first;
	});

	function selectUnit(unit: string): void {
		if (taskControl) selectedFormat = unit;
		else selectedUnit = unit;
		unitRange = undefined;
		unitOpen = false;
		tick().then(() => unitTriggerRef?.focus());
		notifySelectionChange();
	}

	function selectCustomRange(): void {
		if (mode === 'frq' || !unitOptions.length) return;

		selectedUnit = '';
		unitRange = [0, unitOptions.length - 1];
		unitOpen = false;
		tick().then(() => unitTriggerRef?.focus());
		notifySelectionChange();
	}

	function openBugReport(): void {
		optionsOpen = false;
		bugReportOpen = true;
	}

	function clearSelection(): void {
		selectedCourse = '';
		selectedUnit = '';
		selectedFormat = '';
		unitRange = undefined;
		optionsOpen = false;
		notifySelectionChange();
	}

	function captureShareIntent(method: 'clipboard' | 'native_share'): void {
		capturePostHogEvent('practice_page_share_intent', {
			course: selectedCourse,
			unit: selectedUnit || undefined,
			page_type: selectedUnit ? 'unit' : 'class',
			method
		});
	}

	function wasShareDismissed(error: unknown): boolean {
		return error instanceof DOMException && error.name === 'AbortError';
	}

	async function copyPracticeLink(url: string): Promise<void> {
		captureShareIntent('clipboard');

		if (!navigator.clipboard?.writeText) {
			shareStatus = 'Could not copy the link. Please try again.';
			return;
		}

		try {
			await navigator.clipboard.writeText(url);
			shareStatus = 'Link copied.';
		} catch {
			shareStatus = 'Could not copy the link. Please try again.';
		}
	}

	async function sharePracticePage(): Promise<void> {
		if (!selectedCourse || !shareHref) return;

		const url = new URL(shareHref, window.location.origin).toString();
		shareStatus = '';

		if (navigator.share) {
			captureShareIntent('native_share');
			optionsOpen = false;

			try {
				await navigator.share({
					title: `Free ${selectedCourse} practice`,
					text: shareText,
					url
				});
				return;
			} catch (error) {
				if (wasShareDismissed(error)) return;
			}
		}

		await copyPracticeLink(url);
	}

	async function copyCurrentPracticeLink(): Promise<void> {
		if (!shareHref) return;

		shareStatus = '';
		await copyPracticeLink(new URL(shareHref, window.location.origin).toString());
	}
</script>

<div class="space-y-4">
	<div
		class={courseFieldsOnly
			? 'grid gap-4 @md:grid-cols-2'
			: 'grid grid-cols-[minmax(0,1fr)_auto] items-center gap-2 lg:flex'}
	>
		{#if modePicker}
			<div class="col-span-2 shrink-0">{@render modePicker()}</div>
		{/if}
		<div class={courseFieldsOnly ? 'min-w-0 space-y-2' : 'col-span-2 min-w-0 flex-1'}>
			{#if courseFieldsOnly}<p class="text-sm font-medium">AP course</p>{/if}
			<Popover.Root bind:open={classOpen}>
				<Popover.Trigger bind:ref={classTriggerRef}>
					{#snippet child({ props })}
						<Button
							{...props}
							variant="outline"
							role="combobox"
							aria-label={selectedCourse ? `AP Class: ${selectedCourse}` : 'AP Class'}
							aria-expanded={classOpen}
							class="w-full justify-between font-normal"
						>
							<span class="truncate">
								{selectedCourse || (courseFieldsOnly ? 'Choose a course' : 'AP Class')}
							</span>
							<SelectorIcon class="ml-2 size-4 shrink-0 opacity-50" />
						</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content class="p-0">
					<Command.Root>
						<Command.Input
							id="question-selector-class-search"
							name="class-search"
							placeholder="Search courses..."
						/>
						<Command.List>
							<Command.Empty>No course found.</Command.Empty>
							<Command.Group>
								{#each courses as course (course.name)}
									<Command.Item value={course.name} onSelect={() => selectClass(course.name)}>
										<CheckIcon
											class={cn(
												'mr-2 size-4 shrink-0',
												selectedCourse !== course.name && 'text-transparent'
											)}
										/>
										{course.name}
									</Command.Item>
								{/each}
							</Command.Group>
						</Command.List>
					</Command.Root>
				</Popover.Content>
			</Popover.Root>
		</div>

		<div class={courseFieldsOnly ? 'min-w-0 space-y-2' : 'col-span-2 min-w-0 flex-[1.5]'}>
			{#if courseFieldsOnly}<p class="text-sm font-medium">Unit</p>{/if}
			<Popover.Root bind:open={unitOpen}>
				<Popover.Trigger bind:ref={unitTriggerRef}>
					{#snippet child({ props })}
						<Button
							{...props}
							variant="outline"
							role="combobox"
							aria-label={scopeLabel}
							aria-expanded={unitOpen}
							disabled={!selectedCourse}
							class="w-full justify-between font-normal"
						>
							<span class="truncate">
								{#if !selectedCourse}
									{courseFieldsOnly ? 'All units' : scopeLabel}
								{:else if !taskControl && unitRange}
									Custom range
								{:else if taskControl}
									{taskOptions.find((task) => task.formatId === selectedFormat)?.label ||
										'Select a task'}
								{:else if !selectedUnit}
									All Units
								{:else}
									{selectedUnit}
								{/if}
							</span>
							<SelectorIcon class="ml-2 size-4 shrink-0 opacity-50" />
						</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content class="p-0">
					<Command.Root>
						<Command.Input
							id="question-selector-unit-search"
							name="unit-search"
							placeholder={taskControl ? 'Search tasks...' : 'Search units...'}
						/>
						<Command.List>
							<Command.Empty>{taskControl ? 'No task found.' : 'No unit found.'}</Command.Empty>
							<Command.Group>
								{#if taskControl}
									{#each taskOptions as task (task.formatId)}
										<Command.Item value={task.label} onSelect={() => selectUnit(task.formatId)}>
											<CheckIcon
												class={cn(
													'mr-2 size-4 shrink-0',
													selectedFormat !== task.formatId && 'text-transparent'
												)}
											/>
											{task.label}
										</Command.Item>
									{/each}
								{:else}
									<Command.Item value="All Units" onSelect={() => selectUnit('')}>
										<CheckIcon
											class={cn('mr-2 size-4 shrink-0', selectedUnit !== '' && 'text-transparent')}
										/>
										All Units
									</Command.Item>
									{#each unitOptions as unit (unit)}
										<Command.Item value={unit} onSelect={() => selectUnit(unit)}>
											<CheckIcon
												class={cn(
													'mr-2 size-4 shrink-0',
													selectedUnit !== unit && 'text-transparent'
												)}
											/>
											{unit}
										</Command.Item>
									{/each}
								{/if}
							</Command.Group>
							{#if mode !== 'frq'}
								<div class="my-1 h-px bg-border" aria-hidden="true"></div>
								<Command.Group>
									<Command.Item value="custom-range" onSelect={selectCustomRange}>
										<SlidersHorizontalIcon class="mr-2 size-4" />
										Custom range
									</Command.Item>
								</Command.Group>
							{/if}
						</Command.List>
					</Command.Root>
				</Popover.Content>
			</Popover.Root>
		</div>

		{#if !courseFieldsOnly}
			{#if quizMode}
				<div class="col-span-2 shrink-0">
					<Select.Root
						type="single"
						value={String(count)}
						onValueChange={(value) => (count = Number(value || count))}
					>
						<Select.Trigger aria-label="Question count" class="w-full lg:w-auto">
							{count}
							{count === 1 ? 'question' : 'questions'}
						</Select.Trigger>
						<Select.Content>
							<Select.Group>
								{#each questionCounts as option (option)}
									<Select.Item value={String(option)} label={String(option)}>{option}</Select.Item>
								{/each}
							</Select.Group>
						</Select.Content>
					</Select.Root>
				</div>
			{/if}

			<Button
				onclick={onGenerate}
				disabled={!selectedCourse || generateDisabled}
				class="relative h-9 shrink-0 px-4 text-sm"
			>
				{generateLabel}
				{#if generateLabel === 'Start practice'}
					<span
						aria-hidden="true"
						class="pointer-events-none absolute top-full right-1/2 z-10 mt-1 hidden w-max translate-x-32 items-end text-3xl font-bold text-primary sm:translate-x-24 sm:text-4xl lg:right-0 lg:translate-x-0 lg:text-5xl [#practice[data-show-hint=true]_&]:flex"
					>
						<span
							class="-rotate-6 [font-family:Caveat,cursive] motion-safe:animate-[practice-write_700ms_ease-in-out_both]"
						>
							Try it out
						</span>
						<svg
							class="size-24! sm:size-28! lg:size-36!"
							viewBox="0 0 144 144"
							fill="none"
							stroke="currentColor"
							stroke-linecap="round"
							stroke-linejoin="round"
						>
							<path
								pathLength="1"
								class="motion-safe:animate-[practice-draw_750ms_ease-in-out_650ms_both] motion-safe:[stroke-dasharray:1]"
								stroke-width="5"
								d="M6 124C47 128 93 104 84 80C76 59 45 77 62 91C83 109 131 65 105 8"
							/>
							<path
								pathLength="1"
								class="motion-safe:animate-[practice-draw_240ms_ease-in-out_1400ms_both] motion-safe:[stroke-dasharray:1]"
								stroke-width="4.5"
								d="M90 42Q96 22 105 7Q117 17 132 29"
							/>
							<path
								pathLength="1"
								class="motion-safe:animate-[practice-draw_280ms_ease-in-out_1580ms_both] motion-safe:[stroke-dasharray:1]"
								stroke-width="1.8"
								d="M12 128Q51 129 78 102M114 60Q120 36 104 9L93 38M106 10L128 30"
							/>
						</svg>
					</span>
				{/if}
			</Button>
			<Popover.Root bind:open={optionsOpen}>
				<Popover.Trigger>
					{#snippet child({ props })}
						<Button
							{...props}
							type="button"
							variant="ghost"
							size="icon"
							class="size-9 shrink-0 text-muted-foreground hover:text-foreground"
						>
							<span class="sr-only">More options</span>
							<EllipsisIcon class="size-4" />
						</Button>
					{/snippet}
				</Popover.Trigger>
				<Popover.Content align="end" class="w-52 gap-0 p-1">
					<div class="flex flex-col gap-0.5">
						<Button
							type="button"
							variant="ghost"
							class="h-9 w-full justify-start gap-2 px-2 font-normal"
							onclick={openBugReport}
						>
							<BugIcon class="size-4" />
							Report bug
						</Button>
						<Button
							type="button"
							variant="ghost"
							class="h-9 w-full justify-start gap-2 px-2 font-normal"
							onclick={sharePracticePage}
							disabled={!shareHref}
						>
							<ShareIcon class="size-4" />
							Share with your AP class
						</Button>
						<Button
							type="button"
							variant="ghost"
							class="h-9 w-full justify-start gap-2 px-2 font-normal"
							onclick={copyCurrentPracticeLink}
							disabled={!shareHref}
						>
							<CopyIcon class="size-4" />
							Copy practice link
						</Button>
						<Button
							type="button"
							variant="ghost"
							class="h-9 w-full justify-start gap-2 px-2 font-normal"
							onclick={clearSelection}
							disabled={!selectedCourse && !selectedUnit}
						>
							<RotateCcwIcon class="size-4" />
							Clear selection
						</Button>
					</div>
					{#if shareStatus}
						<p class="px-2 pt-1 text-xs text-muted-foreground" aria-live="polite">
							{shareStatus}
						</p>
					{/if}
				</Popover.Content>
			</Popover.Root>
		{/if}
	</div>

	{#if mode !== 'frq' && unitRange && unitOptions.length > 0}
		<div class="mx-auto max-w-3xl rounded-lg border border-border/70 bg-muted/30 px-4 py-3">
			<Slider
				bind:value={unitRange}
				type="multiple"
				min={0}
				max={unitOptions.length - 1}
				step={1}
				aria-label="Custom unit range"
				class="pt-2"
			/>
			<div class="mt-2 flex justify-between text-xs text-muted-foreground">
				<span>{unitOptions[unitRangeStart]}</span>
				<span>{unitOptions[unitRangeEnd]}</span>
			</div>
		</div>
	{/if}
</div>

<BugReportDialog bind:open={bugReportOpen} {selectedCourse} {selectedUnit} />
