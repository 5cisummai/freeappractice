import { fail, redirect } from '@sveltejs/kit';
import type { Actions, PageServerLoad } from './$types';
import {
	ONBOARDING_COOKIE_NAME,
	ONBOARDING_PENDING_COOKIE_OPTIONS,
	readOnboardingState,
	serializeCompletedOnboarding
} from '#lib/onboarding.js';
import { completeOnboarding } from '#lib/users/onboarding.server.js';
import { getUserCourses } from '#lib/users/model.server.js';
import { getTutorProfileViewForRequest } from '#lib/dickie/access.server.js';

export const load: PageServerLoad = async ({ cookies, url, locals }) => {
	const currentState = readOnboardingState(cookies.get(ONBOARDING_COOKIE_NAME));
	const isReset = url.searchParams.get('reset') === '1';
	const [selectedCourses, profile] = await Promise.all([
		getUserCourses(locals.userId!),
		getTutorProfileViewForRequest(locals, locals.userId!)
	]);

	if (isReset) {
		cookies.set(ONBOARDING_COOKIE_NAME, 'pending', ONBOARDING_PENDING_COOKIE_OPTIONS);
	}

	if (currentState.status !== 'pending' && !isReset && profile.ageConfirmedAt) {
		throw redirect(303, '/app');
	}

	return {
		selectedCourses,
		selectedGoals: currentState.goals,
		ageConfirmedAt: profile.ageConfirmedAt,
		userName: locals.user?.name ?? '',
		userEmail: locals.user?.email ?? ''
	};
};

export const actions: Actions = {
	default: async ({ cookies, request, locals }) => {
		// Form actions run before the /app layout guard, so an expired session reaches here.
		if (!locals.userId) {
			return fail(401, {
				error: 'Your session expired. Sign in again, then press Finish setup to save your choices.',
				signInRequired: true
			});
		}

		const formData = await request.formData();
		const result = await completeOnboarding(locals.userId, {
			courses: formData.getAll('courses'),
			goals: formData.getAll('goals')
		});
		if (!result.ok) return fail(400, { error: result.error });

		cookies.set(ONBOARDING_COOKIE_NAME, serializeCompletedOnboarding(result.state.goals), {
			...ONBOARDING_PENDING_COOKIE_OPTIONS
		});

		throw redirect(303, '/app');
	}
};
