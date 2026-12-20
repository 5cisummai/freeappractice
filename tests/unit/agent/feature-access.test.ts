import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	getTutorProfileView: vi.fn(),
	getAgeConfirmedAt: vi.fn(),
	getAssistantFeaturesEnabledForRequest: vi.fn()
}));

vi.mock('#lib/agent/personalization/profile.server.js', () => ({
	getTutorProfileView: mocks.getTutorProfileView,
	getAgeConfirmedAt: mocks.getAgeConfirmedAt
}));
vi.mock('#lib/users/assistant-preferences.server.js', () => ({
	getAssistantFeaturesEnabledForRequest: mocks.getAssistantFeaturesEnabledForRequest
}));

import { authorizeFeatureRequest } from '#lib/agent/access.server.js';

const profile = {
	ageConfirmedAt: '2026-08-04T00:00:00.000Z'
};

describe.each(['studyPlans', 'pip'] as const)('authorizeFeatureRequest for %s', (feature) => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.getTutorProfileView.mockResolvedValue(profile);
		mocks.getAgeConfirmedAt.mockResolvedValue(new Date(profile.ageConfirmedAt));
		mocks.getAssistantFeaturesEnabledForRequest.mockResolvedValue(true);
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

		const memory = await authorizeFeatureRequest({ locals: {} }, 'user-1', 'memory');
		expect(memory).toMatchObject({ allowed: true });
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
	});

	it('returns resolved facts to the implementation', async () => {
		const locals = {};
		const result = await authorizeFeatureRequest({ locals }, 'user-1', feature);

		expect(result).toMatchObject({
			allowed: true,
			userId: 'user-1',
			profile
		});
		expect(mocks.getAgeConfirmedAt).toHaveBeenCalledWith('user-1');
		expect(mocks.getTutorProfileView).toHaveBeenCalledWith('user-1');
	});
});
