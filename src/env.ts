import { defineEnvVars } from '@sveltejs/kit/env';

const optional = (input: string | undefined) => input;

export const variables = defineEnvVars({
	RESEND_WEBHOOK_SECRET: { schema: optional },
	CRON_SECRET: { schema: optional },
	PUBLIC_BASE_URL: { public: true, schema: optional },
	PUBLIC_FREEAPNOTES_URL: {
		public: true,
		schema: optional,
		description:
			'Origin of the Free AP Notes frontend (sister product). After successful sign-in/up on this app, browsers may be redirected to this origin (validated against it in the auth forms and trusted for Better Auth callbacks/CORS). Locally http://localhost:5174; in production, the Notes domain.'
	},
	OPENAI_API_KEY: { schema: optional },
	DICKIE_VOICE_IDS: { schema: optional },
	AI_GATEWAY_API_KEY: { schema: optional },
	VERCEL_OIDC_TOKEN: {
		schema: optional,
		description: 'Optional transitional AI Gateway credential; prefer AI_GATEWAY_API_KEY.'
	},
	POSTHOG_PERSONAL_API_KEY: { schema: optional },
	POSTHOG_PROJECT_ID: { schema: optional },
	POSTHOG_API_HOST: { schema: optional },
	PUBLIC_POSTHOG_PROJECT_TOKEN: { public: true, static: true },
	PUBLIC_POSTHOG_DEPLOYMENT: { public: true, static: true, schema: optional },
	PUBLIC_POSTHOG_HOST: { public: true, static: true },
	DATABASE_URL: { schema: optional },
	REDIS_URL: {
		schema: optional,
		description: 'TCP Redis connection URL (redis:// or rediss://). Prefer over Upstash REST.'
	},
	APP_ENV: {
		schema: optional,
		description:
			'Application environment: production | preview | development. Prefer over VERCEL_ENV on Railway.'
	},
	VERCEL_ENV: {
		schema: optional,
		description: 'Optional transitional env label; prefer APP_ENV.'
	},
	FLAG_PREVIEW_BETA: { schema: optional },
	FLAG_SUPPORTER_CODE_ONLY: {
		schema: optional,
		description: 'Replace new Supporter checkouts with code requests and redemption. Default off.'
	},
	FLAG_LIVE_QUIZZES: {
		schema: optional,
		description: 'Enable live quiz rooms when "true" or "1". Default off.'
	},
	FLAG_FRQ_PRACTICE: {
		schema: optional,
		description: 'Enable FRQ practice when "true" or "1". Default off.'
	},
	FLAG_FULL_LENGTH_EXAMS: {
		schema: optional,
		description: 'Enable full-length exams when "true" or "1". Default off.'
	},
	FLAG_STIMULUS_QUESTIONS: {
		schema: optional,
		description: 'Enable stimulus MCQs / Examfig when "true" or "1". Default off.'
	},
	REDIS_IDENTIFIER_SECRET: { schema: optional },
	PARALLEL_API_KEY: { schema: optional },
	AI_GATEWAY_BASE_URL: { schema: optional },
	BETTER_AUTH_ADMIN_USER_IDS: { schema: optional },
	PUBLIC_GOOGLE_CLIENT_ID: { public: true, static: true },
	PUBLIC_DESMOS_API_KEY: {
		public: true,
		schema: optional,
		description:
			'Desmos calculator API key. Request a hostname-scoped key at https://www.desmos.com/my-api. Public and runtime (not inlined at build); set for each deploy environment, then redeploy. Do not use the docs example key in production.'
	},
	RESEND_API_KEY: { static: true },
	RESEND_SIGNUP_SEGMENT_ID: { schema: optional },
	RESEND_FROM: { schema: optional },
	BETTER_AUTH_SECRET: { schema: optional },
	BETTER_AUTH_URL: { schema: optional },
	GOOGLE_CLIENT_ID: { schema: optional },
	GOOGLE_CLIENT_SECRET: { schema: optional },
	POLAR_ACCESS_TOKEN: { schema: optional },
	POLAR_WEBHOOK_SECRET: { schema: optional },
	POLAR_SERVER: {
		schema: optional,
		description: "Polar environment: 'sandbox' (default) or 'production'."
	},
	APP_BASE_URL: { schema: optional },
	WEBSITE_URL: { schema: optional },
	RAILWAY_PUBLIC_DOMAIN: {
		schema: optional,
		description: 'Railway-provided public hostname for this service (no scheme).'
	},
	RAILWAY_STATIC_URL: {
		schema: optional,
		description: 'Railway static/public URL if provided by the platform.'
	},
	S3_ENDPOINT: {
		schema: optional,
		description: 'S3-compatible endpoint URL (Railway Buckets / local RustFS).'
	},
	S3_BUCKET: {
		schema: optional,
		description: 'S3 bucket name for Coach images and private object storage.'
	},
	S3_REGION: {
		schema: optional,
		description: 'S3 region. Defaults to us-east-1.'
	},
	S3_ACCESS_KEY_ID: { schema: optional },
	S3_SECRET_ACCESS_KEY: { schema: optional }
});
