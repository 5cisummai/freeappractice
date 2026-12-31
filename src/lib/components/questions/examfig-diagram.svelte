<script lang="ts">
	import { renderExamfigDiagram } from '#lib/diagrams/examfig.js';
	import MaximizeIcon from '@tabler/icons-svelte/icons/maximize';
	import CopyIcon from '@tabler/icons-svelte/icons/copy';
	import DownloadIcon from '@tabler/icons-svelte/icons/download';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import { toast } from 'svelte-sonner';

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
	let expanded = $state(false);

	async function copySvg() {
		if (!renderResult.valid) return;
		try {
			await navigator.clipboard.writeText(renderResult.svg);
			toast.success('SVG copied.');
		} catch {
			toast.error('Could not copy the SVG.');
		}
	}
</script>

{#snippet toolbar(showExpand: boolean)}
	<div
		class="flex items-center justify-between gap-2 border-b border-border/60 px-4 py-2.5 font-sans"
	>
		<span class="text-sm font-medium text-muted-foreground">Diagram</span>
		<div class="flex items-center gap-1">
			{#if showExpand}
				<Button
					variant="ghost"
					size="icon-sm"
					aria-label="Expand diagram"
					title="Expand"
					onclick={() => (expanded = true)}
				>
					<MaximizeIcon />
				</Button>
			{/if}
			<Button
				variant="ghost"
				size="icon-sm"
				aria-label="Copy SVG source"
				title="Copy SVG"
				onclick={copySvg}
			>
				<CopyIcon />
			</Button>
			<Button
				variant="ghost"
				size="icon-sm"
				href={imageSrc}
				download="diagram.svg"
				aria-label="Download SVG"
				title="Download SVG"
			>
				<DownloadIcon />
			</Button>
		</div>
	</div>
{/snippet}

{#if renderResult.valid}
	<figure
		class={[
			'overflow-hidden rounded-xl bg-card text-card-foreground shadow-xs ring-1 ring-foreground/10',
			className
		]}
	>
		{@render toolbar(true)}
		<div class="overflow-auto p-3">
			<img
				src={imageSrc}
				alt={typeof spec.accessibleDescription === 'string' ? spec.accessibleDescription : ''}
				width={renderResult.width}
				height={renderResult.height}
				class="mx-auto h-auto max-w-full"
				decoding="async"
			/>
		</div>
	</figure>
	<Dialog.Root bind:open={expanded}>
		<Dialog.Content
			class="max-h-[85vh] gap-0 overflow-hidden p-0 sm:max-w-5xl"
			showCloseButton={false}
		>
			<Dialog.Title class="sr-only">Expanded diagram</Dialog.Title>
			<Dialog.Description class="sr-only">
				{typeof spec.accessibleDescription === 'string'
					? spec.accessibleDescription
					: 'Question diagram'}
			</Dialog.Description>
			<div class="flex items-center border-b border-border/60 pr-2">
				<div class="min-w-0 flex-1 [&>div]:border-0">{@render toolbar(false)}</div>
				<Dialog.Close
					class="inline-flex size-8 items-center justify-center rounded-md text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
				>
					<span class="sr-only">Close expanded diagram</span><span aria-hidden="true">✕</span>
				</Dialog.Close>
			</div>
			<div class="overflow-auto p-4">
				<img
					src={imageSrc}
					alt={typeof spec.accessibleDescription === 'string' ? spec.accessibleDescription : ''}
					width={renderResult.width}
					height={renderResult.height}
					class="mx-auto h-auto max-w-full"
					decoding="async"
				/>
			</div>
		</Dialog.Content>
	</Dialog.Root>
{/if}
