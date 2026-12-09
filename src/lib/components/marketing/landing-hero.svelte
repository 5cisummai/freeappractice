<script lang="ts">
	import type { Snippet } from 'svelte';
	import HalftoneBackground from '#lib/components/marketing/halftone-background.svelte';
	import { heroSnow } from '#lib/components/marketing/hero-snow.js';

	let { children }: { children?: Snippet } = $props();
</script>

{#snippet christmasTree()}
	<svg viewBox="0 0 160 220" fill="none" class="block w-full" aria-hidden="true">
		<ellipse cx="80" cy="205" rx="72" ry="12" fill="#fff" />
		<path d="M72 172h16v33H72z" fill="#79513a" />
		<path d="M80 76 9 187h142z" fill="#154e39" />
		<path d="M80 49 23 146h114z" fill="#206349" />
		<path d="M80 22 39 105h82z" fill="#2b7955" />
		<path d="m80 4 4 9 10 1-7 7 2 10-9-5-9 5 2-10-7-7 10-1z" fill="#eab549" />
		<path
			d="M55 77q25 22 51 9m-71 38q44 28 87 5M21 167q60 29 117 1"
			stroke="#f2cb75"
			stroke-width="2"
		/>
		<g stroke="#fff6d8" stroke-width="1.5">
			<circle cx="61" cy="82" r="4" fill="#e54d58" />
			<circle cx="83" cy="89" r="4" fill="#ffda77" />
			<circle cx="102" cy="87" r="4" fill="#e54d58" />
			<circle cx="44" cy="130" r="4" fill="#ffda77" />
			<circle cx="74" cy="140" r="4" fill="#e54d58" />
			<circle cx="108" cy="135" r="4" fill="#ffda77" />
			<circle cx="32" cy="172" r="4" fill="#e54d58" />
			<circle cx="62" cy="180" r="4" fill="#ffda77" />
			<circle cx="98" cy="180" r="4" fill="#e54d58" />
			<circle cx="130" cy="171" r="4" fill="#ffda77" />
		</g>
	</svg>
{/snippet}

<section
	id="hero"
	class="relative isolate z-0 -mt-14 flex min-h-svh flex-col items-center overflow-hidden bg-background px-5 pt-32 pb-20 sm:px-8 sm:pt-40 sm:pb-28 lg:px-10 lg:pt-44 lg:pb-32"
>
	<div class="pointer-events-none absolute inset-0 z-0 christmas:hidden" aria-hidden="true">
		<HalftoneBackground />
	</div>
	<canvas
		use:heroSnow
		class="pointer-events-none absolute inset-0 z-20 hidden size-full christmas:motion-safe:block"
		aria-hidden="true"
	></canvas>

	<div
		class="pointer-events-none absolute inset-0 z-1 bg-linear-to-b from-background/65 via-background/25 to-background/15"
		aria-hidden="true"
	></div>

	<div class="relative z-10 flex w-full max-w-5xl flex-col items-center">
		<div class="flex max-w-3xl flex-col items-center space-y-6 text-center">
			<h1
				class="font-display text-[2.15rem] leading-[1.15] font-medium tracking-tight text-balance text-foreground sm:text-5xl lg:text-[3.5rem]"
			>
				Practice AP Exams
				<span class="relative inline-block px-1 christmas:text-[#206349]">
					Free.<svg
						class="pointer-events-none absolute -bottom-1 left-0 h-3 w-full text-primary"
						viewBox="0 0 88 10"
						fill="none"
						aria-hidden="true"
					>
						<path
							d="M2 7.4C20 3.8 37 2.1 50 4.2C63 6.3 74 6.9 86 5.8"
							stroke="currentColor"
							stroke-width="2.6"
							stroke-linecap="round"
						></path>
					</svg>
				</span>
				Two Clicks. No Signup.
			</h1>

			<p
				class="max-w-xl text-base leading-7 text-balance text-muted-foreground sm:text-lg sm:leading-8"
			>
				Unlimited exam-style questions with personalized feedback across 20+ AP® subjects.
			</p>
		</div>

		{#if children}
			<div
				data-snow-surface
				class="relative mt-16 w-full sm:mt-20 christmas:rounded-xl christmas:ring-2 christmas:ring-[#2b7955]/30"
			>
				<div
					class="pointer-events-none absolute right-3 bottom-full hidden w-12 sm:w-20 xl:top-4 xl:right-auto xl:bottom-auto xl:-left-28 xl:w-24 christmas:block"
					aria-hidden="true"
				>
					{@render christmasTree()}
				</div>
				{@render children()}
			</div>
		{/if}
	</div>

	<div
		class="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-32 bg-linear-to-b from-transparent via-background/60 to-background sm:h-40"
		aria-hidden="true"
	></div>
</section>
