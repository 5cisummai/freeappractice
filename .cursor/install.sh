#!/usr/bin/env bash
# Cloud Agent install step for Free AP Practice.
# Idempotent: safe to re-run. Enables Corepack pnpm, installs dependencies,
# and seeds placeholder values for the build-time `$env/static/*`
# variables that SvelteKit requires to exist. Real values injected as Cloud
# Agent secrets always take precedence and are never overwritten here.
set -euo pipefail

PNPM_VERSION="12.30.1"

# 1. Ensure the pinned pnpm is available via Corepack.
corepack enable
corepack prepare "pnpm@${PNPM_VERSION}" --activate

# 2. Install project dependencies from the committed lockfile.
pnpm install --frozen-lockfile

# 3. Seed a local .env with placeholders for the variables SvelteKit resolves at
#    build time. Only fill a key when it is not already provided by the
#    environment (real secrets win). Never overwrite an existing .env value.
touch .env
seed() {
	local key="$1" value="$2"
	# Skip if a real environment secret is present.
	if [ -n "${!key:-}" ]; then
		return
	fi
	# Skip if the key already exists in .env.
	if grep -qE "^${key}=" .env; then
		return
	fi
	printf '%s=%s\n' "$key" "$value" >>.env
}

seed BETTER_AUTH_SECRET "dev-placeholder-better-auth-secret-min-32-characters"
seed BETTER_AUTH_URL "http://localhost:5173"
seed PUBLIC_BASE_URL "http://localhost:5173"
seed OPENAI_BASE_URL "https://api.openai.com/v1"
seed OPEN_AI_KEY "sk-placeholder-not-a-real-key"
seed RESEND_API_KEY "re_placeholder"
seed RESEND_FROM "Dev <noreply@example.com>"
seed PUBLIC_GOOGLE_CLIENT_ID ""
seed PUBLIC_POSTHOG_PROJECT_TOKEN ""
seed PUBLIC_POSTHOG_HOST "https://us.i.posthog.com"

echo "Cloud Agent install complete (pnpm $(pnpm --version))."
