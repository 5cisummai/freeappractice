import { describe, expect, it } from 'vitest';
import {
	resolveExternalPostAuthRedirect,
	withQueryParam
} from '#lib/auth/external-post-auth-redirect.js';

const NOTES_ORIGIN = 'http://localhost:5174';

describe('resolveExternalPostAuthRedirect', () => {
	it('accepts an absolute URL on the Notes origin', () => {
		expect(
			resolveExternalPostAuthRedirect('http://localhost:5174/app/practice?x=1', NOTES_ORIGIN)
		).toBe('http://localhost:5174/app/practice?x=1');
	});

	it('rejects other origins, relative paths, and junk', () => {
		expect(resolveExternalPostAuthRedirect('https://evil.example/app', NOTES_ORIGIN)).toBeNull();
		expect(resolveExternalPostAuthRedirect('http://localhost:5173/app', NOTES_ORIGIN)).toBeNull();
		expect(resolveExternalPostAuthRedirect('/app', NOTES_ORIGIN)).toBeNull();
		expect(resolveExternalPostAuthRedirect('not a url', NOTES_ORIGIN)).toBeNull();
		expect(resolveExternalPostAuthRedirect('//localhost:5174/app', NOTES_ORIGIN)).toBeNull();
	});

	it('returns null without a param or configured origin', () => {
		expect(resolveExternalPostAuthRedirect(null, NOTES_ORIGIN)).toBeNull();
		expect(resolveExternalPostAuthRedirect(undefined, NOTES_ORIGIN)).toBeNull();
		expect(resolveExternalPostAuthRedirect('', NOTES_ORIGIN)).toBeNull();
		// Note: passing `undefined` falls back to PUBLIC_FREEAPNOTES_URL by design.
		expect(resolveExternalPostAuthRedirect('http://localhost:5174/app', '')).toBeNull();
	});
});

describe('withQueryParam', () => {
	it('sets a param, replacing any existing value', () => {
		expect(withQueryParam('http://localhost:5174/app?login=old', 'login', 'google')).toBe(
			'http://localhost:5174/app?login=google'
		);
		expect(withQueryParam('http://localhost:5174/app', 'signup', 'google')).toBe(
			'http://localhost:5174/app?signup=google'
		);
	});
});
