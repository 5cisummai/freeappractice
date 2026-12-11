import { PUBLIC_FREEAPNOTES_URL } from '$app/env/public';

/**
 * Post-auth redirect to the Free AP Notes frontend.
 *
 * Notes has no login screen of its own: signed-out visitors are sent to this
 * app's login/signup pages with `?redirect=<absolute Notes URL>`. After a
 * successful sign-in/up here, the browser is sent on to that URL so the user
 * lands in the Notes app (where the session cookie — set on this origin —
 * is presented to this backend when the Notes app checks the session).
 *
 * Only the configured Notes origin is trusted: the redirect value is an
 * absolute URL, and anything whose origin does not exactly match
 * `PUBLIC_FREEAPNOTES_URL` is ignored (callers fall back to internal paths).
 * The same origin is added to Better Auth trustedOrigins server-side so
 * callback URLs pointing at Notes are accepted. The optional second
 * parameter exists for tests.
 */
export function resolveExternalPostAuthRedirect(
	param: string | null | undefined,
	allowedBaseUrl: string | undefined = PUBLIC_FREEAPNOTES_URL
): string | null {
	if (!param || !allowedBaseUrl) return null;

	try {
		const url = new URL(param);
		const allowed = new URL(allowedBaseUrl);
		if (url.origin !== allowed.origin) return null;
		return url.toString();
	} catch {
		return null;
	}
}

/** Return `urlString` with one query parameter set (for Google callback markers). */
export function withQueryParam(urlString: string, key: string, value: string): string {
	const url = new URL(urlString);
	url.searchParams.set(key, value);
	return url.toString();
}
