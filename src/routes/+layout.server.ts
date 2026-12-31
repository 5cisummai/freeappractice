import { isPreviewBeta, isLiveQuizzesEnabled, isSupporterCodeOnly } from '#lib/flags.js';
import type { LayoutServerLoad } from './$types';
import { ROOT_LAYOUT_DEPENDENCY } from '#lib/client/invalidate-data.js';
import { getAssistantFeaturesEnabledForRequest } from '#lib/users/assistant-preferences.server.js';

export const load: LayoutServerLoad = async ({ depends, locals }) => {
	depends(ROOT_LAYOUT_DEPENDENCY);

	return {
		previewBeta: isPreviewBeta(),
		supporterCodeOnly: isSupporterCodeOnly(),
		liveQuizzes: await isLiveQuizzesEnabled(),
		userId: locals.userId ?? null,
		assistantFeaturesEnabled: locals.userId
			? await getAssistantFeaturesEnabledForRequest(locals, locals.userId)
			: true
	};
};
