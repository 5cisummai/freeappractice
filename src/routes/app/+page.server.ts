import type { PageServerLoad } from './$types';
import { buildHomeDashboard } from '#lib/users/home-dashboard.server.js';
import { authorizeFeatureRequest, getPlanAccessForRequest } from '#lib/agent/access.server.js';
import { getCurrentStudyPlan, studyPlanForDay } from '#lib/agent/plans/store.server.js';
import { timezoneFromCookies } from '#lib/users/timezone.js';
import { formatDayInTimeZone } from '#lib/dates/calendar-day.js';

export const load: PageServerLoad = async ({ cookies, locals }) => {
	const userId = locals.userId!;
	const timeZone = timezoneFromCookies(cookies);
	const dashboardPromise = buildHomeDashboard(userId, timeZone);
	const planAccessPromise = getPlanAccessForRequest(locals, userId);
	const studyPlanAccessPromise = authorizeFeatureRequest({ locals }, userId, 'studyPlans');
	const studyPlanPromise = studyPlanAccessPromise.then((access) =>
		access.allowed ? getCurrentStudyPlan(userId) : Promise.resolve(null)
	);
	const [dashboard, planAccess, studyPlanAccess, studyPlan] = await Promise.all([
		dashboardPromise,
		planAccessPromise,
		studyPlanAccessPromise,
		studyPlanPromise
	]);
	const today = formatDayInTimeZone(new Date(), timeZone);
	return {
		...dashboard,
		today,
		planAccess,
		studyPlan: studyPlanForDay(studyPlan, today),
		canViewStudyPlan: studyPlanAccess.allowed
	};
};
