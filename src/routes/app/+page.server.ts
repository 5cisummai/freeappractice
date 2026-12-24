import type { PageServerLoad } from './$types';
import { buildHomeDashboard } from '#lib/users/home-dashboard.server.js';
import { timezoneFromCookies } from '#lib/users/timezone.js';

export const load: PageServerLoad = async ({ cookies, locals }) => {
	const userId = locals.userId!;
	const timeZone = timezoneFromCookies(cookies);
	return buildHomeDashboard(userId, timeZone);
};
