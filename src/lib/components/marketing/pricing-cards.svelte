<script lang="ts">
	import { resolve } from '$app/paths';
	import { building } from '$app/env';
	import { page } from '$app/state';
	import Check from '@tabler/icons-svelte/icons/check';
	import Heart from '@tabler/icons-svelte/icons/heart-filled';
	import { planLimit, PRICES } from '#lib/billing/plans.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Card } from '#lib/components/ui/card/index.js';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import type { Snippet } from 'svelte';

	type Period = keyof typeof PRICES.super;
	let {
		actions,
		afterCards,
		busy = false
	}: { actions?: Snippet<[boolean, Period]>; afterCards?: Snippet; busy?: boolean } = $props();
	let period = $derived<Period>(
		!building && page.url.searchParams.get('period') === 'yearly' ? 'yearly' : 'monthly'
	);
	const codeOnly = $derived(page.data.supporterCodeOnly);
	const { monthly, yearly } = PRICES.super;
	const savings = Math.round((1 - yearly / (monthly * 12)) * 100);
	const plans = [
		{
			name: 'Free',
			description: 'Everything you need to practice.',
			features: [
				'Unlimited AP practice',
				'20+ AP subjects',
				'Instant answer explanations',
				'Graded quizzes by unit'
			]
		},
		{
			name: 'Supporter',
			description: 'Study smarter. Support our mission.',
			features: [
				'Personalized lessons',
				'Dickie with memory',
				`${planLimit('super', 'monthlyCredits')} monthly AI credits`,
				'Supporter profile badge'
			]
		}
	];
</script>

<Tabs.Root
	bind:value={period}
	class="mx-auto w-full max-w-[400px] gap-5 font-display md:max-w-[820px]"
>
	<Tabs.List aria-label="Billing frequency" class="mx-auto">
		<Tabs.Trigger value="monthly" disabled={busy} class="px-4">Monthly</Tabs.Trigger>
		<Tabs.Trigger value="yearly" disabled={busy} class="px-4">
			Yearly {#if !codeOnly}<span class="text-xs text-primary">Save {savings}%</span>{/if}
		</Tabs.Trigger>
	</Tabs.List>
	<Tabs.Content value={period} class="grid gap-4 md:grid-cols-2 md:gap-5">
		{#each plans as plan (plan.name)}
			{const paid = $derived(plan.name === 'Supporter')}
			<Card
				class="relative isolate gap-5 rounded-2xl p-7 shadow-none {paid ? 'ring-blue-400/60' : ''}"
			>
				{#if paid}
					<div
						aria-hidden="true"
						class="absolute inset-x-0 top-0 -z-10 h-44 bg-[radial-gradient(ellipse_at_top_right,rgba(196,181,253,0.26),transparent_55%),linear-gradient(to_bottom,rgba(96,165,250,0.12),transparent)]"
					></div>
				{/if}
				<div>
					<h3 class="flex items-center gap-2 text-xl font-semibold tracking-tight">
						{plan.name}
						{#if paid}<Heart aria-hidden="true" class="size-4 text-primary" />{/if}
					</h3>
					<p class="mt-1 text-sm text-muted-foreground">{plan.description}</p>
				</div>
				<div class="grid" aria-live={paid ? 'polite' : undefined} aria-atomic="true">
					{#each paid ? ['monthly', 'yearly'] : ['free'] as rate (rate)}
						{const active = $derived(!paid || rate === period)}
						<div
							aria-hidden={!active}
							class={[
								'col-start-1 row-start-1 transition-[opacity,translate] ease-out motion-reduce:transition-none',
								active
									? 'translate-y-0 opacity-100 delay-75 duration-200 motion-reduce:delay-0'
									: 'pointer-events-none select-none opacity-0 duration-150',
								!active && (rate === 'monthly' ? '-translate-y-2' : 'translate-y-2')
							]}
						>
							{#if paid && codeOnly}
								<p class="flex items-baseline gap-2 text-muted-foreground">
									<s class="text-5xl font-medium tracking-tight decoration-2">
										${rate === 'yearly' ? yearly : monthly}
									</s>
									<span class="text-sm">/ {rate === 'yearly' ? 'year' : 'month'}</span>
								</p>
								<p class="mt-1 text-xs text-muted-foreground">Available by code only</p>
							{:else}
								<p class="flex items-baseline gap-2">
									<span class="text-5xl font-medium tracking-tight">
										${paid ? (rate === 'yearly' ? (yearly / 12).toFixed(2) : monthly) : 0}
									</span>
									<span class="text-sm text-muted-foreground">{paid ? '/ month' : 'forever'}</span>
								</p>
								<p class="mt-1 text-xs text-muted-foreground">
									{paid
										? rate === 'yearly'
											? `$${yearly} billed annually`
											: 'Billed monthly'
										: 'No payment required'}
								</p>
							{/if}
						</div>
					{/each}
				</div>
				{#if actions}
					{@render actions(paid, period)}
				{:else if paid && codeOnly}
					<Button
						class="w-full"
						href="mailto:support@freeappractice.org?subject=Supporter%20code%20request"
					>
						Request a code
					</Button>
				{:else}
					<Button
						class="w-full"
						variant={paid ? 'default' : 'outline'}
						href={paid ? `${resolve('app/billing')}?period=${period}` : `${resolve('/')}#practice`}
					>
						{paid ? 'Become a supporter' : 'Practice for free'}
					</Button>
				{/if}
				<div class="border-t pt-5">
					<h4 class="mb-3.5 font-semibold">
						{paid ? 'Everything in Free, plus' : 'What’s included'}
					</h4>
					<ul class="space-y-3.5">
						{#each plan.features as feature (feature)}
							<li class="flex items-start gap-2.5 text-sm">
								<Check aria-hidden="true" class="mt-0.5 size-4 shrink-0 text-primary" />
								{feature}
							</li>
						{/each}
					</ul>
				</div>
			</Card>
		{/each}
	</Tabs.Content>
	{@render afterCards?.()}
	<p class="text-center text-sm text-muted-foreground">
		Your support helps keep AP practice free for everyone.
	</p>
</Tabs.Root>
