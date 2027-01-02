import { eq } from 'drizzle-orm';
import { getDatabase } from '#lib/server/db/db.js';
import { userProfiles } from '#lib/server/db/schema.js';

/** Read the account-wide switch for Tutor. */
export async function getAssistantFeaturesEnabled(userId: string): Promise<boolean> {
	const [profile] = await getDatabase()
		.select({ enabled: userProfiles.assistantFeaturesEnabled })
		.from(userProfiles)
		.where(eq(userProfiles.userId, userId))
		.limit(1);
	return profile?.enabled ?? true;
}

/** Reuse the preference lookup across every assistant decision in one request. */
export function getAssistantFeaturesEnabledForRequest(
	locals: App.Locals,
	userId: string
): Promise<boolean> {
	locals.assistantFeaturesEnabled ??= getAssistantFeaturesEnabled(userId);
	return locals.assistantFeaturesEnabled;
}
