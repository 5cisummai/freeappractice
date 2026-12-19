import {
	boolean,
	index,
	integer,
	jsonb,
	pgSchema,
	real,
	text,
	timestamp,
	uniqueIndex
} from 'drizzle-orm/pg-core';
import { sql } from 'drizzle-orm';
import { authUsers } from './auth';
import { createdAt, updatedAt } from './common';
import type { FrqQuestion } from '#lib/question-bank/frq/types.js';
import type { McqQuestionPayload } from '#lib/question-bank/mcq/payload-schema.js';

export const contentSchema = pgSchema('content');

export type { McqQuestionPayload };
export type FrqQuestionPayload = FrqQuestion;

// Canonical content registry and serving library.
export const questionRegistry = contentSchema.table(
	'question_registry',
	{
		questionId: text('question_id').primaryKey(),
		kind: text('kind').notNull(),
		course: text('course'),
		unit: text('unit'),
		questionCreatedAt: timestamp('question_created_at', { withTimezone: true, mode: 'date' }),
		s3Etag: text('s3_etag'),
		contentHash: text('content_hash'),
		contentLength: integer('content_length'),
		metadataSyncedAt: timestamp('metadata_synced_at', { withTimezone: true, mode: 'date' }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [
		index('question_registry_kind_course_unit_idx').on(table.kind, table.course, table.unit),
		index('question_registry_question_created_idx').on(table.questionCreatedAt),
		index('question_registry_content_hash_idx').on(table.contentHash)
	]
);

export const mcqQuestions = contentSchema.table(
	'mcq_questions',
	{
		questionId: text('question_id')
			.primaryKey()
			.references(() => questionRegistry.questionId, { onDelete: 'cascade' }),
		data: jsonb('data').$type<McqQuestionPayload>().notNull(),
		contentHash: text('content_hash').notNull(),
		randomKey: real('random_key').notNull(),
		active: boolean('active').notNull().default(true),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [
		index('mcq_questions_bucket_created_idx').on(
			sql`(${table.data} ->> 'course')`,
			sql`(${table.data} ->> 'unit')`,
			table.createdAt
		),
		index('mcq_questions_bucket_random_idx').on(
			sql`(${table.data} ->> 'course')`,
			sql`(${table.data} ->> 'unit')`,
			table.active,
			table.randomKey
		),
		uniqueIndex('mcq_questions_content_hash_uq').on(table.contentHash)
	]
);

export const frqQuestions = contentSchema.table(
	'frq_questions',
	{
		questionId: text('question_id')
			.primaryKey()
			.references(() => questionRegistry.questionId, { onDelete: 'cascade' }),
		data: jsonb('data').$type<FrqQuestionPayload>().notNull(),
		contentHash: text('content_hash').notNull(),
		randomKey: real('random_key').notNull(),
		active: boolean('active').notNull().default(true),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [
		index('frq_questions_bucket_created_idx').on(
			sql`(${table.data} ->> 'course')`,
			sql`(${table.data} ->> 'unit')`,
			table.createdAt
		),
		index('frq_questions_bucket_random_idx').on(
			sql`(${table.data} ->> 'course')`,
			sql`(${table.data} ->> 'unit')`,
			table.active,
			table.randomKey
		),
		uniqueIndex('frq_questions_content_hash_uq').on(table.contentHash)
	]
);

export const questionRecentTopics = contentSchema.table(
	'question_recent_topics',
	{
		id: text('id').primaryKey(),
		kind: text('kind').notNull(),
		course: text('course').notNull(),
		unit: text('unit').notNull(),
		topicsCovered: text('topics_covered').notNull(),
		questionId: text('question_id'),
		createdAt: createdAt()
	},
	(table) => [
		index('question_recent_topics_bucket_created_idx').on(
			table.kind,
			table.course,
			table.unit,
			table.createdAt
		)
	]
);

/** Rollups replace the three legacy counter collections and are always derived. */
export const questionGenerationByCourse = contentSchema
	.view('question_generation_by_course', {
		course: text('course').notNull(),
		count: integer('count').notNull(),
		totalQuestionChars: integer('total_question_chars').notNull()
	})
	.as(
		sql`SELECT course, COUNT(*)::int AS count,
		COALESCE(SUM(content_length), 0)::int AS total_question_chars
	FROM content.question_registry
	WHERE kind = 'mcq'
	GROUP BY course`
	);

export const questionGenerationByUnit = contentSchema
	.view('question_generation_by_unit', {
		course: text('course').notNull(),
		unit: text('unit').notNull(),
		count: integer('count').notNull(),
		totalQuestionChars: integer('total_question_chars').notNull()
	})
	.as(
		sql`SELECT course, unit, COUNT(*)::int AS count,
		COALESCE(SUM(content_length), 0)::int AS total_question_chars
	FROM content.question_registry
	WHERE kind = 'mcq'
	GROUP BY course, unit`
	);

export const questionGenerationByGlobalUnit = contentSchema
	.view('question_generation_by_global_unit', {
		unit: text('unit').notNull(),
		count: integer('count').notNull(),
		totalQuestionChars: integer('total_question_chars').notNull()
	})
	.as(
		sql`SELECT unit, COUNT(*)::int AS count,
		COALESCE(SUM(content_length), 0)::int AS total_question_chars
	FROM content.question_registry
	WHERE kind = 'mcq'
	GROUP BY unit`
	);

// Human good/bad labels. Bad questions are excluded from serving.
export const questionQuality = contentSchema.table(
	'question_quality',
	{
		questionId: text('question_id')
			.primaryKey()
			.references(() => questionRegistry.questionId, { onDelete: 'cascade' }),
		finalVerdict: text('final_verdict'),
		notes: text('notes'),
		reviewerId: text('reviewer_id'),
		finalizedAt: timestamp('finalized_at', { withTimezone: true, mode: 'date' }),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [index('question_quality_verdict_idx').on(table.finalVerdict)]
);

export const questionFeedback = contentSchema.table(
	'question_feedback',
	{
		id: text('id').primaryKey(),
		questionId: text('question_id')
			.notNull()
			.references(() => questionRegistry.questionId, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => authUsers.id, { onDelete: 'cascade' }),
		type: text('type').notNull(),
		course: text('course'),
		unit: text('unit'),
		createdAt: createdAt(),
		updatedAt: updatedAt()
	},
	(table) => [
		uniqueIndex('question_feedback_user_question_type_uq').on(
			table.questionId,
			table.userId,
			table.type
		),
		index('question_feedback_question_idx').on(table.questionId)
	]
);
