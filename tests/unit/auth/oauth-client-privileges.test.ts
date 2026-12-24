import { describe, expect, it } from 'vitest';
import { denyOAuthClientManagement } from '#lib/auth/oauth-client-privileges.server.js';

describe('denyOAuthClientManagement', () => {
	it('denies every managed OAuth client privilege check', async () => {
		expect(await denyOAuthClientManagement()).toBe(false);
	});
});
