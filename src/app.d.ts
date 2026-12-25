import type { Session, User } from 'better-auth/db';
import type { TutorProfileView } from '#lib/dickie/personalization/types.js';
import type { PlanAccess } from '#lib/billing/types.js';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces

interface ImportMetaEnv {
	/** Google OAuth client ID for One Tap sign-in on login/signup pages. */
	readonly PUBLIC_GOOGLE_CLIENT_ID?: string;
}

declare global {
	interface ImportMeta {
		readonly env: ImportMetaEnv;
	}
	namespace App {
		// interface Error {}
		interface Locals {
			userId?: string;
			user?: User;
			session?: Session;
			sessionResolved?: boolean;
			ageConfirmedAt?: Promise<Date | null>;
			tutorProfileView?: Promise<TutorProfileView>;
			assistantFeaturesEnabled?: Promise<boolean>;
			planAccess?: Promise<PlanAccess>;
		}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}

	interface Window {
		googleScriptInitialized?: boolean;
		google?: {
			accounts?: {
				id?: {
					cancel?: () => void;
				};
			};
		};
	}
}

export {};
