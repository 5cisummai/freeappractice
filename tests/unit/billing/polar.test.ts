import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = {
	getNeonDatabase: vi.fn(),
	insert: vi.fn(),
	values: vi.fn(),
	onConflictDoUpdate: vi.fn()
};

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: (...args: unknown[]) => mocks.getNeonDatabase(...args)
}));

import {
	polarSubscriptionToRow,
	syncPolarSubscription,
	type PolarSubscriptionInput
} from '#lib/billing/polar.server.js';
import { planSubscriptions } from '#lib/server/neon/schema.js';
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
		created_at: '2026-08-01T00:00:00.000Z',
		modified_at: '2026-08-04T11:00:00.000Z',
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
			name: 'Supporter (Monthly)',
			external_id: 'super_monthly',
			...product
		},
		...rest
	};
}

beforeEach(() => {
	mocks.insert.mockReset();
	mocks.values.mockReset();
	mocks.onConflictDoUpdate.mockReset();
	mocks.onConflictDoUpdate.mockResolvedValue(undefined);
	mocks.values.mockReturnValue({ onConflictDoUpdate: mocks.onConflictDoUpdate });
	mocks.insert.mockReturnValue({ values: mocks.values });
	mocks.getNeonDatabase.mockReturnValue({ insert: mocks.insert });
});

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
			product: { id: 'prod_yearly', name: 'Supporter (Yearly)', external_id: 'super_yearly' }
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
			product: { id: 'prod_monthly', name: 'Supporter (Monthly)', external_id: null }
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

describe('syncPolarSubscription', () => {
	it('upserts on provider subscription id with a modified_at watermark', async () => {
		await syncPolarSubscription(baseSubscription(), now);

		expect(mocks.insert).toHaveBeenCalledWith(planSubscriptions);
		expect(mocks.values).toHaveBeenCalledWith(
			expect.objectContaining({
				userId: 'user_abc',
				provider: 'polar',
				providerSubscriptionId: 'sub_123',
				status: 'active',
				updatedAt: new Date('2026-08-04T11:00:00.000Z'),
				createdAt: now
			})
		);

		const conflict = mocks.onConflictDoUpdate.mock.calls[0]?.[0] as {
			target: unknown;
			set: { updatedAt: Date; status: string };
			setWhere: unknown;
		};
		expect(conflict.target).toEqual([
			planSubscriptions.provider,
			planSubscriptions.providerSubscriptionId
		]);
		expect(conflict.set).toMatchObject({
			status: 'active',
			updatedAt: new Date('2026-08-04T11:00:00.000Z')
		});
		expect(conflict.setWhere).toBeTruthy();
	});

	it('preserves past_due_since on conflict via coalesce and still guards stale events', async () => {
		await syncPolarSubscription(
			baseSubscription({
				status: 'past_due',
				past_due_at: '2026-08-03T00:00:00.000Z',
				modified_at: '2026-08-04T10:30:00.000Z'
			}),
			now
		);

		const conflict = mocks.onConflictDoUpdate.mock.calls[0]?.[0] as {
			set: { pastDueSince: unknown; updatedAt: Date };
			setWhere: unknown;
		};
		expect(mocks.values).toHaveBeenCalledWith(
			expect.objectContaining({
				status: 'past_due',
				pastDueSince: new Date('2026-08-03T00:00:00.000Z'),
				updatedAt: new Date('2026-08-04T10:30:00.000Z')
			})
		);
		expect(conflict.set.pastDueSince).toBeTruthy();
		expect(conflict.set.updatedAt).toEqual(new Date('2026-08-04T10:30:00.000Z'));
		expect(conflict.setWhere).toBeTruthy();
	});

	it('uses created_at when modified_at is null', async () => {
		await syncPolarSubscription(baseSubscription({ modified_at: null }), now);

		expect(mocks.values).toHaveBeenCalledWith(
			expect.objectContaining({
				updatedAt: new Date('2026-08-01T00:00:00.000Z')
			})
		);
	});

	it('throws when provider timestamps are missing or invalid', async () => {
		await expect(
			syncPolarSubscription(
				baseSubscription({ modified_at: null, created_at: 'not-a-date' }),
				now
			)
		).rejects.toThrow(/modified_at\/created_at/);
		expect(mocks.insert).not.toHaveBeenCalled();
	});
});

