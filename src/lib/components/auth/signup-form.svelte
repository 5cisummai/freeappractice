<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { cn } from '#lib/utils.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import type { HTMLAttributes } from 'svelte/elements';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { authClient } from '#lib/auth/client.js';
	import { requestVerificationEmail } from '#lib/auth/request-verification-email.js';
	import { authCallbackUrl, authCallbackUrlForAppPath, safeAppPath } from '#lib/auth/urls.js';
	import {
		resolveExternalPostAuthRedirect,
		withQueryParam
	} from '#lib/auth/external-post-auth-redirect.js';
	import { page } from '$app/state';
	import { getSiteUrl } from '#lib/site-url.js';
	import GoogleLogo from '#lib/components/auth/google-logo.svelte';
	import {
		captureSignupCompleted,
		captureSignupStarted
	} from '#lib/client/activation-analytics.js';
	import { identifyPostHogUser } from '#lib/client/posthog-analytics.js';
	import { markOnboardingIntentInBrowser } from '#lib/onboarding.js';
	import {
		isPasswordWithinLimit,
		MIN_PASSWORD_LENGTH,
		PASSWORD_LENGTH_ERROR,
		PASSWORD_LENGTH_HINT
	} from '#lib/auth/password-policy.js';

	let {
		class: className,
		superSignup = false,
		...restProps
	}: HTMLAttributes<HTMLDivElement> & { superSignup?: boolean } = $props();

	let name = $state('');
	let email = $state('');
	let password = $state('');
	let confirmPassword = $state('');
	let errorMessage = $state('');
	let loading = $state(false);
	let googleLoading = $state(false);
	const redirectPath = $derived(safeAppPath(page.url.searchParams.get('redirect')));
	// Absolute Notes-frontend URL (validated against PUBLIC_FREEAPNOTES_URL):
	// verification/Google callbacks should land back in the Notes app.
	const externalRedirect = $derived(
		resolveExternalPostAuthRedirect(page.url.searchParams.get('redirect'))
	);
	const googleCallbackURL = $derived.by(() => {
		const url = new URL(externalRedirect ?? authCallbackUrlForAppPath(redirectPath));
		url.searchParams.set('login', 'google');
		return url.toString();
	});
	const googleNewUserCallbackURL = $derived(
		externalRedirect
			? withQueryParam(externalRedirect, 'signup', 'google')
			: redirectPath === '/app/mobile-auth'
				? `${getSiteUrl()}${redirectPath}${redirectPath.includes('?') ? '&' : '?'}signup=google`
				: `${authCallbackUrl('app')}?signup=google`
	);

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		errorMessage = '';
		markOnboardingIntentInBrowser(superSignup ? 'super' : 'free');

		if (password !== confirmPassword) {
			errorMessage = 'Passwords do not match';
			return;
		}
		if (password.length < MIN_PASSWORD_LENGTH || !isPasswordWithinLimit(password)) {
			errorMessage = PASSWORD_LENGTH_ERROR;
			return;
		}

		loading = true;
		captureSignupStarted('email');
		try {
			const { data, error } = await authClient.signUp.email({
				name,
				email,
				password,
				callbackURL: externalRedirect ?? authCallbackUrlForAppPath(redirectPath)
			});
			if (error) {
				errorMessage = error.message ?? 'Registration failed';
				return;
			}
			const userId = data?.user?.id;
			if (userId) {
				identifyPostHogUser(userId);
			}
			captureSignupCompleted('email');
			// Use Better Auth's awaited, rate-limited endpoint so delivery failures are recoverable.
			const { deliveryId, error: verificationError } = await requestVerificationEmail(
				email,
				redirectPath,
				externalRedirect ?? undefined
			);
			// Onboarding pending cookie is set server-side in databaseHooks.user.create.after.
			const emailSentQuery = `email=${encodeURIComponent(email)}&delivery=${encodeURIComponent(deliveryId)}&redirect=${encodeURIComponent(redirectPath)}${verificationError ? '&send=failed' : ''}`;

			const emailSentHref = `${resolve('email-sent')}?${emailSentQuery}`;

			// The base path is resolved above; only the encoded query string is appended.
			// eslint-disable-next-line svelte/no-navigation-without-resolve -- resolve() applied to route base
			goto(emailSentHref);
		} catch {
			errorMessage = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}

	async function handleGoogleSignIn() {
		if (googleLoading) return;
		errorMessage = '';
		markOnboardingIntentInBrowser(superSignup ? 'super' : 'free');
		googleLoading = true;
		captureSignupStarted('google');
		try {
			const { error } = await authClient.signIn.social({
				provider: 'google',
				requestSignUp: true,
				callbackURL: googleCallbackURL,
				errorCallbackURL: authCallbackUrl('signup'),
				newUserCallbackURL: googleNewUserCallbackURL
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
			<Card.Title><h1>Create your account</h1></Card.Title>
			<Card.Description class="wrap-anywhere">
				Save your progress and review missed questions.
			</Card.Description>
		</Card.Header>
		<Card.Content
			><form onsubmit={handleSubmit}>
				<Field.Group>
					<Field.Field>
						<Button
							type="button"
							variant="outline"
							onclick={handleGoogleSignIn}
							disabled={googleLoading}
						>
							<GoogleLogo />
							{googleLoading ? 'Redirecting...' : 'Continue with Google'}
						</Button>
					</Field.Field>
					<Field.Separator class="*:data-[slot=field-separator-content]:bg-card">
						or use your email
					</Field.Separator>
					{#if errorMessage}
						<p role="alert" class="text-center text-sm text-destructive">{errorMessage}</p>
					{/if}
					<Field.Field>
						<Field.Label for="name">Full name</Field.Label>
						<Input
							id="name"
							type="text"
							placeholder="John Doe"
							required
							maxlength={64}
							bind:value={name}
							autocomplete="name"
						/>
					</Field.Field>
					<Field.Field>
						<Field.Label for="email">Email</Field.Label>
						<Input
							id="email"
							type="email"
							placeholder="you@example.com"
							required
							bind:value={email}
							autocomplete="email"
						/>
					</Field.Field>
					<Field.Field>
						<div class="grid gap-4 sm:grid-cols-2">
							<Field.Field>
								<Field.Label for="password">Password</Field.Label>
								<Input
									id="password"
									type="password"
									required
									bind:value={password}
									autocomplete="new-password"
								/>
							</Field.Field>
							<Field.Field>
								<Field.Label for="confirm-password">Confirm password</Field.Label>
								<Input
									id="confirm-password"
									type="password"
									required
									bind:value={confirmPassword}
									autocomplete="new-password"
								/>
							</Field.Field>
						</div>
						<Field.Description>
							{PASSWORD_LENGTH_HINT}
						</Field.Description>
					</Field.Field>
					<Field.Field>
						<Button type="submit" disabled={loading}>
							{loading ? 'Creating account...' : 'Create account'}
						</Button>
						<Field.Description class="text-center">
							Already have an account?

							<a
								href={resolve(`login?redirect=${encodeURIComponent(redirectPath)}`)}
								class="underline underline-offset-4">Sign in</a
							>
						</Field.Description>
					</Field.Field>
				</Field.Group>
			</form></Card.Content
		>
		<Card.Footer>
			<Field.Description class="text-center text-balance">
				By continuing, you agree to our

				<a href={resolve('terms')} class="underline underline-offset-4">Terms of Service</a>

				and

				<a href={resolve('privacy')} class="underline underline-offset-4">Privacy Policy</a>.
			</Field.Description>
		</Card.Footer></Card.Root
	>
</div>
