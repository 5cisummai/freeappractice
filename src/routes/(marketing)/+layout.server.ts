import type { LayoutServerLoad } from './$types';
import { isSuperFreeBetaEnabled } from '#lib/flags.js';

export const load: LayoutServerLoad = async ({ request }) => ({
	superFreeBetaEnabled: await isSuperFreeBetaEnabled(request)
});
