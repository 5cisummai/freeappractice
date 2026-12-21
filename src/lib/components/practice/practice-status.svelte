<script lang="ts">
	import type { Snippet } from 'svelte';
	import QuestionShell from '#lib/components/questions/question-shell.svelte';
	import { Button } from '#lib/components/ui/button/index.js';

	let {
		header,
		extraShadow,
		title,
		message,
		waitSeconds,
		busy = false,
		retry
	}: {
		header?: Snippet;
		extraShadow?: boolean;
		title: string;
		message?: string;
		waitSeconds?: number;
		busy?: boolean;
		retry?: () => void;
	} = $props();

	const warming = $derived(waitSeconds != null);
</script>

<QuestionShell label={title} controls={header} {extraShadow} {busy}>
	<div class="m-auto max-w-sm space-y-3 text-center" role={warming || busy ? 'status' : 'alert'}>
		<p class="text-lg font-medium">{title}</p>
		{#if message}
			<p class="text-sm text-muted-foreground">{message}</p>
		{/if}
		{#if warming}
			<p class="text-xs text-muted-foreground">Typical wait about {waitSeconds}s</p>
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
