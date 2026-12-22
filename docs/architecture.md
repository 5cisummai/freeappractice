# Architecture

Reviewed against the working tree on 2026-11-03. This document describes the main boundaries; the linked code owns exact behavior and configuration.

## Application structure

Free AP Practice is a Bun/TypeScript application built with SvelteKit, Svelte 5, and Tailwind CSS, deployed to Vercel. Web pages and HTTP APIs share domain functions. Neon PostgreSQL is the application database, accessed through Drizzle and the Neon HTTP adapter.

```mermaid
flowchart TD
    Web[Web pages] --> Routes[SvelteKit loaders, actions, and API routes]
    Routes --> Auth[Better Auth and access checks]
    Routes --> Domains[Domain functions]
    Domains --> Neon[(Neon PostgreSQL)]
    Domains --> Gateway[AI Gateway]
    Domains --> Redis[Upstash Redis controls]
    Domains --> Blob[Private Coach image storage]
    Auth --> Neon
    Auth --> Mail[Resend]
    Domains --> Billing[Plans]
```

| Location                | Responsibility                                                                                      |
| ----------------------- | --------------------------------------------------------------------------------------------------- |
| `src/routes`            | Marketing pages, authenticated product pages, loaders, actions, APIs, and cron/webhook entry points |
| `src/lib/auth`          | Better Auth and session helpers                                                                     |
| `src/lib/catalog`       | Course data, source provenance, and practice pages                                                  |
| `src/lib/question-bank` | MCQ/FRQ inventory, serving, generation, refill, and human quality labels                            |
| `src/lib/grading/frq`   | FRQ submissions and grading                                                                         |
| `src/lib/users`         | Profiles, attempts, practice sessions, progress, history, and practice context                      |
| `src/lib/agent`         | Conversation persistence, attachment cleanup, study plans, and memory controls                      |
| `src/lib/tutor`         | Question-specific tutoring                                                                          |
| `src/lib/billing`       | Plan registry, Polar subscription sync, grants, and access resolution                               |
| `src/lib/server/neon`   | Database adapter and Drizzle schemas                                                                |

Domain functions enforce business rules and resource permissions and access Drizzle directly. Route wrappers resolve identity, parse inputs, map outcomes to HTTP/form responses, and handle cookies, streaming, and request analytics. Keep ordinary domain functions independent of a SvelteKit request event where practical.

## Requests and identity

[Server hooks](../src/hooks.server.ts) compose Sentry, Vercel Flags, the PostHog proxy, session resolution, API rate limiting, account age gates, response headers, and request logging. Better Auth supports web sessions using cookies.

[Request policy](../src/lib/server/request-policy.server.ts) skips eager session lookup for public marketing GETs, the public course catalog, email-delivery status reads, Resend webhooks, and anonymous MCQ POSTs at `/api/question` and `/api/questions/batch`. The MCQ POSTs and Resend webhook also skip the global API limiter. Route-level authentication and authorization still apply where required; authenticated route helpers can resolve a session when hooks skipped lookup.

Account surfaces require a stored 13+ confirmation, with explicit onboarding/auth exemptions. The app layout handles authenticated navigation and onboarding. API responses passing through the hook receive private, no-store cache headers; the public homepage has separate CDN caching rules. Inspect hooks before relying on an endpoint's cache behavior.

## Question library and practice

Canonical MCQ and FRQ bodies live as typed JSONB in Neon `content` tables, alongside indexed serving metadata and the question registry. Practice requests select existing inventory. They do not synchronously generate replacement questions. Empty buckets return a warming response and request asynchronous refill; database failures return an unavailable response.

Refill state, bucket write locks, leases, and generation budgets live in `ops`. Workers generate questions through AI Gateway and persist them to the library. Pool targets and budgets are defined in [pool constants](../src/lib/question-bank/pool-constants.ts) and catalog data; use those sources rather than copying target counts into documentation. Serving questions does not consume or delete library rows.

MCQ attempts, quizzes, exams, FRQ responses/grades, bookmarks, and practice sessions are stored separately from question content. History and saved practice resolve question references through the canonical library. FRQ grading and question-specific tutor requests invoke AI independently of question serving.

Available operational commands in `package.json` include:

- `pool:fill` and `pool:reconcile` for inventory operations.
- `pool:retire` for explicit retirement, with an impact report and confirmation token.
- `questions:preview` for generation previews.

Read each command's options before running it against a database. Retiring inventory can temporarily leave affected practice buckets unavailable.

## Practice and shared quizzes

Practice attempts, progress, bookmarks, and sessions are stored per user. Shared practice quizzes are public slug links under `src/lib/shared-practice` (`/q/{slug}`), independent of any group or classroom.

Super access is evaluated per user and capability.

## Tutor and Super

Tutor provides question-specific help. Dickie is offline. Its conversation store, audit records, and attachment metadata remain available for reconnection. Existing study plans still support task completion.

AI calls use the shared [gateway credential helper](../src/lib/server/gateway-credentials.server.ts), with model selection owned by the relevant domain modules. Access checks combine feature flags, account preferences, age confirmation, plan capabilities, and usage controls.

Opt-in long-term learning memory uses Mem0 OSS with Neon PGVector through the [Neon HTTP adapter](../src/lib/agent/memory/neon-http-pgvector.server.ts). Memory tables are separated into development, preview, and production, and filtered by a per-user pseudonymous ID. Upstash Redis supports transient rate/usage controls; it is not the memory vector store.

## Persistence and integrations

| Store or service          | Role                                                                                             |
| ------------------------- | ------------------------------------------------------------------------------------------------ |
| Neon `auth`               | Accounts, sessions, and subscription records                                                     |
| Neon `app`                | User activity, profiles, conversations, plans, billing access, attachment metadata, and feedback |
| Neon `content`            | Question library, quality labels, student question reports, and generation statistics            |
| Neon `ops`                | Durable refill coordination, generation budgets, and cleanup jobs                                |
| Neon public memory tables | Environment-scoped Mem0 vectors, payloads, and entities                                          |
| Neon `feedback_analytics` | Restricted views exported for feedback reporting                                                 |
| Vercel Blob               | Private Coach images; public AP Art History reference images use a separate store                |
| Upstash Redis             | Short-lived API, tutor, and agent controls                                                       |
| AI Gateway                | Question generation, grading, Tutor responses, and memory model calls                            |
| Plans / Resend            | Plan grants, subscription mirror, and transactional email                                        |
| PostHog / Sentry          | Product analytics, operational metrics, and error monitoring                                     |

Schema definitions are under `src/lib/server/neon/schema/`. Do not assume a database schema name from a feature name; use the exported table definition.

## Deployment and maintenance

Vercel serverless requests cannot rely on durable local files or shared process memory. Persist coordination and retry state in the database or the appropriate external store. Use the background-task helpers for request-lifetime work, and durable jobs for work that must survive a failed invocation.

[vercel.json](../vercel.json) schedules question-pool processing hourly and Super maintenance daily at 03:30 UTC. Maintenance handles retention and pending account cleanup. Cron handlers own authentication and execution bounds.

[CI](../.github/workflows/ci.yml) runs quality/build checks and applies migrations on the configured main/staging delivery paths, followed by the idempotent AP Art History CSV sync. The CSV under `docs/research/` is an operational input and must remain available. Follow the [database migration guide](database-migrations.md) for baseline adoption and schema changes.

For analytics exports, see the [PostHog feedback integration](integrations/posthog-feedback.md). Feature rollouts use the existing Vercel Flags definitions in `src/lib/flags.ts`.
