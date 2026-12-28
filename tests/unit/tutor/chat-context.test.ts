import { describe, expect, it } from 'vitest';
import type { UIMessage } from 'ai';
import { recentTutorMessages } from '#lib/tutor/chat-context.js';
import { tutorChatRequestSchema } from '#lib/tutor/chat-request.js';

const questionId = 'c8f3048f-1681-47f2-b1db-e912655275d0';
const message = (index: number, text: string): UIMessage => ({
	id: String(index),
	role: index % 2 ? 'user' : 'assistant',
	parts: [{ type: 'text', text }]
});

describe('recentTutorMessages', () => {
	it('keeps the newest messages in order and within the server schema', () => {
		const messages = Array.from({ length: 25 }, (_, index) => message(index, 'hello'));
		const context = recentTutorMessages(messages);
		expect(context).toHaveLength(12);
		expect(context.at(-1)?.id).toBe('24');
		expect(tutorChatRequestSchema.safeParse({ questionId, messages: context }).success).toBe(true);
	});

	it('bounds large multibyte histories and retains the latest message', () => {
		const messages = Array.from({ length: 12 }, (_, index) => message(index, '😀'.repeat(1000)));
		const context = recentTutorMessages(messages);
		expect(context.at(-1)?.id).toBe('11');
		expect(
			new TextEncoder().encode(JSON.stringify({ questionId, messages: context })).length
		).toBeLessThan(32 * 1024);
		expect(tutorChatRequestSchema.safeParse({ questionId, messages: context }).success).toBe(true);
	});
});
