import type { ColumnDef } from '@tanstack/table-core';
import { createRawSnippet } from 'svelte';
import type { HistoryItem } from '#lib/users/types.js';
import { FRQ_PASS_THRESHOLD } from '#lib/users/history-constants.js';
import { escapeHtml } from '#lib/escape-html.js';
import { formatAttemptDate, formatTimeTaken } from '#lib/components/history/history-format.js';
import { renderComponent, renderSnippet } from '#lib/components/ui/data-table/index.js';
import HistoryDataTableSortButton from './history-data-table-sort-button.svelte';
import HistoryDataTableActions from './history-data-table-actions.svelte';

export function createHistoryColumns(
	onViewDetails: (item: HistoryItem) => void
): ColumnDef<HistoryItem>[] {
	return [
		{
			accessorKey: 'attempt.course',
			id: 'subject',
			header: ({ column }) =>
				renderComponent(HistoryDataTableSortButton, {
					label: 'Subject',
					onclick: column.getToggleSortingHandler()
				}),
			cell: ({ row }) => {
				const subjectSnippet = createRawSnippet<[{ subject: string; unit: string }]>((getData) => {
					const { subject, unit } = getData();
					const unitHtml = unit
						? `<span class="text-muted-foreground"> · ${escapeHtml(unit)}</span>`
						: '';
					return {
						render: () => `<div class="font-medium">${escapeHtml(subject)}${unitHtml}</div>`
					};
				});
				const parentUnit = row.getParentRow()?.original.attempt.unit;
				if (row.original.kind === 'mcq' && row.original.quiz && parentUnit !== undefined) {
					return renderSnippet(subjectSnippet, {
						subject: `Q${row.original.quiz.position + 1}`,
						unit: row.original.attempt.unit === parentUnit ? '' : row.original.attempt.unit
					});
				}
				return renderSnippet(subjectSnippet, {
					subject: row.original.attempt.course,
					unit: row.original.attempt.unit ?? ''
				});
			},
			sortingFn: (rowA, rowB) =>
				rowA.original.attempt.course.localeCompare(rowB.original.attempt.course)
		},
		{
			id: 'attemptedAt',
			accessorFn: (row) => new Date(row.attempt.attemptedAt).getTime(),
			header: ({ column }) =>
				renderComponent(HistoryDataTableSortButton, {
					label: 'Date · Time taken',
					onclick: column.getToggleSortingHandler()
				}),
			cell: ({ row }) => {
				const dateSnippet = createRawSnippet<[{ date: string; time: string | null }]>((getData) => {
					const { date, time } = getData();
					const timeHtml = time
						? `<span class="text-muted-foreground">${date ? ' · ' : ''}${escapeHtml(time)}</span>`
						: '';
					return {
						render: () => `<div class="text-sm whitespace-nowrap">${date}${timeHtml}</div>`
					};
				});
				if (row.depth > 0) {
					return renderSnippet(dateSnippet, {
						date: '',
						time: formatTimeTaken(row.original.attempt.timeTakenMs)
					});
				}
				return renderSnippet(dateSnippet, {
					date: formatAttemptDate(row.original.attempt.attemptedAt),
					time: formatTimeTaken(row.original.attempt.timeTakenMs)
				});
			}
		},
		{
			id: 'answer',
			accessorFn: (row) =>
				row.kind === 'mcq'
					? (row.attempt.selectedAnswer ?? '')
					: row.kind === 'frq'
						? row.attempt.percentage
						: row.attempt.correctCount,
			header: 'Answer / score',
			cell: ({ row }) => {
				const answerSnippet = createRawSnippet<[{ answer: string }]>((getData) => {
					const { answer } = getData();
					return {
						render: () => `<div class="font-medium tabular-nums">${escapeHtml(answer)}</div>`
					};
				});
				return renderSnippet(answerSnippet, {
					answer:
						row.original.kind === 'mcq'
							? (row.original.attempt.selectedAnswer ?? '—')
							: row.original.kind === 'frq'
								? `${row.original.attempt.pointsEarned}/${row.original.attempt.pointsAvailable} (${row.original.attempt.percentage}%)`
								: `${row.original.attempt.correctCount}/${row.original.attempt.requestedCount}`
				});
			},
			enableSorting: false
		},
		{
			id: 'result',
			accessorFn: (row) =>
				row.kind === 'mcq'
					? row.attempt.wasCorrect
						? 1
						: 0
					: row.kind === 'frq'
						? row.attempt.percentage
						: row.attempt.scorePercent,
			header: ({ column }) =>
				renderComponent(HistoryDataTableSortButton, {
					label: 'Result',
					onclick: column.getToggleSortingHandler()
				}),
			cell: ({ row }) => {
				const resultSnippet = createRawSnippet<[{ label: string; classes: string }]>((getData) => {
					const { label, classes } = getData();
					return {
						render: () =>
							`<span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ${classes}">${label}</span>`
					};
				});
				const result =
					row.original.kind === 'frq'
						? {
								label: `${row.original.attempt.percentage}%`,
								classes:
									row.original.attempt.percentage >= FRQ_PASS_THRESHOLD
										? 'bg-secondary text-secondary-foreground'
										: 'bg-muted text-muted-foreground'
							}
						: row.original.kind === 'quiz'
							? {
									label: `${row.original.attempt.scorePercent}% · ${row.original.attempt.isLive ? 'Live Quiz' : 'Quiz'}`,
									classes:
										row.original.attempt.scorePercent >= FRQ_PASS_THRESHOLD
											? 'bg-secondary text-secondary-foreground'
											: 'bg-muted text-muted-foreground'
								}
							: {
									label:
										row.original.attempt.wasCorrect === undefined
											? 'Revealed'
											: row.original.attempt.wasCorrect
												? 'Correct'
												: 'Incorrect',
									classes:
										row.original.attempt.wasCorrect === undefined
											? 'bg-muted text-muted-foreground'
											: row.original.attempt.wasCorrect
												? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
												: 'bg-destructive/10 text-destructive'
								};
				return renderSnippet(resultSnippet, {
					...result
				});
			},
			sortingFn: (rowA, rowB) => {
				const score = (item: HistoryItem) =>
					item.kind === 'frq'
						? item.attempt.percentage
						: item.kind === 'quiz'
							? item.attempt.scorePercent
							: item.attempt.wasCorrect === undefined
								? -1
								: item.attempt.wasCorrect
									? 100
									: 0;
				return score(rowB.original) - score(rowA.original);
			}
		},
		{
			id: 'actions',
			enableHiding: false,
			cell: ({ row }) =>
				renderComponent(HistoryDataTableActions, {
					item: row.original,
					onView: onViewDetails
				})
		}
	];
}
