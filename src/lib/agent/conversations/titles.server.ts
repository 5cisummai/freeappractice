import type { ConversationSurface } from './store.server';

const DEFAULT_TITLES: Record<ConversationSurface, string> = {
	coach: 'Dickie',
	question: 'Question help'
};

export function sanitizeConversationTitle(raw: string): string | null {
	const cleaned = raw
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/^["'`]+|["'`]+$/g, '')
		.replace(/[.]+$/g, '')
		.trim()
		.slice(0, 160);
	return cleaned || null;
}

export function fallbackConversationTitle(prompt: string, surface: ConversationSurface): string {
	return sanitizeConversationTitle(prompt) ?? DEFAULT_TITLES[surface];
}
