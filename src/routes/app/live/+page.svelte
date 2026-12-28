<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { liveAction } from '#lib/practice/live/client.js';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import LiveJoin from '#lib/components/practice/live-join.svelte';
	import QuestionSelector from '#lib/components/questions/question-selector.svelte';
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import ArrowRight from '@tabler/icons-svelte/icons/arrow-right';
	import Users from '@tabler/icons-svelte/icons/users-group';
	const counts = Array.from({ length: 50 }, (_, i) => i + 1);
	let selectedCourse = $state('');
	let selectedUnit = $state('');
	let unitRange = $state<number[]>();
	let count = $state(10);
	let seconds = $state(60);
	let hosting = $state(false);
	let hostError = $state('');
	async function hostQuiz() {
		if (hosting) return;
		hosting = true;
		hostError = '';
		try {
			const room = await liveAction({
				action: 'create',
				course: selectedCourse,
				unit: selectedUnit,
				unitRange,
				count,
				seconds
			});
			await goto(resolve('/live/[code]', { code: room.code }));
		} catch (e) {
			hostError = e instanceof Error ? e.message : 'Could not create a room.';
		} finally {
			hosting = false;
		}
	}
</script>

<svelte:head><title>Live quizzes · Free AP Practice</title></svelte:head>

{#snippet setting(
	label: string,
	value: number,
	options: number[],
	unit: string,
	change: (value: number) => void
)}
	<div class="min-w-0 space-y-2">
		<p class="font-medium">{label}</p>
		<Select.Root
			type="single"
			value={String(value)}
			onValueChange={(next) => {
				if (next) change(Number(next));
			}}
		>
			<Select.Trigger aria-label={label} class="w-full">
				{value}
				{unit}{value === 1 ? '' : 's'}
			</Select.Trigger>
			<Select.Content>
				<Select.Group>
					{#each options as option (option)}
						<Select.Item value={String(option)} label={String(option)}>
							{option}
							{unit}{option === 1 ? '' : 's'}
						</Select.Item>
					{/each}
				</Select.Group>
			</Select.Content>
		</Select.Root>
	</div>
{/snippet}

<PageShell title="Live quizzes" class="@container">
	<div class="grid items-stretch gap-4 @3xl:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
		<Card.Root class="@container min-w-0 rounded-2xl p-5 shadow-none @xl:p-6">
			<div>
				<h2 class="font-display text-2xl font-semibold tracking-tight">Host a quiz</h2>
				<p class="mt-1 leading-6 text-muted-foreground">
					Choose what to practice, then invite friends to your lobby.
				</p>
			</div>
			<div class="space-y-4">
				<QuestionSelector courseFieldsOnly bind:selectedCourse bind:selectedUnit bind:unitRange />
				<div class="grid grid-cols-1 gap-4 @xs:grid-cols-2">
					{@render setting('Quiz length', count, counts, 'question', (v) => (count = v))}
					{@render setting(
						'Time per question',
						seconds,
						[30, 60, 90, 120, 180],
						'second',
						(v) => (seconds = v)
					)}
				</div>
			</div>
			{#if hostError}<p role="alert" class="text-destructive">{hostError}</p>{/if}
			<div class="mt-auto flex flex-wrap items-center justify-between gap-3 border-t pt-5">
				<span class="flex items-center gap-2 text-muted-foreground">
					<Users class="size-4" aria-hidden="true" />Up to 10 players
				</span>
				<Button disabled={hosting || !selectedCourse} onclick={hostQuiz} class="w-full @sm:w-auto">
					{hosting ? 'Creating…' : 'Create lobby'}<ArrowRight class="size-4" aria-hidden="true" />
				</Button>
			</div>
		</Card.Root>
		<LiveJoin />
	</div>
</PageShell>
