import { storedQuestionFromPayload } from '#lib/question-bank/mcq/repository.server.js';
import { parseMcqQuestionPayload } from '#lib/question-bank/mcq/payload-schema.js';
import { storedQuestionToGenerated } from '#lib/question-bank/mcq/public-payload.server.js';
import { eq, sql } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import {
	frqQuestions,
	mcqQuestions,
	questionFeedback,
	questionQuality,
	questionRegistry
} from '#lib/server/neon/schema.js';
import type {
	QualityDashboardSnapshot,
	QualityLookupResult,
	QualityReportItem,
	QualityVerdict
} from './types.js';

function asQuestionKind(value: string | null | undefined): 'mcq' | 'frq' {
	return value === 'frq' ? 'frq' : 'mcq';
}

function asVerdict(value: string | null | undefined): QualityVerdict | null {
	return value === 'good' || value === 'bad' ? value : null;
}

async function feedbackCounts(questionId: string): Promise<{
	answerIncorrect: number;
	questionUnclear: number;
	explanationUnclear: number;
	uniqueReporters: number;
}> {
	const db = getNeonDatabase();
	const [aggregates, [{ uniqueReporters }]] = await Promise.all([
		db
			.select({
				type: questionFeedback.type,
				users: sql<number>`count(distinct ${questionFeedback.userId})::int`
			})
			.from(questionFeedback)
			.where(eq(questionFeedback.questionId, questionId))
			.groupBy(questionFeedback.type),
		db
			.select({ uniqueReporters: sql<number>`count(distinct ${questionFeedback.userId})::int` })
			.from(questionFeedback)
			.where(eq(questionFeedback.questionId, questionId))
	]);
	const counts = {
		answerIncorrect: 0,
		questionUnclear: 0,
		explanationUnclear: 0,
		uniqueReporters: Number(uniqueReporters)
	};
	for (const aggregate of aggregates) {
		if (aggregate.type === 'answer_incorrect') counts.answerIncorrect = Number(aggregate.users);
		else if (aggregate.type === 'question_unclear')
			counts.questionUnclear = Number(aggregate.users);
		else if (aggregate.type === 'explanation_unclear') {
			counts.explanationUnclear = Number(aggregate.users);
		}
	}
	return counts;
}

export async function labelQuestion(opts: {
	questionId: string;
	verdict: QualityVerdict;
	notes: string;
	reviewerId: string;
}): Promise<void> {
	const questionId = opts.questionId.trim();
	if (!questionId) throw new Error('Question not found');
	const db = getNeonDatabase();
	const [existing] = await db
		.select({ questionId: questionRegistry.questionId })
		.from(questionRegistry)
		.where(eq(questionRegistry.questionId, questionId))
		.limit(1);
	if (!existing) throw new Error('Question not found');

	const now = new Date();
	const active = opts.verdict === 'good';
	await db.transaction(async (tx) => {
		await tx
			.insert(questionQuality)
			.values({
				questionId,
				finalVerdict: opts.verdict,
				notes: opts.notes,
				reviewerId: opts.reviewerId,
				finalizedAt: now
			})
			.onConflictDoUpdate({
				target: questionQuality.questionId,
				set: {
					finalVerdict: opts.verdict,
					notes: opts.notes,
					reviewerId: opts.reviewerId,
					finalizedAt: now
				}
			});
		await tx.update(mcqQuestions).set({ active }).where(eq(mcqQuestions.questionId, questionId));
		await tx.update(frqQuestions).set({ active }).where(eq(frqQuestions.questionId, questionId));
	});
}

export async function lookupQuestion(questionId: string): Promise<QualityLookupResult | null> {
	const normalizedId = questionId.trim();
	if (!normalizedId) return null;
	const [row] = await getNeonDatabase()
		.select({
			questionId: questionRegistry.questionId,
			kind: questionRegistry.kind,
			course: questionRegistry.course,
			unit: questionRegistry.unit,
			finalVerdict: questionQuality.finalVerdict,
			notes: questionQuality.notes,
			mcqActive: mcqQuestions.active,
			mcqData: mcqQuestions.data,
			mcqCreatedAt: mcqQuestions.createdAt,
			frqActive: frqQuestions.active,
			frqPrompt: sql<string | null>`${frqQuestions.data}->>'prompt'`
		})
		.from(questionRegistry)
		.leftJoin(questionQuality, eq(questionQuality.questionId, questionRegistry.questionId))
		.leftJoin(mcqQuestions, eq(mcqQuestions.questionId, questionRegistry.questionId))
		.leftJoin(frqQuestions, eq(frqQuestions.questionId, questionRegistry.questionId))
		.where(eq(questionRegistry.questionId, normalizedId))
		.limit(1);
	if (!row) return null;
	const kind = asQuestionKind(row.kind);
	return {
		questionId: row.questionId,
		kind,
		course: row.course,
		unit: row.unit,
		active: Boolean(kind === 'frq' ? row.frqActive : row.mcqActive),
		finalVerdict: asVerdict(row.finalVerdict),
		notes: row.notes,
		mcq:
			kind === 'mcq' && row.mcqData && row.mcqCreatedAt
				? storedQuestionToGenerated(
						storedQuestionFromPayload({
							questionId: row.questionId,
							data: parseMcqQuestionPayload(row.mcqData),
							createdAt: row.mcqCreatedAt
						})
					)
				: null,
		frqPrompt: kind === 'frq' ? row.frqPrompt : null,
		...(await feedbackCounts(row.questionId))
	};
}

export async function getQualityDashboardSnapshot(): Promise<QualityDashboardSnapshot> {
	const db = getNeonDatabase();
	const [countsRows, unlabeledReports] = await Promise.all([
		db
			.select({
				good: sql<number>`count(*) filter (where ${questionQuality.finalVerdict} = 'good')::int`,
				bad: sql<number>`count(*) filter (where ${questionQuality.finalVerdict} = 'bad')::int`
			})
			.from(questionQuality),
		db
			.select({
				questionId: questionFeedback.questionId,
				kind: sql<string>`coalesce(${questionRegistry.kind}, 'mcq')`,
				course: questionRegistry.course,
				unit: questionRegistry.unit,
				answerIncorrect: sql<number>`count(*) filter (where ${questionFeedback.type} = 'answer_incorrect')::int`,
				questionUnclear: sql<number>`count(*) filter (where ${questionFeedback.type} = 'question_unclear')::int`,
				explanationUnclear: sql<number>`count(*) filter (where ${questionFeedback.type} = 'explanation_unclear')::int`,
				uniqueReporters: sql<number>`count(distinct ${questionFeedback.userId})::int`
			})
			.from(questionFeedback)
			.innerJoin(questionRegistry, eq(questionRegistry.questionId, questionFeedback.questionId))
			.leftJoin(questionQuality, eq(questionQuality.questionId, questionFeedback.questionId))
			.where(sql`${questionQuality.finalVerdict} is null`)
			.groupBy(
				questionFeedback.questionId,
				questionRegistry.kind,
				questionRegistry.course,
				questionRegistry.unit
			)
			.orderBy(sql`count(distinct ${questionFeedback.userId}) desc`)
			.limit(20)
	]);
	const counts = countsRows[0] ?? { good: 0, bad: 0 };
	return {
		counts: {
			good: Number(counts.good),
			bad: Number(counts.bad)
		},
		unlabeledReports: unlabeledReports.map((row): QualityReportItem => ({
			questionId: row.questionId,
			kind: asQuestionKind(row.kind),
			course: row.course,
			unit: row.unit,
			answerIncorrect: Number(row.answerIncorrect),
			questionUnclear: Number(row.questionUnclear),
			explanationUnclear: Number(row.explanationUnclear),
			uniqueReporters: Number(row.uniqueReporters)
		}))
	};
}
