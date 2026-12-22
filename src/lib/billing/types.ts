import type { Plan } from '#lib/billing/plans.js';

export type { Plan } from '#lib/billing/plans.js';

export type AccessReason = 'grant' | 'subscription' | 'past_due_grace' | null;

export type PlanAccess = {
	plan: Plan;
	accessReason: AccessReason;
};

export const FREE_PLAN_ACCESS: PlanAccess = {
	plan: 'free',
	accessReason: null
};

export const INDEFINITE_GRANT_EXPIRES_AT = '9999-12-31T23:59:59.000Z';

export function isIndefiniteGrantExpiry(expiresAt: string): boolean {
	return new Date(expiresAt).getUTCFullYear() >= 9999;
}

export type PlanGrantView = {
	id: string;
	userId: string;
	plan: Plan;
	startsAt: string;
	expiresAt: string;
	reason: string;
	createdBy: string;
	createdAt: string;
};

export type PlanSubscriptionView = {
	id: string;
	userId: string;
	provider: string;
	providerCustomerId: string | null;
	providerSubscriptionId: string | null;
	plan: Plan;
	status: string;
	periodStart: string | null;
	periodEnd: string | null;
	cancelAtPeriodEnd: boolean;
	pastDueSince: string | null;
	endedAt: string | null;
	accessReason: AccessReason;
};

export type SuperCleanupJobKind = 'account_delete' | 'downgrade_purge';

export type SuperCleanupJobView = {
	id: string;
	userId: string;
	kind: SuperCleanupJobKind;
	attempts: number;
	nextAttemptAt: string;
	lastError: string;
	createdAt: string;
	updatedAt: string;
};

export type PlanAdminOverview = {
	activeSubscriptions: number;
	pastDueSubscriptions: number;
	activeGrants: number;
	subscriptions: PlanSubscriptionView[];
	failedCleanupJobs: SuperCleanupJobView[];
};
