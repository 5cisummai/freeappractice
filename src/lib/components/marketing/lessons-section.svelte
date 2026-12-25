<script lang="ts">
	import Check from '@tabler/icons-svelte/icons/check';
	import FeatureOverlay from './feature-overlay.svelte';
	import SectionIntro from './section-intro.svelte';
	import { demoSequence } from './demo-sequence.js';

	let step = $state(3);
	const play = demoSequence((value) => (step = value));
	const steps = ['Find the command verb', 'Read a sample response', 'Check your understanding'];
	const answers = ['Describe what happened', 'Give a reason why it happened'];
</script>

<section
	id="lessons"
	aria-labelledby="lessons-heading"
	class="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:px-10 lg:py-24"
>
	<SectionIntro id="lessons-heading">
		{#snippet title()}Short lessons on AP exam skills{/snippet}
		{#snippet description()}
			<p>
				Learn how to read a free-response prompt, review a sample answer, and check your
				understanding.
			</p>
		{/snippet}
	</SectionIntro>

	<div class="mt-8 grid gap-4 md:grid-cols-2 lg:gap-5">
		<article class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8">
			<FeatureOverlay
				title="Step-by-step lessons"
				description="See how the words in a prompt tell you what to include in your answer."
			/>
			<div class="my-auto rounded-xl border bg-card p-4 text-sm sm:p-5">
				<p class="font-medium text-muted-foreground">Exam technique · 2 of 3 steps complete</p>
				<h3 class="mt-1 text-lg font-semibold tracking-tight">
					How to answer an “explain” question
				</h3>
				<ol class="mt-3 divide-y border-t">
					{#each steps as label, i (label)}
						<li class="flex items-center gap-3 pt-3 not-last:pb-3">
							{#if i < 2}
								<span
									class="grid size-5 place-items-center rounded-full bg-primary/10 text-primary"
								>
									<Check class="size-3.5" aria-hidden="true" />
								</span>
							{:else}
								<span class="size-5 rounded-full border-2 border-primary" aria-hidden="true"></span>
							{/if}
							{label}
						</li>
					{/each}
				</ol>
			</div>
		</article>
		<article
			{@attach play}
			class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8"
		>
			<FeatureOverlay
				title="Quick knowledge checks"
				description="Try a question during the lesson and see why the correct answer works."
			/>
			<div class="my-auto rounded-xl border bg-card p-4 text-sm sm:p-5">
				<p class="font-medium text-muted-foreground">Check your understanding · Step 3 of 3</p>
				<h3 class="mt-1 mb-3 text-lg font-semibold tracking-tight">
					What does “explain” ask you to do?
				</h3>
				{#each answers as answer, i (answer)}
					{const selected = $derived(i === 1 && step > 0)}
					<div
						class="mt-2 flex items-center gap-3 rounded-lg border p-2.5 motion-safe:transition-colors {selected
							? step >= 2
								? 'border-emerald-500 bg-emerald-500/10'
								: 'border-primary bg-primary/5'
							: 'border-border'}"
					>
						<span class="grid size-6 shrink-0 place-items-center rounded-full border font-medium">
							{'AB'[i]}
						</span>
						{answer}
						{#if selected && step >= 2}
							<Check class="ml-auto size-5 shrink-0 text-emerald-600" aria-hidden="true" />
						{/if}
					</div>
				{/each}
				<p
					class="mt-3 text-emerald-700 motion-safe:transition-opacity dark:text-emerald-400 {step <
					3
						? 'opacity-0'
						: ''}"
				>
					Correct! An explanation connects a cause to its effect.
				</p>
			</div>
		</article>
	</div>
</section>
