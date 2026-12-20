<script lang="ts">
	import '@fontsource/caveat/latin-700.css';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';
	import { authClient } from '#lib/auth/client.js';
	import { captureLandingPageViewed } from '#lib/client/activation-analytics.js';
	import PracticeRunner from '#lib/components/practice/practice-shell.svelte';
	import * as Accordion from '#lib/components/ui/accordion/index.js';
	import AspiringStudentsSection from '#lib/components/marketing/aspiring-students-section.svelte';
	import BottomCtaSection from '#lib/components/marketing/bottom-cta-section.svelte';
	import HomeSectionDivider from '#lib/components/marketing/home-section-divider.svelte';
	import UnlimitedSection from '#lib/components/marketing/unlimited-section.svelte';
	import PipSection from '#lib/components/marketing/pip-section.svelte';
	import PricingSection from '#lib/components/marketing/pricing-section.svelte';
	import SubjectIconStack from '#lib/components/marketing/subject-icon-stack.svelte';
	import PublicShell from '#lib/components/layout/public-shell.svelte';

	let { data } = $props();

	type HomeFaqItem = { id: string; question: string; answer: string };

	const homeFaqItems = $derived.by((): HomeFaqItem[] => {
		const items: HomeFaqItem[] = [
			{
				id: 'what-is-this-website',
				question: 'What is this website?',
				answer:
					'Free AP Practice is the fastest way to practice AP online: pick a subject, click Practice, and start answering questions in 2 clicks—no signup, free, with instant AI feedback across 20+ subjects.'
			},
			{
				id: 'how-does-it-work',
				question: 'How does it work?',
				answer:
					'Select an AP class from the dropdown and click Practice. You get an exam-style multiple-choice question with four options (A–D). After you answer, you get immediate feedback and a detailed explanation.'
			},
			{
				id: 'which-subjects-supported',
				question: 'Which AP subjects are covered?',
				answer:
					'We cover 20+ AP subjects including Sciences (Biology, Chemistry, Physics 1, Physics 2, Physics C: Mechanics, Physics C: Electricity and Magnetism), Mathematics (Calculus AB/BC, Statistics, Precalculus), Computer Science (A and Principles), English (Language and Literature), History (US, World, European), Social Sciences (Psychology, Human Geography, Government), and Economics (Macro and Micro).'
			},
			{
				id: 'how-accurate',
				question: 'How accurate are the practice questions?',
				answer:
					'Questions are written to match AP exam style and difficulty so you can practice the format you will see in class and on the exam. They are for practice and feedback, not a replacement for official College Board materials.'
			},
			{
				id: 'keep-up-with-class',
				question: 'How can I use this to keep up with my AP classes?',
				answer:
					'Practice questions from the unit you are learning in class. Review the explanations for anything you miss, then revisit earlier units regularly to keep them fresh.'
			},
			{
				id: 'prepare-for-exams',
				question: 'How can I use this to prepare for AP exams?',
				answer:
					'Practice across the units covered in your course, review the explanations for questions you miss, and revisit those topics as your exam approaches.'
			},
			{
				id: 'what-does-super-include',
				question: 'What does Super include?',
				answer: data.superFreeBetaEnabled
					? 'During the free beta, you can claim Super for Pip, Tutor memory, and saved study plans. MCQ and FRQ tutoring stays free for everyone.'
					: 'Super includes Pip, Tutor memory, and saved study plans. AP practice and question tutoring remain free without a Super subscription.'
			}
		];
		if (!data.superFreeBetaEnabled) {
			items.push({
				id: 'how-much-does-super-cost',
				question: 'How much does Super cost?',
				answer:
					'Super costs $9 per month or $79 per year, plus applicable tax. It renews automatically until canceled, and free AP practice is still available without a subscription.'
			});
		}
		return items;
	});
	const homeFaqJsonLd = $derived(
		JSON.stringify({
			'@context': 'https://schema.org',
			'@type': 'FAQPage',
			mainEntity: homeFaqItems.map((item) => ({
				'@type': 'Question',
				name: item.question,
				acceptedAnswer: { '@type': 'Answer', text: item.answer }
			}))
		})
	);

	const homeFaqJsonLdMarkup = $derived(
		'<script type="application/ld+json">' + homeFaqJsonLd + '</' + 'script>'
	);

	let showPracticeHint = $state(false);

	onMount(() => {
		const timer = setTimeout(() => {
			showPracticeHint = true;
		}, 3000);
		return () => clearTimeout(timer);
	});

	onMount(() => {
		captureLandingPageViewed();
		void authClient
			.getSession()
			.then(({ data }) => {
				if (data?.session) {
					void goto(resolve('app'), { replace: true });
				}
			})
			.catch(() => {
				// A failed session lookup leaves the public homepage in place.
			});
	});
</script>

<svelte:head>
	<title>Free AP Practice Tests & Questions | No Signup</title>

	<meta name="title" content="Free AP Practice Tests & Questions | No Signup" />

	<meta
		name="description"
		content="Free AP practice questions for 26 AP courses, sorted by unit. Unlimited MCQs with instant explanations. No signup, no paywall. Start in 2 clicks."
	/>
	<meta
		name="keywords"
		content="fastest AP practice, AP practice no signup, instant AP questions, 2 click AP practice, free AP practice questions, unlimited AP questions, AP exam prep, no account AP study, AP practice online, free AP questions"
	/>
	<meta name="author" content="FreeAPPractice.org" />
	<meta
		name="robots"
		content="index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1"
	/>
	<meta name="googlebot" content="index, follow" />
	<meta name="language" content="English" />
	<meta name="revisit-after" content="7 days" />
	<meta name="distribution" content="global" />
	<meta name="rating" content="general" />
	<meta name="geo.region" content="US" />
	<meta name="geo.placename" content="United States" />
	<meta name="format-detection" content="telephone=no" />
	<link rel="canonical" href="https://freeappractice.org/" />

	<meta property="og:type" content="website" />

	<meta property="og:url" content="https://freeappractice.org/" />

	<meta property="og:title" content="Free AP Practice Tests & Questions | No Signup" />

	<meta
		property="og:description"
		content="The fastest way to practice AP online: pick a subject, start practicing, get instant feedback. Free, unlimited, no signup across 20+ subjects."
	/>
	<meta property="og:image" content="https://freeappractice.org/logo.png" />
	<meta property="og:image:width" content="500" />
	<meta property="og:image:height" content="500" />
	<meta
		property="og:image:alt"
		content="FreeAPPractice.org – fastest free AP practice, 2 clicks to start"
	/>
	<meta property="og:site_name" content="FreeAPPractice.org" />
	<meta property="og:locale" content="en_US" />

	<meta name="twitter:card" content="summary_large_image" />

	<meta name="twitter:url" content="https://freeappractice.org/" />

	<meta name="twitter:title" content="Free AP Practice Tests & Questions | No Signup" />

	<meta
		name="twitter:description"
		content="Fastest free AP practice online: pick a subject, start practicing, get instant feedback. Unlimited questions across 20+ subjects."
	/>

	<meta name="twitter:image" content="https://freeappractice.org/logo.png" />

	<meta
		name="twitter:image:alt"
		content="FreeAPPractice.org – fastest free AP practice, 2 clicks to start"
	/>
	<meta name="twitter:creator" content="@freeappractice" />
	<meta name="twitter:site" content="@freeappractice" />
	<meta name="adsense-client" content="ca-pub-9609730506370011" />

	<script type="application/ld+json">
		{
			"@context": "https://schema.org",
			"@type": "WebApplication",
			"name": "Free AP Practice",
			"alternateName": "Free AP Practice",
			"url": "https://freeappractice.org",
			"description": "The fastest free AP practice online—start in 2 clicks with no signup. Unlimited AP-style practice questions and instant feedback across 20+ subjects.",
			"logo": "https://freeappractice.org/logo.png",
			"image": "https://freeappractice.org/logo.png",
			"applicationCategory": "EducationalApplication",
			"offers": {
				"@type": "Offer",
				"price": "0",
				"priceCurrency": "USD",
				"availability": "https://schema.org/InStock"
			},
			"browserRequirements": "Requires JavaScript",
			"operatingSystem": "Any",
			"softwareVersion": "1.10.13",
			"datePublished": "2025-12-12",
			"dateModified": "2026-12-17",
			"inLanguage": "en-US",
			"isAccessibleForFree": true,
			"educationalUse": [
				"Test Preparation",
				"Self Study",
				"Exam Review",
				"Course Planning",
				"Classroom Support"
			],
			"educationalLevel": "High School",
			"learningResourceType": "Practice Quiz",
			"audience": {
				"@type": "EducationalAudience",
				"educationalRole": "student"
			},
			"creator": {
				"@type": "Person",
				"name": "Ajay Saravanan"
			},
			"publisher": {
				"@type": "Organization",
				"name": "FreeAPPractice.org",
				"logo": {
					"@type": "ImageObject",
					"url": "https://freeappractice.org/logo.png"
				}
			},
			"featureList": [
				"Practice in 2 Clicks",
				"No Registration Required",
				"Fastest Path to AP Questions",
				"Unlimited Practice Questions",
				"Instant AI Feedback",
				"20+ AP Subjects Coverage",
				"Detailed Explanations",
				"100% Free"
			],
			"about": {
				"@type": "Thing",
				"name": "AP® Exams",
				"description": "Advanced Placement® Examinations"
			}
		}
	</script>

	<script type="application/ld+json">
		{
			"@context": "https://schema.org",
			"@type": "WebSite",
			"name": "Free AP Practice",
			"url": "https://freeappractice.org/"
		}
	</script>

	<!-- eslint-disable-next-line svelte/no-at-html-tags -->
	{@html homeFaqJsonLdMarkup}

	<script type="application/ld+json">
		{
			"@context": "https://schema.org",
			"@type": "Organization",
			"name": "Free AP Practice",
			"url": "https://freeappractice.org",
			"logo": "https://freeappractice.org/logo.png",
			"description": "Free AP-style practice questions for students",
			"founder": {
				"@type": "Person",
				"name": "Ajay Saravanan"
			},
			"foundingDate": "2025-12-12",
			"sameAs": [
				"https://www.instagram.com/freeappractice",
				"https://www.youtube.com/channel/UC8RyXwmKWUI7XLHCcEL16JA",
				"https://github.com/5cisummai/freeappractice"
			],
			"contactPoint": {
				"@type": "ContactPoint",
				"email": "support@freeappractice.org",
				"contactType": "Customer Support"
			}
		}
	</script>

	<script type="application/ld+json">
		{
			"@context": "https://schema.org",
			"@type": "Course",
			"name": "AP Exam Preparation",
			"description": "Keep up with AP classes from the first weeks of school with practice questions for 20+ Advanced Placement subjects",
			"provider": {
				"@type": "Organization",
				"name": "Free AP Practice",
				"url": "https://freeappractice.org"
			},
			"educationalLevel": "High School",
			"coursePrerequisites": "None",
			"isAccessibleForFree": true,
			"hasCourseInstance": {
				"@type": "CourseInstance",
				"courseMode": "online",
				"courseWorkload": "PT10H"
			}
		}
	</script>
</svelte:head>

<PublicShell>
	<main id="main-content" class="flex-1">
		<section id="hero" class="relative" aria-labelledby="hero-heading">
			<div
				class="pointer-events-none absolute inset-x-[3px] inset-y-0 mx-auto max-w-7xl border-x border-border/40 [mask-image:linear-gradient(to_bottom,transparent,black_35%)]"
				aria-hidden="true"
			></div>
			<div class="px-5 pt-12 pb-10 sm:px-8 lg:pt-16">
				<h1
					id="hero-heading"
					class="mx-auto max-w-4xl text-center font-display text-4xl leading-[1.15] font-medium tracking-tight text-balance sm:text-5xl"
				>
					AP Practice Has Never Been This Easy
				</h1>

				<p
					class="mx-auto mt-6 max-w-md text-center text-base leading-7 text-muted-foreground sm:text-lg sm:leading-8"
				>
					Free practice questions and instant explanations for
					<span class="whitespace-nowrap"><SubjectIconStack /> 26 AP subjects.</span>
				</p>

				<div
					id="practice"
					data-show-hint={showPracticeHint}
					class="mx-auto mt-10 max-w-7xl scroll-mt-20 rounded-2xl bg-muted bg-[url('/hero-bg.webp')] bg-cover bg-center px-3 py-5 sm:mt-12 sm:px-10 sm:py-10 lg:aspect-[16/10] lg:min-h-min lg:px-20 lg:py-14 dark:bg-[url('/hero-bg-dark.webp')]"
				>
					<PracticeRunner
						initial={{
							selectedCourse: 'AP World History',
							selectedUnit: 'Unit 1: The Global Tapestry'
						}}
						capabilities={{ tutorMode: data.assistantFeaturesEnabled ? 'free' : 'hidden' }}
						quiz={{ persistHistory: false }}
						presentation="hero-card"
					/>
				</div>
			</div>
		</section>

		<div class="relative">
			<div
				class="pointer-events-none absolute inset-x-[3px] inset-y-0 mx-auto max-w-7xl border-x border-border/40"
				aria-hidden="true"
			></div>
			<div class="border-t border-border/40">
				<div class="mx-auto max-w-7xl px-5 py-4 sm:px-8 lg:px-10">
					<ul
						aria-label="What to expect from AP practice"
						class="flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-sm text-muted-foreground"
					>
						{#each ['Used by 700+ students', 'Start without signing up'] as fact (fact)}
							<li class="flex items-center gap-2">
								<span aria-hidden="true" class="size-1.5 rounded-full bg-primary"></span>
								{fact}
							</li>
						{/each}
					</ul>
				</div>
			</div>
			<div>
				<HomeSectionDivider />
				<UnlimitedSection showTutor={data.assistantFeaturesEnabled} />
			</div>
			{#if data.assistantFeaturesEnabled}
				<div>
					<HomeSectionDivider />
					<div class="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
						<PipSection />
					</div>
				</div>
			{/if}
			<div>
				<HomeSectionDivider />
				<div class="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
					<AspiringStudentsSection />
				</div>
			</div>

			{#if !data.superFreeBetaEnabled}
				<div>
					<HomeSectionDivider />
					<div class="mx-auto w-full max-w-7xl px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
						<PricingSection />
					</div>
				</div>
			{/if}

			<div>
				<HomeSectionDivider />
				<section class="mx-auto w-full max-w-7xl space-y-4 px-5 py-20 sm:px-8 lg:px-10 lg:py-24">
					<div class="space-y-1">
						<h2 class="text-2xl font-semibold tracking-tight">FAQ</h2>
					</div>

					<Accordion.Root
						type="single"
						class="rounded-xl border border-border/70 bg-card px-4 transition-shadow duration-300 hover:shadow-sm"
					>
						{#each homeFaqItems as item (item.id)}
							<Accordion.Item value={item.id}>
								<Accordion.Trigger level={3}>{item.question}</Accordion.Trigger>
								<Accordion.Content>
									<p>{item.answer}</p>
								</Accordion.Content>
							</Accordion.Item>
						{/each}
					</Accordion.Root>
				</section>
			</div>

			<div>
				<HomeSectionDivider />
				<div
					class="relative isolate mx-auto w-full max-w-7xl bg-[url('/signup-bg.webp')] bg-size-[100%_100%] bg-center bg-no-repeat px-5 py-20 sm:px-8 lg:px-10 lg:py-24 dark:bg-slate-950/80 dark:bg-blend-multiply"
				>
					<BottomCtaSection />
				</div>
			</div>
		</div>
	</main>
</PublicShell>
