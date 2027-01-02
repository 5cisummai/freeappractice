<script lang="ts">
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { apiFetch, readJsonOrNull } from '#lib/client/api.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Item } from '#lib/components/ui/item/index.js';
	import Pencil from '@tabler/icons-svelte/icons/pencil';
	import Trash from '@tabler/icons-svelte/icons/trash';
	import Check from '@tabler/icons-svelte/icons/check';

	type Row = {
		id: string;
		title: string;
		surface: 'pip' | 'coach' | 'question';
		lastMessageAt: string | null;
	};
	let { conversationId, disabled }: { conversationId: string; disabled: boolean } = $props();
	const endpoint = '/api/dickie/history';
	let rows = $state<Row[]>([]);
	let cursor = $state<string | null>(null);
	let loading = $state(false);
	let loadFailed = $state(false);
	let edit = $state<{ id: string; action: 'rename' | 'delete' } | null>(null);
	let title = $state('');
	let saving = $state(false);
	let error = $state('');

	async function load() {
		loading = true;
		loadFailed = false;
		try {
			const response = await apiFetch(
				endpoint + (cursor ? '?cursor=' + encodeURIComponent(cursor) : '')
			);
			if (!response.ok) throw new Error();
			const result: { conversations: Row[]; nextCursor: string | null } = await response.json();
			const loaded = new Set(rows.map((row) => row.id));
			rows.push(...result.conversations.filter((row) => !loaded.has(row.id)));
			cursor = result.nextCursor;
		} catch {
			loadFailed = true;
		} finally {
			loading = false;
		}
	}
	onMount(() => {
		void load();
	});

	async function save() {
		if (!edit || disabled || saving) return;
		const { id, action } = edit;
		const name = title.trim();
		if (action === 'rename' && !name) return;
		saving = true;
		error = '';
		try {
			const response = await apiFetch(endpoint, {
				method: 'POST',
				body: JSON.stringify(action === 'rename' ? { action, id, title: name } : { action, id })
			});
			if (!response.ok)
				throw new Error(
					(await readJsonOrNull<{ error: string }>(response))?.error ||
						'Could not update this conversation.'
				);
			if (action === 'delete') {
				rows = rows.filter((row) => row.id !== id);
				// The last chat can share its ID with the empty default. Reset even then.
				if (id === conversationId) window.location.replace(resolve('app/dickie?afterDelete=1'));
				else if (cursor === id) cursor = rows.at(-1)?.id ?? null;
			} else {
				rows = rows.map((row) => (row.id === id ? { ...row, title: name } : row));
			}
			edit = null;
		} catch (cause) {
			error = cause instanceof Error ? cause.message : 'Could not update this conversation.';
		} finally {
			saving = false;
		}
	}
</script>

<section
	class="my-1 min-h-24 overflow-y-auto overscroll-contain border-y py-1"
	aria-label="Conversation history"
>
	<h2 class="px-3 py-2 text-xs font-medium text-muted-foreground">Conversation history</h2>
	{#each rows as row (row.id)}
		{#if edit?.id === row.id}
			<form
				class="flex flex-col gap-2 p-2"
				onsubmit={(event) => {
					event.preventDefault();
					void save();
				}}
			>
				{#if edit.action === 'rename'}
					<Input
						aria-label="Conversation title"
						maxlength={100}
						disabled={saving}
						bind:value={title}
					/>
				{:else}
					<p class="break-words">Delete “{row.title}”? This permanently removes its messages.</p>
				{/if}
				{#if error}<p role="alert" class="text-sm text-destructive">{error}</p>{/if}
				<div class="flex justify-end gap-2">
					<Button size="sm" variant="ghost" disabled={saving} onclick={() => (edit = null)}>
						Cancel
					</Button>
					<Button
						size="sm"
						type="submit"
						variant={edit.action === 'delete' ? 'destructive' : 'default'}
						disabled={disabled || saving || (edit.action === 'rename' && !title.trim())}
					>
						{edit.action === 'delete' ? 'Delete' : 'Save'}
					</Button>
				</div>
			</form>
		{:else}
			<div class={['flex items-center rounded-sm pr-1', row.id === conversationId && 'bg-muted']}>
				<Item
					class="min-w-0 flex-1 gap-2 rounded-sm px-3 py-2 disabled:opacity-60"
					title={row.title}
					aria-current={row.id === conversationId ? 'page' : undefined}
					href={!disabled && !saving && row.id !== conversationId
						? resolve(`app/dickie?conversationId=${encodeURIComponent(row.id)}`)
						: undefined}
					disabled={disabled || saving || row.id === conversationId}
				>
					<span class="min-w-0 flex-1">
						<span class="block truncate">{row.title}</span>
						{#if row.surface !== 'pip' || row.lastMessageAt}
							<span class="block text-xs text-muted-foreground">
								{#if row.surface !== 'pip'}Legacy {row.surface === 'coach' ? 'Coach' : 'question'} chat{row.lastMessageAt
										? ' · '
										: ''}{/if}
								{row.lastMessageAt ? new Date(row.lastMessageAt).toLocaleDateString() : ''}
							</span>
						{/if}
					</span>
					{#if row.id === conversationId}<Check class="size-4 shrink-0" />{/if}
				</Item>
				{#if row.surface === 'pip'}
					<Button
						size="icon-sm"
						variant="ghost"
						disabled={disabled || saving}
						aria-label={`Rename ${row.title}`}
						title="Rename"
						onclick={() => {
							error = '';
							title = row.title;
							edit = { id: row.id, action: 'rename' };
						}}
					>
						<Pencil class="size-4 text-muted-foreground" />
					</Button>
					<Button
						size="icon-sm"
						variant="ghost"
						disabled={disabled || saving}
						aria-label={`Delete ${row.title}`}
						title="Delete"
						onclick={() => {
							error = '';
							edit = { id: row.id, action: 'delete' };
						}}
					>
						<Trash class="size-4 text-muted-foreground" />
					</Button>
				{/if}
			</div>
		{/if}
	{/each}
	{#if loading}
		<p role="status" class="px-3 py-2 text-sm text-muted-foreground">Loading chats…</p>
	{:else if loadFailed || cursor}
		<Button variant="ghost" size="sm" class="w-full" onclick={load}>
			{loadFailed ? 'Could not load chats. Retry' : 'Show older chats'}
		</Button>
	{:else if !rows.length}
		<p class="px-3 py-2 text-sm text-muted-foreground">No conversations yet.</p>
	{/if}
</section>
