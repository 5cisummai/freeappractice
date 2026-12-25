import { WebSocket } from 'undici';
import { OPENAI_API_KEY } from '$app/env/private';
import { logger } from '#lib/server/logger.js';
import { LIVE_MINIMUM, LIVE_MINUTES, liveCost } from './live.js';

type Charge = (delta: number) => Promise<number | null>;

// Attach before releasing the SDP answer. Only OpenAI can report billable time.
// The outer promise covers setup; the bounded session continues in the background.
export function attachLiveMeter(sessionId: string, charge: Charge) {
	return new Promise<{ done: Promise<void> }>((resolve, reject) => {
		const path = '/v1/live/sessions/' + encodeURIComponent(sessionId);
		const headers = { Authorization: 'Bearer ' + OPENAI_API_KEY };
		const socket = new WebSocket('wss://api.openai.com' + path + '/attach', { headers });
		let finish!: () => void;
		const done = new Promise<void>((r) => {
			finish = r;
		});
		let connected = false;
		let closed = false;
		let ending = false;
		let billed = LIVE_MINIMUM;
		let writes = Promise.resolve();
		let timeout = setTimeout(disconnect, 8000);

		function disconnect() {
			if (closed) return;
			closed = true;
			clearTimeout(timeout);
			socket.close();
			if (!connected) reject(new Error('Live usage connection failed'));
			else {
				logger.warn('Live metering ended without final usage');
				// Stop the primary call if the server can no longer verify its usage.
				const hangup = fetch('https://api.openai.com' + path + '/hangup', {
					method: 'POST',
					headers,
					signal: AbortSignal.timeout(5000)
				})
					.then((res) => {
						if (!res.ok && res.status !== 404)
							logger.warn('Live hangup rejected', { status: res.status });
					})
					.catch(() => logger.warn('Live hangup failed'));
				void Promise.all([writes, hangup]).then(finish);
			}
		}

		function end() {
			if (closed || ending) return;
			ending = true;
			clearTimeout(timeout);
			timeout = setTimeout(disconnect, 5000);
			if (socket.readyState === WebSocket.OPEN)
				socket.send(JSON.stringify({ type: 'session.close' }));
		}

		socket.onopen = () => {
			if (closed) return;
			connected = true;
			clearTimeout(timeout);
			timeout = setTimeout(end, LIVE_MINUTES * 60000);
			resolve({ done });
		};
		socket.onerror = disconnect;
		socket.onclose = disconnect;
		socket.onmessage = ({ data }) => {
			if (closed) return;
			const event = JSON.parse(String(data));
			const final = event.type === 'session.closed';
			if (!final && event.type !== 'session.usage.updated') return;
			const { active_seconds: active, paused_seconds: paused } = event.usage ?? {};
			if (!Number.isFinite(active) || !Number.isFinite(paused) || active < 0 || paused < 0) {
				if (final) disconnect();
				return;
			}
			// Round the cumulative cost once. Replayed updates cannot charge twice.
			// The initial 15 seconds can be reclassified as standby at close.
			const total = liveCost(active, paused);
			const delta = total - billed;
			if (delta > 0 || (final && delta < 0)) {
				billed = total;
				writes = writes
					.then(async () => {
						const remaining = await charge(delta);
						if (remaining !== null && remaining <= 0) end();
					})
					.catch(() => {
						logger.error('Live usage charge failed', { delta });
						end();
					});
			}
			if (final) {
				closed = true;
				clearTimeout(timeout);
				socket.close();
				void writes.then(finish);
			}
		};
	});
}
