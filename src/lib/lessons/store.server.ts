import { randomUUID } from 'node:crypto';
import { and, desc, eq, isNull, or, sql } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { lessonProgress, lessons } from '#lib/server/neon/schema.js';
import {
	ALL_AP_COURSES,
	gradeLessonAnswer,
	lessonDocumentSchema,
	toStudentLessonView,
	type LessonDocument,
	type LessonProgressAnswers,
	type LessonSource,
	type StudentLessonDocument
} from './schema.js';
import {
	LessonAccessError,
	LessonNotFoundError,
	LessonValidationError
} from './errors.js';
import { normalizeLessonDocument } from './normalize.server.js';

export {
	LessonAccessError,
	LessonNotFoundError,
	LessonValidationError
} from './errors.js';
export { normalizeLessonDocument } from './normalize.server.js';

export type LessonSummary = {
	id: string;
	source: LessonSource;
	title: string;
	course: string;
	unit: string;
	estimateMinutes: number;
	updatedAt: string;
	totalSteps: number;
	completedSteps: number;
	started: boolean;
	completed: boolean;
};

export type LessonProgressView = {
	currentBlockId: string | null;
	completedBlockIds: string[];
	answers: LessonProgressAnswers;
	completedAt: string | null;
};

export type LessonDetail = {
	id: string;
	source: LessonSource;
	title: string;
	course: string;
	unit: string;
	status: 'published' | 'archived';
	updatedAt: string;
	document: StudentLessonDocument;
	progress: LessonProgressView;
};

type AccessOptions = { canLoadDickie: boolean };

function emptyProgress(): LessonProgressView {
	return {
		currentBlockId: null,
		completedBlockIds: [],
		answers: {},
		completedAt: null
	};
}

function toProgressView(row: {
	currentBlockId: string | null;
	completedBlockIds: string[] | null;
	answers: LessonProgressAnswers | null;
	completedAt: Date | null;
}): LessonProgressView {
	return {
		currentBlockId: row.currentBlockId,
		completedBlockIds: row.completedBlockIds ?? [],
		answers: row.answers ?? {},
		completedAt: row.completedAt ? row.completedAt.toISOString() : null
	};
}

function assertReadable(
	row: { source: string; userId: string | null; status: string },
	userId: string,
	{ canLoadDickie }: AccessOptions
): asserts row is { source: LessonSource; userId: string | null; status: string } {
	if (row.status !== 'published') throw new LessonNotFoundError();
	if (row.source === 'handcrafted') {
		if (row.userId !== null) throw new LessonNotFoundError();
		return;
	}
	if (row.source !== 'pip') throw new LessonNotFoundError();
	if (row.userId !== userId) throw new LessonNotFoundError();
	if (!canLoadDickie) throw new LessonAccessError();
}

/** Upsert a published catalog lesson. For scripts/admin — not a public route. */
export async function upsertHandcraftedLesson(
	id: string,
	document: LessonDocument
): Promise<{ id: string }> {
	const data = normalizeLessonDocument(document, 'handcrafted');
	const db = getNeonDatabase();
	await db
		.insert(lessons)
		.values({
			id,
			source: 'handcrafted',
			userId: null,
			course: data.course,
			unit: data.unit,
			title: data.title,
			status: 'published',
			data
		})
		.onConflictDoUpdate({
			target: lessons.id,
			set: {
				course: data.course,
				unit: data.unit,
				title: data.title,
				status: 'published',
				data,
				updatedAt: sql`now()`
			}
		});
	return { id };
}

/** Persist an approved Dickie lesson proposal for this user. */
export async function saveDickieLesson(
	userId: string,
	proposalId: string,
	document: LessonDocument
): Promise<{ id: string }> {
	const data = normalizeLessonDocument(document, 'pip');
	const id = `pip-${proposalId}`;
	const db = getNeonDatabase();
	await db.insert(lessons).values({
		id,
		source: 'pip',
		userId,
		course: data.course,
		unit: data.unit,
		title: data.title,
		status: 'published',
		data
	});
	return { id };
}

/** List published catalog lessons plus this user's Dickie lessons when allowed. */
export async function listLessons(
	userId: string,
	options: AccessOptions & { course?: string }
): Promise<LessonSummary[]> {
	const db = getNeonDatabase();
	const ownership = options.canLoadDickie
		? or(isNull(lessons.userId), eq(lessons.userId, userId))
		: isNull(lessons.userId);

	const rows = await db
		.select({
			id: lessons.id,
			source: lessons.source,
			title: lessons.title,
			course: lessons.course,
			unit: lessons.unit,
			estimateMinutes: sql<number>`(${lessons.data} ->> 'estimateMinutes')::int`,
			totalSteps: sql<number>`jsonb_array_length(${lessons.data} -> 'blocks')`,
			completedSteps: sql<number>`coalesce(cardinality(${lessonProgress.completedBlockIds}), 0)`,
			updatedAt: lessons.updatedAt,
			currentBlockId: lessonProgress.currentBlockId,
			completedAt: lessonProgress.completedAt
		})
		.from(lessons)
		.leftJoin(
			lessonProgress,
			and(eq(lessonProgress.lessonId, lessons.id), eq(lessonProgress.userId, userId))
		)
		.where(
			and(
				eq(lessons.status, 'published'),
				ownership,
				options.course
					? or(eq(lessons.course, options.course), eq(lessons.course, ALL_AP_COURSES))
					: undefined
			)
		)
		.orderBy(desc(lessons.updatedAt));

	return rows.map((row) => ({
		id: row.id,
		source: row.source as LessonSource,
		title: row.title,
		course: row.course,
		unit: row.unit,
		estimateMinutes: Number(row.estimateMinutes) || 0,
		updatedAt: row.updatedAt.toISOString(),
		totalSteps: row.totalSteps,
		completedSteps: row.completedSteps,
		started: !!row.currentBlockId,
		completed: !!row.completedAt
	}));
}

async function loadLessonRow(id: string) {
	const db = getNeonDatabase();
	const [row] = await db.select().from(lessons).where(eq(lessons.id, id)).limit(1);
	return row ?? null;
}

async function loadProgress(userId: string, lessonId: string) {
	const db = getNeonDatabase();
	const [row] = await db
		.select()
		.from(lessonProgress)
		.where(and(eq(lessonProgress.userId, userId), eq(lessonProgress.lessonId, lessonId)))
		.limit(1);
	return row ?? null;
}

/** Load a lesson the user may read, with student-safe document + progress. */
export async function getLessonForUser(
	userId: string,
	id: string,
	options: AccessOptions
): Promise<LessonDetail> {
	const row = await loadLessonRow(id);
	if (!row) throw new LessonNotFoundError();
	assertReadable(row, userId, options);

	const progressRow = await loadProgress(userId, id);
	const progress = progressRow ? toProgressView(progressRow) : emptyProgress();
	const document = toStudentLessonView(row.data, progress.completedBlockIds);

	return {
		id: row.id,
		source: row.source as LessonSource,
		title: row.title,
		course: row.course,
		unit: row.unit,
		status: row.status as 'published' | 'archived',
		updatedAt: row.updatedAt.toISOString(),
		document,
		progress
	};
}

export type SaveProgressInput = {
	currentBlockId?: string;
	completeBlockId?: string;
	answer?: string;
};

/** Merge progress; grade knowledge_check / prediction against stored keys. */
export async function saveProgress(
	userId: string,
	id: string,
	payload: SaveProgressInput,
	options: AccessOptions
): Promise<LessonDetail> {
	const row = await loadLessonRow(id);
	if (!row) throw new LessonNotFoundError();
	assertReadable(row, userId, options);

	const document = lessonDocumentSchema.parse(row.data);
	const blockById = new Map(document.blocks.map((block) => [block.id, block]));
	const existing = await loadProgress(userId, id);
	const completed = new Set(existing?.completedBlockIds ?? []);
	const answers: LessonProgressAnswers = { ...(existing?.answers ?? {}) };
	let currentBlockId = existing?.currentBlockId ?? null;

	if (payload.currentBlockId !== undefined) {
		if (!blockById.has(payload.currentBlockId)) {
			throw new LessonValidationError('Unknown block');
		}
		currentBlockId = payload.currentBlockId;
	}

	if (payload.completeBlockId) {
		const block = blockById.get(payload.completeBlockId);
		if (!block) throw new LessonValidationError('Unknown block');

		if (payload.answer !== undefined) {
			const graded = gradeLessonAnswer(block, payload.answer);
			answers[block.id] = {
				value: payload.answer.trim(),
				...(graded ? { correct: graded.correct } : {})
			};
		} else if (
			(block.type === 'prediction' || block.type === 'knowledge_check') &&
			!answers[block.id]
		) {
			throw new LessonValidationError('Answer required');
		}

		completed.add(block.id);
		currentBlockId = payload.currentBlockId ?? block.id;
	}

	const completedBlockIds = document.blocks
		.map((block) => block.id)
		.filter((blockId) => completed.has(blockId));
	const allDone = completedBlockIds.length === document.blocks.length;
	const completedAt = allDone
		? (existing?.completedAt ?? new Date())
		: null;

	const db = getNeonDatabase();
	await db
		.insert(lessonProgress)
		.values({
			userId,
			lessonId: id,
			currentBlockId,
			completedBlockIds,
			answers,
			completedAt
		})
		.onConflictDoUpdate({
			target: [lessonProgress.userId, lessonProgress.lessonId],
			set: {
				currentBlockId,
				completedBlockIds,
				answers,
				completedAt,
				updatedAt: sql`now()`
			}
		});

	return getLessonForUser(userId, id, options);
}

/** Compact titles for Dickie context (catalog + this user's recent Dickie lessons). */
export async function listLessonTitlesForContext(
	userId: string,
	limit = 8
): Promise<{ catalog: string[]; mine: string[] }> {
	const db = getNeonDatabase();
	const [catalog, mine] = await Promise.all([
		db
			.select({ title: lessons.title, course: lessons.course })
			.from(lessons)
			.where(and(eq(lessons.status, 'published'), eq(lessons.source, 'handcrafted')))
			.orderBy(desc(lessons.updatedAt))
			.limit(limit),
		db
			.select({ title: lessons.title, course: lessons.course })
			.from(lessons)
			.where(
				and(
					eq(lessons.status, 'published'),
					eq(lessons.source, 'pip'),
					eq(lessons.userId, userId)
				)
			)
			.orderBy(desc(lessons.updatedAt))
			.limit(limit)
	]);

	return {
		catalog: catalog.map((row) => `${row.title} (${row.course})`),
		mine: mine.map((row) => `${row.title} (${row.course})`)
	};
}

export function newLessonId(): string {
	return randomUUID();
}
