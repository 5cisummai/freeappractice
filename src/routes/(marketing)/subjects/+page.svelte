<script lang="ts">
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import CourseDirectory from '#lib/components/practice/course-directory.svelte';
	import { updated } from '$app/state';
	import { onMount } from 'svelte';
	onMount(() => {
		void updated.check().then((isUpdated) => {
			if (isUpdated) window.location.reload();
		});
	});
</script>

<svelte:head>
	<title>AP Subjects | Free AP Practice</title>
	<meta
		name="description"
		content="Browse all supported AP subjects and jump straight to free practice questions for each course—20+ classes, unlimited MCQs, instant feedback, no signup."
	/>
	<link rel="canonical" href="https://freeappractice.org/subjects" />
	<meta property="og:type" content="website" />

	<meta property="og:url" content="https://freeappractice.org/subjects" />

	<meta property="og:title" content="AP Subjects | Free AP Practice" />

	<meta
		property="og:description"
		content="Browse all supported AP subjects and jump straight to free practice questions for each course."
	/>
	<meta property="og:image" content="https://freeappractice.org/logo.png" />
	<meta property="og:site_name" content="FreeAPPractice.org" />
	<meta name="twitter:card" content="summary_large_image" />

	<meta name="twitter:title" content="AP Subjects | Free AP Practice" />

	<meta
		name="twitter:description"
		content="Browse all supported AP subjects and jump straight to free practice questions for each course."
	/>
	<meta name="twitter:image" content="https://freeappractice.org/logo.png" />
</svelte:head>

<EditorialPage
	title="AP Subjects"
	description="Choose a course to practice across units, or open the unit list to focus on one topic. No signup required."
>
	<CourseDirectory />
</EditorialPage>
