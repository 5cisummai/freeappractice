import { cimd } from '@better-auth/cimd';
import { fetchClientMetadataResource } from '@better-auth/cimd/node';
import { mcp } from '@better-auth/mcp';
import { jwt } from 'better-auth/plugins/jwt';
import { MCP_PROGRESS_SCOPE, mcpResource } from './mcp-config.server';
import { betterAuth } from 'better-auth/minimal';
import { authBeforeHooks } from './before-hooks.server';
import { denyOAuthClientManagement } from './oauth-client-privileges.server';
import { deletePolarCustomerForAccount } from './polar-customer.server';
import { drizzleAdapter } from '@better-auth/drizzle-adapter';
import { oneTap } from 'better-auth/plugins';
import { admin } from 'better-auth/plugins/admin';
import { sveltekitCookies } from 'better-auth/svelte-kit';
import { building } from '$app/env';
import { getRequestEvent } from '$app/server';
import { scheduleBackgroundTask } from '#lib/server/background-task.server.js';

import {
	BETTER_AUTH_SECRET,
	BETTER_AUTH_URL,
	GOOGLE_CLIENT_ID,
	GOOGLE_CLIENT_SECRET,
	POLAR_ACCESS_TOKEN,
	POLAR_SERVER,
	POLAR_WEBHOOK_SECRET
} from '$app/env/private';
import { polar, checkout, portal, webhooks } from '@polar-sh/better-auth';
import {
	createAppPolarClient,
	resolvePolarCheckoutProducts,
	setPolarClient,
	syncPolarSubscription,
	type PolarSubscriptionInput
} from '#lib/billing/polar.server.js';

import bcrypt from 'bcryptjs';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { betterAuthSchema } from '#lib/server/neon/schema.js';
import {
	sendChangeEmailConfirmationEmail,
	sendConfirmationEmail,
	sendDeleteAccountEmail,
	sendExistingUserSignupEmail,
	sendResetEmail
} from '#lib/auth/email.server.js';
import { syncResendContact } from '#lib/auth/contacts.server.js';
import { getEmailDeliveryContext } from '#lib/server/email-delivery.server.js';
import { createUserProfile } from '#lib/users/model.server.js';
import { deleteAppDataDocuments } from '#lib/users/delete-app-data-documents.server.js';
import {
	prepareAccountDeletion,
	processAccountDeletionCleanup
} from '#lib/users/account-cleanup.server.js';
import { getTrustedOrigins } from '#lib/auth/trusted-origins.server.js';
import { getAdminUserIds } from '#lib/auth/admin.server.js';
import {
	isPasswordWithinLimit,
	MAX_PASSWORD_LENGTH,
	MIN_PASSWORD_LENGTH,
	PASSWORD_LENGTH_ERROR
} from '#lib/auth/password-policy.js';
import { classifyAccountCreationMethod } from '#lib/auth/analytics.js';
import { captureAnonymousServerMetric } from '#lib/server/posthog.js';
import { limitNameLength } from '#lib/auth/name-policy.js';
import { ONBOARDING_COOKIE_NAME, ONBOARDING_PENDING_COOKIE_OPTIONS } from '#lib/onboarding.js';

const db = new Proxy({} as ReturnType<typeof getNeonDatabase>, {
	get: (_target, property) => {
		const database = getNeonDatabase();
		const value = Reflect.get(database, property, database);
		return typeof value === 'function' ? value.bind(database) : value;
	}
});

const authSecret =
	BETTER_AUTH_SECRET ?? (building ? 'build-time-placeholder-secret-min-32-chars' : undefined);

const authBaseUrl = BETTER_AUTH_URL;

const polarAccessToken = POLAR_ACCESS_TOKEN?.trim() || undefined;
const polarWebhookSecret = POLAR_WEBHOOK_SECRET?.trim() || undefined;
const polarEnvironment = POLAR_SERVER?.trim() === 'production' ? 'production' : 'sandbox';
const polarConfigured = Boolean(polarAccessToken && polarWebhookSecret);

const polarApiClient =
	!building && polarConfigured && polarAccessToken
		? createAppPolarClient(polarAccessToken, polarEnvironment)
		: null;
if (polarApiClient) setPolarClient(polarApiClient);

async function syncPolarSubscriptionWebhook(payload: { data: PolarSubscriptionInput }) {
	await syncPolarSubscription(payload.data);
}

export const auth = betterAuth({
	appName: 'Free AP Practice',
	hooks: { before: authBeforeHooks },
	...(authSecret ? { secret: authSecret } : {}),
	...(authBaseUrl ? { baseURL: authBaseUrl } : {}),
	database: drizzleAdapter(db, {
		provider: 'pg',
		schema: betterAuthSchema,
		// pg Pool supports interactive transactions for Better Auth writes.
		transaction: true
	}),
	trustedOrigins: getTrustedOrigins(),
	rateLimit: {
		enabled: true,
		storage: 'database',
		customRules: {
			'/sign-in/email': { window: 60, max: 5 },
			'/sign-up/email': { window: 60, max: 3 },
			'/request-password-reset': { window: 60, max: 3 },
			'/send-verification-email': { window: 60, max: 3 }
		}
	},
	databaseHooks: {
		user: {
			create: {
				before: async (user) => ({ data: { ...user, name: limitNameLength(user.name) } }),
				after: async (user, context) => {
					await createUserProfile(user.id);
					if (user.emailVerified) scheduleBackgroundTask(syncResendContact(user));
					// Mark every new account for onboarding via httpOnly cookie.
					// Covers email signup, Google OAuth, and One Tap through one Better Auth hook.
					try {
						getRequestEvent().cookies.set(
							ONBOARDING_COOKIE_NAME,
							'pending',
							ONBOARDING_PENDING_COOKIE_OPTIONS
						);
					} catch {
						// No request event (e.g. background path) — age gate still covers these users.
					}
					captureAnonymousServerMetric('account_created', {
						method: classifyAccountCreationMethod({
							path: context?.path,
							params: context?.params as Record<string, unknown> | undefined,
							body: context?.body,
							requestUrl: context?.request?.url
						}),
						email_verified_at_creation: user.emailVerified,
						source: 'better_auth'
					});
				}
			},
			update: {
				before: async (user) => ({
					data:
						'name' in user && typeof user.name === 'string'
							? { name: limitNameLength(user.name) }
							: {}
				})
			}
		}
	},
	user: {
		modelName: 'authUsers',
		changeEmail: {
			enabled: true,
			sendChangeEmailConfirmation: async ({ user, newEmail, url }, request) => {
				await sendChangeEmailConfirmationEmail(
					user.email,
					newEmail,
					url,
					getEmailDeliveryContext(request, 'email_change')
				);
			}
		},
		deleteUser: {
			enabled: true,
			beforeDelete: async (user) => {
				await prepareAccountDeletion(user.id);
				// Polar plugin only deletes when createCustomerOnSignUp is true, and swallows
				// failures. Delete here so a Polar outage aborts account removal.
				if (polarApiClient) {
					await deletePolarCustomerForAccount(polarApiClient, user.id);
				}
			},
			sendDeleteAccountVerification: async ({ user, url }, request) => {
				await sendDeleteAccountEmail(
					user.email,
					url,
					getEmailDeliveryContext(request, 'account_deletion')
				);
			},
			afterDelete: async (user) => {
				await deleteAppDataDocuments([user.id]);
				scheduleBackgroundTask(processAccountDeletionCleanup(user.id));
			}
		}
	},
	account: {
		modelName: 'authAccounts',
		encryptOAuthTokens: true,
		accountLinking: {
			enabled: true,
			trustedProviders: ['google'],
			requireLocalEmailVerified: true
		}
	},
	session: {
		modelName: 'authSessions',
		freshAge: 60 * 60,
		cookieCache: {
			enabled: true,
			maxAge: 30,
			strategy: 'compact'
		}
	},
	verification: {
		modelName: 'authVerifications'
	},
	emailAndPassword: {
		enabled: true,
		requireEmailVerification: true,
		minPasswordLength: MIN_PASSWORD_LENGTH,
		maxPasswordLength: MAX_PASSWORD_LENGTH,
		resetPasswordTokenExpiresIn: 15 * 60,
		revokeSessionsOnPasswordReset: true,
		password: {
			hash: async (password) => {
				if (!isPasswordWithinLimit(password)) {
					throw new Error(PASSWORD_LENGTH_ERROR);
				}
				return bcrypt.hash(password, 12);
			},
			verify: async ({ password, hash }) => bcrypt.compare(password, hash)
		},
		sendResetPassword: async ({ user, url }, request) => {
			await sendResetEmail(user.email, url, getEmailDeliveryContext(request, 'password_reset'));
		},
		onExistingUserSignUp: async ({ user }, request) => {
			await sendExistingUserSignupEmail(
				user.email,
				getEmailDeliveryContext(request, 'existing_signup')
			);
		}
	},
	emailVerification: {
		// Email/password signup explicitly calls sendVerificationEmail after account creation so
		// delivery failures can be shown to the user. Google supplies a verified email claim.
		sendOnSignUp: false,
		sendOnSignIn: true,
		autoSignInAfterVerification: true,
		expiresIn: 15 * 60,
		sendVerificationEmail: async ({ user, url }, request) => {
			await sendConfirmationEmail(
				user.email,
				url,
				getEmailDeliveryContext(request, 'verification')
			);
		},
		afterEmailVerification: async (user) => {
			scheduleBackgroundTask(syncResendContact(user));
			captureAnonymousServerMetric('account_email_verified', {
				source: 'better_auth'
			});
		}
	},

	socialProviders: {
		...(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET
			? { google: { clientId: GOOGLE_CLIENT_ID, clientSecret: GOOGLE_CLIENT_SECRET } }
			: {})
	},
	advanced: {
		database: {
			// Better Auth 1.7 moved joins out of experimental.
			joins: true
		},
		ipAddress: {
			// Prefer platform single-value client IP; multi-hop XFF is untrusted without CIDRs.
			ipAddressHeaders: ['x-real-ip', 'x-forwarded-for']
		},
		backgroundTasks: {
			handler: (promise) => {
				scheduleBackgroundTask(promise);
			}
		}
	},
	plugins: [
		...(!building && mcpResource
			? [
					jwt({ disableSettingJwtHeader: true }),
					mcp({
						loginPage: '/login',
						consentPage: '/mcp-consent',
						resource: mcpResource,
						scopes: [MCP_PROGRESS_SCOPE, 'offline_access'],
						grantTypes: ['authorization_code', 'refresh_token'],
						refreshTokenReuseInterval: 0,
						// Default allows any signed-in user to register OAuth clients.
						clientPrivileges: denyOAuthClientManagement
					}),
					cimd({
						fetchClientMetadataResource,
						metadataProfile: 'mcp-2026-07-28',
						isMetadataDocumentUrlAllowed: (clientId) => {
							const url = new URL(clientId);
							return (
								url.origin === 'https://chatgpt.com' &&
								/^\/oauth\/(?:[\w-]+\/)?client\.json$/.test(url.pathname) &&
								!url.search
							);
						}
					})
				]
			: []),
		...(GOOGLE_CLIENT_ID && GOOGLE_CLIENT_SECRET ? [oneTap()] : []),
		...(polarApiClient && polarWebhookSecret
			? [
					polar({
						client: polarApiClient,
						// Checkout creates the customer lazily; avoid Polar at free signup / age gate.
						createCustomerOnSignUp: false,
						use: [
							checkout({
								products: resolvePolarCheckoutProducts,
								successUrl: '/app?checkout_id={CHECKOUT_ID}',
								authenticatedUsersOnly: true
							}),
							portal(),
							webhooks({
								secret: polarWebhookSecret,
								onSubscriptionCreated: syncPolarSubscriptionWebhook,
								onSubscriptionUpdated: syncPolarSubscriptionWebhook,
								onSubscriptionActive: syncPolarSubscriptionWebhook,
								onSubscriptionCanceled: syncPolarSubscriptionWebhook,
								onSubscriptionUncanceled: syncPolarSubscriptionWebhook,
								onSubscriptionRevoked: syncPolarSubscriptionWebhook,
								onSubscriptionPastDue: syncPolarSubscriptionWebhook,
								onSubscriptionCycled: syncPolarSubscriptionWebhook
							})
						]
					})
				]
			: []),
		admin({ adminUserIds: getAdminUserIds() }),
		sveltekitCookies(getRequestEvent)
	]
});
