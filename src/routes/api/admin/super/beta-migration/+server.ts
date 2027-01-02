import { z } from 'zod';
import { isAdminUser } from '#lib/auth/admin.server.js';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { migrateBetaGrants, previewBetaMigration } from '#lib/billing/beta.server.js';

const schema = z.discriminatedUnion('action', [
	z.object({ action: z.literal('preview') }).strict(),
	z
		.object({
			action: z.literal('migrate'),
			grantIds: z.array(z.string().min(1).max(128)).min(1).max(500)
		})
		.strict()
]);

export const POST = withAuthedHandler(
	async ({ locals, request }, userId) => {
		if (!isAdminUser(locals.user)) {
			return Response.json({ error: 'Admin access required' }, { status: 403 });
		}
		const parsed = schema.safeParse(await request.json().catch(() => null));
		if (!parsed.success)
			return Response.json({ error: 'Invalid migration request' }, { status: 400 });
		if (parsed.data.action === 'preview') {
			return Response.json(
				{ candidates: await previewBetaMigration() },
				{ headers: { 'Cache-Control': 'no-store' } }
			);
		}
		return Response.json({ migrated: await migrateBetaGrants(userId, parsed.data.grantIds) });
	},
	{
		logLabel: 'Super beta migration error',
		errorMessage: 'Could not process the Super beta migration'
	}
);
