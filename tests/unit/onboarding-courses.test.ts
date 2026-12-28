import { describe, expect, it } from 'vitest';
import { getCourses, isMcqPracticeCourse } from '#lib/catalog/courses.js';
import {
	onboardingCourses,
	onboardingCourseGroups,
	selectableCourses
} from '#lib/onboarding-courses.js';

describe('onboarding courses', () => {
	it('only offers courses with practice support in the pickers', () => {
		const offered = onboardingCourseGroups.flatMap((group) => group.courses.map((c) => c.name));
		const expected = getCourses()
			.map((course) => course.name)
			.filter(isMcqPracticeCourse);
		expect([...offered].sort()).toEqual([...expected].sort());
		expect([...offered].sort()).toEqual([...selectableCourses.map((c) => c.name)].sort());
		expect(offered).not.toContain('AP Art History');
	});

	it('keeps presentation for courses selected before they stopped being offered', () => {
		expect(onboardingCourses.map((c) => c.name)).toEqual(getCourses().map((c) => c.name));
	});
});
