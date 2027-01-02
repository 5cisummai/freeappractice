import { requestedThread } from '#lib/dickie/thread.server.js';
import { attachLiveMeter } from '#lib/dickie/live-meter.server.js';
import { scheduleBackgroundTask } from '#lib/server/background-task.server.js';
import { logger } from '#lib/server/logger.js';
import { z } from 'zod';
import { and, eq, sql } from 'drizzle-orm';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { authorizeFeatureRequest } from '#lib/dickie/access.server.js';
import { getCreditUsage, refundCredits, reserveCredits } from '#lib/dickie/usage/credits.server.js';
import { getDatabase } from '#lib/server/db/db.js';
import { usageRollups as usage } from '#lib/server/db/schema.js';
import { readJsonBody } from '#lib/server/request-body.server.js';
import { limitDickie } from '#lib/tutor/rate-limit.server.js';
import { LIVE_START_RESERVE } from '#lib/dickie/live.js';
import { liveVoices, connectLive, recapId, recapToken } from '#lib/dickie/live.server.js';
import { clearLiveHold, saveLiveHold } from '#lib/dickie/live-hold.server.js';
import { buildDickieContext } from '#lib/dickie/context.server.js';
import { readHistory } from '#lib/dickie/conversation.server.js';

export const config = { maxDuration: 360 };

const offer = z.strictObject({
	voice: z.number().int().nonnegative(),
	sdp: z
		.string()
		.startsWith('v=0')
		.regex(/^m=audio /m)
		.refine((s) => !/^m=(?!audio |application )/m.test(s))
});
const fail = (status: number, error: string) => Response.json({ error }, { status });

export const POST = withAuthedHandler(
	async (event, userId) => {
		const { request } = event;
		if (!request.headers.get('content-type')?.startsWith('application/json'))
			return fail(415, 'Expected JSON.');
		const access = await authorizeFeatureRequest(event, userId, 'dickie');
		if (!access.allowed) return fail(access.status, access.message);
		const conversationId = await requestedThread(event.request, userId);
		if (!conversationId)
			return Response.json({ error: 'Conversation unavailable' }, { status: 404 });
		const parsed = offer.safeParse(await readJsonBody(request, 65536).catch(() => null));
		if (!parsed.success) return fail(400, 'Invalid voice session.');
		const voice = liveVoices()[parsed.data.voice];
		if (!voice) return fail(503, 'This voice is unavailable.');
		if (!(await limitDickie(request, userId)).allowed)
			return fail(429, 'Please wait before calling again.');
		const { month, limit, used } = await getCreditUsage(userId, access.plan);
		const exhausted = () => fail(403, 'Not enough Dickie credits for a live call.');
		if (limit !== null && used + LIVE_START_RESERVE > limit) return exhausted();
		const [study, history] = await Promise.all([
			buildDickieContext(userId, access.profile, 'AP tutoring', { page: 'dickie' }),
			readHistory(userId, undefined, conversationId)
		]);
		const chat = history.messages
			.slice(-6)
			.map(({ role, content }) => ({ role, content: content.slice(0, 600) }));
		const db = getDatabase();
		// Reserve the live minimum plus recap and fallback-chat credits so the call cannot spend them.
		if (!(await reserveCredits(userId, month, LIVE_START_RESERVE, limit))) return exhausted();
		const token = recapToken(userId, conversationId);
		const holdId = recapId(userId, token, conversationId);
		try {
			if (!holdId) throw new Error('Live recap token missing');
			await saveLiveHold(userId, holdId, month, conversationId);
			const { sdp, sessionId } = await connectLive(
				parsed.data.sdp,
				voice.id,
				{ study, chat },
				request.signal
			);
			const meter = await attachLiveMeter(sessionId, async (delta) => {
				const next = sql`${usage.creditsMilli} + ${delta}`;
				const [row] = await db
					.update(usage)
					.set({
						creditsMilli:
							limit === null || delta < 0
								? next
								: sql`greatest(${usage.creditsMilli}, least(${limit}, ${next}))`,
						updatedAt: new Date()
					})
					.where(and(eq(usage.userId, userId), eq(usage.month, month)))
					.returning({ used: usage.creditsMilli });
				return limit === null ? null : limit - row.used;
			});
			scheduleBackgroundTask(meter.done);
			return Response.json({ sdp, token }, { headers: { 'Cache-Control': 'no-store' } });
		} catch (error) {
			// SDK errors can include the SDP and study context. Only log diagnostic fields.
			logger.error('Dickie Live session creation failed', {
				name: error instanceof Error ? error.name : 'UnknownError',
				status: error instanceof Error && 'statusCode' in error ? error.statusCode : undefined,
				param: z
					.object({ data: z.object({ error: z.object({ param: z.string() }) }) })
					.safeParse(error).data?.data.error.param
			});
			if (holdId) await clearLiveHold(userId, holdId, conversationId).catch(() => undefined);
			await refundCredits(userId, month, LIVE_START_RESERVE);
			return fail(502, 'Dickie could not start the call. Your credits were returned.');
		}
	},
	{ logLabel: 'Dickie Live session failed', errorMessage: 'Unable to start Dickie Live.' }
);
