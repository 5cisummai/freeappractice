<script lang="ts">
	import type { Snippet } from 'svelte';
	import { getCoursePresentation } from '#lib/onboarding-courses.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import Wave from '@tabler/icons-svelte/icons/wave-sine';
	import Settings from '@tabler/icons-svelte/icons/settings';
	import Messages from '@tabler/icons-svelte/icons/message-dots';
	import Mic from '@tabler/icons-svelte/icons/microphone';
	import Hangup from '@tabler/icons-svelte/icons/phone-end';
	import ArrowRight from '@tabler/icons-svelte/icons/arrow-right';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import ChevronRight from '@tabler/icons-svelte/icons/chevron-right';
	import Sparkles from '@tabler/icons-svelte/icons/sparkles';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import { afterNavigate } from '$app/navigation';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { Item } from '#lib/components/ui/item/index.js';

	let { assistantEnabled }: { assistantEnabled: boolean } = $props();
	const biology = getCoursePresentation('AP Biology');
	let open = $state(false);
	afterNavigate(() => {
		open = false;
	});
</script>

{#snippet lessonPreview()}
	<div class="space-y-2 rounded-xl border bg-card p-3 shadow-xs">
		<div class="flex items-center justify-between">
			<span class="grid size-7 place-items-center rounded-lg {biology.iconClass}">
				<biology.icon class="size-4" />
			</span>
			<ChevronRight class="size-3 text-muted-foreground" />
		</div>
		<div>
			<p class="font-display text-sm font-semibold tracking-tight">Photosynthesis</p>
			<p class="text-muted-foreground">AP Biology · Unit 3</p>
		</div>
		<div class="flex justify-between text-muted-foreground">
			<span>4 of 6 steps</span><span>Resume</span>
		</div>
		<Progress value={4} max={6} class="h-1.5" />
	</div>
{/snippet}

{#snippet voicePreview()}
	<div class="space-y-2">
		<div class="rounded-xl border bg-background p-3 leading-relaxed shadow-sm">
			What happens to the rate of photosynthesis when light becomes scarce?
		</div>
		<div class="flex items-center gap-2 rounded-full border bg-background p-1.5 pl-2 shadow-sm">
			<span class="grid size-6 place-items-center rounded-full bg-foreground text-background">
				<Wave class="size-4" />
			</span>
			<div class="min-w-0 flex-1 text-center">
				<svg class="mx-auto h-4 w-full max-w-20" viewBox="0 0 80 16">
					<path
						d="M2 7v2 M6 5v6 M10 3v10 M14 6v4 M18 4v8 M22 1v14 M26 3v10 M30 6v4 M34 7v2 M38 5v6 M42 3v10 M46 2v12 M50 4v8 M54 6v4 M58 5v6 M62 3v10 M66 5v6 M70 6v4 M74 7v2 M78 7v2"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
					/>
				</svg>
				<span class="text-[9px] text-muted-foreground">Live · 4:32</span>
			</div>
			<Settings class="size-3.5" />
			<Messages class="size-5 rounded-full bg-muted p-0.5" />
			<Mic class="size-3.5" />
			<span class="grid size-6 place-items-center rounded-full bg-red-500 text-white">
				<Hangup class="size-3.5" />
			</span>
		</div>
	</div>
{/snippet}

{#snippet livePreview()}
	<div class="overflow-hidden rounded-xl border bg-card shadow-xs">
		<div class="flex items-center justify-between bg-primary/5 px-4 py-2">
			<div>
				<p class="font-medium text-muted-foreground">Room code</p>
				<strong class="font-mono text-xl tracking-widest text-primary">K7M4XP</strong>
			</div>
			<img
				src="/illustrations/target.png"
				alt=""
				class="size-14 object-contain brightness-0 dark:invert"
			/>
		</div>
		<div class="border-t-2 border-dashed border-primary/25 p-3">
			<span
				class="flex items-center justify-center gap-2 rounded-md bg-primary py-1.5 font-medium text-primary-foreground"
			>
				Join lobby <ArrowRight class="size-3" />
			</span>
		</div>
	</div>
{/snippet}

{#snippet feature(href: string, preview: Snippet, title: string, description: string)}
	<Item
		{href}
		variant="outline"
		class="flex-col items-stretch gap-4 p-2 sm:flex-row sm:items-center sm:gap-6 sm:pr-5"
	>
		<div
			aria-hidden="true"
			class="pointer-events-none grid min-h-40 place-items-center rounded-xl bg-muted/70 p-3 text-[11px] leading-4 select-none sm:w-68 sm:shrink-0"
		>
			<div class="w-full max-w-60">{@render preview()}</div>
		</div>
		<div class="flex flex-1 items-center gap-3 px-2 pb-2 sm:p-0">
			<div class="flex-1">
				<h3 class="font-display text-lg font-semibold tracking-tight">{title}</h3>
				<p class="mt-1 text-sm leading-relaxed text-muted-foreground">{description}</p>
			</div>
			<ChevronRight
				class="size-4 text-muted-foreground group-hover:text-primary"
				aria-hidden="true"
			/>
		</div>
	</Item>
{/snippet}

<Dialog.Root bind:open>
	<Sidebar.MenuItem>
		<Dialog.Trigger>
			{#snippet child({ props })}
				<Sidebar.MenuButton tooltipContent="What’s new" {...props}>
					<Sparkles />
					<span>What’s new</span>
				</Sidebar.MenuButton>
			{/snippet}
		</Dialog.Trigger>
	</Sidebar.MenuItem>
	<Dialog.Content class="max-h-[90dvh] gap-4 overflow-y-auto sm:max-w-[min(94vw,46rem)]">
		<Dialog.Header class="pr-8 text-left">
			<Dialog.Title class="font-display text-xl font-semibold tracking-tight">
				What’s new in Free AP Practice v2
			</Dialog.Title>
			<Dialog.Description class="sr-only">Choose a new feature to try.</Dialog.Description>
		</Dialog.Header>
		<div class="grid gap-3">
			{@render feature(
				resolve('app/lessons'),
				lessonPreview,
				'Lessons',
				'Get feedback as you work through a topic and pick up where you left off.'
			)}
			{#if assistantEnabled}
				{@render feature(
					resolve('app/dickie'),
					voicePreview,
					'Voice chat with Dickie',
					'Talk through a question and revisit the recap in chat. Included with Supporter.'
				)}
			{/if}
			{#if page.data.liveQuizzes}
				{@render feature(
					resolve('app/live'),
					livePreview,
					'Live quizzes',
					'Host a timed quiz or join your friends with a room code.'
				)}
			{/if}
		</div>
		<a class="w-fit text-sm text-primary hover:underline" href={resolve('changelog')}>
			View full changelog
		</a>
	</Dialog.Content>
</Dialog.Root>
