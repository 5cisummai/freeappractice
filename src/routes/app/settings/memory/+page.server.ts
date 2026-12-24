import { authorizeFeatureRequest, getPlanAccessForRequest } from '#lib/dickie/access.server.js';
import type { PageServerLoad } from './$types';
import {
	getTutorMemoryPublicId,
	isTutorMemoryConfigured,
	listTutorMemories
} from '#lib/dickie/memory/service.server.js';

export const load: PageServerLoad = async ({ locals }) => {
	const userId = locals.userId!;
	const access = await authorizeFeatureRequest({ locals }, userId, 'memory');
	if (!access.allowed) {
		const { plan } = await getPlanAccessForRequest(locals, userId);
		return { accessCode: plan === 'free' ? 'plan_required' : access.code, memories: [] };
	}
	const memoryAvailable = isTutorMemoryConfigured();

	try {
		const memories = await listTutorMemories(userId);
		memories.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

		return {
			memoryAvailable,
			loadError: false,
			memories: await Promise.all(
				memories.map(async ({ id, text, createdAt }) => ({
					id: await getTutorMemoryPublicId(userId, id),
					text,
					createdAt
				}))
			)
		};
	} catch {
		return { memoryAvailable, loadError: true, memories: [] };
	}
};
