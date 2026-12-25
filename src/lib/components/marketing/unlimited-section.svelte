<script lang="ts">
	import FeatureOverlay from './feature-overlay.svelte';
	import HomeSectionDivider from '#lib/components/marketing/home-section-divider.svelte';
	import SectionIntro from './section-intro.svelte';
	import Bookmark from '@tabler/icons-svelte/icons/bookmark-filled';
	import Check from '@tabler/icons-svelte/icons/check';
	import Strikethrough from '@tabler/icons-svelte/icons/strikethrough';
	import Maximize from '@tabler/icons-svelte/icons/maximize';
	import { demoSequence } from './demo-sequence.js';

	let { showTutor = true }: { showTutor?: boolean } = $props();
	let step = $state(3);
	const play = demoSequence((value) => (step = value));
	const choices = [
		'The Krebs cycle',
		'The light-dependent reactions',
		'Glycolysis',
		'The Calvin cycle'
	];
	const units = [
		{ name: 'Chemistry of Life', score: 90 },
		{ name: 'Cell Structure and Function', score: 80 },
		{ name: 'Cellular Energetics', score: 60 }
	];
</script>

<section
	id="unlimited"
	aria-labelledby="unlimited-section-heading"
	class="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:px-10 lg:py-24"
>
	<SectionIntro
		id="unlimited-section-heading"
		descriptionClass="text-base leading-7 text-pretty text-muted-foreground sm:text-lg"
	>
		{#snippet title()}Truly free AP practice{/snippet}
		{#snippet description()}<p>
				Practice by unit or take a graded quiz. No account required.
			</p>{/snippet}
	</SectionIntro>
	<div class="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-5 lg:gap-5">
		<article
			{@attach play}
			class="relative isolate flex flex-col overflow-hidden rounded-2xl bg-muted/50 px-5 pt-6 sm:px-8 sm:pt-8 md:col-span-2 lg:col-span-3 lg:row-span-2"
		>
			<FeatureOverlay
				title="Unlimited questions"
				description="Check each answer as you go and keep practicing at your own pace."
			/>
			<div class="mt-auto rounded-t-xl border border-b-0 bg-card p-4 sm:p-7">
				<div class="flex items-center gap-3 rounded-sm bg-muted pr-3 text-sm font-medium">
					<span class="grid size-9 place-items-center rounded-sm bg-foreground text-background">
						12
					</span>
					AP Biology · Unit 3
					<Strikethrough class="ml-auto size-4" /><Maximize class="size-4" />
				</div>
				<p class="my-6 font-serif text-lg leading-relaxed sm:text-2xl">
					Which process takes place in the thylakoid membrane of a chloroplast?
				</p>
				{#each choices as choice, i (choice)}
					{const selected = $derived(i === 1 && step > 0)}
					<div
						class="mt-2 flex items-center gap-3 rounded-lg border p-3 motion-safe:transition-colors motion-safe:duration-300 {selected
							? step >= 2
								? 'border-emerald-500 bg-emerald-500/10'
								: 'border-primary bg-primary/5'
							: 'border-border'}"
					>
						<span
							class="grid size-7 shrink-0 place-items-center rounded-full border text-sm font-semibold {selected
								? step >= 2
									? 'border-emerald-600 bg-emerald-600 text-white'
									: 'border-primary bg-primary text-primary-foreground'
								: ''}"
						>
							{'ABCD'[i]}
						</span>
						<span class="font-serif sm:text-lg">{choice}</span>
						{#if selected && step >= 2}<Check
								class="ml-auto size-5 shrink-0 text-emerald-600"
							/>{/if}
					</div>
				{/each}
				<div class="mt-5 flex items-center justify-between border-t pt-4 text-sm font-medium">
					<span class="text-emerald-600 dark:text-emerald-400">{step >= 2 ? 'Correct!' : ''}</span>
					<span
						class="rounded-lg bg-primary px-4 py-2 text-primary-foreground {step === 0
							? 'opacity-50'
							: ''}"
					>
						{step >= 3 ? 'Next question' : 'Check answer'}
					</span>
				</div>
			</div>
		</article>
		<article
			class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8 lg:col-span-2"
		>
			<FeatureOverlay
				title="Graded quizzes"
				description="Pick a unit and set the number of questions. Get your score when you submit."
			/>
			<div class="my-auto space-y-3 rounded-xl border bg-card p-4 text-sm">
				<div class="flex justify-between gap-2 font-medium">
					<span>AP Biology</span><span class="text-muted-foreground">10 questions</span>
				</div>
				<div class="flex items-center justify-between gap-2 border-t pt-3">
					<span>Unit 3 · Cellular Energetics</span>
					<span
						class="shrink-0 rounded-lg bg-primary px-3 py-2 font-medium text-primary-foreground"
					>
						Start quiz
					</span>
				</div>
			</div>
		</article>
		<article
			class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8 lg:col-span-2"
		>
			{#if showTutor}
				<FeatureOverlay
					title="AI tutor"
					description="Ask a follow-up about the question you’re working on."
				/>
				<div class="my-auto space-y-4 rounded-xl border bg-card p-4 text-sm">
					<p class="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-muted px-3 py-2">
						Why does the membrane matter?
					</p>
					<div class="flex items-start gap-3">
						<p>
							It keeps protons concentrated inside the thylakoid. As they flow back through ATP
							synthase, the enzyme makes ATP.
						</p>
					</div>
				</div>
			{:else}
				<FeatureOverlay
					title="Mark for review"
					description="Flag tricky questions and come back to them before you turn in your quiz."
				/>
				<div class="my-auto rounded-xl border bg-card p-4 text-sm">
					<p class="flex items-center justify-between font-medium">
						Review answers <span class="text-muted-foreground">2 marked</span>
					</p>
					<div class="mt-4 grid grid-cols-5 gap-2">
						{#each [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] as number (number)}
							{const marked = $derived(number === 3 || number === 7)}
							<span
								class="relative grid h-8 place-items-center rounded-md border font-medium {marked
									? 'border-primary bg-primary/5 text-primary'
									: ''}"
							>
								{number}
								{#if marked}<Bookmark class="absolute -top-1 right-0 size-3" />{/if}
							</span>
						{/each}
					</div>
				</div>
			{/if}
		</article>
	</div>
</section>
<HomeSectionDivider />
<section
	aria-labelledby="understand-heading"
	class="mx-auto max-w-7xl px-5 py-20 sm:px-8 lg:px-10 lg:py-24"
>
	<SectionIntro
		id="understand-heading"
		descriptionClass="text-base leading-7 text-pretty text-muted-foreground sm:text-lg"
	>
		{#snippet title()}Understand why each answer works{/snippet}
		{#snippet description()}<p>See why you missed a question and where to focus next.</p>{/snippet}
	</SectionIntro>
	<div class="mt-8 grid gap-4 md:grid-cols-5 lg:gap-5">
		<article class="relative isolate rounded-2xl bg-muted/50 p-5 sm:p-8 md:col-span-3">
			<FeatureOverlay
				title="Answer explanations"
				description="Compare the right answer with the choice that caught you out."
			/>
			<div class="rounded-xl border bg-card p-5 pb-10 sm:mr-12">
				<p class="flex items-center gap-2 font-medium">
					<Check class="size-5 text-emerald-600" />Why B is correct
				</p>
				<p class="mt-3 font-serif leading-7">
					The thylakoid membrane holds the photosystems that capture light for the light-dependent
					reactions.
				</p>
			</div>
			<div class="relative -mt-5 ml-4 rounded-xl border bg-card p-5 sm:ml-12">
				<p class="font-medium">Why D is incorrect</p>
				<p class="mt-3 font-serif leading-7">
					The Calvin cycle takes place in the stroma, the fluid surrounding the thylakoids.
				</p>
			</div>
		</article>
		<article
			class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8 md:col-span-2"
		>
			<FeatureOverlay
				title="Unit mastery"
				description="Compare your scores across units to decide what to review."
			/>
			<div class="my-auto rounded-xl border bg-card p-5">
				<p class="font-medium">AP Biology</p>
				{#each units as unit (unit.name)}
					<div class="mt-4 flex justify-between gap-2 text-sm">
						<span>{unit.name}</span><span class="tabular-nums">{unit.score}%</span>
					</div>
					<div class="mt-1.5 h-1.5 rounded-full bg-muted">
						<div
							class="h-full rounded-full {unit.score < 70 ? 'bg-amber-500' : 'bg-primary'}"
							style:width={unit.score + '%'}
						></div>
					</div>
				{/each}
			</div>
		</article>
	</div>
</section>
