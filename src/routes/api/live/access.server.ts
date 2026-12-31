import { createHash, randomBytes } from 'node:crypto';
import type { RequestEvent } from '@sveltejs/kit';
import { isLiveQuizzesEnabled } from '#lib/flags.js';
import { limitWithSlidingWindow } from '#lib/server/memory-rate-limit.server.js';

function digest(value: string) {
	return createHash('sha256').update(value).digest('hex');
}

export function throttle(identifier: string, limit: number, windowMs: number) {
	const result = limitWithSlidingWindow({ prefix: 'rate:live', identifier, limit, windowMs });
	if (!result.success) {
		return Response.json(
			{ error: 'Too many requests. Try again shortly.' },
			{
				status: 429,
				headers: {
					'Retry-After': String(Math.max(1, Math.ceil((result.reset - Date.now()) / 1000)))
				}
			}
		);
	}
}

export async function liveAccess({ request, cookies, locals, url }: RequestEvent) {
	if (!(await isLiveQuizzesEnabled()))
		return Response.json({ error: 'Live quizzes are unavailable.' }, { status: 404 });

	// A whole classroom may join or answer behind a single school IP.
	const ip = digest(request.headers.get('x-real-ip') ?? 'unknown');
	const blocked = throttle(`ip:${request.method}:${ip}`, 60, 1_000);
	if (blocked) return blocked;

	let token = cookies.get('live_guest');
	if (!token || !/^[A-Za-z0-9_-]{43}$/.test(token)) {
		if (request.method === 'GET' && !locals.userId) return new Response(null, { status: 204 });
		token = randomBytes(32).toString('base64url');
		cookies.set('live_guest', token, {
			path: '/api/live',
			httpOnly: true,
			secure: url.protocol === 'https:',
			sameSite: 'lax',
			maxAge: 24 * 60 * 60
		});
	}
	const guestId = digest(token);
	const userId = locals.userId ?? null;
	const player = userId ? `user:${userId}` : `guest:${guestId}`;
	const limit =
		request.method === 'GET'
			? throttle(`connect:${player}`, 10, 10_000)
			: throttle(`action:${player}`, 12, 1_000);
	return limit ?? { userId, guestId, name: locals.user?.name ?? '' };
}
