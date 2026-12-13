/** Per-instance TTL for a shared question-pool slice. */
export const POOL_READ_CACHE_TTL_MS = 45_000;
/** How many active rows to keep in the slice. */
export const POOL_READ_CACHE_LIMIT = 32;

type PoolSliceDoc = {
	questionId?: string;
	randomKey?: number;
};

type CacheEntry<T> = {
	docs: T[];
	expiresAt: number;
};

const cache = new Map<string, CacheEntry<unknown>>();
const inflight = new Map<string, Promise<unknown[]>>();

export function poolReadCacheKey(
	logScope: string,
	course: string,
	unit: string,
	allowStimulusQuestions: boolean | undefined
): string {
	const stimulus = allowStimulusQuestions === false ? '0' : '1';
	return `${logScope}\u0000${course}\u0000${unit}\u0000${stimulus}`;
}

export function peekPoolReadCache<T>(key: string, now = Date.now()): T[] | null {
	const entry = cache.get(key);
	if (!entry || entry.expiresAt <= now) {
		if (entry) cache.delete(key);
		return null;
	}
	return entry.docs as T[];
}

/**
 * Load a shared pool slice once per isolate, coalescing concurrent misses into
 * a single loader call so consecutive `/api/question` hits share one Neon HTTP round-trip.
 */
export async function getOrLoadPoolReadCache<T>(
	key: string,
	loader: () => Promise<T[]>,
	ttlMs = POOL_READ_CACHE_TTL_MS,
	now = Date.now()
): Promise<T[]> {
	const existing = peekPoolReadCache<T>(key, now);
	if (existing) return existing;

	const pending = inflight.get(key);
	if (pending) return pending as Promise<T[]>;

	const promise = loader()
		.then((docs) => {
			if (docs.length) {
				cache.set(key, { docs, expiresAt: Date.now() + ttlMs });
			}
			return docs;
		})
		.finally(() => {
			inflight.delete(key);
		});

	inflight.set(key, promise);
	return promise;
}

export function pickFromPoolSlice<TDoc extends PoolSliceDoc>(
	docs: TDoc[],
	excludeQuestionIds: string[],
	pivot = Math.random()
): TDoc | null {
	const excluded = new Set(excludeQuestionIds);
	const eligible = docs.filter((doc) => !doc.questionId || !excluded.has(doc.questionId));
	if (!eligible.length) return null;

	const sorted = [...eligible].sort((a, b) => (a.randomKey ?? 0) - (b.randomKey ?? 0));
	return sorted.find((doc) => (doc.randomKey ?? 0) >= pivot) ?? sorted[0] ?? null;
}

export function resetPoolReadCache(): void {
	cache.clear();
	inflight.clear();
}
