<script lang="ts">
	import SupporterBadge from '#lib/components/app/supporter-badge.svelte';
	import { page } from '$app/state';
	import { toast } from 'svelte-sonner';
	import LinkIcon from '@tabler/icons-svelte/icons/link';
	import AwardIcon from '@tabler/icons-svelte/icons/award';
	import FlameIcon from '@tabler/icons-svelte/icons/flame-filled';
	import CheckIcon from '@tabler/icons-svelte/icons/circle-check-filled';
	import CalendarIcon from '@tabler/icons-svelte/icons/calendar-month';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	import { getCoursePresentation } from '#lib/onboarding-courses.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	const profile = $derived(data.profile);
	const month = new Intl.DateTimeFormat('en-US', {
		month: 'long',
		year: 'numeric',
		timeZone: 'UTC'
	});
	const dayLabel = new Intl.DateTimeFormat('en-US', {
		month: 'short',
		day: 'numeric',
		timeZone: 'UTC'
	});
	const days = $derived.by(() => {
		if (!profile.activityEnd || !profile.activity) return [];
		const totals = new Map(profile.activity.map((d) => [d.day, d.total]));
		const end = Date.parse(profile.activityEnd + 'T00:00:00Z');
		return Array.from({ length: 90 }, (_, i) => {
			const date = new Date(end - (89 - i) * 86400000);
			const total = totals.get(date.toISOString().slice(0, 10)) ?? 0;
			return { label: dayLabel.format(date), total, weekday: date.getUTCDay() };
		});
	});
	const shades = ['bg-muted', 'bg-primary/25', 'bg-primary/50', 'bg-primary/75', 'bg-primary'];
	async function copyLink() {
		try {
			await navigator.clipboard.writeText(page.url.origin + page.url.pathname);
			toast.success('Profile link copied');
		} catch {
			toast.error('Could not copy the link. Copy it from your address bar.');
		}
	}
</script>

<svelte:head>
	<title>@{profile.username} | Free AP Practice</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<main class="mx-auto w-full max-w-2xl flex-1 px-5 py-10 sm:py-16">
	<Card.Root class="ph-mask-pii gap-0 divide-y py-0">
		<header class="p-5 sm:p-7">
			<div class="flex items-center gap-4">
				<div
					class="grid size-16 shrink-0 place-items-center rounded-full bg-primary/10 text-3xl sm:size-20 sm:text-4xl"
				>
					{profile.avatar}
				</div>
				<div class="min-w-0 flex-1">
					<div class="flex flex-wrap items-center gap-x-2 gap-y-1">
						<h1 class="text-xl font-semibold tracking-tight wrap-anywhere sm:text-2xl">
							{profile.displayName || '@' + profile.username}
						</h1>
						{#if profile.supporter}<SupporterBadge />{/if}
					</div>
					{#if profile.displayName}<p class="wrap-anywhere text-muted-foreground">
							@{profile.username}
						</p>{/if}
				</div>
				<Button size="sm" variant="outline" aria-label="Copy profile link" onclick={copyLink}>
					<LinkIcon /><span class="hidden sm:inline">Copy link</span>
				</Button>
			</div>
			{#if profile.bio}<p class="mt-5 leading-relaxed wrap-anywhere whitespace-pre-line">
					{profile.bio}
				</p>{/if}
			{#if profile.memberSince}<p
					class="mt-3 flex items-center gap-1.5 text-xs text-muted-foreground"
				>
					<CalendarIcon class="size-4" /> Joined {month.format(
						new Date(profile.memberSince + '-01')
					)}
				</p>{/if}
		</header>
		{#if profile.courses?.length}
			<section class="p-5 sm:p-7">
				<h2 class="mb-3 text-base font-semibold tracking-tight">AP courses</h2>
				<ul class="flex flex-wrap gap-2">
					{#each profile.courses as course (course)}
						{const { icon: Icon, iconClass } = $derived(getCoursePresentation(course))}
						<li class="flex items-center gap-2 rounded-lg border py-1.5 pr-3 pl-1.5 font-medium">
							<span class={['grid size-7 shrink-0 place-items-center rounded-md', iconClass]}>
								<Icon class="size-4" />
							</span>{course}
						</li>
					{/each}
				</ul>
			</section>
		{/if}
		{#if profile.questions !== undefined || profile.streak !== undefined || days.length}
			<section class="p-5 sm:p-7">
				<h2 class="mb-4 text-base font-semibold tracking-tight">Practice</h2>
				<div class="flex flex-wrap items-center justify-between gap-6">
					{#if profile.questions !== undefined || profile.streak !== undefined}
						<dl class="flex flex-wrap gap-6 sm:flex-col sm:gap-4">
							{#if profile.questions !== undefined}
								<div class="flex flex-col-reverse gap-0.5">
									<dt class="text-muted-foreground">Questions answered</dt>
									<dd class="flex items-center gap-2 text-2xl font-semibold tracking-tight">
										<CheckIcon class="size-5 text-primary" />{profile.questions.toLocaleString(
											'en-US'
										)}
									</dd>
								</div>
							{/if}
							{#if profile.streak !== undefined}
								<div class="flex flex-col-reverse gap-0.5">
									<dt class="text-muted-foreground">Current streak</dt>
									<dd class="flex items-center gap-2 text-2xl font-semibold tracking-tight">
										<FlameIcon class="size-5 text-orange-500" />{profile.streak}
										{profile.streak === 1 ? 'day' : 'days'}
									</dd>
								</div>
							{/if}
						</dl>
					{/if}
					{#if days.length}
						<figure class="w-full max-w-xs">
							<figcaption class="mb-2 text-xs text-muted-foreground">
								{profile.activity?.length} active {profile.activity?.length === 1 ? 'day' : 'days'} in
								the last 90 days
							</figcaption>
							<div class="grid auto-cols-fr grid-flow-col grid-rows-7 gap-1">
								{#each Array(days[0].weekday) as _, i (i)}<span></span>{/each}
								{#each days as day (day.label)}
									{const label = $derived(
										day.label + ' · ' + day.total + (day.total === 1 ? ' question' : ' questions')
									)}
									<span
										title={label}
										class={[
											'aspect-square rounded-[3px]',
											shades[
												day.total >= 20
													? 4
													: day.total >= 10
														? 3
														: day.total >= 5
															? 2
															: day.total > 0
																? 1
																: 0
											]
										]}
									>
										<span class="sr-only">{label}</span>
									</span>
								{/each}
							</div>
							<div class="mt-2 flex items-center justify-between text-xs text-muted-foreground">
								<span>{days[0].label} – {days[89].label}</span><span
									class="flex items-center gap-1"
								>
									Less {#each shades as shade (shade)}<span class={['size-2.5 rounded-xs', shade]}
										></span>{/each} More
								</span>
							</div>
						</figure>
					{/if}
				</div>
			</section>
		{/if}
		{#if profile.badges?.length}
			<section class="p-5 sm:p-7">
				<h2 class="mb-3 text-base font-semibold tracking-tight">Question milestones</h2>
				<ul class="flex flex-wrap gap-x-5 gap-y-3">
					{#each profile.badges as badge (badge)}
						<li class="flex items-center gap-1.5 font-medium">
							<AwardIcon class="size-5 text-amber-600 dark:text-amber-400" />{badge.toLocaleString(
								'en-US'
							)}
						</li>
					{/each}
				</ul>
			</section>
		{/if}
	</Card.Root>
</main>
