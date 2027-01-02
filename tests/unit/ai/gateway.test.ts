import { beforeEach, describe, expect, it, vi } from 'vitest';

const env = vi.hoisted(() => ({
	AI_GATEWAY_API_KEY: undefined as string | undefined,
	VERCEL_OIDC_TOKEN: undefined as string | undefined,
	AI_GATEWAY_BASE_URL: undefined as string | undefined
}));

vi.mock('$app/env/private', async (importOriginal) => ({
	...(await importOriginal<Record<string, unknown>>()),
	get AI_GATEWAY_API_KEY() {
		return env.AI_GATEWAY_API_KEY;
	},
	get VERCEL_OIDC_TOKEN() {
		return env.VERCEL_OIDC_TOKEN;
	},
	get AI_GATEWAY_BASE_URL() {
		return env.AI_GATEWAY_BASE_URL;
	}
}));

import {
	AI_GATEWAY_BASE_URL,
	isGatewayCredentialConfigured,
	requireGatewayCredential
} from '#lib/server/gateway-credentials.server.js';

import { gateway } from '#lib/server/gateway.server.js';

describe('AI Gateway wiring', () => {
	beforeEach(() => {
		env.AI_GATEWAY_API_KEY = undefined;
		env.VERCEL_OIDC_TOKEN = undefined;
		env.AI_GATEWAY_BASE_URL = undefined;
	});

	it('requires a Gateway API key', () => {
		expect(isGatewayCredentialConfigured()).toBe(false);
		expect(() => requireGatewayCredential()).toThrow(/AI_GATEWAY_API_KEY/);
		env.AI_GATEWAY_API_KEY = 'test-key';
		expect(isGatewayCredentialConfigured()).toBe(true);
		expect(requireGatewayCredential()).toBe('test-key');
	});

	it('rejects an OIDC token without an API key', () => {
		env.VERCEL_OIDC_TOKEN = 'oidc-token';
		expect(isGatewayCredentialConfigured()).toBe(false);
		expect(() => requireGatewayCredential()).toThrow(/AI_GATEWAY_API_KEY/);
	});

	it('sends only the configured API key even on Vercel', async () => {
		env.AI_GATEWAY_API_KEY = 'project-key';
		vi.stubEnv('VERCEL', '1');
		vi.stubEnv('VERCEL_OIDC_TOKEN', 'oidc-token');
		const request = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ models: [] }));
		vi.stubGlobal('fetch', request);
		try {
			await gateway.getAvailableModels();
			const headers = new Headers(request.mock.calls[0][1]?.headers);
			expect(headers.get('authorization')).toBe('Bearer project-key');
			expect(headers.has('x-vercel-oidc-token')).toBe(false);
		} finally {
			vi.unstubAllGlobals();
			vi.unstubAllEnvs();
		}
	});

	it('defaults the base URL when AI_GATEWAY_BASE_URL is unset', () => {
		expect(AI_GATEWAY_BASE_URL).toBe('https://ai-gateway.vercel.sh/v1');
	});
});
