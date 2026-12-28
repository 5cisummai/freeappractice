<script lang="ts">
	import { celebrate } from '#lib/client/celebrate.js';
	import { invalidateAll } from '$app/navigation';
	import { apiFetch, readJsonOrNull } from '#lib/client/api.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { toast } from 'svelte-sonner';

	const id = $props.id();
	let code = $state('');
	let busy = $state(false);
	let error = $state('');
	let redeemed = $state(false);

	async function redeem(event: SubmitEvent) {
		event.preventDefault();
		if (busy || redeemed || !code.trim()) return;
		busy = true;
		error = '';
		try {
			const response = await apiFetch('/api/me/super/redeem', {
				method: 'POST',
				body: JSON.stringify({ code: code.trim() })
			});
			const result = await readJsonOrNull<{ status?: string; error?: string }>(response);
			if (!response.ok || result?.status !== 'redeemed') {
				error = result?.error || 'Could not redeem your code. Please try again.';
				return;
			}
			redeemed = true;
			void celebrate('upgrade');
			toast.success('You now have six months of Supporter access.');
			await invalidateAll();
		} catch {
			error = redeemed
				? 'Code redeemed. Refresh the page to see your updated plan.'
				: 'Could not redeem your code. Please try again.';
		} finally {
			busy = false;
		}
	}
</script>

<form onsubmit={redeem} class="grid gap-2">
	<label for={id} class="text-sm font-medium">Promo code</label>
	<Input
		{id}
		class="font-mono uppercase placeholder:font-display placeholder:normal-case"
		placeholder="Enter your code"
		bind:value={code}
		autocomplete="off"
		spellcheck={false}
		disabled={busy || redeemed}
		oninput={() => (error = '')}
		aria-describedby={error ? `${id}-error` : undefined}
	/>
	{#if error}
		<p id="{id}-error" role="alert" class="text-sm text-destructive">{error}</p>
	{/if}
	<Button type="submit" class="mt-2 w-full" disabled={busy || redeemed || !code.trim()}>
		{redeemed ? 'Redeemed' : busy ? 'Redeeming…' : 'Redeem code'}
	</Button>
</form>
