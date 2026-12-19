import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	courses: vi.fn(),
	billing: vi.fn(),
	beta: vi.fn()
}));
vi.mock('#lib/flags.js', () => ({ isSuperFreeBetaEnabled: mocks.beta }));
vi.mock('#lib/users/model.server.js', () => ({ getUserCourses: mocks.courses }));
vi.mock('#lib/billing/subscriptions.server.js', () => ({ getSuperBillingView: mocks.billing }));

import { getUserSettings } from '#lib/users/settings.server.js';

const profile = {} as Parameters<typeof getUserSettings>[2];

describe('getUserSettings', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.courses.mockResolvedValue(['AP Biology']);
		mocks.billing.mockResolvedValue({ status: 'active' });
		mocks.beta.mockResolvedValue(false);
	});

	it('returns selected courses for a free plan', async () => {
		const result = await getUserSettings(
			'student-1',
			{ plan: 'free', accessReason: null },
			profile
		);
		expect(result.selectedCourses).toEqual(['AP Biology']);
	});

	it('returns billing details for a paid plan', async () => {
		const result = await getUserSettings(
			'student-1',
			{ plan: 'super', accessReason: 'subscription' },
			profile
		);
		expect(result.billing).toEqual({ status: 'active' });
	});
});
