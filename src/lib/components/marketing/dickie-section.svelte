<script lang="ts">
	import FeatureOverlay from './feature-overlay.svelte';
	import SectionIntro from './section-intro.svelte';
	import DickieIcon from '@tabler/icons-svelte/icons/ghost-2-filled';
	import Calendar from '@tabler/icons-svelte/icons/calendar-event';
	import { demoSequence } from './demo-sequence.js';

	let step = $state(3);
	const play = demoSequence((value) => (step = value));
	const tasks = [
		['Review the light reactions', '5 min'],
		['Try five photosynthesis questions', '10 min'],
		['Explain each missed answer', '5 min']
	];
</script>

<section id="super" class="mx-auto max-w-7xl scroll-mt-24" aria-labelledby="super-section-heading">
	<SectionIntro
		id="super-section-heading"
		descriptionClass="text-base leading-7 text-pretty text-muted-foreground sm:text-lg"
	>
		{#snippet title()}Meet Dickie, your AI study partner{/snippet}
		{#snippet description()}<p>
				Pick up where you left off. Dickie uses your practice results to suggest what to review
				next.
			</p>{/snippet}
	</SectionIntro>
	<div class="mt-8 grid gap-4 md:grid-cols-5 lg:gap-5">
		<article
			{@attach play}
			class="relative isolate flex flex-col justify-center overflow-hidden rounded-2xl bg-muted/50 p-5 sm:p-8 md:col-span-3 md:row-span-2"
		>
			<div
				class="absolute inset-0 -z-10 bg-[url('/hero-bg.webp')] bg-cover bg-bottom opacity-25 dark:bg-[url('/hero-bg-dark.webp')]"
				aria-hidden="true"
			></div>
			<FeatureOverlay
				title="Personal study plans"
				description="Tell Dickie how much time you have. Review the suggested tasks before adding them to your plan."
			/>
			<div class="mx-auto w-full max-w-2xl rounded-xl border bg-card p-4 sm:p-8">
				<p
					class="ml-auto w-fit max-w-[90%] rounded-[1.25rem] bg-primary px-4 py-3 text-primary-foreground"
				>
					I have 20 minutes before class. What should I review?
				</p>
				<div class="mt-6 flex items-center gap-2 font-semibold">
					<DickieIcon class="size-7 text-primary" /> Dickie
				</div>
				<p
					class="mt-2 leading-7 motion-safe:transition-opacity motion-safe:duration-500 {step < 1
						? 'opacity-0'
						: ''}"
				>
					Let’s focus on Cellular Energetics. You scored 60% there, and photosynthesis is a good
					place to start.
				</p>
				<div
					class="mt-5 rounded-xl border motion-safe:transition-all motion-safe:duration-500 {step <
					2
						? 'translate-y-2 opacity-0'
						: ''}"
				>
					<div
						class="flex items-center gap-2 rounded-t-xl bg-muted/60 px-4 py-3 text-sm font-medium"
					>
						<Calendar class="size-5 text-primary" />Add to your study plan?
						<span class="ml-auto text-muted-foreground">20 min</span>
					</div>
					<ul
						class="divide-y px-4 motion-safe:transition-opacity motion-safe:duration-500 {step < 3
							? 'opacity-0'
							: ''}"
					>
						{#each tasks as [task, duration] (task)}
							<li class="flex items-center gap-3 py-3 text-sm sm:text-base">
								<span class="size-4 shrink-0 rounded-full border border-muted-foreground/50"
								></span>{task}<span class="ml-auto shrink-0 text-sm text-muted-foreground"
									>{duration}</span
								>
							</li>
						{/each}
					</ul>
				</div>
			</div>
		</article>
		<article
			class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8 md:col-span-2"
		>
			<FeatureOverlay
				title="Make a lesson with Dickie"
				description="Ask for a short lesson on a tricky topic. Come back to it later to check your understanding."
			/>
			<div class="my-auto space-y-4 rounded-xl border bg-card p-4 text-sm sm:p-5">
				<p class="ml-auto w-fit rounded-[1.25rem] bg-primary px-4 py-2 text-primary-foreground">
					Make me a lesson on the Calvin cycle.
				</p>
				<div class="flex items-center gap-2 font-semibold">
					<DickieIcon class="size-6 shrink-0 text-primary" />
					How plants turn carbon dioxide into sugar
				</div>
				<ol class="divide-y rounded-xl border px-4">
					{#each ['Carbon fixation', 'The roles of ATP and NADPH', 'Check your understanding'] as topic, i (topic)}
						<li class="flex items-center gap-3 py-2">
							<span class="font-medium text-primary">{i + 1}</span>{topic}
						</li>
					{/each}
				</ol>
			</div>
		</article>
		<article
			class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8 md:col-span-2"
		>
			<FeatureOverlay
				title="Adapts to how you learn"
				description="Ask Dickie for an analogy, a simpler explanation, or a walkthrough one step at a time."
			/>
			<div class="my-auto space-y-4 rounded-xl border bg-card p-4 text-sm sm:p-5">
				<p
					class="ml-auto w-fit max-w-[90%] rounded-[1.25rem] bg-primary px-4 py-2 text-primary-foreground"
				>
					Can you explain ATP synthase with an analogy?
				</p>
				<div class="flex items-start gap-3">
					<DickieIcon class="size-6 shrink-0 text-primary" />
					<p>
						Picture a dam. Water flowing through a turbine spins it to generate electricity. Inside
						a chloroplast, protons flow through ATP synthase and spin it to make ATP.
					</p>
				</div>
			</div>
		</article>
	</div>
</section>
