import { createGateway } from 'ai';
import { requireGatewayCredential } from './gateway-credentials.server.js';

export const gateway = createGateway({
	apiKey: requireGatewayCredential,
	fetch: (input, init) => {
		// The SDK can attach a supplemental OIDC header even with API key auth.
		const headers = new Headers(init?.headers);
		headers.delete('x-vercel-oidc-token');
		return fetch(input, { ...init, headers });
	}
});
