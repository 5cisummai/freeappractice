<script lang="ts">
	import BackToHome from '#lib/components/layout/back-to-home.svelte';
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import { onMount } from 'svelte';
	import { resolve } from '$app/paths';
	import { getCoursePracticePageByCourse } from '#lib/catalog/practice-pages.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import * as Table from '#lib/components/ui/table/index.js';
	import * as Skeleton from '#lib/components/ui/skeleton/index.js';

	interface GenerationStats {
		byCourse: Record<string, number>;
		byUnit: Record<string, number>;
		totals: {
			questions: number;
			totalQuestionChars: number;
		};
	}

	let generationStats = $state<GenerationStats | null>(null);
	let loading = $state(true);
	let errorMessage = $state('');

	onMount(async () => {
		errorMessage = '';
		try {
			const res = await fetch('/api/question/generation-stats');
			if (!res.ok) {
				const payload = await res.json().catch(() => ({}));
				throw new Error(
					typeof payload.error === 'string' ? payload.error : 'Failed to load generation stats.'
				);
			}
			const data = await res.json();
			generationStats = data.stats ?? null;
		} catch (e) {
			errorMessage = e instanceof Error ? e.message : 'Failed to load generation stats.';
			console.error('Failed to load stats', e);
		} finally {
			loading = false;
		}
	});

	const courseTableData = $derived.by(() => {
		if (!generationStats?.byCourse || !generationStats?.totals.questions) return [];
		const total = generationStats.totals.questions;

		return Object.entries(generationStats.byCourse)
			.map(([course, count]) => ({ course, count, percentage: Math.round((count / total) * 100) }))
			.sort((a, b) => b.count - a.count);
	});

	const unitTableData = $derived.by(() => {
		if (!generationStats?.byUnit) return [];
		return Object.entries(generationStats.byUnit)
			.map(([unit, count]) => ({ unit, count }))
			.sort((a, b) => b.count - a.count)
			.slice(0, 30);
	});

	const totalGenerated = $derived(generationStats?.totals.questions ?? 0);
	const totalChars = $derived(generationStats?.totals.totalQuestionChars ?? 0);
	const courseesCount = $derived(Object.keys(generationStats?.byCourse ?? {}).length);
	const unitsCount = $derived(Object.keys(generationStats?.byUnit ?? {}).length);
</script>

<svelte:head>
	<title>Stats | Free AP Practice</title>
	<meta
		name="description"
		content="Explore question generation statistics across AP courses and units on Free AP Practice."
	/>
	<link rel="canonical" href="https://freeappractice.org/stats" />
	<meta property="og:type" content="website" />

	<meta property="og:url" content="https://freeappractice.org/stats" />

	<meta property="og:title" content="Stats | Free AP Practice" />

	<meta
		property="og:description"
		content="Explore question generation statistics across AP courses and units."
	/>
	<meta property="og:image" content="https://freeappractice.org/logo.png" />
	<meta property="og:site_name" content="FreeAPPractice.org" />
	<meta name="twitter:card" content="summary_large_image" />

	<meta name="twitter:title" content="Stats | Free AP Practice" />

	<meta
		name="twitter:description"
		content="Explore question generation statistics across AP courses and units."
	/>
	<meta name="twitter:image" content="https://freeappractice.org/logo.png" />
</svelte:head>

<EditorialPage
	title="Question Generation Stats"
	description="Real-time data on questions generated per AP class and unit."
>
	<div class="mx-auto w-full max-w-6xl space-y-12 px-5 pt-12 sm:px-8">
		{#if loading}
			<!-- Overview Cards Skeleton -->
			<section>
				<div
					class="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border bg-border min-[400px]:grid-cols-2 lg:grid-cols-4"
				>
					<Card.Root class="gap-2 rounded-none p-4 shadow-none ring-0 sm:p-6">
						<Skeleton.Root class="mb-2 h-4 w-24" />
						<Skeleton.Root class="h-8 w-32" />
					</Card.Root>
					<Card.Root class="gap-2 rounded-none p-4 shadow-none ring-0 sm:p-6">
						<Skeleton.Root class="mb-2 h-4 w-28" />
						<Skeleton.Root class="h-8 w-20" />
					</Card.Root>
					<Card.Root class="gap-2 rounded-none p-4 shadow-none ring-0 sm:p-6">
						<Skeleton.Root class="mb-2 h-4 w-20" />
						<Skeleton.Root class="h-8 w-16" />
					</Card.Root>
					<Card.Root class="gap-2 rounded-none p-4 shadow-none ring-0 sm:p-6">
						<Skeleton.Root class="mb-2 h-4 w-24" />
						<Skeleton.Root class="h-8 w-16" />
					</Card.Root>
				</div>
			</section>

			<!-- By AP Class Skeleton -->
			<section>
				<h2 class="mb-4 font-display text-2xl font-medium tracking-tight sm:text-3xl">
					Questions by AP Class
				</h2>
				<Card.Root>
					<div class="space-y-3 p-4">
						<!-- eslint-disable-next-line svelte/require-each-key -->
						{#each Array.from({ length: 8 }, (_, i) => i) as index (index)}
							<div class="flex items-center gap-4">
								<Skeleton.Root class="h-4 w-32" />
								<Skeleton.Root class="h-4 w-16" />
								<Skeleton.Root class="h-2 flex-1" />
								<Skeleton.Root class="h-4 w-12" />
							</div>
						{/each}
					</div>
				</Card.Root>
			</section>

			<!-- By Unit Skeleton -->
			<section>
				<h2 class="mb-4 font-display text-2xl font-medium tracking-tight sm:text-3xl">
					Top Units (All Classes)
				</h2>
				<Card.Root>
					<div class="space-y-3 p-4">
						<!-- eslint-disable-next-line svelte/require-each-key -->
						{#each Array.from({ length: 10 }, (_, i) => i) as index (index)}
							<div class="flex items-center gap-4">
								<Skeleton.Root class="h-4 flex-1" />
								<Skeleton.Root class="h-4 w-20" />
							</div>
						{/each}
					</div>
				</Card.Root>
			</section>
		{:else if errorMessage}
			<p
				class="rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive"
			>
				{errorMessage}
			</p>
		{:else}
			<!-- Overview Cards -->
			<section>
				<div
					class="grid grid-cols-1 gap-px overflow-hidden rounded-2xl border bg-border min-[400px]:grid-cols-2 lg:grid-cols-4"
				>
					<Card.Root class="gap-2 rounded-none p-4 shadow-none ring-0 sm:p-6">
						<div class="text-sm text-muted-foreground">Total Questions</div>
						<div class="font-display text-3xl font-medium tracking-tight tabular-nums">
							{totalGenerated.toLocaleString()}
						</div>
					</Card.Root>
					<Card.Root class="gap-2 rounded-none p-4 shadow-none ring-0 sm:p-6">
						<div class="text-sm text-muted-foreground">Total Characters</div>
						<div class="font-display text-3xl font-medium tracking-tight tabular-nums">
							{(totalChars / 1000).toFixed(1)}K
						</div>
					</Card.Root>
					<Card.Root class="gap-2 rounded-none p-4 shadow-none ring-0 sm:p-6">
						<div class="text-sm text-muted-foreground">AP Classes</div>
						<div class="font-display text-3xl font-medium tracking-tight tabular-nums">
							{courseesCount}
						</div>
					</Card.Root>
					<Card.Root class="gap-2 rounded-none p-4 shadow-none ring-0 sm:p-6">
						<div class="text-sm text-muted-foreground">Unique Units</div>
						<div class="font-display text-3xl font-medium tracking-tight tabular-nums">
							{unitsCount}
						</div>
					</Card.Root>
				</div>
			</section>

			<!-- By AP Class -->
			<section>
				<h2 class="mb-4 font-display text-2xl font-medium tracking-tight sm:text-3xl">
					Questions by AP Class
				</h2>
				<Card.Root>
					<div class="overflow-x-auto">
						<Table.Root>
							<Table.Header>
								<Table.Row>
									<Table.Head>AP Class</Table.Head>
									<Table.Head class="text-right">Questions</Table.Head>
									<Table.Head class="text-right">%</Table.Head>
									<Table.Head class="w-full">Distribution</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								{#each courseTableData as row (row.course)}
									<Table.Row>
										<Table.Cell class="font-medium">
											{@const coursePage = getCoursePracticePageByCourse(row.course)}
											{#if coursePage}
												<a
													href={resolve(`practice/${coursePage.slug}`)}
													class="underline-offset-2 hover:text-primary hover:underline"
												>
													{row.course}
												</a>
											{:else}
												{row.course}
											{/if}
										</Table.Cell>
										<Table.Cell class="text-right">{row.count.toLocaleString()}</Table.Cell>
										<Table.Cell class="text-right">{row.percentage}%</Table.Cell>
										<Table.Cell>
											<div class="h-2 w-full overflow-hidden rounded-full bg-muted">
												<div
													class="h-full rounded-full bg-primary"
													style="width: {row.percentage}%"
												></div>
											</div>
										</Table.Cell>
									</Table.Row>
								{/each}
							</Table.Body>
						</Table.Root>
					</div>
				</Card.Root>
			</section>

			<!-- By Unit (Global) -->
			<section>
				<h2 class="mb-4 font-display text-2xl font-medium tracking-tight sm:text-3xl">
					Top Units (All Classes)
				</h2>
				<Card.Root>
					<div class="overflow-x-auto">
						<Table.Root>
							<Table.Header>
								<Table.Row>
									<Table.Head>Unit</Table.Head>
									<Table.Head class="text-right">Questions</Table.Head>
								</Table.Row>
							</Table.Header>
							<Table.Body>
								{#each unitTableData as row (row.unit)}
									<Table.Row>
										<Table.Cell class="font-medium">{row.unit}</Table.Cell>
										<Table.Cell class="text-right">{row.count.toLocaleString()}</Table.Cell>
									</Table.Row>
								{/each}
							</Table.Body>
						</Table.Root>
					</div>
				</Card.Root>
			</section>
		{/if}
	</div>
	<div class="mt-10 text-center"><BackToHome /></div>
</EditorialPage>
