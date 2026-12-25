#!/usr/bin/env bash
# Rehearse pg_dump → restore into local Compose Postgres.
# Secrets stay in the environment; nothing is written with credentials.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
DUMP_DIR="${DUMP_DIR:-$ROOT/tmp}"
DUMP_FILE="${DUMP_FILE:-$DUMP_DIR/rehearse-source.dump}"

SOURCE_URL="${SOURCE_DATABASE_URL:-${DATABASE_URL:-}}"
TARGET_URL="${TARGET_DATABASE_URL:-postgresql://postgres:password@127.0.0.1:5432/freeappractice}"

if [[ -z "$SOURCE_URL" ]]; then
	echo "Set SOURCE_DATABASE_URL or DATABASE_URL to the source Postgres (prefer a direct/non-pooler URL)." >&2
	exit 1
fi

mkdir -p "$DUMP_DIR"

echo "Dumping source → $DUMP_FILE"
pg_dump "$SOURCE_URL" \
	--format=custom \
	--no-owner \
	--no-acl \
	--file="$DUMP_FILE"

echo "Preparing target $TARGET_URL"
psql "$TARGET_URL" -v ON_ERROR_STOP=1 -c 'DROP SCHEMA IF EXISTS public CASCADE; CREATE SCHEMA public;'
psql "$TARGET_URL" -v ON_ERROR_STOP=1 -c 'CREATE EXTENSION IF NOT EXISTS vector;'

echo "Restoring dump into target"
pg_restore \
	--dbname="$TARGET_URL" \
	--no-owner \
	--no-acl \
	--verbose \
	"$DUMP_FILE"

echo "Spot-check counts on target (adjust table names if schema differs):"
psql "$TARGET_URL" -v ON_ERROR_STOP=1 <<'SQL'
SELECT 'auth.users' AS rel, count(*)::bigint AS n FROM auth.users
UNION ALL
SELECT 'app.user_profiles', count(*)::bigint FROM app.user_profiles
UNION ALL
SELECT 'app.mcq_attempts', count(*)::bigint FROM app.mcq_attempts
UNION ALL
SELECT 'content.mcq_questions', count(*)::bigint FROM content.mcq_questions
ORDER BY 1;
SQL

echo "Rehearsal restore finished. Compare counts against source manually if needed."
echo "See scripts/db-dump-restore.md for cutover notes."
