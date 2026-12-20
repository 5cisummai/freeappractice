<script lang="ts">
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import 'highlight.js/styles/rose-pine-dawn.min.css';
	import PublicPageHero from '#lib/components/marketing/public-page-hero.svelte';
	import BlogRelatedLinks from '#lib/components/blog/blog-related-links.svelte';
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { formatBlogDate } from '#lib/blog/format.js';
	import ArrowLeftIcon from '@tabler/icons-svelte/icons/arrow-left';

	let { data }: { data: PageData } = $props();
</script>

<svelte:head>
	<title>{data.post.title} | Free AP Practice Blog</title>
	<meta name="description" content={data.post.excerpt} />
	<link rel="canonical" href={`https://freeappractice.org/blog/${data.post.slug}`} />
	<meta property="og:url" content={`https://freeappractice.org/blog/${data.post.slug}`} />
	{#if data.post.coverImage}
		<meta property="og:image" content={data.post.coverImage} />
	{:else}
		<meta property="og:image" content="https://freeappractice.org/logo.png" />
	{/if}
	<meta property="og:title" content={data.post.title} />
	<meta property="og:description" content={data.post.excerpt} />
	<meta property="og:type" content="article" />
	<meta property="og:site_name" content="FreeAPPractice.org" />
	<meta property="og:locale" content="en_US" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:url" content={`https://freeappractice.org/blog/${data.post.slug}`} />
	<meta name="twitter:title" content={data.post.title} />

	<meta name="twitter:description" content={data.post.excerpt} />

	<meta
		name="twitter:image"
		content={data.post.coverImage ? data.post.coverImage : 'https://freeappractice.org/logo.png'}
	/>
</svelte:head>

<EditorialPage>
	<div class="mx-auto w-full max-w-3xl px-5 pt-10 sm:px-8 lg:pt-12">
		<article class="w-full min-w-0">
			<Button variant="ghost" href={resolve('blog')} class="mb-10 border-b border-border/60 pb-8"
				><ArrowLeftIcon class="size-4" />All posts</Button
			>

			{#if data.post.coverImage}
				<img
					src={data.post.coverImage}
					alt={data.post.title}
					class="mb-8 h-64 w-full rounded-2xl object-cover sm:h-80"
				/>
			{/if}

			<PublicPageHero
				align="start"
				class="mb-10 border-b border-border/60 pb-8"
				title={data.post.title}
				description={data.post.excerpt}
				meta={formatBlogDate(data.post.publishedAt ?? data.post.createdAt)}
			/>

			<!-- Text is pre sanitized from the server and only the article is in the serif font because it look better I guess -->
			<div class="prose [&_h2]:font-display [&_h2]:font-medium">
				<!-- eslint-disable-next-line svelte/no-at-html-tags -->
				{@html data.htmlContent}
			</div>

			<BlogRelatedLinks relatedPosts={data.relatedPosts} />

			<div class="mt-8 border-t border-border/70 pt-8">
				<a
					href={resolve('blog')}
					class="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
				>
					<svg
						xmlns="http://www.w3.org/2000/svg"
						class="h-4 w-4"
						viewBox="0 0 24 24"
						fill="none"
						stroke="currentColor"
						stroke-width="2"
						stroke-linecap="round"
						stroke-linejoin="round"
						aria-hidden="true"><path d="m15 18-6-6 6-6"></path></svg
					>

					Back to Blog
				</a>
			</div>
		</article>
	</div>
</EditorialPage>
