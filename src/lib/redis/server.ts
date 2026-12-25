import { createHmac } from 'node:crypto';
import Redis from 'ioredis';

import { REDIS_URL, APP_ENV, VERCEL_ENV, REDIS_IDENTIFIER_SECRET } from '$app/env/private';

let redisClient: Redis | null | undefined;

export function getRedisClient(): Redis | null {
	if (redisClient !== undefined) return redisClient;

	const url = REDIS_URL?.trim();
	redisClient = url
		? new Redis(url, {
				maxRetriesPerRequest: 1,
				enableReadyCheck: false,
				lazyConnect: true,
				connectTimeout: 750,
				commandTimeout: 750
			})
		: null;
	return redisClient;
}

export function redisNamespace(): string {
	const environment = APP_ENV || VERCEL_ENV;

	const env =
		environment === 'production' ? 'prod' : environment === 'preview' ? 'preview' : 'dev';
	return `fap:${env}`;
}

export function hashRedisIdentifier(value: string): string {
	const secret = REDIS_IDENTIFIER_SECRET?.trim();
	if (!secret) throw new Error('REDIS_IDENTIFIER_SECRET is not set');
	return createHmac('sha256', secret).update(value).digest('base64url');
}

export async function withRedisTimeout<T>(promise: Promise<T>, timeoutMs = 750): Promise<T> {
	let timer: ReturnType<typeof setTimeout> | undefined;
	try {
		return await Promise.race([
			promise,
			new Promise<T>((_, reject) => {
				timer = setTimeout(() => reject(new Error('Redis request timed out')), timeoutMs);
			})
		]);
	} finally {
		if (timer) clearTimeout(timer);
	}
}
