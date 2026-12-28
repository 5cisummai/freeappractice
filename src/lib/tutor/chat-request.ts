import { z } from 'zod';

export const MAX_TUTOR_CHAT_REQUEST_BYTES = 32 * 1024;
export const MAX_TUTOR_CHAT_PROMPT_CHARACTERS = 16_000;
export const MAX_TUTOR_CHAT_HISTORY_MESSAGES = 12;
export const MAX_TUTOR_MESSAGE_CHARACTERS = 2_000;
export const MAX_TUTOR_ASSISTANT_PART_CHARACTERS = 8_000;
export const TUTOR_CHAT_STREAM_TIMEOUT_MS = 30_000;

const tutorUiTextPartSchema = z.object({
	type: z.literal('text'),
	text: z.string().max(MAX_TUTOR_ASSISTANT_PART_CHARACTERS)
});

const tutorUiMessageSchema = z.preprocess(
	(value) => {
		if (!value || typeof value !== 'object' || !('parts' in value) || !Array.isArray(value.parts)) {
			return value;
		}
		return {
			...value,
			// AI SDK emits step-start markers on streamed assistant turns; strip before validating.
			parts: value.parts.filter(
				(part) =>
					!(part && typeof part === 'object' && 'type' in part && part.type === 'step-start')
			)
		};
	},
	z.object({
		id: z.string().max(200).optional(),
		role: z.enum(['user', 'assistant']),
		parts: z.array(tutorUiTextPartSchema).min(1).max(24)
	})
);

function tutorPromptCharacters(
	messages: Array<{ parts: Array<{ text: string }> }>,
	questionId: string,
	attemptId = ''
): number {
	let total = questionId.length + attemptId.length;
	for (const message of messages) {
		for (const part of message.parts) {
			total += part.text.length;
		}
	}
	return total;
}

export const tutorChatRequestSchema = z
	.object({
		questionId: z.string().uuid(),
		messages: z
			.array(tutorUiMessageSchema)
			.min(1, 'Tutor chat needs at least one message')
			.max(MAX_TUTOR_CHAT_HISTORY_MESSAGES + 2, 'Conversation history is too long'),
		id: z.string().max(200).optional(),
		trigger: z.string().max(100).optional(),
		messageId: z.string().max(200).optional()
	})
	.strict()
	.superRefine((value, context) => {
		if (
			tutorPromptCharacters(value.messages, value.questionId) > MAX_TUTOR_CHAT_PROMPT_CHARACTERS
		) {
			context.addIssue({
				code: 'custom',
				message: 'Tutor chat context is too large'
			});
		}
	});

export const frqTutorChatRequestSchema = z
	.object({
		questionId: z.string().uuid(),
		attemptId: z
			.string()
			.trim()
			.pipe(z.union([z.literal(''), z.uuid({ error: 'Attempt ID is invalid' })]))
			.optional()
			.default(''),
		messages: z
			.array(tutorUiMessageSchema)
			.min(1, 'Tutor chat needs at least one message')
			.max(MAX_TUTOR_CHAT_HISTORY_MESSAGES + 2, 'Conversation history is too long'),
		id: z.string().max(200).optional(),
		trigger: z.string().max(100).optional(),
		messageId: z.string().max(200).optional()
	})
	.strict()
	.superRefine((value, context) => {
		if (
			tutorPromptCharacters(value.messages, value.questionId, value.attemptId) >
			MAX_TUTOR_CHAT_PROMPT_CHARACTERS
		) {
			context.addIssue({
				code: 'custom',
				message: 'Tutor chat context is too large'
			});
		}
	});
