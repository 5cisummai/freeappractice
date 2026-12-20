/** Billing maintenance is paused while Super / Stripe are unplugged. */
export async function runBillingMaintenance(_now = new Date(), _batchSize = 50): Promise<number> {
	return 0;
}
