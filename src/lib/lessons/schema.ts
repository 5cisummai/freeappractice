import { z } from 'zod';
import { getUnitsForCourse } from '#lib/catalog/courses.js';

export const ALL_AP_COURSES = 'All AP courses';

const text = (max: number) => z.string().trim().min(1).max(max);
const blockId = z
	.string()
	.trim()
	.min(1)
	.max(64)
	.regex(/^[a-zA-Z0-9_-]+$/);

const choice = text(500);
const choices = z.array(choice).min(2).max(6);

const conceptBlock = z.object({
	id: blockId,
	type: z.literal('concept'),
	title: text(160),
	body: text(4000),
	widget: text(80).optional()
});

const diagramBlock = z.object({
	id: blockId,
	type: z.literal('diagram'),
	svg: text(100_000),
	alt: text(500),
	widget: text(80).optional()
});

const workedExampleBlock = z.object({
	id: blockId,
	type: z.literal('worked_example'),
	stimulus: text(2000).optional(),
	prompt: text(2000),
	steps: z.array(text(2000)).min(1).max(12),
	widget: text(80).optional()
});

const predictionBlock = z.object({
	id: blockId,
	type: z.literal('prediction'),
	stimulus: text(2000).optional(),
	prompt: text(2000),
	choices,
	answer: text(500),
	explanation: text(2000),
	widget: text(80).optional()
});

const misconceptionBlock = z.object({
	id: blockId,
	type: z.literal('misconception'),
	trap: text(2000),
	correction: text(2000),
	widget: text(80).optional()
});

const knowledgeCheckBlock = z.object({
	id: blockId,
	type: z.literal('knowledge_check'),
	stimulus: text(2000).optional(),
	prompt: text(2000),
	choices,
	answer: text(500),
	explanation: text(2000),
	widget: text(80).optional()
});

const guidedPracticeBlock = z.object({
	id: blockId,
	type: z.literal('guided_practice'),
	prompt: text(2000),
	hints: z.array(text(1000)).min(1).max(6),
	solution: text(4000),
	widget: text(80).optional()
});

const recapBlock = z.object({
	id: blockId,
	type: z.literal('recap'),
	bullets: z.array(text(500)).min(1).max(8),
	widget: text(80).optional()
});

export const lessonBlockSchema = z.discriminatedUnion('type', [
	conceptBlock,
	diagramBlock,
	workedExampleBlock,
	predictionBlock,
	misconceptionBlock,
	knowledgeCheckBlock,
	guidedPracticeBlock,
	recapBlock
]);

export type LessonBlock = z.infer<typeof lessonBlockSchema>;

export const lessonDocumentSchema = z
	.object({
		version: z.literal(1),
		title: text(160),
		course: text(100),
		unit: z.string().trim().max(160),
		objectives: z.array(text(300)).max(8).default([]),
		estimateMinutes: z.number().int().min(1).max(60),
		blocks: z.array(lessonBlockSchema).min(1).max(8)
	})
	.superRefine((doc, ctx) => {
		const units = getUnitsForCourse(doc.course);
		if (!units.length && doc.course !== ALL_AP_COURSES) {
			ctx.addIssue({ code: 'custom', message: 'Unknown course', path: ['course'] });
		} else if (doc.unit && !units.includes(doc.unit)) {
			ctx.addIssue({ code: 'custom', message: 'Unknown unit', path: ['unit'] });
		}

		const ids = new Set<string>();
		for (const [index, block] of doc.blocks.entries()) {
			if (ids.has(block.id)) {
				ctx.addIssue({
					code: 'custom',
					message: 'Duplicate block id',
					path: ['blocks', index, 'id']
				});
			}
			ids.add(block.id);

			if (block.type === 'prediction' || block.type === 'knowledge_check') {
				if (!block.choices.includes(block.answer)) {
					ctx.addIssue({
						code: 'custom',
						message: 'Answer must match a choice',
						path: ['blocks', index, 'answer']
					});
				}
			}
		}
	});

export type LessonDocument = z.infer<typeof lessonDocumentSchema>;

// 'pip' is the stored value (DB check constraint) for Dickie-authored lessons.
export type LessonSource = 'handcrafted' | 'pip';

export type StudentLessonBlock =
	| Omit<Extract<LessonBlock, { type: 'concept' }>, never>
	| Omit<Extract<LessonBlock, { type: 'diagram' }>, never>
	| Omit<Extract<LessonBlock, { type: 'worked_example' }>, never>
	| Omit<Extract<LessonBlock, { type: 'misconception' }>, never>
	| Omit<Extract<LessonBlock, { type: 'recap' }>, never>
	| (Omit<
			Extract<LessonBlock, { type: 'prediction' }>,
			'answer' | 'explanation'
	  > & {
			answer?: string;
			explanation?: string;
	  })
	| (Omit<
			Extract<LessonBlock, { type: 'knowledge_check' }>,
			'answer' | 'explanation'
	  > & {
			answer?: string;
			explanation?: string;
	  })
	| (Omit<Extract<LessonBlock, { type: 'guided_practice' }>, 'hints' | 'solution'> & {
			hints?: string[];
			solution?: string;
	  });

export type StudentLessonDocument = Omit<LessonDocument, 'blocks'> & {
	blocks: StudentLessonBlock[];
};

/** Hide answer keys until the student has completed that block. */
export function toStudentLessonView(
	document: LessonDocument,
	completedBlockIds: readonly string[]
): StudentLessonDocument {
	const completed = new Set(completedBlockIds);
	return {
		...document,
		blocks: document.blocks.map((block) => {
			if (!completed.has(block.id)) {
				if (block.type === 'prediction' || block.type === 'knowledge_check') {
					const { answer: _answer, explanation: _explanation, ...rest } = block;
					return rest;
				}
				if (block.type === 'guided_practice') {
					const { hints: _hints, solution: _solution, ...rest } = block;
					return rest;
				}
			}
			return block;
		})
	};
}

export type ProgressAnswer = {
	value: string;
	correct?: boolean;
};

export type LessonProgressAnswers = Record<string, ProgressAnswer>;

/** Grade a checkpoint answer against the stored key. */
export function gradeLessonAnswer(
	block: LessonBlock,
	value: string
): { correct: boolean } | null {
	if (block.type !== 'prediction' && block.type !== 'knowledge_check') return null;
	return { correct: block.answer === value.trim() };
}

export function isCheckpointBlock(block: LessonBlock): boolean {
	return block.type === 'prediction' || block.type === 'knowledge_check';
}
