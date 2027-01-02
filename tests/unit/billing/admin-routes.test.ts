import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
	isAdminUser: vi.fn(),
	generatePromoCode: vi.fn(),
	redeemPromoCode: vi.fn(),
	retrySuperCleanupJob: vi.fn(),
	previewBetaMigration: vi.fn(),
	migrateBetaGrants: vi.fn(),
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
	retrySuperCleanupJob: mocks.retrySuperCleanupJob
}));
vi.mock('#lib/billing/beta.server.js', () => ({
	previewBetaMigration: mocks.previewBetaMigration,
	migrateBetaGrants: mocks.migrateBetaGrants
}));
vi.mock('#lib/auth/route-helpers.server.js', () => ({
	withAuthedHandler: mocks.withAuthedHandler
}));

import { POST as generate } from '../../../src/routes/api/admin/super/promo-codes/+server';
import { POST as redeem } from '../../../src/routes/api/me/super/redeem/+server';
import { POST } from '../../../src/routes/api/admin/super/cleanup/+server';
import { POST as betaMigration } from '../../../src/routes/api/admin/super/beta-migration/+server';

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

describe('Super beta migration', () => {
	beforeEach(() => {
		vi.clearAllMocks();
		mocks.isAdminUser.mockReturnValue(true);
	});

	it('blocks non-admins from preview and migration', async () => {
		mocks.isAdminUser.mockReturnValue(false);
		for (const action of ['preview', 'migrate']) {
			expect((await betaMigration(event({ action }))).status).toBe(403);
		}
		expect(mocks.previewBetaMigration).not.toHaveBeenCalled();
		expect(mocks.migrateBetaGrants).not.toHaveBeenCalled();
	});

	it('requires an explicit selection after a read-only preview', async () => {
		mocks.previewBetaMigration.mockResolvedValue([{ id: 'a', email: 'a@example.com' }]);
		expect((await betaMigration(event({ action: 'preview' }))).status).toBe(200);
		expect((await betaMigration(event({ action: 'migrate', grantIds: [] }))).status).toBe(400);
		expect(mocks.migrateBetaGrants).not.toHaveBeenCalled();
		mocks.migrateBetaGrants.mockResolvedValue(1);
		const result = await betaMigration(event({ action: 'migrate', grantIds: ['a'] }));
		expect(mocks.migrateBetaGrants).toHaveBeenCalledWith('admin-1', ['a']);
		expect(await result.json()).toEqual({ migrated: 1 });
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

	it('limits beta claims to the session owner', async () => {
		mocks.redeemPromoCode.mockResolvedValue({ status: 'redeemed' });
		expect((await redeem(event({ beta: true, userId: 'other' }))).status).toBe(400);
		expect((await redeem(event({ beta: true }, 'student'))).status).toBe(200);
		expect(mocks.redeemPromoCode).toHaveBeenCalledWith('student', null);
	});

	it('uses the signed-in account and reports existing access', async () => {
		mocks.redeemPromoCode.mockResolvedValue({ status: 'already_active' });
		const code = 'a'.repeat(24);
		expect((await redeem(event({ code }, 'student'))).status).toBe(409);
		expect(mocks.redeemPromoCode).toHaveBeenCalledWith('student', code);
	});
});
