import type { RequestEvent } from '@sveltejs/kit';
import { afterEach, expect, it, vi } from 'vitest';
import { POST } from '../../../src/routes/api/live/+server.js';
import { GET } from '../../../src/routes/api/live/[code]/+server.js';

const { liveAction, tickRoom } = vi.hoisted(() => ({ liveAction: vi.fn(), tickRoom: vi.fn() }));
vi.mock('#lib/practice/live/room.server.js', () => ({ liveAction, tickRoom }));
vi.mock('#lib/flags.js', () => ({ isLiveQuizzesEnabled: () => true }));

function player(userId?: string, action?: string) {
	const url = new URL('https://test.local/api/live' + (action ? '' : '/ABC123'));
	const request = new Request(
		url,
		action
			? {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify({ action, userId: 'forged', guestId: 'forged' })
				}
			: {}
	);
	return {
		url,
		request,
		params: { code: 'ABC123' },
		locals: { userId },
		cookies: { get: vi.fn(), set: vi.fn() }
	} as unknown as RequestEvent;
}

afterEach(() => {
	vi.useRealTimers();
	vi.clearAllMocks();
});

it('requires an authenticated host and binds guest actions to a private browser cookie', async () => {
	expect((await POST(player(undefined, 'create'))).status).toBe(401);
	expect(liveAction).not.toHaveBeenCalled();
	const join = player(undefined, 'join');
	liveAction.mockResolvedValue({ code: 'ABC123' });
	await POST(join);
	const [, token, options] = vi.mocked(join.cookies.set).mock.calls[0];
	expect(options).toMatchObject({ httpOnly: true, secure: true });
	const identity = liveAction.mock.calls[0][1];
	expect(identity.userId).toBeNull();
	expect(identity.guestId).not.toBe(token);
	const resume = player(undefined, 'resume');
	vi.mocked(resume.cookies.get).mockReturnValue(token);
	await POST(resume);
	expect(liveAction.mock.calls[1][1]).toEqual(identity);
});

it('shares ticks, isolates snapshots, skips presence-only updates and stops after disconnect', async () => {
	vi.useFakeTimers();
	tickRoom
		.mockResolvedValueOnce([
			{ revision: 1, answer: 'A' },
			{ revision: 1, answer: 'B' }
		])
		.mockResolvedValueOnce([{ revision: 2, serverTime: 123, answer: 'A' }])
		.mockResolvedValueOnce([null]);
	const a = (await GET(player('a'))).body!.getReader();
	const b = (await GET(player('b'))).body!.getReader();
	await vi.advanceTimersByTimeAsync(1000);
	expect(tickRoom).toHaveBeenCalledTimes(1);
	expect(new TextDecoder().decode((await a.read()).value)).toContain('"answer":"A"');
	expect(new TextDecoder().decode((await b.read()).value)).toContain('"answer":"B"');
	await b.cancel();
	await vi.advanceTimersByTimeAsync(3000);
	expect(new TextDecoder().decode((await a.read()).value)).toContain('event: removed');
	expect((await a.read()).done).toBe(true);
	expect(tickRoom).toHaveBeenCalledTimes(3);
});
