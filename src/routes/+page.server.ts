import type { PageServerLoad } from './$types';

// Keep the homepage in free-beta mode until we are ready to show pricing again.
export const load: PageServerLoad = () => ({ superFreeBetaEnabled: true });
