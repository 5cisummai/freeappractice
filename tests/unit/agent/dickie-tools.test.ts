import { it, expect, vi } from 'vitest';
import { drizzle } from 'drizzle-orm/node-postgres';
import { getDatabase } from '#lib/server/db/db.js';
import { dickieTools, applyProposal } from '#lib/dickie/tools.server.js';
import { practiceSuggestion } from '#lib/dickie/proactive.server.js';
import { getAllowedCourses, getUnitsForCourse } from '#lib/catalog/courses.js';
import type { TutorProfileView } from '#lib/dickie/personalization/types.js';
import { deleteTutorMemory } from '#lib/dickie/memory/service.server.js';
import { saveDickieLesson } from '#lib/lessons/store.server.js';
vi.mock('#lib/server/db/db.js', () => ({ getDatabase: vi.fn() }));
vi.mock('#lib/dickie/memory/service.server.js', () => ({
	searchTutorMemories: vi.fn(async () => [{ id: 'private', text: 'Use diagrams' }]),
	publicTutorMemory: vi.fn(async () => ({ id: 'public', text: 'Use diagrams' })),
	resolveTutorMemoryId: vi.fn(async () => 'private'),
	deleteTutorMemory: vi.fn()
}));
vi.mock('#lib/lessons/store.server.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('#lib/lessons/store.server.js')>()),
	saveDickieLesson: vi.fn()
}));
const profile = { memoryEnabled: true, memoryDisclosureSeenAt: '2026-01-01' } as TutorProfileView;
const options = { toolCallId: 'test', messages: [], context: {} };
it('requires opt-in and disclosure before offering memory tools', () => {
	for (const patch of [{ memoryEnabled: false }, { memoryDisclosureSeenAt: null }]) {
		const { tools } = dickieTools('u', { ...profile, ...patch }, 'current');
		expect(tools.manageMemory).toBeUndefined();
		expect(tools.searchConversations).toBeUndefined();
	}
});
it('limits recall to the student’s other chats and searches literal text', async () => {
	const query = vi.fn(async (_config: { text: string }, _values: unknown[]) => ({ rows: [] }));
	const db = drizzle.mock<typeof import('#lib/server/db/schema.js')>();
	Object.assign(db.$client, { query });
	vi.mocked(getDatabase).mockReturnValueOnce(db);
	const recall = dickieTools('student', profile, 'current').tools.searchConversations!.execute!;
	await recall({ query: '50%_off' }, options);
	const [{ text }, values] = query.mock.calls[0]!;
	expect(text).toContain('"conversations"."user_id" =');
	expect(text).toContain('"conversations"."id" <>');
	expect(text).toContain('strpos(');
	expect(text).not.toContain('"parts"');
	expect(values).toEqual(
		expect.arrayContaining(['student', 'current', 'pip', 'coach', 'question', '50%_off'])
	);
});
it('only proposes deletion of a retrieved note and waits for approval', async () => {
	const dickie = dickieTools('u', profile, 'current');
	const run = dickie.tools.manageMemory!.execute!;
	const input = { operation: { action: 'forget' as const, memoryId: 'public' } };
	await run(input, options);
	expect(dickie.proposal).toBeUndefined();
	await run({ operation: { action: 'search', query: 'diagrams' } }, options);
	await run(input, options);
	expect(dickie.proposal).toMatchObject({ kind: 'memory', previous: 'Use diagrams' });
	expect(deleteTutorMemory).not.toHaveBeenCalled();
	await applyProposal('u', 'id', dickie.proposal!);
	expect(deleteTutorMemory).toHaveBeenCalledWith('u', 'private');
});
it('suggests review for repeated low scores and recognizes improvement', () => {
	const score = (score: number) => ({ score, id: '1', course: 'Biology', unit: 'Cells' });
	expect(practiceSuggestion('quiz', [score(50)])).toBeNull();
	expect(practiceSuggestion('quiz', [score(65), score(60)])).toBeNull();
	expect(practiceSuggestion('frq', [score(50), score(55)])?.text).toContain('example');
	expect(practiceSuggestion('quiz', [score(80), score(60)])?.text).toContain('60% to 80%');
});

const lessonCourse = [...getAllowedCourses()][0]!;
const lessonUnit = getUnitsForCourse(lessonCourse)[0]!;
const sampleLesson = {
	version: 1 as const,
	title: 'Distractors',
	course: lessonCourse,
	unit: lessonUnit,
	objectives: ['Eliminate wrong answers'],
	estimateMinutes: 8,
	blocks: [
		{
			id: 'c1',
			type: 'concept' as const,
			title: 'Trap answers',
			body: 'Common traps look almost right.'
		},
		{
			id: 'k1',
			type: 'knowledge_check' as const,
			prompt: 'Which is a distractor?',
			choices: ['Extreme absolute', 'Precise claim'],
			answer: 'Extreme absolute',
			explanation: 'Absolutes are often traps.'
		},
		{ id: 'r1', type: 'recap' as const, bullets: ['Watch for extreme wording'] }
	]
};

it('proposes lessons without persisting until approval', async () => {
	const dickie = dickieTools('u', profile, 'current');
	const run = dickie.tools.proposeLesson.execute!;
	const badUnit = await run({ ...sampleLesson, unit: 'nonexistent' }, options);
	expect(badUnit).toMatchObject({ error: 'Check course and unit' });
	expect(dickie.proposal).toBeUndefined();

	const tooShort = await run(
		{
			...sampleLesson,
			blocks: [sampleLesson.blocks[0]!, { id: 'r1', type: 'recap' as const, bullets: ['Only two'] }]
		},
		options
	);
	expect(tooShort).toMatchObject({ error: 'Lessons need at least 3 blocks.' });

	await run(sampleLesson, options);
	expect(saveDickieLesson).not.toHaveBeenCalled();
	expect(dickie.proposal).toMatchObject({ kind: 'lesson', lesson: { title: 'Distractors' } });
	await applyProposal('u', 'proposal-1', dickie.proposal!);
	expect(saveDickieLesson).toHaveBeenCalledWith(
		'u',
		'proposal-1',
		expect.objectContaining({
			title: 'Distractors',
			course: lessonCourse
		})
	);
});

it('normalizes diagram SVG before proposing a lesson', async () => {
	const dickie = dickieTools('u', profile, 'current');
	const run = dickie.tools.proposeLesson.execute!;
	const validSvg =
		'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80" viewBox="0 0 100 80"><rect x="10" y="10" width="40" height="30" fill="none" stroke="black"/></svg>';
	const withDiagram = {
		...sampleLesson,
		blocks: [
			{
				id: 'd1',
				type: 'diagram' as const,
				svg: validSvg,
				alt: 'A rectangle',
				widget: 'custom_graph'
			},
			sampleLesson.blocks[1]!,
			sampleLesson.blocks[2]!
		]
	};

	const bad = await run(
		{
			...withDiagram,
			blocks: [
				{
					id: 'd1',
					type: 'diagram' as const,
					svg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
					alt: 'bad'
				},
				sampleLesson.blocks[1]!,
				sampleLesson.blocks[2]!
			]
		},
		options
	);
	expect(bad).toHaveProperty('error');
	expect(dickie.proposal).toBeUndefined();

	await run(withDiagram, options);
	const diagram = dickie.proposal?.kind === 'lesson' ? dickie.proposal.lesson.blocks[0] : null;
	expect(diagram).toMatchObject({ type: 'diagram', alt: 'A rectangle' });
	expect(diagram).not.toHaveProperty('widget');
	expect((diagram as { svg: string }).svg).toContain('<svg');
});

it('offers only one inline question per reply', async () => {
	const ask = dickieTools('u', profile, 'current').tools.askStudent.execute!;
	const question = { prompt: 'Which topic?', options: ['Limits', 'Derivatives'] };
	expect(await ask(question, options)).toEqual({ widget: { kind: 'question', ...question } });
	expect(await ask(question, options)).toHaveProperty('error');
});

it('keeps a single Dickie reaction scoped to the current turn', async () => {
	const turn = dickieTools('u', profile, 'current');
	const react = turn.tools.reactToMessage.execute!;
	await react({ emoji: '👍' }, options);
	await react({ emoji: '🎉' }, options);
	expect(turn.reaction).toBe('🎉');
	expect(dickieTools('u', profile, 'current').reaction).toBeUndefined();
});
