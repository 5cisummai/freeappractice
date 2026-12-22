export const SUPER_PAST_DUE_GRACE_MS = 7 * 24 * 60 * 60 * 1000;

export const PLANS = ['free', 'super'] as const;
export type Plan = (typeof PLANS)[number];

export type Capability = 'dickie' | 'studyPlans' | 'memory';

export const PLAN_CAPABILITIES = {
	free: { dickie: false, studyPlans: false, memory: false },
	super: { dickie: true, studyPlans: true, memory: true }
} as const satisfies Record<Plan, Record<Capability, boolean>>;

/** Return whether a capability is available under the given plan. */
export function planAllows(plan: Plan, capability: Capability): boolean {
	return PLAN_CAPABILITIES[plan][capability];
}

export const SUPER_BILLING_STATUSES = [
	'active',
	'trialing',
	'past_due',
	'canceled',
	'incomplete',
	'incomplete_expired',
	'unpaid',
	'paused'
] as const;

export type SuperBillingStatus = (typeof SUPER_BILLING_STATUSES)[number];

export function isSuperBillingStatus(value: string): value is SuperBillingStatus {
	return (SUPER_BILLING_STATUSES as readonly string[]).includes(value);
}

export type SuperBillingIssue =
	'payment_failed' | 'payment_action_required' | 'invoice_finalization_failed';

export type SuperAccessReason = 'subscription' | 'past_due_grace' | 'admin_grant' | null;

export type PlanAccess = {
	plan: Plan;
	accessReason: SuperAccessReason;
};

export const FREE_PLAN_ACCESS: PlanAccess = {
	plan: 'free',
	accessReason: null
};

export const INDEFINITE_SUPER_GRANT_EXPIRES_AT = '9999-12-31T23:59:59.000Z';

export function isIndefiniteSuperGrantExpiry(expiresAt: string): boolean {
	return new Date(expiresAt).getUTCFullYear() >= 9999;
}

export type SuperGrantView = {
	id: string;
	userId: string;
	startsAt: string;
	expiresAt: string;
	reason: string;
	createdBy: string;
	createdAt: string;
};

export type SuperSubscriptionView = {
	id: string;
	userId: string;
	stripeCustomerId: string | null;
	stripeSubscriptionId: string | null;
	status: string;
	periodStart: string | null;
	periodEnd: string | null;
	cancelAtPeriodEnd: boolean;
	cancelAt: string | null;
	pastDueSince: string | null;
	superEndedAt: string | null;
	accessReason: SuperAccessReason;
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

export type SuperAdminOverview = {
	activeSubscriptions: number;
	pastDueSubscriptions: number;
	activeGrants: number;
	subscriptions: SuperSubscriptionView[];
	failedCleanupJobs: SuperCleanupJobView[];
};
