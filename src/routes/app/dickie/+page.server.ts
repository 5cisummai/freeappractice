import { and, eq, inArray } from 'drizzle-orm';
import { getDatabase } from '#lib/server/db/db.js';
import { conversations } from '#lib/server/db/schema.js';
import { latestDickieId } from '#lib/dickie/history.server.js';
import { defaultThread } from '#lib/dickie/thread.server.js';
import { liveVoices } from '#lib/dickie/live.server.js';
import { getPlanAccessForRequest } from '#lib/dickie/access.server.js';
import { planHasFeature } from '#lib/billing/plans.js';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	const { plan } = await getPlanAccessForRequest(locals, locals.userId!);
	const userId = locals.userId!;
	const requested = url.searchParams.get('conversationId');
	const included = planHasFeature(plan, 'dickie');
	const [selected] =
		included && requested && requested.length <= 256 && !requested.includes('\0')
			? await getDatabase()
					.select({ id: conversations.id, surface: conversations.surface })
					.from(conversations)
					.where(
						and(
							eq(conversations.userId, userId),
							eq(conversations.id, requested),
							inArray(conversations.surface, ['pip', 'coach', 'question'])
						)
					)
			: [];
	const conversationId =
		selected?.id ?? (included ? await latestDickieId(userId) : defaultThread(userId));
	return {
		conversationId,
		introduce:
			!requested &&
			!url.searchParams.has('afterDelete') &&
			conversationId === defaultThread(userId),
		legacy: !!selected && selected.surface !== 'pip',
		liveVoices: liveVoices().map(({ name }) => name),
		dickieIncluded: included
	};
};
