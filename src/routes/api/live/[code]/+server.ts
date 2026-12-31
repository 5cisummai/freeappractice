import { isHttpError, type RequestHandler } from '@sveltejs/kit';
import { tickRoom, type Identity } from '#lib/practice/live/room.server.js';
import { logger } from '#lib/server/logger.js';
import { liveAccess } from '../access.server.js';

type Subscriber = {
	identity: Identity;
	lastView?: string;
	controller: ReadableStreamDefaultController<Uint8Array>;
	close: () => void;
};

// Only local stream handles live here. Each tick reads the authoritative room from Postgres.
const rooms = new Map<string, { listeners: Set<Subscriber>; timer: NodeJS.Timeout }>();
const encoder = new TextEncoder();

function getRoom(code: string) {
	const existing = rooms.get(code);
	if (existing) return existing;

	const listeners = new Set<Subscriber>();
	let pending = false;
	let ticks = 0;
	const timer = setInterval(async () => {
		if (pending) return;
		pending = true;
		const batch = [...listeners];
		try {
			const snapshots = await tickRoom(
				code,
				batch.map((s) => s.identity)
			);
			ticks++;
			for (const [index, listener] of batch.entries()) {
				if (!listeners.has(listener)) continue;
				const snapshot = snapshots[index];
				if (!snapshot) {
					listener.controller.enqueue(encoder.encode('event: removed\ndata: {}\n\n'));
					listener.close();
				} else if (
					listener.controller.desiredSize !== null &&
					listener.controller.desiredSize <= 0
				) {
					// Drop stalled connections instead of buffering the entire quiz.
					listener.close();
				} else {
					// Presence heartbeats can bump the revision without changing anything visible.
					// Questions and review are fixed for a given round, index and phase.
					const view = JSON.stringify({
						...snapshot,
						revision: undefined,
						serverTime: undefined,
						question: undefined,
						review: undefined
					});
					if (listener.lastView !== view) {
						listener.controller.enqueue(encoder.encode(`data: ${JSON.stringify(snapshot)}\n\n`));
						listener.lastView = view;
					} else if (ticks % 15 === 0) {
						listener.controller.enqueue(encoder.encode(': keepalive\n\n'));
					}
				}
			}
		} catch (error) {
			const gone = isHttpError(error, 404) || isHttpError(error, 410);
			if (!gone) logger.error('Live quiz stream failed', { error });
			for (const listener of batch) {
				if (!listeners.has(listener)) continue;
				if (gone) listener.controller.enqueue(encoder.encode('event: removed\ndata: {}\n\n'));
				listener.close();
			}
		} finally {
			pending = false;
		}
	}, 1_000);
	timer.unref();
	const room = { listeners, timer };
	rooms.set(code, room);
	return room;
}

export const GET: RequestHandler = async (event) => {
	const identity = await liveAccess(event);
	if (identity instanceof Response) return identity;
	const code = event.params.code ?? '';
	if (!/^[A-Z0-9]{6}$/.test(code)) return new Response(null, { status: 404 });
	const { signal } = event.request;
	const room = getRoom(code);
	const samePlayer = [...room.listeners].filter(({ identity: other }) =>
		identity.userId
			? identity.userId === other.userId
			: !other.userId && identity.guestId === other.guestId
	);
	if (samePlayer.length >= 3) return new Response(null, { status: 429 });

	let disconnect: () => void;
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			const listener: Subscriber = {
				identity,
				controller,
				close() {
					disconnect();
					controller.close();
				}
			};
			room.listeners.add(listener);
			disconnect = () => {
				signal.removeEventListener('abort', listener.close);
				if (room.listeners.delete(listener) && !room.listeners.size) {
					clearInterval(room.timer);
					rooms.delete(code);
				}
			};
			if (signal.aborted) listener.close();
			else signal.addEventListener('abort', listener.close, { once: true });
		},
		cancel() {
			disconnect();
		}
	});

	return new Response(stream, {
		headers: {
			'Content-Type': 'text/event-stream',
			'Cache-Control': 'no-store',
			'X-Accel-Buffering': 'no'
		}
	});
};
