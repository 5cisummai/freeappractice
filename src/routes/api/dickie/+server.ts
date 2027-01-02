import { requestedThread } from '#lib/dickie/thread.server.js';
import { reactions } from '#lib/dickie/reactions.js';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { authorizeFeatureRequest } from '#lib/dickie/access.server.js';
import { readJsonBody } from '#lib/server/request-body.server.js';
import { limitDickie } from '#lib/tutor/rate-limit.server.js';
import { z } from 'zod';
import { applyProposal, memoryAllowed, proposalSchema } from '#lib/dickie/tools.server.js';
import {
	activeTurn,
	stopTurn,
	readHistory,
	recordAction,
	setReaction,
	steerTurn,
	takeProposal
} from '#lib/dickie/conversation.server.js';
import { dickieRequest } from '#lib/dickie/context.server.js';
import { respondToDickie } from '#lib/dickie/agent.server.js';
import { getCreditUsage } from '#lib/dickie/usage/credits.server.js';
import { formatCreditsFromMilli } from '#lib/dickie/usage/credits.js';

const handler = withAuthedHandler(
	async (event, userId) => {
		const access = await authorizeFeatureRequest(event, userId, 'dickie');
		if (!access.allowed)
			return Response.json({ error: access.message, code: access.code }, { status: access.status });
		const conversationId = await requestedThread(event.request, userId);
		if (!conversationId)
			return Response.json({ error: 'Conversation unavailable' }, { status: 404 });
		const { request, url } = event;
		if (request.method === 'GET') {
			const cursor = url.searchParams.get('before');
			const before = cursor === null ? undefined : Number(cursor);
			if (before !== undefined && (!Number.isInteger(before) || before < 1 || before > 2147483647))
				return Response.json({ error: 'Invalid cursor' }, { status: 400 });
			const active = before ? null : await activeTurn(userId, conversationId);
			const history = url.searchParams.has('status')
				? {}
				: await readHistory(userId, before, conversationId);
			return Response.json(
				{ ...history, active },
				{
					headers: { 'Cache-Control': 'private, no-store' }
				}
			);
		}
		if (!request.headers.get('content-type')?.startsWith('application/json'))
			return new Response(null, { status: 415 });
		const body = await readJsonBody(request, 36000).catch(() => null);
		if (request.method === 'PATCH') {
			const reaction = z
				.strictObject({
					id: z.string().min(1).max(128),
					role: z.enum(['user', 'assistant']),
					emoji: z.enum(reactions),
					active: z.boolean()
				})
				.safeParse(body);
			if (reaction.success) {
				const { id, role, emoji, active } = reaction.data;
				const saved = await setReaction(userId, id, role, emoji, active, conversationId);
				return new Response(null, { status: saved ? 204 : 404 });
			}
			const stop = z.strictObject({ stop: z.uuid() }).safeParse(body);
			if (stop.success) {
				await stopTurn(userId, stop.data.stop, conversationId);
				return new Response(null, { status: 204 });
			}
			const steering = z.strictObject({ steer: z.uuid() }).safeParse(body);
			if (steering.success) {
				await steerTurn(userId, steering.data.steer, conversationId);
				return new Response(null, { status: 204 });
			}
			const decision = z.strictObject({ id: z.uuid(), approve: z.boolean() }).safeParse(body);
			if (!decision.success) return Response.json({ error: 'Invalid decision' }, { status: 400 });
			const { id, approve } = decision.data;
			const proposal = proposalSchema.safeParse(await takeProposal(userId, id, conversationId));
			if (!proposal.success)
				return Response.json({ error: 'Proposal unavailable or expired' }, { status: 409 });
			if (approve) {
				if (proposal.data.kind === 'memory' && !memoryAllowed(access.profile))
					return Response.json({ error: 'Memory disabled' }, { status: 403 });
				await applyProposal(userId, id, proposal.data);
				return Response.json({
					applied: true,
					part: await recordAction(userId, id, proposal.data, conversationId)
				});
			}
			return Response.json({ applied: approve });
		}
		const parsed = dickieRequest.safeParse(body);
		if (!parsed.success) return Response.json({ error: 'Invalid Dickie message' }, { status: 400 });
		// Signed-in users fail open when Redis is degraded (see limitRequests).
		const limit = await limitDickie(request, userId);
		if (!limit.allowed)
			return Response.json(
				{ error: 'You are sending messages too fast. Please try again in a few minutes.' },
				{ status: 429 }
			);
		const credits = await getCreditUsage(userId, access.plan);
		if (credits.limit !== null && credits.used >= credits.limit)
			return Response.json(
				{
					error: `You've used all ${formatCreditsFromMilli(credits.limit)} Dickie credits this month. They reset on the 1st.`,
					code: 'credits_exhausted'
				},
				{ status: 429 }
			);
		return respondToDickie(
			userId,
			access.profile,
			parsed.data,
			credits.month,
			access.plan,
			conversationId
		);
	},
	{ logLabel: 'Dickie request failed', errorMessage: 'Unable to load Dickie' }
);
export const GET = handler;
export const POST = handler;
export const PATCH = handler;
