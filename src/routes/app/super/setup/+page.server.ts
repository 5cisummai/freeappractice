import { redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';
import { ONBOARDING_COOKIE_NAME, readOnboardingState } from '#lib/onboarding.js';

export const load: PageServerLoad = async ({ cookies }) => {
	const onboardingState = readOnboardingState(cookies.get(ONBOARDING_COOKIE_NAME));
	throw redirect(303, onboardingState.status === 'pending' ? '/app/onboarding' : '/app');
};
