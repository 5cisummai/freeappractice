<script lang="ts">
	import EditorialPage from '#lib/components/marketing/editorial-page.svelte';
	import PricingCards from '#lib/components/marketing/pricing-cards.svelte';

	const description =
		'Compare free AP practice with Supporter, which adds personalized lessons and monthly AI credits for Dickie.';
</script>

<svelte:head>
	<title>Pricing | Free AP Practice</title>
	<meta name="description" content={description} />
	<link rel="canonical" href="https://freeappractice.org/pricing" />
	<meta property="og:title" content="Pricing | Free AP Practice" />
	<meta property="og:description" content={description} />
	<meta property="og:url" content="https://freeappractice.org/pricing" />
</svelte:head>

<EditorialPage title="Pricing" {description}>
	<div class="px-5 pt-10 sm:px-8 lg:pt-12">
		<PricingCards />
	</div>
</EditorialPage>
