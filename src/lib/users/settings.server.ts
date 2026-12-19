import { isSuperFreeBetaEnabled } from '#lib/flags.js';
import { getSuperBillingView } from '#lib/billing/subscriptions.server.js';
import type {
	getPlanAccessForRequest,
	getTutorProfileViewForRequest
} from '#lib/agent/access.server.js';
import { getUserCourses } from '#lib/users/model.server.js';

export async function getUserSettings(
	userId: string,
	planAccess: Awaited<ReturnType<typeof getPlanAccessForRequest>>,
	profile: Awaited<ReturnType<typeof getTutorProfileViewForRequest>>
) {
	const [selectedCourses, freeBetaEnabled, billing] = await Promise.all([
		getUserCourses(userId),
		isSuperFreeBetaEnabled(),
		getSuperBillingView(userId)
	]);
	return { selectedCourses, planAccess, freeBetaEnabled, profile, billing };
}
