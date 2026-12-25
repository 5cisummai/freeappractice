<script lang="ts">
	import { MediaQuery } from 'svelte/reactivity';
	import SectionIntro from '#lib/components/marketing/section-intro.svelte';

	const stories = [
		{
			name: 'Jake B.',
			year: 'Sophomore',
			course: 'AP World History',
			quote:
				'I used this all year to ACE my AP World class with Sensei H. The explanations helped me walk into class knowing the best.',
			initials: 'JB',
			score: 4,
			avatarClass: 'bg-sky-200 text-sky-900 dark:bg-sky-900 dark:text-sky-100'
		},
		{
			name: 'Kristian K.',
			year: 'Freshman',
			course: 'AP Biology',
			quote:
				'Generating questions by unit made it easy to drill weak topics before tests. Way better than flipping through random PDFs. One day or day one.',
			initials: 'KK',
			score: 5,
			avatarClass: 'bg-amber-200 text-amber-900 dark:bg-amber-900 dark:text-amber-100'
		},
		{
			name: 'Sai Tej C.',
			year: 'Freshman',
			course: 'AP Human Geography',
			quote:
				'AP Practice is the reason I got a 5 in my AP P.E. class. Hardest AP class OAT (and Human Geo).',
			initials: 'STC',
			score: 5,
			avatarClass: 'bg-emerald-200 text-emerald-900 dark:bg-emerald-900 dark:text-emerald-100'
		},
		{
			name: 'Rohan K.',
			year: 'Freshman',
			course: 'AP Biology',
			quote: 'Finally answered all of my questions.',
			initials: 'RK',
			score: 5,
			avatarClass: 'bg-cyan-200 text-cyan-900 dark:bg-cyan-900 dark:text-cyan-100'
		},
		{
			name: 'Matijs S.',
			year: 'Senior',
			course: 'AP Calculus BC',
			quote:
				'I was deciding between two APs and used this to sample both subjects. It made choosing my schedule way less stressful.',
			initials: 'MS',
			score: 5,
			avatarClass: 'bg-rose-200 text-rose-900 dark:bg-rose-900 dark:text-rose-100'
		},
		{
			name: 'Zarian R.',
			year: 'Senior',
			course: 'AP Physics C',
			quote:
				'No signup, no paywall—just open the site and practice. That low friction is exactly what I needed during a busy semester of AP Physics C.',
			initials: 'ZR',
			score: 5,
			avatarClass: 'bg-violet-200 text-violet-900 dark:bg-violet-900 dark:text-violet-100'
		}
	];

	const PAGE_SIZE = 6;
	const pages = Array.from({ length: Math.ceil(stories.length / PAGE_SIZE) }, (_, index) =>
		stories.slice(index * PAGE_SIZE, (index + 1) * PAGE_SIZE)
	);
	// The first page is repeated at the end so the loop always slides forward.
	const slides = pages.length > 1 ? [...pages, pages[0]] : pages;

	const reducedMotion = new MediaQuery('(prefers-reduced-motion: reduce)');
	let current = $state(0);
	let animate = $state(true);
	let paused = $state(false);

	$effect(() => {
		if (pages.length < 2 || paused || reducedMotion.current) return;
		const interval = setInterval(() => {
			animate = true;
			current += 1;
		}, 7000);
		return () => clearInterval(interval);
	});

	function resetAfterLoop(event: TransitionEvent) {
		if (event.target !== event.currentTarget || current < pages.length) return;
		animate = false;
		current = 0;
	}
</script>

<section class="mx-auto w-full max-w-7xl space-y-6" aria-labelledby="aspiring-students-heading">
	<SectionIntro id="aspiring-students-heading">
		{#snippet title()}
			Used by students <span
				class="underline decoration-primary/70 decoration-2 underline-offset-4"
			>
				earning 5s
			</span>
		{/snippet}
	</SectionIntro>

	<div
		class="overflow-hidden"
		role="group"
		aria-roledescription="carousel"
		onmouseenter={() => (paused = true)}
		onmouseleave={() => (paused = false)}
		onfocusin={() => (paused = true)}
		onfocusout={() => (paused = false)}
	>
		<div
			class="flex items-start {animate ? 'transition-transform duration-1000 ease-in-out' : ''}"
			style:transform="translateX(-{current * 100}%)"
			ontransitionend={resetAfterLoop}
		>
			{#each slides as page, index (index)}
				<div
					class="grid w-full shrink-0 gap-4 sm:grid-cols-2 lg:grid-cols-3 lg:gap-6"
					inert={index !== current}
					aria-hidden={index !== current}
				>
					{#each page as story (story.name)}
						<figure class="flex flex-col gap-5 rounded-2xl bg-muted/60 p-6 lg:p-8">
							<h3 class="font-display text-xl font-semibold tracking-tight">{story.course}</h3>
							<blockquote class="flex-1 leading-6 text-muted-foreground">
								“{story.quote}”
							</blockquote>
							<figcaption class="flex items-center gap-3">
								<span
									aria-hidden="true"
									class="grid size-11 shrink-0 place-items-center rounded-full text-sm font-semibold {story.avatarClass}"
								>
									{story.initials}
								</span>
								<div>
									<p class="font-medium">{story.name}</p>
									<p class="text-sm text-muted-foreground">
										{story.year} · AP score {story.score}
									</p>
								</div>
							</figcaption>
						</figure>
					{/each}
				</div>
			{/each}
		</div>
	</div>
</section>
