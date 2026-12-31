# Free AP Practice

Free AP Practice is a student-built SvelteKit app for generating AP practice questions, tracking progress, and studying with instant feedback. The project is founded and maintained by Ajay Saravanan.

The goal is straightforward: make AP prep feel faster, more personalized, and more accessible for students who do not want to pay for another prep subscription just to get quality practice.

## What's included

- Public marketing pages: landing, about, subjects, summer study guide, blog, stats, privacy, terms, and changelog.
- Authenticated app at `/app` for dashboard, practice, progress, question history, resources, and settings.
- SEO practice landing pages under `/practice/[...slug]` (class and unit pages with internal linking).
- AI-generated MCQs with an in-app tutor, bookmarks, and attempt history.
- Optional Super membership with Tutor memory.
- Public generation stats at `/stats` (backed by `/api/question/generation-stats`).
- Better Auth for email/password and Google sign-in (including Google One Tap when configured).
- SvelteKit API routes for questions, signed-in user data, tutoring, and bug reports.
- Markdown blog posts in `src/content/blog/`; question content is stored in PostgreSQL for practice, bookmarks, and history.

## Tech stack

- SvelteKit + Svelte 5
- TypeScript
- Tailwind CSS
- PostgreSQL + Drizzle ORM (`pg` Pool / node-postgres over TCP)
- [Better Auth](https://www.better-auth.com/) for sessions, email flows, and OAuth
- [AI SDK](https://sdk.vercel.ai/) with an OpenAI-compatible gateway for question generation and tutor responses (OpenAI or [LM Studio](https://lmstudio.ai/) locally)
- Resend for transactional email
- S3-compatible storage for Coach images (Railway buckets) and optional legacy imports
- Plan grants and a provider-agnostic subscription mirror for Super, Mem0 for optional tutor memory, and TCP Redis for short-lived AI controls
- Railway for deployment (`@sveltejs/adapter-node`)

## Getting started

### Prerequisites

- Node.js 24+
- [pnpm](https://pnpm.io/) 12 (via Corepack: `corepack enable`)
- PostgreSQL (local Compose or Railway Postgres) and optional Redis

### Setup

1. Install dependencies:

   ```sh
   pnpm install
   ```

2. Copy the example env file and fill in your values:

   ```sh
   cp .env.example .env
   ```

3. (Optional) Start local PostgreSQL and Redis services with `compose.yaml`:

   ```sh
   docker compose up -d
   ```

   Point `DATABASE_URL` at the Compose Postgres service:
   `postgresql://postgres:password@127.0.0.1:5432/freeappractice`. Production uses
   the Railway Postgres plugin URL (same TCP `postgresql://` shape).

4. Start the dev server:

   ```sh
   pnpm dev
   ```

5. Build for production:

   ```sh
   pnpm run build
   ```

6. Apply pending schema migrations (when `drizzle/` SQL changed):

   ```sh
   pnpm run db:apply
   ```

   Point `DATABASE_URL` at the intended database before running. On push to
   `main` or `staging`, CI can apply migrations when `DATABASE_URL` /
   `STAGING_DATABASE_URL` secrets are set. On `update/2.0.0-canary`, CI only
   verifies migrations; Railway applies them with the pre-deploy command.

7. Run the unit test suite:

   ```sh
   pnpm test:unit
   ```

8. Run the deployed question-generation smoke test:

   ```sh
   SMOKE_BASE_URL=https://staging.example.com pnpm run smoke:question
   ```

   This checks the public practice page and the same `POST /api/question` path used by the
   browser. It retries temporary pool-warming responses and verifies that the returned question
   has a prompt, four A–D choices, a correct answer, and a question ID. Set `SMOKE_CLASS` and
   `SMOKE_UNIT` when checking another supported course or unit.

### Useful scripts

| Command                     | Purpose                                        |
| --------------------------- | ---------------------------------------------- |
| `pnpm check`                | Type-check with `svelte-check`                 |
| `pnpm test:unit`            | Run Vitest unit tests                          |
| `pnpm run db:apply`         | Apply committed Drizzle migrations to Postgres |
| `pnpm lint` / `pnpm format` | Oxlint and Prettier                            |

## Environment variables

Copy `.env.example` to `.env`. Required for a working local setup:

| Variable              | Purpose                                                                        |
| --------------------- | ------------------------------------------------------------------------------ |
| `DATABASE_URL`        | PostgreSQL TCP connection string used by Drizzle (`pg` Pool)                   |
| `BETTER_AUTH_SECRET`  | Session signing secret (min 32 chars; generate with `openssl rand -base64 32`) |
| `BETTER_AUTH_URL`     | App base URL for auth callbacks (e.g. `http://localhost:5173`)                 |
| `AI_GATEWAY_API_KEY`  | AI Gateway API key (OpenAI-compatible)                                         |
| `AI_GATEWAY_BASE_URL` | Optional; defaults to `https://ai-gateway.vercel.sh/v1`                        |
| `REDIS_URL`           | TCP Redis URL for rate limits (`redis://` / `rediss://`)                       |

Model choices are owned by their domains: agent, tutor, question generation,
grading, and memory. SDK callers use provider/model identifiers directly.

Commonly needed for full functionality:

| Variable                                                                                | Purpose                                                                                            |
| --------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET`                                             | Google OAuth                                                                                       |
| `PUBLIC_GOOGLE_CLIENT_ID`                                                               | Google One Tap on the client                                                                       |
| `RESEND_API_KEY` / `RESEND_FROM`                                                        | Transactional email                                                                                |
| `S3_ENDPOINT` / `S3_BUCKET` / `S3_REGION` / `S3_ACCESS_KEY_ID` / `S3_SECRET_ACCESS_KEY` | Private Coach image storage (Railway Buckets / S3-compatible)                                      |
| `AWS_ACCESS_KEY_ID` / `AWS_SECRET_ACCESS_KEY` / `AWS_REGION` / `AWS_S3_BUCKET`          | Optional legacy S3 import tooling                                                                  |
| `AWS_SESSION_TOKEN`                                                                     | Optional temporary/assumed-role credentials                                                        |
| `PUBLIC_BASE_URL`                                                                       | Canonical site URL                                                                                 |
| `PUBLIC_DESMOS_API_KEY`                                                                 | In-app Desmos calculator (runtime public env; hostname-scoped key from desmos.com/my-api)          |
| `GITHUB_BUG_REPORT_TOKEN`                                                               | GitHub Issues API for in-app bug reports                                                           |
| `CRON_SECRET`                                                                           | Secures Railway cron routes (`Authorization: Bearer …`); required in production for scheduled jobs |
| `POSTHOG_FLAGS_SECRET` | Optional server-only key for local feature flag evaluation (`feature_flag:read`) |

### Feature flags

Manage the six server flags in [PostHog](https://us.posthog.com/project/486732/feature-flags).
Target the person property `app_deployment` with `prod`, `v2`, or `development`.
Development uses `development`. Other builds use `PUBLIC_POSTHOG_DEPLOYMENT` when set,
otherwise the v2 Railway hostname selects `v2` and everything else uses `prod`.
Each deployment shares one synthetic identity, so percentage rollouts apply to deployments,
not individual students. Set a release condition to 100% to enable it for everyone in that group.

The server caches results for 30 seconds per process. Without `POSTHOG_FLAGS_SECRET`,
the SDK evaluates remotely with the public project token. An unavailable service leaves
the previous snapshot in place. Cold starts default to off. The preview database sync job
still requires its separate `FLAG_PREVIEW_BETA=true` write guard.

#### Per-person rollouts and experiments

Use a separate PostHog key for each user rollout or experiment. The six deployment
keys above are reserved. Choose a boolean flag for a percentage rollout or an experiment
with named variants and a conversion metric for an A/B test. Match the evaluation runtime
to the surface. Add an `app_deployment` condition to limit a test to v2.

- Browser UI: import `visitorFlag` from `#lib/client/posthog-analytics.js`. In the component
  shown to eligible visitors, declare `const copy = visitorFlag('practice-copy')` and
  branch on `$copy === 'test'`. The store subscribes through Svelte and uses PostHog's
  anonymous ID until identification. Login can change the assignment. Browser analytics
  are disabled in local dev.
- Server: import `getUserFlag` from `#lib/flags.js`. In an authenticated handler, use
  `const enabled = (await getUserFlag(event, 'practice-hints')) === true`.
  The server takes the user ID from locals and shares one evaluation per request.
  Local development suppresses exposure events. Keep authorization checks independent.

Both APIs require analytics consent. Handle `undefined` as the baseline and compare
variant names explicitly, since even `'control'` is truthy. The SDK tracks exposure
when you read a decision. Avoid speculative reads in preloads or hidden components.
For server decisions, pass the result to the UI instead of evaluating the same key
again. Use trusted, fixed flag keys and never expose an arbitrary flag lookup endpoint.

### Dickie personalization configuration

Dickie and tutor memory are available to signed-in students aged 13 or older.
Configure `DATABASE_URL`, `AI_GATEWAY_API_KEY`, `REDIS_URL`, and
`REDIS_IDENTIFIER_SECRET`. Enable the pgvector extension and apply the Drizzle migrations to
each database before enabling memory.

Tutor memory uses the Mem0 OSS SDK with AI Gateway extraction/embeddings and pgvector storage. The app
keeps Development, Preview, and Production memories isolated with deployment-scoped table names and metadata.

Redis (TCP via `REDIS_URL`) supports disposable rate limits. Question-selection and grading logic do not
use Redis. For local Redis testing, point `REDIS_URL` at a local Redis server
(for example `redis://127.0.0.1:6379`).

Pool fill targets, leases, and daily LLM budget are coded in `src/lib/question-bank/pool-constants.ts` (not env). See `docs/question-pool-runbook.md`.

Dickie is offline. Existing conversations, audit records, and image metadata remain in Postgres.
Configure `S3_*` for account deletion and orphaned attachment cleanup.

### AI Gateway

Model traffic goes through an OpenAI-compatible AI Gateway. Set
`AI_GATEWAY_API_KEY` (and optionally `AI_GATEWAY_BASE_URL`). Model slugs live alongside each domain’s implementation as `provider/model` strings (for example `openai/gpt-6-luna`).

## API overview

Routes live under `src/routes/api` as SvelteKit server endpoints.

### Authentication (Better Auth)

All auth flows are handled by Better Auth at `/api/auth/*` (sign-up, sign-in, sign-out, email verification, password reset, Google OAuth, session management, account deletion, and email change). Use the Better Auth client in `src/lib/auth/client.ts` from the browser; do not call legacy `/api/auth/register` or `/api/auth/login` endpoints — those were removed in v1.4.1.

### Signed-in user data (`/api/me/*`)

These routes require an active Better Auth session:

| Method | Route                    | Description                                                                                                        |
| ------ | ------------------------ | ------------------------------------------------------------------------------------------------------------------ |
| `GET`  | `/api/me/stats`          | User practice statistics                                                                                           |
| `GET`  | `/api/me/progress`       | Progress by subject/unit                                                                                           |
| `GET`  | `/api/me/history`        | Paginated MCQ attempt history. Query params: `page` (default 1), `limit` (default 50, max 200), optional `apClass` |
| `POST` | `/api/me/record-attempt` | Record an answer attempt                                                                                           |
| `GET`  | `/api/me/bookmarks`      | List bookmarked questions                                                                                          |
| `POST` | `/api/me/bookmarks`      | Add or remove a bookmark                                                                                           |

### Questions

| Method | Route                            | Description                                |
| ------ | -------------------------------- | ------------------------------------------ |
| `POST` | `/api/question`                  | Select an active AP question from the pool |
| `GET`  | `/api/question/generation-stats` | Public read-only generation counters       |

### Other

| Method | Route                               | Description                                               |
| ------ | ----------------------------------- | --------------------------------------------------------- |
| `POST` | `/api/tutor/chat`, `/api/tutor/frq` | AI tutor assistant                                        |
| `POST` | `/api/bug-report`                   | Submit bug reports as GitHub Issues (rate-limited per IP) |
| `GET`  | `/health`                           | Health check                                              |

Optional PostHog product analytics load only after a user opts in inside the app.

## Bug reports

The in-app bug report form creates GitHub Issues in this repository via the GitHub Issues API.

- Reports are labeled automatically with `bug` and a severity label.
- A server-side per-IP rate limit reduces spam.
- Set `GITHUB_BUG_REPORT_TOKEN` with **Issues: Read & Write** access scoped to this repository.

## Deployment

Deploy to [Railway](https://railway.app/) with `@sveltejs/adapter-node`.

1. Create a Railway project with a web service, Postgres, and Redis. Attach a private bucket for Coach images.
2. Set production environment variables (at minimum `DATABASE_URL`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `AI_GATEWAY_API_KEY`, `REDIS_URL`, and `CRON_SECRET`). Use a standard TCP `postgresql://` URL.
3. Optionally keep GitHub Actions `DATABASE_URL` / `STAGING_DATABASE_URL` secrets so pushes to `main` / `staging` run `pnpm run db:apply` and idempotent backfills. On `update/2.0.0-canary`, Railway runs `pnpm run db:apply` as the pre-deploy command (`railway.toml`); do not also apply those migrations from GitHub Actions.
4. Build with `pnpm run build` and start with `node build` (see `railway.toml`).
5. Add Railway cron services that invoke `/api/cron/*` with `CRON_SECRET`.

`BETTER_AUTH_URL` and `PUBLIC_BASE_URL` must match your production domain. Railway may also inject `RAILWAY_PUBLIC_DOMAIN` for trusted origins.

## Branding & usage

The **Freeappractice** name, logo, and brand identity are proprietary and are exclusively reserved for Ajay Saravanan. The source code is open, but the brand is not.

### What you are welcome to do

- Star or like the repository
- Fork the repository and use the code as a starting point for your own project
- Open pull requests, report bugs, and contribute improvements back to this repository

### What is not permitted

- Launching any public site, app, or service under the name **Freeappractice**, **Free AP Practice**, or any confusingly similar name or branding
- Creating a derivative product that implies it is Freeappractice or a related official product
- Claiming any affiliation, endorsement, or partnership with Freeappractice or Ajay Saravanan without explicit written permission

If you fork the code to build something of your own, give it a completely different name and make it clear that it is an independent project unrelated to Freeappractice.

## Notes

- Question generation and grading are API-driven; the UI is fully SvelteKit.
- The landing page routes authenticated users into `/app`.
- The blog and summer study guide are meant to bridge reading content with active practice.
- Practice landing pages and the stats page are public; signed-in features live under `/app`.
