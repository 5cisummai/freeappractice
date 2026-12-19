import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { authorizeFeatureRequest } from '#lib/agent/access.server.js';
import { readJsonBody } from '#lib/server/request-body.server.js';
import { limitGenericTutor } from '#lib/tutor/rate-limit.server.js';
import { z } from 'zod';
import { applyProposal, memoryAllowed, proposalSchema } from '#lib/pip/tools.server.js';
import { readHistory, takeProposal } from '#lib/pip/conversation.server.js';
import { pipRequest } from '#lib/pip/context.server.js';
import { respondToPip } from '#lib/pip/agent.server.js';

const handler = withAuthedHandler(
	async (event, userId) => {
		const access = await authorizeFeatureRequest(event, userId, 'pip');
		if (!access.allowed)
			return Response.json({ error: access.message, code: access.code }, { status: access.status });
		const { request, url } = event;
		if (request.method === 'GET') {
			const cursor = url.searchParams.get('before');
			const before = cursor === null ? undefined : Number(cursor);
			if (before !== undefined && (!Number.isInteger(before) || before < 1 || before > 2147483647))
				return Response.json({ error: 'Invalid cursor' }, { status: 400 });
			return Response.json(await readHistory(userId, before), {
				headers: { 'Cache-Control': 'private, no-store' }
			});
		}
		if (!request.headers.get('content-type')?.startsWith('application/json'))
			return new Response(null, { status: 415 });
		const body = await readJsonBody(request, 36000).catch(() => null);
		if (request.method === 'PATCH') {
			const decision = z.strictObject({ id: z.uuid(), approve: z.boolean() }).safeParse(body);
			if (!decision.success) return Response.json({ error: 'Invalid decision' }, { status: 400 });
			const { id, approve } = decision.data;
			const proposal = proposalSchema.safeParse(await takeProposal(userId, id));
			if (!proposal.success)
				return Response.json({ error: 'Proposal unavailable or expired' }, { status: 409 });
			if (approve) {
				if (proposal.data.kind === 'memory' && !memoryAllowed(access.profile))
					return Response.json({ error: 'Memory disabled' }, { status: 403 });
				await applyProposal(userId, id, proposal.data);
			}
			return Response.json({ applied: approve });
		}
		const parsed = pipRequest.safeParse(body);
		if (!parsed.success) return Response.json({ error: 'Invalid Pip message' }, { status: 400 });
		const limit = await limitGenericTutor(request, userId);
		if (limit.degraded || !limit.allowed)
			return Response.json(
				{ error: 'Please try again later.' },
				{ status: limit.degraded ? 503 : 429 }
			);
		return respondToPip(userId, access.profile, parsed.data, request.signal);
	},
	{ logLabel: 'Pip request failed', errorMessage: 'Unable to load Pip' }
);
export const GET = handler;
export const POST = handler;
export const PATCH = handler;
