<script lang="ts">
	import { PRICES, PLAN_DEFINITIONS } from '#lib/billing/plans.js';
	import SupporterBadge from '#lib/components/app/supporter-badge.svelte';
	import ProfileSettings from './profile-settings.svelte';
	import { resolve } from '$app/paths';
	import { invalidateAuthenticatedShell } from '#lib/client/invalidate-data.js';
	import { onMount, untrack } from 'svelte';
	import * as AlertDialog from '#lib/components/ui/alert-dialog/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import * as Popover from '#lib/components/ui/popover/index.js';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { Progress } from '#lib/components/ui/progress/index.js';
	import { formatCreditsFromMilli } from '#lib/agent/usage/credits.js';
	import * as Select from '#lib/components/ui/select/index.js';
	import { SettingsItem, SettingsSection } from '#lib/components/settings/index.js';

	import * as Collapsible from '#lib/components/ui/collapsible/index.js';
	import * as Dialog from '#lib/components/ui/dialog/index.js';
	import * as Sidebar from '#lib/components/ui/sidebar/index.js';
	import * as InputGroup from '#lib/components/ui/input-group/index.js';
	import SearchIcon from '@tabler/icons-svelte/icons/search';
	import { enhance } from '$app/forms';
	import { goto, refreshAll } from '$app/navigation';
	import { page } from '$app/state';
	import { settingsHref } from '#lib/client/settings-link.js';
	import type { PageData, ActionData } from './$types';
	import BookIcon from '@tabler/icons-svelte/icons/book';
	import PaletteIcon from '@tabler/icons-svelte/icons/palette';
	import ProfileIcon from '@tabler/icons-svelte/icons/id';
	import ShieldIcon from '@tabler/icons-svelte/icons/shield';
	import SparklesIcon from '@tabler/icons-svelte/icons/sparkles';
	import UserIcon from '@tabler/icons-svelte/icons/user';
	import AdjustmentsIcon from '@tabler/icons-svelte/icons/adjustments';
	import InfoIcon from '@tabler/icons-svelte/icons/info-circle';
	import CreditCardIcon from '@tabler/icons-svelte/icons/credit-card';

	import HintCard from '#lib/components/onboarding/hint-card.svelte';
	import { authClient } from '#lib/auth/client.js';
	import { apiFetch, getResponseMessage, readJsonOrNull } from '#lib/client/api.js';
	import { privacy } from '#lib/client/privacy.svelte.js';
	import { accountActions } from '#lib/client/settings.svelte.js';
	import { themeController } from '#lib/client/theme.svelte.js';
	import { resetUiHints } from '#lib/client/ui-hints.svelte.js';
	import { resetPostHogUser } from '#lib/client/posthog-analytics.js';
	import { onboardingCourseGroups } from '#lib/onboarding-courses.js';
	import type { TutorTeachingStyle } from '#lib/agent/personalization/types.js';
	const APP_VERSION = '1.10.13';
	import CheckIcon from '@tabler/icons-svelte/icons/check';
	import { userPrefersMode } from 'mode-watcher';
	import { toast } from 'svelte-sonner';
	import LaptopIcon from '@tabler/icons-svelte/icons/device-laptop';
	import MoonIcon from '@tabler/icons-svelte/icons/moon-filled';
	import SunIcon from '@tabler/icons-svelte/icons/sun-filled';

	let { data }: { data: NonNullable<PageData['settings']> } = $props();
	const enhanceSettings = enhance<NonNullable<ActionData>, NonNullable<ActionData>>;
	let form = $state<ActionData | null>(null);
	type Theme = 'light' | 'dark' | 'system';

	const sections = [
		{
			id: 'account',
			group: 'Account',
			label: 'Account',
			icon: UserIcon,
			keywords: 'name email sign out delete'
		},
		{
			id: 'plan',
			group: 'Account',
			label: 'Plan',
			icon: CreditCardIcon,
			keywords: 'plan billing upgrade super subscription polar'
		},
		{
			id: 'profile',
			group: 'Account',
			label: 'Profile',
			icon: ProfileIcon,
			keywords: 'public username display name bio avatar sharing'
		},
		{
			id: 'privacy',
			group: 'Account',
			label: 'Privacy',
			icon: ShieldIcon,
			keywords: 'analytics tracking'
		},
		{
			id: 'dickie',
			group: 'Account',
			label: 'Dickie',
			icon: SparklesIcon,
			keywords: 'dickie teaching style tutor memory personalization'
		},
		{
			id: 'practice',
			group: 'Preferences',
			label: 'Practice',
			icon: BookIcon,
			keywords: 'quiz length timer mode mcq frq classes courses clear data'
		},
		{
			id: 'appearance',
			group: 'Preferences',
			label: 'Appearance',
			icon: PaletteIcon,
			keywords: 'theme dark light system'
		},
		{
			id: 'advanced',
			group: 'Preferences',
			label: 'Advanced',
			icon: AdjustmentsIcon,
			keywords: 'reset onboarding hints'
		},
		{
			id: 'about',
			group: 'Preferences',
			label: 'About',
			icon: InfoIcon,
			keywords: 'version privacy policy terms changelog'
		}
	];
	let panel = $state<HTMLDivElement>();
	let search = $state('');
	const matches = $derived(
		sections.filter((section) =>
			[section.label, section.keywords, section.group]
				.join(' ')
				.toLowerCase()
				.includes(search.trim().toLowerCase())
		)
	);

	function closeSettings() {
		const url = new URL(page.url.href);
		url.searchParams.delete('settings');
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- retain the current route
		void goto(url, { replace: true, reset: false, state: page.state });
	}

	const THEME_LABELS: Record<Theme, string> = {
		light: 'Light',
		dark: 'Dark',
		system: 'System'
	};

	let activeSection = $state(
		untrack(() => initialSection(page.url.searchParams.get('settings') ?? ''))
	);
	let defaultMode = $state(untrack(() => data.defaultPracticeMode));
	let quizCount = $state(untrack(() => String(data.defaultQuizCount)));
	let showQuizTimer = $state(untrack(() => data.showQuizTimer));
	let classesOpen = $state(false);
	let deleteAccountOpen = $state(false);
	let clearPracticeOpen = $state(false);
	let accountForm = $state({ name: '', email: '' });
	let deletePassword = $state('');
	let signOutPending = $state(false);
	let teachingStyle = $state(untrack(() => data.profile.teachingStyle));
	let dickieProfileBusy = $state(false);
	let billingBusy = $state(false);

	const billingPeriodLabel = $derived(
		data.billing.periodEnd
			? `${data.billing.cancelAtPeriodEnd ? 'Cancels on' : 'Renews on'} ${new Date(data.billing.periodEnd).toLocaleDateString()}`
			: null
	);
	const showGrantOnlyMessage = $derived(
		!data.billing.hasPolarSubscription && data.billing.accessReason === 'grant'
	);
	const showUpgradeButtons = $derived(
		!data.billing.hasPolarSubscription &&
			data.billing.accessReason !== 'grant' &&
			(data.planLabel === 'Free' || data.billing.accessReason === null)
	);
	const showManageBilling = $derived(data.billing.hasPolarSubscription);

	const TEACHING_STYLE_LABELS: Record<TutorTeachingStyle, string> = {
		socratic: 'Ask questions first',
		concise: 'Short and direct',
		step_by_step: 'Walk through carefully'
	};

	const theme = $derived(userPrefersMode.current ?? 'system');
	const selectedCourses = $derived(new Set(data.selectedCourses));

	function courseId(course: string): string {
		return `settings-course-${course.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
	}

	function initialSection(hash: string): string {
		if (hash === 'danger') return 'account';
		if (hash === 'tutor-memory' || hash === 'super' || hash === 'pip') return 'dickie';
		if (sections.some((section) => section.id === hash)) {
			return hash;
		}
		return 'practice';
	}

	function handleSectionChange(value: string | undefined) {
		if (!value || !sections.some((section) => section.id === value)) return;
		activeSection = value;
		// eslint-disable-next-line svelte/no-navigation-without-resolve -- keep the current route and update only the section
		void goto(settingsHref(value), { shallow: true, replace: true, state: page.state });
		panel?.scrollTo(0, 0);
		search = '';
	}

	onMount(() => {
		accountForm = { name: data.user.name, email: data.user.email };
	});

	function onThemeChange(value: string) {
		if (value === 'light' || value === 'dark' || value === 'system') {
			themeController.set(value);
		}
	}

	function handleUpdateAccount(e: SubmitEvent) {
		e.preventDefault();
		accountActions.updateAccount(data.user, accountForm);
	}

	function resetAccountForm() {
		accountForm = { name: data.user.name, email: data.user.email };
	}

	function resetProductHints() {
		resetUiHints();
		toast.success('First-use hints reset. Open Practice to see them again.');
	}

	async function handleDeleteAccount() {
		const result = await accountActions.deleteAccount(deletePassword || undefined);
		if (result) {
			deleteAccountOpen = false;
			deletePassword = '';
		}
	}

	async function handleClearPracticeData() {
		const result = await accountActions.clearPracticeData();
		if (result) {
			clearPracticeOpen = false;
		}
	}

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

	async function patchDickieProfile(patch: {
		teachingStyle?: TutorTeachingStyle;
		memoryEnabled?: boolean;
	}) {
		const response = await apiFetch('/api/me/tutor-profile', {
			method: 'PATCH',
			body: JSON.stringify(patch)
		});
		const result = await readJsonOrNull<{ error?: string }>(response);
		if (!response.ok) {
			throw new Error(getResponseMessage(result, 'Could not update Dickie settings.'));
		}
	}

	async function saveTeachingStyle(value: string) {
		if (value !== 'socratic' && value !== 'concise' && value !== 'step_by_step') return;
		if (dickieProfileBusy || value === teachingStyle) return;
		const previous = teachingStyle;
		teachingStyle = value;
		dickieProfileBusy = true;
		try {
			await patchDickieProfile({ teachingStyle: value });
			toast.success('Teaching style updated.');
			await invalidateAuthenticatedShell();
		} catch (error) {
			teachingStyle = previous;
			toast.error(error instanceof Error ? error.message : 'Could not update teaching style.');
		} finally {
			dickieProfileBusy = false;
		}
	}

	async function handleCheckout(slug: `${keyof typeof PRICES}-${'monthly' | 'yearly'}`) {
		if (billingBusy) return;
		billingBusy = true;
		try {
			await authClient.checkout({ slug });
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not start checkout.');
		} finally {
			billingBusy = false;
		}
	}

	async function handleManageBilling() {
		if (billingBusy) return;
		billingBusy = true;
		try {
			await authClient.customer.portal();
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not open billing portal.');
		} finally {
			billingBusy = false;
		}
	}

	async function setMemoryEnabled(enabled: boolean) {
		if (dickieProfileBusy || enabled === data.profile.memoryEnabled) return;
		dickieProfileBusy = true;
		try {
			if (enabled && !data.profile.memoryDisclosureSeenAt) {
				const ackResponse = await apiFetch('/api/me/tutor-memories', { method: 'POST' });
				const ackResult = await readJsonOrNull<{ error?: string }>(ackResponse);
				if (!ackResponse.ok) {
					throw new Error(getResponseMessage(ackResult, 'Could not enable Dickie memory.'));
				}
			}
			await patchDickieProfile({ memoryEnabled: enabled });
			toast.success(enabled ? 'Dickie memory enabled.' : 'Dickie memory paused.');
			await invalidateAuthenticatedShell();
		} catch (error) {
			toast.error(error instanceof Error ? error.message : 'Could not update Dickie memory.');
		} finally {
			dickieProfileBusy = false;
		}
	}
</script>

<Dialog.Root
	open
	onOpenChange={(open) => {
		if (!open) closeSettings();
	}}
>
	<Dialog.Content
		class="flex h-[min(85dvh,48rem)] w-[94vw] max-w-none gap-0 overflow-hidden p-0 sm:max-w-6xl"
	>
		<Dialog.Title class="sr-only">Settings</Dialog.Title>
		<Dialog.Description class="sr-only">Manage your account and preferences.</Dialog.Description>
		<Sidebar.Root collapsible="none" class="hidden w-56 shrink-0 sm:flex">
			<Sidebar.Header class="p-3">
				<InputGroup.Root>
					<InputGroup.Input
						type="search"
						aria-label="Search settings"
						placeholder="Search settings"
						bind:value={search}
						onkeydown={(event) => {
							if (event.key === 'Enter') handleSectionChange(matches[0]?.id);
						}}
					/>
					<InputGroup.Addon><SearchIcon /></InputGroup.Addon>
				</InputGroup.Root>
			</Sidebar.Header>
			<Sidebar.Content>
				{#each ['Account', 'Preferences'] as group (group)}
					{@const items = matches.filter((item) => item.group === group)}
					{#if items.length}
						<Sidebar.Group class="py-0">
							<Sidebar.GroupLabel>{group}</Sidebar.GroupLabel>
							<Sidebar.Menu>
								{#each items as { id, label, icon: Icon } (id)}
									<Sidebar.MenuItem>
										<Sidebar.MenuButton
											isActive={activeSection === id}
											aria-current={activeSection === id ? 'true' : undefined}
											onclick={() => handleSectionChange(id)}
										>
											<Icon aria-hidden="true" />{label}
											{#if id === 'dickie' && !data.features.dickie}
												<span class="ml-auto text-xs text-muted-foreground">Supporter</span>
											{/if}
										</Sidebar.MenuButton>
									</Sidebar.MenuItem>
								{/each}
							</Sidebar.Menu>
						</Sidebar.Group>
					{/if}
				{/each}
				{#if !matches.length}<p class="px-4 text-sm text-muted-foreground" role="status">
						No settings found
					</p>{/if}
			</Sidebar.Content>
		</Sidebar.Root>
		<div class="flex min-w-0 flex-1 flex-col">
			<div class="p-4 pr-14 sm:hidden">
				<Select.Root type="single" value={activeSection} onValueChange={handleSectionChange}>
					<Select.Trigger class="w-full" aria-label="Settings section">
						{sections.find((section) => section.id === activeSection)?.label}
					</Select.Trigger>
					<Select.Content>
						<Select.Group>
							{#each sections as section (section.id)}
								<Select.Item value={section.id} label={section.label}>{section.label}</Select.Item>
							{/each}
						</Select.Group>
					</Select.Content>
				</Select.Root>
			</div>

			<div class="min-h-0 flex-1 overflow-y-auto overscroll-contain" bind:this={panel}>
				<div class="mx-auto max-w-3xl px-5 pb-10 sm:px-12 sm:pt-10">
					<SettingsSection
						level="page"
						id="practice"
						headingId="settings-practice"
						title="Practice"
						description="Defaults for practice on this device."
						hidden={activeSection !== 'practice'}
					>
						<SettingsSection title="Defaults">
							<SettingsItem
								title="Default practice mode"
								description="Choose which format opens first on this device."
							>
								<Select.Root
									type="single"
									bind:value={defaultMode}
									onValueChange={(value) => {
										if (value === 'mcq' || value === 'frq')
											document.cookie = `practice_default_mode=${value}; path=/; max-age=31536000; samesite=lax`;
									}}
								>
									<Select.Trigger aria-label="Default practice mode"
										>{defaultMode === 'frq' ? 'Free response' : 'Multiple choice'}</Select.Trigger
									>
									<Select.Content align="end"
										><Select.Group>
											<Select.Item value="mcq" label="Multiple choice">Multiple choice</Select.Item>
											<Select.Item value="frq" label="Free response">Free response</Select.Item>
										</Select.Group></Select.Content
									>
								</Select.Root>
							</SettingsItem>
							<SettingsItem
								title="Default quiz length"
								description="Choose how many questions to request on this device."
							>
								<Select.Root
									type="single"
									bind:value={quizCount}
									onValueChange={(value) => {
										if (value)
											document.cookie = `practice_quiz_count=${value}; path=/; max-age=31536000; samesite=lax`;
									}}
								>
									<Select.Trigger aria-label="Default quiz length"
										>{quizCount} questions</Select.Trigger
									>
									<Select.Content align="end"
										><Select.Group>
											{#each [5, 10, 15, 20, 25, 50] as count (count)}
												<Select.Item value={String(count)} label={`${count} questions`}
													>{count} questions</Select.Item
												>
											{/each}
										</Select.Group></Select.Content
									>
								</Select.Root>
							</SettingsItem>
							<SettingsItem
								title="Show quiz timer"
								description="Display elapsed time in graded quizzes on this device."
								controlId="show-quiz-timer"
							>
								<Switch
									id="show-quiz-timer"
									bind:checked={showQuizTimer}
									onCheckedChange={(checked) => {
										document.cookie = `practice_hide_quiz_timer=${checked ? '0' : '1'}; path=/; max-age=31536000; samesite=lax`;
									}}
								/>
							</SettingsItem>
						</SettingsSection>

						<SettingsSection title="Classes">
							<Collapsible.Root bind:open={classesOpen}>
								<SettingsItem
									title="Your classes"
									description={data.selectedCourses.join(', ') || 'No classes selected'}
								>
									<Collapsible.Trigger>
										{#snippet child({ props })}
											<Button {...props} type="button" variant="outline" size="sm">
												{classesOpen ? 'Hide' : 'Manage'}
											</Button>
										{/snippet}
									</Collapsible.Trigger>
								</SettingsItem>
								<Collapsible.Content>
									<form
										method="POST"
										action={resolve('app/settings?/updateCourses')}
										use:enhanceSettings={() =>
											async ({ result, update }) => {
												if (result.type === 'failure') form = result.data ?? null;
												else if (result.type === 'success') {
													form = null;
													classesOpen = false;
													await refreshAll();
												} else await update();
											}}
										class="flex flex-col gap-4 border-t border-border/60 py-4"
									>
										<div class="flex flex-col gap-5">
											{#each onboardingCourseGroups as group (group.label)}
												<section
													class="flex flex-col gap-2"
													aria-labelledby={courseId(group.label)}
												>
													<p
														id={courseId(group.label)}
														class="text-xs font-medium text-muted-foreground"
													>
														{group.label}
													</p>
													<div class="grid gap-2 sm:grid-cols-2">
														{#each group.courses as course (course.name)}
															{@const id = courseId(course.name)}
															{@const CourseIcon = course.icon}
															<div class="relative">
																<input
																	{id}
																	type="checkbox"
																	name="courses"
																	value={course.name}
																	class="peer sr-only"
																	checked={selectedCourses.has(course.name)}
																/>
																<label
																	for={id}
																	class="flex min-h-14 cursor-pointer items-center gap-2 rounded-lg border border-border/70 bg-background px-3 py-2 text-sm transition-colors peer-checked:border-primary peer-checked:bg-primary/5 peer-focus-visible:ring-2 peer-focus-visible:ring-ring hover:border-primary/50 hover:bg-primary/5 peer-checked:[&_.course-icon]:grayscale-0 peer-checked:[&_.selection-check]:opacity-100"
																>
																	<span
																		class="course-icon flex size-8 shrink-0 items-center justify-center rounded-md grayscale {course.iconClass}"
																	>
																		<CourseIcon class="size-4" />
																	</span>
																	<span class="min-w-0 flex-1 leading-tight font-medium"
																		>{course.name}</span
																	>
																	<CheckIcon
																		class="selection-check size-4 shrink-0 text-primary opacity-0"
																		aria-hidden="true"
																	/>
																</label>
															</div>
														{/each}
													</div>
												</section>
											{/each}
										</div>
										{#if form?.courseError}
											<p class="text-sm text-destructive" role="alert">{form.courseError}</p>
										{/if}
										<div class="flex justify-end">
											<Button type="submit" size="sm">Save classes</Button>
										</div>
									</form>
								</Collapsible.Content>
							</Collapsible.Root>
						</SettingsSection>

						<SettingsSection title="Data">
							<SettingsItem
								title="Clear practice data"
								description="Delete question history, mastery progress, bookmarks, and FRQ submissions. Your account stays signed in."
							>
								<Button
									type="button"
									variant="destructive"
									size="sm"
									onclick={() => (clearPracticeOpen = true)}>Clear</Button
								>
							</SettingsItem>
						</SettingsSection>
					</SettingsSection>

					<SettingsSection
						level="page"
						id="appearance"
						headingId="settings-appearance"
						title="Appearance"
						description="Choose how Free AP Practice looks."
						hidden={activeSection !== 'appearance'}
					>
						<SettingsSection>
							<SettingsItem title="Theme" description="Light, dark, or match your system setting.">
								<Select.Root type="single" value={theme} onValueChange={onThemeChange}>
									<Select.Trigger aria-label="Theme">{THEME_LABELS[theme]}</Select.Trigger>
									<Select.Content align="end">
										<Select.Group>
											<Select.Item value="light" label="Light">
												<SunIcon aria-hidden="true" />
												Light
											</Select.Item>
											<Select.Item value="dark" label="Dark">
												<MoonIcon aria-hidden="true" />
												Dark
											</Select.Item>
											<Select.Item value="system" label="System">
												<LaptopIcon aria-hidden="true" />
												System
											</Select.Item>
										</Select.Group>
									</Select.Content>
								</Select.Root>
							</SettingsItem>
						</SettingsSection>
					</SettingsSection>

					<div hidden={activeSection !== 'profile'}>
						<ProfileSettings settings={data.publicProfile} />
					</div>

					<SettingsSection
						level="page"
						id="privacy"
						headingId="settings-privacy"
						title="Privacy"
						description="Control optional analytics."
						hidden={activeSection !== 'privacy'}
					>
						<SettingsSection>
							<SettingsItem
								title="Analytics"
								description="Allow optional product analytics, including feature usage and session replay. Vercel Analytics always runs cookieless for aggregate traffic."
								controlId="analytics-toggle"
							>
								<Switch
									id="analytics-toggle"
									name="analytics"
									checked={privacy.analyticsConsent === 'granted'}
									onCheckedChange={(checked: boolean) =>
										privacy.setAnalyticsConsent(checked ? 'granted' : 'denied')}
								/>
							</SettingsItem>
						</SettingsSection>
					</SettingsSection>

					<SettingsSection
						level="page"
						id="dickie"
						headingId="settings-dickie"
						title="Dickie"
						description={data.features.dickie
							? 'How Dickie teaches and what it remembers.'
							: 'Supporter unlocks Dickie’s teaching style and memory settings.'}
						hidden={activeSection !== 'dickie'}
					>
						{#if data.credits}
							<SettingsSection title="Usage">
								<SettingsItem
									title="Monthly credits"
									description="Credits are based on AI usage and reset on the 1st of each month."
								>
									<div class="flex w-40 flex-col gap-1.5">
										<span class="text-right text-sm tabular-nums">
											{formatCreditsFromMilli(data.credits.used)} / {data.credits.limit === null
												? 'Unlimited'
												: formatCreditsFromMilli(data.credits.limit)}
										</span>
										{#if data.credits.limit !== null}
											<Progress
												value={Math.min(data.credits.used, data.credits.limit)}
												max={data.credits.limit}
												aria-label="Dickie credits used this month"
											/>
										{/if}
									</div>
								</SettingsItem>
							</SettingsSection>
						{/if}
						<SettingsSection
							title="Guidance"
							inert={!data.features.dickie}
							class={data.features.dickie ? '' : 'opacity-50 grayscale'}
						>
							<SettingsItem
								title="Teaching style"
								description="Choose how Dickie explains concepts and guides your practice."
							>
								<Select.Root
									type="single"
									value={teachingStyle}
									onValueChange={(value) => {
										if (value) void saveTeachingStyle(value);
									}}
								>
									<Select.Trigger
										aria-label="Teaching style"
										class="min-w-44"
										disabled={dickieProfileBusy}
									>
										{TEACHING_STYLE_LABELS[teachingStyle]}
									</Select.Trigger>
									<Select.Content align="end">
										<Select.Group>
											<Select.Item value="socratic" label={TEACHING_STYLE_LABELS.socratic}>
												{TEACHING_STYLE_LABELS.socratic}
											</Select.Item>
											<Select.Item value="concise" label={TEACHING_STYLE_LABELS.concise}>
												{TEACHING_STYLE_LABELS.concise}
											</Select.Item>
											<Select.Item value="step_by_step" label={TEACHING_STYLE_LABELS.step_by_step}>
												{TEACHING_STYLE_LABELS.step_by_step}
											</Select.Item>
										</Select.Group>
									</Select.Content>
								</Select.Root>
							</SettingsItem>
						</SettingsSection>

						<SettingsSection
							title="Memory"
							inert={!data.features.memory}
							class={data.features.memory ? '' : 'opacity-50 grayscale'}
						>
							<SettingsItem
								title="Remember learning context"
								description="Let Dickie keep useful preferences and recurring misconceptions between sessions."
								controlId="dickie-memory-toggle"
							>
								<Switch
									id="dickie-memory-toggle"
									checked={data.profile.memoryEnabled}
									disabled={dickieProfileBusy}
									onCheckedChange={(checked) => {
										void setMemoryEnabled(checked);
									}}
								/>
							</SettingsItem>
							<SettingsItem
								title="Saved memories"
								description="Review what Dickie currently stores for you."
							>
								<Button
									type="button"
									variant="outline"
									size="sm"
									href={resolve('app/settings/memory')}>View</Button
								>
							</SettingsItem>
						</SettingsSection>
					</SettingsSection>

					<SettingsSection
						level="page"
						id="advanced"
						headingId="settings-advanced"
						title="Advanced"
						description="Tools for testing and first-use tips."
						hidden={activeSection !== 'advanced'}
					>
						<SettingsSection>
							<SettingsItem
								title="Reset onboarding"
								description="Show the course selection screen again so you can test the onboarding flow."
							>
								<Button
									type="button"
									variant="outline"
									size="sm"
									href={resolve('app/onboarding?reset=1')}>Reset</Button
								>
							</SettingsItem>
							<SettingsItem
								title="Preview hint card"
								description="Open the feature hint popover to check layout and copy."
							>
								<Popover.Root>
									<Popover.Trigger>
										{#snippet child({ props })}
											<Button type="button" variant="outline" size="sm" {...props}
												>Show hint card</Button
											>
										{/snippet}
									</Popover.Trigger>
									<HintCard
										side="bottom"
										align="end"
										sideOffset={8}
										title="Pick your course"
										description="Choose your AP class first, then pick a unit or task."
									/>
								</Popover.Root>
							</SettingsItem>
							<SettingsItem
								title="Reset first-use hints"
								description="Show the small tips for the home page, practice selector, question tools, and Tutor again."
							>
								<Button type="button" variant="outline" size="sm" onclick={resetProductHints}
									>Reset</Button
								>
							</SettingsItem>
						</SettingsSection>
					</SettingsSection>

					<SettingsSection
						level="page"
						id="account"
						headingId="settings-account"
						title="Account"
						description="Manage your account and sign-in."
						hidden={activeSection !== 'account'}
					>
						<SettingsSection title="Profile">
							<form onsubmit={handleUpdateAccount} class="grid gap-4 py-4 sm:grid-cols-2">
								<div class="flex flex-col gap-2">
									<Label for="name">Name</Label>
									<Input
										id="name"
										class="ph-mask-pii"
										maxlength={64}
										bind:value={accountForm.name}
									/>
								</div>
								<div class="flex flex-col gap-2">
									<Label for="email">Email</Label>
									<Input
										id="email"
										type="email"
										class="ph-mask-pii"
										bind:value={accountForm.email}
									/>
								</div>
								<div class="flex flex-wrap gap-2 pt-1 sm:col-span-2">
									<Button type="submit" size="sm" disabled={accountActions.accountPending}>
										{accountActions.accountPending ? 'Saving...' : 'Save changes'}
									</Button>
									<Button type="button" variant="outline" size="sm" onclick={resetAccountForm}>
										Reset
									</Button>
								</div>
							</form>
						</SettingsSection>

						<SettingsSection title="Session">
							<SettingsItem title="Sign out" description="End your session on this device.">
								<Button
									type="button"
									variant="outline"
									size="sm"
									onclick={handleSignOut}
									disabled={signOutPending}
								>
									{signOutPending ? 'Signing out...' : 'Sign out'}
								</Button>
							</SettingsItem>
						</SettingsSection>

						<SettingsSection title="Danger zone" tone="danger">
							<SettingsItem
								title="Delete account"
								description="Permanently delete your account and all associated data."
								tone="danger"
							>
								<Button
									type="button"
									variant="destructive"
									size="sm"
									onclick={() => (deleteAccountOpen = true)}>Delete</Button
								>
							</SettingsItem>
						</SettingsSection>
					</SettingsSection>

					<SettingsSection
						level="page"
						id="plan"
						headingId="settings-plan"
						title="Plan"
						description="Your current plan and billing controls."
						hidden={activeSection !== 'plan'}
					>
						<SettingsSection>
							<SettingsItem
								title="Current plan"
								description={billingPeriodLabel ?? 'Your active plan on Free AP Practice.'}
							>
								{#if data.planLabel === 'Supporter'}
									<SupporterBadge />
								{:else}
									<p class="text-sm font-medium text-foreground">{data.planLabel}</p>
								{/if}
							</SettingsItem>
							{#if showGrantOnlyMessage}
								<SettingsItem title="Access" description="Granted by Free AP Practice" />
							{:else if showManageBilling}
								<SettingsItem
									title="Billing"
									description="Update your payment method, view invoices, or cancel your subscription."
								>
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={billingBusy}
										onclick={() => {
											void handleManageBilling();
										}}
									>
										{billingBusy ? 'Opening...' : 'Manage billing'}
									</Button>
								</SettingsItem>
							{:else if showUpgradeButtons && data.superOffer === 'free_beta'}
								<SettingsItem title="Free Super beta" description="Claiming opens soon." />
							{:else if showUpgradeButtons && data.superOffer === 'checkout'}
								{#each (['super'] as const) as plan (plan)}
									<SettingsItem
										title={PLAN_DEFINITIONS[plan].label}
										description="Get Dickie, personalized lessons, study plans and memory, plus a Supporter badge. Your support helps keep practice free."
									>
										<div class="flex flex-wrap justify-end gap-2">
											{#each (['monthly', 'yearly'] as const) as period (period)}
												<Button
													type="button"
													variant={period === 'monthly' ? 'outline' : 'default'}
													size="sm"
													disabled={billingBusy}
													onclick={() => void handleCheckout(`${plan}-${period}`)}
												>
													${PRICES[plan][period]} {period}
												</Button>
											{/each}
										</div>
									</SettingsItem>
								{/each}
							{/if}
						</SettingsSection>
					</SettingsSection>

					<SettingsSection
						level="page"
						id="about"
						headingId="settings-about"
						title="About"
						description="Version and legal links."
						hidden={activeSection !== 'about'}
					>
						<SettingsSection>
							<SettingsItem title="App version" description="Current Free AP Practice release.">
								<p class="text-sm font-medium text-foreground tabular-nums">{APP_VERSION}</p>
							</SettingsItem>
							<SettingsItem title="Privacy Policy" description="How we handle your data.">
								<Button type="button" variant="outline" size="sm" href={resolve('privacy')}
									>View</Button
								>
							</SettingsItem>
							<SettingsItem title="Terms of Service" description="The rules for using this site.">
								<Button type="button" variant="outline" size="sm" href={resolve('terms')}
									>View</Button
								>
							</SettingsItem>
							<SettingsItem title="Changelog" description="What changed in recent releases.">
								<Button type="button" variant="outline" size="sm" href={resolve('changelog')}
									>View</Button
								>
							</SettingsItem>
						</SettingsSection>
					</SettingsSection>
				</div>
			</div>
		</div>

		<AlertDialog.Root bind:open={clearPracticeOpen}>
			<AlertDialog.Content>
				<AlertDialog.Header>
					<AlertDialog.Title>Clear practice data?</AlertDialog.Title>
					<AlertDialog.Description>
						This permanently deletes your question history, mastery progress, bookmarks, and FRQ
						submissions. Your account will stay active. This cannot be undone.
					</AlertDialog.Description>
				</AlertDialog.Header>
				<AlertDialog.Footer>
					<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
					<AlertDialog.Action
						class="text-destructive-foreground bg-destructive hover:bg-destructive/90"
						onclick={handleClearPracticeData}
						disabled={accountActions.clearPracticePending}
					>
						{accountActions.clearPracticePending ? 'Clearing...' : 'Clear practice data'}
					</AlertDialog.Action>
				</AlertDialog.Footer>
			</AlertDialog.Content>
		</AlertDialog.Root>

		<AlertDialog.Root bind:open={deleteAccountOpen}>
			<AlertDialog.Content>
				<AlertDialog.Header>
					<AlertDialog.Title>Delete your account?</AlertDialog.Title>
					<AlertDialog.Description>
						We'll email you a confirmation link to permanently delete your account and data. This
						cannot be undone.
					</AlertDialog.Description>
				</AlertDialog.Header>
				<div class="px-6 pb-2">
					<Label for="delete-password">Password (email/password accounts)</Label>
					<Input
						id="delete-password"
						type="password"
						autocomplete="current-password"
						placeholder="Optional if you signed in with Google"
						bind:value={deletePassword}
						class="mt-2"
					/>
				</div>
				<AlertDialog.Footer>
					<AlertDialog.Cancel>Cancel</AlertDialog.Cancel>
					<AlertDialog.Action
						class="text-destructive-foreground bg-destructive hover:bg-destructive/90"
						onclick={handleDeleteAccount}
						disabled={accountActions.deletePending}
					>
						{accountActions.deletePending ? 'Sending...' : 'Send deletion email'}
					</AlertDialog.Action>
				</AlertDialog.Footer>
			</AlertDialog.Content>
		</AlertDialog.Root>
	</Dialog.Content>
</Dialog.Root>
