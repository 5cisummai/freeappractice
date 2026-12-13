import { afterEach, describe, expect, it, vi } from 'vitest';
import {
	getOrLoadPoolReadCache,
	peekPoolReadCache,
	pickFromPoolSlice,
	POOL_READ_CACHE_TTL_MS,
	poolReadCacheKey,
	resetPoolReadCache
} from '#lib/question-bank/pool-read-cache.server.js';

afterEach(() => {
	resetPoolReadCache();
	vi.useRealTimers();
});

describe('poolReadCacheKey', () => {
	it('separates stimulus-on and stimulus-off slices', () => {
		expect(poolReadCacheKey('pool', 'AP Biology', 'Unit 1', true)).not.toBe(
			poolReadCacheKey('pool', 'AP Biology', 'Unit 1', false)
		);
	});
});

describe('pickFromPoolSlice', () => {
	const docs = [
		{ questionId: 'a', randomKey: 0.1 },
		{ questionId: 'b', randomKey: 0.4 },
		{ questionId: 'c', randomKey: 0.8 }
	];

	it('selects the first eligible doc at or after the pivot and wraps', () => {
		expect(pickFromPoolSlice(docs, [], 0.35)?.questionId).toBe('b');
		expect(pickFromPoolSlice(docs, [], 0.95)?.questionId).toBe('a');
	});

	it('honors exclusions', () => {
		expect(pickFromPoolSlice(docs, ['a', 'b'], 0.95)?.questionId).toBe('c');
		expect(pickFromPoolSlice(docs, ['a', 'b', 'c'], 0.2)).toBeNull();
	});
});

describe('getOrLoadPoolReadCache', () => {
	it('loads once and reuses the slice until TTL expires', async () => {
		vi.useFakeTimers();
		vi.setSystemTime(new Date('2026-12-13T00:00:00.000Z'));
		const loader = vi.fn(async () => [{ questionId: 'q-1', randomKey: 0.2 }]);

		const first = await getOrLoadPoolReadCache('k', loader);
		const second = await getOrLoadPoolReadCache('k', loader);
		expect(first).toEqual(second);
		expect(loader).toHaveBeenCalledOnce();
		expect(peekPoolReadCache('k')).toEqual(first);

		vi.advanceTimersByTime(POOL_READ_CACHE_TTL_MS + 1);
		await getOrLoadPoolReadCache('k', loader);
		expect(loader).toHaveBeenCalledTimes(2);
	});

	it('coalesces concurrent misses into one loader call', async () => {
		let release!: (docs: Array<{ questionId: string }>) => void;
		const loader = vi.fn(
			() =>
				new Promise<Array<{ questionId: string }>>((resolve) => {
					release = resolve;
				})
		);

		const pending = [
			getOrLoadPoolReadCache('shared', loader),
			getOrLoadPoolReadCache('shared', loader)
		];
		expect(loader).toHaveBeenCalledOnce();
		release([{ questionId: 'q-1' }]);
		const [a, b] = await Promise.all(pending);
		expect(a).toEqual(b);
		expect(loader).toHaveBeenCalledOnce();
	});

	it('does not cache an empty slice', async () => {
		const loader = vi.fn(async () => []);
		await expect(getOrLoadPoolReadCache('empty', loader)).resolves.toEqual([]);
		expect(peekPoolReadCache('empty')).toBeNull();
		await getOrLoadPoolReadCache('empty', loader);
		expect(loader).toHaveBeenCalledTimes(2);
	});
});
