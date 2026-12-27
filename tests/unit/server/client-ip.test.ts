import { expect, it } from 'vitest';
import { normalizeClientIp } from '#lib/server/client-ip.server.js';

it.each([
	['104.16.0.1', '203.0.113.7', true, '203.0.113.7'],
	['2606:4700::1', '2001:db8::7', true, '2001:db8::7'],
	['104.32.0.1', '203.0.113.7', true, '104.32.0.1'],
	['104.16.0.1', 'bad, 203.0.113.7', true, '104.16.0.1'],
	['invalid', '203.0.113.7', true, '127.0.0.1'],
	['104.16.0.1', '203.0.113.7', false, '127.0.0.1']
] as const)('resolves peer %s and visitor %s on Railway=%s', (peer, visitor, railway, expected) => {
	const headers = new Headers({
		'x-real-ip': peer,
		'cf-connecting-ip': visitor,
		'x-forwarded-for': '192.0.2.99'
	});
	expect(normalizeClientIp(headers, () => '127.0.0.1', railway)).toBe(expected);
	expect(headers.get('x-real-ip')).toBe(expected);
	expect(headers.get('x-forwarded-for')).toBe(expected);
});
