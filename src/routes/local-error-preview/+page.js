import { dev } from '$app/environment';
import { error } from '@sveltejs/kit';

export function load({ url }) {
	const code = Number(url.searchParams.get('code'));
	error(dev && [400, 401, 403, 404, 500, 503].includes(code) ? code : 404);
}
