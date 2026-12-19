<script lang="ts">
	import ThumbDownIcon from '@tabler/icons-svelte/icons/thumb-down';
	import ThumbUpIcon from '@tabler/icons-svelte/icons/thumb-up';
	import type {
		QualityDashboardSnapshot,
		QualityLookupResult,
		QualityVerdict
	} from '#lib/question-bank/quality/types.js';
	import RichText from '#lib/components/content/rich-text.svelte';
	import QuestionCard from '#lib/components/questions/question-card.svelte';
	import { unlimitedQuestionCardModel } from '#lib/question-bank/question-card-model.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import * as Table from '#lib/components/ui/table/index.js';

	type Props = {
		snapshot: QualityDashboardSnapshot;
	};

	let { snapshot }: Props = $props();

	let overlay = $state<QualityDashboardSnapshot | null>(null);
	const dashboard = $derived(overlay ?? snapshot);
	let lookupId = $state('');
	let lookup = $state<QualityLookupResult | null>(null);
	let notes = $state('');
	let busyAction = $state<string | null>(null);
	let pendingVerdict = $state<QualityVerdict | null>(null);
	let statusMessage = $state<string | null>(null);
	let errorMessage = $state<string | null>(null);

	function payloadMessage(payload: unknown): string | null {
		if (typeof payload !== 'object' || payload === null || !('message' in payload)) return null;
		const message = payload.message;
		return typeof message === 'string' && message ? message : null;
	}

	async function request<T>(body?: Record<string, unknown>): Promise<T> {
		const response = await fetch('/api/admin/question-quality', {
			method: body ? 'POST' : 'GET',
			...(body
				? {
						headers: { 'content-type': 'application/json' },
						body: JSON.stringify(body)
					}
				: {})
		});
		const raw = await response.text();
		let payload: unknown = null;
		if (raw) {
			try {
				payload = JSON.parse(raw);
			} catch {
				payload = raw;
			}
		}
		if (!response.ok) {
			throw new Error(
				payloadMessage(payload) ??
					((typeof payload === 'string' && payload) ||
						`Request failed with status ${response.status}`)
			);
		}
		return payload as T;
	}

	function shortId(value: string): string {
		return value.length > 12 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value;
	}

	function verdictClasses(verdict: QualityVerdict | null): string {
		if (verdict === 'good') {
			return 'border-emerald-500/20 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300';
		}
		if (verdict === 'bad') return 'border-destructive/20 bg-destructive/10 text-destructive';
		return 'border-border bg-muted text-muted-foreground';
	}

	function isBusy(key: string): boolean {
		return busyAction === key;
	}

	async function refreshDashboard(): Promise<void> {
		if (busyAction) return;
		busyAction = 'dashboard-refresh';
		statusMessage = null;
		errorMessage = null;
		try {
			overlay = await request<QualityDashboardSnapshot>();
			statusMessage = 'Dashboard refreshed.';
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Unable to refresh the dashboard.';
		} finally {
			busyAction = null;
		}
	}

	async function lookupQuestion(questionId = lookupId): Promise<void> {
		const id = questionId.trim();
		if (!id || busyAction) return;
		busyAction = 'lookup';
		statusMessage = null;
		errorMessage = null;
		try {
			lookup = await request<QualityLookupResult>({ action: 'lookup', questionId: id });
			lookupId = lookup.questionId;
			notes = lookup.notes ?? '';
			statusMessage = `Loaded ${shortId(lookup.questionId)}.`;
		} catch (error) {
			lookup = null;
			errorMessage = error instanceof Error ? error.message : 'Unable to look up this question.';
		} finally {
			busyAction = null;
		}
	}

	async function submitLabel(questionId: string, verdict: QualityVerdict): Promise<void> {
		const key = `decision:${questionId}`;
		if (busyAction) return;
		busyAction = key;
		pendingVerdict = verdict;
		statusMessage = null;
		errorMessage = null;
		try {
			await request({
				action: 'humanDecision',
				questionId,
				verdict,
				notes: notes.trim()
			});
			overlay = await request<QualityDashboardSnapshot>();
			if (lookup?.questionId === questionId) {
				lookup = await request<QualityLookupResult>({ action: 'lookup', questionId });
			}
			statusMessage = `${verdict === 'good' ? 'Good' : 'Bad'} label saved for ${shortId(questionId)}.`;
		} catch (error) {
			errorMessage = error instanceof Error ? error.message : 'Unable to save this label.';
		} finally {
			busyAction = null;
			pendingVerdict = null;
		}
	}
</script>

<div class="space-y-6">
	<div class="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
		<div>
			<p class="text-sm font-medium">Question quality</p>
			<h2 class="mt-1 text-2xl font-semibold tracking-tight">Labels</h2>
			<p class="mt-1 text-sm text-muted-foreground">
				Look up a question and mark it good or bad. Bad questions are removed from serving.
			</p>
		</div>
		<Button variant="outline" onclick={() => void refreshDashboard()} disabled={!!busyAction}>
			{isBusy('dashboard-refresh') ? 'Refreshing…' : 'Refresh'}
		</Button>
	</div>

	{#if statusMessage}
		<p
			class="rounded-lg border border-emerald-500/20 bg-emerald-500/10 px-4 py-3 text-sm text-emerald-700 dark:text-emerald-300"
			role="status"
		>
			{statusMessage}
		</p>
	{/if}
	{#if errorMessage}
		<p
			class="rounded-lg border border-destructive/20 bg-destructive/5 px-4 py-3 text-sm text-destructive"
			role="alert"
		>
			{errorMessage}
		</p>
	{/if}

	<div class="grid gap-3 sm:grid-cols-2">
		<Card.Root class="rounded-2xl border border-emerald-500/20 bg-emerald-500/5 p-4 shadow-sm">
			<p class="text-sm text-muted-foreground">Good</p>
			<p class="mt-2 text-3xl font-semibold tracking-tight text-emerald-700 dark:text-emerald-300">
				{dashboard.counts.good.toLocaleString()}
			</p>
			<p class="mt-1 text-xs text-muted-foreground">Kept in serving</p>
		</Card.Root>
		<Card.Root class="rounded-2xl border border-destructive/20 bg-destructive/5 p-4 shadow-sm">
			<p class="text-sm text-muted-foreground">Bad</p>
			<p class="mt-2 text-3xl font-semibold tracking-tight text-destructive">
				{dashboard.counts.bad.toLocaleString()}
			</p>
			<p class="mt-1 text-xs text-muted-foreground">Disabled from serving</p>
		</Card.Root>
	</div>

	<Card.Root class="rounded-2xl border border-border/60 shadow-sm">
		<Card.Header class="border-b border-border/70">
			<Card.Title>Look up a question</Card.Title>
			<Card.Description>Paste a question ID, then mark it good or bad.</Card.Description>
		</Card.Header>
		<Card.Content class="space-y-5 p-4 sm:p-6">
			<form
				class="flex flex-col gap-3 sm:flex-row sm:items-end"
				onsubmit={(event) => {
					event.preventDefault();
					void lookupQuestion();
				}}
			>
				<div class="min-w-0 flex-1 space-y-2">
					<Label for="quality-question-id">Question ID</Label>
					<Input
						id="quality-question-id"
						bind:value={lookupId}
						placeholder="question id"
						autocomplete="off"
					/>
				</div>
				<Button type="submit" disabled={!!busyAction || !lookupId.trim()}>
					{isBusy('lookup') ? 'Looking up…' : 'Look up'}
				</Button>
			</form>

			{#if lookup}
				{@const current = lookup}
				<div class="space-y-4 rounded-2xl border border-border bg-background p-4 sm:p-6">
					<div class="flex flex-wrap items-start justify-between gap-3">
						<div class="flex flex-wrap items-center gap-2">
							<span class="rounded-full bg-muted px-3 py-1 text-xs font-medium"
								>{lookup.course ?? 'Unknown AP class'}</span
							>
							{#if lookup.unit}<span class="text-xs text-muted-foreground">{lookup.unit}</span>{/if}
							<span class="rounded-full bg-muted px-3 py-1 text-xs font-medium uppercase"
								>{lookup.kind}</span
							>
							<span
								class={`rounded-full border px-2.5 py-0.5 text-xs font-medium ${verdictClasses(lookup.finalVerdict)}`}
								>{lookup.finalVerdict ?? 'unlabeled'}</span
							>
							{#if !lookup.active}
								<span
									class="rounded-full border border-destructive/20 bg-destructive/10 px-2.5 py-0.5 text-xs font-medium text-destructive"
									>inactive</span
								>
							{/if}
						</div>
						<span class="font-mono text-xs text-muted-foreground">{shortId(lookup.questionId)}</span
						>
					</div>

					{#if lookup.kind === 'mcq'}
						{#key lookup.questionId}
							<QuestionCard
								model={unlimitedQuestionCardModel({
									selectedCourse: lookup.course ?? '',
									selectedUnit: lookup.unit ?? '',
									requestVersion: 1,
									presetQuestionId: lookup.questionId
								})}
								tutorMode="hidden"
								showUtilityActions={false}
								showFirstUseHint={false}
								nextDisabled={true}
								class="border-0 bg-transparent shadow-none ring-0"
							/>
						{/key}
					{:else if lookup.frqPrompt}
						<div>
							<p class="mb-2 text-sm font-medium">Prompt</p>
							<RichText text={lookup.frqPrompt} class="text-sm leading-6 text-muted-foreground" />
						</div>
					{/if}

					<p class="text-xs text-muted-foreground">
						Answer reports: {lookup.answerIncorrect} · Clarity reports: {lookup.questionUnclear} · Explanation
						reports: {lookup.explanationUnclear} · Unique reporters: {lookup.uniqueReporters}
					</p>

					<div class="space-y-2">
						<Label for="quality-notes">Notes</Label>
						<textarea
							id="quality-notes"
							class="min-h-20 w-full resize-y rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-xs outline-none placeholder:text-muted-foreground focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50"
							placeholder="Optional context"
							bind:value={notes}
						></textarea>
					</div>

					<div class="flex justify-end gap-3">
						<Button
							variant="outline"
							class="min-w-28 gap-2 border-destructive/30 text-destructive hover:bg-destructive/10"
							onclick={() => void submitLabel(current.questionId, 'bad')}
							disabled={!!busyAction}
						>
							<ThumbDownIcon size={17} />
							{isBusy(`decision:${current.questionId}`) && pendingVerdict === 'bad'
								? 'Saving…'
								: 'Bad'}
						</Button>
						<Button
							class="min-w-28 gap-2 bg-emerald-600 text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-400"
							onclick={() => void submitLabel(current.questionId, 'good')}
							disabled={!!busyAction}
						>
							<ThumbUpIcon size={17} />
							{isBusy(`decision:${current.questionId}`) && pendingVerdict === 'good'
								? 'Saving…'
								: 'Good'}
						</Button>
					</div>
				</div>
			{/if}
		</Card.Content>
	</Card.Root>

	<Card.Root class="rounded-2xl border border-border/60 shadow-sm">
		<Card.Header class="border-b border-border/70">
			<div class="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
				<div>
					<Card.Title>Student reports</Card.Title>
					<Card.Description>Questions with student feedback and no final label.</Card.Description>
				</div>
				<span
					class="w-fit rounded-full border border-amber-500/20 bg-amber-500/10 px-3 py-1 text-sm font-medium text-amber-700 dark:text-amber-300"
				>
					{dashboard.unlabeledReports.length.toLocaleString()} unlabeled
				</span>
			</div>
		</Card.Header>
		<Card.Content class="overflow-x-auto p-0">
			<Table.Root>
				<Table.Header>
					<Table.Row>
						<Table.Head>Question</Table.Head>
						<Table.Head>Reports</Table.Head>
						<Table.Head class="text-right">Actions</Table.Head>
					</Table.Row>
				</Table.Header>
				<Table.Body>
					{#each dashboard.unlabeledReports as item (item.questionId)}
						<Table.Row>
							<Table.Cell>
								<p class="font-mono text-xs">{shortId(item.questionId)}</p>
								<p class="mt-1 text-xs text-muted-foreground">
									{item.course ?? 'Unknown AP class'}{item.unit ? ` · ${item.unit}` : ''} · {item.kind}
								</p>
							</Table.Cell>
							<Table.Cell class="text-xs leading-5">
								{item.answerIncorrect} answer · {item.questionUnclear} unclear · {item.explanationUnclear}
								explanation
								<br />
								{item.uniqueReporters} unique reporters
							</Table.Cell>
							<Table.Cell>
								<div class="flex min-w-48 flex-wrap justify-end gap-2">
									<Button
										size="sm"
										variant="outline"
										onclick={() => void lookupQuestion(item.questionId)}
										disabled={!!busyAction}>Open</Button
									>
									<Button
										size="sm"
										variant="outline"
										class="border-destructive/30 text-destructive hover:bg-destructive/10"
										onclick={() => void submitLabel(item.questionId, 'bad')}
										disabled={!!busyAction}
									>
										{isBusy(`decision:${item.questionId}`) && pendingVerdict === 'bad'
											? 'Saving…'
											: 'Bad'}
									</Button>
									<Button
										size="sm"
										onclick={() => void submitLabel(item.questionId, 'good')}
										disabled={!!busyAction}
									>
										{isBusy(`decision:${item.questionId}`) && pendingVerdict === 'good'
											? 'Saving…'
											: 'Good'}
									</Button>
								</div>
							</Table.Cell>
						</Table.Row>
					{:else}
						<Table.Row>
							<Table.Cell colspan={3} class="h-24 text-center text-muted-foreground"
								>No unlabeled student reports.</Table.Cell
							>
						</Table.Row>
					{/each}
				</Table.Body>
			</Table.Root>
		</Card.Content>
	</Card.Root>
</div>
