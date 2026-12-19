<script lang="ts">
	let { title, description }: { title: string; description: string } = $props();
	let revealed = $state(false);
	const id = $props.id();

	// Bottom-edge layers adapted from https://sv-animations.vercel.app/magic/docs/components/progressive-blur
	const levels = [0.5, 1, 2, 4, 8, 16, 32, 64];
	const layers = levels.map((radius, i) => {
		const start = i * (100 / levels.length);
		return {
			radius,
			mask: `linear-gradient(to bottom, transparent ${start}%, black ${start + 12.5}%, black ${start + 25}%, transparent ${start + 37.5}%)`
		};
	});
</script>

<button
	type="button"
	aria-label={title}
	aria-describedby={id}
	class="group absolute inset-0 z-10 flex w-full flex-col justify-end overflow-hidden rounded-2xl p-5 text-left text-foreground outline-offset-[-4px] focus-visible:outline-2 sm:p-7"
	onclick={() => (revealed = !revealed)}
	onblur={() => (revealed = false)}
	onpointerleave={(event) => {
		if (event.pointerType === 'mouse') revealed = false;
	}}
>
	{#each layers as layer (layer.radius)}
		<span
			aria-hidden="true"
			class="pointer-events-none absolute inset-x-0 bottom-0 h-4/5 group-hover:visible group-hover:opacity-100 group-focus-visible:visible group-focus-visible:opacity-100 motion-safe:transition-[visibility,opacity] motion-safe:duration-300 {revealed
				? ''
				: 'invisible opacity-0'}"
			style:backdrop-filter={`blur(${layer.radius}px)`}
			style:mask-image={layer.mask}
		></span>
	{/each}
	<span
		aria-hidden="true"
		class="absolute inset-0 bg-background/50 [mask-image:linear-gradient(to_bottom,transparent_15%,black_80%)] group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity motion-safe:duration-300 {revealed
			? ''
			: 'opacity-0'}"
	></span>
	<span
		aria-hidden="true"
		class="absolute inset-0 bg-linear-to-b from-transparent from-25% to-black/10 group-hover:opacity-100 group-focus-visible:opacity-100 motion-safe:transition-opacity motion-safe:duration-300 {revealed
			? ''
			: 'opacity-0'}"
	></span>
	<span
		class="relative max-w-md group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100 motion-safe:transition-[opacity,translate] motion-safe:duration-300 {revealed
			? ''
			: 'translate-y-2 opacity-0'}"
	>
		<span class="block text-xl font-semibold tracking-tight sm:text-2xl">{title}</span>
		<span {id} class="mt-2 block text-sm leading-relaxed text-pretty sm:text-base"
			>{description}</span
		>
	</span>
</button>
