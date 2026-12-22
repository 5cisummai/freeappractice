<script lang="ts">
	import { resolve } from '$app/paths';
	import type { Attachment } from 'svelte/attachments';
	import { on } from 'svelte/events';
	import { Card } from '#lib/components/ui/card/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import type { Simulation } from '#lib/dickie/message-context.js';
	import Refresh from '@tabler/icons-svelte/icons/refresh';
	import Atom from '@tabler/icons-svelte/icons/atom';
	import ChartLine from '@tabler/icons-svelte/icons/chart-line';

	let { simulation }: { simulation: Simulation } = $props();
	let version = $state(0);
	let height = $state(340);
	let failed = $state(false);

	const connect: Attachment<HTMLIFrameElement> = (frame) => {
		let port: MessagePort | undefined;
		const stop = on(window, 'message', (event) => {
			if (
				port ||
				event.source !== frame.contentWindow ||
				event.origin !== 'null' ||
				event.data !== 'dickie-simulation-ready' ||
				!event.ports[0]
			)
				return;
			port = event.ports[0];
			port.onmessage = ({ data }) => {
				if (data === 'error') failed = true;
				if (typeof data === 'number' && Number.isFinite(data)) {
					height = Math.min(720, Math.max(160, Math.ceil(data)));
				}
			};
			port.postMessage(simulation.html);
		});
		// Start navigation only after registering the listener, including during hydration.
		frame.src = resolve('/dickie-sandbox');
		return () => {
			stop();
			port?.close();
		};
	};
</script>

<Card class="my-2 w-xl max-w-full gap-0 py-0">
	<div class="flex items-center gap-2 border-b px-3 py-2">
		{#if simulation.subject === 'physics'}
			<Atom class="size-4 shrink-0 text-muted-foreground" />
		{:else}
			<ChartLine class="size-4 shrink-0 text-muted-foreground" />
		{/if}
		<span class="min-w-0 flex-1 font-medium">{simulation.title}</span>
		<Button
			variant="ghost"
			size="sm"
			onclick={() => {
				failed = false;
				version++;
			}}
		>
			<Refresh class="size-4" /> Reset
		</Button>
	</div>
	{#if failed}
		<p role="alert" class="p-4 text-muted-foreground">
			The simulation couldn’t run. Try Reset or ask Dickie to rebuild it.
		</p>
	{:else}
		{#key version}
			<iframe
				{@attach connect}
				title={simulation.title}
				sandbox="allow-scripts"
				referrerpolicy="no-referrer"
				loading="lazy"
				class="block w-full border-0 bg-white"
				style:height={height + 'px'}
			></iframe>
		{/key}
	{/if}
</Card>
