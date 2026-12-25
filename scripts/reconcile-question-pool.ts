/**
 * scripts/reconcile-question-pool.ts
 *
 * Full-catalog reconcile: refresh target/observedCount on every bucket, enqueue
 * low-water deficits, and idle stale pending jobs that are already at target.
 * Full-catalog count + bulk upsert. Ops only, not cron.
 *
 *   pnpm run pool:reconcile
 */

import 'dotenv/config';
import { reconcilePoolRefillJobs } from '../src/lib/question-bank/pool-refill-queue.server';
import { QUESTION_POOL_CONFIG } from '../src/lib/question-bank/pool-constants';

async function main() {
	const result = await reconcilePoolRefillJobs(QUESTION_POOL_CONFIG);
	console.log(
		`Reconciled ${result.reconciled} bucket(s); enqueued ${result.enqueued} deficit job(s).`
	);
	process.exit(0);
}

main().catch((error) => {
	console.error(error);
	process.exit(1);
});
