import type { RequestHandler } from './$types';
import { submitBugReport } from '#lib/bug-report/server.js';

export const POST: RequestHandler = async ({ request, getClientAddress, locals }) => {
	return submitBugReport(
		request,
		request.headers.get('x-real-ip') ?? getClientAddress(),
		locals.userId
	);
};
