<script lang="ts">
	import { resolve } from '$app/paths';
	import ArrowRight from '@tabler/icons-svelte/icons/arrow-right';
	import Trophy from '@tabler/icons-svelte/icons/trophy-filled';
	import { colors } from '#lib/components/practice/live-colors.js';
	import FeatureOverlay from './feature-overlay.svelte';
	import SectionIntro from './section-intro.svelte';
	import { demoSequence } from './demo-sequence.js';

	const players = ['Maya', 'Sam', 'Alex', 'Jordan'];
	let joined = $state(4);
	const play = demoSequence((step) => (joined = step + 1));
</script>

<section
	id="live-quizzes"
	aria-labelledby="live-quizzes-heading"
	class="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:px-10 lg:py-24"
>
	<SectionIntro id="live-quizzes-heading">
		{#snippet title()}Practice together, in real time{/snippet}
		{#snippet description()}
			<p>
				Host a live AP quiz, share a room code, and compete with friends. Guests can join with just
				a nickname, no account required.
			</p>
		{/snippet}
		{#snippet actions()}
			<a
				class="inline-flex items-center gap-1.5 font-medium text-primary hover:underline"
				href={resolve('live')}
			>
				Join a live quiz <ArrowRight class="size-4" aria-hidden="true" />
			</a>
		{/snippet}
	</SectionIntro>

	<div class="mt-8 grid gap-4 md:grid-cols-2 lg:gap-5">
		<article
			{@attach play}
			class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8"
		>
			<FeatureOverlay
				title="One code for the whole group"
				description="Share your six-character code and watch friends join the lobby."
			/>
			<div aria-hidden="true" class="my-auto overflow-hidden rounded-2xl border bg-card text-sm">
				<div class="flex items-center justify-between gap-2 bg-primary/5 p-5 sm:p-6">
					<div>
						<p class="font-medium text-muted-foreground">Room code</p>
						<strong class="mt-1 block font-mono text-3xl tracking-widest text-primary sm:text-4xl">
							K7M4XP
						</strong>
					</div>
					<img
						src="/illustrations/target.png"
						alt=""
						loading="lazy"
						class="size-16 object-contain brightness-0 sm:size-24 dark:invert"
					/>
				</div>
				<div class="relative border-t-2 border-dashed border-primary/25 p-5 sm:p-6">
					<span class="absolute -top-3 -left-3 size-6 rounded-full bg-muted ring-1 ring-border"
					></span>
					<span class="absolute -top-3 -right-3 size-6 rounded-full bg-muted ring-1 ring-border"
					></span>
					<p class="font-display text-lg font-semibold tracking-tight">AP Biology</p>
					<div class="mt-2 flex flex-wrap items-center justify-between gap-2">
						<p class="text-muted-foreground">
							10 questions · {joined}
							{joined === 1 ? 'player' : 'players'}
						</p>
						<div class="flex -space-x-2">
							{#each players.slice(0, joined) as player, i (player)}
								<span
									class={[
										'grid size-8 place-items-center rounded-full font-semibold ring-2 ring-card motion-safe:animate-in motion-safe:zoom-in-75 motion-safe:duration-300',
										colors[i]
									]}
								>
									{player[0]}
								</span>
							{/each}
						</div>
					</div>
				</div>
			</div>
		</article>
		<article class="relative isolate flex flex-col rounded-2xl bg-muted/50 p-5 sm:p-8">
			<FeatureOverlay
				title="Final standings"
				description="Everyone answers the same questions. Compare scores after the last round."
			/>
			<div aria-hidden="true" class="my-auto rounded-xl border bg-card p-4 text-sm sm:p-5">
				<h3 class="mb-2 flex items-center gap-2 text-lg font-semibold tracking-tight">
					<Trophy class="size-5 text-amber-500" /> Final standings
				</h3>
				<ol class="divide-y">
					{#each players as player, i (player)}
						<li class={['flex items-center gap-3 py-2 last:pb-0', i === 1 && 'font-semibold']}>
							<span class="w-5 text-muted-foreground">{i + 1}</span>
							<span
								class={['grid size-8 place-items-center rounded-full font-semibold', colors[i]]}
							>
								{player[0]}
							</span>
							<span class="flex-1">{player}{i === 1 ? ' (you)' : ''}</span>
							<span class="tabular-nums">{10 - i} / 10</span>
						</li>
					{/each}
				</ol>
			</div>
		</article>
	</div>
</section>
