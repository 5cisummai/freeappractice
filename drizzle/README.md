# PostgreSQL schema migrations

The application database is PostgreSQL reached through a `pg` Pool and Drizzle's `node-postgres` adapter. Set `DATABASE_URL` to a standard `postgresql://…` connection string (local Compose, Railway Postgres, or another TCP Postgres).

`src/lib/server/db/schema.ts` is the source of truth. Review generated SQL before applying it. Production changes must use committed migration files; do not use `drizzle-kit push` against production.

Generate and apply:

1. `pnpm run db:generate` — write SQL under `drizzle/` from schema changes.
2. Review the generated migration.
3. `pnpm run db:apply` — apply committed SQL to `DATABASE_URL` (locally, or on Railway pre-deploy). Pushes to `main` / `staging` can still apply from CI; `update/2.0.0-canary` verifies migrations in CI and applies them on Railway. See [database migrations](../docs/database-migrations.md) for the rewritten-0002 checksum exception.

The history through release 1.9.4 is consolidated into one generated baseline. See [baseline adoption and recovery](../docs/database-migrations.md) before applying it to an existing database.

## Upgrading to 2.0

After `0009`, apply `0010_release_2_0` with the project runner. It preserves the existing billing, grant, and usage data through table and column renames. The old application expects the previous names, so coordinate the cutover with the application rollout.

The release file combines the four original canary migrations and the account-bound beta offer change. The runner verifies each recorded canary checksum against the corresponding section and applies only the remaining sections in one transaction. Databases that recorded the original 0010 release apply only the appended beta offer change and update the release checksum in the same transaction. A gap or checksum mismatch stops the upgrade. Do not edit the file or its section boundaries.
