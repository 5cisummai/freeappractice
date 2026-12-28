import type { UIMessage } from 'ai';
import {
	MAX_TUTOR_ASSISTANT_PART_CHARACTERS,
	MAX_TUTOR_CHAT_HISTORY_MESSAGES
} from './chat-request.js';

// Leave room for request metadata and JSON encoding within the server's limits.
const MAX_CONTEXT_CHARACTERS = 15_000;
const MAX_CONTEXT_BYTES = 24_000;

export function recentTutorMessages(messages: UIMessage[]) {
	const selected: Array<{
		id: string;
		role: 'user' | 'assistant';
		parts: Array<{ type: 'text'; text: string }>;
	}> = [];
	let characters = 0;
	for (const message of messages.slice(-MAX_TUTOR_CHAT_HISTORY_MESSAGES).reverse()) {
		if (message.role !== 'user' && message.role !== 'assistant') continue;
		const text = message.parts
			.filter((part) => part.type === 'text')
			.map((part) => part.text)
			.join('');
		if (!text) continue;
		const candidate = {
			id: message.id,
			role: message.role,
			parts: [{ type: 'text' as const, text: text.slice(0, MAX_TUTOR_ASSISTANT_PART_CHARACTERS) }]
		};
		if (
			characters + candidate.parts[0].text.length > MAX_CONTEXT_CHARACTERS ||
			new TextEncoder().encode(JSON.stringify([candidate, ...selected])).length > MAX_CONTEXT_BYTES
		)
			break;
		selected.unshift(candidate);
		characters += candidate.parts[0].text.length;
	}
	return selected;
}
