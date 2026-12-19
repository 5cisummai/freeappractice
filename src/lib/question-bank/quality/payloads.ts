import { z } from 'zod';
import type { FeedbackType, QualityVerdict } from './types.js';

const id = z.string().trim().min(1).max(200);
const verdict = z.enum(['good', 'bad'] satisfies [QualityVerdict, QualityVerdict]);
const base = z.object({ action: z.string().trim().min(1).max(40) });

export const questionQualityRequestSchema = z.discriminatedUnion('action', [
	base.extend({
		action: z.literal('humanDecision'),
		questionId: id,
		verdict,
		notes: z.string().trim().max(10_000).default('')
	}),
	base.extend({ action: z.literal('lookup'), questionId: id })
]);

export const feedbackRequestSchema = z
	.object({
		questionId: id,
		type: z.enum(['answer_incorrect', 'question_unclear', 'explanation_unclear'] satisfies [
			FeedbackType,
			FeedbackType,
			FeedbackType
		]),
		course: z.string().trim().max(100).optional(),
		unit: z.string().trim().max(100).optional()
	})
	.strict();
