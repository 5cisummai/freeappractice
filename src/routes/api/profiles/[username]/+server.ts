import { error, json } from '@sveltejs/kit';
import { getPublicProfile } from '#lib/users/public-profile.server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = async ({ params }) => {
	const profile = await getPublicProfile(params.username);
	if (!profile) error(404, 'Profile not found');
	return json(profile);
};
