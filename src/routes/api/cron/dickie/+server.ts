import { CRON_SECRET } from '$app/env/private';
import type { RequestHandler } from './$types';
import { isAuthorizedCronRequest } from '#lib/auth/cron-auth.js';
import { checkUpcoming } from '#lib/dickie/proactive.server.js';
export const config = { maxDuration: 60 };
export const GET: RequestHandler = async ({ request }) => {
	if (!isAuthorizedCronRequest(request, CRON_SECRET)) return new Response(null, { status: 401 });
	return Response.json({ checked: await checkUpcoming() });
};
