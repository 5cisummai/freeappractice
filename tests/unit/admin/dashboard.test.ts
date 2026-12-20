import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	connectDb: vi.fn(),
	listUsers: vi.fn(),
	getQualityDashboardSnapshot: vi.fn(),
	listFeedbackTabForAdmin: vi.fn()
}));

vi.mock('#lib/auth/server.js', () => ({ auth: { api: { listUsers: mocks.listUsers } } }));
vi.mock('#lib/server/db', () => ({ connectDb: mocks.connectDb }));
vi.mock('#lib/question-bank/gen-stats.server.js', () => ({
	getMcqGenerationCountsByCourse: vi.fn(async () => ({}))
}));
vi.mock('#lib/question-bank/quality/service.server.js', () => ({
	getQualityDashboardSnapshot: mocks.getQualityDashboardSnapshot
}));
vi.mock('#lib/feedback/admin.server.js', () => ({
	listFeedbackTabForAdmin: mocks.listFeedbackTabForAdmin
}));
vi.mock('#lib/question-bank/pool-refill-queue.server.js', () => ({
	listCatalogBuckets: vi.fn(() => []),
	requestPoolRefill: vi.fn(),
	enqueueAllCatalogDeficits: vi.fn()
}));
vi.mock('#lib/question-bank/pool-constants.js', () => ({
	QUESTION_POOL_CONFIG: { mcqTarget: 10, frqTarget: 2 },
	poolTargetForBucket: vi.fn(() => 10)
}));

import { getAdminDashboardData } from '#lib/admin/dashboard.server.js';

const baseOptions = {
	headers: new Headers(),
	search: '',
	page: 1,
	limit: 25
};

describe('admin dashboard query ownership', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.listUsers.mockResolvedValue({ users: [{ id: 'user-1' }], total: 1 });
		mocks.getQualityDashboardSnapshot.mockResolvedValue({
			counts: { good: 0, bad: 0 },
			unlabeledReports: []
		});
		mocks.listFeedbackTabForAdmin.mockResolvedValue({
			items: [
				{
					id: 'fb-1',
					source: 'sidebar',
					category: 'general',
					message: 'Great app',
					createdAt: '2026-08-16T00:00:00.000Z',
					userEmail: 'user@example.com'
				},
				{
					id: 'bug-1',
					source: 'bug_report',
					title: 'Broken question',
					description: 'Answer key looks wrong',
					severity: 'high',
					createdAt: '2026-08-15T00:00:00.000Z',
					reporterEmail: 'reporter@example.com'
				}
			],
			totalSidebar: 1,
			totalBugReports: 1
		});
	});

	it('loads only user data for the users tab', async () => {
		const result = await getAdminDashboardData({ ...baseOptions, tab: 'users' });

		expect(result.users).toEqual([{ id: 'user-1' }]);
		expect(mocks.listUsers).toHaveBeenCalledOnce();
		expect(mocks.getQualityDashboardSnapshot).not.toHaveBeenCalled();
	});

	it('loads only quality data for the quality tab', async () => {
		const result = await getAdminDashboardData({ ...baseOptions, tab: 'quality' });

		expect(result.quality.counts.good).toBe(0);
		expect(mocks.getQualityDashboardSnapshot).toHaveBeenCalledOnce();
		expect(mocks.listUsers).not.toHaveBeenCalled();
	});

	it('falls back unknown tabs to users', async () => {
		const result = await getAdminDashboardData({ ...baseOptions, tab: 'super' });

		expect(result.activeTab).toBe('users');
		expect(mocks.listUsers).toHaveBeenCalledOnce();
	});

	it('loads only feedback data for the feedback tab', async () => {
		const result = await getAdminDashboardData({ ...baseOptions, tab: 'feedback' });

		expect(result.feedback).toHaveLength(2);
		expect(result.totalFeedback).toBe(2);
		expect(result.totalSidebarFeedback).toBe(1);
		expect(result.totalBugReports).toBe(1);
		expect(mocks.listFeedbackTabForAdmin).toHaveBeenCalledOnce();
		expect(mocks.listUsers).not.toHaveBeenCalled();
	});
});
