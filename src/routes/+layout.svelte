<script lang="ts">
	import './layout.css';
	import GoogleOneTapPrompt from '#lib/components/auth/google-one-tap-prompt.svelte';
	import AnalyticsConsentBanner from '#lib/components/layout/analytics-consent-banner.svelte';
	import { privacy } from '#lib/client/privacy.svelte.js';
	import { afterNavigate, beforeNavigate, goto } from '$app/navigation';
	import { page } from '$app/state';
	import { invalidateAppSubtree } from '#lib/client/invalidate-data.js';
	import { DEFAULT_THEME } from '#lib/client/theme.svelte.js';
	import { ModeWatcher } from 'mode-watcher';
	import { onMount } from 'svelte';
	import {
		parseTimezone,
		TIMEZONE_COOKIE_MAX_AGE,
		TIMEZONE_COOKIE_NAME
	} from '#lib/users/timezone.js';

	import {
		capturePostHogPageleave,
		capturePostHogPageview
	} from '#lib/client/posthog-analytics.js';
	import { ACCOUNT_DELETED_QUERY } from '#lib/auth/urls.js';
	import { Toaster } from '#lib/components/ui/sonner/index.js';
	import { toast } from 'svelte-sonner';

	let { children, data } = $props();
	const isDesmosSandbox = $derived(page.url.pathname.startsWith('/desmos-sandbox'));

	beforeNavigate(({ from, shallow, type }) => {
		if (shallow && type === 'goto') return;
		if (from?.url.href) capturePostHogPageleave(from.url.href);
	});

	afterNavigate(({ to, shallow, type }) => {
		if (shallow && type === 'goto') return;
		capturePostHogPageview(to?.url.href);
	});

	function notifyAccountDeletedIfNeeded() {
		if (page.url.searchParams.get(ACCOUNT_DELETED_QUERY) !== '1') return;
		toast.success('Account deleted successfully');
		const url = new URL(page.url.href);
		url.searchParams.delete(ACCOUNT_DELETED_QUERY);
		// Pathname is the current resolved route; only the query string changes.
		goto(`${url.pathname}${url.search}${url.hash}`, {
			shallow: true,
			replace: true,
			state: page.state
		});
	}

	onMount(() => {
		notifyAccountDeletedIfNeeded();
		privacy.init();

		const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
		const existing = parseTimezone(
			document.cookie
				.split('; ')
				.find((part) => part.startsWith(`${TIMEZONE_COOKIE_NAME}=`))
				?.slice(TIMEZONE_COOKIE_NAME.length + 1)
		);
		if (timeZone && existing !== timeZone) {
			const secure = window.location.protocol === 'https:' ? '; Secure' : '';
			document.cookie = `${TIMEZONE_COOKIE_NAME}=${encodeURIComponent(timeZone)}; path=/; max-age=${TIMEZONE_COOKIE_MAX_AGE}; SameSite=Lax${secure}`;
			if (window.location.pathname.startsWith('/app')) {
				void invalidateAppSubtree();
			}
		}
	});
</script>

<svelte:head>
	<link rel="icon" href="/logo.png" />
</svelte:head>
{#if !isDesmosSandbox}
	<a
		href="#main-content"
		class="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-100 focus:rounded-md focus:border focus:border-border focus:bg-background focus:px-4 focus:py-2 focus:text-sm focus:font-medium focus:text-foreground focus:shadow-lg focus:ring-2 focus:ring-ring focus:outline-none"
	>
		Skip to main content
	</a>
{/if}
<ModeWatcher defaultMode={DEFAULT_THEME} />
{#if !isDesmosSandbox}
	<Toaster />
	<GoogleOneTapPrompt />
	<AnalyticsConsentBanner />
{/if}
{#if data.previewBeta && !isDesmosSandbox}
	<aside
		class="relative z-30 bg-amber-100 px-4 py-2 text-center text-sm text-amber-950 dark:bg-amber-950 dark:text-amber-100"
	>
		<strong>Beta preview.</strong> Your activity here won’t sync back to the main site.
	</aside>
{/if}
{@render children()}
