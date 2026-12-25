<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { resolve } from '$app/paths';
	import { apiFetch } from '#lib/client/api.js';
	import type { LessonDetail, SaveProgressInput } from '#lib/lessons/store.server.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import LessonOutline from './lesson-outline.svelte';
	import LessonCheckpoint from './lesson-checkpoint.svelte';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import ThemeToggle from '#lib/components/layout/theme-toggle.svelte';
	import ArrowLeft from '@tabler/icons-svelte/icons/arrow-left';
	import ArrowRight from '@tabler/icons-svelte/icons/arrow-right';
	import Check from '@tabler/icons-svelte/icons/check';
	import ChevronRight from '@tabler/icons-svelte/icons/chevron-right';
	import Bulb from '@tabler/icons-svelte/icons/bulb';

	let { initial }: { initial: LessonDetail } = $props();
	let lesson = $state.raw(untrack(() => initial));
	const blocks = $derived(lesson.document.blocks);
	const progress = $derived(lesson.progress);
	let index = $state(
		untrack(() =>
			progress.completedAt
				? 0
				: Math.max(
						0,
						blocks.findIndex((b) => b.id === progress.currentBlockId)
					)
		)
	);
	let finished = $state(false);
	let busy = $state(false);
	let failure = $state('');
	let draft = $state('');
	let retry = $state(false);
	let reviewingMiss = $state(false);
	let revealed = $state(1);
	let heading = $state<HTMLElement>();
	let feedback = $state<HTMLElement>();
	const block = $derived(blocks[index]);
	const done = $derived(progress.completedBlockIds.includes(block.id));
	const checked = $derived(done && !retry);
	const answer = $derived(progress.answers[block.id]);
	const checkpoint = $derived(block.type === 'knowledge_check' || block.type === 'prediction');
	const guided = $derived(block.type === 'guided_practice');
	const submitting = $derived((checkpoint || guided) && !checked);
	const nextStep = $derived(
		block.type === 'worked_example' && !done && revealed < block.steps.length
	);
	const last = $derived(index === blocks.length - 1);
	const missed = $derived(blocks.findIndex((b) => progress.answers[b.id]?.correct === false));
	const grades = $derived(Object.values(progress.answers).filter((a) => a.correct !== undefined));
	const labels = {
		concept: 'Key idea',
		diagram: 'Diagram',
		worked_example: 'Worked example',
		prediction: 'Make a prediction',
		misconception: 'Common misconception',
		knowledge_check: 'Knowledge check',
		guided_practice: 'Guided practice',
		recap: 'Recap'
	};

	async function save(payload: SaveProgressInput) {
		busy = true;
		failure = '';
		try {
			const response = await apiFetch(
				'/api/me/lessons/' + encodeURIComponent(lesson.id) + '/progress',
				{ method: 'PUT', body: JSON.stringify(payload) }
			);
			if (!response.ok) throw new Error();
			const result: { lesson: LessonDetail } = await response.json();
			lesson = result.lesson;
			return true;
		} catch {
			failure = 'Couldn’t save your progress. Check your connection and try again.';
			return false;
		} finally {
			busy = false;
		}
	}

	async function move(to: number, tryAgain = false) {
		index = to;
		draft = '';
		retry = tryAgain;
		reviewingMiss = tryAgain;
		revealed = 1;
		finished = false;
		failure = '';
		await tick();
		heading?.focus({ preventScroll: true });
		window.scrollTo({ top: 0 });
	}

	async function advance() {
		if (busy) return;
		if (nextStep) {
			revealed++;
		} else if (submitting) {
			if (!draft.trim() || !(await save({ completeBlockId: block.id, answer: draft }))) return;
			retry = false;
		} else {
			const next = blocks[index + 1];
			if (
				!progress.completedAt &&
				!(await save({ completeBlockId: block.id, currentBlockId: next?.id ?? block.id }))
			)
				return;
			if (next && !reviewingMiss) return move(index + 1);
			if (!progress.completedAt) {
				const remaining = blocks.findIndex((b) => !progress.completedBlockIds.includes(b.id));
				if (remaining >= 0) return move(remaining);
			}
			finished = true;
			await tick();
			heading?.focus();
			window.scrollTo({ top: 0 });
			return;
		}
		await tick();
		feedback?.scrollIntoView({ block: 'center' });
	}
</script>

{#snippet diagram(svg: string, alt: string)}
	<img
		src={'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)}
		{alt}
		class="mx-auto max-h-[50dvh] w-full rounded-xl bg-white object-contain p-4"
	/>
{/snippet}

<Sidebar.Provider class="bg-sidebar">
	<LessonOutline {lesson} index={finished ? -1 : index} {labels} {busy} onselect={move} />
	<div
		class="min-w-0 flex-1 bg-background md:rounded-l-xl md:shadow-sm dark:md:border dark:md:border-border/50"
	>
		<header
			class="sticky top-0 z-10 flex items-center gap-2 bg-background/95 p-4 backdrop-blur md:rounded-tl-xl"
		>
			<Sidebar.Trigger aria-label="Toggle lesson outline" />
			<Button
				href={resolve('/app/lessons')}
				size="sm"
				variant="ghost"
				class="px-1.5 text-muted-foreground"
			>
				Lessons
			</Button>
			<ChevronRight class="size-3.5 shrink-0 text-muted-foreground" />
			<span class="truncate text-sm font-medium">{lesson.course}</span>
			<ThemeToggle class="ml-auto shrink-0" />
		</header>
		<div class="mx-auto w-full max-w-4xl px-4 pt-2 pb-12 wrap-anywhere sm:px-6 sm:pt-6">
			<div class="mb-5 flex items-center justify-between gap-4">
				<h1
					class="text-base leading-snug font-medium outline-none sm:text-lg"
					tabindex="-1"
					bind:this={heading}
				>
					{lesson.title}
				</h1>
				<span class="shrink-0 text-sm text-muted-foreground tabular-nums">
					{finished ? 'Complete' : index + 1 + ' / ' + blocks.length}
				</span>
			</div>
			<Progress
				aria-label="Completed steps"
				value={progress.completedBlockIds.length}
				max={blocks.length}
				class="mb-5 md:hidden"
			/>
			<div>
				{#key finished ? 'complete-' + block.id : block.id}
					<div class="motion-safe:animate-[question-fade-in_200ms_ease-out_both]">
						{#if finished}
							<div class="space-y-5 px-5 py-12 text-center">
								<img
									src="/illustrations/target.png"
									class="mx-auto size-32 object-contain"
									alt=""
								/>
								<h2 class="text-3xl font-semibold tracking-tight outline-none sm:text-4xl">
									Lesson complete
								</h2>
								<p class="text-muted-foreground">
									{blocks.length} of {blocks.length}
									{blocks.length === 1 ? 'step' : 'steps'} complete{#if grades.length}&nbsp; · {grades.filter(
											(g) => g.correct
										).length} of {grades.length}
										{grades.length === 1 ? 'check' : 'checks'} correct{/if}
								</p>
								{#if missed >= 0}
									<Button variant="outline" onclick={() => move(missed, true)}>
										Try a missed question
									</Button>
								{/if}
							</div>
						{:else if block.type === 'knowledge_check' || block.type === 'prediction'}
							{const previous = $derived(blocks[index - 1])}
							<div>
								{#if !block.stimulus && previous?.type === 'diagram'}
									<div class="mb-7 rounded-2xl bg-sky-100 p-4 dark:bg-sky-950">
										{@render diagram(previous.svg, previous.alt)}
									</div>
								{/if}
								<LessonCheckpoint
									{block}
									label={retry
										? 'Try again'
										: block.type === 'prediction'
											? labels.prediction
											: 'Your turn'}
									{checked}
									{busy}
									bind:selection={
										() => (checked ? (answer?.value ?? '') : draft), (value) => (draft = value)
									}
								/>
								{#if checked}
									<div
										bind:this={feedback}
										role="status"
										class="mt-5 space-y-2 border-t pt-4 text-sm leading-6"
									>
										<p
											class={[
												'font-semibold',
												answer?.correct
													? 'text-emerald-700 dark:text-emerald-400'
													: 'text-destructive'
											]}
										>
											{answer?.correct ? 'Correct!' : 'Not quite. Here’s why.'}
										</p>
										<RichText blocks text={block.explanation ?? ''} />
									</div>
								{/if}
							</div>
						{:else}
							<div
								class={[
									'rounded-2xl p-5 sm:p-8',
									block.type === 'concept' || block.type === 'diagram'
										? 'bg-sky-100 text-sky-950 dark:bg-sky-950 dark:text-sky-50'
										: 'bg-muted/50'
								]}
							>
								<p class="mb-3 text-sm font-medium opacity-75">{labels[block.type]}</p>
								<h2
									class="mb-4 text-2xl font-semibold tracking-tight text-balance sm:text-3xl sm:leading-tight"
								>
									<RichText
										inline
										text={block.type === 'concept'
											? block.title
											: 'prompt' in block
												? block.prompt
												: block.type === 'recap'
													? 'What to remember'
													: block.type === 'diagram'
														? block.alt
														: 'Spot the mistake'}
									/>
								</h2>
								<div class="max-w-prose space-y-5 text-base leading-7 sm:text-lg sm:leading-8">
									{#if 'stimulus' in block && block.stimulus}
										<div class="rounded-xl border bg-muted/40 px-5 py-4 text-base leading-7">
											<RichText text={block.stimulus} blocks />
										</div>
									{/if}
									{#if block.type === 'concept'}
										<RichText text={block.body} blocks />
									{:else if block.type === 'diagram'}
										{@render diagram(block.svg, block.alt)}
									{:else if block.type === 'worked_example' || block.type === 'recap'}
										{const steps = $derived(
											block.type === 'recap'
												? block.bullets
												: done
													? block.steps
													: block.steps.slice(0, revealed)
										)}
										<ol class="space-y-5" aria-live="polite">
											{#each steps as step, i (i)}
												<li class="flex items-start gap-3">
													<span
														class="mt-0.5 grid size-7 shrink-0 place-items-center rounded-full bg-primary/10 text-sm font-medium text-primary"
													>
														{#if block.type === 'recap'}<Check class="size-4" />{:else}{i + 1}{/if}
													</span>
													<RichText class="min-w-0" text={step} blocks />
												</li>
											{/each}
										</ol>
										<div bind:this={feedback}></div>
									{:else if block.type === 'misconception'}
										<div class="rounded-xl bg-muted/60 p-5">
											<p class="mb-1 text-sm font-medium text-muted-foreground">Common mistake</p>
											<RichText text={block.trap} blocks />
										</div>
										<p class="flex items-center gap-2 text-sm font-medium text-primary">
											<Bulb class="size-5" />How to think about it
										</p>
										<RichText text={block.correction} blocks />
									{:else if block.type === 'guided_practice'}
										<label class="block space-y-2 text-sm font-medium">
											Your response
											<Textarea
												class="ph-mask-pii min-h-32 text-base"
												placeholder="Write your reasoning here…"
												maxlength={500}
												disabled={busy || checked}
												value={checked ? answer?.value : draft}
												oninput={(e) => (draft = e.currentTarget.value)}
											/>
										</label>
										{#if checked && block.solution}
											<div
												bind:this={feedback}
												role="status"
												class="space-y-3 rounded-xl bg-muted/60 p-5"
											>
												<p class="font-semibold">Compare your reasoning</p>
												<RichText text={block.solution} blocks />
												{#each block.hints ?? [] as hint, i (i)}<details class="text-base">
														<summary class="cursor-pointer font-medium">
															Hint {i + 1}
														</summary><RichText text={hint} />
													</details>{/each}
											</div>
										{/if}
									{/if}
								</div>
							</div>
						{/if}
					</div>
				{/key}
				<footer class="mt-6 border-t border-border/70 pt-4">
					{#if failure}<p role="alert" class="mb-3 text-sm text-destructive">{failure}</p>{/if}
					<div class="flex flex-wrap items-center justify-between gap-3">
						{#if finished}
							<Button variant="ghost" onclick={() => move(0)}>Review lesson</Button>
							<Button href={resolve('/app/lessons')}>Back to lessons <ArrowRight /></Button>
						{:else}
							<Button
								variant="ghost"
								size="sm"
								disabled={busy || index === 0}
								onclick={() => move(index - 1)}
							>
								<ArrowLeft /> Back
							</Button>
							<Button disabled={busy || (submitting && !draft.trim())} onclick={advance}>
								{busy
									? 'Saving…'
									: nextStep
										? 'Next step'
										: submitting
											? guided
												? 'See solution'
												: 'Check answer'
											: last || reviewingMiss
												? 'Finish lesson'
												: 'Continue'}
								{#if !busy && !submitting}<ArrowRight />{/if}
							</Button>
						{/if}
					</div>
				</footer>
			</div>
		</div>
	</div>
</Sidebar.Provider>
