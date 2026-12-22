import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: vi.fn()
}));

import { polarSubscriptionToRow, type PolarSubscriptionInput } from '#lib/billing/polar.server.js';
import { resolvePlanAccess } from '#lib/billing/subscriptions.server.js';

const now = new Date('2026-08-04T12:00:00.000Z');

function baseSubscription(
	overrides: Partial<PolarSubscriptionInput> & {
		customer?: Partial<PolarSubscriptionInput['customer']>;
		product?: Partial<PolarSubscriptionInput['product']>;
	} = {}
): PolarSubscriptionInput {
	const { customer, product, ...rest } = overrides;
	return {
		id: 'sub_123',
		status: 'active',
		current_period_start: '2026-08-01T00:00:00.000Z',
		current_period_end: '2026-09-01T00:00:00.000Z',
		cancel_at_period_end: false,
		ended_at: null,
		past_due_at: null,
		customer: {
			id: 'cus_123',
			external_id: 'user_abc',
			...customer
		},
		product: {
			id: 'prod_monthly',
			name: 'Super (Monthly)',
			external_id: 'super_monthly',
			...product
		},
		...rest
	};
}

describe.each([
	{
		name: 'monthly product maps to super active',
		input: baseSubscription(),
		expected: {
			userId: 'user_abc',
			plan: 'super',
			status: 'active',
			provider: 'polar',
			providerSubscriptionId: 'sub_123',
			cancelAtPeriodEnd: false
		}
	},
	{
		name: 'yearly product maps to super',
		input: baseSubscription({
			product: { id: 'prod_yearly', name: 'Super (Yearly)', external_id: 'super_yearly' }
		}),
		expected: {
			userId: 'user_abc',
			plan: 'super',
			status: 'active',
			provider: 'polar',
			providerSubscriptionId: 'sub_123',
			cancelAtPeriodEnd: false
		}
	},
	{
		name: 'trialing maps to active',
		input: baseSubscription({ status: 'trialing' }),
		expected: {
			userId: 'user_abc',
			plan: 'super',
			status: 'active',
			provider: 'polar',
			providerSubscriptionId: 'sub_123',
			cancelAtPeriodEnd: false
		}
	},
	{
		name: 'past_due maps to past_due',
		input: baseSubscription({
			status: 'past_due',
			past_due_at: '2026-08-03T00:00:00.000Z'
		}),
		expected: {
			userId: 'user_abc',
			plan: 'super',
			status: 'past_due',
			provider: 'polar',
			providerSubscriptionId: 'sub_123',
			cancelAtPeriodEnd: false
		}
	},
	{
		name: 'unpaid maps to past_due',
		input: baseSubscription({ status: 'unpaid' }),
		expected: {
			userId: 'user_abc',
			plan: 'super',
			status: 'past_due',
			provider: 'polar',
			providerSubscriptionId: 'sub_123',
			cancelAtPeriodEnd: false
		}
	},
	{
		name: 'canceled status kept as-is',
		input: baseSubscription({
			status: 'canceled',
			ended_at: '2026-08-02T00:00:00.000Z'
		}),
		expected: {
			userId: 'user_abc',
			plan: 'super',
			status: 'canceled',
			provider: 'polar',
			providerSubscriptionId: 'sub_123',
			cancelAtPeriodEnd: false
		}
	},
	{
		name: 'unknown product returns null',
		input: baseSubscription({
			product: { id: 'prod_other', name: 'Other', external_id: 'enterprise' }
		}),
		expected: null
	},
	{
		name: 'missing customer external_id returns null',
		input: baseSubscription({ customer: { id: 'cus_123', external_id: null } }),
		expected: null
	},
	{
		name: 'name fallback maps monthly product',
		input: baseSubscription({
			product: { id: 'prod_monthly', name: 'Super (Monthly)', external_id: null }
		}),
		expected: {
			userId: 'user_abc',
			plan: 'super',
			status: 'active',
			provider: 'polar',
			providerSubscriptionId: 'sub_123',
			cancelAtPeriodEnd: false
		}
	}
])('polarSubscriptionToRow: $name', ({ input, expected }) => {
	it('maps correctly', () => {
		const row = polarSubscriptionToRow(input, now);
		if (expected === null) {
			expect(row).toBeNull();
			return;
		}
		expect(row).toMatchObject(expected);
		expect(row?.periodEnd?.toISOString()).toBe('2026-09-01T00:00:00.000Z');
	});
});

it('mapped active subscription resolves to super via resolvePlanAccess', () => {
	const row = polarSubscriptionToRow(baseSubscription(), now);
	expect(row).not.toBeNull();
	const access = resolvePlanAccess(
		[],
		[
			{
				plan: row!.plan,
				status: row!.status,
				endedAt: row!.endedAt,
				periodEnd: row!.periodEnd,
				pastDueSince: row!.pastDueSince
			}
		],
		now
	);
	expect(access).toEqual({ plan: 'super', accessReason: 'subscription' });
});

it.each(['supporter_monthly', 'supporter_yearly'])('recognizes %s alongside a Super grant', (external_id) => {
	const row = polarSubscriptionToRow(baseSubscription({ product: { id: 'prod', external_id } }), now);
	expect(resolvePlanAccess([{ plan: 'super' }], [row!], now).plan).toBe('supporter');
});
