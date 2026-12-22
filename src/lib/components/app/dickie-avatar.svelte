<script lang="ts" module>
	import type { AvatarDefinition } from 'open-bot-avatar';

	const ghost: AvatarDefinition = {
		version: 1,
		id: 'ghost',
		name: 'Dickie',
		body: {
			path: 'M22 48C22 32 34 22 49 22C64 22 76 32 76 46C80 44 88 45 88 52C88 58 82 60 77 59C75 62 73 66 76 70C79 74 86 78 87 82C88 85 86 87 83 87H32C25 87 21 81 22 74C21 68 22 63 23 61C16 62 11 59 11 53C11 47 17 45 22 48Z'
		},
		eyes: { x: 49, y: 46, spacing: 16, scale: 1.1 }
	};
</script>

<script lang="ts">
	import { mountAvatar, type AvatarOptions } from 'open-bot-avatar/dom';

	let {
		state = 'idle',
		class: className = ''
	}: { state?: AvatarOptions['state']; class?: string } = $props();

	function avatar(node: HTMLElement) {
		const mounted = mountAvatar(node, {
			definition: ghost,
			color: '#80afe1',
			eyeColor: '#213351',
			label: ''
		});
		$effect(() => mounted.update({ state }));
		return () => mounted.destroy();
	}
</script>

<div aria-hidden="true" class={className} {@attach avatar}></div>
