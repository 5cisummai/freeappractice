import { isFrqPracticeEnabled } from '#lib/flags.js';
import { getUserDashboardProfileOrFail } from '#lib/users/profile.server.js';
import { getDashboardProgress, getDashboardStats } from '#lib/users/dashboard-queries.server.js';
export async function loadUserDashboardData(userId: string, timeZone: string | undefined) {
	const [frqEnabled, user] = await Promise.all([
		isFrqPracticeEnabled(),
		getUserDashboardProfileOrFail(userId)
	]);

	const [stats, progress] = await Promise.all([
		getDashboardStats(userId, user.createdAt, timeZone, frqEnabled),
		getDashboardProgress(userId, user.progress, frqEnabled)
	]);

	return {
		stats,
		progress,
		frqEnabled,
		selectedCourses: user.courses ?? []
	};
}
