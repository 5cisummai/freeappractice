import { error } from '@sveltejs/kit';
import { getAgeConfirmedAt } from '#lib/agent/personalization/profile.server.js';
import { mcpResource } from '#lib/auth/mcp-config.server.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, setHeaders }) => {
	setHeaders({ 'Cache-Control': 'no-store' });
	if (!mcpResource || !url.searchParams.has('sig')) error(404, 'No active connection request.');
	if (!locals.userId || !locals.user) error(401, 'Start the connection again from ChatGPT.');
	return {
		email: locals.user.email,
		eligible: locals.user.emailVerified && Boolean(await getAgeConfirmedAt(locals.userId)),
		persistent: url.searchParams.get('scope')?.split(' ').includes('offline_access') ?? false
	};
};
