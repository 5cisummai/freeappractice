<script lang="ts">
	import { resolve } from '$app/paths';
	import Check from '@tabler/icons-svelte/icons/check';
	import { planLimit, PRICES } from '#lib/billing/plans.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card } from '#lib/components/ui/card/index.js';
	import SectionIntro from './section-intro.svelte';

	const plans = [
		{
			name: 'Free',
			image: '/illustrations/books.png',
			price: '$0',
			period: 'forever',
			note: 'Start without an account.',
			features: [
				'Unlimited practice across 20+ AP subjects',
				'Instant answer explanations',
				'Graded quizzes by unit'
			]
		},
		{
			name: 'Super',
			image: '/illustrations/lightbulb.png',
			price: `$${PRICES.super.monthly}`,
			period: 'per month',
			note: `Or $${PRICES.super.yearly} per year`,
			features: [
				'Everything in Free',
				'Personalized study plans and lessons',
				`Dickie with memory and ${planLimit('super', 'monthlyCredits')} credits per month`
			]
		},
		{
			name: 'Supporter',
			image: '/illustrations/target.png',
			price: `$${PRICES.supporter.monthly}`,
			period: 'per month',
			note: `Or $${PRICES.supporter.yearly} per year`,
			features: [
				'All Super features and the same credits',
				'Supporter badge for your profile',
				'Your extra contribution helps keep AP practice free'
			]
		}
	];
</script>

<section
	id="pricing"
	aria-labelledby="pricing-heading"
	class="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:px-10 lg:py-24"
>
	<SectionIntro id="pricing-heading">
		{#snippet title()}Pricing{/snippet}
		{#snippet description()}
			Practice for free, or add Super for a study plan built around your AP classes.
		{/snippet}
	</SectionIntro>
	<div class="mt-8 grid gap-4 lg:grid-cols-3 lg:gap-5">
		{#each plans as plan (plan.name)}
			{@const paid = plan.name !== 'Free'}
			<Card
				class="relative isolate rounded-2xl p-5 shadow-none sm:p-8 {plan.name === 'Super' ? 'ring-primary/40' : ''}"
			>
				{#if plan.name === 'Super'}
					<div
						aria-hidden="true"
						class="absolute inset-0 -z-10 bg-[url('/hero-bg.webp')] bg-cover bg-bottom opacity-25 dark:bg-[url('/hero-bg-dark.webp')]"
					></div>
				{/if}
				<div>
					<img
						src={plan.image}
						alt=""
						loading="lazy"
						class="float-right size-20 object-contain xl:size-24"
					/>
					<h3 class="text-xl font-semibold tracking-tight">{plan.name}</h3>
					<p class="mt-3 flex flex-wrap items-baseline gap-2">
						<span class="font-display text-4xl tracking-tight sm:text-5xl">{plan.price}</span>
						<span class="text-muted-foreground">{plan.period}</span>
					</p>
					<p class="mt-2 text-muted-foreground">{plan.note}</p>
				</div>
				<ul class="space-y-3 border-t pt-6 text-base">
					{#each plan.features as feature (feature)}
						<li class="flex gap-3">
							<Check aria-hidden="true" class="mt-0.5 size-5 shrink-0 text-primary" />
							{feature}
						</li>
					{/each}
				</ul>
				<Button
					class="mt-auto w-full"
					size="lg"
					variant={plan.name === 'Super' ? 'default' : 'outline'}
					href={paid ? `${resolve('app')}?settings=plan` : '#practice'}
				>
					{paid ? `Sign in for ${plan.name}` : 'Practice for free'}
				</Button>
			</Card>
		{/each}
	</div>
</section>
