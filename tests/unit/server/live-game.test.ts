import { it, expect } from 'vitest';
import { answer, advance, refreshLobby, snapshot, type Room } from '#lib/practice/live/game.js';

function room(): Room {
	return {
		code: 'ABC234',
		course: 'Biology',
		unit: 'All Units',
		count: 1,
		seconds: 30,
		revision: 1,
		deadline: 30000,
		round: 1,
		index: 0,
		phase: 'question',
		started: 0,
		completed: 0,
		pending: [],
		seats: ['host', 'guest'].map((id, i) => ({
			id,
			name: id,
			key: 'secret-' + id,
			userId: i ? null : 'student',
			attempt: 'attempt',
			answers: [],
			seen: 0
		})),
		questions: [
			{
				questionId: 'bank-id',
				correctAnswer: 'A',
				explanation: 'reason',
				hasStimulus: false,
				prompt: 'Pick A',
				options: ['A', 'B'].map((id) => ({ id, label: id, text: id }))
			}
		]
	};
}
const draft = { action: 'draft', round: 1, index: 0, answer: 'A', seq: 2 };
const submit = { ...draft, action: 'submit' };
it('keeps drafts private, rejects older edits and counts the last saved choice at timeout', () => {
	const r = room();
	const [a, b] = r.seats;
	expect(answer(r, a, draft, 100)).toBe(true);
	expect(answer(r, a, { ...draft, seq: 1, answer: 'B' }, 110)).toBe(false);
	const view = snapshot(r, b, 120);
	expect(view.answer).toBeNull();
	expect(view.players[0].score).toBe(0);
	expect(JSON.stringify(view)).not.toMatch(/bank-id|correctAnswer|reason|secret-/);
	expect(answer(r, a, { ...submit, seq: 3, answer: 'B' }, 30000)).toBe(false);
	advance(r, 30000);
	expect(snapshot(r, a, 30000).distribution).toEqual({ A: 1, B: 0 });
	advance(r, 35000);
	expect(snapshot(r, a, 35000).players.map((p) => p.score)).toEqual([1, 0]);
	expect(r.pending).toEqual(['host']);
});
it('reveals once after all submissions and preserves ties', () => {
	const r = room();
	answer(r, r.seats[0], submit, 100);
	expect(answer(r, r.seats[0], { ...draft, seq: 3 }, 110)).toBe(false);
	answer(r, r.seats[1], submit, 200);
	advance(r, 201);
	expect(r.phase).toBe('reveal');
	expect(r.deadline).toBe(5200);
	expect(snapshot(r, r.seats[0], 201).players.map((p) => p.score)).toEqual([1, 1]);
});
it('allows ten seconds for reconnection before finishing early', () => {
	const r = room();
	r.seats[0].seen = 9000;
	answer(r, r.seats[0], submit, 9999);
	expect(r.phase).toBe('question');
	advance(r, 10000);
	expect(r.phase).toBe('reveal');
});

it('hands a lobby to the first online signed-in player after the host grace period', () => {
	const r = room();
	r.phase = 'lobby';
	r.preparing = 59000;
	const guest = r.seats[1];
	guest.seen = 59000;
	const next = { ...guest, id: 'next', userId: 'student2' };
	r.seats.push({ ...next, id: 'offline', seen: 40000 }, next);
	refreshLobby(r, 59999);
	expect(r.seats[0].id).toBe('host');
	refreshLobby(r, 60000);
	expect(
		snapshot(r, next, 60000)
			.players.filter((p) => p.host)
			.map((p) => p.id)
	).toEqual(['next']);
	expect(r.seats).toContain(guest);
	expect(r.preparing).toBeUndefined();
	expect(r.revision).toBe(2);
});

it('closes an abandoned lobby instead of granting guests host permissions', () => {
	const r = room();
	r.phase = 'lobby';
	r.seats[1].seen = 60000;
	refreshLobby(r, 60000);
	expect(r.seats).toHaveLength(0);
});

it('keeps a returning host and never transfers an active quiz', () => {
	const r = room();
	r.phase = 'lobby';
	r.seats[0].seen = 59999;
	refreshLobby(r, 60000);
	expect(r.seats.map((p) => p.id)).toEqual(['host']);
	r.phase = 'question';
	refreshLobby(r, 120000);
	expect(r.seats[0].id).toBe('host');
});
