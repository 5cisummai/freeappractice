<script lang="ts">
	import ApArtHistoryPracticeShell from '#lib/components/ap-art-history/ap-art-history-practice-shell.svelte';
	import PracticeRunner from '#lib/components/practice/practice-shell.svelte';
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import HomeSectionDivider from '#lib/components/marketing/home-section-divider.svelte';
	import PracticeHubNav from '#lib/components/practice/practice-hub-nav.svelte';
	import SampleQuestions from '#lib/components/practice/sample-questions.svelte';
	import PublicShell from '#lib/components/layout/public-shell.svelte';
	import * as Accordion from '#lib/components/ui/accordion/index.js';
	import * as Breadcrumb from '#lib/components/ui/breadcrumb/index.js';
	import type { PracticePage } from '#lib/catalog/practice-pages.js';
	import { buildPracticeBreadcrumbs, buildPracticePageMeta } from '#lib/seo/practice-page-meta.js';
	import type { SeoSampleQuestion } from '#lib/seo/sample-questions.js';

	function getInitialSelection(practicePage: PracticePage) {
		return {
			selectedCourse: practicePage.course,
			selectedUnit: practicePage.type === 'unit' && practicePage.unit ? practicePage.unit : ''
		};
	}

	let {
		page: practicePage,
		sampleQuestions = [],
		assistantFeaturesEnabled = true
	}: {
		page: PracticePage;
		sampleQuestions?: SeoSampleQuestion[];
		assistantFeaturesEnabled?: boolean;
	} = $props();

	const crumbs = $derived(buildPracticeBreadcrumbs(practicePage));
	const heading = $derived(buildPracticePageMeta(practicePage).h1);
	const initial = $derived(getInitialSelection(practicePage));

	function linkRel(kind: (typeof practicePage.links)[number]['kind']): string | undefined {
		if (kind === 'external' || kind === 'college-board') {
			return 'noopener noreferrer';
		}
		return undefined;
	}

	function linkTarget(
		href: string,
		kind: (typeof practicePage.links)[number]['kind']
	): string | undefined {
		if (kind === 'internal' || kind === 'practice' || !href.startsWith('http')) {
			return undefined;
		}
		return '_blank';
	}
</script>

<PublicShell>
	<EditorialPage>
		<div class="mx-auto w-full max-w-7xl px-4 py-8 sm:px-8 lg:py-10">
			<section class="mx-auto mb-8 max-w-5xl space-y-5">
				<Breadcrumb.Root aria-label="Breadcrumb">
					<Breadcrumb.List class="justify-center text-xs sm:text-sm">
						{#each crumbs as crumb, index (crumb.label)}
							<Breadcrumb.Item>
								{#if crumb.href}
									<Breadcrumb.Link href={crumb.href}>{crumb.label}</Breadcrumb.Link>
								{:else}
									<Breadcrumb.Page>{crumb.label}</Breadcrumb.Page>
								{/if}
							</Breadcrumb.Item>

							{#if index < crumbs.length - 1}
								<Breadcrumb.Separator />
							{/if}
						{/each}
					</Breadcrumb.List>
				</Breadcrumb.Root>

				<div class="text-center">
					<h1
						class="font-display text-3xl leading-[1.15] font-medium tracking-tight text-balance sm:text-4xl lg:text-5xl"
					>
						{heading}
					</h1>
				</div>
			</section>

			{#if practicePage.slug === 'ap-art-history' || practicePage.layout?.practiceShell !== 'hidden'}
				<section
					class="px-2 py-4 sm:px-8 sm:py-10 lg:px-16"
					aria-label="Practice"
				>
					{#if practicePage.slug === 'ap-art-history'}
						<ApArtHistoryPracticeShell presentation="hero" />
					{:else}
						{#key `${practicePage.course}:${practicePage.type}:${practicePage.unit ?? ''}`}
							<PracticeRunner
								{initial}
								presentation="hero-card"
								cardShadow={false}
								capabilities={{ tutorMode: assistantFeaturesEnabled ? 'free' : 'hidden' }}
								quiz={{ persistHistory: false }}
							/>
						{/key}
					{/if}
				</section>
			{/if}
		</div>
		<HomeSectionDivider />
		<div class="mx-auto max-w-5xl px-5 pt-10 sm:px-8 sm:pt-14">
			<PracticeHubNav page={practicePage} />

			<section class="mx-auto max-w-3xl">
				<article class="prose prose-neutral dark:prose-invert mt-10 max-w-none space-y-4">
					{#each practicePage.article.paragraphs as paragraph, index (index)}
						<p class="text-base leading-8 text-muted-foreground">{paragraph}</p>
					{/each}
				</article>

				<SampleQuestions questions={sampleQuestions} />

				{#if practicePage.faq.length > 0}
					<section class="mt-12 space-y-4" aria-labelledby="practice-faq-heading">
						<h2
							id="practice-faq-heading"
							class="font-display text-2xl font-medium tracking-tight sm:text-3xl"
						>
							Frequently asked questions
						</h2>

						<Accordion.Root
							type="single"
							class="rounded-xl border border-border/70 bg-card px-4 transition-shadow duration-300 hover:shadow-sm"
						>
							{#each practicePage.faq as item (item.id)}
								<Accordion.Item value={item.id}>
									<Accordion.Trigger level={3}>{item.question}</Accordion.Trigger>
									<Accordion.Content>
										<p>{item.answer}</p>
									</Accordion.Content>
								</Accordion.Item>
							{/each}
						</Accordion.Root>
					</section>
				{/if}

				{#if practicePage.links.length > 0}
					<div class="mt-8 border-t border-border/70 pt-6">
						<h2 class="mb-4 font-display text-2xl font-medium tracking-tight">Helpful resources</h2>
						<ul class="space-y-2">
							{#each practicePage.links as link (link.href)}
								<li>
									<!-- Catalog links are validated internal paths or explicit external URLs. -->
									<!-- eslint-disable svelte/no-navigation-without-resolve -->
									<a
										href={link.href}
										class="text-sm text-primary underline-offset-4 hover:underline"
										target={linkTarget(link.href, link.kind)}
										rel={linkRel(link.kind)}
									>
										{link.label}
									</a>
									<!-- eslint-enable svelte/no-navigation-without-resolve -->
								</li>
							{/each}
						</ul>
					</div>
				{/if}
			</section>
		</div>
	</EditorialPage>
</PublicShell>
