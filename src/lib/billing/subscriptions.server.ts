import { and, desc, eq, gt, inArray, isNull, lte } from 'drizzle-orm';

import { markSuperAccessStarted } from '#lib/agent/personalization/profile.server.js';
import {
	FREE_PLAN_ACCESS,
	SUPER_PAST_DUE_GRACE_MS,
	type PlanAccess,
	type SuperAccessReason
} from '#lib/billing/types.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { superBillingAccess, superGrants } from '#lib/server/neon/schema.js';

type BillingAccessRow = Pick<
	typeof superBillingAccess.$inferSelect,
	'status' | 'superEndedAt' | 'billingIssue' | 'periodEnd' | 'pastDueSince'
>;

/** Pure plan resolution used by getPlanAccess and covered by unit tests. */
export function resolvePlanAccess(
	hasAdminGrant: boolean,
	billing: BillingAccessRow[],
	now: Date
): PlanAccess {
	if (hasAdminGrant) return { plan: 'super', accessReason: 'admin_grant' };
	if (
		billing.some(
			(subscription) =>
				subscription.status === 'active' &&
				!subscription.superEndedAt &&
				!subscription.billingIssue &&
				subscription.periodEnd &&
				new Date(subscription.periodEnd) > now
		)
	) {
		return { plan: 'super', accessReason: 'subscription' };
	}
	if (
		billing.some(
			(subscription) =>
				subscription.status === 'past_due' &&
				!subscription.superEndedAt &&
				subscription.pastDueSince &&
				now.getTime() - new Date(subscription.pastDueSince).getTime() < SUPER_PAST_DUE_GRACE_MS
		)
	) {
		return { plan: 'super', accessReason: 'past_due_grace' };
	}
	return FREE_PLAN_ACCESS;
}

/** Resolve the user's plan from admin grants and the billing mirror. */
export async function getPlanAccess(userId: string, now = new Date()): Promise<PlanAccess> {
	const db = getNeonDatabase();
	const [billing, grants] = await Promise.all([
		db
			.select()
			.from(superBillingAccess)
			.where(and(eq(superBillingAccess.userId, userId), eq(superBillingAccess.plan, 'super')))
			.orderBy(desc(superBillingAccess.updatedAt)),
		db
			.select()
			.from(superGrants)
			.where(
				and(
					eq(superGrants.userId, userId),
					lte(superGrants.startsAt, now),
					gt(superGrants.expiresAt, now),
					isNull(superGrants.revokedAt)
				)
			)
			.limit(1)
	]);
	const access = resolvePlanAccess(grants.length > 0, billing, now);
	if (access.plan === 'super') await markSuperAccessStarted(userId, now);
	return access;
}

export type AdminUserSuperAccess = {
	plan: PlanAccess['plan'];
	accessReason: SuperAccessReason;
	hasAdminGrant: boolean;
};

/** Resolve plans for an admin table without issuing one query per user. */
export async function getAdminUserSuperAccess(
	userIds: string[],
	now = new Date()
): Promise<Map<string, AdminUserSuperAccess>> {
	const access = new Map<string, AdminUserSuperAccess>();
	for (const userId of userIds) {
		access.set(userId, { plan: 'free', accessReason: null, hasAdminGrant: false });
	}
	if (userIds.length === 0) return access;

	const db = getNeonDatabase();
	const [grants, billing] = await Promise.all([
		db
			.select({ userId: superGrants.userId })
			.from(superGrants)
			.where(
				and(
					inArray(superGrants.userId, userIds),
					lte(superGrants.startsAt, now),
					gt(superGrants.expiresAt, now),
					isNull(superGrants.revokedAt)
				)
			),
		db
			.select()
			.from(superBillingAccess)
			.where(and(inArray(superBillingAccess.userId, userIds), eq(superBillingAccess.plan, 'super')))
	]);

	const grantedUsers = new Set(grants.map((row) => row.userId));
	const billingByUser = new Map<string, typeof billing>();
	for (const subscription of billing) {
		const rows = billingByUser.get(subscription.userId) ?? [];
		rows.push(subscription);
		billingByUser.set(subscription.userId, rows);
	}

	for (const userId of userIds) {
		const hasAdminGrant = grantedUsers.has(userId);
		access.set(userId, {
			...resolvePlanAccess(hasAdminGrant, billingByUser.get(userId) ?? [], now),
			hasAdminGrant
		});
	}

	return access;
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
