import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	isAdminUser: vi.fn(),
	generatePromoCode: vi.fn(),
	redeemPromoCode: vi.fn(),
	retrySuperCleanupJob: vi.fn(),
	grantIndefiniteSuperToClaimedFreeBetaUsers: vi.fn(),
	withAuthedHandler:
		(handler: (event: unknown, userId: string) => Promise<Response>) => async (event: unknown) =>
			handler(event, (event as { locals: { user?: { id: string } } }).locals.user?.id ?? 'user-1')
}));

vi.mock('#lib/billing/promo.server.js', () => ({
	generatePromoCode: mocks.generatePromoCode,
	redeemPromoCode: mocks.redeemPromoCode
}));
vi.mock('#lib/auth/admin.server.js', () => ({ isAdminUser: mocks.isAdminUser }));
vi.mock('#lib/billing/admin.server.js', () => ({
	retrySuperCleanupJob: mocks.retrySuperCleanupJob,
	grantIndefiniteSuperToClaimedFreeBetaUsers: mocks.grantIndefiniteSuperToClaimedFreeBetaUsers
}));
vi.mock('#lib/auth/route-helpers.server.js', () => ({
	withAuthedHandler: mocks.withAuthedHandler
}));

import { POST as generate } from '../../../src/routes/api/admin/super/promo-codes/+server';
import { POST as redeem } from '../../../src/routes/api/me/super/redeem/+server';
import { POST } from '../../../src/routes/api/admin/super/cleanup/+server';
import { POST as grantFreeBeta } from '../../../src/routes/api/admin/super/grants/free-beta/+server';

function event(body: unknown, userId = 'admin-1') {
	return {
		locals: { user: { id: userId } },
		request: new Request('http://localhost/api/admin/super/cleanup', {
			method: 'POST',
			headers: { 'content-type': 'application/json' },
			body: JSON.stringify(body)
		})
	} as Parameters<typeof POST>[0];
}

describe('Super admin cleanup route', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.isAdminUser.mockReturnValue(true);
		mocks.retrySuperCleanupJob.mockResolvedValue(true);
		mocks.grantIndefiniteSuperToClaimedFreeBetaUsers.mockResolvedValue({
			granted: 2,
			skipped: 1
		});
	});

	it('requires admin authorization', async () => {
		mocks.isAdminUser.mockReturnValue(false);
		const response = await POST(event({ jobId: '507f1f77bcf86cd799439011' }));

		expect(response.status).toBe(403);
		expect(mocks.retrySuperCleanupJob).not.toHaveBeenCalled();
	});

	it('validates and retries a selected failed job', async () => {
		const response = await POST(event({ jobId: '507f1f77bcf86cd799439011' }));

		expect(response.status).toBe(200);
		expect(mocks.retrySuperCleanupJob).toHaveBeenCalledWith('507f1f77bcf86cd799439011');

		const invalid = await POST(event({ jobId: '' }));
		expect(invalid.status).toBe(400);
	});
});

describe('Super admin free beta grant route', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.isAdminUser.mockReturnValue(true);
		mocks.grantIndefiniteSuperToClaimedFreeBetaUsers.mockResolvedValue({
			granted: 2,
			skipped: 1
		});
	});

	it('requires admin authorization', async () => {
		mocks.isAdminUser.mockReturnValue(false);
		const response = await grantFreeBeta(event(null));

		expect(response.status).toBe(403);
		expect(mocks.grantIndefiniteSuperToClaimedFreeBetaUsers).not.toHaveBeenCalled();
	});

	it('converts claimed free beta users to indefinite grants', async () => {
		const response = await grantFreeBeta(event(null));

		expect(response.status).toBe(200);
		expect(mocks.grantIndefiniteSuperToClaimedFreeBetaUsers).toHaveBeenCalledWith('admin-1');
		await expect(response.json()).resolves.toEqual({ granted: 2, skipped: 1 });
	});
});

describe('Supporter promo codes', () => {
	it('restricts generation to admins', async () => {
		mocks.isAdminUser.mockReturnValue(false);
		expect((await generate(event({}))).status).toBe(403);
		expect(mocks.generatePromoCode).not.toHaveBeenCalled();
	});

	it('rejects attempts to redeem on behalf of another account', async () => {
		const response = await redeem(event({ code: 'a'.repeat(24), userId: 'other' }));
		expect(response.status).toBe(400);
		expect(mocks.redeemPromoCode).not.toHaveBeenCalled();
	});

	it('uses the signed-in account and reports existing access', async () => {
		mocks.redeemPromoCode.mockResolvedValue({ status: 'already_active' });
		const code = 'a'.repeat(24);
		expect((await redeem(event({ code }, 'student'))).status).toBe(409);
		expect(mocks.redeemPromoCode).toHaveBeenCalledWith('student', code);
	});
});
