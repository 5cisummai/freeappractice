import { isAdminUser } from '#lib/auth/admin.server.js';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { generatePromoCode } from '#lib/billing/promo.server.js';

export const POST = withAuthedHandler(
	async (event, userId) => {
		if (!isAdminUser(event.locals.user!)) {
			return Response.json({ error: 'Admin access required' }, { status: 403 });
		}
		return Response.json(
			{ code: await generatePromoCode(userId) },
			{
				status: 201,
				headers: { 'Cache-Control': 'no-store' }
			}
		);
	},
	{ logLabel: 'Generate promo code error', errorMessage: 'Failed to generate promo code' }
);
