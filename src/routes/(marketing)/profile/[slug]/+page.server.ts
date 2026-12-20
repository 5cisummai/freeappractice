import { error } from '@sveltejs/kit';
import { getPublicProfile } from '#lib/users/public-profile.server.js';
import type { PageServerLoad } from './$types';

export const prerender = false;

export const load: PageServerLoad = async ({ params, setHeaders }) => {
	setHeaders({ 'cache-control': 'private, no-store', 'x-robots-tag': 'noindex' });
	const profile = await getPublicProfile(params.slug);
	if (!profile) error(404, 'Profile not found');
	return { profile };
};
