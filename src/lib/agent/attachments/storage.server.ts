import { dev } from '$app/env';

import {
	COACH_IMAGE_S3_ENDPOINT,
	COACH_IMAGE_S3_ACCESS_KEY,
	COACH_IMAGE_S3_SECRET_KEY,
	COACH_IMAGE_S3_BUCKET
} from '$app/env/private';

import { del } from '@vercel/blob';
import { S3Client, DeleteObjectCommand } from '@aws-sdk/client-s3';

export type CoachImageStore = 'blob' | 's3';

function s3() {
	// An endpoint override is local development configuration, never a production fallback.
	if (!dev) throw new Error('Local Coach image storage is unavailable in production');
	return new S3Client({
		endpoint: COACH_IMAGE_S3_ENDPOINT,
		region: 'us-east-1',
		forcePathStyle: true,
		credentials: {
			accessKeyId: COACH_IMAGE_S3_ACCESS_KEY ?? '',
			secretAccessKey: COACH_IMAGE_S3_SECRET_KEY ?? ''
		}
	});
}

export async function deleteCoachImage(store: CoachImageStore, pathname: string) {
	if (store === 's3') {
		await s3().send(new DeleteObjectCommand({ Bucket: COACH_IMAGE_S3_BUCKET, Key: pathname }));
	} else {
		await del(pathname);
	}
}
