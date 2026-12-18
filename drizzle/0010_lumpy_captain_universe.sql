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
ALTER TABLE "app"."email_deliveries" ADD CONSTRAINT "email_deliveries_email_type_check" CHECK ("app"."email_deliveries"."email_type" IN ('verification', 'password_reset', 'email_change', 'account_deletion', 'existing_signup'));
