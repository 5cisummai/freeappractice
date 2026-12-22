import { desc, eq, and, sql } from 'drizzle-orm';
import { z } from 'zod';
import { buildLearningContext } from '#lib/agent/personalization/learning.server.js';
import type { TutorProfileView } from '#lib/agent/personalization/types.js';
import { getUserCourses } from '#lib/users/model.server.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import {
	frqAttempts as frq,
	mcqAttempts as mcq,
	quizAttempts as quiz,
	studyPlans,
	studyTasks as tasks
} from '#lib/server/neon/schema.js';
import { listLessonTitlesForContext } from '#lib/lessons/store.server.js';
import { fitSection } from './compaction.js';

export const dickieRequest = z.strictObject({
	clientMessageId: z.string().trim().min(1).max(128),
	message: z.string().trim().min(1).max(8000),
	activity: z
		.strictObject({
			page: z.enum(['home', 'practice', 'progress', 'plan', 'exam', 'results', 'dickie']),
			course: z.string().max(100).optional(),
			unit: z.string().max(100).optional(),
			questionId: z.string().max(128).optional()
		})
		.optional()
});

export async function buildDickieContext(
	userId: string,
	profile: TutorProfileView,
	query: string,
	activity: z.infer<typeof dickieRequest>['activity']
) {
	const db = getNeonDatabase();
	const [courses, learning, activityData, goals, lessonTitles] = await Promise.all([
		getUserCourses(userId),
		buildLearningContext(userId, query, profile),
		recentActivity(userId),
		db
			.select({ course: tasks.course, unit: tasks.unit, date: tasks.taskDate, mode: tasks.mode })
			.from(tasks)
			.innerJoin(studyPlans, eq(tasks.planId, studyPlans.id))
			.where(
				and(
					eq(studyPlans.userId, userId),
					sql`${tasks.taskDate} >= current_date`,
					eq(tasks.status, 'todo')
				)
			)
			.orderBy(tasks.taskDate)
			.limit(5),
		listLessonTitlesForContext(userId)
	]);
	return {
		now: new Date().toISOString(),
		courses: fitSection([...new Set([...courses, ...profile.selectedApClasses])].join(', '), 500),
		learning: fitSection(learning.context, 1500),
		upcomingTasks: fitSection(JSON.stringify(goals), 500),
		quizzes: fitSection(JSON.stringify(activityData.quizzes), 800),
		recentMCQs: fitSection(JSON.stringify(activityData.attempts), 800),
		lessons: fitSection(JSON.stringify(lessonTitles), 500),
		reportedActivity: activity
	};
}

export async function recentActivity(userId: string, course?: string) {
	const db = getNeonDatabase();
	const [quizzes, attempts, written] = await Promise.all([
		db
			.select({
				course: quiz.course,
				unit: quiz.unit,
				scorePercent: quiz.scorePercent,
				at: quiz.completedAt
			})
			.from(quiz)
			.where(and(eq(quiz.userId, userId), course ? eq(quiz.course, course) : undefined))
			.orderBy(desc(quiz.completedAt))
			.limit(5),
		db
			.select({ course: mcq.course, unit: mcq.unit, correct: mcq.wasCorrect, at: mcq.attemptedAt })
			.from(mcq)
			.where(and(eq(mcq.userId, userId), course ? eq(mcq.course, course) : undefined))
			.orderBy(desc(mcq.attemptedAt))
			.limit(8),

		course
			? db
					.select({ unit: frq.unit, percentage: frq.percentage, at: frq.createdAt })
					.from(frq)
					.where(and(eq(frq.userId, userId), eq(frq.course, course), eq(frq.status, 'graded')))
					.orderBy(desc(frq.createdAt))
					.limit(5)
			: []
	]);
	return { quizzes, attempts, written };
}
