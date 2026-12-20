import { expect, it, vi } from 'vitest';
import { addTopicProgressData } from '#lib/users/progress.server.js';
import { getSubtopics } from '#lib/catalog/subtopics.js';

vi.mock('#lib/question-bank/mcq/repository.server.js', () => ({
	getQuestionsLookupMap: async () =>
		new Map([
			['a', { subtopicId: 'ap-biology-unit-1-topic-1', topicsCovered: 'Water' }],
			['b', { subtopicId: 'ap-biology-unit-1-topic-1', topicsCovered: 'Buffers' }],
			['c', { topicsCovered: 'Legacy topic.' }]
		])
}));

it('groups questions by catalog ID and keeps untagged history', async () => {
	const course = 'AP Biology',
		unit = 'Unit 1: Chemistry of Life';
	const [topic] = getSubtopics(course, unit);
	const [entry] = await addTopicProgressData([{ course, unit, totalAttempts: 3, mastery: 33 }], {
		questionHistory: ['a', 'b', 'c'].map((questionId) => ({
			course,
			unit,
			questionId,
			selectedAnswer: 'A' as const,
			wasCorrect: questionId === 'a',
			attemptedAt: new Date()
		}))
	});
	expect(entry.topics).toMatchObject([
		{ name: topic.title, subtopicId: topic.id, attempts: 2, mastery: 50 },
		{ name: 'Legacy topic', attempts: 1 }
	]);
});
