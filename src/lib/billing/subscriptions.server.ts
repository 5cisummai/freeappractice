import type { PlanAccess } from '#lib/billing/types.js';

/** Everyone currently has Pip / plans / memory; Super billing is paused. */
export const UNIVERSAL_FEATURE_ACCESS: PlanAccess = {
	plan: 'super',
	accessReason: null
};

/** Resolve plan access. Billing is paused; authenticated product gates no longer use this. */
export async function getPlanAccess(_userId: string, _now = new Date()): Promise<PlanAccess> {
	return UNIVERSAL_FEATURE_ACCESS;
}

/** Batch plan lookup for admin views. Billing is paused. */
export async function getAdminUserSuperAccess(
	userIds: string[]
): Promise<Map<string, { plan: PlanAccess['plan']; hasAdminGrant: boolean }>> {
	return new Map(
		userIds.map((userId) => [userId, { plan: 'super' as const, hasAdminGrant: false }])
	);
}

/** No-op while Stripe is unplugged. Kept so account deletion does not abort. */
export async function cancelStripeSubscriptionsForUser(
	_userId: string,
	_stripeCustomerId?: string
): Promise<void> {}

/** No-op while Super billing is paused. */
export async function markSuperAccessEndedIfNoAccess(
	_userId: string,
	_endedAt = new Date(),
	_now = new Date()
): Promise<boolean> {
	return false;
}
