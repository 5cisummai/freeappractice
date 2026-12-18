import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (input: string | undefined) => input;

export const variables = defineEnvVars({
	FLAGS_SECRET: { schema: optional },
	RESEND_WEBHOOK_SECRET: { schema: optional },
	CRON_SECRET: { schema: optional },
	PUBLIC_BASE_URL: { public: true, schema: optional },
	PUBLIC_FREEAPNOTES_URL: {
		public: true,
		schema: optional,
		description:
			'Origin of the Free AP Notes frontend (sister product). After successful sign-in/up on this app, browsers may be redirected to this origin (validated against it in the auth forms and trusted for Better Auth callbacks/CORS). Locally http://localhost:5174; in production, the Notes domain.'
	},
	AI_GATEWAY_API_KEY: { schema: optional },
	VERCEL_OIDC_TOKEN: { schema: optional },
	POSTHOG_PERSONAL_API_KEY: { schema: optional },
	POSTHOG_PROJECT_ID: { schema: optional },
	POSTHOG_API_HOST: { schema: optional },
	PUBLIC_POSTHOG_PROJECT_TOKEN: { public: true, static: true },
	PUBLIC_POSTHOG_HOST: { public: true, static: true },
	DATABASE_URL: { schema: optional },
	KV_REST_API_URL: { schema: optional },
	KV_REST_API_TOKEN: { schema: optional },
	VERCEL_ENV: { schema: optional },
	REDIS_IDENTIFIER_SECRET: { schema: optional },
	QUESTION_QUALITY_ADMIN_TOKEN: { schema: optional },
	AI_GATEWAY_BASE_URL: { schema: optional },
	QUESTION_QUALITY_WEB_SEARCH_CONTEXT_SIZE: { schema: optional },
	QUESTION_QUALITY_MAX_OUTPUT_TOKENS: { schema: optional },
	QUESTION_QUALITY_CONFIDENCE_THRESHOLD: { schema: optional },
	QUESTION_QUALITY_BATCH_SIZE: { schema: optional },
	QUESTION_QUALITY_MAX_QUEUED_TOKENS: { schema: optional },
	QUESTION_QUALITY_BATCH_INPUT_USD_PER_MILLION: { schema: optional },
	QUESTION_QUALITY_BATCH_OUTPUT_USD_PER_MILLION: { schema: optional },
	QUESTION_QUALITY_REASONING_EFFORT: { schema: optional },
	STRIPE_SUPER_MONTHLY_PRICE_ID: { schema: optional },
	STRIPE_SUPER_ANNUAL_PRICE_ID: { schema: optional },
	STRIPE_WEBHOOK_SECRET: { schema: optional },
	STRIPE_SECRET_KEY: { schema: optional },
	BETTER_AUTH_ADMIN_USER_IDS: { schema: optional },
	PUBLIC_GOOGLE_CLIENT_ID: { public: true, static: true },
	PUBLIC_DESMOS_API_KEY: {
		public: true,
		schema: optional,
		description:
			'Desmos calculator API key. Request a hostname-scoped key at https://www.desmos.com/my-api. Public and runtime (not inlined at build); set it on Vercel for Production, Preview, and Development, then redeploy. Do not use the docs example key in production.'
	},
	RESEND_API_KEY: { static: true },
	RESEND_SIGNUP_SEGMENT_ID: { schema: optional },
	RESEND_FROM: { schema: optional },
	BETTER_AUTH_SECRET: { schema: optional },
	BETTER_AUTH_URL: { schema: optional },
	GOOGLE_CLIENT_ID: { schema: optional },
	GOOGLE_CLIENT_SECRET: { schema: optional },
	APP_BASE_URL: { schema: optional },
	WEBSITE_URL: { schema: optional },
	VERCEL_URL: { schema: optional },
	VERCEL_BRANCH_URL: { schema: optional },
	VERCEL_PROJECT_PRODUCTION_URL: { schema: optional },
	PARALLEL_API_KEY: { schema: optional },
	COACH_IMAGE_S3_ENDPOINT: { schema: optional },
	COACH_IMAGE_S3_ACCESS_KEY: { schema: optional },
	COACH_IMAGE_S3_SECRET_KEY: { schema: optional },
	COACH_IMAGE_S3_BUCKET: { schema: optional }
});
