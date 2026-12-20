<script lang="ts">
	import PricingCards from '#lib/components/marketing/pricing-cards.svelte';
	import SectionIntro from '#lib/components/marketing/section-intro.svelte';
</script>

<section class="mx-auto w-full max-w-7xl space-y-10" aria-labelledby="pricing-section-heading">
	<SectionIntro id="pricing-section-heading">
		{#snippet title()}
			Free practice and tutoring.
		{/snippet}
		{#snippet description()}
			<p>Get help with every practice question for free.</p>
		{/snippet}
	</SectionIntro>

	<PricingCards />

	<p class="mx-auto max-w-2xl text-center text-sm leading-6 text-muted-foreground">
		Must be 13+ to use personalized features. No free trials or promotional pricing. Cancel anytime
		before your next renewal.
	</p>
</section>
