<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { onMount } from 'svelte';

	// Preserve bookmarked settings sections (including legacy #super and #pip → dickie).
	onMount(() => {
		const raw = window.location.hash.slice(1) || 'practice';
		const section = raw === 'super' || raw === 'tutor-memory' || raw === 'pip' ? 'dickie' : raw;
		void goto(resolve(`app?settings=${encodeURIComponent(section)}`), { replace: true });
	});
</script>
