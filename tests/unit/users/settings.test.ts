import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	courses: vi.fn()
}));
vi.mock('#lib/users/model.server.js', () => ({ getUserCourses: mocks.courses }));

import { getUserSettings } from '#lib/users/settings.server.js';

const profile = {} as Parameters<typeof getUserSettings>[1];

describe('getUserSettings', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.courses.mockResolvedValue(['AP Biology']);
	});

	it('returns selected courses and profile', async () => {
		const result = await getUserSettings('student-1', profile);
		expect(result).toEqual({
			selectedCourses: ['AP Biology'],
			profile
		});
	});
});
