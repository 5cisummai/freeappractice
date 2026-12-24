import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: vi.fn()
}));
vi.mock('#lib/dickie/personalization/profile.server.js', () => ({
	markSuperAccessStarted: vi.fn()
}));

import { resolvePlanAccess } from '#lib/billing/subscriptions.server.js';
import { PAST_DUE_GRACE_MS, planLimit } from '#lib/billing/plans.js';
import { millicreditsFromCredits } from '#lib/dickie/usage/credits.js';

const now = new Date('2026-08-04T12:00:00.000Z');

describe.each([
	{
		name: 'grant only',
		grants: [{ plan: 'super' }],
		subscriptions: [],
		expected: { plan: 'super', accessReason: 'grant' }
	},
	{
		name: 'subscription only',
		grants: [],
		subscriptions: [
			{
				plan: 'super',
				status: 'active',
				endedAt: null,
				periodEnd: new Date('2026-09-01T00:00:00.000Z'),
				pastDueSince: null
			}
		],
		expected: { plan: 'super', accessReason: 'subscription' }
	},
	{
		name: 'past_due within grace',
		grants: [],
		subscriptions: [
			{
				plan: 'super',
				status: 'past_due',
				endedAt: null,
				periodEnd: new Date('2026-08-01T00:00:00.000Z'),
				pastDueSince: new Date(now.getTime() - PAST_DUE_GRACE_MS + 60_000)
			}
		],
		expected: { plan: 'super', accessReason: 'past_due_grace' }
	},
	{
		name: 'past_due after grace',
		grants: [],
		subscriptions: [
			{
				plan: 'super',
				status: 'past_due',
				endedAt: null,
				periodEnd: new Date('2026-08-01T00:00:00.000Z'),
				pastDueSince: new Date(now.getTime() - PAST_DUE_GRACE_MS - 60_000)
			}
		],
		expected: { plan: 'free', accessReason: null }
	},
	{
		name: 'no grant or usable subscription',
		grants: [],
		subscriptions: [],
		expected: { plan: 'free', accessReason: null }
	},
	{
		name: 'unknown plan string ignored',
		grants: [{ plan: 'enterprise' }],
		subscriptions: [
			{
				plan: 'gold',
				status: 'active',
				endedAt: null,
				periodEnd: new Date('2026-09-01T00:00:00.000Z'),
				pastDueSince: null
			}
		],
		expected: { plan: 'free', accessReason: null }
	},
	{
		name: 'grant preferred when both present for same plan',
		grants: [{ plan: 'super' }],
		subscriptions: [
			{
				plan: 'super',
				status: 'active',
				endedAt: null,
				periodEnd: new Date('2026-09-01T00:00:00.000Z'),
				pastDueSince: null
			}
		],
		expected: { plan: 'super', accessReason: 'grant' }
	}
])('resolvePlanAccess: $name', ({ grants, subscriptions, expected }) => {
	it(`returns ${expected.plan}/${expected.accessReason}`, () => {
		expect(resolvePlanAccess(grants, subscriptions, now)).toEqual(expected);
	});
});

describe('planLimit', () => {
	it('returns the configured monthly credit limit', () => {
		expect(planLimit('free', 'monthlyCredits')).toBe(0);
		expect(planLimit('super', 'monthlyCredits')).toBe(200);
	});

	it('treats null credit limits as unlimited millicredits', () => {
		expect(millicreditsFromCredits(null)).toBeNull();
		expect(millicreditsFromCredits(200)).toBe(200_000);
	});
});
