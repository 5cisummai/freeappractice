<script lang="ts">
	import { goto } from '$app/navigation';
	import * as Tabs from '#lib/components/ui/tabs/index.js';
	import TicketIcon from '@tabler/icons-svelte/icons/ticket';
	import AdminPromoCodes from '#lib/components/admin/admin-promo-codes.svelte';
	import UsersIcon from '@tabler/icons-svelte/icons/users';
	import DatabaseZapIcon from '@tabler/icons-svelte/icons/database-cog';
	import BadgeCheckIcon from '@tabler/icons-svelte/icons/badge';
	import MessageSquareIcon from '@tabler/icons-svelte/icons/message-filled';
	import PageShell from '#lib/components/layout/page-shell.svelte';
	import AdminUsersDataTable from '#lib/components/admin/admin-users-data-table.svelte';
	import AdminCacheDashboard from '#lib/components/admin/admin-cache-dashboard.svelte';
	import AdminQualityDashboard from '#lib/components/admin/admin-quality-dashboard.svelte';
	import AdminFeedbackDashboard from '#lib/components/admin/admin-feedback-dashboard.svelte';
	import type { AdminTab } from '#lib/admin/types.js';
	import { resolve } from '$app/paths';

	let { data } = $props();

	const tabItems: Array<{ value: AdminTab; label: string; icon: typeof UsersIcon }> = [
		{ value: 'users', label: 'Users', icon: UsersIcon },
		{ value: 'promo-codes', label: 'Promo codes', icon: TicketIcon },
		{ value: 'cache', label: 'Pool', icon: DatabaseZapIcon },
		{ value: 'quality', label: 'Quality', icon: BadgeCheckIcon },
		{ value: 'feedback', label: 'Feedback', icon: MessageSquareIcon }
	];

	function changeTab(tab: string) {
		if (tab !== data.activeTab) void goto(`${resolve('app/admin')}?tab=${tab}`, { reset: false });
	}
</script>

<svelte:head>
	<title>Admin | Free AP Practice</title>
</svelte:head>

<PageShell title="Admin">
	<Tabs.Root value={data.activeTab} onValueChange={changeTab} activationMode="manual" class="gap-6">
		<div class="overflow-x-auto border-b">
			<Tabs.List variant="line" aria-label="Admin sections">
				{#each tabItems as item (item.value)}
					<Tabs.Trigger value={item.value} class="flex-none px-3">
						<item.icon />{item.label}
					</Tabs.Trigger>
				{/each}
			</Tabs.List>
		</div>
		<Tabs.Content value={data.activeTab}>
			{#if data.activeTab === 'promo-codes'}
				<AdminPromoCodes
					rows={data.promoCodes}
					total={data.totalPromoCodes}
					offset={data.offset}
					limit={data.limit}
					errorMessage={data.errorMessage}
				/>
			{:else if data.activeTab === 'users'}
				<AdminUsersDataTable
					data={data.users}
					total={data.totalUsers}
					page={Math.floor(data.offset / data.limit) + 1}
					pageSize={data.limit}
					search={data.search}
					errorMessage={data.errorMessage}
				/>
			{:else if data.activeTab === 'cache'}
				<AdminCacheDashboard buckets={data.cacheBuckets} />
			{:else if data.activeTab === 'quality'}
				<AdminQualityDashboard snapshot={data.quality} />
			{:else if data.activeTab === 'feedback'}
				<AdminFeedbackDashboard
					items={data.feedback}
					total={data.totalFeedback}
					totalSidebar={data.totalSidebarFeedback}
					totalBugReports={data.totalBugReports}
					errorMessage={data.errorMessage}
				/>
			{/if}
		</Tabs.Content>
	</Tabs.Root>
</PageShell>
