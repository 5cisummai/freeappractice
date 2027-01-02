import { z } from 'zod';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { authorizeFeatureRequest } from '#lib/dickie/access.server.js';
import {
	createConversation,
	deleteConversation,
	listConversations,
	readLegacy,
	renameConversation
} from '#lib/dickie/history.server.js';
import { readJsonBody } from '#lib/server/request-body.server.js';
import { limitDickie } from '#lib/tutor/rate-limit.server.js';

const id = z
	.string()
	.min(1)
	.max(256)
	.refine((value) => !value.includes('\0'));
const action = z.discriminatedUnion('action', [
	z.strictObject({ action: z.literal('create') }),
	z.strictObject({ action: z.literal('continue'), id }),
	z.strictObject({ action: z.literal('delete'), id }),
	z.strictObject({
		action: z.literal('rename'),
		id,
		title: z
			.string()
			.trim()
			.min(1)
			.max(100)
			.refine((value) => !value.includes('\0'))
	})
]);
const headers = { 'Cache-Control': 'private, no-store' };
const invalid = () => Response.json({ error: 'Invalid conversation request.' }, { status: 400 });
const missing = () => Response.json({ error: 'Conversation not found.' }, { status: 404 });

const handler = withAuthedHandler(
	async (event, userId) => {
		const access = await authorizeFeatureRequest(event, userId, 'dickie');
		if (!access.allowed)
			return Response.json({ error: access.message, code: access.code }, { status: access.status });
		const { request, url } = event;
		if (request.method === 'GET') {
			const params = url.searchParams;
			const thread = params.get('id');
			if (thread === null) {
				const cursor = params.get('cursor');
				if (cursor !== null && !id.safeParse(cursor).success) return invalid();
				return Response.json(await listConversations(userId, cursor), { headers });
			}
			const before = params.has('before') ? Number(params.get('before')) : undefined;
			if (
				!id.safeParse(thread).success ||
				(before !== undefined && (!Number.isInteger(before) || before < 1 || before > 2147483647))
			)
				return invalid();
			const page = await readLegacy(userId, thread, before);
			return page ? Response.json(page, { headers }) : missing();
		}
		if (!request.headers.get('content-type')?.startsWith('application/json'))
			return new Response(null, { status: 415 });
		const parsed = action.safeParse(await readJsonBody(request, 2048).catch(() => null));
		if (!parsed.success) return invalid();
		if (!limitDickie(request, userId).allowed)
			return Response.json(
				{ error: 'Too many conversation changes. Please try again later.' },
				{ status: 429 }
			);
		const input = parsed.data;
		if (input.action === 'delete') {
			const deleted = await deleteConversation(userId, input.id);
			return deleted
				? Response.json({ id: deleted })
				: Response.json(
						{
							error:
								'Conversation unavailable or busy. Finish any active reply or call and try again.'
						},
						{ status: 409 }
					);
		}
		const saved =
			input.action === 'rename'
				? await renameConversation(userId, input.id, input.title)
				: await createConversation(userId, input.action === 'continue' ? input.id : undefined);
		return saved ? Response.json({ id: saved }) : missing();
	},
	{
		logLabel: 'Dickie history request failed',
		errorMessage: 'Unable to access conversation history.'
	}
);
export const GET = handler;
export const POST = handler;
