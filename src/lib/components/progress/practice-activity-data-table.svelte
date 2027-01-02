<script lang="ts">
	import {
		type ExpandedState,
		type SortingState,
		getCoreRowModel,
		getExpandedRowModel,
		getPaginationRowModel,
		getSortedRowModel
	} from '@tanstack/table-core';
	import ChevronRightIcon from '@tabler/icons-svelte/icons/chevron-right';
	import type { HistoryItem, McqHistoryItem } from '#lib/users/types.js';
	import { createHistoryColumns } from '#lib/components/history/history-columns.js';
	import HistoryDetailDialog from '#lib/components/history/history-detail-dialog.svelte';
	import * as Table from '#lib/components/ui/table/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { FlexRender, createSvelteTable } from '#lib/components/ui/data-table/index.js';

	const PAGE_SIZE = 20;
	const DEFAULT_SORTING: SortingState = [{ id: 'attemptedAt', desc: true }];

	let { items }: { items: HistoryItem[] } = $props();

	let sorting = $state<SortingState>(DEFAULT_SORTING);
	let pageIndex = $state(0);
	let expanded = $state<ExpandedState>({});
	let detailOpen = $state(false);
	let selectedItem = $state<HistoryItem | null>(null);

	const columns = $derived(createHistoryColumns(viewDetails));

	function viewDetails(item: HistoryItem) {
		selectedItem = item;
		detailOpen = true;
	}

	function itemKey(item: HistoryItem): string {
		return `${item.kind}-${item.kind === 'mcq' ? item.attempt.questionId : item.attempt.id}-${item.attempt.attemptedAt}`;
	}

	const grouped = $derived.by(() => {
		const quizIds = new Set(
			items.flatMap((item) => (item.kind === 'quiz' ? [item.attempt.id] : []))
		);
		const quizQuestions: Record<string, McqHistoryItem[]> = {};
		const topLevel: HistoryItem[] = [];
		for (const item of items) {
			if (item.kind === 'mcq' && item.quiz && quizIds.has(item.quiz.id)) {
				(quizQuestions[item.quiz.id] ??= []).push(item);
			} else {
				topLevel.push(item);
			}
		}
		for (const questions of Object.values(quizQuestions)) {
			questions.sort((a, b) => (a.quiz?.position ?? 0) - (b.quiz?.position ?? 0));
		}
		return { topLevel, quizQuestions };
	});

	const table = createSvelteTable({
		get data() {
			return grouped.topLevel;
		},
		get columns() {
			return columns;
		},
		getRowId: (row, index, parent) => `${parent ? `${parent.id}.` : ''}${itemKey(row)}-${index}`,
		getSubRows: (row) => (row.kind === 'quiz' ? grouped.quizQuestions[row.attempt.id] : undefined),
		paginateExpandedRows: false,
		state: {
			get sorting() {
				return sorting;
			},
			get expanded() {
				return expanded;
			},
			get pagination() {
				return { pageIndex, pageSize: PAGE_SIZE };
			}
		},
		getCoreRowModel: getCoreRowModel(),
		getSortedRowModel: getSortedRowModel(),
		getExpandedRowModel: getExpandedRowModel(),
		getPaginationRowModel: getPaginationRowModel(),
		onExpandedChange: (updater) => {
			expanded = typeof updater === 'function' ? updater(expanded) : updater;
		},
		onSortingChange: (updater) => {
			sorting = typeof updater === 'function' ? updater(sorting) : updater;
			pageIndex = 0;
		},
		onPaginationChange: (updater) => {
			const next =
				typeof updater === 'function' ? updater({ pageIndex, pageSize: PAGE_SIZE }) : updater;
			pageIndex = next.pageIndex;
		}
	});

	const pageCount = $derived(table.getPageCount());
</script>

<div class="rounded-md border">
	<Table.Root>
		<caption class="sr-only">Practice activity with review actions</caption>
		<Table.Header>
			{#each table.getHeaderGroups() as headerGroup (headerGroup.id)}
				<Table.Row>
					{#each headerGroup.headers as header (header.id)}
						<Table.Head class={header.column.id === 'course' ? 'ps-4' : undefined}>
							{#if !header.isPlaceholder}
								<FlexRender
									content={header.column.columnDef.header}
									context={header.getContext()}
								/>
							{/if}
						</Table.Head>
					{/each}
				</Table.Row>
			{/each}
		</Table.Header>
		<Table.Body>
			{#each table.getRowModel().rows as row (row.id)}
				<Table.Row class={row.depth > 0 ? 'bg-muted/40' : 'even:bg-muted/30'}>
					{#each row.getVisibleCells() as cell (cell.id)}
						<Table.Cell class={cell.column.id === 'course' ? 'ps-4' : undefined}>
							{#if cell.column.id === 'subject'}
								<div class="flex items-center gap-1 {row.depth > 0 ? 'ps-8' : ''}">
									{#if row.getCanExpand()}
										<Button
											variant="ghost"
											size="icon"
											class="size-7 shrink-0"
											aria-expanded={row.getIsExpanded()}
											aria-label={`${row.getIsExpanded() ? 'Hide' : 'Show'} ${row.subRows.length} quiz questions`}
											onclick={row.getToggleExpandedHandler()}
										>
											<ChevronRightIcon
												class="size-4 transition-transform {row.getIsExpanded() ? 'rotate-90' : ''}"
											/>
										</Button>
									{/if}
									<FlexRender content={cell.column.columnDef.cell} context={cell.getContext()} />
								</div>
							{:else}
								<FlexRender content={cell.column.columnDef.cell} context={cell.getContext()} />
							{/if}
						</Table.Cell>
					{/each}
				</Table.Row>
			{:else}
				<Table.Row>
					<Table.Cell colspan={columns.length} class="h-24 text-center text-muted-foreground">
						No practice activity yet.
					</Table.Cell>
				</Table.Row>
			{/each}
		</Table.Body>
	</Table.Root>
</div>

{#if items.length > PAGE_SIZE}
	<div class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-end">
		<p class="text-sm text-muted-foreground">
			Page {pageIndex + 1} of {pageCount}
		</p>
		<div class="flex items-center gap-2">
			<Button
				variant="outline"
				size="sm"
				onclick={() => table.previousPage()}
				disabled={!table.getCanPreviousPage()}
			>
				Previous
			</Button>
			<Button
				variant="outline"
				size="sm"
				onclick={() => table.nextPage()}
				disabled={!table.getCanNextPage()}
			>
				Next
			</Button>
		</div>
	</div>
{/if}

{#key selectedItem ? itemKey(selectedItem) : 'empty'}
	<HistoryDetailDialog item={selectedItem} bind:open={detailOpen} />
{/key}
