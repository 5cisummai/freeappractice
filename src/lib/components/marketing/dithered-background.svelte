<script lang="ts">
	import { ImageDithering } from '@devmischief/shaders-svelte';
	import { mode } from 'mode-watcher';

	let { image }: { image: string } = $props();
	const dark = $derived(mode.current === 'dark');
</script>

<div aria-hidden="true" class="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
	<svelte:boundary>
		<ImageDithering
			{image}
			height="100%"
			colorBack={dark ? '#82aaff' : '#155dfc'}
			colorFront={dark ? '#172748' : '#e4edff'}
			colorHighlight={dark ? '#121315' : '#fcfcfd'}
			type="8x8"
			size={1.5}
			colorSteps={3}
			minPixelRatio={1}
		/>
		{#snippet failed()}
			<!-- The parent background supplies the fallback without WebGL. -->
		{/snippet}
	</svelte:boundary>
</div>
