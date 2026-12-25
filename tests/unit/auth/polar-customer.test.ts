import { beforeEach, describe, expect, it, vi } from 'vitest';

const deleteExternal = vi.fn();

vi.mock('@polar-sh/sdk/2026-10/services/customers', () => ({
	deleteExternalCustomers: () => deleteExternal
}));

vi.mock('@polar-sh/sdk/2026-10', () => {
	class ResourceNotFound extends Error {
		statusCode = 404;
		constructor() {
			super('not found');
		}
	}
	return { errors: { ResourceNotFound } };
});

import { errors } from '@polar-sh/sdk/2026-10';
import { deletePolarCustomerForAccount } from '#lib/auth/polar-customer.server.js';

describe('deletePolarCustomerForAccount', () => {
	beforeEach(() => {
		deleteExternal.mockReset();
	});

	it('deletes the Polar customer by external user id', async () => {
		deleteExternal.mockResolvedValue(undefined);
		await deletePolarCustomerForAccount({} as never, 'user-1');
		expect(deleteExternal).toHaveBeenCalledWith('user-1');
	});

	it('ignores a missing Polar customer', async () => {
		const Missing = errors.ResourceNotFound as unknown as new () => Error;
		deleteExternal.mockRejectedValue(new Missing());
		await expect(deletePolarCustomerForAccount({} as never, 'user-1')).resolves.toBeUndefined();
	});

	it('rethrows Polar outages so account deletion aborts', async () => {
		deleteExternal.mockRejectedValue(new Error('polar down'));
		await expect(deletePolarCustomerForAccount({} as never, 'user-1')).rejects.toThrow(
			'polar down'
		);
	});
});
