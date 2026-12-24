import { and, desc, eq, gt, isNull, lte } from 'drizzle-orm';

import { markSuperAccessStarted } from '#lib/dickie/personalization/profile.server.js';
import {
	highestPlan,
	isPaidPlan,
	isPlan,
	PAST_DUE_GRACE_MS,
	type Plan
} from '#lib/billing/plans.js';
import { FREE_PLAN_ACCESS, type AccessReason, type PlanAccess } from '#lib/billing/types.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { planGrants, planSubscriptions } from '#lib/server/neon/schema.js';

type GrantRow = { plan: string };
type SubscriptionRow = Pick<
	typeof planSubscriptions.$inferSelect,
	'plan' | 'status' | 'endedAt' | 'periodEnd' | 'pastDueSince'
>;

type Candidate = { plan: Plan; accessReason: Exclude<AccessReason, null> };

/** Pure plan resolution used by getPlanAccess and covered by unit tests. */
export function resolvePlanAccess(
	grants: GrantRow[],
	subscriptions: SubscriptionRow[],
	now: Date
): PlanAccess {
	const candidates: Candidate[] = [];

	for (const grant of grants) {
		if (!isPlan(grant.plan) || grant.plan === 'free') continue;
		candidates.push({ plan: grant.plan, accessReason: 'grant' });
	}

	for (const subscription of subscriptions) {
		if (!isPlan(subscription.plan) || subscription.plan === 'free') continue;
		if (subscription.endedAt) continue;

		if (
			subscription.status === 'active' &&
			subscription.periodEnd &&
			new Date(subscription.periodEnd) > now
		) {
			candidates.push({ plan: subscription.plan, accessReason: 'subscription' });
			continue;
		}

		if (
			subscription.status === 'past_due' &&
			subscription.pastDueSince &&
			now.getTime() - new Date(subscription.pastDueSince).getTime() < PAST_DUE_GRACE_MS
		) {
			candidates.push({ plan: subscription.plan, accessReason: 'past_due_grace' });
		}
	}

	if (candidates.length === 0) return FREE_PLAN_ACCESS;

	const plan = highestPlan(candidates.map((candidate) => candidate.plan));
	const accessReason =
		candidates.find((candidate) => candidate.plan === plan)?.accessReason ?? null;
	return { plan, accessReason };
}

/** Resolve the user's plan from admin grants and the subscription mirror. */
export async function readPlanAccess(userId: string, now = new Date()): Promise<PlanAccess> {
	const db = getNeonDatabase();
	const [subscriptions, grants] = await Promise.all([
		db
			.select()
			.from(planSubscriptions)
			.where(eq(planSubscriptions.userId, userId))
			.orderBy(desc(planSubscriptions.updatedAt)),
		db
			.select({ plan: planGrants.plan })
			.from(planGrants)
			.where(
				and(
					eq(planGrants.userId, userId),
					lte(planGrants.startsAt, now),
					gt(planGrants.expiresAt, now),
					isNull(planGrants.revokedAt)
				)
			)
	]);
	return resolvePlanAccess(grants, subscriptions, now);
}

export async function getPlanAccess(userId: string, now = new Date()): Promise<PlanAccess> {
	const access = await readPlanAccess(userId, now);
	if (isPaidPlan(access.plan)) await markSuperAccessStarted(userId, now);
	return access;
}
