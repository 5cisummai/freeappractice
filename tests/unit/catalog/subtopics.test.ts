import { describe, expect, it } from 'vitest';
import { AP_DATA } from '#lib/catalog/courses.js';
import { getSubtopics } from '#lib/catalog/subtopics.js';

describe('CED catalog', () => {
	it('resolves unique IDs and source references for each unit', () => {
		const ids = new Set<string>();
		for (const course of AP_DATA.courses) {
			const ced = AP_DATA.sources.find(
				(s) => course.sources.includes(s.id) && s.sourceType === 'course-and-exam-description'
			);
			expect(ced?.url).toMatch(/^https:\/\/apcentral\.collegeboard\.org\//);
			const codes = new Set<string>();
			for (const unit of course.units) {
				const groups = getSubtopics(course.name, unit.label);
				expect(groups.length, unit.label).toBeGreaterThan(0);
				for (const group of groups) {
					expect(ids.has(group.id), group.id).toBe(false);
					ids.add(group.id);
					expect(group.id).toMatch(/^[a-z0-9-]{1,80}$/);
					if (group.kind === 'legacy') {
						expect(unit.id).toBe('ap-statistics-unit-9');
						continue;
					}
					expect(group.sourceIds).toContain(ced?.id);
					if (group.kind === 'context') expect(group.cedCode).toBeNull();
					else if (group.kind === 'skill') expect(group.cedCode).toMatch(/^\d+\.[A-Z]$/);
					else {
						expect(group.cedCode).toMatch(/^\d+\.\d+$/);
						expect(codes.has(group.cedCode!), group.id).toBe(false);
						codes.add(group.cedCode!);
					}
				}
			}
		}
	});
	it('maps by content when app and CED numbers differ', () => {
		expect(
			getSubtopics('AP Physics 2', 'Unit 13: Electromagnetic Induction').map((t) => t.cedCode)
		).toEqual(['12.4']);
		expect(
			getSubtopics('AP Statistics', 'Unit 3: Collecting Data').map((t) => t.cedCode)
		).toContain('1.10');
	});
});
