import { profileSchema } from '#lib/users/public-profile.js';
import { buildProfile, saveProfileSettings } from '#lib/users/public-profile.server.js';
import { timezoneFromCookies } from '#lib/users/timezone.js';
import { fail } from '@sveltejs/kit';
import type { Actions } from './$types';
import { selectValidCourses } from '#lib/users/course-selection.js';
import { updateUserCourses } from '#lib/users/model.server.js';
export const actions: Actions = {
	updateProfile: async ({ request, locals, cookies }) => {
		if (!locals.userId || !locals.user)
			return fail(401, { profileError: 'Sign in to edit your profile.' });
		const form = await request.formData();
		const parsed = profileSchema.safeParse({
			username: form.get('username'),
			displayName: form.get('displayName'),
			bio: form.get('bio'),
			isPublic: form.get('isPublic') === 'yes',
			avatar: form.get('avatar'),
			sharedFields: form.getAll('sharedFields')
		});
		if (!parsed.success) return fail(400, { profileError: parsed.error.issues[0].message });
		const zone = timezoneFromCookies(cookies) ?? 'UTC';
		if (form.get('intent') === 'preview') {
			return {
				preview: await buildProfile(
					locals.userId,
					parsed.data,
					zone,
					new Date(locals.user.createdAt)
				)
			};
		}
		if (form.get('intent') !== 'save') return fail(400, { profileError: 'Choose an action.' });
		const saved = await saveProfileSettings(locals.userId, parsed.data, zone);
		if (!saved) return fail(409, { profileError: 'That username is taken. Try another.' });
		return { profileSaved: true };
	},
	updateCourses: async ({ request, locals }) => {
		const formData = await request.formData();
		const courses = selectValidCourses(formData.getAll('courses'));

		if (!courses) {
			return fail(400, { courseError: 'Choose at least one class.' });
		}

		await updateUserCourses(locals.userId!, courses);

		return { success: true };
	}
};
