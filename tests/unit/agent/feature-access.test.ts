import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	getTutorProfileView: vi.fn(),
	getAgeConfirmedAt: vi.fn(),
	getAssistantFeaturesEnabledForRequest: vi.fn(),
	getPlanAccess: vi.fn()
}));

vi.mock('#lib/agent/personalization/profile.server.js', () => ({
	getTutorProfileView: mocks.getTutorProfileView,
	getAgeConfirmedAt: mocks.getAgeConfirmedAt
}));
vi.mock('#lib/users/assistant-preferences.server.js', () => ({
	getAssistantFeaturesEnabledForRequest: mocks.getAssistantFeaturesEnabledForRequest
}));
vi.mock('#lib/billing/subscriptions.server.js', () => ({
	getPlanAccess: mocks.getPlanAccess
}));

import { authorizeFeatureRequest } from '#lib/agent/access.server.js';
import { planHasFeature, type Feature, type Plan } from '#lib/billing/plans.js';

const profile = {
	ageConfirmedAt: '2026-08-04T00:00:00.000Z'
};

describe.each(['studyPlans', 'dickie'] as const)('authorizeFeatureRequest for %s', (feature) => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.getTutorProfileView.mockResolvedValue(profile);
		mocks.getAgeConfirmedAt.mockResolvedValue(new Date(profile.ageConfirmedAt));
		mocks.getAssistantFeaturesEnabledForRequest.mockResolvedValue(true);
		mocks.getPlanAccess.mockResolvedValue({ plan: 'super', accessReason: 'grant' });
	});

	it('denies disabled assistant features before age, but leaves memory management available', async () => {
		mocks.getAssistantFeaturesEnabledForRequest.mockResolvedValue(false);
		const studyPlans = await authorizeFeatureRequest({ locals: {} }, 'user-1', feature);
		expect(studyPlans).toMatchObject({
			allowed: false,
			status: 403,
			code: 'assistant_disabled',
			message: 'Assistant features are disabled for this account.'
		});
		expect(mocks.getAgeConfirmedAt).not.toHaveBeenCalled();
		expect(mocks.getPlanAccess).not.toHaveBeenCalled();

		const memory = await authorizeFeatureRequest({ locals: {} }, 'user-1', 'memory');
		expect(memory).toMatchObject({ allowed: true, plan: 'super' });
	});

	it('uses the exact common age denial without loading the profile', async () => {
		mocks.getAgeConfirmedAt.mockResolvedValue(null);
		const result = await authorizeFeatureRequest({ locals: {} }, 'user-1', feature);

		expect(result).toEqual({
			allowed: false,
			status: 403,
			code: 'age_required',
			message: 'You must be at least 13 to use personalized features.'
		});
		expect(mocks.getTutorProfileView).not.toHaveBeenCalled();
		expect(mocks.getPlanAccess).not.toHaveBeenCalled();
	});

	it('denies free-plan users with plan_required', async () => {
		mocks.getPlanAccess.mockResolvedValue({ plan: 'free', accessReason: null });
		const result = await authorizeFeatureRequest({ locals: {} }, 'user-1', feature);

		expect(result).toEqual({
			allowed: false,
			status: 403,
			code: 'plan_required',
			message: 'This feature requires a plan upgrade.'
		});
		expect(mocks.getTutorProfileView).not.toHaveBeenCalled();
	});

	it('returns resolved facts to the implementation', async () => {
		const locals = {};
		const result = await authorizeFeatureRequest({ locals }, 'user-1', feature);

		expect(result).toMatchObject({
			allowed: true,
			userId: 'user-1',
			plan: 'super',
			profile
		});
		expect(mocks.getAgeConfirmedAt).toHaveBeenCalledWith('user-1');
		expect(mocks.getPlanAccess).toHaveBeenCalledWith('user-1');
		expect(mocks.getTutorProfileView).toHaveBeenCalledWith('user-1');
	});
});

describe.each([
	['free', 'dickie', false],
	['free', 'studyPlans', false],
	['free', 'memory', false],
	['super', 'dickie', true],
	['super', 'studyPlans', true],
	['super', 'memory', true]
] as const satisfies ReadonlyArray<readonly [Plan, Feature, boolean]>)(
	'planHasFeature(%s, %s)',
	(plan, feature, expected) => {
		it(`returns ${expected}`, () => {
			expect(planHasFeature(plan, feature)).toBe(expected);
		});
	}
);
