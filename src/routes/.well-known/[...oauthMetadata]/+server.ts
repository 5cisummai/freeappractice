import { auth } from '#lib/auth/server.js';
import type { RequestHandler } from './$types';

export const GET: RequestHandler = ({ request, params }) => {
	if (
		![
			'oauth-authorization-server',
			'oauth-authorization-server/api/auth',
			'oauth-protected-resource',
			'oauth-protected-resource/mcp'
		].includes(params.oauthMetadata)
	)
		return new Response(null, { status: 404 });
	return auth.handler(request);
};
