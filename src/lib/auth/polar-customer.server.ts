import { errors } from '@polar-sh/sdk/2026-10';
import { deleteExternalCustomers } from '@polar-sh/sdk/2026-10/services/customers';
import type { createAppPolarClient } from '#lib/billing/polar.server.js';

type PolarClient = ReturnType<typeof createAppPolarClient>;

/** Deletes the Polar customer before auth account removal. Missing customers are fine. */
export async function deletePolarCustomerForAccount(
	client: PolarClient,
	userId: string
): Promise<void> {
	try {
		await deleteExternalCustomers(client)(userId);
	} catch (error) {
		if (error instanceof errors.ResourceNotFound) return;
		throw error;
	}
}
