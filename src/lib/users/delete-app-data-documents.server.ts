import { inArray } from 'drizzle-orm';
import { getDatabase } from '#lib/server/db/db.js';
import {
	coachAudits,
	frqAttempts,
	planGrants,
	planSubscriptions,
	questionFeedback,
	tutorProfiles,
	usageRollups
} from '#lib/server/db/schema.js';
import { deleteUserProfiles } from '#lib/users/model.server.js';

/** Delete all application-owned rows for the supplied users. */
export async function deleteAppDataDocuments(userIds: string[]): Promise<void> {
	if (userIds.length === 0) return;

	const db = getDatabase();
	await Promise.all([
		deleteUserProfiles(userIds),
		db.delete(tutorProfiles).where(inArray(tutorProfiles.userId, userIds)),
		db.delete(frqAttempts).where(inArray(frqAttempts.userId, userIds)),
		db.delete(questionFeedback).where(inArray(questionFeedback.userId, userIds)),
		db.delete(planSubscriptions).where(inArray(planSubscriptions.userId, userIds)),
		db.delete(planGrants).where(inArray(planGrants.userId, userIds)),
		db.delete(usageRollups).where(inArray(usageRollups.userId, userIds)),
		db.delete(coachAudits).where(inArray(coachAudits.userId, userIds))
	]);
}
