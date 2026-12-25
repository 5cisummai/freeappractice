import {
	AI_GATEWAY_API_KEY,
	AI_GATEWAY_BASE_URL as AI_GATEWAY_BASE_URL_ENV,
	VERCEL_OIDC_TOKEN
} from '$app/env/private';

/** OpenAI-compatible AI Gateway base URL (chat, responses, embeddings, batches, files). */
export const AI_GATEWAY_BASE_URL =
	AI_GATEWAY_BASE_URL_ENV?.trim() || 'https://ai-gateway.vercel.sh/v1';

/** Bearer credential for AI Gateway. Prefer AI_GATEWAY_API_KEY; OIDC is a last-resort fallback. */
export function requireGatewayCredential(): string {
	const key = AI_GATEWAY_API_KEY?.trim() || VERCEL_OIDC_TOKEN?.trim();
	if (!key) {
		throw new Error('AI_GATEWAY_API_KEY is not set');
	}
	return key;
}

export function isGatewayCredentialConfigured(): boolean {
	return Boolean(AI_GATEWAY_API_KEY?.trim() || VERCEL_OIDC_TOKEN?.trim());
}
