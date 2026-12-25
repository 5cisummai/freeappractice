import { error } from '@sveltejs/kit';
import { getAgeConfirmedAt } from '#lib/dickie/personalization/profile.server.js';
import { auth } from '#lib/auth/server.js';
import { mcpResource } from '#lib/auth/mcp-config.server.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url, request, setHeaders }) => {
	setHeaders({ 'Cache-Control': 'no-store' });
	if (!mcpResource || !url.searchParams.has('sig')) error(404, 'No active connection request.');
	if (!locals.userId || !locals.user) error(401, 'Start the connection again from ChatGPT.');

	const clientId = url.searchParams.get('client_id')?.trim();
	if (!clientId) error(400, 'Missing client. Start the connection again from your AI client.');

	const client = await auth.api
		.getOAuthClientPublic({
			query: { client_id: clientId },
			headers: request.headers
		})
		.catch(() => null);
	if (!client) error(404, 'Unknown client. Start the connection again from your AI client.');

	return {
		email: locals.user.email,
		clientName: client.client_name?.trim() || clientId,
		eligible: locals.user.emailVerified && Boolean(await getAgeConfirmedAt(locals.userId)),
		persistent: url.searchParams.get('scope')?.split(' ').includes('offline_access') ?? false
	};
};
