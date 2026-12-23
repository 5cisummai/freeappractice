import type { PageServerLoad } from './$types';
import { isSuperFreeBetaEnabled } from '#lib/flags.js';

export const load: PageServerLoad = async ({ request }) => ({
	superFreeBetaEnabled: await isSuperFreeBetaEnabled(request)
});
