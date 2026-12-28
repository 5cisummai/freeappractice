import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ parent }) => {
	if (!(await parent()).liveQuizzes) error(404, 'Live quizzes are unavailable.');
};
