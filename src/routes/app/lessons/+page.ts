import type { PageLoad } from './$types';
import type { LessonSummary } from '#lib/lessons/store.server.js';

export const load: PageLoad = async ({ fetch }) => {
	const response = await fetch('/api/me/lessons');
	if (!response.ok) return { lessons: [], pipAllowed: false, failed: true };
	const result: { lessons: LessonSummary[]; pip: { allowed: boolean } } = await response.json();
	return { lessons: result.lessons, pipAllowed: result.pip.allowed, failed: false };
};
