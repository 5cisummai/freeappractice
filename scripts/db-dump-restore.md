# Database dump / restore rehearsal

Use this before Railway cutover. Keep credentials in environment variables only — never commit connection strings or dump files with secrets.

## Prerequisites

- `pg_dump` / `pg_restore` / `psql` matching the server major version when practical
- Source `DATABASE_URL` (prefer a **direct / non-pooler** URL for dumps)
- Local Compose Postgres 18 with pgvector: `docker compose up -d` (volume at `/var/lib/postgresql`)
- Target URL for local restore, typically:

  `postgresql://postgres:password@127.0.0.1:5432/freeappractice`

## Dump from source

```bash
# Prefer direct (non-pooler) URL
export SOURCE_DATABASE_URL='postgresql://…'

pg_dump "$SOURCE_DATABASE_URL" \
  --format=custom \
  --no-owner \
  --no-acl \
  --file=./tmp/source.dump
```

Plain SQL alternative:

```bash
pg_dump "$SOURCE_DATABASE_URL" \
  --format=plain \
  --no-owner \
  --no-acl \
  --file=./tmp/source.sql
```

## Restore into local Compose PG18

Ensure Compose is up and the target database exists. Drop/recreate only when rehearsing on a disposable local DB:

```bash
export TARGET_DATABASE_URL='postgresql://postgres:password@127.0.0.1:5432/freeappractice'

# Optional: empty local DB before restore
psql "$TARGET_DATABASE_URL" -c 'DROP SCHEMA public CASCADE; CREATE SCHEMA public;'
psql "$TARGET_DATABASE_URL" -c 'CREATE EXTENSION IF NOT EXISTS vector;'

pg_restore \
  --dbname="$TARGET_DATABASE_URL" \
  --no-owner \
  --no-acl \
  --verbose \
  ./tmp/source.dump
```

For plain SQL:

```bash
psql "$TARGET_DATABASE_URL" -v ON_ERROR_STOP=1 -f ./tmp/source.sql
```

If schema lags the dump tooling, run `DATABASE_URL=$TARGET_DATABASE_URL pnpm run db:apply` after restore.

## Verify counts

Compare a few high-signal tables between source and target (adjust schema-qualified names as needed):

```bash
# Example: run against both SOURCE_DATABASE_URL and TARGET_DATABASE_URL
psql "$TARGET_DATABASE_URL" -c "
  SELECT 'auth.users' AS t, count(*) FROM auth.users
  UNION ALL
  SELECT 'app.user_profiles', count(*) FROM app.user_profiles
  UNION ALL
  SELECT 'app.mcq_attempts', count(*) FROM app.mcq_attempts
  UNION ALL
  SELECT 'content.mcq_questions', count(*) FROM content.mcq_questions;
"
```

Also smoke: sign-in, load a practice question, Redis `REDIS_URL` ping if used.

## Automated helper

`scripts/rehearse-db-restore.sh` wraps dump → local restore → count queries. It reads `SOURCE_DATABASE_URL` (or `DATABASE_URL`) and optional `TARGET_DATABASE_URL` from the environment.
