<script lang="ts">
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

<div class="wrap-anywhere" aria-live="polite">
	{#if status === 'loading'}
		<Spinner class="mb-4 size-8" />
		<h1 class="text-4xl leading-tight font-medium tracking-tight text-balance">
			Verifying your email…
		</h1>
	{:else if status === 'success'}
		<CheckIcon class="mb-4 size-8" />
		<h1 class="text-4xl leading-tight font-medium tracking-tight text-balance">Email verified!</h1>
		<p class="mt-2 text-muted-foreground">
			Your account is confirmed. Redirecting you to the app...
		</p>
	{:else}
		<AlertIcon class="mb-4 size-8 text-destructive" />
		<h1 class="text-4xl leading-tight font-medium tracking-tight text-balance">
			Verification failed
		</h1>
		<p class="mt-2 text-muted-foreground">{errorMessage}</p>
		<div class="mt-8 flex flex-col gap-2">
			<a href={resolve('login')} class="text-sm underline underline-offset-4">Go to sign in</a>
			<a href={resolve('signup')} class="text-sm underline underline-offset-4">
				Create new account
			</a>
		</div>
	{/if}
</div>
