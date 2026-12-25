#!/usr/bin/env bash
# Invoke an app cron endpoint from a Railway cron service.
# Usage: scripts/railway-cron-invoke.sh <path>
# Example: scripts/railway-cron-invoke.sh /api/cron/dickie
set -euo pipefail

path="${1:-}"
if [[ -z "$path" ]]; then
	echo "usage: $0 <cron-path>" >&2
	exit 2
fi

if [[ -z "${APP_URL:-}" ]]; then
	echo "APP_URL is required" >&2
	exit 2
fi

if [[ -z "${CRON_SECRET:-}" ]]; then
	echo "CRON_SECRET is required" >&2
	exit 2
fi

base="${APP_URL%/}"
url="${base}${path}"

status="$(curl -sS -o /tmp/railway-cron-body.txt -w '%{http_code}' \
	-H "Authorization: Bearer ${CRON_SECRET}" \
	"$url")"

if [[ "$status" -lt 200 || "$status" -ge 300 ]]; then
	echo "cron invoke failed: HTTP ${status} for ${url}" >&2
	cat /tmp/railway-cron-body.txt >&2 || true
	exit 1
fi

echo "cron ok: HTTP ${status} ${url}"
