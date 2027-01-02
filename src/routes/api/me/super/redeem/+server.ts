import { z } from 'zod';
import { withAuthedHandler } from '#lib/auth/route-helpers.server.js';
import { redeemPromoCode } from '#lib/billing/promo.server.js';

const schema = z
	.object({
		code: z
			.string()
			.trim()
			.regex(/^[a-f0-9]{24}$/i)
	})
	.strict()
	.or(z.object({ beta: z.literal(true) }).strict());

export const POST = withAuthedHandler(
	async ({ request }, userId) => {
		const parsed = schema.safeParse(await request.json().catch(() => null));
		const invalid = () =>
			Response.json({ error: 'Invalid or already used promo code' }, { status: 400 });
		if (!parsed.success) return invalid();
		const result = await redeemPromoCode(userId, 'code' in parsed.data ? parsed.data.code : null);
		if (result.status === 'invalid') return invalid();
		if (result.status === 'already_active') {
			return Response.json({ error: 'Supporter access is already active' }, { status: 409 });
		}
		return Response.json(result);
	},
	{ logLabel: 'Redeem promo code error', errorMessage: 'Failed to redeem promo code' }
);
