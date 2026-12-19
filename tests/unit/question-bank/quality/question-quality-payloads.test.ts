import { describe, expect, it } from 'vitest';
import {
	feedbackRequestSchema,
	questionQualityRequestSchema
} from '#lib/question-bank/quality/payloads.js';

describe('question quality request validation', () => {
	it('accepts label and lookup actions with bounded fields', () => {
		expect(
			questionQualityRequestSchema.safeParse({
				action: 'humanDecision',
				questionId: 'q-1',
				verdict: 'good',
				notes: 'Looks correct'
			}).success
		).toBe(true);
		expect(
			questionQualityRequestSchema.safeParse({
				action: 'lookup',
				questionId: 'q-1'
			}).success
		).toBe(true);
	});

	it('rejects malformed identifiers and unknown actions', () => {
		expect(
			questionQualityRequestSchema.safeParse({ action: 'lookup', questionId: '' }).success
		).toBe(false);
		expect(
			questionQualityRequestSchema.safeParse({ action: 'refresh', jobId: 'job-1' }).success
		).toBe(false);
		expect(
			questionQualityRequestSchema.safeParse({ action: 'delete', jobId: 'job-1' }).success
		).toBe(false);
	});

	it('rejects unknown feedback fields and invalid feedback types', () => {
		expect(feedbackRequestSchema.safeParse({ questionId: 'q-1', type: 'nope' }).success).toBe(
			false
		);
		expect(
			feedbackRequestSchema.safeParse({ questionId: 'q-1', type: 'answer_incorrect', extra: true })
				.success
		).toBe(false);
	});
});
