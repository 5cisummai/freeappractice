<script lang="ts">
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import CourseDirectory from '#lib/components/practice/course-directory.svelte';
	import BookOpenCheckIcon from '@tabler/icons-svelte/icons/book-filled';
	import ExternalLinkIcon from '@tabler/icons-svelte/icons/external-link-filled';
	import { getSubjectsBrowsePracticePages } from '#lib/catalog/practice-pages.js';

	const subjects = getSubjectsBrowsePracticePages();

	const officialResources = [
		{
			label: 'College Board: How to Practice for AP Exams',
			href: 'https://apstudents.collegeboard.org/ap-exams-what-to-know/practice-for-exams',
			description:
				'Use this as the official starting point for AP Classroom, course exam pages, released questions, and Bluebook test previews.'
		},
		{
			label: 'AP Courses and Exams on AP Central',
			href: 'https://apcentral.collegeboard.org/courses',
			description:
				'Open your course page and look for exam preparation materials, including course-specific exam information and past FRQs.'
		},
		{
			label: 'Practice on Bluebook',
			href: 'https://bluebook.collegeboard.org/students/prepare',
			description:
				'For digital AP Exams, Bluebook provides official test previews so you can practice the testing tools and format.'
		}
	] as const;

	const jsonLd = JSON.stringify({
		'@context': 'https://schema.org',
		'@type': 'CollectionPage',
		name: 'AP Practice Tests by Course and Unit',
		description:
			'Free AP practice tests for every unit of Bio, Calc AB/BC, APUSH, Chem, Lang, Psych and 20 more. Unlimited AP-style questions with explanations.',
		url: 'https://freeappractice.org/practice-tests',
		isAccessibleForFree: true,
		mainEntity: {
			'@type': 'ItemList',
			itemListElement: subjects.map((subject, index) => ({
				'@type': 'ListItem',
				position: index + 1,
				name: `${subject.course} Practice Test`,
				url: `https://freeappractice.org/practice/${subject.slug}`
			}))
		}
	});
	const jsonLdMarkup =
		'<script type="application/ld+json">' + jsonLd.replace(/</g, '\\u003c') + '</' + 'script>';
</script>

<svelte:head>
	<title>AP Practice Tests by Unit: Free MCQs for 26 Courses</title>
	<meta
		name="description"
		content="Free AP practice tests for every unit of Bio, Calc AB/BC, APUSH, Chem, Lang, Psych and 20 more. Unlimited AP-style questions with explanations."
	/>
	<meta name="robots" content="index, follow, max-snippet:-1, max-image-preview:large" />
	<link rel="canonical" href="https://freeappractice.org/practice-tests" />
	<meta property="og:type" content="website" />

	<meta property="og:url" content="https://freeappractice.org/practice-tests" />

	<meta property="og:title" content="AP Practice Tests by Unit: Free MCQs for 26 Courses" />

	<meta
		property="og:description"
		content="Free AP practice tests for every unit of Bio, Calc AB/BC, APUSH, Chem, Lang, Psych and 20 more. Unlimited AP-style questions with explanations."
	/>
	<meta property="og:image" content="https://freeappractice.org/logo.png" />
	<meta property="og:site_name" content="FreeAPPractice.org" />
	<meta name="twitter:card" content="summary_large_image" />

	<meta name="twitter:title" content="AP Practice Tests by Unit: Free MCQs for 26 Courses" />

	<meta
		name="twitter:description"
		content="Free AP practice tests for every unit of Bio, Calc AB/BC, APUSH, Chem, Lang, Psych and 20 more. Unlimited AP-style questions with explanations."
	/>
	<meta name="twitter:image" content="https://freeappractice.org/logo.png" />
	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html jsonLdMarkup}
</svelte:head>

<EditorialPage
	title="AP Practice Tests by Course and Unit"
	description="Build an untimed practice session with free AP-style questions and instant explanations. Choose a course or jump straight to a unit."
>
	<CourseDirectory />
	<div class="px-5 sm:px-8">
		<section
			class="mx-auto mt-16 max-w-3xl rounded-2xl border border-primary/20 bg-primary/5 p-6 sm:mt-20 sm:p-8"
		>
			<div class="flex gap-4">
				<BookOpenCheckIcon class="mt-1 size-6 shrink-0 text-primary" />
				<div class="space-y-3">
					<h2 class="text-xl font-semibold tracking-tight sm:text-2xl">
						What do we mean by “AP practice test”?
					</h2>
					<p class="text-sm leading-7 text-muted-foreground sm:text-base">
						Here, a practice test is a flexible session of AP-style multiple-choice questions. You
						can practice one unit, mix units, and keep going for as many questions as you want.
						These sessions are not timed, full-length simulated AP exams, so use the official
						resources below when you need to rehearse the complete exam experience.
					</p>
				</div>
			</div>
		</section>

		<article class="prose prose-neutral dark:prose-invert mx-auto mt-16 max-w-3xl sm:mt-20">
			<h2>Where to find full-length AP practice resources</h2>
			<p>
				For a full-length or closest-to-official AP exam rehearsal, start with College Board. The
				best resource depends on what you are trying to practice: the complete digital testing
				experience, released questions, or feedback through your teacher.
			</p>
			<ul>
				{#each officialResources as resource (resource.href)}
					<li>
						<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -->
						<a href={resource.href} target="_blank" rel="noopener noreferrer">
							{resource.label}
							<ExternalLinkIcon class="ml-1 inline size-3.5" aria-hidden="true" />
						</a>
						<span class="block text-sm text-muted-foreground">{resource.description}</span>
					</li>
				{/each}
			</ul>
			<p>
				A good study sequence is to use these course and unit sessions throughout the year, then
				take an official released or Bluebook practice assessment under realistic timing before exam
				day. That gives you both repeated skill practice and a more honest check of pacing and
				endurance.
			</p>
		</article>
	</div>
</EditorialPage>
