import { error } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import { isAdminUser } from '#lib/auth/admin.server.js';
import {
	getQualityDashboardSnapshot,
	labelQuestion,
	lookupQuestion
} from '#lib/question-bank/quality/service.server.js';
import { questionQualityRequestSchema } from '#lib/question-bank/quality/payloads.js';

function requireAdmin(event: Parameters<RequestHandler>[0]): string {
	if (!isAdminUser(event.locals.user)) {
		throw error(403, 'Admin access required');
	}
	return event.locals.user!.id;
}

export const GET: RequestHandler = async (event) => {
	requireAdmin(event);
	return Response.json(await getQualityDashboardSnapshot());
};

export const POST: RequestHandler = async (event) => {
	const actorId = requireAdmin(event);
	let raw: unknown;
	try {
		raw = await event.request.json();
	} catch {
		return Response.json({ message: 'Request body must be valid JSON' }, { status: 400 });
	}
	const parsed = questionQualityRequestSchema.safeParse(raw);
	if (!parsed.success) {
		return Response.json(
			{ message: 'Invalid question-quality request', issues: parsed.error.issues },
			{ status: 400 }
		);
	}
	const body = parsed.data;

	switch (body.action) {
		case 'humanDecision':
			try {
				await labelQuestion({
					questionId: body.questionId,
					verdict: body.verdict,
					notes: body.notes?.trim() ?? '',
					reviewerId: actorId
				});
			} catch (err) {
				return Response.json(
					{ message: err instanceof Error ? err.message : 'Unable to save this label' },
					{ status: 400 }
				);
			}
			return Response.json({ ok: true });
		case 'lookup': {
			const result = await lookupQuestion(body.questionId);
			if (!result) {
				return Response.json({ message: 'Question not found' }, { status: 404 });
			}
			return Response.json(result);
		}
		default: {
			const _exhaustive: never = body;
			void _exhaustive;
			return Response.json({ message: 'Unknown action' }, { status: 400 });
		}
	}
};
