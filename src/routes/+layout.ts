import { browser } from '$app/env';
import type { LayoutLoad } from './$types';

export const prerender = true;

// Static marketing pages have no runtime server load. Refresh their public switches on hydration.
export const load: LayoutLoad = async ({ data, fetch }) => {
	if (!browser || !data.prerendered) return data;
	try {
		const response = await fetch('/api/features');
		if (!response.ok) throw new Error(String(response.status));
		const { previewBeta, supporterCodeOnly, liveQuizzes }: Pick<
			typeof data,
			'previewBeta' | 'supporterCodeOnly' | 'liveQuizzes'
		> = await response.json();
		return { ...data, previewBeta, supporterCodeOnly, liveQuizzes };
	} catch (error) {
		console.warn('Could not refresh page features', error);
		return data;
	}
};
