<script lang="ts">
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { Button } from '#lib/components/ui/button/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import * as Card from '#lib/components/ui/card/index.js';
	let code = $state('');
</script>

<Card.Root
	class="relative order-first justify-center gap-5 rounded-2xl bg-primary/5 p-5 shadow-none ring-primary/15 @xl:p-6 @3xl:order-last @3xl:items-center @3xl:text-center"
>
	<div class="absolute top-3 right-4 size-16 @3xl:static @3xl:size-24">
		<img
			src="/illustrations/target.png"
			alt=""
			class="size-full scale-125 object-contain brightness-0 dark:invert"
		/>
	</div>
	<div class="pr-16 @3xl:pr-0">
		<h2 class="font-display text-2xl font-semibold tracking-tight">Join a quiz</h2>
		<p class="mt-1 leading-6 text-muted-foreground">Enter the six-character code from your host.</p>
	</div>
	<form
		class="flex w-full gap-2 @3xl:max-w-72 @3xl:flex-col @3xl:gap-3"
		onsubmit={(event) => {
			event.preventDefault();
			void goto(resolve('/live/[code]', { code: code.toUpperCase() }));
		}}
	>
		<Input
			class="h-11 rounded-lg border-border bg-card text-center font-mono text-lg font-semibold tracking-[0.28em] uppercase placeholder:font-sans placeholder:text-sm placeholder:font-normal placeholder:tracking-normal placeholder:normal-case md:text-lg"
			aria-label="Room code"
			placeholder="Room code"
			autocomplete="off"
			spellcheck={false}
			bind:value={code}
			required
			pattern="[a-zA-Z0-9]{6}"
			maxlength={6}
		/>
		<Button type="submit" class="h-11 rounded-lg px-5">Join quiz</Button>
	</form>
</Card.Root>
