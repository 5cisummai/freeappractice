<script lang="ts">
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import Signature from '#lib/components/marketing/signature.svelte';
</script>

<svelte:head>
	<title>About | Free AP Practice</title>
	<meta
		name="description"
		content="About Free AP Practice: helping high school students plan AP classes, study over the summer, and prepare for exams with free practice."
	/>
	<link rel="canonical" href="https://freeappractice.org/about" />
	<meta property="og:type" content="website" />
	<meta property="og:url" content="https://freeappractice.org/about" />
	<meta property="og:title" content="About | Free AP Practice" />
	<meta
		property="og:description"
		content="About Free AP Practice: mission, approach, and core features."
	/>
	<meta property="og:image" content="https://freeappractice.org/logo.png" />
	<meta property="og:site_name" content="FreeAPPractice.org" />
	<meta property="og:locale" content="en_US" />
	<meta name="twitter:card" content="summary_large_image" />
	<meta name="twitter:url" content="https://freeappractice.org/about" />
	<meta name="twitter:title" content="About | Free AP Practice" />
	<meta
		name="twitter:description"
		content="About Free AP Practice: mission, approach, and core features."
	/>
	<meta name="twitter:image" content="https://freeappractice.org/logo.png" />
</svelte:head>

<EditorialPage
	title="A community built around free AP practice."
	description="I built Free AP Practice so every student can get ready for exams without stress, fees, or obstacles and with the least friction possible."
>
	<div class="mx-auto w-full max-w-6xl px-5 pt-12 sm:px-8 lg:pt-16">
		<section class="mx-auto max-w-3xl">
			<div class="flex flex-col justify-between gap-10 lg:py-2">
				<div
					class="space-y-6 text-base leading-8 text-muted-foreground sm:text-[1.05rem] sm:leading-8"
				>
					<p>
						<strong class="font-semibold text-foreground"
							>AP prep shouldn't cost hundreds of dollars.</strong
						>
						I started this as a personal project when I saw classmates not getting adequate support due
						to other learning platforms being paid and realized the real barrier wasn't motivation, it
						was access.
					</p>

					<p>
						My approach is about removing <strong class="font-semibold text-foreground">
							every unnecessary step.
						</strong>
						Pick a subject, start practicing, get instant feedback. No signup wall, no paywall, no friction
						between you and practice.
					</p>

					<p>
						I'm obsessive about the details: question quality, instant feedback, progress tracking,
						because I believe
						<strong class="font-semibold text-foreground"
							>the little things are what turn studying from a chore into momentum.</strong
						>
						That focus is how I want to earn students' trust.
					</p>
				</div>
				<div class="flex justify-end">
					<Signature text="Ajay Saravanan" />
				</div>
			</div>
		</section>
	</div>
</EditorialPage>
