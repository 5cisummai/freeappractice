<script lang="ts">
	import { settingsHref } from '#lib/client/settings-link.js';
	import { resolve } from '$app/paths';
	import { authClient } from '#lib/auth/client.js';
	import * as Avatar from '#lib/components/ui/avatar/index.js';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import EllipsisVerticalIcon from '@tabler/icons-svelte/icons/dots-vertical';
	import LogOutIcon from '@tabler/icons-svelte/icons/logout';
	import SettingsIcon from '@tabler/icons-svelte/icons/settings-filled';
	import { resetPostHogUser } from '#lib/client/posthog-analytics.js';

	let {
		user
	}: {
		user: { name: string; email: string; image?: string | null };
	} = $props();

	const sidebar = Sidebar.useSidebar();

	const initials = $derived(
		user.name
			.trim()
			.split(/\s+/)
			.filter(Boolean)
			.slice(0, 2)
			.map((part) => part[0]?.toUpperCase() ?? '')
			.join('') || user.email.slice(0, 2).toUpperCase()
	);

	let signOutPending = $state(false);

	async function handleSignOut() {
		if (signOutPending) return;
		signOutPending = true;
		try {
			await authClient.signOut({
				fetchOptions: {
					onSuccess: () => {
						resetPostHogUser();
						window.location.href = resolve('/');
					}
				}
			});
		} finally {
			signOutPending = false;
		}
	}
</script>

<Sidebar.Menu>
	<Sidebar.MenuItem>
		<DropdownMenu.Root>
			<DropdownMenu.Trigger>
				{#snippet child({ props })}
					<Sidebar.MenuButton
						size="lg"
						class="data-[state=open]:bg-sidebar-accent data-[state=open]:text-sidebar-accent-foreground"
						{...props}
					>
						<Avatar.Root class="ph-no-capture size-8 rounded-lg">
							{#if user.image}
								<Avatar.Image src={user.image} alt={user.name} />
							{/if}
							<Avatar.Fallback class="ph-mask-pii rounded-lg">{initials}</Avatar.Fallback>
						</Avatar.Root>
						<div class="ph-mask-pii grid flex-1 text-start text-sm leading-tight">
							<span class="truncate font-medium">{user.name}</span>
						</div>
						<EllipsisVerticalIcon class="ms-auto size-4 text-muted-foreground" />
					</Sidebar.MenuButton>
				{/snippet}
			</DropdownMenu.Trigger>
			<DropdownMenu.Content
				class="w-(--bits-dropdown-menu-anchor-width) min-w-56 rounded-lg"
				side={sidebar.isMobile ? 'bottom' : 'right'}
				align="end"
				sideOffset={4}
			>
				<DropdownMenu.Group>
					<DropdownMenu.Label class="p-0 font-normal">
						<div class="flex items-center gap-2 px-1 py-1.5 text-start text-sm">
							<Avatar.Root class="ph-no-capture size-8 rounded-lg">
								{#if user.image}
									<Avatar.Image src={user.image} alt={user.name} />
								{/if}
								<Avatar.Fallback class="ph-mask-pii rounded-lg">{initials}</Avatar.Fallback>
							</Avatar.Root>
							<div class="ph-mask-pii grid flex-1 text-start text-sm leading-tight">
								<span class="truncate font-medium">{user.name}</span>
								<span class="truncate text-xs">{user.email}</span>
							</div>
						</div>
					</DropdownMenu.Label>
				</DropdownMenu.Group>
				<DropdownMenu.Separator />
				<DropdownMenu.Group>
					<DropdownMenu.Item>
						{#snippet child({ props })}
							<!-- eslint-disable-next-line svelte/no-navigation-without-resolve -- settingsHref preserves the current resolved route -->
							<a data-sveltekit-reset="false" href={settingsHref()} {...props}
								><SettingsIcon />Settings</a
							>
						{/snippet}
					</DropdownMenu.Item>
				</DropdownMenu.Group>
				<DropdownMenu.Separator />
				<DropdownMenu.Group>
					<DropdownMenu.Item
						variant="destructive"
						onclick={handleSignOut}
						disabled={signOutPending}
					>
						<LogOutIcon />
						Sign out
					</DropdownMenu.Item>
				</DropdownMenu.Group>
			</DropdownMenu.Content>
		</DropdownMenu.Root>
	</Sidebar.MenuItem>
</Sidebar.Menu>
