import { getResponseMessage, readJsonOrNull } from '#lib/client/api.js';
import type { Snapshot } from './types.js';

export class JoinRequired extends Error {}

export async function liveAction(body: Record<string, unknown>): Promise<Snapshot> {
	const response = await fetch('/api/live', {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(body)
	});
	if (response.status === 403 && body.action === 'resume') throw new JoinRequired();
	const payload = await readJsonOrNull<Snapshot & { error?: string }>(response);
	if (!response.ok || !payload)
		throw new Error(getResponseMessage(payload, 'Could not reach the quiz room.'));
	return payload;
}
