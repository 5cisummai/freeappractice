import { building, dev } from '$app/env';

/**
 * Sentry `ignoreErrors` patterns for unactionable third-party noise.
 * String entries use Sentry's partial-match behavior.
 */
export const sentryIgnoreErrors: Array<string | RegExp> = [
	"undefined is not an object (evaluating 'window.webkit.messageHandlers')",
	// Vercel AI SDK delay() when a stream/request abort hits a retry wait.
	'Delay was aborted',
	// Firefox-for-iOS / WebKit reader-mode injects `__firefox__` into the page.
	"Can't find variable: __firefox__",
	// Same injected global on Gecko (`ReferenceError: __firefox__ is not defined`).
	'__firefox__ is not defined',
	// Firefox for iOS reader-mode script evaluates window.__firefox__.reader
	// before the injected private global exists (Mozilla bug 1394296).
	// Truncated before the closing quote so `.reader` and `.reader.checkReadability` both match.
	"undefined is not an object (evaluating 'window.__firefox__.reader"
];

export function sentryErrorMessage(error: unknown): string {
	if (error instanceof Error) return error.message;
	return typeof error === 'string' ? error : '';
}

export function isIgnoredSentryError(error: unknown): boolean {
	const message = sentryErrorMessage(error);
	if (!message) return false;

	return sentryIgnoreErrors.some((pattern) =>
		typeof pattern === 'string' ? message.includes(pattern) : pattern.test(message)
	);
}

/** SvelteKit reads `.component` on an undefined route node during a stale or raced navigation. */
export function isSvelteKitMissingComponentError(error: unknown): boolean {
	const message = sentryErrorMessage(error);
	return (
		message.includes("Cannot read properties of undefined (reading 'component')") ||
		message.includes("Cannot read property 'component' of undefined")
	);
}

const sentryEnabled = !dev && !building;

/** Error events stay fully sampled. Tracing is sampled separately. */
export const SENTRY_ERROR_SAMPLE_RATE = 1;
export const SENTRY_DEFAULT_TRACE_SAMPLE_RATE = 0.1;
export const SENTRY_LOW_VOLUME_TRACE_SAMPLE_RATE = 0.02;

function pathnameFromSentryHint(hint: string): string {
	const trimmed = hint.trim();
	if (!trimmed) return '';

	const absolute = trimmed.match(/https?:\/\/[^/\s]+(\/[^?\s]*)/i);
	if (absolute?.[1]) return absolute[1];

	try {
		if (/^https?:\/\//i.test(trimmed)) {
			return new URL(trimmed).pathname;
		}
	} catch {
		// Fall through to a path-like token.
	}

	const apiPath = trimmed.match(/\/api\/[A-Za-z0-9._~\-/]*/);
	if (apiPath?.[0]) return apiPath[0].split('?')[0] ?? apiPath[0];

	const path = trimmed.match(/\/[A-Za-z0-9._~\-/]*/);
	return (path?.[0] ?? trimmed).split('?')[0] ?? '';
}

/** Cron and the hot `/api/question` tree are sampled very low; everything else ~10%. */
export function isLowVolumeSentryTracePath(pathname: string): boolean {
	return (
		pathname === '/api/cron' ||
		pathname.startsWith('/api/cron/') ||
		pathname === '/api/question' ||
		pathname.startsWith('/api/question/')
	);
}

export function sentryTraceSampleRateForRoute(routeHint: string): number {
	const path = pathnameFromSentryHint(routeHint);
	return isLowVolumeSentryTracePath(path)
		? SENTRY_LOW_VOLUME_TRACE_SAMPLE_RATE
		: SENTRY_DEFAULT_TRACE_SAMPLE_RATE;
}

export function sentryTracesSampler(context: {
	name: string;
	normalizedRequest?: { url?: string };
	location?: { href?: string };
}): number {
	const hint = [context.name, context.normalizedRequest?.url, context.location?.href]
		.filter((part): part is string => Boolean(part))
		.join(' ');
	return sentryTraceSampleRateForRoute(hint);
}

export const sentryOptions = {
	dsn: 'https://232093562e45ef93e51f60c4e90108db@o4511759649472512.ingest.us.sentry.io/4511759658909696',
	enabled: sentryEnabled,
	// Keep error capture at 100%; only performance traces and log forwarding are reduced.
	sampleRate: SENTRY_ERROR_SAMPLE_RATE,
	tracesSampler: sentryTracesSampler,
	enableLogs: false,
	ignoreErrors: sentryIgnoreErrors
};

export { sentryEnabled };
