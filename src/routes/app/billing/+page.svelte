<script lang="ts">
	import { authClient } from '#lib/auth/client.js';
	import Ticket from '@tabler/icons-svelte/icons/ticket';
	import ArrowRight from '@tabler/icons-svelte/icons/arrow-right';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Item } from '#lib/components/ui/item/index.js';
	import PromoCodeForm from '#lib/components/app/promo-code-form.svelte';
	import { Card } from '#lib/components/ui/card/index.js';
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

{#snippet promoDialog()}
	<Dialog.Root>
		<Dialog.Trigger>
			{#snippet child({ props })}
				{#if data.supporterCodeOnly}
					<Button {...props} class="w-full">Redeem a code</Button>
				{:else}
					<Item {...props} variant="muted" class="font-medium">
						<Ticket class="size-5 shrink-0 text-primary" aria-hidden="true" />
						{data.polarAvailable ? 'Or enter a promo code' : 'Enter a promo code'}
						<ArrowRight class="ml-auto size-4 shrink-0" aria-hidden="true" />
					</Item>
				{/if}
			{/snippet}
		</Dialog.Trigger>
		<Dialog.Content class="gap-5 rounded-2xl font-display sm:max-w-[400px]">
			<div class="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
				<Ticket class="size-6" aria-hidden="true" />
			</div>
			<Dialog.Header class="gap-1.5 text-left">
				<Dialog.Title class="text-xl font-semibold tracking-tight">
					Redeem a promo code
				</Dialog.Title>
				<Dialog.Description>
					Enter your code to unlock six months of Supporter access. No payment required.
				</Dialog.Description>
			</Dialog.Header>
			<PromoCodeForm />
		</Dialog.Content>
	</Dialog.Root>
{/snippet}

<PageShell title="Billing">
	{#if !data.supporterCodeOnly && !data.polarAvailable && data.plan === 'free'}
		<Card class="mx-auto max-w-lg gap-5 rounded-2xl p-6 shadow-none sm:p-8">
			<div class="space-y-2">
				<h2 class="font-display text-xl font-semibold">Supporter pricing is coming soon</h2>
				<p class="text-sm leading-relaxed text-muted-foreground">
					We’re still working on pricing. In the meantime, you can keep practicing for free or
					redeem a promo code for six months of Supporter access.
				</p>
			</div>
			{@render promoDialog()}
		</Card>
	{:else}
		<PricingCards {busy}>
			{#snippet actions(paid, period)}
				{#if paid && data.plan === 'free' && data.supporterCodeOnly}
					{@render promoDialog()}
				{:else if paid && data.plan === 'free'}
					<div class="grid gap-2">
						{#if !data.canCheckout}
							<p class="text-center text-sm text-muted-foreground">
								Checkout is temporarily unavailable.
							</p>
						{/if}
						<Button
							class="w-full"
							disabled={!data.canCheckout || busy}
							onclick={() => checkout(period)}
						>
							{busy ? 'Opening checkout…' : 'Become a supporter'}
						</Button>
					</div>
				{:else if paid === (data.plan === 'super')}
					<Button class="w-full" variant="outline" disabled>Current plan</Button>
				{:else}
					<p class="flex h-9 items-center justify-center text-sm text-muted-foreground">
						Included in your plan
					</p>
				{/if}
			{/snippet}
			{#snippet afterCards()}
				{#if data.plan === 'free' && !data.supporterCodeOnly}
					{@render promoDialog()}
				{/if}
			{/snippet}
		</PricingCards>
	{/if}
</PageShell>
