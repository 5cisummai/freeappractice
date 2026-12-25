import { logger } from '#lib/server/logger.js';

/** Fire-and-forget non-critical work on the long-lived Node process. */
export function scheduleBackgroundTask(task: Promise<unknown>): void {
	void task.catch((error) => logger.warn('Background task failed', { error }));
}
