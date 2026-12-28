import { z } from 'zod';
import type { GeneratedQuestion } from '#lib/question-bank/mcq/types.js';

const week = 7 * 86400000;
const prefix = 'fap:practice:v1:';

export const practiceSchema = z.object({
	course: z.string(),
	unit: z.string(),
	range: z.array(z.number()).optional(),
	question: z.custom<GeneratedQuestion>((q) => {
		const question = q as GeneratedQuestion;
		return (
			typeof question?.prompt === 'string' &&
			typeof question.questionId === 'string' &&
			Array.isArray(question.options) &&
			question.options.length > 0 &&
			question.options.every(
				(o) =>
					typeof o?.id === 'string' && typeof o.text === 'string' && typeof o.label === 'string'
			)
		);
	}),
	selection: z.string().nullable(),
	checked: z.boolean(),
	explanation: z.boolean(),
	struck: z.array(z.string()),
	count: z.number().int().positive(),
	seen: z.array(z.string()).max(100)
});
export type PracticeSnapshot = z.infer<typeof practiceSchema>;

export const chatSchema = z.object({
	draft: z.string(),
	open: z.boolean(),
	messages: z.array(z.object({ role: z.enum(['user', 'assistant']), text: z.string() }))
});

export function storageKey(user: string | null | undefined, ...parts: unknown[]) {
	return prefix + JSON.stringify([user ?? null, ...parts]);
}

export function readPractice<T>(key: string, schema: z.ZodType<T>): T | undefined {
	try {
		const raw = localStorage.getItem(key);
		if (!raw) return;
		const entry = JSON.parse(raw);
		if (Number.isFinite(entry?.time) && entry.time > Date.now() - week)
			return schema.parse(entry.value);
		localStorage.removeItem(key);
	} catch {
		// Malformed data or unavailable storage starts a fresh session.
	}
}

export function savePractice(key: string, value: unknown) {
	try {
		if (!value) localStorage.removeItem(key);
		else localStorage.setItem(key, JSON.stringify({ time: Date.now(), value }));
	} catch {
		// Practice still works in memory when storage is blocked or full.
	}
}

export function prunePractice() {
	try {
		const chats: { key: string; time: number }[] = [];
		for (const key of Object.keys(localStorage)) {
			if (!key.startsWith(prefix)) continue;
			try {
				const { time } = JSON.parse(localStorage.getItem(key) ?? '{}');
				if (!Number.isFinite(time) || time <= Date.now() - week) localStorage.removeItem(key);
				else if (JSON.parse(key.slice(prefix.length))[1] === 'chat') chats.push({ key, time });
			} catch {
				localStorage.removeItem(key);
			}
		}
		for (const { key } of chats.sort((a, b) => b.time - a.time).slice(50))
			localStorage.removeItem(key);
	} catch {
		// Storage may be disabled.
	}
}
