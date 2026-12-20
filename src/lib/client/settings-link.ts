import { page } from '$app/state';

export function settingsHref(section = 'practice') {
	const url = new URL(page.url.href);
	url.searchParams.set('settings', section);
	return url.pathname + url.search + url.hash;
}
