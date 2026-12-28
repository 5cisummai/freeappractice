import { error, redirect } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const prerender = false;

export const load: PageServerLoad = async ({ parent }) => {
	const { liveQuizzes, userId } = await parent();
	if (!liveQuizzes) error(404, 'Live quizzes are unavailable.');
	if (userId) redirect(303, '/app/live');
};
