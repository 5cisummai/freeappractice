<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { apiFetch, readJsonOrNull } from '#lib/client/api.js';
	import { celebrate } from '#lib/client/celebrate.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { toast } from 'svelte-sonner';

	let { firstName }: { firstName: string } = $props();
	let open = $state(true);
	let busy = $state(false);
	let error = $state('');

	async function claim() {
		if (busy) return;
		busy = true;
		error = '';
		try {
			const response = await apiFetch('/api/me/super/redeem', {
				method: 'POST',
				body: JSON.stringify({ beta: true })
			});
			const result = await readJsonOrNull<{ status?: string; error?: string }>(response);
			if (!response.ok || result?.status !== 'redeemed') {
				error = result?.error ?? 'Could not claim your offer. Please try again.';
				if (response.status === 409 || response.status === 400) await invalidateAll();
				return;
			}
			open = false;
			void celebrate('upgrade');
			toast.success('Your six months of Supporter have started.');
			await invalidateAll().catch(() =>
				toast.error('Offer claimed. Refresh to see your updated plan.')
			);
		} catch {
			error = 'Could not confirm your claim. Refresh the page and try again.';
		} finally {
			busy = false;
		}
	}
</script>

<Dialog.Root bind:open>
	<Dialog.Trigger>
		{#snippet child({ props })}
			<Button {...props} variant="outline" class="w-fit">Claim six months of Supporter</Button>
		{/snippet}
	</Dialog.Trigger>
	<Dialog.Content>
		<Dialog.Header class="pr-5">
			<Dialog.Title>Thanks for trying Super, {firstName}!</Dialog.Title>
			<Dialog.Description>
				The Super beta has ended. As a thank-you, you can claim six months of Supporter for free.
				Your six months start when you claim. No payment or automatic renewal.
			</Dialog.Description>
		</Dialog.Header>
		{#if error}<p role="alert" class="text-destructive">{error}</p>{/if}
		<Dialog.Footer>
			<Button variant="ghost" disabled={busy} onclick={() => (open = false)}>Maybe later</Button>
			<Button disabled={busy} onclick={claim}>{busy ? 'Claiming…' : 'Claim 6 months free'}</Button>
		</Dialog.Footer>
	</Dialog.Content>
</Dialog.Root>
