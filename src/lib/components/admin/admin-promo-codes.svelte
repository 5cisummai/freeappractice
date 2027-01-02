<script lang="ts">
	import BetaMigration from './beta-migration.svelte';
	import { invalidateAll } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { apiFetch, readJsonOrNull } from '#lib/client/api.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { getCoreRowModel } from '@tanstack/table-core';
	import { createSvelteTable, FlexRender } from '#lib/components/ui/data-table/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import type { AdminPromoCode } from '#lib/admin/types.js';
	import { toast } from 'svelte-sonner';

	let {
		rows,
		total,
		offset,
		limit,
		errorMessage
	}: {
		rows: AdminPromoCode[];
		total: number;
		offset: number;
		limit: number;
		errorMessage: string | null;
	} = $props();

	const page = $derived(Math.floor(offset / limit) + 1);
	const date = new Intl.DateTimeFormat('en-US', {
		dateStyle: 'medium',
		timeStyle: 'short',
		timeZone: 'UTC'
	});
	const table = createSvelteTable<AdminPromoCode>({
		get data() {
			return rows;
		},
		columns: [
			{ accessorKey: 'reference', header: 'Reference' },
			{
				accessorKey: 'createdAt',
				header: 'Created (UTC)',
				cell: ({ row }) => date.format(row.original.createdAt)
			},
			{
				id: 'status',
				header: 'Status',
				cell: ({ row }) => (row.original.redeemedAt ? 'Redeemed' : 'Unused')
			},
			{
				accessorKey: 'recipient',
				header: 'Redeemed by',
				cell: ({ row }) => row.original.recipient ?? '–'
			},
			{
				accessorKey: 'redeemedAt',
				header: 'Redeemed (UTC)',
				cell: ({ row }) => (row.original.redeemedAt ? date.format(row.original.redeemedAt) : '–')
			}
		],
		getCoreRowModel: getCoreRowModel()
	});

	let codes = $state<string[]>([]);
	let generating = $state(false);

	async function generateCode() {
		if (generating) return;
		generating = true;
		try {
			const response = await apiFetch('/api/admin/super/promo-codes', { method: 'POST' });
			const result = await readJsonOrNull<{ code?: string; error?: string }>(response);
			if (!response.ok || !result?.code) {
				toast.error(result?.error || 'Could not generate a promo code.');
				return;
			}
			codes.unshift(result.code);
			await invalidateAll().catch(() => toast.error('Code generated. Could not refresh history.'));
		} catch {
			toast.error('Could not generate a promo code. Please try again.');
		} finally {
			generating = false;
		}
	}

	async function copyCode(code: string) {
		try {
			await navigator.clipboard.writeText(code);
			toast.success('Promo code copied');
		} catch {
			toast.error('Select the code and copy it manually.');
		}
	}
</script>

<div class="space-y-4">
	<div class="flex flex-wrap items-center justify-between gap-3">
		<div>
			<h2 class="text-lg font-semibold">Promo codes</h2>
			<p class="text-sm text-muted-foreground">
				Each single-use code gives a free account six months of Supporter access.
			</p>
		</div>
		<Button onclick={generateCode} disabled={generating}>
			{generating ? 'Generating…' : 'Generate promo code'}
		</Button>
	</div>
	<BetaMigration />
	{#if codes.length}
		<div class="space-y-2 rounded-lg bg-muted p-4" aria-live="polite">
			<p class="text-sm">
				Copy these codes before leaving this tab. They can’t be retrieved later.
			</p>
			{#each codes as code (code)}
				<div class="flex flex-wrap items-center gap-3">
					<code class="select-all">{code}</code>
					<Button variant="outline" size="sm" onclick={() => copyCode(code)}>Copy</Button>
				</div>
			{/each}
		</div>
	{/if}
	<div class="overflow-hidden rounded-lg border">
		<Table.Root>
			<Table.Header>
				<Table.Row>
					{#each table.getFlatHeaders() as header (header.id)}
						<Table.Head>
							<FlexRender content={header.column.columnDef.header} context={header.getContext()} />
						</Table.Head>
					{/each}
				</Table.Row>
			</Table.Header>
			<Table.Body>
				{#each table.getRowModel().rows as row (row.id)}
					<Table.Row>
						{#each row.getVisibleCells() as cell (cell.id)}
							<Table.Cell class={cell.column.id === 'reference' ? 'font-mono' : undefined}>
								<FlexRender content={cell.column.columnDef.cell} context={cell.getContext()} />
							</Table.Cell>
						{/each}
					</Table.Row>
				{:else}
					<Table.Row>
						<Table.Cell colspan={5} class="h-24 text-center">
							{errorMessage ?? (offset ? 'No codes on this page.' : 'No promo codes yet.')}
						</Table.Cell>
					</Table.Row>
				{/each}
			</Table.Body>
		</Table.Root>
	</div>
	{#if !errorMessage}
		<div class="flex items-center gap-2">
			<span class="mr-auto text-sm text-muted-foreground">
				{total}
				{total === 1 ? 'code' : 'codes'}
			</span>
			{#if total > limit || offset}
				{#each ['Previous', 'Next'] as label, i (label)}
					<Button
						variant="outline"
						size="sm"
						disabled={i ? offset + limit >= total : !offset}
						href={`${resolve('app/admin')}?tab=promo-codes&page=${page + (i ? 1 : -1)}`}
					>
						{label}
					</Button>
				{/each}
			{/if}
		</div>
	{/if}
</div>
