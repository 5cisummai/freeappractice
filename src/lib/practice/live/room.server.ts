import { randomInt, randomUUID } from 'node:crypto';
import { error, isHttpError } from '@sveltejs/kit';
import { eq, sql, or, lt } from 'drizzle-orm';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { liveRooms } from '#lib/server/neon/schema.js';
import {
	assembleMcqQuiz,
	QuizPoolWarmingError
} from '#lib/question-bank/mcq/quiz-assembler.server.js';
import { validateQuestionRequest } from '#lib/question-bank/request.server.js';
import { isStimulusQuestionsEnabled } from '#lib/flags.js';
import { saveLiveAttempt } from '#lib/users/quiz-history.server.js';
import {
	advance,
	answer,
	identityKey,
	online,
	refreshLobby,
	snapshot,
	type Identity,
	type Room,
	type Seat
} from './game.js';
import type { Snapshot } from './types.js';
export type { Identity, Snapshot };
const expiry = 30 * 60_000;
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function seat(who: Identity, name: unknown): Seat {
	const label = who.userId ? who.name : name;
	if (typeof label !== 'string' || !label.trim() || (!who.userId && label.trim().length > 24))
		error(400, 'Enter a nickname up to 24 characters.');
	return {
		id: randomUUID(),
		key: identityKey(who),
		userId: who.userId,
		name: label.trim().slice(0, 48),
		seen: Date.now(),
		answers: [],
		attempt: randomUUID()
	};
}
async function create(body: Record<string, unknown>, who: Identity) {
	if (!who.userId) error(401, 'Sign in to host.');
	const { count, seconds, unitRange } = body;
	const valid = validateQuestionRequest({ course: body.course, unit: body.unit });
	if (
		!valid.ok ||
		typeof count !== 'number' ||
		!Number.isInteger(count) ||
		count < 1 ||
		count > 50 ||
		typeof seconds !== 'number' ||
		![30, 60, 90, 120, 180].includes(seconds)
	)
		error(400, 'Check quiz settings.');
	if (
		unitRange != null &&
		(!Array.isArray(unitRange) ||
			unitRange.length !== 2 ||
			!unitRange.every((n) => Number.isInteger(n) && n >= 0 && n <= 100) ||
			unitRange[0] > unitRange[1])
	)
		error(400, 'Invalid units.');
	const { course, unit } = valid.value;
	const host = seat(who, null);
	for (let i = 0; i < 3; i++) {
		const code = Array.from({ length: 6 }, () => alphabet[randomInt(alphabet.length)]).join('');
		const room: Room = {
			code,
			course,
			unit,
			count,
			seconds,
			unitRange: unitRange ?? undefined,
			phase: 'lobby',
			revision: 1,
			round: 1,
			index: 0,
			seats: [host],
			questions: [],
			started: 0,
			completed: 0,
			deadline: 0,
			pending: []
		};
		const rows = await getNeonDatabase()
			.insert(liveRooms)
			.values({ code, state: room })
			.onConflictDoNothing()
			.returning({ code: liveRooms.code });
		if (rows.length) return snapshot(room, host, Date.now());
	}
	error(503, 'Please try creating a room again.');
}

// Never hold the row lock while assembling questions or writing practice history.
async function locked<T>(code: string, change: (r: Room, now: number) => T) {
	return getNeonDatabase().transaction(async (tx) => {
		const where = eq(liveRooms.code, code);
		const [row] = await tx.select().from(liveRooms).where(where).for('update');
		if (!row) error(404, 'Room not found.');
		const r = row.state as Room;
		const now = Date.now();
		const before = r.revision;
		advance(r, now);
		const result = change(r, now);
		if (r.phase === 'lobby' && !r.seats.length) await tx.delete(liveRooms).where(where);
		else if (before !== r.revision)
			await tx
				.update(liveRooms)
				.set({ state: r, updatedAt: new Date(now) })
				.where(where);
		return result;
	});
}
function member(r: Room, who: Identity) {
	return r.seats.find((p) => p.key === identityKey(who));
}
async function start(code: string, who: Identity, round: unknown) {
	const config = await locked(code, (r, now) => {
		if (member(r, who) !== r.seats[0]) error(403, 'Host only.');
		if (r.phase !== 'lobby' || round !== r.round || (r.preparing && now - r.preparing < 30000))
			error(409, 'Round already starting.');
		if (!r.seats.slice(1).some((p) => online(p, now))) error(409, 'Wait for another player.');
		r.preparing = now;
		r.revision++;
		return {
			course: r.course,
			unit: r.unit,
			count: r.count,
			unitRange: r.unitRange,
			excludeQuestionIds: r.questions.map((q) => q.questionId!),
			token: now
		};
	});
	try {
		const { questions } = await assembleMcqQuiz(config, {
			globalFlagEnabled: await isStimulusQuestionsEnabled()
		});
		if (
			questions.length !== config.count ||
			questions.some((q) => !q.questionId || !q.correctAnswer)
		)
			error(409, 'Not enough fresh questions. Create a shorter quiz or broaden the units.');
		return await locked(code, (r, now) => {
			if (r.preparing !== config.token || r.phase !== 'lobby') error(409, 'Start expired.');
			r.seats = r.seats.filter((p, i) => !i || online(p, now));
			if (r.seats.length < 2) error(409, 'Wait for another player.');
			delete r.preparing;
			r.questions = questions;
			r.phase = 'question';
			r.started = now;
			r.deadline = now + r.seconds * 1000;
			r.revision++;
			return snapshot(r, r.seats[0], now);
		});
	} catch (e) {
		await locked(code, (r) => {
			if (r.preparing === config.token) {
				delete r.preparing;
				r.revision++;
			}
		});
		if (e instanceof QuizPoolWarmingError)
			error(409, 'Not enough fresh questions. Try a shorter quiz.');
		throw e;
	}
}
export async function liveAction(body: Record<string, unknown>, who: Identity): Promise<Snapshot> {
	const { action, code } = body;
	if (action === 'create') return create(body, who);
	if (typeof code !== 'string' || !/^[A-Z0-9]{6}$/.test(code)) error(400, 'Invalid room code.');
	if (action === 'start') return start(code, who, body.round);
	return locked(code, (r, now) => {
		let p = member(r, who);
		if (!p && action === 'join') {
			if (r.phase !== 'lobby') error(409, 'This round has started.');
			if (r.seats.length >= 10) error(409, 'Room full.');
			p = seat(who, body.name);
			r.seats.push(p);
		}
		if (!p) error(403, 'Join this room first.');
		p.seen = now;
		if (action === 'rematch') {
			if (p !== r.seats[0]) error(403, 'Host only.');
			if (r.phase !== 'results' || body.round !== r.round || r.pending.length)
				error(409, 'Wait for results to finish saving and try again.');
			r.round++;
			delete r.savingUntil;
			r.phase = 'lobby';
			r.deadline = r.index = r.completed = 0;
			r.seats = r.seats.filter((s) => online(s, now));
			for (const s of r.seats) {
				s.answers = [];
				s.attempt = randomUUID();
			}
		} else if (action === 'draft' || action === 'submit') {
			if (!answer(r, p, body, now)) error(409, 'Answer is no longer editable.');
		} else if (action !== 'join' && action !== 'resume') error(400, 'Unknown action.');
		r.revision++;
		return snapshot(r, p, now);
	});
}

async function flush(r: Room) {
	const saved: string[] = [];
	for (const p of r.seats) {
		if (!p.userId || !r.pending.includes(p.id)) continue;
		try {
			await saveLiveAttempt(
				p.userId,
				p.attempt,
				r.course,
				r.unit,
				r.started,
				r.completed,
				r.questions.map((q, position) => {
					const a = p.answers[position];
					return {
						position,
						questionId: q.questionId!,
						selectedAnswer: a?.value ?? null,
						timeTakenMs: a?.ms ?? r.seconds * 1000
					};
				})
			);
			saved.push(p.id);
		} catch (e) {
			console.error('Live quiz history write failed', e);
		}
	}
	await locked(r.code, (current, now) => {
		if (current.round !== r.round || current.savingUntil !== r.savingUntil) return;
		current.pending = current.pending.filter((id) => !saved.includes(id));
		current.savingUntil = now + 30000;
		current.revision++;
	});
}
export async function tickRoom(code: string, identities: Identity[]): Promise<(Snapshot | null)[]> {
	const { views, job } = await locked(code, (r, now) => {
		const clients = identities.map((w) => member(r, w));
		for (const p of clients) {
			if (p && now - p.seen >= 3000) {
				p.seen = now;
				r.revision++;
			}
		}
		refreshLobby(r, now);
		if (!r.seats.length) return { views: clients.map(() => null), job: undefined };
		let job: Room | undefined;
		if (r.pending.length && (r.savingUntil ?? 0) <= now) {
			r.savingUntil = now + 120000;
			r.revision++;
			job = r;
		}
		return { views: clients.map((p) => (p ? snapshot(r, p, now) : null)), job };
	});
	if (job) void flush(job).catch((e) => console.error('Live quiz history retry failed', e));
	return views;
}
export async function maintainRooms() {
	const db = getNeonDatabase();
	const stale = lt(liveRooms.updatedAt, new Date(Date.now() - expiry));
	const pending = sql`jsonb_array_length(${liveRooms.state}->'pending') > 0`;
	await db.delete(liveRooms).where(sql`${stale} and not (${pending})`);
	const rows = await db
		.select({ code: liveRooms.code })
		.from(liveRooms)
		.where(
			or(
				pending,
				sql`${liveRooms.state}->>'phase' in ('question','reveal') and (${liveRooms.state}->>'deadline')::bigint <= ${Date.now()}`
			)
		);
	for (const { code } of rows) {
		try {
			await tickRoom(code, []);
		} catch (e) {
			if (!isHttpError(e, 404)) console.error('Live room maintenance failed', e);
		}
	}
}
