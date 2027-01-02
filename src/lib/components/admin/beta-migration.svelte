<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import { apiFetch, readJsonOrNull } from '#lib/client/api.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { toast } from 'svelte-sonner';

	type Candidate = { id: string; email: string };
	let candidates = $state<Candidate[]>([]);
	let selected = $state<string[]>([]);
	let busy = $state(false);
	let open = $state(false);

	async function run(action: 'preview' | 'migrate') {
		if (busy) return;
		busy = true;
		try {
			const response = await apiFetch('/api/admin/super/beta-migration', {
				method: 'POST',
				body: JSON.stringify(action === 'preview' ? { action } : { action, grantIds: selected })
			});
			const result = await readJsonOrNull<{ candidates?: Candidate[]; migrated?: number }>(
				response
			);
			if (response.ok && result?.candidates) {
				candidates = result.candidates;
				selected = [];
				open = true;
			} else if (response.ok && typeof result?.migrated === 'number') {
				open = false;
				toast.success(
					`Migrated ${result.migrated} of ${selected.length} selected grants. Changed or ineligible accounts were skipped.`
				);
				await invalidateAll().catch(() => toast.error('Refresh to see updated promo codes.'));
			} else {
				toast.error('Could not process the migration. Refresh and review the grants again.');
			}
		} catch {
			toast.error('Could not confirm the result. Refresh and review the grants again.');
		} finally {
			busy = false;
		}
	}
</script>

<Button variant="outline" disabled={busy} onclick={() => run('preview')}>
	Review Super beta grants
</Button>
<Dialog.Root bind:open>
	<Dialog.Content class="max-h-[90dvh] overflow-y-auto">
		<Dialog.Header>
			<Dialog.Title>Review Super beta grants</Dialog.Title>
			<Dialog.Description>
				Selected grants end immediately. Each account gets a six-month Supporter offer on its
				dashboard. Exclude anyone promised lifetime access.
			</Dialog.Description>
		</Dialog.Header>
		{#if candidates.length}
			<label class="flex items-center gap-2">
				<input
					type="checkbox"
					disabled={busy}
					checked={selected.length === candidates.length}
					onchange={(event) =>
						(selected = event.currentTarget.checked ? candidates.map((row) => row.id) : [])}
				/>
				Select all shown ({candidates.length})
			</label>
			<div class="max-h-[35dvh] divide-y overflow-y-auto">
				{#each candidates as row (row.id)}
					<label class="flex items-center gap-2 py-2">
						<input type="checkbox" disabled={busy} bind:group={selected} value={row.id} />
						<span class="break-all">{row.email}</span>
					</label>
				{/each}
			</div>
			<Dialog.Footer>
				<Button variant="outline" disabled={busy} onclick={() => (open = false)}>Cancel</Button>
				<Button
					variant="destructive"
					disabled={busy || !selected.length}
					onclick={() => run('migrate')}
				>
					{busy ? 'Migrating…' : `End grants and issue offers (${selected.length})`}
				</Button>
			</Dialog.Footer>
		{:else}
			<p>No eligible beta grants found.</p>
		{/if}
	</Dialog.Content>
</Dialog.Root>
