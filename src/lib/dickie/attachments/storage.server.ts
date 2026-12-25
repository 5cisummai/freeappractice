import {
	COACH_IMAGE_S3_ENDPOINT,
	COACH_IMAGE_S3_ACCESS_KEY,
	COACH_IMAGE_S3_SECRET_KEY,
	COACH_IMAGE_S3_BUCKET,
	COACH_IMAGE_S3_REGION
} from '$app/env/private';

import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';
import { logger } from '#lib/server/logger.js';

export type CoachImageStore = 'blob' | 's3';

function s3Configured(): boolean {
	return Boolean(
		COACH_IMAGE_S3_ENDPOINT?.trim() &&
			COACH_IMAGE_S3_ACCESS_KEY?.trim() &&
			COACH_IMAGE_S3_SECRET_KEY?.trim() &&
			COACH_IMAGE_S3_BUCKET?.trim()
	);
}

function s3() {
	const endpoint = COACH_IMAGE_S3_ENDPOINT?.trim();
	const accessKey = COACH_IMAGE_S3_ACCESS_KEY?.trim();
	const secretKey = COACH_IMAGE_S3_SECRET_KEY?.trim();
	const bucket = COACH_IMAGE_S3_BUCKET?.trim();
	if (!endpoint || !accessKey || !secretKey || !bucket) {
		throw new Error(
			'COACH_IMAGE_S3_ENDPOINT, ACCESS_KEY, SECRET_KEY, and BUCKET must be configured'
		);
	}
	return {
		client: new S3Client({
			endpoint,
			region: COACH_IMAGE_S3_REGION?.trim() || 'us-east-1',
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
