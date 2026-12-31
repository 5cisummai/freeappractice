import { authorizeFeatureRequest, getPlanAccessForRequest } from '#lib/dickie/access.server.js';
import type { PageServerLoad } from './$types';
import {
	getTutorMemoryPublicId,
	getTutorMemoryConfiguration,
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
	const needsDisclosure = !access.profile.memoryDisclosureSeenAt;
	const memoryAvailable = isTutorMemoryConfigured();
	const memoryConfiguration = getTutorMemoryConfiguration();
	if (!memoryAvailable) {
		return {
			needsDisclosure,
			memoryAvailable,
			memoryConfiguration,
			loadError: false,
			memories: []
		};
	}

	try {
		const memories = await listTutorMemories(userId);
		memories.sort((a, b) => (b.createdAt ?? '').localeCompare(a.createdAt ?? ''));

		return {
			needsDisclosure,
			memoryAvailable,
			memoryConfiguration,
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
		return { needsDisclosure, memoryAvailable, memoryConfiguration, loadError: true, memories: [] };
	}
};
