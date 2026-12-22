import { isPaidPlan } from '#lib/billing/plans.js';
import { readPlanAccess } from '#lib/billing/subscriptions.server.js';
import { and, eq, sql } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { authUsers, userProfiles, mcqAttempts, frqAttempts } from '#lib/server/neon/schema.js';
import { getCurrentStreak } from './streak.server.js';
import { getUserCourses } from './model.server.js';
import { avatars, usernameSchema, type ProfileSettings } from './public-profile.js';

const columns = {
	username: userProfiles.username,
	displayName: userProfiles.displayName,
	bio: userProfiles.bio,
	avatar: userProfiles.avatar,
	sharedFields: userProfiles.sharedFields,
	isPublic: userProfiles.isPublic
};

export async function getProfileSettings(userId: string) {
	const [row] = await getNeonDatabase()
		.select(columns)
		.from(userProfiles)
		.where(eq(userProfiles.userId, userId));
	return {
		username: row?.username ?? '',
		displayName: row?.displayName ?? '',
		bio: row?.bio ?? '',
		avatar: row?.avatar ?? avatars[0],
		sharedFields: row?.sharedFields ?? [],
		isPublic: row?.isPublic ?? false
	};
}

export async function saveProfileSettings(
	userId: string,
	settings: ProfileSettings,
	profileTimezone: string
) {
	const values = {
		...settings,
		username: settings.username || null,
		profileTimezone,
		updatedAt: new Date()
	};
	try {
		await getNeonDatabase()
			.insert(userProfiles)
			.values({ userId, ...values })
			.onConflictDoUpdate({ target: userProfiles.userId, set: values });
	} catch (error) {
		const cause = error instanceof Error ? (error.cause ?? error) : error;
		if (cause && typeof cause === 'object' && 'code' in cause && cause.code === '23505')
			return false;
		throw error;
	}
	return true;
}

async function practiceCounts(userId: string, zone: string, lifetime: boolean, activity: boolean) {
	const start = sql`(((now() at time zone ${zone})::date - 89)::timestamp at time zone ${zone})`;
	const day = activity
		? sql`CASE WHEN instant >= ${start} THEN to_char(instant at time zone ${zone}, 'YYYY-MM-DD') END`
		: sql`NULL::text`;
	// Older answers share one null bucket for lifetime totals and never appear in daily activity.
	const result = await getNeonDatabase().execute<{ day: string | null; total: number }>(sql`
		WITH answers AS (
			SELECT ${mcqAttempts.attemptedAt} AS instant FROM ${mcqAttempts}
			WHERE ${mcqAttempts.userId} = ${userId} AND ${mcqAttempts.wasCorrect} IS NOT NULL
				${lifetime ? sql`` : sql`AND ${mcqAttempts.attemptedAt} >= ${start}`}
			UNION ALL
			SELECT ${frqAttempts.createdAt} AS instant FROM ${frqAttempts}
			WHERE ${frqAttempts.userId} = ${userId} AND ${frqAttempts.status} = 'graded'
				${lifetime ? sql`` : sql`AND ${frqAttempts.createdAt} >= ${start}`}
		)
		SELECT ${day} AS day, count(*)::int AS total
		FROM answers GROUP BY 1 ORDER BY 1
	`);
	return {
		total: result.rows.reduce((sum, r) => sum + Number(r.total), 0),
		days: result.rows.flatMap(({ day, total }) => (day ? [{ day, total }] : []))
	};
}

type Profile = {
	username: string | null;
	avatar: string | null;
	displayName: string | null;
	bio: string | null;
	sharedFields: string[];
};
export async function buildProfile(userId: string, p: Profile, zone: string, createdAt: Date) {
	const show = (field: ProfileSettings['sharedFields'][number]) => p.sharedFields.includes(field);
	const lifetime = show('questions') || show('badges');
	const [counts, courses, streak, access] = await Promise.all([
		lifetime || show('activity')
			? practiceCounts(userId, zone, lifetime, show('activity'))
			: undefined,
		show('courses') ? getUserCourses(userId) : undefined,
		show('streak') ? getCurrentStreak(userId, zone, true) : undefined,
		show('supporter') ? readPlanAccess(userId) : undefined
	]);
	return {
		username: p.username,
		avatar: p.avatar ?? avatars[0],
		...(p.displayName && { displayName: p.displayName }),
		...(p.bio && { bio: p.bio }),
		...(access && isPaidPlan(access.plan) && { supporter: true }),
		...(courses && { courses }),
		...(streak !== undefined && { streak }),
		...(show('questions') && { questions: counts?.total }),
		...(show('activity') && { activity: counts?.days }),
		...(show('badges') && {
			badges: [10, 50, 100, 500, 1000, 5000].filter((n) => n <= (counts?.total ?? 0))
		}),
		...(show('memberSince') && { memberSince: createdAt.toISOString().slice(0, 7) })
	};
}

export async function getPublicProfile(handle: string) {
	const username = usernameSchema.safeParse(handle);
	if (!username.success) return null;
	const [row] = await getNeonDatabase()
		.select({
			...columns,
			userId: userProfiles.userId,
			zone: userProfiles.profileTimezone,
			createdAt: authUsers.createdAt
		})
		.from(userProfiles)
		.innerJoin(authUsers, eq(authUsers.id, userProfiles.userId))
		.where(
			and(
				eq(userProfiles.username, username.data),
				eq(userProfiles.isPublic, true),
				sql`${authUsers.banned} IS NOT TRUE`
			)
		);
	if (!row) return null;
	const profile = await buildProfile(row.userId, row, row.zone, row.createdAt);
	return {
		...profile,
		...(profile.activity && {
			activityEnd: new Intl.DateTimeFormat('en-CA', { timeZone: row.zone }).format(new Date())
		})
	};
}
