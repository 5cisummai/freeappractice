import { isHttpError, type RequestHandler } from '@sveltejs/kit';
import { liveAction } from '#lib/practice/live/room.server.js';
import { readJsonBody, RequestBodyTooLargeError } from '#lib/server/request-body.server.js';
import { logger } from '#lib/server/logger.js';
import { liveAccess, throttle } from './access.server.js';

export const POST: RequestHandler = async (event) => {
	const identity = await liveAccess(event);
	if (identity instanceof Response) return identity;
	const { request } = event;
	if (
		request.headers.get('content-type')?.split(';')[0].trim().toLowerCase() !== 'application/json'
	) {
		return Response.json({ error: 'Expected JSON.' }, { status: 415 });
	}

	let body: unknown;
	try {
		body = await readJsonBody(request, 4096);
	} catch (error) {
		if (error instanceof RequestBodyTooLargeError) {
			return Response.json({ error: error.message }, { status: 413 });
		}
		return Response.json({ error: 'Invalid JSON.' }, { status: 400 });
	}
	if (!body || typeof body !== 'object' || Array.isArray(body)) {
		return Response.json({ error: 'Expected a quiz action.' }, { status: 400 });
	}

	const action = body as Record<string, unknown>;
	if (action.action === 'create') {
		if (!identity.userId)
			return Response.json({ error: 'Sign in to host a quiz.' }, { status: 401 });
		const blocked = throttle(`create:${identity.userId}`, 10, 60_000);
		if (blocked) return blocked;
	}

	try {
		return Response.json(await liveAction(action, identity));
	} catch (error) {
		if (isHttpError(error))
			return Response.json({ error: error.body.message }, { status: error.status });
		logger.error('Live quiz action failed', { error });
		return Response.json({ error: 'Could not update the quiz room.' }, { status: 500 });
	}
};
