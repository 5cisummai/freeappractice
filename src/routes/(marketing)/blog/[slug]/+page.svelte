<script lang="ts">
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import 'highlight.js/styles/rose-pine-dawn.min.css';
	import BlogRelatedLinks from '#lib/components/blog/blog-related-links.svelte';
	import type { PageData } from './$types';
	import { resolve } from '$app/paths';
	import { formatBlogDate } from '#lib/blog/format.js';
	import ArrowLeftIcon from '@tabler/icons-svelte/icons/arrow-left';

	let { data }: { data: PageData } = $props();
	const date = $derived(data.post.publishedAt ?? data.post.createdAt);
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
	<article class="mx-auto max-w-5xl px-5 pt-8 sm:px-8 sm:pt-12">
		<header class="mx-auto max-w-3xl">
			<div
				class="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 text-sm text-muted-foreground"
			>
				<a
					href={resolve('blog')}
					class="inline-flex items-center gap-2 rounded-sm transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
				>
					<ArrowLeftIcon class="size-4" aria-hidden="true" />All posts
				</a>
				<div class="flex flex-wrap items-center gap-2">
					<span class="font-medium text-foreground">{data.post.category}</span>
					<span aria-hidden="true">·</span>
					<time datetime={date}>{formatBlogDate(date)}</time>
				</div>
			</div>
			<h1
				class="mt-7 font-display text-3xl leading-[1.12] font-medium tracking-tight text-balance sm:mt-10 sm:text-4xl lg:text-5xl"
			>
				{data.post.title}
			</h1>
			<p class="mt-5 text-lg leading-relaxed text-pretty text-muted-foreground sm:text-xl">
				{data.post.excerpt}
			</p>
		</header>

		{#if data.post.coverImage}
			<img
				src={data.post.coverImage}
				alt=""
				fetchpriority="high"
				class="mt-8 aspect-video w-full rounded-2xl object-cover sm:mt-10 sm:aspect-[2.2/1]"
			/>
		{/if}

		<div class="mx-auto mt-8 max-w-2xl sm:mt-12">
			<div class="prose blog-article">
				{@html data.htmlContent}
			</div>
			<BlogRelatedLinks relatedPosts={data.relatedPosts} />
		</div>
	</article>
</EditorialPage>
