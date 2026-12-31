import { json } from '@sveltejs/kit';
import { getLayoutFlags } from '#lib/flags.js';

export const prerender = false;

export async function GET() {
	return json(await getLayoutFlags());
}
