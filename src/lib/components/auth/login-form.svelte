<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import {
		FieldGroup,
		Field,
		FieldLabel,
		FieldDescription,
		FieldSeparator
	} from '#lib/components/ui/field/index.js';
	import { resolve } from '$app/paths';
	import { Input } from '#lib/components/ui/input/index.js';
	import { cn } from '#lib/utils.js';
	import type { HTMLAttributes } from 'svelte/elements';
	import { goto } from '$app/navigation';
	import { authClient } from '#lib/auth/client.js';
	import { requestVerificationEmail } from '#lib/auth/request-verification-email.js';
	import { authCallbackUrl, authCallbackUrlForAppPath, safeAppPath } from '#lib/auth/urls.js';
	import { resolveExternalPostAuthRedirect } from '#lib/auth/external-post-auth-redirect.js';
	import { page } from '$app/state';
	import { getSiteUrl } from '#lib/site-url.js';
	import GoogleLogo from '#lib/components/auth/google-logo.svelte';
	import { captureUserLoggedIn } from '#lib/client/activation-analytics.js';
	import { identifyPostHogUser } from '#lib/client/posthog-analytics.js';

	let { class: className, ...restProps }: HTMLAttributes<HTMLDivElement> = $props();

	const id = $props.id();
	const linkingPlugin = $derived(
		page.url.searchParams.has('sig') && page.url.searchParams.has('ba_param')
	);
	const redirectPath = $derived(safeAppPath(page.url.searchParams.get('redirect')));
	const callbackURL = $derived(authCallbackUrlForAppPath(redirectPath));
	// Absolute Notes-frontend URL (validated against PUBLIC_FREEAPNOTES_URL):
	// when present, a successful sign-in hands the browser back to Notes.
	const externalRedirect = $derived(
		resolveExternalPostAuthRedirect(page.url.searchParams.get('redirect'))
	);

	let email = $state('');
	let password = $state('');
	let errorMessage = $state('');
	let infoMessage = $state('');
	let needsVerification = $state(false);
	let loading = $state(false);
	let googleLoading = $state(false);
	let resending = $state(false);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		errorMessage = '';
		infoMessage = '';
		needsVerification = false;
		loading = true;
		try {
			const { data, error } = await authClient.signIn.email({
				email,
				password,
				callbackURL
			});
			if (error) {
				if (error.status === 403) {
					needsVerification = true;
					errorMessage =
						'Please verify your email before signing in. Check your inbox for a verification link.';
				} else {
					errorMessage = error.message ?? 'Login failed';
				}
				return;
			}
			if (linkingPlugin) {
				if (data?.redirect && typeof data.url === 'string') {
					window.location.assign(data.url);
				} else {
					errorMessage = 'Could not resume account linking. Start again from ChatGPT.';
				}
				return;
			}
			if (data?.user?.id) {
				identifyPostHogUser(data.user.id);
			}
			captureUserLoggedIn('email');
			if (externalRedirect) {
				window.location.assign(externalRedirect);
				return;
			}
			if (redirectPath === '/app/mobile-auth') {
				window.location.assign(redirectPath);
				return;
			}
			// Dynamic /app/... return path from login redirects.
			// goto rejects paths that don't match a route, so fall back to the app home.
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- redirectPath is a validated app path
			goto(redirectPath).catch(() => goto(resolve('app')));
		} catch {
			errorMessage = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}

	async function handleResendVerification() {
		if (!email || resending) return;
		errorMessage = '';
		infoMessage = '';
		resending = true;
		try {
			const { error: sendError } = await requestVerificationEmail(
				email,
				redirectPath,
				externalRedirect ?? undefined
			);
			if (sendError) {
				errorMessage = sendError;
				return;
			}
			infoMessage = 'Verification email sent. Check your inbox.';
		} finally {
			resending = false;
		}
	}

	async function handleGoogleSignIn() {
		if (googleLoading) return;
		errorMessage = '';
		googleLoading = true;
		try {
			const googleCallback = new URL(externalRedirect ?? callbackURL);
			googleCallback.searchParams.set('login', 'google');
			const googleNewUserCallback = new URL(
				externalRedirect ??
					(redirectPath === '/app/mobile-auth'
						? `${getSiteUrl()}${redirectPath}`
						: authCallbackUrl('app'))
			);
			googleNewUserCallback.searchParams.set('signup', 'google');
			const { error } = await authClient.signIn.social({
				provider: 'google',
				callbackURL: googleCallback.toString(),
				newUserCallbackURL: googleNewUserCallback.toString(),
				errorCallbackURL: linkingPlugin ? page.url.href : authCallbackUrl('login')
			});
			if (error) {
				const message = error.message ?? '';
				errorMessage =
					message.toLowerCase().replaceAll('_', ' ') === 'account not linked'
						? 'This email already has an account. Sign in with email and password, verify your email, then try Google again.'
						: message || 'Google sign-in failed';
			}
		} finally {
			googleLoading = false;
		}
	}
</script>

<div class={cn('w-full', className)} {...restProps}>
	<Card.Root>
		<Card.Header class="text-center">
			<Card.Title><h1>Welcome back</h1></Card.Title>
			<Card.Description class="wrap-anywhere">
				Sign in to pick up where you left off.
			</Card.Description>
		</Card.Header>
		<Card.Content
			><form onsubmit={handleSubmit}>
				<FieldGroup>
					<Field>
						<Button
							type="button"
							variant="outline"
							onclick={handleGoogleSignIn}
							disabled={googleLoading}
						>
							<GoogleLogo />
							{googleLoading ? 'Redirecting...' : 'Continue with Google'}
						</Button>
					</Field>
					<FieldSeparator class="*:data-[slot=field-separator-content]:bg-card">
						or use your email
					</FieldSeparator>
					{#if errorMessage}
						<p class="text-center text-sm text-destructive" role="alert">{errorMessage}</p>
					{/if}
					{#if infoMessage}
						<p class="text-center text-sm text-muted-foreground" role="status">{infoMessage}</p>
					{/if}
					{#if needsVerification}
						<Field>
							<Button
								type="button"
								variant="outline"
								onclick={handleResendVerification}
								disabled={resending || !email}
							>
								{resending ? 'Sending...' : 'Resend verification email'}
							</Button>
						</Field>
					{/if}
					<Field>
						<FieldLabel for="email-{id}">Email</FieldLabel>
						<Input
							id="email-{id}"
							type="email"
							placeholder="you@example.com"
							required
							bind:value={email}
							autocomplete="email"
						/>
					</Field>
					<Field>
						<div class="flex items-center">
							<FieldLabel for="password-{id}">Password</FieldLabel>
							<a
								href={resolve('forgot-password')}
								class="ms-auto text-sm underline-offset-4 hover:underline"
							>
								Forgot your password?
							</a>
						</div>
						<Input
							id="password-{id}"
							type="password"
							required
							bind:value={password}
							autocomplete="current-password"
						/>
					</Field>
					<Field>
						<Button type="submit" disabled={loading}>
							{loading ? 'Signing in...' : 'Sign in'}
						</Button>
						<FieldDescription class="text-center">
							Don't have an account?

							<a
								href={resolve(`signup?redirect=${encodeURIComponent(redirectPath)}`)}
								class="underline underline-offset-4">Sign up</a
							>
						</FieldDescription>
					</Field>
				</FieldGroup>
			</form></Card.Content
		>
		<Card.Footer>
			<FieldDescription class="text-center text-balance">
				By continuing, you agree to our

				<a href={resolve('terms')} class="underline underline-offset-4">Terms of Service</a>

				and

				<a href={resolve('privacy')} class="underline underline-offset-4">Privacy Policy</a>.
			</FieldDescription>
		</Card.Footer></Card.Root
	>
</div>
