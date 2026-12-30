import type { GeneratedQuestion } from '#lib/question-bank/mcq/types.js';
import type { Snapshot, Question } from './types.js';

export type Identity = { userId: string | null; guestId: string; name: string };
type Answer = { value: string | null; seq: number; locked: boolean; ms: number };
export type Seat = {
	id: string;
	key: string;
	userId: string | null;
	name: string;
	seen: number;
	attempt: string;
	answers: Answer[];
};
export type Room = {
	code: string;
	course: string;
	unit: string;
	unitRange?: number[];
	count: number;
	seconds: number;
	revision: number;
	deadline: number;
	round: number;
	index: number;
	phase: Snapshot['phase'];
	seats: Seat[];
	questions: GeneratedQuestion[];
	started: number;
	completed: number;
	preparing?: number;
	pending: string[];
	savingUntil?: number;
};
export const identityKey = (who: Identity) => (who.userId ? 'u:' + who.userId : 'g:' + who.guestId);
export const online = (seat: Seat, now: number) => now - seat.seen < 10000;
// The first seat owns host permissions. Only signed-in players can inherit them.
export function refreshLobby(r: Room, now: number) {
	if (r.phase !== 'lobby') return;
	const active = r.seats.filter((p) => now - p.seen < 60_000);
	if (active.length === r.seats.length) return;
	if (active[0] !== r.seats[0]) {
		delete r.preparing;
		const successor = active.findIndex((p) => p.userId && online(p, now));
		if (successor < 0) active.length = 0;
		else active.unshift(...active.splice(successor, 1));
	}
	r.seats = active;
	r.revision++;
}

export function advance(r: Room, now: number) {
	if (r.phase === 'question') {
		const present = r.seats.filter((p) => online(p, now));
		if (now < r.deadline && (!present.length || present.some((p) => !p.answers[r.index]?.locked)))
			return;
		r.phase = 'reveal';
		r.deadline = now + 5000;
	} else if (r.phase === 'reveal' && now >= r.deadline) {
		if (r.index + 1 === r.count) {
			r.phase = 'results';
			r.completed = now;
			r.pending = r.seats.filter((p) => p.userId).map((p) => p.id);
		} else {
			r.index++;
			r.phase = 'question';
			r.deadline = now + r.seconds * 1000;
		}
	} else return;
	r.revision++;
}
export function answer(r: Room, p: Seat, body: Record<string, unknown>, now: number) {
	const { seq, answer: value } = body;
	if (
		r.phase !== 'question' ||
		now >= r.deadline ||
		body.round !== r.round ||
		body.index !== r.index
	)
		return false;
	const old = p.answers[r.index];
	if (
		old?.locked ||
		typeof seq !== 'number' ||
		!Number.isSafeInteger(seq) ||
		seq <= (old?.seq ?? 0)
	)
		return false;
	if (
		value !== null &&
		(typeof value !== 'string' || !r.questions[r.index].options.some((o) => o.id === value))
	)
		return false;
	if (body.action === 'submit' && !value) return false;
	p.answers[r.index] = {
		value,
		seq,
		locked: body.action === 'submit',
		ms: Math.max(0, now - r.deadline + r.seconds * 1000)
	};
	r.revision++;
	advance(r, now);
	return true;
}
function question(q: GeneratedQuestion, reveal: boolean): Question {
	const { prompt, options, hasStimulus, leftPanel, rightPanel, diagramSpec } = q;
	return {
		prompt,
		options,
		hasStimulus,
		leftPanel,
		rightPanel,
		diagramSpec,
		...(reveal ? { correctAnswer: q.correctAnswer, explanation: q.explanation } : {})
	};
}
export function snapshot(r: Room, p: Seat, now: number): Snapshot {
	const { code, course, unit, count, seconds, revision, deadline, round, index, phase } = r;
	const a = p.answers[index];
	const players = r.seats.map((s, i) => ({
		id: s.id,
		name: s.name,
		host: i === 0,
		online: online(s, now),
		submitted: !!s.answers[index]?.locked,
		score:
			phase === 'lobby'
				? 0
				: r.questions.reduce(
						(n, q, j) =>
							n +
							Number(
								(j < index || (j === index && phase !== 'question')) &&
									s.answers[j]?.value === q.correctAnswer
							),
						0
					)
	}));
	const out: Snapshot = {
		code,
		course,
		unit,
		count,
		seconds,
		revision,
		savingResults: r.pending.length > 0,
		deadline,
		round,
		index,
		phase,
		players,
		serverTime: now,
		me: p.id,
		answer: a?.value ?? null,
		seq: a?.seq ?? 0
	};
	if (phase === 'question' || phase === 'reveal')
		out.question = question(r.questions[index], phase === 'reveal');
	if (phase === 'reveal')
		out.distribution = Object.fromEntries(
			r.questions[index].options.map((o) => [
				o.id,
				r.seats.filter((s) => s.answers[index]?.value === o.id).length
			])
		);
	if (phase === 'results')
		out.review = r.questions.map((q, j) => ({
			...question(q, true),
			answer: p.answers[j]?.value ?? null
		}));
	return out;
}
