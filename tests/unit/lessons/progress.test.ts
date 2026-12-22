import { expect, it, vi } from 'vitest';
import { getAllowedCourses } from '#lib/catalog/courses.js';
import { getNeonDatabase } from '#lib/server/neon/db.js';
import { lessons } from '#lib/server/neon/schema.js';
import { saveProgress } from '#lib/lessons/store.server.js';

vi.mock('#lib/server/neon/db.js', () => ({ getNeonDatabase: vi.fn() }));

it('resumes on the next step and reveals feedback only after submitting the check', async () => {
	const data = {
		version: 1,
		course: [...getAllowedCourses()][0],
		unit: '',
		title: 'Active sites',
		estimateMinutes: 3,
		objectives: [],
		blocks: [
			{ id: 'intro', type: 'concept', title: 'Enzymes', body: 'Substrates bind to active sites.' },
			{
				id: 'check',
				type: 'knowledge_check',
				prompt: 'What binds?',
				choices: ['Substrate', 'Product'],
				answer: 'Substrate',
				explanation: 'The substrate fits the active site.'
			}
		]
	};
	const lesson = {
		id: 'example',
		source: 'handcrafted',
		status: 'published',
		userId: null,
		updatedAt: new Date(),
		data
	};
	let saved: unknown;
	const db = {
		select: () => ({
			from: (table: unknown) => ({
				where: () => ({ limit: () => (table === lessons ? [lesson] : saved ? [saved] : []) })
			})
		}),
		insert: () => ({
			values: (row: unknown) => ({
				onConflictDoUpdate: () => {
					saved = row;
				}
			})
		})
	};
	vi.mocked(getNeonDatabase).mockReturnValue(db as unknown as ReturnType<typeof getNeonDatabase>);
	const update = (payload: Parameters<typeof saveProgress>[2]) =>
		saveProgress('student', 'example', payload, { canLoadDickie: false });
	const next = await update({ completeBlockId: 'intro', currentBlockId: 'check' });
	expect(next.progress.currentBlockId).toBe('check');
	expect(next.document.blocks[1]).not.toHaveProperty('answer');
	const first = await update({ completeBlockId: 'check', answer: 'Product' });
	expect(first.progress.answers.check.correct).toBe(false);
	expect(first.document.blocks[1]).toHaveProperty('answer', 'Substrate');
	expect(first.progress.completedAt).toBeTruthy();
	const retry = await update({ completeBlockId: 'check', answer: 'Substrate' });
	expect(retry.progress.answers.check.correct).toBe(true);
	expect(retry.progress.completedAt).toBe(first.progress.completedAt);
});
