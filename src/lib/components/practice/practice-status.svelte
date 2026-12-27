<script lang="ts">
	import type { Snippet } from 'svelte';
	import QuestionShell from '#lib/components/questions/question-shell.svelte';
	import { Button } from '#lib/components/ui/button/index.js';

	let {
		header,
		extraShadow,
		title,
		message,
		warming = false,
		busy = false,
		retry
	}: {
		header?: Snippet;
		extraShadow?: boolean;
		title: string;
		message?: string;
		warming?: boolean;
		busy?: boolean;
		retry?: () => void;
	} = $props();

	function nextHour() {
		const time = new Date();
		time.setHours(time.getHours() + 1, 0, 0, 0);
		return time.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
	}
</script>

<QuestionShell label={title} controls={header} {extraShadow} {busy}>
	<div class="m-auto max-w-sm space-y-3 text-center" role={warming || busy ? 'status' : 'alert'}>
		<p class="text-lg font-medium">{title}</p>
		{#if warming}
			<p class="text-sm text-muted-foreground">
				We don’t have any questions available for this selection. More should be available by
				{nextHour()}. Try another unit in the meantime.
			</p>
		{:else if message}
			<p class="text-sm text-muted-foreground">{message}</p>
		{/if}
	</div>
	{#snippet footer()}
		<div class="flex min-h-8 justify-center">
			{#if retry}
				<Button onclick={retry} disabled={busy}>
					{busy ? 'Checking…' : warming ? 'Retry now' : 'Try again'}
				</Button>
			{/if}
		</div>
	{/snippet}
</QuestionShell>
