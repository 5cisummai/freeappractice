/** Deny managed OAuth client CRUD. CIMD clients do not use these endpoints. */
export async function denyOAuthClientManagement(): Promise<false> {
	return false;
}
