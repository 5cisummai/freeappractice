import { and, desc, eq, gt, isNull, lte, or, sql } from 'drizzle-orm';
import { randomUUID } from 'node:crypto';
import { createPolarCore } from '@polar-sh/sdk/2026-10';
import { listProducts } from '@polar-sh/sdk/2026-10/services/products';

import { isPlan, type Plan } from '#lib/billing/plans.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { planSubscriptions } from '#lib/server/neon/schema.js';

export const POLAR_PROVIDER = 'polar' as const;

/** Product external IDs from polar.config.ts → app plan. */
export const POLAR_PRODUCT_PLANS = {
	super_monthly: 'super',
	super_yearly: 'super'
} as const satisfies Record<string, Plan>;

export type PolarProductExternalId = keyof typeof POLAR_PRODUCT_PLANS;

/** Checkout slug → product external ID. */
export const POLAR_CHECKOUT_PRODUCTS = [
	{ externalId: 'super_monthly', slug: 'super-monthly', name: 'Supporter (Monthly)' },
	{ externalId: 'super_yearly', slug: 'super-yearly', name: 'Supporter (Yearly)' }
] as const satisfies ReadonlyArray<{
	externalId: PolarProductExternalId;
	slug: string;
	name: string;
}>;

export type PolarSubscriptionInput = {
	id: string;
	status: string;
	/** Polar Subscription.created_at — ISO string. */
	created_at: string;
	/** Polar Subscription.modified_at — ISO string or null. */
	modified_at: string | null;
	current_period_start: string | null;
	current_period_end: string | null;
	cancel_at_period_end: boolean;
	ended_at: string | null;
	past_due_at?: string | null;
	customer: {
		id: string;
		external_id?: string | null;
	};
	product: {
		id: string;
		name?: string | null;
		external_id?: string | null;
		metadata?: Record<string, string | number | boolean> | null;
	};
};

export type PolarSubscriptionRow = {
	userId: string;
	provider: typeof POLAR_PROVIDER;
	providerCustomerId: string;
	providerSubscriptionId: string;
	plan: Plan;
	status: string;
	periodStart: Date | null;
	periodEnd: Date | null;
	cancelAtPeriodEnd: boolean;
	endedAt: Date | null;
	pastDueSince: Date | null;
};

function parseDate(value: string | null | undefined): Date | null {
	if (!value) return null;
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? null : date;
}

function resolveProductExternalId(product: PolarSubscriptionInput['product']): string | null {
	if (typeof product.external_id === 'string' && product.external_id.length > 0) {
		return product.external_id;
	}
	const meta = product.metadata?.external_id;
	if (typeof meta === 'string' && meta.length > 0) return meta;
	const byName = POLAR_CHECKOUT_PRODUCTS.find((entry) => entry.name === product.name);
	return byName?.externalId ?? null;
}

function mapPolarStatus(status: string): string {
	switch (status) {
		case 'active':
		case 'trialing':
			return 'active';
		case 'past_due':
		case 'unpaid':
			return 'past_due';
		default:
			return status;
	}
}

/** Pure mapping from a Polar subscription payload to a plan_subscriptions row. */
export function polarSubscriptionToRow(
	subscription: PolarSubscriptionInput,
	now = new Date()
): PolarSubscriptionRow | null {
	const userId = subscription.customer.external_id?.trim();
	if (!userId) return null;

	const externalId = resolveProductExternalId(subscription.product);
	if (!externalId || !(externalId in POLAR_PRODUCT_PLANS)) return null;

	const plan = POLAR_PRODUCT_PLANS[externalId as PolarProductExternalId];
	if (!isPlan(plan)) return null;

	const status = mapPolarStatus(subscription.status);
	const pastDueSince = status === 'past_due' ? (parseDate(subscription.past_due_at) ?? now) : null;

	return {
		userId,
		provider: POLAR_PROVIDER,
		providerCustomerId: subscription.customer.id,
		providerSubscriptionId: subscription.id,
		plan,
		status,
		periodStart: parseDate(subscription.current_period_start),
		periodEnd: parseDate(subscription.current_period_end),
		cancelAtPeriodEnd: Boolean(subscription.cancel_at_period_end),
		endedAt: parseDate(subscription.ended_at),
		pastDueSince
	};
}

type PolarClient = ReturnType<typeof createPolarCore>;

let polarClient: PolarClient | null = null;

export function createAppPolarClient(accessToken: string, environment: 'sandbox' | 'production') {
	return createPolarCore({
		accessToken,
		environment
	});
}

export function setPolarClient(client: PolarClient | null) {
	polarClient = client;
}

export function getPolarClient(): PolarClient {
	if (!polarClient) {
		throw new Error('Polar client is not configured');
	}
	return polarClient;
}

type ProductWithExternalId = {
	id: string;
	name: string;
	external_id?: string | null;
	metadata?: Record<string, string | number | boolean>;
};

/** Resolve checkout slug → Polar product UUID via external ID / name. */
export async function resolvePolarCheckoutProducts(): Promise<
	Array<{ productId: string; slug: string }>
> {
	const client = getPolarClient();
	const listed = await listProducts(client)({ is_archived: false, limit: 100 });
	const items = (listed.items ?? []) as ProductWithExternalId[];

	return POLAR_CHECKOUT_PRODUCTS.flatMap(({ externalId, slug, name }) => {
		const match = items.find(
			(product) =>
				product.external_id === externalId ||
				product.name === name ||
				product.metadata?.external_id === externalId
		);
		if (!match) {
			throw new Error(`Polar product not found for ${externalId} (${slug})`);
		}
		return { productId: match.id, slug };
	});
}

/** Prefer modified_at, else created_at. Fail closed so Polar can retry a bad payload. */
function polarEventAt(subscription: PolarSubscriptionInput): Date {
	const eventAt = parseDate(subscription.modified_at ?? subscription.created_at);
	if (!eventAt) {
		throw new Error('Polar subscription webhook missing valid modified_at/created_at');
	}
	return eventAt;
}

/** Upsert a Polar subscription into plan_subscriptions. */
export async function syncPolarSubscription(
	subscription: PolarSubscriptionInput,
	now = new Date()
): Promise<void> {
	const mapped = polarSubscriptionToRow(subscription, now);
	if (!mapped) return;

	const eventAt = polarEventAt(subscription);
	const values = {
		userId: mapped.userId,
		providerCustomerId: mapped.providerCustomerId,
		plan: mapped.plan,
		status: mapped.status,
		periodStart: mapped.periodStart,
		periodEnd: mapped.periodEnd,
		cancelAtPeriodEnd: mapped.cancelAtPeriodEnd,
		endedAt: mapped.endedAt,
		updatedAt: eventAt
	};

	const db = getNeonDatabase();
	await db
		.insert(planSubscriptions)
		.values({
			id: randomUUID(),
			provider: mapped.provider,
			providerSubscriptionId: mapped.providerSubscriptionId,
			...values,
			pastDueSince: mapped.pastDueSince,
			createdAt: now
		})
		.onConflictDoUpdate({
			target: [planSubscriptions.provider, planSubscriptions.providerSubscriptionId],
			set: {
				...values,
				pastDueSince:
					mapped.status === 'past_due'
						? sql`coalesce(${planSubscriptions.pastDueSince}, excluded.past_due_since)`
						: null
			},
			// Reject older Polar snapshots; compare against the inserted watermark.
			setWhere: lte(planSubscriptions.updatedAt, sql`excluded.updated_at`)
		})
		.catch((error: unknown) => {
			// Deletion can race delivery. Acknowledge only the missing account FK.
			const cause = error instanceof Error ? (error.cause ?? error) : error;
			if (
				cause &&
				typeof cause === 'object' &&
				'code' in cause &&
				cause.code === '23503' &&
				'constraint' in cause &&
				cause.constraint === 'plan_subscriptions_user_id_users_id_fk'
			)
				return;
			throw error;
		});
}

export type PolarBillingSummary = {
	accessReason: 'grant' | 'subscription' | 'past_due_grace' | null;
	polarAvailable: boolean;
	hasPolarSubscription: boolean;
	cancelAtPeriodEnd: boolean;
	periodEnd: string | null;
};

/** Latest manageable Polar subscription row for settings / billing UI. */
export async function getPolarBillingSummary(
	userId: string,
	accessReason: PolarBillingSummary['accessReason']
): Promise<PolarBillingSummary> {
	const db = getNeonDatabase();
	const [row] = await db
		.select({
			cancelAtPeriodEnd: planSubscriptions.cancelAtPeriodEnd,
			periodEnd: planSubscriptions.periodEnd
		})
		.from(planSubscriptions)
		.where(
			and(
				eq(planSubscriptions.userId, userId),
				eq(planSubscriptions.provider, POLAR_PROVIDER),
				isNull(planSubscriptions.endedAt),
				or(
					eq(planSubscriptions.status, 'past_due'),
					and(eq(planSubscriptions.status, 'active'), gt(planSubscriptions.periodEnd, new Date()))
				)
			)
		)
		.orderBy(desc(planSubscriptions.updatedAt))
		.limit(1);

	return {
		accessReason,
		polarAvailable: polarClient !== null,
		hasPolarSubscription: Boolean(row),
		cancelAtPeriodEnd: row?.cancelAtPeriodEnd ?? false,
		periodEnd: row?.periodEnd ? new Date(row.periodEnd).toISOString() : null
	};
}
