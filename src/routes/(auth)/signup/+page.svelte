<script lang="ts">
	import { onMount } from 'svelte';
	import { page } from '$app/state';
	import SignupForm from '#lib/components/auth/signup-form.svelte';
	import AuthSeoHead from '#lib/components/auth/auth-seo-head.svelte';
	import { Badge } from '#lib/components/ui/badge/index.js';
	import { HERO_BADGE_CLASS } from '#lib/components/marketing/hero-badge.js';
	import { captureSignupStarted } from '#lib/client/activation-analytics.js';
	import Atom2FilledIcon from '@tabler/icons-svelte/icons/atom-2-filled';

	const simsSignup = $derived(page.url.searchParams.get('sims') === '1');

	onMount(() => {
		captureSignupStarted('page');
	});
</script>

<AuthSeoHead
	title="Sign Up | Free AP Practice"
	description="Create your Free AP Practice account."
	path="/signup"
/>

{#if simsSignup}
	<div class="flex justify-center">
		<Badge variant="outline" class={HERO_BADGE_CLASS}>
			<Atom2FilledIcon class="size-3.5 text-primary" aria-hidden="true" />
			Sign up to use Sims
		</Badge>
	</div>
{/if}

<SignupForm />
