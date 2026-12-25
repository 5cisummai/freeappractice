import type { PageLoad } from './$types';
import type { LessonSummary } from '#lib/lessons/store.server.js';

export const load: PageLoad = async ({ fetch }) => {
	const response = await fetch('/api/me/lessons');
	if (!response.ok)
		return { lessons: [], dickieAllowed: false, planIncludesDickie: false, failed: true };
	const result: {
		lessons: LessonSummary[];
		dickie: { allowed: boolean; planIncludesDickie: boolean };
	} = await response.json();
	return {
		lessons: result.lessons,
		dickieAllowed: result.dickie.allowed,
		planIncludesDickie: result.dickie.planIncludesDickie,
		failed: false
	};
};
