import { error } from '@sveltejs/kit';
import { isAdminUser } from '#lib/auth/admin.server.js';
import type { PageServerLoad } from './$types';
import { getAdminDashboardData } from '#lib/admin/dashboard.server.js';

const PAGE_SIZE = 25;

export const load: PageServerLoad = async ({ request, url, locals }) => {
	if (!isAdminUser(locals.user)) error(403, 'Admin access required');
	const search = url.searchParams.get('search')?.trim() ?? '';
	const rawPage = Number.parseInt(url.searchParams.get('page') ?? '1', 10);
	const page = Number.isFinite(rawPage) && rawPage > 0 ? rawPage : 1;

	return getAdminDashboardData({
		headers: request.headers,
		search,
		page,
		limit: PAGE_SIZE,
		tab: url.searchParams.get('tab')
	});
};
