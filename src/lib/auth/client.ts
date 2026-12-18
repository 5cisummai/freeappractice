import { PUBLIC_GOOGLE_CLIENT_ID } from '$app/env/public';
import { createAuthClient } from 'better-auth/client';
import { adminClient, oneTapClient } from 'better-auth/client/plugins';
import { stripeClient } from '@better-auth/stripe/client';

export const googleClientId = PUBLIC_GOOGLE_CLIENT_ID?.trim() ?? '';

export const authClient = createAuthClient({
	plugins: [
		adminClient(),
		stripeClient({ subscription: true }),
		...(googleClientId
			? [
					oneTapClient({
						clientId: googleClientId,
						autoSelect: false,
						cancelOnTapOutside: true,
						promptOptions: {
							baseDelay: 1000,
							maxAttempts: 5,
							fedCM: true
						}
					})
				]
			: [])
	]
});