import { randomUUID } from 'node:crypto';
import { and, asc, eq, isNull } from 'drizzle-orm';
import type {
	TutorProfileUpdate,
	TutorProfileView,
	TutorTeachingStyle
} from '#lib/dickie/personalization/types.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { tutorProfileClasses, tutorProfiles, tutorTargetDates } from '#lib/server/neon/schema.js';
import { isDuplicateKeyError } from '#lib/question-bank/util.server.js';
import {
	InvalidBirthDateError,
	UnderAgeError,
	isAtLeastAge,
	isValidBirthDate
} from '#lib/auth/age.js';

const MAX_SELECTED_CLASSES = 20;
const MAX_TARGET_DATES = 20;

type TutorProfileRecord = {
	userId: string;
	ageConfirmedAt: Date | null;
	mem0UserId: string;
	selectedApClasses: string[];
	targetDates: Array<{ course: string; targetDate: Date }>;
	studyAvailability: string;
	teachingStyle: TutorTeachingStyle;
	memoryEnabled: boolean;
	memoryDisclosureSeenAt: Date | null;
	superFreeBetaClaimedAt: Date | null;
	superAccessStartedAt: Date | null;
	superEndedAt: Date | null;
	memoryPurgedAt: Date | null;
	createdAt: Date;
	updatedAt: Date;
};

function toTutorProfileRecord(row: typeof tutorProfiles.$inferSelect): TutorProfileRecord {
	return {
		...row,
		teachingStyle: row.teachingStyle as TutorTeachingStyle,
		selectedApClasses: [],
		targetDates: []
	};
}

function toTutorProfileView(profile: TutorProfileRecord): TutorProfileView {
	return {
		ageConfirmedAt: profile.ageConfirmedAt?.toISOString() ?? null,
		selectedApClasses: [...profile.selectedApClasses],
		targetDates: profile.targetDates.map((target) => ({
			course: target.course,
			targetDate: target.targetDate.toISOString().slice(0, 10)
		})),
		studyAvailability: profile.studyAvailability,
		teachingStyle: profile.teachingStyle,
		memoryEnabled: profile.memoryEnabled,
		memoryDisclosureSeenAt: profile.memoryDisclosureSeenAt?.toISOString() ?? null
	};
}

async function hydrateTutorRelations(profile: TutorProfileRecord): Promise<TutorProfileRecord> {
	const db = getNeonDatabase();
	const [classes, dates] = await Promise.all([
		db
			.select()
			.from(tutorProfileClasses)
			.where(eq(tutorProfileClasses.userId, profile.userId))
			.orderBy(asc(tutorProfileClasses.position)),
		db.select().from(tutorTargetDates).where(eq(tutorTargetDates.userId, profile.userId))
	]);
	profile.selectedApClasses = classes.map((row) => row.course);
	profile.targetDates = dates.map((row) => ({
		course: row.course,
		targetDate: row.targetDate
	}));
	return profile;
}

async function ensureTutorProfile(userId: string): Promise<TutorProfileRecord> {
	const db = getNeonDatabase();
	const [existing] = await db
		.select()
		.from(tutorProfiles)
		.where(eq(tutorProfiles.userId, userId))
		.limit(1);
	if (existing) return hydrateTutorRelations(toTutorProfileRecord(existing));

	try {
		const [created] = await db
			.insert(tutorProfiles)
			.values({ userId, mem0UserId: randomUUID() })
			.returning();
		if (!created) throw new Error('Tutor profile insert returned no row');
		return hydrateTutorRelations(toTutorProfileRecord(created));
	} catch (error) {
		if (isDuplicateKeyError(error)) {
			const [concurrent] = await db
				.select()
				.from(tutorProfiles)
				.where(eq(tutorProfiles.userId, userId))
				.limit(1);
			if (concurrent) return hydrateTutorRelations(toTutorProfileRecord(concurrent));
		}
		throw error;
	}
}

export async function getTutorProfileView(userId: string): Promise<TutorProfileView> {
	return toTutorProfileView(await ensureTutorProfile(userId));
}

export async function getAgeConfirmedAt(userId: string): Promise<Date | null> {
	const [profile] = await getNeonDatabase()
		.select({ ageConfirmedAt: tutorProfiles.ageConfirmedAt })
		.from(tutorProfiles)
		.where(eq(tutorProfiles.userId, userId))
		.limit(1);
	return profile?.ageConfirmedAt ?? null;
}

export async function markSuperAccessStarted(
	userId: string,
	startedAt = new Date()
): Promise<void> {
	const profile = await ensureTutorProfile(userId);
	const shouldRestore = Boolean(profile.superEndedAt || profile.memoryPurgedAt);
	let changed = false;
	if (!profile.superAccessStartedAt) {
		profile.superAccessStartedAt = startedAt;
		changed = true;
	}
	if (shouldRestore) {
		profile.superEndedAt = null;
		profile.memoryPurgedAt = null;
		changed = true;
	}
	if (changed) {
		profile.updatedAt = new Date();
		await getNeonDatabase()
			.update(tutorProfiles)
			.set({
				superAccessStartedAt: profile.superAccessStartedAt ?? null,
				superEndedAt: profile.superEndedAt ?? null,
				memoryPurgedAt: profile.memoryPurgedAt ?? null,
				updatedAt: profile.updatedAt
			})
			.where(eq(tutorProfiles.userId, userId));
	}
}

/**
 * Record that the user is at least 13. Prefer a simple attestation (no birth date).
 * If a birth date is provided (legacy clients), validate age from it.
 */
export async function confirmAge(userId: string, birthDate?: string): Promise<TutorProfileView> {
	const profile = await ensureTutorProfile(userId);
	if (profile.ageConfirmedAt) return toTutorProfileView(profile);
	if (birthDate !== undefined) {
		if (!isValidBirthDate(birthDate)) throw new InvalidBirthDateError();
		if (!isAtLeastAge(birthDate)) throw new UnderAgeError();
	}
	profile.ageConfirmedAt = new Date();
	profile.updatedAt = profile.ageConfirmedAt;
	await getNeonDatabase()
		.update(tutorProfiles)
		.set({ ageConfirmedAt: profile.ageConfirmedAt, updatedAt: profile.updatedAt })
		.where(and(eq(tutorProfiles.userId, userId), isNull(tutorProfiles.ageConfirmedAt)));
	return toTutorProfileView(profile);
}

export async function markMemoryDisclosureSeen(userId: string): Promise<void> {
	const profile = await ensureTutorProfile(userId);
	let changed = false;
	if (!profile.memoryDisclosureSeenAt) {
		profile.memoryDisclosureSeenAt = new Date();
		changed = true;
	}
	if (!profile.superAccessStartedAt) {
		profile.superAccessStartedAt = profile.memoryDisclosureSeenAt ?? new Date();
		changed = true;
	}
	if (changed) {
		profile.updatedAt = new Date();
		await getNeonDatabase()
			.update(tutorProfiles)
			.set({
				memoryDisclosureSeenAt: profile.memoryDisclosureSeenAt ?? null,
				superAccessStartedAt: profile.superAccessStartedAt ?? null,
				updatedAt: profile.updatedAt
			})
			.where(eq(tutorProfiles.userId, userId));
	}
}

export async function updateTutorProfile(
	userId: string,
	patch: TutorProfileUpdate
): Promise<TutorProfileView> {
	const profile = await ensureTutorProfile(userId);
	const db = getNeonDatabase();

	if (patch.selectedApClasses !== undefined) {
		profile.selectedApClasses = [...new Set(patch.selectedApClasses.map((value) => value.trim()))]
			.filter(Boolean)
			.slice(0, MAX_SELECTED_CLASSES);
	}
	if (patch.targetDates !== undefined) {
		profile.targetDates = patch.targetDates
			.map((target) => ({
				course: target.course.trim(),
				targetDate: new Date(target.targetDate)
			}))
			.filter((target) => target.course && Number.isFinite(target.targetDate.getTime()))
			.slice(0, MAX_TARGET_DATES);
	}
	if (patch.studyAvailability !== undefined) {
		profile.studyAvailability = patch.studyAvailability.trim().slice(0, 500);
	}
	if (patch.teachingStyle !== undefined) profile.teachingStyle = patch.teachingStyle;
	if (patch.memoryEnabled !== undefined) profile.memoryEnabled = patch.memoryEnabled;

	const shouldWrite =
		patch.selectedApClasses !== undefined ||
		patch.targetDates !== undefined ||
		patch.studyAvailability !== undefined ||
		patch.teachingStyle !== undefined ||
		patch.memoryEnabled !== undefined;

	if (shouldWrite) {
		profile.updatedAt = new Date();
		await db.transaction(async (tx) => {
			await tx
				.update(tutorProfiles)
				.set({
					...(patch.studyAvailability !== undefined && {
						studyAvailability: profile.studyAvailability
					}),
					...(patch.teachingStyle !== undefined && { teachingStyle: profile.teachingStyle }),
					...(patch.memoryEnabled !== undefined && { memoryEnabled: profile.memoryEnabled }),
					updatedAt: profile.updatedAt
				})
				.where(eq(tutorProfiles.userId, userId));

			if (patch.selectedApClasses !== undefined) {
				await tx.delete(tutorProfileClasses).where(eq(tutorProfileClasses.userId, userId));
				if (profile.selectedApClasses.length) {
					await tx
						.insert(tutorProfileClasses)
						.values(
							profile.selectedApClasses.map((course, position) => ({ userId, course, position }))
						);
				}
			}
			if (patch.targetDates !== undefined) {
				await tx.delete(tutorTargetDates).where(eq(tutorTargetDates.userId, userId));
				if (profile.targetDates.length) {
					await tx
						.insert(tutorTargetDates)
						.values(profile.targetDates.map((target) => ({ userId, ...target })));
				}
			}
		});
	}
	return toTutorProfileView(profile);
}

export async function getMem0UserId(userId: string): Promise<string> {
	return (await ensureTutorProfile(userId)).mem0UserId;
}
