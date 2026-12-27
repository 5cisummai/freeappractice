<script lang="ts">
	import { authClient } from '#lib/auth/client.js';
	import { PRICES } from '#lib/billing/plans.js';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import PricingCards from '#lib/components/marketing/pricing-cards.svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import { toast } from 'svelte-sonner';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let busy = $state(false);

	async function checkout(period: 'monthly' | 'yearly') {
		if (busy || !data.canCheckout) return;
		busy = true;
		try {
			const result = await authClient.checkout({ slug: `super-${period}` });
			if (result.error) toast.error(result.error.message || 'Could not start checkout.');
		} catch {
			toast.error('Could not start checkout.');
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Billing | Free AP Practice</title></svelte:head>

<PageShell title="Billing">
	<PricingCards>
		{#snippet actions(paid)}
			{#if paid && data.plan === 'free'}
				<div class="mt-auto grid gap-2">
					{#if !data.canCheckout}
						<p class="text-center text-sm text-muted-foreground">
							Checkout is temporarily unavailable.
						</p>
					{/if}
					<div class="flex flex-wrap gap-2">
						{#each ['monthly', 'yearly'] as const as period (period)}
							<Button
								class="flex-1"
								variant={period === 'monthly' ? 'outline' : 'default'}
								disabled={!data.canCheckout || busy}
								onclick={() => checkout(period)}
							>
								${PRICES.super[period]}
								{period}
							</Button>
						{/each}
					</div>
				</div>
			{:else if paid === (data.plan === 'super')}
				<Button class="mt-auto" variant="outline" disabled>Current plan</Button>
			{/if}
		{/snippet}
	</PricingCards>
</PageShell>
