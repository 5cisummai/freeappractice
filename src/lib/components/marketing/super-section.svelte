<script lang="ts">
	import FeatureOverlay from './feature-overlay.svelte';
	import SectionIntro from './section-intro.svelte';
	import PipIcon from '#lib/components/agent/pip-icon.svelte';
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
		{#snippet title()}Meet Pip, your AP coach{/snippet}
		{#snippet description()}<p>
				Turn your practice history into a plan for the time you have.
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
				description="Tell Pip how much time you have to get a short list of tasks."
			/>
			<div class="mx-auto w-full max-w-2xl rounded-xl border bg-card p-4 sm:p-8">
				<p class="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-muted px-4 py-3">
					I have 20 minutes before class. What should I review?
				</p>
				<div class="mt-6 flex items-center gap-2 font-semibold">
					<PipIcon class="size-7!" /> Pip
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
						<Calendar class="size-5 text-primary" />Today’s plan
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
				title="Guided review"
				description="Talk through a concept with Pip and try explaining it in your own words."
			/>
			<div class="my-auto space-y-4 rounded-xl border bg-card p-4 text-sm sm:p-5">
				<div class="flex items-start gap-3">
					<PipIcon class="size-6! shrink-0" />
					<p>What do the light reactions supply to the Calvin cycle?</p>
				</div>
				<p class="ml-auto w-fit rounded-2xl rounded-br-sm bg-muted px-4 py-2">ATP and NADPH?</p>
				<div class="flex items-start gap-3">
					<PipIcon class="size-6! shrink-0" />
					<p>Exactly. Which one supplies energy, and which one carries electrons?</p>
				</div>
			</div>
		</article>
		<article
			class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8 md:col-span-2"
		>
			<FeatureOverlay
				title="Adapts to how you learn"
				description="Ask Pip for an analogy, a simpler explanation, or a walkthrough one step at a time."
			/>
			<div class="my-auto space-y-4 rounded-xl border bg-card p-4 text-sm sm:p-5">
				<p class="ml-auto w-fit max-w-[90%] rounded-2xl rounded-br-sm bg-muted px-4 py-2">
					Can you explain ATP synthase with an analogy?
				</p>
				<div class="flex items-start gap-3">
					<PipIcon class="size-6! shrink-0" />
					<p>
						Picture a dam. Water flowing through a turbine spins it to generate electricity. Inside
						a chloroplast, protons flow through ATP synthase and spin it to make ATP.
					</p>
				</div>
			</div>
		</article>
	</div>
</section>
