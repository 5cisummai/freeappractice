import { expect, it, vi } from 'vitest';
import { profileSchema } from '#lib/users/public-profile.js';
import { buildProfile } from '#lib/users/public-profile.server.js';

vi.mock('#lib/server/neon/db.js', () => ({
	getNeonDatabase: () => ({
		execute: async () => ({
			rows: [
				{ day: null, total: 48 },
				{ day: '2026-05-02', total: 3 }
			]
		})
	})
}));
vi.mock('#lib/users/model.server.js', () => ({ getUserCourses: vi.fn() }));

const profile = {
	username: 'student',
	avatar: '📚',
	displayName: '',
	bio: '',
	isPublic: false,
	sharedFields: []
};
const joined = new Date('2026-02-12T00:00:00Z');

it('normalizes usernames and requires a valid handle to publish', () => {
	expect(profileSchema.parse({ ...profile, username: ' Student ' }).username).toBe('student');
	expect(profileSchema.safeParse({ ...profile, username: '' }).success).toBe(true);
	for (const username of ['', 'ab', 'a/b', 'a'.repeat(25)]) {
		expect(profileSchema.safeParse({ ...profile, isPublic: true, username }).success).toBe(false);
	}
	expect(profileSchema.safeParse({ ...profile, sharedFields: ['email'] }).success).toBe(false);
});

it('exposes only the chosen identity by default', async () => {
	const row = { ...profile, userId: 'private-id', email: 'private@example.com', isPublic: true };
	expect(await buildProfile(row.userId, row, 'UTC', joined)).toEqual({
		username: 'student',
		avatar: '📚'
	});
});

it('keeps lifetime totals and older activity out of opted-in badges and daily counts', async () => {
	expect(
		await buildProfile(
			'id',
			{ ...profile, sharedFields: ['badges', 'activity', 'memberSince'] },
			'UTC',
			joined
		)
	).toEqual({
		username: 'student',
		avatar: '📚',
		badges: [10, 50],
		activity: [{ day: '2026-05-02', total: 3 }],
		memberSince: '2026-02'
	});
});
