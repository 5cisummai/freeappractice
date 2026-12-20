import type { RequestEvent } from '@sveltejs/kit';
import { getAssistantFeaturesEnabledForRequest } from '#lib/users/assistant-preferences.server.js';
import { type TutorProfileView } from '#lib/agent/personalization/types.js';

export type SuperFeature = 'pip' | 'studyPlans' | 'memory';

export type AuthorizedFeatureContext = {
	userId: string;
	profile: TutorProfileView;
};

export type FeatureAccessDecision =
	| ({ allowed: true } & AuthorizedFeatureContext)
	| {
			allowed: false;
			status: 403 | 503;
			code: 'assistant_disabled' | 'age_required';
			message: string;
	  };

/** Request-local profile read shared by feature access and product pages. */
export function getTutorProfileViewForRequest(
	locals: Pick<App.Locals, 'ageConfirmedAt' | 'tutorProfileView'>,
	userId: string
): Promise<TutorProfileView> {
	if (locals.tutorProfileView) return locals.tutorProfileView;
	const profilePromise = import('#lib/agent/personalization/profile.server.js').then(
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
	return (locals.ageConfirmedAt = import('#lib/agent/personalization/profile.server.js').then(
		({ getAgeConfirmedAt }) => getAgeConfirmedAt(userId)
	));
}

/** Resolve request-path access in preferences and age order. */
export async function authorizeFeatureRequest(
	event: Pick<RequestEvent, 'locals'>,
	userId: string,
	feature: SuperFeature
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

	return {
		allowed: true,
		userId,
		profile: await getTutorProfileViewForRequest(event.locals, userId)
	};
}
