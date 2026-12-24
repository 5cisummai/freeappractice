<script lang="ts">
	import Lock from '@tabler/icons-svelte/icons/lock';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import { authClient } from '#lib/auth/client.js';
	import { Button } from '#lib/components/ui/button/index.js';

	let { feature }: { feature: 'dickie' | 'plan' | 'lessons' | 'memory' } = $props();

	const superOffer = $derived(page.data.superOffer);
	let checkoutBusy = $state(false);

	async function handleCheckout() {
		if (checkoutBusy) return;
		checkoutBusy = true;
		try {
			await authClient.checkout({ slug: 'super-monthly' });
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not start checkout.');
		} finally {
			checkoutBusy = false;
		}
	}
	const previews = {
		dickie: {
			image: '/illustrations/lightbulb.png',
			title: 'Dickie is part of Supporter',
			description:
				'Ask Dickie to explain a tricky concept or help you decide what to practice next.'
		},
		plan: {
			image: '/illustrations/notebook.png',
			title: 'Study plans are part of Supporter',
			description:
				'Get a weekly schedule of practice questions and review sessions for your AP courses.'
		},
		memory: {
			image: '/illustrations/notebook.png',
			title: 'Dickie memory is part of Supporter',
			description: 'Review the preferences and concepts Dickie remembers between study sessions.'
		},
		lessons: {
			image: '/illustrations/books.png',
			title: 'Lessons from Dickie are part of Supporter',
			description:
				'Ask Dickie for a short lesson on a topic you find tricky, then come back here to review it.'
		}
	};
</script>

<div class="relative mx-auto w-full max-w-3xl shrink-0 overflow-hidden px-4 py-10 text-center">
	<div
		aria-hidden="true"
		class="pointer-events-none absolute inset-4 {feature === 'lessons'
			? 'grid grid-cols-2 gap-4'
			: 'flex flex-col justify-between'} mask-[linear-gradient(to_bottom,transparent,black_18%,black_82%,transparent)]"
	>
		{#each [0, 1, 2, 3] as row (row)}
			{#if feature === 'lessons'}
				<div class="flex flex-col gap-3 rounded-xl border p-5">
					<span class="size-10 rounded-xl bg-muted-foreground/20"></span>
					<span class="h-3 w-4/5 rounded-full bg-muted"></span>
					<span class="h-2 w-1/2 rounded-full bg-muted"></span>
					<div class="mt-auto h-2 rounded-full bg-muted">
						<div class="h-full w-1/3 rounded-full bg-muted-foreground/20"></div>
					</div>
				</div>
			{:else if feature === 'dickie' && row % 2 === 0}
				<div class="flex h-12 w-2/5 items-center self-end rounded-3xl bg-muted px-5">
					<span class="h-2.5 w-4/5 rounded-full bg-muted-foreground/20"></span>
				</div>
			{:else}
				<div
					class="flex items-center gap-3 {feature !== 'dickie'
						? 'rounded-xl border bg-muted/40 p-4'
						: ''}"
				>
					<span
						class="size-8 shrink-0 bg-muted-foreground/20 {feature === 'dickie'
							? 'rounded-full'
							: 'rounded-lg'}"
					></span>
					<div class="flex-1 space-y-2">
						<div class="h-3 w-4/5 rounded-full bg-muted"></div>
						<div class="h-2 w-1/2 rounded-full bg-muted"></div>
					</div>
					{#if feature === 'plan'}
						<span class="h-6 w-16 rounded-full bg-muted"></span>
					{/if}
				</div>
			{/if}
		{/each}
	</div>
	<div
		class="absolute inset-0 bg-[radial-gradient(ellipse_closest-side,var(--background)_65%,transparent_100%)] max-sm:bg-background/60"
	></div>
	<div class="relative mx-auto max-w-xs" role="status">
		<img
			src={previews[feature].image}
			alt=""
			class="mx-auto mb-4 h-44 max-w-full object-contain sm:h-56 dark:invert"
		/>
		<h2 class="flex items-center justify-center gap-2 font-medium">
			<Lock class="size-4 shrink-0" aria-hidden="true" />
			{previews[feature].title}
		</h2>
		<p class="mt-1 text-sm text-muted-foreground">
			{previews[feature].description}
		</p>
		<div class="mt-5 flex flex-wrap items-center justify-center gap-2">
			{#if superOffer === 'checkout'}
				<Button type="button" disabled={checkoutBusy} onclick={() => void handleCheckout()}>
					Upgrade
				</Button>
			{:else if superOffer === 'free_beta'}
				<Button type="button" disabled>Free beta coming soon</Button>
			{/if}
			<Button variant="outline" href={resolve('app/practice')}>Practice for free</Button>
		</div>
	</div>
</div>
