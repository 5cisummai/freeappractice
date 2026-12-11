import type { Component } from 'svelte';
import AtomIcon from '@tabler/icons-svelte/icons/atom';
import BarChart3Icon from '@tabler/icons-svelte/icons/chart-pie-filled';
import BookOpenIcon from '@tabler/icons-svelte/icons/book-filled';
import BrainIcon from '@tabler/icons-svelte/icons/brain';
import CalculatorIcon from '@tabler/icons-svelte/icons/calculator-filled';
import Code2Icon from '@tabler/icons-svelte/icons/code';
import DumbbellIcon from '@tabler/icons-svelte/icons/dumbbell';
import FlaskConicalIcon from '@tabler/icons-svelte/icons/flask-filled';
import Globe2Icon from '@tabler/icons-svelte/icons/world-filled';
import LandmarkIcon from '@tabler/icons-svelte/icons/building-bank';
import LanguagesIcon from '@tabler/icons-svelte/icons/language';
import LeafIcon from '@tabler/icons-svelte/icons/leaf-filled';

// Adapted from Free AP Practice's onboarding course presentation
// (src/lib/onboarding-courses.ts there): same per-course icon/color mapping,
// trimmed to what the sidebar/home chips need (icon + chip classes).
type CourseIcon = Component<{ class?: string }>;

const asCourseIcon = (icon: unknown) => icon as CourseIcon;

function iconForCourse(name: string): CourseIcon {
	const course = name.toLowerCase();

	if (course.includes('biology')) return asCourseIcon(LeafIcon);
	if (course.includes('chemistry')) return asCourseIcon(FlaskConicalIcon);
	if (course.includes('physics')) return asCourseIcon(AtomIcon);
	if (course.includes('environmental')) return asCourseIcon(Globe2Icon);
	if (course.includes('calculus') || course.includes('precalculus'))
		return asCourseIcon(CalculatorIcon);
	if (course.includes('statistics')) return asCourseIcon(BarChart3Icon);
	if (course.includes('computer science')) return asCourseIcon(Code2Icon);
	if (course.includes('english')) return asCourseIcon(BookOpenIcon);
	if (course.includes('history') || course.includes('government'))
		return asCourseIcon(LandmarkIcon);
	if (course.includes('psychology')) return asCourseIcon(BrainIcon);
	if (course.includes('human geography')) return asCourseIcon(Globe2Icon);
	if (course.includes('economics')) return asCourseIcon(BarChart3Icon);
	if (course.includes('spanish')) return asCourseIcon(LanguagesIcon);
	if (course.includes('pe')) return asCourseIcon(DumbbellIcon);
	return asCourseIcon(BookOpenIcon);
}

const ICON_CLASSES: Record<string, string> = {
	sky: 'bg-sky-100 text-sky-600 dark:bg-sky-950/80 dark:text-sky-400',
	emerald: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950/80 dark:text-emerald-400',
	violet: 'bg-violet-100 text-violet-600 dark:bg-violet-950/80 dark:text-violet-400',
	indigo: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950/80 dark:text-indigo-400',
	cyan: 'bg-cyan-100 text-cyan-600 dark:bg-cyan-950/80 dark:text-cyan-400',
	purple: 'bg-purple-100 text-purple-600 dark:bg-purple-950/80 dark:text-purple-400',
	amber: 'bg-amber-100 text-amber-700 dark:bg-amber-950/80 dark:text-amber-400',
	teal: 'bg-teal-100 text-teal-600 dark:bg-teal-950/80 dark:text-teal-400',
	rose: 'bg-rose-100 text-rose-600 dark:bg-rose-950/80 dark:text-rose-400',
	orange: 'bg-orange-100 text-orange-600 dark:bg-orange-950/80 dark:text-orange-400',
	blue: 'bg-blue-100 text-blue-600 dark:bg-blue-950/80 dark:text-blue-600',
	primary: 'bg-primary/10 text-primary'
};

/** Text-only counterpart of ICON_CLASSES, for places that color the icon itself instead of a chip behind it. */
const ICON_TEXT_CLASSES: Record<string, string> = {
	sky: 'text-sky-600 dark:text-sky-400',
	emerald: 'text-emerald-600 dark:text-emerald-400',
	violet: 'text-violet-600 dark:text-violet-400',
	indigo: 'text-indigo-600 dark:text-indigo-400',
	cyan: 'text-cyan-600 dark:text-cyan-400',
	purple: 'text-purple-600 dark:text-purple-400',
	amber: 'text-amber-700 dark:text-amber-400',
	teal: 'text-teal-600 dark:text-teal-400',
	rose: 'text-rose-600 dark:text-rose-400',
	orange: 'text-orange-600 dark:text-orange-400',
	blue: 'text-blue-600 dark:text-blue-600',
	primary: 'text-primary'
};

function colorForCourse(name: string): string {
	const course = name.toLowerCase();

	if (course.includes('physics')) return 'sky';
	if (course.includes('biology') || course.includes('environmental')) return 'emerald';
	if (course.includes('chemistry')) return 'violet';
	if (
		course.includes('calculus') ||
		course.includes('precalculus') ||
		course.includes('statistics')
	)
		return 'indigo';
	if (course.includes('computer science')) return 'cyan';
	if (course.includes('english')) return 'purple';
	if (course.includes('art history') || course.includes('history')) return 'amber';
	if (course.includes('government')) return 'teal';
	if (course.includes('psychology') || course.includes('human geography')) return 'rose';
	if (course.includes('economics')) return 'orange';
	if (course.includes('spanish')) return 'blue';

	return 'primary';
}

export type CoursePresentation = {
	icon: CourseIcon;
	iconClass: string;
	iconTextClass: string;
};

export function getCoursePresentation(name: string): CoursePresentation {
	const color = colorForCourse(name);
	return {
		icon: iconForCourse(name),
		iconClass: ICON_CLASSES[color] ?? ICON_CLASSES.primary!,
		iconTextClass: ICON_TEXT_CLASSES[color] ?? ICON_TEXT_CLASSES.primary!
	};
}
