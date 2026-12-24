import type { RequestEvent } from '@sveltejs/kit';
import { type TutorProfileView } from '#lib/dickie/personalization/types.js';
import { getPlanAccess } from '#lib/billing/subscriptions.server.js';
import { planHasFeature, type Feature } from '#lib/billing/plans.js';
import type { Plan, PlanAccess } from '#lib/billing/types.js';
import { getAssistantFeaturesEnabledForRequest } from '#lib/users/assistant-preferences.server.js';

export type { Feature };

export type AuthorizedFeatureContext = {
	userId: string;
	plan: Plan;
	profile: TutorProfileView;
};

export type FeatureAccessDecision =
	| ({ allowed: true } & AuthorizedFeatureContext)
	| {
			allowed: false;
			status: 403 | 503;
			code: 'assistant_disabled' | 'age_required' | 'plan_required';
			message: string;
	  };

/** Request-local profile read shared by feature access and product pages. */
export function getTutorProfileViewForRequest(
	locals: Pick<App.Locals, 'ageConfirmedAt' | 'tutorProfileView'>,
	userId: string
): Promise<TutorProfileView> {
	if (locals.tutorProfileView) return locals.tutorProfileView;
	const profilePromise = import('#lib/dickie/personalization/profile.server.js').then(
		({ getTutorProfileView }) => getTutorProfileView(userId)
	);
	locals.tutorProfileView = profilePromise;
	locals.ageConfirmedAt ??= profilePromise.then((profile) =>
		profile.ageConfirmedAt ? new Date(profile.ageConfirmedAt) : null
	);
	return profilePromise;
}

/** Request-local age check that avoids loading tutor profile relations. */
export function getAgeConfirmedAtForRequest(
	locals: Pick<App.Locals, 'ageConfirmedAt' | 'tutorProfileView'>,
	userId: string
): Promise<Date | null> {
	if (locals.ageConfirmedAt) return locals.ageConfirmedAt;
	if (locals.tutorProfileView) {
		return (locals.ageConfirmedAt = locals.tutorProfileView.then((profile) =>
			profile.ageConfirmedAt ? new Date(profile.ageConfirmedAt) : null
		));
	}
	return (locals.ageConfirmedAt = import('#lib/dickie/personalization/profile.server.js').then(
		({ getAgeConfirmedAt }) => getAgeConfirmedAt(userId)
	));
}

/** Request-local plan lookup shared by feature access and product pages. */
export function getPlanAccessForRequest(
	locals: Pick<App.Locals, 'planAccess'>,
	userId: string
): Promise<PlanAccess> {
	if (locals.planAccess) return locals.planAccess;
	return (locals.planAccess = getPlanAccess(userId));
}

/** Resolve request-path access in preferences, age, and plan order. */
export async function authorizeFeatureRequest(
	event: Pick<RequestEvent, 'locals'>,
	userId: string,
	feature: Feature
): Promise<FeatureAccessDecision> {
	if (
		feature !== 'memory' &&
		!(await getAssistantFeaturesEnabledForRequest(event.locals, userId))
	) {
		return {
			allowed: false,
			status: 403,
			code: 'assistant_disabled',
			message: 'Assistant features are disabled for this account.'
		};
	}

	if (!(await getAgeConfirmedAtForRequest(event.locals, userId))) {
		return {
			allowed: false,
			status: 403,
			code: 'age_required',
			message: 'You must be at least 13 to use personalized features.'
		};
	}

	const access = await getPlanAccessForRequest(event.locals, userId);
	if (!planHasFeature(access.plan, feature)) {
		return {
			allowed: false,
			status: 403,
			code: 'plan_required',
			message: 'This feature requires a plan upgrade.'
		};
	}

	return {
		allowed: true,
		userId,
		plan: access.plan,
		profile: await getTutorProfileViewForRequest(event.locals, userId)
	};
}
