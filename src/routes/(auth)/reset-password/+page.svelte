<script lang="ts">
	import * as Card from '#lib/components/ui/card/index.js';
	import { page } from '$app/state';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Field from '#lib/components/ui/field/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { goto } from '$app/navigation';
	import { authClient } from '#lib/auth/client.js';
	import { resolve } from '$app/paths';
	import {
		isPasswordWithinLimit,
		MIN_PASSWORD_LENGTH,
		PASSWORD_LENGTH_ERROR,
		PASSWORD_LENGTH_HINT
	} from '#lib/auth/password-policy.js';
	import AuthSeoHead from '#lib/components/auth/auth-seo-head.svelte';

	const token = $derived(page.url.searchParams.get('token') ?? '');

	let password = $state('');
	let confirmPassword = $state('');
	let loading = $state(false);
	let errorMessage = $state('');

	async function handleSubmit(e: SubmitEvent) {
		e.preventDefault();
		errorMessage = '';

		if (password !== confirmPassword) {
			errorMessage = 'Passwords do not match';
			return;
		}
		if (password.length < MIN_PASSWORD_LENGTH || !isPasswordWithinLimit(password)) {
			errorMessage = PASSWORD_LENGTH_ERROR;
			return;
		}

		loading = true;
		try {
			const { error } = await authClient.resetPassword({ token, newPassword: password });
			if (error) {
				errorMessage = error.message ?? 'Reset failed';
				return;
			}
			goto(resolve('login'));
		} catch {
			errorMessage = 'Network error. Please try again.';
		} finally {
			loading = false;
		}
	}
</script>

<AuthSeoHead
	title="Reset Password | Free AP Practice"
	description="Reset your Free AP Practice account password."
	path="/reset-password"
/>

<Card.Root>
	<Card.Header class="text-center">
		<Card.Title><h1>Choose a new password</h1></Card.Title>
		<Card.Description class="wrap-anywhere">
			Use a password you haven’t used before.
		</Card.Description>
	</Card.Header>
	<Card.Content>
		{#if !token}
			<div class="space-y-4 text-center">
				<p class="text-sm text-destructive">This reset link is missing or invalid.</p>

				<a href={resolve('forgot-password')} class="text-sm underline underline-offset-4"
					>Request a new link</a
				>
			</div>
		{:else}
			<form onsubmit={handleSubmit}>
				<Field.Group>
					{#if errorMessage}
						<p role="alert" class="text-center text-sm text-destructive">{errorMessage}</p>
					{/if}
					<Field.Field>
						<Field.Label for="password">New Password</Field.Label>
						<Input
							id="password"
							type="password"
							required
							bind:value={password}
							autocomplete="new-password"
						/>
					</Field.Field>
					<Field.Field>
						<Field.Label for="confirm">Confirm password</Field.Label>
						<Input
							id="confirm"
							type="password"
							required
							bind:value={confirmPassword}
							autocomplete="new-password"
						/>
						<Field.Description>
							{PASSWORD_LENGTH_HINT}
						</Field.Description>
					</Field.Field>
					<Field.Field>
						<Button type="submit" disabled={loading}>
							{loading ? 'Saving...' : 'Set new password'}
						</Button>
					</Field.Field>
				</Field.Group>
			</form>
		{/if}
	</Card.Content></Card.Root
>
