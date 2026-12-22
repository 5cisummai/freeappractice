import { expect, it, vi } from 'vitest';
import { attachLiveMeter } from '#lib/dickie/live-meter.server.js';
import { LIVE_MINIMUM, liveCost } from '#lib/dickie/live.js';

vi.mock('$app/env/private', () => ({ OPENAI_API_KEY: 'test' }));
const socket = vi.hoisted(() => ({
	onopen: () => {},
	onmessage: (_event: { data: string }) => {},
	close: vi.fn(),
	send: vi.fn(),
	readyState: 1
}));
vi.mock('undici', () => ({
	WebSocket: class {
		static OPEN = 1;
		constructor() {
			return socket;
		}
	}
}));

function usage(active: number, paused: number, final = false) {
	socket.onmessage({
		data: JSON.stringify({
			type: final ? 'session.closed' : 'session.usage.updated',
			usage: { active_seconds: active, paused_seconds: paused }
		})
	});
}

it('bills cumulative active and standby seconds once, including initialization', async () => {
	const charge = vi.fn().mockResolvedValue(1000);
	const meter = attachLiveMeter('test', charge);
	socket.onopen();
	usage(15, 0);
	usage(60, 0);
	usage(60, 0);
	usage(60, 30, true);
	await (
		await meter
	).done;
	expect(LIVE_MINIMUM).toBe(313);
	expect(charge.mock.calls).toEqual([[1250 - LIVE_MINIMUM], [250]]);
	expect(liveCost(60, 30)).toBe(1500);
});
it('returns the excess when startup seconds become standby at close', async () => {
	const charge = vi.fn().mockResolvedValue(1000);
	const meter = attachLiveMeter('test', charge);
	socket.onopen();
	usage(14, 1);
	usage(12, 3, true);
	await (
		await meter
	).done;
	expect(charge.mock.calls).toEqual([[275 - LIVE_MINIMUM]]);
});
it('ends the session when the balance runs out', async () => {
	const meter = attachLiveMeter('test', async () => 0);
	socket.onopen();
	usage(30, 0);
	await vi.waitFor(() =>
		expect(socket.send).toHaveBeenCalledWith(JSON.stringify({ type: 'session.close' }))
	);
	usage(30, 0, true);
	await (
		await meter
	).done;
});
