<script lang="ts">
	import { onMount } from 'svelte';
	import EllipsisVerticalIcon from '@tabler/icons-svelte/icons/dots-vertical';
	import { invalidateAppRoute } from '#lib/client/invalidate-data.js';
	import { apiFetch, getResponseMessage, readJsonOrNull } from '#lib/client/api.js';
	import type { AdminUserRow } from '#lib/admin/types.js';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import { toast } from 'svelte-sonner';

	let { user, ...restProps }: { user: AdminUserRow } = $props();
	let busy = $state(false);
	let mounted = $state(false);
	let confirmOpen = $state(false);

	onMount(() => {
		mounted = true;
	});

	async function runAction(action: 'ban' | 'unban', successMessage: string) {
		if (busy) return;
		busy = true;
		try {
			const response = await apiFetch('/api/admin/users', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ userId: user.id, action })
			});
			const result = await readJsonOrNull<{ error?: string }>(response);
			if (!response.ok) throw new Error(getResponseMessage(result, 'Could not update user.'));
			await invalidateAppRoute('/app/admin');
			toast.success(successMessage);
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not update user.');
		} finally {
			busy = false;
		}
	}

	async function copyUserId() {
		try {
			await navigator.clipboard.writeText(user.id);
			toast.success('User ID copied.');
		} catch {
			toast.error('Could not copy user ID.');
		}
	}

	function banUser() {
		confirmOpen = true;
	}

	async function confirmBan() {
		if (busy) return;
		confirmOpen = false;
		await runAction('ban', 'User banned.');
	}

	function unbanUser() {
		void runAction('unban', 'User unbanned.');
	}
</script>

{#if !mounted}
	<Button
		{...restProps}
		variant="ghost"
		size="icon-sm"
		class="text-muted-foreground"
		disabled
		aria-label="User actions"
	>
		<EllipsisVerticalIcon />
	</Button>
{:else}
	<DropdownMenu.Root>
		<DropdownMenu.Trigger>
			{#snippet child({ props })}
				<Button
					{...restProps}
					{...props}
					variant="ghost"
					size="icon-sm"
					class="text-muted-foreground"
					disabled={busy}
					aria-label="User actions"
				>
					<EllipsisVerticalIcon />
				</Button>
			{/snippet}
		</DropdownMenu.Trigger>
		<DropdownMenu.Content align="end">
			<DropdownMenu.Group>
				<DropdownMenu.Item onclick={copyUserId}>Copy user ID</DropdownMenu.Item>
				{#if user.banned}
					<DropdownMenu.Item onclick={unbanUser}>Unban</DropdownMenu.Item>
				{/if}
			</DropdownMenu.Group>
			{#if !user.banned}
				<DropdownMenu.Separator />
				<DropdownMenu.Group>
					<DropdownMenu.Item variant="destructive" onclick={banUser}>Ban</DropdownMenu.Item>
				</DropdownMenu.Group>
			{/if}
		</DropdownMenu.Content>
	</DropdownMenu.Root>
{/if}

<AlertDialog.Root bind:open={confirmOpen}>
	<AlertDialog.Content>
		<AlertDialog.Header>
			<AlertDialog.Title>Ban this user?</AlertDialog.Title>
			<AlertDialog.Description>
				They will be signed out and cannot sign in again until unbanned.
			</AlertDialog.Description>
		</AlertDialog.Header>
		<AlertDialog.Footer>
			<AlertDialog.Cancel disabled={busy}>Cancel</AlertDialog.Cancel>
			<AlertDialog.Action
				class="text-destructive-foreground bg-destructive hover:bg-destructive/90"
				disabled={busy}
				onclick={() => void confirmBan()}
			>
				Ban user
			</AlertDialog.Action>
		</AlertDialog.Footer>
	</AlertDialog.Content>
</AlertDialog.Root>
