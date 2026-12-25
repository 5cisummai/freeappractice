<script lang="ts">
	import { resolve } from '$app/paths';
	import { authClient } from '#lib/auth/client.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
	let pending = $state(false);
	let message = $state('');

	async function respond(accept: boolean) {
		pending = true;
		message = '';
		try {
			const result = await authClient.$fetch<{ url: string }>('/oauth2/consent', {
				method: 'POST',
				body: { accept }
			});
			if (result.data?.url) {
				window.location.assign(result.data.url);
				return;
			}
			message = 'Could not complete account linking. Start again from your AI client.';
		} catch {
			message = 'Could not reach Free AP Practice. Try again.';
		} finally {
			pending = false;
		}
	}
</script>

<svelte:head>
	<title>Connect {data.clientName} | Free AP Practice</title>
	<meta name="robots" content="noindex" />
</svelte:head>

<section class="mx-auto w-full max-w-md space-y-5 p-6">
	<h1 class="text-2xl font-semibold">Connect {data.clientName} to Free AP Practice</h1>
	<p class="text-muted-foreground">Signed in as {data.email}</p>
	<p>{data.clientName} can read your multiple-choice practice totals by course and unit.</p>
	{#if data.persistent}
		<p class="text-muted-foreground">This connection can stay active when you close this page.</p>
	{/if}
	{#if !data.eligible}
		<p>
			Verify your email and finish onboarding before connecting. Then restart from your AI client.
		</p>
		<Button href={resolve('/app')}>Open Free AP Practice</Button>
	{/if}
	<div class="flex gap-2">
		<Button variant="outline" disabled={pending} onclick={() => respond(false)}>Deny</Button>
		<Button disabled={pending || !data.eligible} onclick={() => respond(true)}>Allow</Button>
	</div>
	{#if message}
		<p role="alert" class="text-destructive">{message}</p>
	{/if}
</section>
