<script lang="ts">
	import SupporterBadge from '#lib/components/app/supporter-badge.svelte';
	import { resolve } from '$app/paths';
	import { refreshAll } from '$app/navigation';
	import { enhance } from '$app/forms';
	import { untrack } from 'svelte';
	import { fromAction } from 'svelte/attachments';
	import { Button } from '#lib/components/ui/button/index.js';
	import { SettingsItem, SettingsSection } from '#lib/components/settings/index.js';

	import { Input } from '#lib/components/ui/input/index.js';
	import { Textarea } from '#lib/components/ui/textarea/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';
	import { avatars, profileFields } from '#lib/users/public-profile.js';
	import type { PageData, ActionData } from './$types';

	const enhanceSettings = enhance<NonNullable<ActionData>, NonNullable<ActionData>>;
	let form = $state<ActionData | null>(null);
	let { settings }: { settings: NonNullable<PageData['settings']>['publicProfile'] } = $props();
	let draft = $state(untrack(() => ({ ...settings, sharedFields: [...settings.sharedFields] })));
	let busy = $state(false);
	let changed = $state(false);
	const preview = $derived(!changed && form?.preview);
</script>

<SettingsSection
	level="page"
	id="profile"
	headingId="settings-profile"
	title="Profile"
	description="Your public profile and what others can see."
	class="scroll-mt-24"
>
	{#snippet action()}
		{#if settings.isPublic && settings.username}
			<Button
				variant="outline"
				size="sm"
				href={resolve('/(marketing)/profile/[slug]', { slug: settings.username })}
			>
				View profile
			</Button>
		{/if}
	{/snippet}

	<form
		method="POST"
		action={resolve('app/settings?/updateProfile')}
		class="ph-mask-pii flex flex-col gap-8"
		oninput={() => (changed = true)}
		{@attach fromAction(enhanceSettings, () => () => {
			busy = true;
			return async ({ update, result }) => {
				try {
					if (result.type !== 'success' && result.type !== 'failure') return await update();
					form = result.data ?? null;
					if (result.type === 'success' && result.data?.profileSaved) {
						await refreshAll();
						draft.username = draft.username.trim().toLowerCase();
					}
					changed = false;
				} finally {
					busy = false;
				}
			};
		})}
	>
		<fieldset disabled={busy} class="flex min-w-0 flex-col gap-8">
			<SettingsSection>
				<SettingsItem
					title="Public profile"
					description="{settings.isPublic
						? 'Your profile is currently public.'
						: 'Your profile is currently private.'} Once public, anyone can see your username, avatar and any details you add below."
					controlId="public-profile"
				>
					<Switch
						id="public-profile"
						bind:checked={draft.isPublic}
						onCheckedChange={() => (changed = true)}
						disabled={busy}
					/>
					<input type="hidden" name="isPublic" value={draft.isPublic ? 'yes' : 'no'} />
				</SettingsItem>
				<div class="grid gap-4 py-4 sm:grid-cols-2">
					<div class="flex flex-col gap-2">
						<Label for="profile-username">Username</Label>
						<Input
							id="profile-username"
							name="username"
							bind:value={draft.username}
							required={draft.isPublic}
							maxlength={24}
							autocapitalize="none"
							spellcheck={false}
						/>
						<p class="text-xs text-muted-foreground">
							3–24 letters, numbers or underscores. Saved in lowercase.
						</p>
					</div>
					<div class="flex flex-col gap-2">
						<Label for="profile-name">Display name (optional)</Label>
						<Input
							id="profile-name"
							name="displayName"
							bind:value={draft.displayName}
							maxlength={64}
							placeholder="Nickname"
						/>
					</div>
				</div>
				<fieldset class="py-4">
					<legend class="mb-2 text-sm font-medium">Avatar</legend>
					<div class="flex flex-wrap gap-2">
						{#each avatars as avatar (avatar)}
							<label
								class="cursor-pointer rounded-lg border p-2 text-xl has-checked:border-primary has-checked:bg-muted has-focus-visible:ring-2"
							>
								<input
									type="radio"
									class="sr-only"
									name="avatar"
									value={avatar}
									bind:group={draft.avatar}
								/>{avatar}
							</label>
						{/each}
					</div>
				</fieldset>
				<div class="flex flex-col gap-2 py-4">
					<Label for="profile-bio">Bio (optional)</Label>
					<Textarea
						id="profile-bio"
						name="bio"
						maxlength={160}
						bind:value={draft.bio}
						placeholder="What are you working toward?"
					/>
					<p class="text-xs text-muted-foreground">
						Leave out your school, contact details and other personal information.
					</p>
				</div>
			</SettingsSection>

			<SettingsSection title="Share on my profile">
				{#each Object.entries(profileFields) as [key, label] (key)}
					<SettingsItem title={label} controlId={'share-' + key}>
						<Switch
							id={'share-' + key}
							disabled={busy}
							checked={draft.sharedFields.includes(key)}
							onCheckedChange={(checked) => {
								draft.sharedFields = checked
									? [...draft.sharedFields, key]
									: draft.sharedFields.filter((f) => f !== key);
								changed = true;
							}}
						/>
						{#if draft.sharedFields.includes(key)}<input
								type="hidden"
								name="sharedFields"
								value={key}
							/>{/if}
					</SettingsItem>
				{/each}
			</SettingsSection>

			{#if preview}
				<div class="flex flex-col gap-2 rounded-lg bg-muted p-4 text-sm wrap-anywhere">
					<p class="text-xs font-medium text-muted-foreground">
						Public preview · Changes have not been saved
					</p>
					<p class="font-semibold">
						{preview.avatar}
						{preview.displayName ?? ''} @{preview.username || 'username'}
						{#if preview.supporter}<SupporterBadge />{/if}
					</p>
					{#if preview.bio}<p class="whitespace-pre-line">{preview.bio}</p>{/if}
					{#if preview.courses}<p>{preview.courses.join(' · ') || 'No courses yet'}</p>{/if}
					{#if preview.questions !== undefined}<p>
							{preview.questions} questions answered
						</p>{/if}
					{#if preview.streak !== undefined}<p>{preview.streak}-day streak</p>{/if}
					{#if preview.activity}<details>
							<summary class="cursor-pointer">
								Daily practice · {preview.activity.length} active days in the last 90 days
							</summary>
							<div class="max-h-32 overflow-auto">
								{#each preview.activity as day (day.day)}<p>
										{day.day} · {day.total} answered
									</p>{/each}
							</div>
						</details>{/if}
					{#if preview.badges}<p>
							{preview.badges.length
								? preview.badges.map((n) => n + ' questions').join(' · ')
								: 'No milestones yet'}
						</p>{/if}
					{#if preview.memberSince}<p>Member since {preview.memberSince}</p>{/if}
				</div>
			{/if}
			{#if !changed && form?.profileError}<p role="alert" class="text-sm text-destructive">
					{form.profileError}
				</p>
			{:else if !changed && form?.profileSaved}<p role="status" class="text-sm">
					Profile saved.
				</p>{/if}
			<div class="flex flex-wrap gap-2">
				<Button type="submit" name="intent" value="preview" variant="outline" size="sm">
					Preview
				</Button>
				<Button type="submit" name="intent" value="save" size="sm">
					{draft.isPublic !== settings.isPublic
						? draft.isPublic
							? 'Publish profile'
							: 'Make private'
						: 'Save profile'}
				</Button>
			</div>
		</fieldset>
	</form>
</SettingsSection>
