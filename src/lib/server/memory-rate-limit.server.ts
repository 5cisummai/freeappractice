export type SlidingWindowResult = {
	success: boolean;
	reset: number;
};

/** Per-process sliding windows. Resets on deploy/restart; not shared across replicas. */
const windows = new Map<string, number[]>();

let lastPruneAt = 0;
const PRUNE_EVERY_MS = 60_000;

function pruneStale(now: number) {
	if (now - lastPruneAt < PRUNE_EVERY_MS) return;
	lastPruneAt = now;
	for (const [key, stamps] of windows) {
		const newest = stamps[stamps.length - 1];
		// Drop keys with no recent activity (older than 15 minutes).
		if (!newest || now - newest > 15 * 60_000) windows.delete(key);
	}
}

/**
 * Sliding-window rate limit in process memory.
 * `reset` is an absolute epoch-ms timestamp when the next request may succeed.
 */
export function limitWithSlidingWindow(options: {
	prefix: string;
	identifier: string;
	limit: number;
	windowMs: number;
}): SlidingWindowResult {
	const { prefix, identifier, limit, windowMs } = options;
	const key = `${prefix}:${identifier}`;
	const now = Date.now();
	const windowStart = now - windowMs;
	pruneStale(now);

	const stamps = (windows.get(key) ?? []).filter((stamp) => stamp > windowStart);
	if (stamps.length >= limit) {
		const oldest = stamps[0] ?? now;
		windows.set(key, stamps);
		return { success: false, reset: oldest + windowMs };
	}

	stamps.push(now);
	windows.set(key, stamps);
	return { success: true, reset: 0 };
}

/** Test helper: clear all in-memory windows. */
export function resetMemoryRateLimitsForTests() {
	windows.clear();
	lastPruneAt = 0;
}
