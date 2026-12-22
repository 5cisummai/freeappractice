import { describe, expect, it, vi } from 'vitest';

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: vi.fn()
}));
vi.mock('#lib/agent/personalization/profile.server.js', () => ({
	markSuperAccessStarted: vi.fn()
}));

import { resolvePlanAccess } from '#lib/billing/subscriptions.server.js';
import { SUPER_PAST_DUE_GRACE_MS } from '#lib/billing/types.js';

const now = new Date('2026-08-04T12:00:00.000Z');

describe('resolvePlanAccess', () => {
	it('prefers an active admin grant', () => {
		expect(resolvePlanAccess(true, [], now)).toEqual({
			plan: 'super',
			accessReason: 'admin_grant'
		});
	});

	it('accepts an active billing row without a grant', () => {
		expect(
			resolvePlanAccess(
				false,
				[
					{
						status: 'active',
						superEndedAt: null,
						billingIssue: null,
						periodEnd: new Date('2026-09-01T00:00:00.000Z'),
						pastDueSince: null
					}
				],
				now
			)
		).toEqual({ plan: 'super', accessReason: 'subscription' });
	});

	it('accepts past_due within the grace window', () => {
		expect(
			resolvePlanAccess(
				false,
				[
					{
						status: 'past_due',
						superEndedAt: null,
						billingIssue: null,
						periodEnd: new Date('2026-08-01T00:00:00.000Z'),
						pastDueSince: new Date(now.getTime() - SUPER_PAST_DUE_GRACE_MS + 60_000)
					}
				],
				now
			)
		).toEqual({ plan: 'super', accessReason: 'past_due_grace' });
	});

	it('denies past_due after the grace window', () => {
		expect(
			resolvePlanAccess(
				false,
				[
					{
						status: 'past_due',
						superEndedAt: null,
						billingIssue: null,
						periodEnd: new Date('2026-08-01T00:00:00.000Z'),
						pastDueSince: new Date(now.getTime() - SUPER_PAST_DUE_GRACE_MS - 60_000)
					}
				],
				now
			)
		).toEqual({ plan: 'free', accessReason: null });
	});

	it('denies when there is no grant or usable billing row', () => {
		expect(resolvePlanAccess(false, [], now)).toEqual({ plan: 'free', accessReason: null });
	});
});
