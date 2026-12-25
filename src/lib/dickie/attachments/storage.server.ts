import {
	S3_ENDPOINT,
	S3_ACCESS_KEY_ID,
	S3_SECRET_ACCESS_KEY,
	S3_BUCKET,
	S3_REGION
} from '$app/env/private';

import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { logger } from '#lib/server/logger.js';

export type CoachImageStore = 'blob' | 's3';

function s3Configured(): boolean {
	return Boolean(
		S3_ENDPOINT?.trim() &&
		S3_ACCESS_KEY_ID?.trim() &&
		S3_SECRET_ACCESS_KEY?.trim() &&
		S3_BUCKET?.trim()
	);
}

function s3() {
	const endpoint = S3_ENDPOINT?.trim();
	const accessKey = S3_ACCESS_KEY_ID?.trim();
	const secretKey = S3_SECRET_ACCESS_KEY?.trim();
	const bucket = S3_BUCKET?.trim();
	if (!endpoint || !accessKey || !secretKey || !bucket) {
		throw new Error(
			'S3_ENDPOINT, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, and S3_BUCKET must be configured'
		);
	}
	return {
		client: new S3Client({
			endpoint,
			region: S3_REGION?.trim() || 'us-east-1',
			forcePathStyle: true,
			credentials: {
				accessKeyId: accessKey,
				secretAccessKey: secretKey
			}
		}),
		bucket
	};
}

export async function deleteCoachImage(store: CoachImageStore, pathname: string) {
	if (store === 'blob' && !s3Configured()) {
		logger.warn('Skipping Coach image delete for legacy blob store; S3 not configured', {
			pathname
		});
		return;
	}

	const { client, bucket } = s3();
	await client.send(new DeleteObjectCommand({ Bucket: bucket, Key: pathname }));
}
