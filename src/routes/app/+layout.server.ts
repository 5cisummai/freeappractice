import { getProfileSettings } from '#lib/users/public-profile.server.js';
import { getUserSettings } from '#lib/users/settings.server.js';
import { redirect } from '@sveltejs/kit';
import type { LayoutServerLoad } from './$types';
import { APP_LAYOUT_DEPENDENCY } from '#lib/client/invalidate-data.js';
import { isAdminUser } from '#lib/auth/admin.server.js';
import {
	getPlanAccessForRequest,
	getTutorProfileViewForRequest
} from '#lib/agent/access.server.js';
import {
	ONBOARDING_COOKIE_NAME,
	ONBOARDING_PENDING_COOKIE_OPTIONS,
	readOnboardingState
} from '#lib/onboarding.js';
import { getAssistantFeaturesEnabledForRequest } from '#lib/users/assistant-preferences.server.js';
import { getCreditUsage } from '#lib/agent/usage/credits.server.js';
import { PLAN_DEFINITIONS, planLimit } from '#lib/billing/plans.js';
import { getPolarBillingSummary } from '#lib/billing/polar.server.js';
import { polarConfigured } from '#lib/auth/server.js';
import { isSuperFreeBetaEnabled } from '#lib/flags.js';

export const load: LayoutServerLoad = async ({ cookies, depends, locals, url }) => {
	depends(APP_LAYOUT_DEPENDENCY);

	if (!locals.session) {
		throw redirect(302, `/login?redirect=${encodeURIComponent(url.pathname + url.search)}`);
	}

	const isOnboarding = url.pathname.endsWith('/onboarding');

	if (url.searchParams.get('signup') === 'google') {
		// Idempotent: user.create.after already set this; keep for older sessions / race safety.
		cookies.set(ONBOARDING_COOKIE_NAME, 'pending', ONBOARDING_PENDING_COOKIE_OPTIONS);
		if (!isOnboarding) {
			throw redirect(303, '/app/onboarding?signup=google');
		}
	}

	const onboardingState = readOnboardingState(cookies.get(ONBOARDING_COOKIE_NAME));
	if (onboardingState.status === 'pending' && !isOnboarding) {
		const authQuery = url.searchParams.get('login') === 'google' ? '?login=google' : '';
		throw redirect(303, `/app/onboarding${authQuery}`);
	}

	const userId = locals.userId!;
	const [assistantFeaturesEnabled, superFreeBeta] = await Promise.all([
		getAssistantFeaturesEnabledForRequest(locals, userId),
		isSuperFreeBetaEnabled()
	]);
	const superOffer: 'checkout' | 'free_beta' | null = superFreeBeta
		? 'free_beta'
		: polarConfigured
			? 'checkout'
			: null;

	return {
		settings: url.searchParams.has('settings') ? await loadSettings() : null,
		user: locals.user!,
		isAdmin: isAdminUser(locals.user),
		assistantFeaturesEnabled,
		superOffer
	};

	async function loadSettings() {
		const [profile, publicProfile, access] = await Promise.all([
			getTutorProfileViewForRequest(locals, userId),
			getProfileSettings(userId),
			getPlanAccessForRequest(locals, userId)
		]);
		const features = PLAN_DEFINITIONS[access.plan].features;
		const billing = await getPolarBillingSummary(userId, access.accessReason);
		return {
			...(await getUserSettings(userId, profile)),
			publicProfile,
			features,
			planLabel: PLAN_DEFINITIONS[access.plan].label,
			billing,
			superOffer,
			credits:
				planLimit(access.plan, 'monthlyCredits') !== 0
					? await getCreditUsage(userId, access.plan)
					: null,
			defaultPracticeMode: cookies.get('practice_default_mode') === 'frq' ? 'frq' : 'mcq',
			showQuizTimer: cookies.get('practice_hide_quiz_timer') !== '1',
			defaultQuizCount: Math.max(1, Math.min(50, Number(cookies.get('practice_quiz_count')) || 10)),
			user: locals.user!
		};
	}
};
