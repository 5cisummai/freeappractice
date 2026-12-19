import { it, expect, vi } from 'vitest';
import { pipTools, applyProposal } from '#lib/pip/tools.server.js';
import { practiceSuggestion } from '#lib/pip/proactive.server.js';
import { getAllowedCourses, getUnitsForCourse } from '#lib/catalog/courses.js';
import type { TutorProfileView } from '#lib/agent/personalization/types.js';
import { saveStudyPlan } from '#lib/agent/plans/store.server.js';
import { deleteTutorMemory } from '#lib/agent/memory/service.server.js';
vi.mock('#lib/agent/plans/store.server.js', async (importOriginal) => ({
	...(await importOriginal<typeof import('#lib/agent/plans/store.server.js')>()),
	saveStudyPlan: vi.fn()
}));
vi.mock('#lib/agent/memory/service.server.js', () => ({
	searchTutorMemories: vi.fn(async () => [{ id: 'private', text: 'Use diagrams' }]),
	publicTutorMemory: vi.fn(async () => ({ id: 'public', text: 'Use diagrams' })),
	resolveTutorMemoryId: vi.fn(async () => 'private'),
	deleteTutorMemory: vi.fn()
}));
const profile = { memoryEnabled: true, memoryDisclosureSeenAt: '2026-01-01' } as TutorProfileView;
const options = { toolCallId: 'test', messages: [], context: {} };
it('requires opt-in and disclosure before offering memory tools', () => {
	for (const patch of [{ memoryEnabled: false }, { memoryDisclosureSeenAt: null }]) {
		expect(pipTools('u', { ...profile, ...patch }).tools.manageMemory).toBeUndefined();
	}
});
it('only proposes deletion of a retrieved note and waits for approval', async () => {
	const pip = pipTools('u', profile);
	const run = pip.tools.manageMemory!.execute!;
	const input = { operation: { action: 'forget' as const, memoryId: 'public' } };
	await run(input, options);
	expect(pip.proposal).toBeUndefined();
	await run({ operation: { action: 'search', query: 'diagrams' } }, options);
	await run(input, options);
	expect(pip.proposal).toMatchObject({ kind: 'memory', previous: 'Use diagrams' });
	expect(deleteTutorMemory).not.toHaveBeenCalled();
	await applyProposal('u', 'id', pip.proposal!);
	expect(deleteTutorMemory).toHaveBeenCalledWith('u', 'private');
});
it('merges approved tasks with existing plans and rejects unknown units', async () => {
	const pip = pipTools('u', profile);
	const course = [...getAllowedCourses()][0];
	const task = { course, day: 1, minutes: 10, mode: 'mcq' as const, unit: 'nonexistent' };
	const run = pip.tools.manageStudyPlan.execute!;
	await run({ tasks: [task] }, options);
	expect(pip.proposal).toBeUndefined();
	task.unit = getUnitsForCourse(course)[0];
	await run({ tasks: [task] }, options);
	expect(saveStudyPlan).not.toHaveBeenCalled();
	await applyProposal('u', 'id', pip.proposal!);
	expect(saveStudyPlan).toHaveBeenCalledWith(
		'u',
		expect.objectContaining({
			tasks: [
				expect.objectContaining({ course, unit: task.unit, durationMinutes: 10, status: 'todo' })
			]
		}),
		{ behavior: 'merge' }
	);
});
it('suggests review for repeated low scores and recognizes improvement', () => {
	const score = (score: number) => ({ score, id: '1', course: 'Biology', unit: 'Cells' });
	expect(practiceSuggestion('quiz', [score(50)])).toBeNull();
	expect(practiceSuggestion('quiz', [score(65), score(60)])).toBeNull();
	expect(practiceSuggestion('frq', [score(50), score(55)])?.text).toContain('example');
	expect(practiceSuggestion('quiz', [score(80), score(60)])?.text).toContain('60% to 80%');
});
