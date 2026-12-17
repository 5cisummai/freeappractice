<script lang="ts">
	import { renderExamfigDiagram } from '#lib/diagrams/examfig.js';

	let {
		spec,
		class: className = ''
	}: {
		spec: Record<string, unknown>;
		class?: string;
	} = $props();

	const renderResult = $derived(
		spec.type === 'svg' &&
			typeof spec.svg === 'string' &&
			typeof spec.width === 'number' &&
			typeof spec.height === 'number'
			? { valid: true as const, svg: spec.svg, width: spec.width, height: spec.height }
			: renderExamfigDiagram(spec)
	);
	const imageSrc = $derived(
		renderResult.valid
			? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(renderResult.svg)}`
			: ''
	);
</script>

{#if renderResult.valid}
	<figure
		class={['overflow-x-auto rounded-lg border border-border/70 bg-background/70 p-3', className]}
		aria-label={spec.accessibleDescription as string}
	>
		<img
			src={imageSrc}
			alt={typeof spec.accessibleDescription === 'string' ? spec.accessibleDescription : ''}
			width={renderResult.width}
			height={renderResult.height}
			class="mx-auto h-auto max-w-full"
			decoding="async"
		/>
	</figure>
{/if}
