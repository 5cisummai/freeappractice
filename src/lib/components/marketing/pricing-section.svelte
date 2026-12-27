<script lang="ts">
	import PricingCards from './pricing-cards.svelte';
	import SectionIntro from './section-intro.svelte';
</script>

<section
	id="pricing"
	aria-labelledby="pricing-heading"
	class="mx-auto max-w-7xl scroll-mt-24 px-5 py-20 sm:px-8 lg:px-10 lg:py-24"
>
	<SectionIntro id="pricing-heading">
		{#snippet title()}Pricing{/snippet}
		{#snippet description()}
			Practice for free, or add Supporter for lessons built around your AP classes.
		{/snippet}
	</SectionIntro>
	<div class="mt-8">
		<PricingCards />
	</div>
</section>
