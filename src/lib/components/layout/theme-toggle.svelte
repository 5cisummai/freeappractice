<script lang="ts">
	import SunIcon from '@tabler/icons-svelte/icons/sun-filled';
	import MoonIcon from '@tabler/icons-svelte/icons/moon-filled';
	import LaptopIcon from '@tabler/icons-svelte/icons/device-laptop';
	import ChristmasTreeIcon from '@tabler/icons-svelte/icons/christmas-tree-filled';
	import { onMount } from 'svelte';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import {
		DEFAULT_THEME,
		getAppearancePreference,
		isTheme,
		themeController,
		type Theme
	} from '#lib/client/theme.svelte.js';
	import type { ClassValue } from 'svelte/elements';

	let {
		variant = 'icon',
		defaultTheme = DEFAULT_THEME,
		class: className
	}: {
		variant?: 'icon' | 'full' | 'sidebar';
		defaultTheme?: Theme;
		class?: ClassValue;
	} = $props();

	let hydrated = $state(false);

	onMount(() => {
		hydrated = true;
	});

	const theme = $derived(hydrated ? getAppearancePreference() : defaultTheme);

	function onThemeChange(value: string) {
		if (isTheme(value)) {
			themeController.set(value);
		}
	}
</script>

<DropdownMenu.Root>
	<DropdownMenu.Trigger>
		{#snippet child({ props })}
			{#if variant === 'sidebar'}
				<Sidebar.MenuButton tooltipContent="Theme" class={className} {...props}>
					<span class="relative size-4">
						<SunIcon
							class="absolute inset-0 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90 christmas:scale-0! christmas:-rotate-90!"
						/>
						<MoonIcon
							class="absolute inset-0 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0 christmas:scale-0! christmas:rotate-90!"
						/>
						<ChristmasTreeIcon
							class="absolute inset-0 scale-0 rotate-90 transition-all christmas:scale-100! christmas:rotate-0!"
						/>
					</span>
					<span>Theme</span>
				</Sidebar.MenuButton>
			{:else if variant === 'full'}
				<Button {...props} variant="ghost" class={['w-full justify-start gap-2', className]}>
					<span class="relative size-4">
						<SunIcon
							class="absolute inset-0 scale-100 rotate-0 transition-all dark:scale-0 dark:-rotate-90 christmas:scale-0! christmas:-rotate-90!"
						/>
						<MoonIcon
							class="absolute inset-0 scale-0 rotate-90 transition-all dark:scale-100 dark:rotate-0 christmas:scale-0! christmas:rotate-90!"
						/>
						<ChristmasTreeIcon
							class="absolute inset-0 scale-0 rotate-90 transition-all christmas:scale-100! christmas:rotate-0!"
						/>
					</span>
					Theme
				</Button>
			{:else}
				<Button {...props} variant="ghost" size="icon" class={['relative', className]}>
					<SunIcon
						class="size-[1.2rem] scale-100 rotate-0 transition-all! dark:scale-0 dark:-rotate-90 christmas:scale-0! christmas:-rotate-90!"
					/>
					<MoonIcon
						class="absolute size-[1.2rem] scale-0 rotate-90 transition-all! dark:scale-100 dark:rotate-0 christmas:scale-0! christmas:rotate-90!"
					/>
					<ChristmasTreeIcon
						class="absolute size-[1.2rem] scale-0 rotate-90 transition-all! christmas:scale-100! christmas:rotate-0!"
					/>
					<span class="sr-only">Theme</span>
				</Button>
			{/if}
		{/snippet}
	</DropdownMenu.Trigger>
	<DropdownMenu.Content
		align="end"
		side={variant === 'sidebar' ? 'top' : 'bottom'}
		class="min-w-36"
	>
		<DropdownMenu.Group>
			<DropdownMenu.RadioGroup value={theme} onValueChange={onThemeChange}>
				<DropdownMenu.RadioItem value={'light' satisfies Theme}>
					<SunIcon />
					Light
				</DropdownMenu.RadioItem>
				<DropdownMenu.RadioItem value={'dark' satisfies Theme}>
					<MoonIcon />
					Dark
				</DropdownMenu.RadioItem>
				<DropdownMenu.RadioItem value={'system' satisfies Theme}>
					<LaptopIcon />
					System
				</DropdownMenu.RadioItem>
				<DropdownMenu.RadioItem value={'christmas' satisfies Theme}>
					<ChristmasTreeIcon />
					Christmas
				</DropdownMenu.RadioItem>
			</DropdownMenu.RadioGroup>
		</DropdownMenu.Group>
	</DropdownMenu.Content>
</DropdownMenu.Root>
