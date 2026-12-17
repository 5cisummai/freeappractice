import { authClient } from '#lib/auth/client.js';
import { authCallbackUrlForAppPath } from '#lib/auth/urls.js';
import { EMAIL_SEND_FAILED_MESSAGE } from '#lib/auth/resend-result.js';
import { EMAIL_DELIVERY_HEADER } from '#lib/auth/email-delivery.js';

export type VerificationEmailRequestResult = {
	deliveryId: string;
	error: string | null;
};

/**
 * Request a verification email and return the ID used by the Resend webhook flow.
 * `callbackURL` overrides the internal post-verification landing page (used for
 * the validated Free AP Notes external redirect).
 */
export async function requestVerificationEmail(
	email: string,
	redirectPath?: string,
	callbackURL?: string
): Promise<VerificationEmailRequestResult> {
	const deliveryId = crypto.randomUUID();

	try {
		const { error } = await authClient.sendVerificationEmail(
			{
				email,
				callbackURL: callbackURL ?? authCallbackUrlForAppPath(redirectPath)
			},
			{
				headers: { [EMAIL_DELIVERY_HEADER]: deliveryId }
			}
		);
		return { deliveryId, error: error?.message ?? null };
	} catch {
		return { deliveryId, error: EMAIL_SEND_FAILED_MESSAGE };
	}
}
