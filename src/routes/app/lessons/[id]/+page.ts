import { error } from '@sveltejs/kit';
import type { LessonDetail } from '#lib/lessons/store.server.js';
import type { PageLoad } from './$types';

export const load: PageLoad = async ({ fetch, params }) => {
	const response = await fetch('/api/me/lessons/' + encodeURIComponent(params.id));
	if (response.status === 403 && (await response.json()).code === 'plan_required') {
		return { lesson: null };
	}
	if (!response.ok) error(response.status, 'Could not open this lesson.');
	const { lesson }: { lesson: LessonDetail } = await response.json();
	return { lesson };
};
