<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import CheckIcon from '@tabler/icons-svelte/icons/check';
	import AlertIcon from '@tabler/icons-svelte/icons/alert-circle';
	import { page } from '$app/state';
	import { onDestroy, onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Spinner } from '#lib/components/ui/spinner/index.js';
	import { authClient } from '#lib/auth/client.js';
	import { authCallbackUrl } from '#lib/auth/urls.js';
	import { resolveExternalPostAuthRedirect } from '#lib/auth/external-post-auth-redirect.js';
	import AuthSeoHead from '#lib/components/auth/auth-seo-head.svelte';

	let status = $state<'loading' | 'success' | 'error'>('loading');
	let errorMessage = $state('');
	let redirectTimer: ReturnType<typeof setTimeout> | undefined;
	let destroyed = false;

	const token = $derived(page.url.searchParams.get('token') ?? '');
	// Set at send time for Notes-originated signups; only honored when it
	// targets the configured Notes origin (see external-post-auth-redirect).
	const externalRedirect = $derived(
		resolveExternalPostAuthRedirect(page.url.searchParams.get('callbackURL'))
	);
	onDestroy(() => {
		destroyed = true;
		clearTimeout(redirectTimer);
	});

	onMount(async () => {
		if (!token) {
			status = 'error';
			errorMessage = 'This verification link is missing or invalid.';
			return;
		}
		try {
			const { error } = await authClient.verifyEmail({
				query: {
					token,
					callbackURL: externalRedirect ?? authCallbackUrl('app')
				}
			});
			if (error) {
				status = 'error';
				errorMessage = error.message ?? 'Verification failed';
				return;
			}
			if (destroyed) return;
			status = 'success';
			if (externalRedirect) {
				window.location.assign(externalRedirect);
				return;
			}
			redirectTimer = setTimeout(() => goto(resolve('app')), 2000);
		} catch {
			status = 'error';
			errorMessage = 'Network error. Please try again.';
		}
	});
</script>

<AuthSeoHead
	title="Verify Email | Free AP Practice"
	description="Verify your Free AP Practice account email address."
	path="/verify-email"
/>

<Card.Root class="text-center wrap-anywhere" aria-live="polite">
	<Card.Header>
		{#if status === 'loading'}
			<Spinner class="mx-auto" />
			<Card.Title><h1>Verifying your email…</h1></Card.Title>
		{:else if status === 'success'}
			<CheckIcon class="mx-auto" />
			<Card.Title><h1>Email verified!</h1></Card.Title>
			<Card.Description>Your account is confirmed. Redirecting you to the app...</Card.Description>
		{:else}
			<AlertIcon class="mx-auto text-destructive" />
			<Card.Title><h1>Verification failed</h1></Card.Title>
			<Card.Description>{errorMessage}</Card.Description>
		{/if}
	</Card.Header>
	{#if status === 'error'}
		<Card.Content class="flex flex-col gap-2">
			<a href={resolve('login')} class="text-sm underline underline-offset-4">Go to sign in</a>
			<a href={resolve('signup')} class="text-sm underline underline-offset-4">Create new account</a
			>
		</Card.Content>
	{/if}
</Card.Root>
