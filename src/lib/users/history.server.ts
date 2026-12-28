import type { HistoryItem, HistorySummary, QuestionAttempt } from '#lib/users/types.js';
import { sql, type SQL } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import {
	frqAttempts,
	mcqAttempts,
	quizAttemptQuestions,
	quizAttempts
} from '#lib/server/neon/schema.js';
import { FRQ_PASS_THRESHOLD } from '#lib/users/history-constants.js';
type PracticeHistoryPageResult = {
	items: HistoryItem[];
	total: number;
	page: number;
	limit: number;
	summary: HistorySummary;
};

export type HistoryResultFilter = 'correct' | 'incorrect';
export type HistoryKindFilter = 'mcq' | 'frq' | 'quiz';

export type HistoryFilters = {
	unit?: string;
	result?: HistoryResultFilter;
	kind?: HistoryKindFilter;
	from?: string;
	to?: string;
};

type HistoryQueryOptions = {
	page: number;
	limit: number;
	course?: string;
	search?: string;
	sort?: HistorySort;
	filters?: HistoryFilters;
	/** Feature/configuration gate for the FRQ source. Defaults to enabled. */
	includeFrq?: boolean;
};

export const PROGRESS_HISTORY_LIMIT = 2000;

type McqHistoryRow = {
	questionId: string | null;
	course: string;
	unit: string;
	selectedAnswer: string | null;
	wasCorrect: boolean | null;
	timeTakenMs: number | null;
	attemptedAt: Date;
};

type HistorySqlRow = McqHistoryRow & {
	isLive: boolean;
	kind: 'mcq' | 'frq' | 'quiz';
	id: string;
	quizAttemptId: string | null;
	quizPosition: number | null;
	pointsEarned: number | null;
	pointsAvailable: number | null;
	percentage: number | null;
	requestedCount: number | null;
	answeredCount: number | null;
	correctCount: number | null;
	incorrectCount: number | null;
	scorePercent: number | null;
	resultScore: number;
};

type HistorySummaryRow = {
	total: number;
	answered: number;
	correct: number;
	graded: number;
	avgTimeMs: number | null;
};

export function parseHistoryResult(
	value: string | null | undefined
): HistoryResultFilter | undefined {
	return value === 'correct' || value === 'incorrect' ? value : undefined;
}

export function parseHistoryKind(value: string | null | undefined): HistoryKindFilter | undefined {
	return value === 'mcq' || value === 'frq' || value === 'quiz' ? value : undefined;
}

function parseHistoryDate(value: string | null | undefined, endOfDay = false): number | undefined {
	if (!value) return undefined;
	const date = new Date(value);
	if (endOfDay && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
		date.setUTCHours(23, 59, 59, 999);
	}
	const time = date.getTime();
	return Number.isNaN(time) ? undefined : time;
}

type HistorySort = {
	field: 'attemptedAt' | 'course' | 'result';
	direction: 'asc' | 'desc';
};

const SORT_FIELDS = new Set<HistorySort['field']>(['attemptedAt', 'course', 'result']);

export function parseHistorySort(
	sortBy: string | null | undefined,
	sortDir: string | null | undefined
): HistorySort {
	return {
		field: SORT_FIELDS.has(sortBy as HistorySort['field'])
			? (sortBy as HistorySort['field'])
			: 'attemptedAt',
		direction: sortDir === 'asc' ? 'asc' : 'desc'
	};
}

export async function getPracticeHistoryPage(
	userId: string,
	options: HistoryQueryOptions
): Promise<PracticeHistoryPageResult> {
	const {
		page,
		limit,
		course,
		search,
		sort = { field: 'attemptedAt', direction: 'desc' },
		filters = {},
		includeFrq = true
	} = options;
	if (!includeFrq && filters.kind === 'frq') {
		return {
			items: [],
			total: 0,
			page,
			limit,
			summary: { total: 0, answered: 0, correct: 0, accuracy: null, avgTimeMs: null }
		};
	}

	const db = getNeonDatabase();
	const from = parseHistoryDate(filters.from);
	const to = parseHistoryDate(filters.to, true);
	const searchText = search?.trim();
	const commonConditions = (columns: {
		userId: unknown;
		course: unknown;
		unit: unknown;
		attemptedAt: unknown;
	}): SQL[] => [
		sql`${columns.userId} = ${userId}`,
		...(course ? [sql`${columns.course} = ${course}`] : []),
		...(filters.unit ? [sql`${columns.unit} = ${filters.unit}`] : []),
		...(searchText
			? [
					sql`position(lower(${searchText}) in lower(${columns.course} || ' ' || ${columns.unit})) > 0`
				]
			: []),
		...(from ? [sql`${columns.attemptedAt} >= ${new Date(from)}`] : []),
		...(to ? [sql`${columns.attemptedAt} <= ${new Date(to)}`] : [])
	];
	const sources: SQL[] = [];
	if (!filters.kind || filters.kind === 'mcq') {
		const conditions = [
			...commonConditions(mcqAttempts),
			...(filters.result === 'correct' ? [sql`${mcqAttempts.wasCorrect} = true`] : []),
			...(filters.result === 'incorrect' ? [sql`${mcqAttempts.wasCorrect} = false`] : [])
		];
		sources.push(sql`
			SELECT
				'mcq'::text AS kind,
				false AS "isLive",
				${mcqAttempts.id} AS id,
				quiz_link."quizAttemptId",
				quiz_link."quizPosition",
				${mcqAttempts.questionId} AS "questionId",
				${mcqAttempts.course} AS "course",
				${mcqAttempts.unit} AS unit,
				${mcqAttempts.selectedAnswer} AS "selectedAnswer",
				${mcqAttempts.wasCorrect} AS "wasCorrect",
				${mcqAttempts.timeTakenMs} AS "timeTakenMs",
				${mcqAttempts.attemptedAt} AS "attemptedAt",
				NULL::integer AS "pointsEarned",
				NULL::integer AS "pointsAvailable",
				NULL::integer AS percentage,
				NULL::integer AS "requestedCount",
				NULL::integer AS "answeredCount",
				NULL::integer AS "correctCount",
				NULL::integer AS "incorrectCount",
				NULL::integer AS "scorePercent",
				CASE WHEN ${mcqAttempts.wasCorrect} THEN 100
					WHEN ${mcqAttempts.wasCorrect} = false THEN 0 ELSE -1 END AS "resultScore"
			FROM ${mcqAttempts}
			LEFT JOIN LATERAL (
				SELECT
					${quizAttemptQuestions.quizAttemptId} AS "quizAttemptId",
					${quizAttemptQuestions.position} AS "quizPosition"
				FROM ${quizAttemptQuestions}
				INNER JOIN ${quizAttempts}
					ON ${quizAttempts.id} = ${quizAttemptQuestions.quizAttemptId}
				WHERE ${quizAttempts.userId} = ${mcqAttempts.userId}
					AND ${quizAttempts.completedAt} = ${mcqAttempts.attemptedAt}
					AND ${quizAttemptQuestions.questionId} = ${mcqAttempts.questionId}
				LIMIT 1
			) quiz_link ON true
			WHERE ${sql.join(conditions, sql` AND `)}
		`);
	}
	if (includeFrq && (!filters.kind || filters.kind === 'frq')) {
		const conditions = [
			sql`${frqAttempts.status} = 'graded'`,
			...commonConditions({
				userId: frqAttempts.userId,
				course: frqAttempts.course,
				unit: frqAttempts.unit,
				attemptedAt: frqAttempts.createdAt
			}),
			...(filters.result === 'correct'
				? [sql`${frqAttempts.percentage} >= ${FRQ_PASS_THRESHOLD}`]
				: []),
			...(filters.result === 'incorrect'
				? [sql`${frqAttempts.percentage} < ${FRQ_PASS_THRESHOLD}`]
				: [])
		];
		sources.push(sql`
			SELECT
				'frq'::text AS kind,
				false AS "isLive",
				${frqAttempts.id} AS id,
				NULL::text AS "quizAttemptId",
				NULL::integer AS "quizPosition",
				${frqAttempts.questionId} AS "questionId",
				${frqAttempts.course} AS "course",
				${frqAttempts.unit} AS unit,
				NULL::text AS "selectedAnswer",
				NULL::boolean AS "wasCorrect",
				${frqAttempts.timeTakenMs} AS "timeTakenMs",
				${frqAttempts.createdAt} AS "attemptedAt",
				${frqAttempts.pointsEarned} AS "pointsEarned",
				${frqAttempts.pointsAvailable} AS "pointsAvailable",
				${frqAttempts.percentage} AS percentage,
				NULL::integer AS "requestedCount",
				NULL::integer AS "answeredCount",
				NULL::integer AS "correctCount",
				NULL::integer AS "incorrectCount",
				NULL::integer AS "scorePercent",
				${frqAttempts.percentage} AS "resultScore"
			FROM ${frqAttempts}
			WHERE ${sql.join(conditions, sql` AND `)}
		`);
	}
	if (!filters.kind || filters.kind === 'quiz') {
		const conditions = [
			...commonConditions({
				userId: quizAttempts.userId,
				course: quizAttempts.course,
				unit: quizAttempts.unit,
				attemptedAt: quizAttempts.completedAt
			}),
			...(filters.result === 'correct'
				? [sql`${quizAttempts.scorePercent} >= ${FRQ_PASS_THRESHOLD}`]
				: []),
			...(filters.result === 'incorrect'
				? [sql`${quizAttempts.scorePercent} < ${FRQ_PASS_THRESHOLD}`]
				: [])
		];
		sources.push(sql`
			SELECT
				'quiz'::text AS kind,
				${quizAttempts.isLive} AS "isLive",
				${quizAttempts.id} AS id,
				NULL::text AS "quizAttemptId",
				NULL::integer AS "quizPosition",
				NULL::text AS "questionId",
				${quizAttempts.course} AS "course",
				${quizAttempts.unit} AS unit,
				NULL::text AS "selectedAnswer",
				NULL::boolean AS "wasCorrect",
				${quizAttempts.timeTakenMs} AS "timeTakenMs",
				${quizAttempts.completedAt} AS "attemptedAt",
				NULL::integer AS "pointsEarned",
				NULL::integer AS "pointsAvailable",
				NULL::integer AS percentage,
				${quizAttempts.requestedCount} AS "requestedCount",
				${quizAttempts.answeredCount} AS "answeredCount",
				${quizAttempts.correctCount} AS "correctCount",
				${quizAttempts.incorrectCount} AS "incorrectCount",
				${quizAttempts.scorePercent} AS "scorePercent",
				${quizAttempts.scorePercent} AS "resultScore"
			FROM ${quizAttempts}
			WHERE ${sql.join(conditions, sql` AND `)}
		`);
	}

	const history = sql.join(sources, sql` UNION ALL `);
	const direction = sql.raw(sort.direction === 'asc' ? 'ASC' : 'DESC');
	const primarySort =
		sort.field === 'course'
			? sql`"course" ${direction}, unit ${direction}, "attemptedAt" ${direction}`
			: sort.field === 'result'
				? sql`"resultScore" ${direction}, "attemptedAt" ${direction}`
				: sql`"attemptedAt" ${direction}`;
	const offset = (page - 1) * limit;
	const [pageResult, summaryResult] = await Promise.all([
		db.execute<HistorySqlRow>(sql`
			WITH history AS (${history})
			SELECT * FROM history
			ORDER BY ${primarySort}, kind ASC
			LIMIT ${limit} OFFSET ${offset}
		`),
		db.execute<HistorySummaryRow>(sql`
			WITH history AS (${history})
			SELECT
				count(*)::int AS total,
				count(*) FILTER (WHERE kind IN ('frq', 'quiz') OR "selectedAnswer" IS NOT NULL)::int AS answered,
				count(*) FILTER (WHERE "resultScore" >= ${FRQ_PASS_THRESHOLD})::int AS correct,
				count(*) FILTER (WHERE "resultScore" >= 0)::int AS graded,
				round(avg("timeTakenMs") FILTER (WHERE "timeTakenMs" > 0))::int AS "avgTimeMs"
			FROM history
		`)
	]);
	const items: HistoryItem[] = pageResult.rows.map((row) => {
		if (row.kind === 'mcq' && row.questionId) {
			return {
				kind: 'mcq',
				attempt: {
					questionId: row.questionId,
					course: row.course,
					unit: row.unit,
					selectedAnswer: row.selectedAnswer as QuestionAttempt['selectedAnswer'],
					wasCorrect: row.wasCorrect ?? false,
					timeTakenMs: row.timeTakenMs ?? undefined,
					attemptedAt: new Date(row.attemptedAt).toISOString()
				},
				...(row.quizAttemptId && row.quizPosition !== null
					? { quiz: { id: row.quizAttemptId, position: Number(row.quizPosition) } }
					: {})
			};
		}
		if (row.kind === 'quiz') {
			return {
				kind: 'quiz',
				attempt: {
					id: row.id,
					questionId: row.id,
					isLive: row.isLive,
					course: row.course,
					unit: row.unit,
					requestedCount: Number(row.requestedCount ?? 0),
					answeredCount: Number(row.answeredCount ?? 0),
					correctCount: Number(row.correctCount ?? 0),
					incorrectCount: Number(row.incorrectCount ?? 0),
					scorePercent: Number(row.scorePercent ?? 0),
					timeTakenMs: row.timeTakenMs ?? 0,
					attemptedAt: new Date(row.attemptedAt).toISOString()
				}
			};
		}
		if (row.kind !== 'frq' || !row.questionId) {
			throw new Error('History row is missing its FRQ question ID');
		}
		return {
			kind: 'frq',
			attempt: {
				id: row.id,
				questionId: row.questionId,
				course: row.course,
				unit: row.unit,
				pointsEarned: Number(row.pointsEarned),
				pointsAvailable: Number(row.pointsAvailable),
				percentage: Number(row.percentage),
				timeTakenMs: row.timeTakenMs ?? 0,
				attemptedAt: new Date(row.attemptedAt).toISOString()
			}
		};
	});
	const summaryRow = summaryResult.rows[0] ?? {
		total: 0,
		answered: 0,
		correct: 0,
		graded: 0,
		avgTimeMs: null
	};
	const total = Number(summaryRow.total);
	const correct = Number(summaryRow.correct);
	const graded = Number(summaryRow.graded);
	return {
		items,
		total,
		page,
		limit,
		summary: {
			total,
			answered: Number(summaryRow.answered),
			correct,
			accuracy: graded ? Math.round((correct / graded) * 100) : null,
			avgTimeMs: summaryRow.avgTimeMs === null ? null : Number(summaryRow.avgTimeMs)
		}
	};
}

export async function getProgressHistory(
	userId: string,
	options: { from: string; includeFrq: boolean }
): Promise<HistoryItem[]> {
	const page = await getPracticeHistoryPage(userId, {
		page: 1,
		limit: PROGRESS_HISTORY_LIMIT,
		sort: { field: 'attemptedAt', direction: 'desc' },
		filters: { from: options.from },
		includeFrq: options.includeFrq
	});
	return page.items;
}
