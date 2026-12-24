-- Classroom-namespaced practice is dropped; shared quiz links stay public.
DELETE FROM "app"."mcq_attempts" WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "app"."quiz_attempts" WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "app"."exam_attempts" WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "app"."frq_attempts" WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "app"."user_progress" WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "app"."bookmarks" WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "app"."seen_questions" WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
DELETE FROM "app"."practice_sessions" WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
UPDATE "app"."shared_practice_sets" SET "organization_id" = NULL WHERE "organization_id" IS NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."email_deliveries" DROP CONSTRAINT "email_deliveries_email_type_check";--> statement-breakpoint
ALTER TABLE "auth"."sessions" DROP CONSTRAINT "sessions_active_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."bookmarks" DROP CONSTRAINT "bookmarks_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."exam_attempts" DROP CONSTRAINT "exam_attempts_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."frq_attempts" DROP CONSTRAINT "frq_attempts_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."mcq_attempts" DROP CONSTRAINT "mcq_attempts_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."practice_sessions" DROP CONSTRAINT "practice_sessions_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."quiz_attempts" DROP CONSTRAINT "quiz_attempts_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."seen_questions" DROP CONSTRAINT "seen_questions_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."shared_practice_sets" DROP CONSTRAINT "shared_practice_sets_organization_id_organizations_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."user_progress" DROP CONSTRAINT "user_progress_organization_id_organizations_id_fk";
--> statement-breakpoint
DROP TABLE "auth"."invitations" CASCADE;--> statement-breakpoint
DROP TABLE "auth"."members" CASCADE;--> statement-breakpoint
DROP TABLE "auth"."organizations" CASCADE;--> statement-breakpoint
DROP TABLE "app"."classroom_courses" CASCADE;--> statement-breakpoint
DROP TABLE "app"."classroom_creation_grants" CASCADE;--> statement-breakpoint
DROP TABLE "app"."classroom_enrollment_history" CASCADE;--> statement-breakpoint
DROP TABLE "app"."organization_activity_preferences" CASCADE;--> statement-breakpoint
DROP TABLE "app"."practice_activity_audiences" CASCADE;--> statement-breakpoint
DROP TABLE "app"."practice_activity_events" CASCADE;--> statement-breakpoint
DROP INDEX "app"."bookmarks_personal_uq";--> statement-breakpoint
DROP INDEX "app"."bookmarks_classroom_uq";--> statement-breakpoint
DROP INDEX "app"."exam_attempts_org_started_idx";--> statement-breakpoint
DROP INDEX "app"."frq_attempts_personal_submission_uq";--> statement-breakpoint
DROP INDEX "app"."frq_attempts_classroom_submission_uq";--> statement-breakpoint
DROP INDEX "app"."frq_attempts_org_created_idx";--> statement-breakpoint
DROP INDEX "app"."mcq_attempts_org_attempted_idx";--> statement-breakpoint
DROP INDEX "app"."practice_sessions_org_started_idx";--> statement-breakpoint
DROP INDEX "app"."quiz_attempts_org_completed_idx";--> statement-breakpoint
DROP INDEX "app"."seen_questions_org_seen_idx";--> statement-breakpoint
DROP INDEX "app"."shared_practice_sets_org_idx";--> statement-breakpoint
DROP INDEX "app"."user_progress_personal_uq";--> statement-breakpoint
DROP INDEX "app"."user_progress_classroom_uq";--> statement-breakpoint
CREATE UNIQUE INDEX "bookmarks_user_question_uq" ON "app"."bookmarks" USING btree ("user_id","question_id");--> statement-breakpoint
CREATE UNIQUE INDEX "frq_attempts_user_submission_uq" ON "app"."frq_attempts" USING btree ("user_id","submission_id");--> statement-breakpoint
CREATE UNIQUE INDEX "user_progress_user_course_unit_uq" ON "app"."user_progress" USING btree ("user_id","course","unit");--> statement-breakpoint
ALTER TABLE "auth"."sessions" DROP COLUMN "active_organization_id";--> statement-breakpoint
ALTER TABLE "app"."bookmarks" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."exam_attempts" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."frq_attempts" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."mcq_attempts" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."practice_sessions" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."quiz_attempts" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."seen_questions" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."shared_practice_sets" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."user_progress" DROP COLUMN "organization_id";--> statement-breakpoint
ALTER TABLE "app"."email_deliveries" ADD CONSTRAINT "email_deliveries_email_type_check" CHECK ("app"."email_deliveries"."email_type" IN ('verification', 'password_reset', 'email_change', 'account_deletion', 'existing_signup'));--> statement-breakpoint
ALTER TABLE "content"."quality_review_batches" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content"."quality_review_job_candidates" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content"."quality_review_job_items" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content"."quality_review_jobs" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
ALTER TABLE "content"."question_quality_audits" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "content"."quality_review_batches" CASCADE;--> statement-breakpoint
DROP TABLE "content"."quality_review_job_candidates" CASCADE;--> statement-breakpoint
DROP TABLE "content"."quality_review_job_items" CASCADE;--> statement-breakpoint
DROP TABLE "content"."quality_review_jobs" CASCADE;--> statement-breakpoint
DROP TABLE "content"."question_quality_audits" CASCADE;--> statement-breakpoint
DROP INDEX "content"."question_quality_state_idx";--> statement-breakpoint
DROP INDEX "content"."question_quality_review_idx";--> statement-breakpoint
ALTER TABLE "content"."question_quality" ADD COLUMN "notes" text;--> statement-breakpoint
ALTER TABLE "content"."question_quality" ADD COLUMN "reviewer_id" text;--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "source_hash";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "source_etag";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "source_created_at";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "course";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "unit";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "state";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "ai_assessment";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "human_assessment";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "final_source";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "needs_human_review";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "human_review_reason";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "blind_human_review";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "answer_incorrect_count";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "question_unclear_count";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "explanation_unclear_count";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "unique_reporters";--> statement-breakpoint
ALTER TABLE "content"."question_quality" DROP COLUMN "feedback_priority";--> statement-breakpoint
CREATE TABLE "app"."lesson_progress" (
	"user_id" text NOT NULL,
	"lesson_id" text NOT NULL,
	"current_block_id" text,
	"completed_block_ids" text[] DEFAULT ARRAY[]::text[] NOT NULL,
	"answers" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"completed_at" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lesson_progress_user_id_lesson_id_pk" PRIMARY KEY("user_id","lesson_id")
);
--> statement-breakpoint
CREATE TABLE "app"."lessons" (
	"id" text PRIMARY KEY NOT NULL,
	"source" text NOT NULL,
	"user_id" text,
	"course" text NOT NULL,
	"unit" text DEFAULT '' NOT NULL,
	"title" text NOT NULL,
	"status" text DEFAULT 'published' NOT NULL,
	"data" jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "lessons_source_check" CHECK ("app"."lessons"."source" IN ('handcrafted', 'pip')),
	CONSTRAINT "lessons_status_check" CHECK ("app"."lessons"."status" IN ('published', 'archived')),
	CONSTRAINT "lessons_source_user_check" CHECK (("app"."lessons"."source" = 'handcrafted' AND "app"."lessons"."user_id" IS NULL) OR ("app"."lessons"."source" = 'pip' AND "app"."lessons"."user_id" IS NOT NULL))
);
--> statement-breakpoint
ALTER TABLE "app"."lesson_progress" ADD CONSTRAINT "lesson_progress_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lesson_progress" ADD CONSTRAINT "lesson_progress_lesson_id_lessons_id_fk" FOREIGN KEY ("lesson_id") REFERENCES "app"."lessons"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."lessons" ADD CONSTRAINT "lessons_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "lessons_source_course_idx" ON "app"."lessons" USING btree ("source","course");--> statement-breakpoint
CREATE INDEX "lessons_user_updated_idx" ON "app"."lessons" USING btree ("user_id","updated_at");--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "username" text;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "is_public" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "display_name" text;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "bio" text;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "avatar" text;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "shared_fields" text[] DEFAULT ARRAY[]::text[] NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD COLUMN "profile_timezone" text DEFAULT 'UTC' NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."user_profiles" ADD CONSTRAINT "user_profiles_username_uq" UNIQUE("username");--> statement-breakpoint
CREATE TABLE "auth"."jwks" (
	"id" text PRIMARY KEY NOT NULL,
	"public_key" text NOT NULL,
	"private_key" text NOT NULL,
	"created_at" timestamp NOT NULL,
	"expires_at" timestamp,
	"alg" text,
	"crv" text
);
--> statement-breakpoint
CREATE TABLE "auth"."oauth_access_token" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"client_id" text NOT NULL,
	"session_id" text,
	"user_id" text,
	"reference_id" text,
	"authorization_code_id" text,
	"resources" text[],
	"requested_user_info_claims" text[],
	"refresh_id" text,
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp NOT NULL,
	"revoked" timestamp,
	"confirmation" jsonb,
	"scopes" text[] NOT NULL,
	CONSTRAINT "oauth_access_token_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "auth"."oauth_client" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"client_secret" text,
	"client_discovery_id" text,
	"disabled" boolean DEFAULT false,
	"skip_consent" boolean,
	"enable_end_session" boolean,
	"subject_type" text,
	"scopes" text[],
	"client_credentials_scopes" text[] DEFAULT '{}',
	"user_id" text,
	"created_at" timestamp,
	"updated_at" timestamp,
	"name" text,
	"uri" text,
	"icon" text,
	"contacts" text[],
	"tos" text,
	"policy" text,
	"software_id" text,
	"software_version" text,
	"software_statement" text,
	"redirect_uris" text[] NOT NULL,
	"post_logout_redirect_uris" text[],
	"backchannel_logout_uri" text,
	"backchannel_logout_session_required" boolean,
	"token_endpoint_auth_method" text,
	"application_type" text,
	"jwks" text,
	"jwks_uri" text,
	"grant_types" text[],
	"response_types" text[],
	"require_pkce" boolean,
	"dpop_bound_access_tokens" boolean DEFAULT false,
	"reference_id" text,
	"metadata" jsonb,
	CONSTRAINT "oauth_client_client_id_unique" UNIQUE("client_id")
);
--> statement-breakpoint
CREATE TABLE "auth"."oauth_client_assertion" (
	"id" text PRIMARY KEY NOT NULL,
	"expires_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."oauth_client_resource" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"resource_id" text NOT NULL,
	"metadata" jsonb,
	"created_at" timestamp
);
--> statement-breakpoint
CREATE TABLE "auth"."oauth_consent" (
	"id" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"user_id" text,
	"reference_id" text,
	"resources" text[],
	"requested_user_info_claims" text[],
	"scopes" text[] NOT NULL,
	"created_at" timestamp NOT NULL,
	"updated_at" timestamp NOT NULL
);
--> statement-breakpoint
CREATE TABLE "auth"."oauth_refresh_token" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"client_id" text NOT NULL,
	"session_id" text,
	"user_id" text NOT NULL,
	"reference_id" text,
	"authorization_code_id" text,
	"resources" text[],
	"requested_user_info_claims" text[],
	"expires_at" timestamp NOT NULL,
	"created_at" timestamp NOT NULL,
	"revoked" timestamp,
	"rotated_at" timestamp,
	"rotation_replay_response" text,
	"rotation_replay_expires_at" timestamp,
	"auth_time" timestamp,
	"confirmation" jsonb,
	"scopes" text[] NOT NULL,
	CONSTRAINT "oauth_refresh_token_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "auth"."oauth_resource" (
	"id" text PRIMARY KEY NOT NULL,
	"identifier" text NOT NULL,
	"name" text NOT NULL,
	"access_token_ttl" integer,
	"refresh_token_ttl" integer,
	"signing_algorithm" text,
	"signing_key_id" text,
	"allowed_scopes" text[],
	"custom_claims" jsonb,
	"dpop_bound_access_tokens_required" boolean DEFAULT false,
	"disabled" boolean DEFAULT false,
	"created_at" timestamp,
	"updated_at" timestamp,
	"policy_version" integer DEFAULT 1,
	"metadata" jsonb,
	CONSTRAINT "oauth_resource_identifier_unique" UNIQUE("identifier")
);
--> statement-breakpoint
ALTER TABLE "auth"."oauth_access_token" ADD CONSTRAINT "oauth_access_token_client_id_oauth_client_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_client"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_access_token" ADD CONSTRAINT "oauth_access_token_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_access_token" ADD CONSTRAINT "oauth_access_token_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_access_token" ADD CONSTRAINT "oauth_access_token_refresh_id_oauth_refresh_token_id_fk" FOREIGN KEY ("refresh_id") REFERENCES "auth"."oauth_refresh_token"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_client" ADD CONSTRAINT "oauth_client_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_client_resource" ADD CONSTRAINT "oauth_client_resource_client_id_oauth_client_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_client"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_client_resource" ADD CONSTRAINT "oauth_client_resource_resource_id_oauth_resource_identifier_fk" FOREIGN KEY ("resource_id") REFERENCES "auth"."oauth_resource"("identifier") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_consent" ADD CONSTRAINT "oauth_consent_client_id_oauth_client_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_client"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_consent" ADD CONSTRAINT "oauth_consent_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_refresh_token" ADD CONSTRAINT "oauth_refresh_token_client_id_oauth_client_client_id_fk" FOREIGN KEY ("client_id") REFERENCES "auth"."oauth_client"("client_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_refresh_token" ADD CONSTRAINT "oauth_refresh_token_session_id_sessions_id_fk" FOREIGN KEY ("session_id") REFERENCES "auth"."sessions"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "auth"."oauth_refresh_token" ADD CONSTRAINT "oauth_refresh_token_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "oauthAccessToken_clientId_idx" ON "auth"."oauth_access_token" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauthAccessToken_sessionId_idx" ON "auth"."oauth_access_token" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "oauthAccessToken_userId_idx" ON "auth"."oauth_access_token" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauthAccessToken_authorizationCodeId_idx" ON "auth"."oauth_access_token" USING btree ("authorization_code_id");--> statement-breakpoint
CREATE INDEX "oauthAccessToken_refreshId_idx" ON "auth"."oauth_access_token" USING btree ("refresh_id");--> statement-breakpoint
CREATE INDEX "oauthClient_userId_idx" ON "auth"."oauth_client" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "oauthClientResource_clientId_resourceId_uidx" ON "auth"."oauth_client_resource" USING btree ("client_id","resource_id");--> statement-breakpoint
CREATE INDEX "oauthClientResource_clientId_idx" ON "auth"."oauth_client_resource" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauthClientResource_resourceId_idx" ON "auth"."oauth_client_resource" USING btree ("resource_id");--> statement-breakpoint
CREATE INDEX "oauthConsent_clientId_idx" ON "auth"."oauth_consent" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauthConsent_userId_idx" ON "auth"."oauth_consent" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauthRefreshToken_clientId_idx" ON "auth"."oauth_refresh_token" USING btree ("client_id");--> statement-breakpoint
CREATE INDEX "oauthRefreshToken_sessionId_idx" ON "auth"."oauth_refresh_token" USING btree ("session_id");--> statement-breakpoint
CREATE INDEX "oauthRefreshToken_userId_idx" ON "auth"."oauth_refresh_token" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "oauthRefreshToken_authorizationCodeId_idx" ON "auth"."oauth_refresh_token" USING btree ("authorization_code_id");--> statement-breakpoint
ALTER TABLE "auth"."subscriptions" DISABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP TABLE "auth"."subscriptions" CASCADE;--> statement-breakpoint
ALTER TABLE "app"."super_grants" RENAME TO "plan_grants";--> statement-breakpoint
ALTER TABLE "app"."super_billing_access" RENAME TO "plan_subscriptions";--> statement-breakpoint
ALTER TABLE "app"."super_usage_rollups" RENAME TO "usage_rollups";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" RENAME COLUMN "stripe_customer_id" TO "provider_customer_id";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" RENAME COLUMN "stripe_subscription_id" TO "provider_subscription_id";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" RENAME COLUMN "super_ended_at" TO "ended_at";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP CONSTRAINT "super_billing_access_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."plan_grants" DROP CONSTRAINT "super_grants_user_id_users_id_fk";
--> statement-breakpoint
ALTER TABLE "app"."usage_rollups" DROP CONSTRAINT "super_usage_rollups_user_id_users_id_fk";
--> statement-breakpoint
DROP INDEX "app"."super_billing_access_subscription_uq";--> statement-breakpoint
DROP INDEX "app"."super_billing_access_user_idx";--> statement-breakpoint
DROP INDEX "app"."super_billing_access_status_idx";--> statement-breakpoint
DROP INDEX "app"."super_grants_user_expiry_idx";--> statement-breakpoint
DROP INDEX "app"."super_grants_user_indefinite_unrevoked_uq";--> statement-breakpoint
ALTER TABLE "app"."usage_rollups" DROP CONSTRAINT "super_usage_rollups_user_id_month_pk";--> statement-breakpoint
ALTER TABLE "app"."usage_rollups" ADD CONSTRAINT "usage_rollups_user_id_month_pk" PRIMARY KEY("user_id","month");--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" ADD COLUMN "provider" text DEFAULT 'stripe' NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" ALTER COLUMN "provider" DROP DEFAULT;--> statement-breakpoint
ALTER TABLE "app"."plan_grants" ADD COLUMN "plan" text DEFAULT 'super' NOT NULL;--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" ADD CONSTRAINT "plan_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."plan_grants" ADD CONSTRAINT "plan_grants_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app"."usage_rollups" ADD CONSTRAINT "usage_rollups_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "auth"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "plan_subscriptions_provider_subscription_uq" ON "app"."plan_subscriptions" USING btree ("provider","provider_subscription_id");--> statement-breakpoint
CREATE INDEX "plan_subscriptions_user_idx" ON "app"."plan_subscriptions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "plan_subscriptions_status_idx" ON "app"."plan_subscriptions" USING btree ("status");--> statement-breakpoint
CREATE INDEX "plan_grants_user_expiry_idx" ON "app"."plan_grants" USING btree ("user_id","starts_at","expires_at");--> statement-breakpoint
CREATE UNIQUE INDEX "plan_grants_user_plan_indefinite_unrevoked_uq" ON "app"."plan_grants" USING btree ("user_id","plan") WHERE "app"."plan_grants"."revoked_at" is null and "app"."plan_grants"."expires_at" >= '9999-12-31 23:59:59+00'::timestamptz;--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "cancel_at";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "billing_issue";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "billing_issue_at";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "last_stripe_event_id";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "last_stripe_event_created";--> statement-breakpoint
ALTER TABLE "app"."plan_subscriptions" DROP COLUMN "last_billing_event_created";
