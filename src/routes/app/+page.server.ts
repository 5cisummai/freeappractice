import { hasBetaOffer } from '#lib/billing/promo.server.js';
import { getPlanAccessForRequest } from '#lib/dickie/access.server.js';
import type { PageServerLoad } from './$types';
import { buildHomeDashboard } from '#lib/users/home-dashboard.server.js';
import { timezoneFromCookies } from '#lib/users/timezone.js';

export const load: PageServerLoad = async ({ cookies, locals, url, depends }) => {
	const userId = locals.userId!;
	const timeZone = timezoneFromCookies(cookies);
	const checkout = url.searchParams.get('checkout_id');
	if (checkout) depends('app:checkout');
	const [dashboard, access, betaOffer] = await Promise.all([
		buildHomeDashboard(userId, timeZone),
		checkout ? getPlanAccessForRequest(locals, userId) : null,
		hasBetaOffer(userId)
	]);
	return { ...dashboard, betaOffer, checkoutActive: access?.accessReason === 'subscription' };
};
