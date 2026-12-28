import { error } from '@sveltejs/kit';
import type { PageServerLoad } from './$types';

export const prerender = false;

export const load: PageServerLoad = async ({ parent, params }) => {
	const { liveQuizzes } = await parent();
	if (!liveQuizzes || !/^[a-z0-9]{6}$/i.test(params.code)) error(404, 'Quiz room not found.');
	return { code: params.code.toUpperCase() };
};
