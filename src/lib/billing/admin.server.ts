import { randomUUID } from 'node:crypto';
import { and, count, desc, eq, gt, gte, inArray, isNotNull, isNull, lte, ne } from 'drizzle-orm';
import { isDuplicateKeyError } from '#lib/question-bank/util.server.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import {
	planGrants,
	planSubscriptions,
	superCleanupJobs,
	tutorProfiles
} from '#lib/server/neon/schema.js';
import { getPlanAccess } from '#lib/billing/subscriptions.server.js';
import { isPlan, type Plan } from '#lib/billing/plans.js';
import {
	INDEFINITE_GRANT_EXPIRES_AT,
	type AccessReason,
	type PlanAdminOverview,
	type PlanGrantView,
	type PlanSubscriptionView,
	type SuperCleanupJobKind,
	type SuperCleanupJobView
} from '#lib/billing/types.js';

export type {
	PlanAdminOverview,
	PlanGrantView,
	PlanSubscriptionView,
	SuperCleanupJobView
} from '#lib/billing/types.js';

function toIso(value: Date | string | null | undefined): string | null {
	return value ? new Date(value).toISOString() : null;
}

function toSubscriptionView(
	subscription: {
		id: unknown;
		userId: string;
		provider: string;
		providerCustomerId?: string | null;
		providerSubscriptionId?: string | null;
		plan: string;
		status: string;
		periodStart?: Date | null;
		periodEnd?: Date | null;
		cancelAtPeriodEnd: boolean;
		pastDueSince?: Date | null;
		endedAt?: Date | null;
	},
	accessReason: AccessReason
): PlanSubscriptionView {
	const plan: Plan = isPlan(subscription.plan) ? subscription.plan : 'free';
	return {
		id: String(subscription.id),
		userId: subscription.userId,
		provider: subscription.provider,
		providerCustomerId: subscription.providerCustomerId ?? null,
		providerSubscriptionId: subscription.providerSubscriptionId ?? null,
		plan,
		status: subscription.status,
		periodStart: toIso(subscription.periodStart),
		periodEnd: toIso(subscription.periodEnd),
		cancelAtPeriodEnd: subscription.cancelAtPeriodEnd,
		pastDueSince: toIso(subscription.pastDueSince),
		endedAt: toIso(subscription.endedAt),
		accessReason
	};
}

function toCleanupJobView(job: {
	id: unknown;
	userId: string;
	kind: string;
	attempts: number;
	nextAttemptAt: Date;
	lastError?: string | null;
	createdAt: Date;
	updatedAt: Date;
}): SuperCleanupJobView {
	return {
		id: String(job.id),
		userId: job.userId,
		kind: job.kind as SuperCleanupJobKind,
		attempts: job.attempts,
		nextAttemptAt: job.nextAttemptAt.toISOString(),
		lastError: job.lastError ?? 'Unknown cleanup failure',
		createdAt: job.createdAt.toISOString(),
		updatedAt: job.updatedAt.toISOString()
	};
}

function toGrantView(grant: {
	id: unknown;
	userId: string;
	plan: string;
	startsAt: Date;
	expiresAt: Date;
	reason: string;
	createdBy: string;
	createdAt: Date;
}): PlanGrantView {
	const plan: Plan = isPlan(grant.plan) ? grant.plan : 'super';
	return {
		id: String(grant.id),
		userId: grant.userId,
		plan,
		startsAt: grant.startsAt.toISOString(),
		expiresAt: grant.expiresAt.toISOString(),
		reason: grant.reason,
		createdBy: grant.createdBy,
		createdAt: grant.createdAt.toISOString()
	};
}

export async function getPlanAdminOverview(now = new Date()): Promise<PlanAdminOverview> {
	const db = getNeonDatabase();
	const [subscriptionCounts, activeGrantCount, subscriptions, jobs] = await Promise.all([
		db
			.select({ status: planSubscriptions.status, total: count() })
			.from(planSubscriptions)
			.where(inArray(planSubscriptions.status, ['active', 'past_due']))
			.groupBy(planSubscriptions.status),
		db
			.select({ total: count() })
			.from(planGrants)
			.where(
				and(
					lte(planGrants.startsAt, now),
					gt(planGrants.expiresAt, now),
					isNull(planGrants.revokedAt)
				)
			),
		db.select().from(planSubscriptions).orderBy(desc(planSubscriptions.updatedAt)).limit(100),
		db
			.select()
			.from(superCleanupJobs)
			.where(
				and(
					isNull(superCleanupJobs.completedAt),
					isNotNull(superCleanupJobs.lastError),
					ne(superCleanupJobs.lastError, '')
				)
			)
			.orderBy(desc(superCleanupJobs.updatedAt))
			.limit(100)
	]);

	const accessByUser = new Map(
		await Promise.all(
			[...new Set(subscriptions.map((subscription) => subscription.userId))].map(
				async (userId) => [userId, (await getPlanAccess(userId, now)).accessReason] as const
			)
		)
	);

	return {
		activeSubscriptions: Number(
			subscriptionCounts.find((row) => row.status === 'active')?.total ?? 0
		),
		pastDueSubscriptions: Number(
			subscriptionCounts.find((row) => row.status === 'past_due')?.total ?? 0
		),
		activeGrants: Number(activeGrantCount[0]?.total ?? 0),
		subscriptions: subscriptions.map((subscription) =>
			toSubscriptionView(subscription, accessByUser.get(subscription.userId) ?? null)
		),
		failedCleanupJobs: jobs.map(toCleanupJobView)
	};
}

export async function createPlanGrant(
	input: {
		userId: string;
		plan?: Plan;
		startsAt: Date;
		expiresAt: Date;
		reason: string;
		createdBy: string;
	},
	db = getNeonDatabase()
): Promise<PlanGrantView> {
	if (input.expiresAt <= input.startsAt) throw new Error('A grant must expire after it starts');
	const plan = input.plan ?? 'super';
	if (plan === 'free') throw new Error('Cannot grant the free plan');
	const [grant] = await db
		.insert(planGrants)
		.values({
			id: randomUUID(),
			userId: input.userId,
			plan,
			startsAt: input.startsAt,
			expiresAt: input.expiresAt,
			reason: input.reason,
			createdBy: input.createdBy
		})
		.returning();
	if (!grant) throw new Error('Plan grant insert returned no row');
	if (input.startsAt <= new Date()) {
		await db
			.update(tutorProfiles)
			.set({ superEndedAt: null, memoryPurgedAt: null, updatedAt: new Date() })
			.where(eq(tutorProfiles.userId, input.userId));
	}
	return toGrantView(grant);
}

const FREE_BETA_INDEFINITE_GRANT_REASON = 'Converted free Super beta claim to an indefinite grant';

export async function grantIndefiniteSuperToClaimedFreeBetaUsers(
	createdBy: string,
	now = new Date()
): Promise<{ granted: number; skipped: number }> {
	const db = getNeonDatabase();
	const claimed = await db
		.select({ userId: tutorProfiles.userId })
		.from(tutorProfiles)
		.where(isNotNull(tutorProfiles.superFreeBetaClaimedAt));
	if (claimed.length === 0) return { granted: 0, skipped: 0 };

	const existingIndefinite = await db
		.select({ userId: planGrants.userId })
		.from(planGrants)
		.where(
			and(
				inArray(
					planGrants.userId,
					claimed.map((row) => row.userId)
				),
				eq(planGrants.plan, 'super'),
				isNull(planGrants.revokedAt),
				gte(planGrants.expiresAt, new Date(INDEFINITE_GRANT_EXPIRES_AT))
			)
		);
	const alreadyGranted = new Set(existingIndefinite.map((row) => row.userId));
	const toGrant = claimed.filter((row) => !alreadyGranted.has(row.userId));
	if (toGrant.length === 0) return { granted: 0, skipped: claimed.length };

	const expiresAt = new Date(INDEFINITE_GRANT_EXPIRES_AT);
	const inserted = await db
		.insert(planGrants)
		.values(
			toGrant.map((user) => ({
				id: randomUUID(),
				userId: user.userId,
				plan: 'super' as const,
				startsAt: now,
				expiresAt,
				reason: FREE_BETA_INDEFINITE_GRANT_REASON,
				createdBy
			}))
		)
		.onConflictDoNothing()
		.returning({ userId: planGrants.userId });
	if (inserted.length === 0) return { granted: 0, skipped: claimed.length };

	const userIds = inserted.map((row) => row.userId);
	await db
		.update(tutorProfiles)
		.set({ superEndedAt: null, memoryPurgedAt: null, updatedAt: now })
		.where(inArray(tutorProfiles.userId, userIds));
	return { granted: inserted.length, skipped: claimed.length - inserted.length };
}

export async function grantIndefiniteSuperToUser(
	userId: string,
	createdBy: string,
	now = new Date()
): Promise<{ granted: boolean }> {
	const [existing] = await getNeonDatabase()
		.select({ id: planGrants.id })
		.from(planGrants)
		.where(
			and(
				eq(planGrants.userId, userId),
				eq(planGrants.plan, 'super'),
				isNull(planGrants.revokedAt),
				gte(planGrants.expiresAt, new Date(INDEFINITE_GRANT_EXPIRES_AT))
			)
		)
		.limit(1);
	if (existing) return { granted: false };
	try {
		await createPlanGrant({
			userId,
			plan: 'super',
			startsAt: now,
			expiresAt: new Date(INDEFINITE_GRANT_EXPIRES_AT),
			reason: 'Admin indefinite Super grant',
			createdBy
		});
	} catch (error) {
		if (isDuplicateKeyError(error)) return { granted: false };
		throw error;
	}
	return { granted: true };
}

export async function revokeActivePlanGrantsForUser(
	userId: string,
	revokedAt = new Date()
): Promise<number> {
	const grants = await getNeonDatabase()
		.select({ id: planGrants.id })
		.from(planGrants)
		.where(
			and(
				eq(planGrants.userId, userId),
				isNull(planGrants.revokedAt),
				gt(planGrants.expiresAt, revokedAt)
			)
		);
	let revoked = 0;
	for (const grant of grants) {
		if (await revokePlanGrant(grant.id, revokedAt)) revoked += 1;
	}
	return revoked;
}

export async function revokePlanGrant(grantId: string, revokedAt = new Date()): Promise<boolean> {
	if (!grantId.trim()) return false;
	const db = getNeonDatabase();
	const [grant] = await db
		.select()
		.from(planGrants)
		.where(and(eq(planGrants.id, grantId), isNull(planGrants.revokedAt)))
		.limit(1);
	if (!grant) return false;
	const result = await db
		.update(planGrants)
		.set({ revokedAt, updatedAt: revokedAt })
		.where(and(eq(planGrants.id, grantId), isNull(planGrants.revokedAt)))
		.returning({ id: planGrants.id });
	return result.length === 1;
}

export async function retrySuperCleanupJob(
	jobId: string,
	nextAttemptAt = new Date()
): Promise<boolean> {
	const normalizedId = jobId.trim();
	if (
		!/^(?:[a-f\d]{24}|[a-f\d]{8}-[a-f\d]{4}-[4-5][a-f\d]{3}-[89ab][a-f\d]{3}-[a-f\d]{12})$/i.test(
			normalizedId
		)
	)
		return false;
	const result = await getNeonDatabase()
		.update(superCleanupJobs)
		.set({ nextAttemptAt, updatedAt: new Date() })
		.where(
			and(
				eq(superCleanupJobs.id, normalizedId),
				isNull(superCleanupJobs.completedAt),
				isNotNull(superCleanupJobs.lastError),
				ne(superCleanupJobs.lastError, '')
			)
		)
		.returning({ id: superCleanupJobs.id });
	return result.length === 1;
}
