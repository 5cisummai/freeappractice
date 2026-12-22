import { z } from 'zod';

export const avatars = ['📚', '🦉', '🚀', '🌱', '🔬', '🎨', '🪐', '🎓'] as const;
export const profileFields = {
	courses: 'AP courses',
	questions: 'Questions answered',
	streak: 'Current study streak',
	activity: 'Daily practice counts (last 90 days)',
	badges: 'Question milestones',
	supporter: 'Supporter badge (active Supporters only)',
	memberSince: 'Member since'
};
export const usernameSchema = z
	.string()
	.trim()
	.toLowerCase()
	.regex(/^[a-z0-9_]{3,24}$/, 'Use 3–24 letters, numbers or underscores.');
export const profileSchema = z
	.object({
		username: usernameSchema.or(z.literal('')),
		isPublic: z.boolean(),
		displayName: z.string().trim().max(64),
		bio: z.string().trim().max(160),
		avatar: z.enum(avatars),
		sharedFields: z
			.array(z.enum(Object.keys(profileFields) as (keyof typeof profileFields)[]))
			.max(Object.keys(profileFields).length)
	})
	.refine((p) => !p.isPublic || p.username, 'Choose a username before publishing.');
export type ProfileSettings = z.infer<typeof profileSchema>;
