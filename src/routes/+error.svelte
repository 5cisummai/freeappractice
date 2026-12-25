<script lang="ts">
	import { page } from '$app/state';
	import { resolve } from '$app/paths';
	import ArrowRightIcon from '@tabler/icons-svelte/icons/arrow-right';
	import RefreshIcon from '@tabler/icons-svelte/icons/refresh';
	import { Button } from '#lib/components/ui/button/index.js';
	import Topbar from '#lib/components/layout/topbar.svelte';

	let status = $derived(page.status);
	let message = $derived.by(() => {
		switch (status) {
			case 401:
				return {
					title: 'Sign in to continue',
					description: 'Sign in to your Free AP Practice account to open this page.'
				};
			case 403:
				return {
					title: 'You don’t have access',
					description: 'Your account doesn’t have permission to view this page.'
				};
			case 404:
				return {
					title: 'Page not found',
					description:
						'We couldn’t find this page. It may have moved, or the link may be out of date.'
				};
			case 503:
				return {
					title: 'Temporarily unavailable',
					description: 'We can’t load this page right now. Please try again in a few minutes.'
				};
			default:
				return status >= 500
					? {
							title: 'Something went wrong',
							description:
								'We had trouble loading this page on our end. Please try again in a moment.'
						}
					: {
							title: 'We couldn’t open this page',
							description: 'Check the link or browse subjects to get back to practice.'
						};
		}
	});
</script>

<svelte:head>
	<title>{message.title} | Free AP Practice</title>
	<meta name="robots" content="noindex, nofollow" />
</svelte:head>

<Topbar />

<main
	id="main-content"
	class="flex min-h-[calc(100svh-3.5rem)] flex-col items-center justify-center bg-background px-5 pt-8 pb-20 text-center text-foreground"
>
	{#if status === 404}
		<svg
			aria-hidden="true"
			viewBox="0 0 300 160"
			class="mb-5 w-60 max-w-full sm:w-72"
			fill="none"
			stroke-linecap="round"
			stroke-linejoin="round"
		>
			<path
				d="M16 107c32 32 96 28 100-10 3-32-44-23-30 7 13 29 57 25 98-20"
				class="stroke-primary/70"
				stroke-width="2"
				stroke-dasharray="5 7"
			/>
			<g class="stroke-muted-foreground" stroke-width="1.6">
				<path d="M146 51 268 17 214 108 195 77Z" class="fill-muted" />
				<path d="m195 77-10 21 2-31 81-50Z" class="fill-primary/20" />
				<path d="m185 98 18-8-8-13Z" class="fill-primary/40" />
				<path d="M146 51 268 17 187 67Z" class="fill-background" />
				<path d="m195 77 73-60-54 91Z" class="fill-background" />
				<path d="m220 88 23-37m-26 34 12-19" class="stroke-muted-foreground/25" />
			</g>
			<path
				d="M126 30v12m-6-6h12m126 62v16m-8-8h16M54 68v8m-4-4h8"
				class="stroke-primary/60"
				stroke-width="2"
			/>
		</svg>
	{:else}
		<div aria-hidden="true" class="-my-4 size-56 sm:size-64">
			{#if status === 401 || status === 403}
				<img src="/illustrations/notebook.png" alt="" class="size-full dark:invert" />
			{:else}
				<img
					src={status === 503 ? '/illustrations/books.png' : '/illustrations/lightbulb.png'}
					alt=""
					class="size-full dark:invert"
				/>
			{/if}
		</div>
	{/if}

	<h1 class="font-display text-3xl font-medium tracking-tight text-balance sm:text-4xl">
		{message.title}
	</h1>
	<p class="mt-3 max-w-sm leading-6 text-pretty text-muted-foreground">{message.description}</p>

	<div class="mt-7 flex flex-wrap items-center justify-center gap-2">
		{#if status >= 500}
			<Button type="button" size="lg" onclick={() => window.location.reload()}>
				<RefreshIcon aria-hidden="true" /> Try again
			</Button>
		{:else if status === 401}
			<Button href={resolve('login')} size="lg">
				Sign in <ArrowRightIcon aria-hidden="true" />
			</Button>
		{:else if status === 403}
			<Button href={resolve('app')} size="lg">
				Go to dashboard <ArrowRightIcon aria-hidden="true" />
			</Button>
		{:else}
			<Button href={resolve('subjects')} size="lg">
				Browse subjects <ArrowRightIcon aria-hidden="true" />
			</Button>
		{/if}
		<Button href={resolve('/')} variant="ghost" size="lg">Go home</Button>
	</div>

	{#if status >= 500}
		<p class="mt-6 text-sm text-muted-foreground">
			Still stuck?
			<a
				href="mailto:support@freeappractice.org"
				class="underline underline-offset-4 hover:text-primary"
			>
				Contact support
			</a>
		</p>
	{/if}
</main>
