import type { RequestHandler } from './$types';
import { submitAppFeedback } from '#lib/feedback/server.js';

export const POST: RequestHandler = async ({ request, getClientAddress, locals }) => {
	return submitAppFeedback(
		request,
		request.headers.get('x-real-ip') ?? getClientAddress(),
		locals.userId
	);
};
