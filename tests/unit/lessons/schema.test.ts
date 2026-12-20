import { describe, expect, it } from 'vitest';
import {
	gradeLessonAnswer,
	lessonDocumentSchema,
	toStudentLessonView,
	type LessonDocument
} from '#lib/lessons/schema.js';
import { normalizeLessonDocument } from '#lib/lessons/normalize.server.js';
import { getAllowedCourses, getUnitsForCourse } from '#lib/catalog/courses.js';

const course = [...getAllowedCourses()][0]!;
const unit = getUnitsForCourse(course)[0]!;

const validSvg =
	'<svg xmlns="http://www.w3.org/2000/svg" width="100" height="80" viewBox="0 0 100 80"><rect x="10" y="10" width="40" height="30" fill="none" stroke="black"/></svg>';

function baseLesson(overrides: Partial<LessonDocument> = {}): LessonDocument {
	return {
		version: 1,
		title: 'Enzyme active sites',
		course,
		unit,
		objectives: ['Identify active site roles'],
		estimateMinutes: 10,
		blocks: [
			{
				id: 'c1',
				type: 'concept',
				title: 'Active site',
				body: 'The active site binds substrate.'
			},
			{
				id: 'k1',
				type: 'knowledge_check',
				prompt: 'What binds at the active site?',
				choices: ['Substrate', 'Product only'],
				answer: 'Substrate',
				explanation: 'Substrate binds first.'
			},
			{
				id: 'r1',
				type: 'recap',
				bullets: ['Active site binds substrate']
			}
		],
		...overrides
	};
}

describe('lessonDocumentSchema', () => {
	it('accepts a valid document', () => {
		expect(lessonDocumentSchema.parse(baseLesson()).title).toBe('Enzyme active sites');
	});

	it('rejects unknown courses and units', () => {
		expect(() => lessonDocumentSchema.parse(baseLesson({ course: 'Not A Course' }))).toThrow();
		expect(() => lessonDocumentSchema.parse(baseLesson({ unit: 'nonexistent' }))).toThrow();
	});

	it('rejects answers that are not choices', () => {
		expect(() =>
			lessonDocumentSchema.parse(
				baseLesson({
					blocks: [
						{
							id: 'k1',
							type: 'knowledge_check',
							prompt: 'Q',
							choices: ['A', 'B'],
							answer: 'C',
							explanation: 'Nope'
						},
						{ id: 'r1', type: 'recap', bullets: ['x'] }
					]
				})
			)
		).toThrow();
	});

	it('rejects duplicate block ids', () => {
		expect(() =>
			lessonDocumentSchema.parse(
				baseLesson({
					blocks: [
						{ id: 'same', type: 'concept', title: 'A', body: 'A' },
						{ id: 'same', type: 'recap', bullets: ['B'] }
					]
				})
			)
		).toThrow();
	});
});

describe('normalizeLessonDocument', () => {
	it('sanitizes diagram SVG and strips pip widgets', () => {
		const doc = baseLesson({
			blocks: [
				{
					id: 'd1',
					type: 'diagram',
					svg: validSvg,
					alt: 'A simple rectangle',
					widget: 'custom_graph'
				},
				{ id: 'r1', type: 'recap', bullets: ['Done'] }
			]
		});
		const pip = normalizeLessonDocument(doc, 'pip');
		expect(pip.blocks[0]).toMatchObject({ type: 'diagram' });
		expect(pip.blocks[0]).not.toHaveProperty('widget');
		expect((pip.blocks[0] as { svg: string }).svg).toContain('<svg');

		expect(() =>
			normalizeLessonDocument(
				baseLesson({
					blocks: [
						{
							id: 'd1',
							type: 'diagram',
							svg: '<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>',
							alt: 'bad'
						},
						{ id: 'r1', type: 'recap', bullets: ['Done'] }
					]
				}),
				'pip'
			)
		).toThrow(/SVG|Unsupported/);
	});
});

describe('toStudentLessonView and grading', () => {
	it('strips keys until a block is completed', () => {
		const doc = baseLesson();
		const hidden = toStudentLessonView(doc, []);
		const check = hidden.blocks.find((b) => b.type === 'knowledge_check');
		expect(check).toBeDefined();
		if (check?.type === 'knowledge_check') {
			expect(check.answer).toBeUndefined();
			expect(check.explanation).toBeUndefined();
			expect(check.choices).toEqual(['Substrate', 'Product only']);
		}

		const revealed = toStudentLessonView(doc, ['k1']);
		const done = revealed.blocks.find((b) => b.type === 'knowledge_check');
		if (done?.type === 'knowledge_check') {
			expect(done.answer).toBe('Substrate');
			expect(done.explanation).toBe('Substrate binds first.');
		}
	});

	it('strips guided practice hints and solution until complete', () => {
		const doc = baseLesson({
			blocks: [
				{
					id: 'g1',
					type: 'guided_practice',
					prompt: 'Explain binding',
					hints: ['Think lock and key'],
					solution: 'Substrate fits the active site.'
				},
				{ id: 'r1', type: 'recap', bullets: ['Done'] }
			]
		});
		const hidden = toStudentLessonView(doc, []);
		const guided = hidden.blocks[0];
		expect(guided?.type).toBe('guided_practice');
		if (guided?.type === 'guided_practice') {
			expect(guided.hints).toBeUndefined();
			expect(guided.solution).toBeUndefined();
		}
	});

	it('grades checkpoint answers', () => {
		const block = baseLesson().blocks[1]!;
		expect(gradeLessonAnswer(block, 'Substrate')).toEqual({ correct: true });
		expect(gradeLessonAnswer(block, 'Product only')).toEqual({ correct: false });
		expect(gradeLessonAnswer(baseLesson().blocks[0]!, 'anything')).toBeNull();
	});
});
