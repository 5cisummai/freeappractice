import type { getTutorProfileViewForRequest } from '#lib/agent/access.server.js';
import { getUserCourses } from '#lib/users/model.server.js';

export async function getUserSettings(
	userId: string,
	profile: Awaited<ReturnType<typeof getTutorProfileViewForRequest>>
) {
	const selectedCourses = await getUserCourses(userId);
	return { selectedCourses, profile };
}
